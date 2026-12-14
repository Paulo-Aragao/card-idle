/**
 * Valida as cópias únicas (save v11, sem estrelas): migração v9 → v11 (conserva totais, foil por cópia, equipamento na
 * cópia foil, devolução de DP pelas estrelas/fragmentos), idempotência, sanitização, equipamento POR CÓPIA (só FOIL tem
 * furo), motor/poder por cópia e trava de Mercado para cópias em qualquer deck.
 * Uso: node sim/instances_check.mjs
 */
import { loadDb } from "./lib/load.mjs";
import { buildStarterDeck, deckPowerDetail, playerPower } from "../js/cardData.js";
import { gearTotal } from "../js/gearData.js";
import { LEGACY_STARS } from "../js/rulesData.js";
import { createDefaultSave, sanitizeExternalSave } from "../js/storage.js";
import { BattleEngine } from "../js/battleEngine.js";
import { addInst, instList, rebuildDerived, deckCopies, deckIdsOf, freeInsts, canRelease, equipUsed, autoGearInsts, normalizeGearInsts } from "../js/inventory.js";

const db = await loadDb();
const byId = db.byId;
const errors = [];
const ok = (c, m) => { if (!c) errors.push(m); };
const valid = new Set(byId.keys());
const monsterIds = new Set(db.list.filter((c) => c.isMonster).map((c) => c.id));
const starter = buildStarterDeck(db.list);
const load = (raw) => sanitizeExternalSave(JSON.parse(JSON.stringify(raw)), valid, starter, monsterIds, (id) => byId.get(id)?.rarity);

const MOTH = byId.get("067"); // Perfectly Ultimate Great Moth (o caso do bug)
const SWORD = "301"; // Legendary Sword (Equipamento)
const gearIds = db.list.filter((c) => c.isGear).map((c) => c.id);
ok(MOTH?.isMonster && byId.get(SWORD)?.isGear, "cartas de teste existem");

// ---------- migração v9 → v11 ----------
const v9 = createDefaultSave(starter);
delete v9.cards;
delete v9.uidSeq;
v9.version = 9;
v9.collection = {};
for (const id of starter) v9.collection[id] = (v9.collection[id] || 0) + 1;
v9.collection[MOTH.id] = 4;
v9.collection[SWORD] = 2;
v9.stars = { [MOTH.id]: [2] }; // 1 cópia ★1 (as estrelas saíram: viram DP devolvido), 3 ★0
v9.shards = { [MOTH.id]: 7 }; // 7 fragmentos → DP
v9.foil = { [MOTH.id]: 1 }; // 1 das ★0 é foil
v9.gear = { [MOTH.id]: [SWORD] }; // antes: valia para TODAS as cópias
v9.deck = [...starter];
v9.decks = [{ name: "Deck 1", ids: [...starter], field: null }, { name: "Moth", ids: [MOTH.id, MOTH.id], field: null }];
const total = Object.values(v9.collection).reduce((a, b) => a + b, 0);

const s = load(v9);
ok(s.version === 11, "migrado: version 11");
const expRefund = Math.floor(((LEGACY_STARS.dp[MOTH.rarity] ?? 100) * LEGACY_STARS.dpLevelMult[2] * LEGACY_STARS.refundPct) / 100) + 7 * LEGACY_STARS.shardDp;
ok(s.dp === v9.dp + expRefund && s.legacyRefund === expRefund, `devolve DP pelas estrelas e fragmentos (${s.dp - v9.dp} vs ${expRefund})`);
ok(!("stars" in s) && !("shards" in s) && Object.values(s.cards).every((x) => !("star" in x)), "sem estrelas nem fragmentos no save");
ok(Object.keys(s.cards).length === total, `conserva o total de cópias (${Object.keys(s.cards).length} de ${total})`);
ok(JSON.stringify(s.collection) === JSON.stringify(rebuildDerived({ cards: s.cards }).collection), "collection derivada bate com as cópias");
const moths = instList(s, MOTH.id);
ok(moths.length === 4, "4 Moths viraram 4 cópias");
ok(moths.filter((x) => x.foil).length === 1, "1 foil entre as cópias");
const geared = moths.filter((x) => x.gear.length);
ok(geared.length === 1 && geared[0].foil && geared[0].gear[0] === SWORD, "o equipamento foi para UMA cópia (a FOIL, a única com furo), não para todas");
ok(!("gear" in s), "save.gear por id não existe mais");
ok(s.deck.length === 30 && new Set(s.deck).size === 30 && s.deck.every((u) => s.cards[u]), "deck = 30 uids distintos e válidos");
ok(JSON.stringify(deckIdsOf(s).sort()) === JSON.stringify([...starter].sort()), "deck migrado tem as mesmas cartas");
const mothDeck = s.decks.find((d) => d.name === "Moth");
ok(mothDeck && mothDeck.uids.length === 2 && mothDeck.uids.every((u) => s.cards[u].id === MOTH.id), "deck salvo aponta para 2 cópias de Moth");

// save v10 (cópias com `star`): devolve o % do DP gasto, descarta a estrela e tira o equipamento da cópia sem foil
const v10 = JSON.parse(JSON.stringify(s));
v10.version = 10;
const mu = Object.keys(v10.cards).find((u) => v10.cards[u].id === MOTH.id && !v10.cards[u].foil);
v10.cards[mu].star = 4; // ★3: níveis 2,3,4 = 1+2+4 = 7 × base
v10.cards[mu].gear = [SWORD];
v10.shards = { [MOTH.id]: 3 };
const base10 = v10.dp;
const m10 = load(v10);
const exp10 = Math.floor(((LEGACY_STARS.dp[MOTH.rarity] ?? 100) * 7 * LEGACY_STARS.refundPct) / 100) + 3 * LEGACY_STARS.shardDp;
ok(m10.version === 11 && m10.dp === base10 + exp10, `v10 → v11: devolve ${exp10} DP (deu ${m10.dp - base10})`);
ok(!("star" in m10.cards[mu]) && m10.cards[mu].gear.length === 0, "v10 → v11: sem estrela e cópia sem foil perde o equipamento (volta ao inventário)");

// idempotência: v11 → v11 não muda nada (e não devolve DP de novo)
const again = load(s);
ok(JSON.stringify(again.cards) === JSON.stringify(s.cards) && JSON.stringify(again.deck) === JSON.stringify(s.deck) && JSON.stringify(again.decks) === JSON.stringify(s.decks), "reabrir um save v11 é idempotente");
ok(again.dp === s.dp && !again.legacyRefund, "a devolução de DP só acontece uma vez");

// sanitização v11
const dirty = JSON.parse(JSON.stringify(s));
dirty.cards["ZZ!"] = { id: MOTH.id };
dirty.cards.zz1 = { id: "99999" };
dirty.cards.zz2 = { id: MOTH.id, foil: "sim", gear: [SWORD] };
dirty.cards.zz4 = { id: MOTH.id, foil: true, gear: [SWORD, "abc", SWORD, SWORD] };
dirty.cards.zz3 = { id: SWORD, foil: true, gear: [SWORD] };
dirty.deck = [...dirty.deck, "naoexiste", dirty.deck[0]];
const cl = load(dirty);
ok(!cl.cards["ZZ!"] && !cl.cards.zz1, "uid inválido e carta desconhecida saem");
ok(cl.cards.zz2.foil === false && cl.cards.zz2.gear.length === 0, "foil só vale se for booleano true; sem foil não há furo (equipamento some)");
ok(cl.cards.zz4.foil === true && cl.cards.zz4.gear.length === 1 && cl.cards.zz4.gear[0] === SWORD, "carta FOIL: 1 furo, só equipamento válido");
ok(!cl.cards.zz3.foil && !cl.cards.zz3.gear.length, "Equipamento (não-monstro) não tem foil/gear");
ok(cl.deck.length === 30 && new Set(cl.deck).size === 30, "deck sem uid inexistente nem repetido");
ok(cl.uidSeq >= parseInt("zz3", 36), "uidSeq passa do maior uid (nada colide)");

// ---------- equipamento POR CÓPIA (o bug) ----------
const t = { cards: {}, uidSeq: 0, deck: [], decks: [], field: null };
const m1 = addInst(t, MOTH.id, { foil: true });
const m2 = addInst(t, MOTH.id, { foil: true });
addInst(t, SWORD);
rebuildDerived(t);
t.cards[m2].gear.push(SWORD);
ok(t.cards[m2].gear.length === 1 && t.cards[m1].gear.length === 0, "equipar uma cópia não equipa a outra");
ok(equipUsed(t)[SWORD] === 1, "1 Espada presa");
t.cards[m2].gear.splice(0, 1);
ok(!t.cards[m1].gear.length && !t.cards[m2].gear.length, "desequipar uma não mexe na outra");
// normalize: mais equipamentos presos que cópias
t.cards[m1].gear = [SWORD];
t.cards[m2].gear = [SWORD];
normalizeGearInsts(t, byId);
ok(equipUsed(t)[SWORD] === 1, "normalize: nunca mais Espadas presas do que cópias");

// autoGear mexe só nas cópias dadas
const g = { cards: {}, uidSeq: 0, deck: [], decks: [], field: null };
const a1 = addInst(g, MOTH.id, { foil: true });
const a2 = addInst(g, MOTH.id, { foil: true });
addInst(g, SWORD);
addInst(g, gearIds.find((x) => x !== SWORD));
rebuildDerived(g);
const n = autoGearInsts(g, [a1], byId);
ok(n >= 1 && g.cards[a1].gear.length === n && !g.cards[a2].gear.length, "auto-equipar: só a cópia do deck recebe");

// ---------- motor e poder por cópia ----------
const p = load(createDefaultSave(starter));
const mon = p.deck.find((u) => byId.get(p.cards[u].id)?.isMonster);
p.cards[mon].foil = true;
p.cards[mon].gear = [SWORD];
const c = byId.get(p.cards[mon].id);
const others = p.deck.filter((u) => u !== mon && p.cards[u].id === c.id);
const pw = playerPower(p, db);
const plain = deckPowerDetail(deckIdsOf(p), db);
const gt = gearTotal([SWORD], c, byId);
const expect = gt.atk + gt.hp;
ok(pw.atk + pw.hp - plain.atk - plain.hp === expect, `poder conta o equipamento só daquela cópia (${pw.atk + pw.hp - plain.atk - plain.hp} vs ${expect}; outras cópias: ${others.length})`);
const engine = new BattleEngine(db, { rng: Math.random });
engine.startMatch("yugi-muto:1", deckIdsOf(p), null, [], { copies: deckCopies(p) });
const side = engine.state.player;
const q = side.copies[c.id];
ok(q && q.length === others.length + 1 && q.filter((x) => x.foil && x.gear.length === 1).length === 1, "motor recebe a fila de cópias com o foil/gear de cada uma");
const made = [];
for (let k = 0; k < others.length + 1; k++) made.push(engine.createMonster("player", c));
ok(made.filter((x) => x.foil && x.gearAtk === gt.atk).length === 1 && made.filter((x) => !x.foil && x.gearAtk === 0).length === others.length, "createMonster: só uma cópia sai foil com Espada; as outras comuns sem nada");
ok(engine.createMonster("player", c).gearAtk === 0, "monstro extra (revivido) sem cópia = comum sem equipamento");
let steps = 0;
const e2 = new BattleEngine(db, { rng: Math.random });
e2.startMatch("yugi-muto:1", deckIdsOf(p), null, [], { copies: deckCopies(p) });
while (!e2.isOver() && steps < 3000) { e2.step(); steps++; }
ok(e2.isOver() && steps < 3000, `duelo com cópias termina (${steps} batidas)`);

// ---------- trava: cópias em qualquer deck não saem (Mercado) ----------
const k = load(createDefaultSave(starter));
const lockedU = k.deck[0];
const id0 = k.cards[lockedU].id;
const freeU = addInst(k, id0);
const savedU = addInst(k, id0);
k.decks.push({ name: "Outro", uids: [savedU], field: null });
rebuildDerived(k);
ok(!canRelease(k, lockedU, byId), "cópia no deck ativo não pode ser anunciada");
ok(!canRelease(k, savedU, byId), "cópia num deck salvo não pode ser anunciada");
ok(canRelease(k, freeU, byId), "cópia fora de deck pode");
const sw = addInst(k, SWORD);
rebuildDerived(k);
k.cards[lockedU].foil = byId.get(id0).isMonster;
k.cards[lockedU].gear = byId.get(id0).isMonster ? [SWORD] : [];
const swordsFree = freeInsts(k, SWORD, byId).length;
ok(swordsFree === (k.collection[SWORD] || 0) - (equipUsed(k)[SWORD] || 0), "Espadas livres = cópias − presas");
void sw;

if (errors.length) {
  console.error("FALHA:\n- " + errors.join("\n- "));
  process.exit(1);
}
console.log("OK: cópias únicas (migração v9→v11 com devolução de DP, idempotência, sanitização, só FOIL tem furo, motor/poder, trava de deck)");
