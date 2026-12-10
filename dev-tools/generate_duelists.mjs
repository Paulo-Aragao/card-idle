/**
 * Gera data/duelists.json: o deck de cada desafio e as tabelas de drop de cada duelista × nível + do Torneio Infinito.
 *   node dev-tools/generate_duelists.mjs            # grava data/duelists.json
 *   node dev-tools/generate_duelists.mjs --check    # só o relatório
 * Depois refine no editor (python dev-tools/server.py). Rodar de novo SOBRESCREVE as edições.
 *
 * Fonte narrativa: dev-tools/lore/grupo-*.json (decks e drops citados por duelista × nível).
 *   Override manual: dev-tools/lore/owners.json  { "id": { "owner": "slug", "levels": [1] } }.
 * Regras de drop:
 *   - UM DONO por carta: se a lore cita a carta em vários duelistas, fica o mais coerente (ás da escada,
 *     carta do deck dele, tema) e só ele a dropa, nos níveis em que a lore a cita. Sem segundo dono.
 *   - Carta sem dono na lore: vai para UMA tabela, a de melhor encaixe (deck que a usa, tema, faixa de poder).
 *   - Campos: clássicos com o dono de sempre; de Tipo/Atributo, duelistas do tema, níveis 3–5.
 *   - Secretas: só Nv.5, máximo 1 por tabela. Magias/armadilhas UR: só Nv.4–5, máximo 1 por tabela.
 *     Monstros lendários: Nv.3+. Torneio Infinito: secretas e monstros de poder ≥ INFINITE_POWER.
 * Drops: p = % por vitória (cada linha rola sozinha); soma esperada ≈ EXPECTED[nível].
 */
import { readFileSync, readdirSync, existsSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { loadDb } from "../sim/lib/load.mjs";
import { getWaveConfig, setDuelistData } from "../js/cardData.js";
import { LADDER, DUELIST_BY_SLUG, parseKey } from "../js/duelistsData.js";
import { maxCopies } from "../js/rulesData.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const INFINITE_POWER = 6500;
const EXPECTED = [0.45, 0.55, 0.65, 0.8, 0.95]; // cartas esperadas por vitória no Nv.1..5
const W = { common: 1, rare: 0.5, super: 0.2, legend: 0.06, secret: 0.012 };
const CAP = { common: 22, rare: 11, super: 4.5, legend: 1.6, secret: 0.4 };
const TOON = ["381", "727", "728", "729", "767", "872"];
const CLASSIC_OWNER = { 330: "weevil-underwood", 331: "rex-raptor", 332: "mai-valentine", 333: "yami-yugi", 334: "mako-tsunami", 335: "maximillion-pegasus" };

// ---------- lore e overrides (dev-tools/lore/) ----------
const LORE_DIR = path.join(ROOT, "dev-tools", "lore");
const lore = {};
if (existsSync(LORE_DIR)) {
  for (const f of readdirSync(LORE_DIR).filter((f) => f.startsWith("grupo-") && f.endsWith(".json")).sort()) Object.assign(lore, JSON.parse(readFileSync(path.join(LORE_DIR, f), "utf8")));
}
const OVR = existsSync(path.join(LORE_DIR, "owners.json")) ? JSON.parse(readFileSync(path.join(LORE_DIR, "owners.json"), "utf8")) : {};
const loreLevel = (slug, lv) => lore[slug]?.levels?.[String(lv)];

const db = await loadDb();
setDuelistData({}); // gera do zero, sem os decks salvos
const list = db.list;
const byId = db.byId;
const isUR = (c) => c.rarity === "legend" && !c.isMonster && !c.isField;
const rk = (c) => ["common", "rare", "super", "legend", "secret"].indexOf(c.rarity);

// monta um deck de 30 respeitando cópias e campo/equipamento; completa com o fallback se faltar carta
const fixDeck = (ids, fallback) => {
  const out = [];
  const cnt = new Map();
  const add = (id) => {
    const c = byId.get(id);
    if (!c || c.offDeck || c.isField || out.length >= 30) return;
    const n = cnt.get(id) || 0;
    if (n >= maxCopies(id)) return;
    out.push(id);
    cnt.set(id, n + 1);
  };
  ids.forEach(add);
  fallback.forEach(add);
  return out;
};

// ---------- decks ----------
const decks = {};
const deckWarn = [];
for (const s of LADDER) {
  const cfg = getWaveConfig(s.key, list);
  const { slug, level } = parseKey(s.key);
  const L = loreLevel(slug, level);
  let ids = cfg.deckIds.slice();
  if (L?.deck) {
    if (L.deck.length !== 30) deckWarn.push(`${s.key}: deck da lore com ${L.deck.length} cartas`);
    ids = fixDeck(L.deck, cfg.deckIds);
  }
  decks[s.key] = { deck: ids.slice().sort(), field: cfg.fieldId || null };
}
// Pegasus Nv.3 sem lore: deck Toon com o Mundo Toon
if (!loreLevel("maximillion-pegasus", 3)?.deck) {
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
for (const c of list) if (c.isMonster && (c.rarity === "secret" || c.power >= INFINITE_POWER)) infinite.set(c.id, c);
const aceLevel = {}; // slug → { id → menor nível}
for (const d of DUELIST_BY_SLUG.values()) for (const [lv, ids] of Object.entries(d.aces || {})) for (const id of ids) (aceLevel[d.slug] ||= {})[id] ??= Number(lv);

// gating: a carta pode cair neste desafio?
const gateOK = (c, s) => {
  const cards = [...s.cards.values()];
  if (c.rarity === "secret") return s.level >= 5 && !cards.some((x) => x.rarity === "secret");
  if (isUR(c)) return s.level >= 4 && !cards.some(isUR);
  if (c.rarity === "legend" && c.isMonster) return s.level >= 3;
  return true;
};

// dono de uma carta citada na lore: um único duelista, nos níveis em que ele a cita
const occ = new Map(); // id → [{ slug, lv }]
for (const [slug, e] of Object.entries(lore)) for (const [lv, L] of Object.entries(e.levels || {})) for (const id of L.drops || []) {
  if (!occ.has(id)) occ.set(id, []);
  occ.get(id).push({ slug, lv: Number(lv) });
}
const ownerOf = (c) => {
  const o = OVR[c.id];
  const occs = occ.get(c.id) || [];
  if (o) {
    const lvls = o.levels || occs.filter((x) => x.slug === o.owner).map((x) => x.lv);
    return { slug: o.owner, levels: new Set(lvls.length ? lvls : [1, 2, 3, 4, 5]) };
  }
  if (!occs.length) return null;
  let best = null;
  for (const slug of [...new Set(occs.map((x) => x.slug))]) {
    const th = DUELIST_BY_SLUG.get(slug)?.theme || {};
    const mine = occs.filter((x) => x.slug === slug);
    let v = mine.length * 0.5;
    if (aceLevel[slug]?.[c.id]) v += 10;
    if (ownDecks[slug]?.has(c.id)) v += 4;
    if (mine.some((x) => deckSet(`${slug}:${x.lv}`).has(c.id))) v += 2;
    if ((th.types || []).includes(c.monsterType)) v += 2;
    if (th.el && th.el === c.element) v += 1;
    if (!best || v > best.v) best = { slug, v, levels: new Set(mine.map((x) => x.lv)) };
  }
  return { slug: best.slug, levels: best.levels };
};

// 1) donos da lore (cada carta em um só duelista)
const owned = new Set();
let loreRefs = 0;
for (const [, L] of Object.entries(lore)) for (const lv of Object.values(L.levels || {})) loreRefs += (lv.drops || []).length;
for (const c of list) {
  if (c.isField) continue;
  const o = ownerOf(c);
  if (!o) continue;
  const forced = !!OVR[c.id]; // override manual vale mesmo fora do gating (ex.: lendária no Nv.1)
  for (const lv of o.levels) {
    const s = slots.find((x) => x.duelist.slug === o.slug && x.level === lv);
    if (s && (forced || gateOK(c, s))) { place(c, s); owned.add(c.id); }
  }
}
const lostRefs = loreRefs - [...slots].reduce((n, s) => n + [...s.cards.values()].filter((c) => (occ.get(c.id) || []).some((x) => x.slug === s.duelist.slug && x.lv === s.level)).length, 0);

// 2) campos: clássicos com o dono de sempre; de Tipo/Atributo, duelistas do tema
const FD_MODULE = await import("../js/fieldsData.js");
for (const c of list.filter((x) => x.isField)) {
  if (c.id === "901") { place(c, slots.find((s) => s.key === "maximillion-pegasus:3")); continue; }
  if (CLASSIC_OWNER[c.id]) { place(c, slots.find((s) => s.key === `${CLASSIC_OWNER[c.id]}:3`)); continue; }
  const FD = FD_MODULE.FIELD_DEFS[c.id];
  const mine = slots.filter((s) => s.level >= 3 && ((s.duelist.theme?.types || []).some((t) => FD?.boost.includes(t)) || FD?.elements.includes(s.duelist.theme?.el)));
  const cands = mine.length ? mine : slots.filter((s) => s.level >= 3);
  place(c, cands.reduce((x, y) => (y.load < x.load ? y : x)));
}

// 3) cartas sem dono na lore: uma única tabela, a de melhor encaixe
const powerOrder = list.filter((c) => c.isMonster && !infinite.has(c.id)).sort((a, b) => a.power - b.power);
const powerPos = new Map(powerOrder.map((c, k) => [c.id, k / Math.max(1, powerOrder.length - 1)]));
const TARGET = { common: 0.2, rare: 0.45, super: 0.7, legend: 0.9, secret: 1 };
const uncovered = [];
for (const c of list) {
  if (c.isField || owned.has(c.id) || infinite.has(c.id)) continue;
  const target = c.isMonster ? powerPos.get(c.id) ?? 0.5 : TARGET[c.rarity] ?? 0.5;
  const cands = slots.filter((s) => gateOK(c, s));
  if (!cands.length) { uncovered.push(c.id); continue; }
  const score = (s) => {
    const th = s.duelist.theme || {};
    const pos = s.idx / (slots.length - 1);
    let v = -Math.abs(pos - target) * 6 - s.load * 1.0; // carga alta espalha as sem dono pelas tabelas vazias
    if (deckSet(s.key).has(c.id)) v += 8;
    else if (ownDecks[s.duelist.slug].has(c.id)) v += 4;
    if ((th.types || []).includes(c.monsterType)) v += 3;
    if (th.el && th.el === c.element) v += 1.5;
    const al = aceLevel[s.duelist.slug]?.[c.id];
    if (al && s.level >= al) v += 10;
    return v;
  };
  place(c, cands.sort((a, b) => score(b) - score(a))[0]);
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
const dupOwners = [...new Set(list.map((c) => c.id))].filter((id) => slots.filter((s) => s.cards.has(id)).reduce((n, s) => (s.duelist ? n.add(s.duelist.slug) : n), new Set()).size > 1);
console.log(`cartas ${list.length} | com drop ${got.size} | sem drop ${missing.length} | linhas por desafio ${Math.min(...sizes)}–${Math.max(...sizes)} | infinito ${drops.inf.length}`);
console.log(`lore: ${loreRefs} citações → ${owned.size} cartas com dono da lore; ${lostRefs} citações descartadas (dono único / gating) | dono duplo: ${dupOwners.length}`);
for (const w of deckWarn) console.log("AVISO", w);
for (const id of uncovered) console.log("SEM LUGAR (gating)", id, byId.get(id)?.name);
for (const [k, v] of Object.entries(decks)) {
  const cnt = {};
  for (const id of v.deck) cnt[id] = (cnt[id] || 0) + 1;
  if (v.deck.length !== 30 || Object.values(cnt).some((n) => n > 3)) console.log("DECK INVÁLIDO", k, v.deck.length);
}
const urByLevel = [1, 2, 3, 4, 5].map((lv) => slots.filter((s) => s.level === lv).reduce((n, s) => n + [...s.cards.values()].filter(isUR).length, 0));
console.log(`UR (magias/armadilhas) por nível somadas nas tabelas: Nv1 ${urByLevel[0]} · Nv2 ${urByLevel[1]} · Nv3 ${urByLevel[2]} · Nv4 ${urByLevel[3]} · Nv5 ${urByLevel[4]}`);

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
