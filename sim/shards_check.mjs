/**
 * Valida Fragmentos de carta sobre cópias únicas (save v10): sanitização, desmanchar, subir estrela de UMA cópia, 62 até ★5.
 * Uso: node sim/shards_check.mjs
 */
import { loadDb } from "./lib/load.mjs";
import { buildStarterDeck } from "../js/cardData.js";
import { STARS, starCost, shardsForStar } from "../js/rulesData.js";
import { SAVE_VERSION, createDefaultSave, sanitizeExternalSave } from "../js/storage.js";
import { disenchantApply, starUpApply, disenchantableCopies, shardOptionsOf } from "../js/shards.js";
import { addInst, instList, rebuildDerived } from "../js/inventory.js";

const db = await loadDb();
const byId = db.byId;
const errors = [];
const ok = (c, m) => { if (!c) errors.push(m); };
const valid = new Set(db.byId.keys());
const monsterIds = new Set(db.list.filter((c) => c.isMonster).map((c) => c.id));
const starter = buildStarterDeck(db.list);
const load = (raw) => sanitizeExternalSave(raw, valid, starter, monsterIds);

const mon = db.list.filter((c) => c.isMonster && !c.isGear && !c.isField);
const A = mon[0], B = mon[1];
const spell = db.list.find((c) => !c.isMonster && !c.isGear && !c.isField);

ok(SAVE_VERSION === 10, "SAVE_VERSION deve ser 10");
const fresh = createDefaultSave(starter);
ok(fresh.version === 10 && JSON.stringify(fresh.shards) === "{}", "save novo: version 10 e shards {}");

// ---- sanitização dos fragmentos (migração de um v8 sem shards)
const v8 = { ...createDefaultSave(starter), version: 8, cards: undefined, collection: { ...fresh.collection, [A.id]: 3 }, stars: { [A.id]: [3, 2] }, deck: [...starter] };
delete v8.shards;
const m = load(v8);
ok(JSON.stringify(m.shards) === "{}", "v8 → v10: shards {}");
ok(JSON.stringify(m.stars[A.id]) === "[3,2]" && m.collection[A.id] === 3, "v8 → v10 mantém estrelas e coleção");
const bad = load({ ...v8, shards: { [A.id]: 7.9, [B.id]: -3, "999999": 5, [spell.id]: 4, "301": 2, [mon[2].id]: "abc", [mon[3].id]: 1e9 } });
ok(bad.shards[A.id] === 7, "shards: inteiro (7.9 → 7)");
ok(!(B.id in bad.shards) && !("999999" in bad.shards) && !(spell.id in bad.shards) && !("301" in bad.shards) && !(mon[2].id in bad.shards), "shards: descarta negativo, id desconhecido, magia, equipamento e lixo");
ok(bad.shards[mon[3].id] === 99999, "shards: teto 99999");
const rt = load(JSON.parse(JSON.stringify(bad)));
ok(JSON.stringify(rt.shards) === JSON.stringify(bad.shards), "ida e volta (export/import) preserva shards");

// ---- saves de teste: só cópias de A/B (deck/decks vazios = nada preso, a não ser que o teste prenda)
const mk = ({ a = [], b = 1, dp = 1e9, shards = {} } = {}) => {
  const s = { cards: {}, uidSeq: 0, deck: [], decks: [], field: null, dp, shards: { ...shards } };
  for (const o of a) addInst(s, A.id, o);
  for (let k = 0; k < b; k++) addInst(s, B.id);
  return rebuildDerived(s);
};
const five = () => [{}, {}, {}, {}, {}];

let s = mk({ a: five() });
ok(disenchantableCopies(s, A.id, byId) === 4, "5 cópias ★0 soltas: 4 desmancháveis (a última fica)");
let r = disenchantApply(s, A, 2, byId);
ok(r.ok && r.gained === 2 && s.collection[A.id] === 3 && s.shards[A.id] === 2, "desmanchar 2: coleção 3, fragmentos 2");
r = disenchantApply(s, A, 99, byId);
ok(r.ok && r.gained === 2 && s.collection[A.id] === 1 && s.shards[A.id] === 4, "pedir demais corta no máximo e mantém a última cópia");
ok(!disenchantApply(s, A, 1, byId).ok && s.collection[A.id] === 1, "nunca consome a última cópia");
ok(!disenchantApply(s, B, 1, byId).ok && !disenchantApply(mk(), spell, 1, byId).ok, "1 cópia só / magia: não desmancha");

// presas em deck (ativo ou salvo)
s = mk({ a: five() });
const ua = instList(s, A.id).map((x) => x.uid);
s.deck = ua.slice(0, 2);
s.decks = [{ name: "D2", uids: [ua[2]], field: null }];
ok(disenchantableCopies(s, A.id, byId) === 2, "2 no deck ativo + 1 num deck salvo, de 5: só 2 livres");
disenchantApply(s, A, 9, byId);
ok(ua.slice(0, 3).every((u) => s.cards[u]), "as cópias dos decks continuam lá");

// estreladas, foil e equipadas não viram fragmento
s = mk({ a: [{ star: 3 }, { star: 2 }, { foil: true }, { gear: ["301"] }, {}, {}] });
ok(disenchantableCopies(s, A.id, byId) === 2, `2 estreladas + 1 foil + 1 equipada + 2 comuns: 2 desmancháveis (deu ${disenchantableCopies(s, A.id, byId)})`);
r = disenchantApply(s, A, 9, byId);
ok(r.gained === 2 && s.collection[A.id] === 4 && JSON.stringify(s.stars[A.id]) === "[3,2]" && s.foil[A.id] === 1, "só as comuns saíram; estrela/foil/equipada intactas");

// ---- subir estrela de UMA cópia
s = mk({ a: five(), dp: 1e6 });
const c2 = starCost(A, 2);
ok(c2.shards === 2 && c2.dp > 0, "custo do degrau 2: 2 fragmentos + DP");
ok(!starUpApply(s, A, 1, null, byId).ok && !s.stars[A.id], "sem fragmentos: falha e nada muda");
s.shards[A.id] = 2;
const dp0 = s.dp;
const pick = instList(s, A.id)[3].uid;
r = starUpApply(s, A, 1, pick, byId);
ok(r.ok && r.next === 2 && r.uid === pick && s.cards[pick].star === 2, "a cópia escolhida (uid) sobe para o nível 2");
ok(instList(s, A.id).filter((x) => x.star === 1).length === 4, "as outras 4 continuam ★0");
ok(s.collection[A.id] === 5 && !(A.id in s.shards) && s.dp === dp0 - c2.dp, "não consome cópia; cobra fragmentos e DP");
s.shards[A.id] = 100;
s.dp = 0;
ok(!starUpApply(s, A, 2, pick, byId).ok && s.shards[A.id] === 100, "sem DP: falha sem cobrar");
s.dp = 1e6;
ok(!starUpApply(s, A, 2, instList(s, A.id).find((x) => x.star === 1).uid, byId).ok, "uid de outro nível: recusa");
r = starUpApply(s, A, 2, null, byId);
ok(r.ok && s.cards[pick].star === 3 && s.shards[A.id] === 96, "sem uid: sobe a melhor cópia daquele nível (2 → 3 custa 4)");
ok(!starUpApply(s, A, 4, null, byId).ok && !starUpApply(s, A, STARS.max, null, byId).ok && !starUpApply(s, spell, 1, null, byId).ok, "nível sem cópia, teto e magia: falham");

// sem uid prefere a cópia do deck
s = mk({ a: [{}, {}, {}], shards: { [A.id]: 10 }, dp: 1e6 });
const inDeck = instList(s, A.id)[2].uid;
s.deck = [inDeck];
r = starUpApply(s, A, 1, null, byId);
ok(r.ok && r.uid === inDeck, "sem uid: a cópia que está no deck sobe primeiro");
const opts = shardOptionsOf(s, byId).find((o) => o.id === A.id);
ok(opts && opts.shards === 8 && opts.steps.some((x) => x.level === 2) && opts.steps.some((x) => x.level === 1), "shardOptions lista degraus por nível existente");

// foil não sobe (TODO(foil-stars), GDD §11)
s = mk({ a: [{ foil: true }, { foil: true }], shards: { [A.id]: 50 } });
ok(!starUpApply(s, A, 1, null, byId).ok && !starUpApply(s, A, 1, instList(s, A.id)[0].uid, byId).ok, "cópias foil não sobem");

// ---- total 62 até ★5 (nível interno 6)
ok(shardsForStar(6) === 62 && shardsForStar(STARS.max) === 62, `62 fragmentos até ★5 (deu ${shardsForStar(6)})`);
ok([2, 3, 4, 5, 6].map((l) => STARS.shards[l]).join() === "2,4,8,16,32", "degraus 2/4/8/16/32");
s = mk({ a: [{}], shards: { [A.id]: 62 } });
for (let l = 1; l < STARS.max; l++) ok(starUpApply(s, A, l, null, byId).ok, `degrau ${l}→${l + 1}`);
ok(JSON.stringify(s.stars[A.id]) === "[6]" && !(A.id in s.shards), "62 fragmentos levam uma cópia a ★5 e zeram o cofre");
s = mk({ a: [{}], shards: { [A.id]: 61 } });
let ups = 0;
for (let l = 1; l < STARS.max; l++) if (starUpApply(s, A, l, null, byId).ok) ups++;
ok(ups === 4, "com 61 fragmentos não chega a ★5");

if (errors.length) {
  console.error("FALHA:\n- " + errors.join("\n- "));
  process.exit(1);
}
console.log("OK: fragmentos (v10 por cópia: sanitização, desmanche, estrela de uma cópia, 62 até ★5)");
