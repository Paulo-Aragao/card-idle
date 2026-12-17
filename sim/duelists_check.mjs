// Valida data/duelists.json: decks de 30 (máx. cópias), campos válidos, toda carta com drop, drops coerentes.
import { loadDb } from "./lib/load.mjs";
import { getDuelistData } from "../js/cardData.js";
import { maxCopies } from "../js/rulesData.js";
import { LADDER } from "../js/duelistsData.js";
const db = await loadDb();
const { decks, drops } = getDuelistData();
let bad = 0;
const fail = (m) => { bad++; console.log("ERRO", m); };
for (const s of LADDER) {
  const t = decks[s.key];
  if (!t) { fail(`${s.key}: sem deck`); continue; }
  if (t.deck.length !== 30) fail(`${s.key}: ${t.deck.length} cartas`);
  const cnt = {};
  for (const id of t.deck) {
    const c = db.byId.get(id);
    if (!c) fail(`${s.key}: carta ${id} inexistente`);
    else if (c.offDeck) fail(`${s.key}: ${c.name} é campo/equip.`);
    cnt[id] = (cnt[id] || 0) + 1;
    if (cnt[id] > maxCopies(id)) fail(`${s.key}: ${id} excede cópias`);
  }
  if (t.field && !db.byId.get(t.field)?.isField) fail(`${s.key}: campo ${t.field} inválido`);
  if (!drops[s.key]?.length) fail(`${s.key}: sem drops`);
}
const got = new Set();
for (const [k, l] of Object.entries(drops)) for (const d of l) {
  if (!db.byId.has(d.id)) fail(`${k}: drop ${d.id} inexistente`);
  if (!(d.p > 0 && d.p <= 100)) fail(`${k}: p inválido ${d.p}`);
  got.add(d.id);
}
// toda carta que um rival usa precisa poder cair de algum duelista (nada "impossível de conseguir" em deck de NPC)
for (const [k, t] of Object.entries(decks)) for (const id of new Set(t.deck)) if (!got.has(id)) fail(`${k}: ${db.byId.get(id)?.name || id} está no deck mas não cai de ninguém`);
const miss = db.list.filter((c) => !c.ritualOnly && !got.has(c.id)); // monstros Ritual só nascem de Magia de Ritual (não dropam)
if (miss.length) fail(`${miss.length} cartas sem drop: ${miss.slice(0, 8).map((c) => c.name).join(", ")}`);
console.log(bad ? `${bad} problema(s)` : `OK: ${LADDER.length} decks válidos, ${db.list.length} cartas com drop, infinito ${drops.inf.length}`);
process.exit(bad ? 1 : 0);
