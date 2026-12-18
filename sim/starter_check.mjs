/**
 * Deck inicial × primeiros desafios da escada: o jogador novo precisa vencer o Nv 1 do primeiro rival.
 *   node sim/starter_check.mjs [--games=200] [--n=8]
 * Falha (exit 1) se o deck inicial ficar abaixo de MIN contra o primeiro desafio.
 */
import { loadDb } from "./lib/load.mjs";
import { duel } from "./lib/duel.mjs";
import { buildStarterDeck } from "../js/cardData.js";
import { LADDER, challengeInfo } from "../js/duelistsData.js";
import { args } from "./lib/util.mjs";
import { DATA } from "../js/dataStore.js";

const a = args();
const GAMES = a.games || 200;
const N = a.n || 8;
const MIN = 0.55;
const db = await loadDb();
// --atkMin=… --atkMax=… --powerMin=… --powerMax=… testam outra faixa sem editar data/rules.json
const cfg = { ...DATA.rules.starter };
for (const k of ["atkMin", "atkMax", "powerMin", "powerMax"]) if (a[k] != null) cfg[k] = Number(a[k]);
const ids = buildStarterDeck(db.list, cfg);
const deck = { ids, field: null, relics: [], mods: { gear: {} } };
const mons = ids.map((id) => db.byId.get(id)).filter((c) => c.isMonster);
console.log(`deck inicial: ${ids.length} cartas, ${mons.length} monstros, ATK médio ${Math.round(mons.reduce((s, c) => s + c.atk, 0) / mons.length)}, HP médio ${Math.round(mons.reduce((s, c) => s + c.hp, 0) / mons.length)}`);
let first = null;
for (const c of LADDER.slice(0, N)) {
  let w = 0;
  for (let g = 0; g < GAMES; g++) if (duel(db, deck, { wave: c.key }, 7000 + g).winner === "a") w++;
  const p = w / GAMES;
  if (first == null) first = p;
  const i = challengeInfo(c.key);
  console.log(`  ${(i.name + " " + i.label).padEnd(28)} d ${c.d.toFixed(1)}  ${Math.round(p * 100)}%`);
}
console.log(first >= MIN ? `OK: ${Math.round(first * 100)}% contra o primeiro desafio (mín. ${MIN * 100}%)` : `FALHA: ${Math.round(first * 100)}% contra o primeiro desafio (mín. ${MIN * 100}%)`);
process.exit(first >= MIN ? 0 : 1);
