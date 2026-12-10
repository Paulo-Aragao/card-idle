/**
 * Gera a PROPOSTA inicial de data/duelists.json: o deck de cada desafio (exatamente o que o jogo já gera hoje,
 * então a dificuldade calibrada não muda) e as tabelas de drop de cada duelista × nível + do Torneio Infinito.
 *   node dev-tools/generate_duelists.mjs            # grava data/duelists.json
 *   node dev-tools/generate_duelists.mjs --check    # só o relatório
 * Depois refine no editor (python dev-tools/server.py). Rodar de novo SOBRESCREVE as edições.
 *
 * Drops: monstros são distribuídos pela dificuldade (poder) dos 170 desafios; tema do duelista e cartas-assinatura
 * (`aces`) puxam a carta para ele; carta forte demais só cai nos níveis altos; Secretas e poder ≥ INFINITE_POWER
 * ficam no Torneio Infinito. p = % por vitória (cada linha rola sozinha); soma esperada ≈ EXPECTED[nível].
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { loadDb } from "../sim/lib/load.mjs";
import { getWaveConfig, setDuelistData } from "../js/cardData.js";
import { LADDER, DUELIST_BY_SLUG, parseKey, MAX_LEVEL } from "../js/duelistsData.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const INFINITE_POWER = 6500;
const EXPECTED = [0.45, 0.55, 0.65, 0.8, 0.95]; // cartas esperadas por vitória no Nv.1..5
const W = { common: 1, rare: 0.5, super: 0.2, legend: 0.06, secret: 0.012 };
const CAP = { common: 22, rare: 11, super: 4.5, legend: 1.6, secret: 0.4 };
const TOON = ["381", "727", "728", "729", "767", "872"];

const db = await loadDb();
setDuelistData({}); // gera do zero, sem os decks salvos
const list = db.list;
const byId = db.byId;
// força de uma carta na escala de poder: monstros = poder; magia/armadilha/campo não têm ATK, então valem pela raridade
const STR = { common: 1500, rare: 2800, super: 4000, legend: 5400, secret: 7500 };
const strength = (c) => (c.isMonster ? c.power || 0 : STR[c.rarity] || 1500);
const rk = (c) => ["common", "rare", "super", "legend", "secret"].indexOf(c.rarity);

// ---------- decks (o que o jogo gera hoje) ----------
const decks = {};
for (const s of LADDER) {
  const cfg = getWaveConfig(s.key, list);
  decks[s.key] = { deck: cfg.deckIds.slice().sort(), field: cfg.fieldId || null };
}
// Pegasus Nv.3: deck Toon com o Mundo Toon
{
  const k = "maximillion-pegasus:3";
  const base = decks[k].deck.filter((id) => !TOON.includes(id));
  const toons = TOON.flatMap((id) => [id, id, id]);
  const rest = base.filter((id) => byId.get(id).isMonster).slice(-7).concat(base.filter((id) => !byId.get(id).isMonster).slice(0, 5));
  decks[k] = { deck: [...toons, ...rest].slice(0, 30).sort(), field: "901" };
}

// ---------- drops ----------
const deckSet = (key) => new Set(decks[key].deck);
const ownDecks = {}; // slug → união dos decks de todos os níveis
for (const k of Object.keys(decks)) { const slug = parseKey(k).slug; (ownDecks[slug] ||= new Set()); decks[k].deck.forEach((id) => ownDecks[slug].add(id)); }
const slots = LADDER.map((s, idx) => {
  const p = parseKey(s.key);
  return { key: s.key, idx, level: p.level, duelist: DUELIST_BY_SLUG.get(p.slug), cards: new Map(), load: 0 };
});
const place = (card, slot) => { if (!slot.cards.has(card.id)) { slot.cards.set(card.id, card); slot.load++; } };
const infinite = new Map();
const aceLevel = {}; // slug → { id → menor nível}
for (const d of DUELIST_BY_SLUG.values()) for (const [lv, ids] of Object.entries(d.aces || {})) for (const id of ids) (aceLevel[d.slug] ||= {})[id] ??= Number(lv);

const pool = list.filter((c) => c.isMonster && c.rarity !== "secret" && c.power < INFINITE_POWER).sort((a, b) => a.power - b.power);
for (const c of list) if (c.isMonster && (c.rarity === "secret" || c.power >= INFINITE_POWER)) infinite.set(c.id, c);
const SPAN = 7;
pool.forEach((c, k) => {
  const target = (k / (pool.length - 1)) * (slots.length - 1);
  const score = (s) => {
    const th = s.duelist.theme || {};
    let v = -Math.abs(s.idx - target) * 1.3 - s.load * 0.5;
    if ((th.types || []).includes(c.monsterType)) v += 3.5;
    if (th.el && th.el === c.element) v += 1.5;
    if (deckSet(s.key).has(c.id)) v += 6; // carta que ele mesmo usa nesse nível
    else if (ownDecks[s.duelist.slug].has(c.id)) v += 2.5;
    const al = aceLevel[s.duelist.slug]?.[c.id];
    if (al && s.level >= Math.max(2, al)) v += 11;
    return v;
  };
  const near = slots.filter((s) => Math.abs(s.idx - target) <= SPAN).sort((a, b) => score(b) - score(a));
  place(c, near[0]);
  // 2º dono: outro nível do mesmo duelista temático (mais gente solta a carta, listas não ficam minúsculas)
  const sec = near.find((s) => s !== near[0] && s.duelist === near[0].duelist) || near.find((s) => s !== near[0]);
  if (sec) place(c, sec);
});

const pctRange = { common: [0, 0.45], rare: [0.2, 0.7], super: [0.45, 0.9], legend: [0.65, 1], secret: [0.8, 1] };
const classicOwner = { 330: "weevil-underwood", 331: "rex-raptor", 332: "mai-valentine", 333: "yami-yugi", 334: "mako-tsunami", 335: "maximillion-pegasus" };
const others = list.filter((c) => !c.isMonster).sort((a, b) => a.id.localeCompare(b.id));
const byLoad = (arr) => arr.reduce((x, y) => (y.load < x.load ? y : x));
for (const c of others) {
  if (c.id === "901") { place(c, slots.find((s) => s.key === "maximillion-pegasus:3")); continue; }
  if (classicOwner[c.id]) { place(c, slots.find((s) => s.key === `${classicOwner[c.id]}:3`)); continue; }
  if (c.isField) {
    // campo de Tipo/Atributo: duelistas do tema, níveis médios/altos
    const FD = (await import("../js/fieldsData.js")).FIELD_DEFS[c.id];
    const mine = slots.filter((s) => s.level >= 3 && ((s.duelist.theme?.types || []).some((t) => FD?.boost.includes(t)) || FD?.elements.includes(s.duelist.theme?.el)));
    place(c, byLoad(mine.length ? mine : slots.filter((s) => s.level >= 3)));
    continue;
  }
  const [a, b] = pctRange[c.rarity] || [0, 1];
  place(c, byLoad(slots.filter((s) => s.idx / (slots.length - 1) >= a && s.idx / (slots.length - 1) <= b)));
}

// ---------- UR (legend) para todo duelista: Nv.3 ≥1, Nv.4 ≥2, Nv.5 ≥3 (cartas mais fortes só nos níveis altos) ----------
{
  const MIN_UR = { 3: 1, 4: 2, 5: 3 };
  const legends = list.filter((c) => c.rarity === "legend" && !infinite.has(c.id));
  const maxPow = Math.max(...legends.map(strength));
  const used = new Map(legends.map((c) => [c.id, 0]));
  for (const s of slots) for (const c of s.cards.values()) if (used.has(c.id)) used.set(c.id, used.get(c.id) + 1);
  const order = slots.filter((s) => MIN_UR[s.level]).sort((a, b) => b.level - a.level || a.idx - b.idx);
  for (const s of order) {
    const have = () => [...s.cards.values()].filter((c) => c.rarity === "legend").length;
    const pos = s.idx / (slots.length - 1); // posição na escada de dificuldade (0 fácil … 1 difícil)
    while (have() < MIN_UR[s.level]) {
      const th = s.duelist.theme || {};
      const best = legends
        .filter((c) => !s.cards.has(c.id) && strength(c) / maxPow <= pos + 0.3)
        .map((c) => {
          let v = -used.get(c.id) * 1.2 - Math.abs(strength(c) / maxPow - pos) * 3 + (deckSet(s.key).has(c.id) ? 4 : 0);
          if ((th.types || []).includes(c.monsterType)) v += 2.5;
          if (th.el && th.el === c.element) v += 1;
          return { c, v };
        })
        .sort((a, b) => b.v - a.v)[0]?.c || legends.filter((c) => !s.cards.has(c.id)).sort((a, b) => strength(a) - strength(b) || used.get(a.id) - used.get(b.id))[0];
      if (!best) break;
      place(best, s);
      used.set(best.id, used.get(best.id) + 1);
    }
  }
}

// ---------- cartas que o próprio duelista usa: sempre aparecem entre os drops dele (até 5 por desafio) ----------
for (const s of slots) {
  const pos = s.idx / (slots.length - 1);
  // carta forte demais para a posição dele na escada fica para duelistas mais fortes, mesmo que ele a use
  const mine = [...deckSet(s.key)].map((id) => byId.get(id)).filter((c) => c && !s.cards.has(c.id) && !infinite.has(c.id) && strength(c) <= (pos + 0.25) * 7500);
  mine.sort((a, b) => rk(b) - rk(a) || strength(b) - strength(a));
  let n = [...s.cards.keys()].filter((id) => deckSet(s.key).has(id)).length;
  for (const c of mine) { if (n >= 5) break; place(c, s); n++; }
}

function toDrops(cards, expected, scale = 1) {
  const arr = [...cards.values()].sort((a, b) => rk(a) - rk(b) || a.id.localeCompare(b.id));
  const sum = arr.reduce((n, c) => n + W[c.rarity], 0) || 1;
  return arr.map((c) => ({ id: c.id, p: Math.max(0.05, +Math.min(CAP[c.rarity] * scale, ((expected * 100 * W[c.rarity]) / sum) * scale).toFixed(2)) }));
}
const drops = {};
for (const s of slots) drops[s.key] = toDrops(s.cards, EXPECTED[s.level - 1]);
drops.inf = toDrops(infinite, 0.25, 0.8);

// ---------- relatório ----------
const got = new Set(Object.values(drops).flatMap((l) => l.map((x) => x.id)));
const missing = list.filter((c) => !got.has(c.id));
const sizes = slots.map((s) => drops[s.key].length);
console.log(`cartas ${list.length} | com drop ${got.size} | sem drop ${missing.length} | linhas por desafio ${Math.min(...sizes)}–${Math.max(...sizes)} | infinito ${drops.inf.length}`);
for (const [k, v] of Object.entries(decks)) {
  const cnt = {};
  for (const id of v.deck) cnt[id] = (cnt[id] || 0) + 1;
  if (v.deck.length !== 30 || Object.values(cnt).some((n) => n > 3)) console.log("DECK INVÁLIDO", k, v.deck.length);
}

// ---------- JSON legível ----------
const J = JSON.stringify;
const dl = (arr) => "[\n" + arr.map((x) => `      ${J(x)}`).join(",\n") + "\n    ]";
const txt = `{
  "version": 1,
  "decks": {
${LADDER.map((s) => `    ${J(s.key)}: ${J({ deck: decks[s.key].deck, field: decks[s.key].field })}`).join(",\n")}
  },
  "drops": {
${[...LADDER.map((s) => s.key), "inf"].map((k) => `    ${J(k)}: ${dl(drops[k])}`).join(",\n")}
  }
}
`;
if (!CHECK) {
  writeFileSync(path.join(ROOT, "data", "duelists.json"), txt);
  console.log("gravado data/duelists.json");
}
