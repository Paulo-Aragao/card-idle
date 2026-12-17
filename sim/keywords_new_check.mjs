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
  r.allEffects = [{ type: "rescue", monsterType: "Any", hp: 100 }]; // o motor ainda aceita Any (nenhuma carta usa)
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
// Magias novas (data/spells.json): burn em %, cura em %, time (keywords só no turno), Selo Anti-Magia
{
  const { e, put } = mk();
  const f = put("enemy", 0, "069"); const f0 = e.getStats(f);
  e.castSpell("player", 0, card("972")); // Chama Purificadora: -40% do HP máx.
  ok(f.damageTaken === Math.round((f0.maxHp * 40) / 100), `burn_pct 40%: dano ${f.damageTaken} de ${f0.maxHp}`);
}
{
  const { e, put } = mk();
  const m = put("player", 0, "030"); m.damageTaken = 100000;
  e.castSpell("player", 1, card("976")); // Bênção da Vida: 50% do HP máx.
  const st = e.getStats(m);
  ok(st.hp > 0 && m.damageTaken < 100000, "heal %: curou o time");
}
{
  const { e, put } = mk();
  const a = put("player", 0, "030"); const b = put("player", 1, "041");
  e.castSpell("player", 2, card("977")); // Lâmina Vorpal: Toque Mortífero no time
  ok(e.hasEffect(a, "deathtouch") && e.hasEffect(b, "deathtouch"), "team_buff dá keyword a todo o time");
  e.endTurn();
  ok(!e.hasEffect(a, "deathtouch") && !e.hasEffect(b, "deathtouch"), "team_buff some no fim do turno");
  ok(e.hasEffect(put("player", 0, "120"), "deathtouch"), "keyword natural não é removida");
}
{
  const { e, put } = mk();
  const own = put("enemy", 0, "030");
  e.castSpell("enemy", 1, card("980")); // Selo Anti-Magia (inimigo): anula as 2 próximas Magias do jogador
  const t = put("enemy", 2, "069"); const t0 = e.getStats(t).hp;
  e.castSpell("player", 0, card("337")); e.castSpell("player", 0, card("337"));
  ok(e.getStats(t).hp === t0, "ward anula as 2 próximas Magias");
  e.castSpell("player", 0, card("337"));
  ok(e.getStats(t).hp < t0, "ward acaba depois de 2");
}
// Equipamento concede keyword; campo Toon dá Ataque Direto 2
{
  const eng2 = new BattleEngine(db, { rng: () => 0.5 });
  eng2.startMatch("yugi-muto:1", buildStarterDeck(db.list), null, [], {});
  eng2.state.player.gear = { "256": ["301"], "030": ["301"] };
  const g = eng2.createMonster("player", card("256")); // Guerreiro: afinidade com a Legendary Sword
  ok(eng2.hasEffect(g, "first_strike") && eng2.hasEffect(g, "deathtouch"), "Legendary Sword concede Primeiro Golpe a Guerreiro");
  const nog = eng2.createMonster("player", card("030")); // sem afinidade (não é Guerreiro)
  ok(card("030").monsterType === "Warrior" || !eng2.hasEffect(nog, "first_strike"), "sem afinidade, o equipamento não concede a keyword");
  const plain = eng2.createMonster("player", card("041"));
  ok(!eng2.hasEffect(plain, "first_strike"), "sem equipamento, sem keyword");
}
{
  const e = new BattleEngine(db, { rng: () => 0.5 });
  e.startMatch("yugi-muto:1", buildStarterDeck(db.list), "901", [], {});
  const toon = e.createMonster("player", card("381"));
  const dir = e.getEffects(toon).filter((x) => x.type === "direct_strike").map((x) => x.value || 1);
  ok(Math.max(...dir) >= 1 && e.getStats(toon).atk >= card("381").atk + 1000, `campo Toon: Ataque Direto (${dir})`);
}
// Standby: Magia comprada sem as 3 zonas ocupadas fica na mão e só é usada com as 3 ocupadas
{
  const e = new BattleEngine(db, { rng: () => 0.5 });
  const ev = [];
  e.onEvent = (x) => ev.push(x);
  const mons = ["030", "041", "044"], sp = "337";
  e.startMatch("yugi-muto:1", buildStarterDeck(db.list), null, [], {});
  e.state.player.deck = [sp, mons[0], mons[1], mons[2]]; // Magia primeiro
  e.state.player.zones = [null, null, null];
  e.state.enemy.deck = [];
  ev.length = 0;
  let n = 0;
  while (n++ < 12 && !e.state.player.zones.every(Boolean)) e.stepDraw();
  ok(ev.some((x) => x.type === "spell_hold"), "Magia sem 3 monstros vai para standby");
  ok(!ev.some((x) => x.type === "spell_cast" && x.side === "player"), "Magia não foi usada antes das 3 zonas");
  ok(e.state.player.zones.every(Boolean), "as 3 zonas foram preenchidas");
  e.stepDraw();
  ok(ev.some((x) => x.type === "spell_cast" && x.side === "player"), "com 3 zonas ocupadas a Magia da mão é usada");
  ok(e.state.player.hand.length === 0, "mão esvazia");
}
// Standby liberado quando o deck acaba
{
  const e = new BattleEngine(db, { rng: () => 0.5 });
  const ev = [];
  e.onEvent = (x) => ev.push(x);
  e.startMatch("yugi-muto:1", buildStarterDeck(db.list), null, [], {});
  e.state.player.deck = [];
  e.state.player.zones = [null, null, null];
  e.state.player.hand = ["337"];
  e.state.enemy.deck = ["030"]; e.state.enemy.zones = [null, null, null];
  ev.length = 0;
  e.stepDraw();
  ok(ev.some((x) => x.type === "spell_cast" && x.side === "player"), "sem deck, a Magia da mão é liberada");
}
// Controle Mental e Reborn são isentos do standby (precisam de zona vazia)
{
  const e = new BattleEngine(db, { rng: () => 0.5 });
  const ev = [];
  e.onEvent = (x) => ev.push(x);
  e.startMatch("yugi-muto:1", buildStarterDeck(db.list), null, [], {});
  e.state.player.zones = [null, null, null];
  e.state.player.deck = ["781", "030"]; // Controle Mental primeiro
  const foe = e.createMonster("enemy", card("069")); foe.sideKey = "enemy";
  e.state.enemy.zones = [foe, null, null];
  ev.length = 0;
  e.stepDraw();
  ok(!ev.some((x) => x.type === "spell_hold"), "Controle Mental não vai para standby");
  ok(e.state.player.zones[0] === foe && foe.sideKey === "player", "Controle Mental rouba o monstro na zona vazia");
}
// Deuses Egípcios: 1 cópia por deck e imunes a Controle Mental; cartas removidas não existem mais
{
  const { maxCopies } = await import("../js/rulesData.js");
  for (const g of ["832", "833", "834"]) ok(maxCopies(g) === 1, `Deus ${g}: 1 cópia por deck`);
  const { e, put } = mk();
  const god = put("enemy", 0, "832");
  ok(e.hasEffect(god, "spellproof"), "Obelisco é imune a Magias (Controle Mental)");
  for (const gone of ["380", "866", "889"]) ok(!db.byId.has(gone), `carta removida do jogo: ${gone}`);
}
// Poder Sombrio por Elemento e Resgate sempre de Tipo (v2)
{
  const { e, put } = mk();
  const g = put("player", 0, "168"); // Darkfire Dragon: Poder Sombrio de Fogo
  const a0 = e.getStats(g).atk;
  e.state.player.graveyardMonsters.push(card("041"), card("168"), card("157")); // Luz, Fogo, Fogo
  const fire = e.state.player.graveyardMonsters.filter((c) => c.element === "Fire").length;
  const v = card("168").effects.find((x) => x.type === "grave_power").value;
  ok(e.getStats(g).atk === a0 + fire * v, `grave_power por elemento: ${a0}→${e.getStats(g).atk} (${fire} de Fogo × ${v})`);
  for (const c of db.list.filter((x) => x.isMonster)) for (const ef of c.effects) if (ef.type === "rescue") ok(ef.monsterType && ef.monsterType !== "Any", `Resgate ${c.id} tem Tipo específico`);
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
console.log(`OK: weaken, legacy, channel, rescue X, slayer X, Magias novas, gear com keyword, campo Toon; ${withNew.length} cartas novas; maxSteps ${maxSteps}`);
