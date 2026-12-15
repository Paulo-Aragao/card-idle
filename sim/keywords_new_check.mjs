/** Cenários de borda das keywords novas: weaken, legacy, channel, rescue X, slayer X, aura X. node sim/keywords_new_check.mjs */
import { loadDb } from "./lib/load.mjs";
import { BattleEngine } from "../js/battleEngine.js";
import { buildStarterDeck } from "../js/cardData.js";

const db = await loadDb();
const errors = [];
const ok = (c, m) => { if (!c) errors.push(m); };
const card = (id) => db.byId.get(id);
const mk = () => {
  const e = new BattleEngine(db, { rng: () => 0.5 });
  const ev = [];
  e.onEvent = (x) => ev.push(x);
  e.startMatch("yugi-muto:1", buildStarterDeck(db.list), null, [], {});
  ev.length = 0;
  const put = (side, lane, id) => { const m = e.createMonster(side, card(id)); m.sideKey = side; e.state[side].zones[lane] = m; return m; };
  return { e, ev, put };
};
const ID = { weakenStrike: "148", weakenDeath: "203", legacy: "859", channel: "035", rescue: "582", slayerFiend: "704", slayerDark: "389", plain: "030", spell: null };

// Enfraquecer ao golpear: o oposto perde ATK para sempre; ao morrer: idem
{
  const { e, ev, put } = mk();
  const a = put("player", 0, ID.weakenStrike); const d = put("enemy", 0, "369"); // Wall Shadow 1600/3000 sobrevive
  const before = e.getStats(d).atk;
  e.executeStrike("player", 0);
  const cut = Math.round(before * 0.1);
  ok(e.getStats(d).atk === Math.max(100, before - cut), `weaken strike: ATK ${before} → ${e.getStats(d).atk} (-10%)`);
  ok(ev.some((x) => x.keyword === "weaken" && x.pct === 10 && x.amount === Math.min(cut, before - 100)), "weaken strike emite evento");
  const mid = e.getStats(d).atk; e.executeStrike("player", 0);
  ok(e.getStats(d).atk < mid, "weaken acumula (10% do ATK atual de novo)");
  e.executeStrike("player", 0); e.executeStrike("player", 0);
  ok(e.getStats(d).atk >= 100, "weaken respeita o piso de 100 ATK");
}
{
  const { e, ev, put } = mk();
  const a = put("player", 1, ID.weakenDeath); const d = put("enemy", 1, "022");
  const before = e.getStats(d).atk;
  e.destroyMonster("player", 1, "combat");
  ok(e.getStats(d).atk === before - Math.round(before * 0.25), `weaken death: ${before} → ${e.getStats(d).atk} (-25%)`);
}
// Legado: divide X%/Y% entre os sobreviventes do turno, só no fim do turno
{
  const { e, ev, put } = mk();
  const a = put("player", 0, ID.legacy); const h1 = put("player", 1, ID.plain); const h2 = put("player", 2, ID.plain);
  const st = e.getStats(a);
  const h1a = e.getStats(h1).atk, h1h = e.getStats(h1).maxHp;
  e.destroyMonster("player", 0, "combat");
  ok(e.getStats(h1).atk === h1a, "legacy não paga antes do fim do turno");
  e.payLegacies();
  const wantA = Math.round((st.atk * 0.5) / 2), wantH = Math.round((st.maxHp * 0.5) / 2);
  ok(e.getStats(h1).atk === h1a + wantA && e.getStats(h1).maxHp === h1h + wantH && e.getStats(h2).atk === h1a + wantA, `legacy divide entre 2 herdeiros (+${wantA}/+${wantH})`);
  ok(ev.some((x) => x.keyword === "legacy" && x.heirs.length === 2), "legacy emite evento com herdeiros");
  // morrer no mesmo turno que o herdeiro: o herdeiro morto não recebe
  const b = put("player", 0, ID.legacy); e.destroyMonster("player", 0, "combat"); e.destroyMonster("player", 1, "combat");
  const h2b = e.getStats(h2).atk; e.payLegacies();
  ok(e.getStats(h2).atk > h2b, "legacy vai só para quem sobreviveu");
  const c = put("player", 0, ID.legacy); e.destroyMonster("player", 0, "combat"); e.destroyMonster("player", 2, "combat"); e.payLegacies();
  ok(true, "legacy sem herdeiros não quebra");
}
// Canalizar: só magia usada pelo próprio lado
{
  const { e, ev, put } = mk();
  const m = put("player", 0, ID.channel); const o = put("enemy", 0, ID.channel);
  const spell = db.list.find((c) => c.category === "Magic" && !c.offDeck && c.spellProfile?.kind === "heal") || db.list.find((c) => c.category === "Magic" && !c.offDeck && !c.isField);
  const a0 = e.getStats(m), o0 = e.getStats(o);
  e.castSpell("player", 0, spell);
  const pct = card(ID.channel).effects.find((x) => x.type === "channel").pct;
  ok(e.getStats(m).atk === a0.atk + Math.round((a0.atk * pct) / 100) && e.getStats(m).maxHp >= a0.maxHp + Math.round((a0.maxHp * pct) / 100), `channel ${pct}%: ${a0.atk}→${e.getStats(m).atk}`);
  ok(e.getStats(o).atk === o0.atk, "channel: magia do outro lado não conta");
}
// Resgate Qualquer: revive o mais forte de QUALQUER Tipo, do Cemitério próprio ou inimigo, com o HP do efeito
{
  const { e, ev, put } = mk();
  const r = put("player", 0, ID.rescue);
  const side = e.state.player;
  side.graveyardMonsters.push(card("030"), card("097")); // Zumbis fracos no meu Cemitério
  e.state.enemy.graveyardMonsters.push(card("041")); // Guerreiro mais forte no Cemitério inimigo
  const best = [card("030"), card("097"), card("041")].sort((x, y) => y.power - x.power)[0];
  e.destroyMonster("player", 0, "combat");
  ok(side.pendingRecruit[0]?.id === best.id && side.pendingRescue[0] === 100, `rescue Any revive o mais forte de qualquer cemitério (${side.pendingRecruit[0]?.name})`);
  ok(ev.some((x) => x.keyword === "rescue" && x.found), "rescue emite evento");
}
// Resgate X (Tipo): só revive o Tipo pedido (efeito injetado, volta com 1 HP)
{
  const { e, put } = mk();
  const r = put("player", 0, ID.rescue);
  r.allEffects = [{ type: "rescue", monsterType: "Zombie" }];
  const side = e.state.player;
  side.graveyardMonsters.push(card("030"), card("097"), card("041"));
  e.destroyMonster("player", 0, "combat");
  ok(side.pendingRecruit[0]?.id === "097" && side.pendingRescue[0] === true, `rescue Zombie revive o mais forte Zumbi (${side.pendingRecruit[0]?.name})`);
}
// Caçador X: por Tipo e por Elemento (campo + cemitério)
{
  const { e, put } = mk();
  const s = put("player", 0, ID.slayerFiend); const f = put("enemy", 0, "022"); // Fiend/Dark
  const base = card(ID.slayerFiend).atk;
  ok(e.getStats(s).atk === base + 300, `slayer Fiend: ${e.getStats(s).atk} (esperado ${base + 300})`);
  e.state.enemy.graveyardMonsters.push(card("087"));
  ok(e.getStats(s).atk === base + 600, "slayer conta o cemitério");
  const d = put("player", 1, ID.slayerDark);
  const darks = 1 + 1; // Summoned Skull (campo) + Dark Chimera (GY)
  ok(e.getStats(d).atk === card(ID.slayerDark).atk + 250 * darks, `slayer Dark por elemento: ${e.getStats(d).atk}`);
}
// Dados: nenhuma keyword antiga sobrando e cartas atribuídas existem
const KNOWN = new Set(["piercing","deathtouch","sturdy","reflect","fury","lifesteal","recruit","first_strike","rescue","direct_strike","aura","negate_traps","spellproof","grave_power","slayer","weaken","legacy","channel"]);
for (const c of db.list) for (const ef of c.effects || []) ok(KNOWN.has(ef.type), `${c.id}: keyword desconhecida ${ef.type}`);
// partidas completas com as cartas novas terminam
const withNew = db.list.filter((c) => (c.effects || []).some((x) => ["weaken", "legacy", "channel", "rescue", "slayer"].includes(x.type))).map((c) => c.id);
let maxSteps = 0;
for (let g = 0; g < 40; g++) {
  const eng = new BattleEngine(db, { rng: Math.random });
  const deck = [...withNew, ...withNew, ...withNew].slice(0, 30);
  while (deck.length < 30) deck.push(...buildStarterDeck(db.list).slice(0, 30 - deck.length));
  eng.startMatch("yugi-muto:1", deck, null, [], {});
  let n = 0; while (!eng.isOver() && n < 3000) { eng.step(); n++; }
  maxSteps = Math.max(maxSteps, n);
  ok(eng.isOver() && n < 3000, `duelo ${g} termina (${n})`);
}
if (errors.length) { console.error("FALHA:\n- " + errors.join("\n- ")); process.exit(1); }
console.log(`OK: weaken, legacy, channel, rescue X, slayer X; ${withNew.length} cartas novas; maxSteps ${maxSteps}`);
