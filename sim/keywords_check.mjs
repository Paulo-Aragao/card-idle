/** Cenários de borda das keywords rescue / first_strike / sturdy (uma vez) / piercing (vence a batalha). node sim/keywords_check.mjs */
import { loadDb } from "./lib/load.mjs";
import { buildStarterDeck, createRng } from "../js/cardData.js";
import { BattleEngine } from "../js/battleEngine.js";
const db = await loadDb();
const ev = { rescue: 0, rescueFound: 0, rescueSummon: 0, first: 0, sturdy: 0, pierce: 0 };
let maxSteps = 0, forced = 0, sturdyTwice = 0, rescueHp = 0, rescueBad = 0;
const rescueIds = db.list.filter((c) => (c.effects || []).some((e) => e.type === "rescue")).map((c) => c.id);
console.log("cartas com rescue:", rescueIds.length);
const tribal = (type, n = 30) => {
  const pool = db.list.filter((c) => c.isMonster && c.monsterType === type).sort((a, b) => b.power - a.power);
  const ids = [];
  for (let i = 0; ids.length < n; i++) ids.push(pool[i % pool.length].id);
  return ids;
};
const decks = [
  [...rescueIds.flatMap((i) => [i, i, i])].slice(0, 30).concat(buildStarterDeck(db.list).slice(0, 30)).slice(0, 30),
  tribal("Warrior"), tribal("Machine"), buildStarterDeck(db.list),
];
for (let d = 0; d < decks.length; d++) for (let wave = 1; wave <= 14; wave++) for (let g = 0; g < 15; g++) {
  const used = new Map();
  const rescueHpPct = {};
  const eng = new BattleEngine(db, { rng: createRng(d * 9973 + wave * 131 + g), onEvent: (e, st) => {
    if (e.type === "keyword") {
      if (e.keyword === "rescue") { ev.rescue++; if (e.found) { ev.rescueFound++; rescueHpPct[e.side + e.lane] = (e.sourceCard.effects.find((x) => x.type === "rescue") || {}).hp || 0; } }
      if (e.keyword === "sturdy") { ev.sturdy++; if (used.get(e.uid)) sturdyTwice++; used.set(e.uid, true); }
      if (e.keyword === "piercing") ev.pierce++;
    }
    if (e.type === "summon" && e.source === "rescue") {
      ev.rescueSummon++;
      const m = st[e.side].zones[e.lane];
      const pct = rescueHpPct[e.side + e.lane] || 0;
      const sm = eng.getStats(m);
      const okHp = pct ? sm.hp === Math.max(1, Math.min(sm.maxHp - 1, Math.round(sm.maxHp * (pct / 100)))) || sm.hp >= sm.maxHp - 1 : sm.hp === 1;
      if (!okHp) rescueBad++; else rescueHp++;
    }
    if (e.type === "combat_calc" && e.firstStrike) ev.first++;
  } });
  eng.startMatch(wave, decks[d], null, []);
  let steps = 0;
  while (!eng.isOver() && steps < 20000) { eng.step(); steps++; }
  maxSteps = Math.max(maxSteps, steps);
  if (steps >= 20000) forced++;
}
console.log(ev, { maxSteps, forced, sturdyTwice, rescueHp1: rescueHp, rescueNot1: rescueBad });
