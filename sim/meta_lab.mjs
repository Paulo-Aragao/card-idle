/**
 * Laboratório do rebalance: aplica uma variante (overlay de efeitos + ajuste de Magias) em memória e mede cada
 * arquétipo contra os decks de força bruta e entre si. Nada é gravado em data/.
 *   node sim/meta_lab.mjs --v=A --games=100
 * Variantes em sim/meta_variants.mjs: { effects: {id: [...] | null}, spells: {id: {campo: valor}} }.
 */
import { DATA } from "../js/dataStore.js";
import { loadDb } from "./lib/load.mjs";
import { DeckLab, validateDeck } from "./lib/decks.mjs";
import { equipRoster, roundRobin } from "./tournament.mjs";
import { roster, extraRoster } from "./meta_effects.mjs";
import { VARIANTS } from "./meta_variants.mjs";
import { pct, args } from "./lib/util.mjs";

const a = args();
const name = a.v || "base";
const games = a.games || 100;
const v = VARIANTS[name] || {};
for (const [id, eff] of Object.entries(v.effects || {})) {
  const k = String(id).padStart(3, "0");
  if (eff === null) delete DATA.effects[k];
  else DATA.effects[k] = eff;
}
if (v.grants) {
  for (const k of Object.keys(DATA.gear.grants)) delete DATA.gear.grants[k];
  Object.assign(DATA.gear.grants, v.grants);
}
if (v.rules) Object.assign(DATA.rules.rules, v.rules); // regras (data/rules.json): handLogic, directHitLoses...
if (v.exodia) Object.assign(DATA.rituals.rules.exodia, v.exodia);
for (const [id, bonus] of Object.entries(v.ritualBonus || {})) DATA.rituals.defs[id].bonus = bonus; // bônus ATK/HP do monstro Ritual por Magia
if (v.ritualBonusAll != null) for (const d of Object.values(DATA.rituals.defs)) if (!d.exodia) d.bonus = v.ritualBonusAll;
if (v.toonField) DATA.fields.defs["901"].keywords = v.toonField;
if (v.toonStats) Object.assign(DATA.fields.defs["901"], v.toonStats);
const db = await loadDb();
for (const [id, patch] of Object.entries(v.spells || {})) {
  const c = db.byId.get(String(id).padStart(3, "0"));
  if (!c) throw new Error("magia inexistente " + id);
  Object.assign(c.spellProfile, patch);
}
const lab = new DeckLab(db);
const tier = a.tier || "end";
const r = equipRoster(lab, a.extra ? roster(lab, tier).concat(extraRoster(lab, tier)) : roster(lab, tier), tier);
const only = a.only ? String(a.only).split(",") : null;
if (only) for (let i = r.length - 1; i >= 0; i--) if (!only.includes(r[i].key)) r.splice(i, 1);
const bad = r.map(validateDeck).filter(Boolean);
if (bad.length) throw new Error(bad.join(", "));
const res = roundRobin(db, r, games);
const idx = Object.fromEntries(r.map((d, i) => [d.key, i]));
const brutes = r.filter((d) => d.group === "Força bruta" || d.group === "Tribal").map((d) => d.key);
const line = (k) => {
  const i = idx[k];
  const vsB = brutes.filter((b) => b !== k).map((b) => res.M[i][idx[b]]);
  return `${k.padEnd(18)} méd ${pct(res.rows.find((x) => x.i === i).avg).padStart(4)} | vs brutes ${vsB.map((x) => pct(x).padStart(4)).join(" ")}`;
};
console.log(`== ${name} [${tier}] ${v.label || ""} | brutes: ${brutes.join(", ")}`);
for (const row of res.rows) console.log(line(row.deck.key));
console.log("forçados", res.forced, "/", res.total);
