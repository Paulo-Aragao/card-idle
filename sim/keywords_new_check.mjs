/** Cenários de borda das keywords novas: weaken, legacy, channel, rescue X, slayer X, aura X. node sim/keywords_new_check.mjs */
import { loadDb } from "./lib/load.mjs";
import { BattleEngine } from "../js/battleEngine.js";
import { buildStarterDeck } from "../js/cardData.js";
import { RULES } from "../js/rulesData.js";
import { RITUAL_RULES } from "../js/ritualsData.js";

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
// Standby (regra antiga, `handLogic: false`): Magia comprada sem as 3 zonas ocupadas fica na mão e só é usada com as 3 ocupadas
RULES.handLogic = false;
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
RULES.handLogic = true;
// Deuses Egípcios: 1 cópia por deck e imunes a Controle Mental; cartas removidas não existem mais
{
  const { maxCopies } = await import("../js/rulesData.js");
  for (const g of ["832", "833", "834"]) ok(maxCopies(g) === 1, `Deus ${g}: 1 cópia por deck`);
  const { e, put } = mk();
  const god = put("enemy", 0, "832");
  ok(e.hasEffect(god, "spellproof"), "Obelisco é imune a Magias (Controle Mental)");
  ok(!db.byId.has("866") && !db.byId.has("890"), "reimpressão #866 e Dragon Master Knight removidos");
  ok(card("380").ritualOnly && card("889").ritualOnly && card("380").offDeck, "Ultimate Dragon e Dragão de Cinco Cabeças só nascem de ritual (offDeck)");
}
// ===== Mão persistente, Rituais jogáveis, Exodia e golpe sem defesa =====
{
  // Magia de apoio espera a hora certa: Raigeki segura com 1 inimigo, usa com 2
  const { e, ev, put } = mk();
  put("player", 0, "030"); put("player", 1, "041"); put("player", 2, "044");
  put("enemy", 0, "069");
  e.state.player.hand = ["337"]; e.state.player.deck = ["030"]; e.state.enemy.deck = ["030"];
  e.stepDraw();
  ok(!ev.some((x) => x.type === "spell_cast"), "Raigeki fica na mão com só 1 inimigo");
  put("enemy", 1, "069");
  e.stepDraw();
  ok(ev.some((x) => x.type === "spell_cast" && x.side === "player"), "Raigeki sai da mão quando há 2 inimigos");
}
{
  // Ritual pronto preenche a vaga: Gate Guardian com Sanga + Kazejin + Suijin no Cemitério (e bane o custo)
  const { e, ev, put } = mk();
  put("player", 0, "030"); put("player", 1, "041");
  const p = e.state.player;
  p.graveyardMonsters = ["371", "372", "373", "030"].map(card); p.graveyard = 4;
  p.hand = ["667"]; p.deck = ["030"];
  e.state.enemy.deck = ["030"]; put("enemy", 0, "069");
  e.stepDraw();
  const gg = p.zones[2];
  ok(gg && gg.card.id === "374", "Gate Guardian Ritual invoca o Gate Guardian (carta azul)");
  ok(card("374").frame !== "x" && card("374").ritualOnly, "Gate Guardian é ritualOnly");
  ok(p.banished.length === 3 && p.graveyardMonsters.length === 1, "o custo foi banido do Cemitério");
  ok(ev.some((x) => x.type === "spell_cast" && x.ritual?.monster?.id === "374"), "evento de ritual emitido");
}
{
  // Ritual sem condição fica na mão (não gasta a carta)
  const { e, ev, put } = mk();
  put("player", 0, "030"); put("player", 1, "041");
  const p = e.state.player;
  p.graveyardMonsters = [card("371")]; p.graveyard = 1;
  p.hand = ["667"]; p.deck = []; e.state.enemy.deck = [];
  e.stepDraw();
  ok(p.hand.includes("667") && !p.zones[2], "Ritual sem custo pago fica na mão");
}
{
  // Dragão de Cinco Cabeças: 5 Dragões no Cemitério
  const { e, put } = mk();
  put("player", 0, "030");
  const p = e.state.player;
  const dragons = db.list.filter((c) => c.isMonster && c.monsterType === "Dragon" && !c.ritualOnly).slice(0, 6);
  p.graveyardMonsters = dragons; p.graveyard = 6; p.hand = ["981"]; p.deck = [];
  e.state.enemy.deck = [];
  e.stepDraw();
  ok(p.zones[1]?.card.id === "889" && p.banished.length === 5, "Ritual do Dragão de Cinco Cabeças bane 5 Dragões e invoca");
}
{
  // Exodia: peças ficam na mão; contrato com 5 peças (mão + Cemitério) invoca (summon) ou vence (win)
  const old = { ...RITUAL_RULES.exodia };
  for (const mode of ["summon", "win"]) {
    RITUAL_RULES.exodia.contract = mode;
    const { e, ev } = mk();
    const p = e.state.player;
    p.zones = [null, null, null];
    p.deck = ["017", "018"]; p.graveyardMonsters = ["019", "020", "021"].map(card); p.graveyard = 3; p.hand = ["982"];
    e.state.enemy.deck = ["030"]; e.state.enemy.zones = [e.createMonster("enemy", card("030")), null, null];
    e.stepDraw(); e.stepDraw();
    ok(p.hand.includes("017") && p.hand.includes("018") && !p.zones.some((z) => z?.card.id === "017"), "peças de Exodia ficam na mão (não entram em campo)");
    e.stepDraw();
    if (mode === "summon") ok(p.zones.some((z) => z?.card.id === "021" && e.getStats(z).atk >= 4000), "contrato (summon) invoca Exodia com bônus");
    else ok(e.isOver() && e.state.result === "win", "contrato (win) vence o duelo");
  }
  Object.assign(RITUAL_RULES.exodia, old);
  // natural: 5 peças na mão vencem (se ligado)
  RITUAL_RULES.exodia.naturalWin = true;
  const { e } = mk();
  e.state.player.zones = [null, null, null];
  e.state.player.deck = ["017", "018", "019", "020", "021"]; e.state.enemy.deck = ["030"];
  for (let i = 0; i < 12 && !e.isOver(); i++) e.stepDraw();
  ok(e.isOver() && e.state.result === "win", "5 peças na mão vencem (naturalWin)");
  Object.assign(RITUAL_RULES.exodia, old);
}
{
  // Golpe sem defesa: zona vazia + deck vazio levando ataque = derrota imediata (deck vazio sozinho não perde)
  const { e, ev, put } = mk();
  put("player", 0, "030"); put("player", 1, "041"); put("player", 2, "044");
  put("enemy", 0, "069");
  e.state.player.deck = []; e.state.enemy.deck = [];
  e.state.step = "CALC"; e.state.lane = 1; // zona 2 (índice 1): só o jogador tem monstro
  put("enemy", 1, "069"); e.state.enemy.zones[1] = null;
  e.step();
  ok(e.isOver() && e.state.result === "win", "jogador acerta zona vazia inimiga: vence");
  const t = mk();
  t.put("enemy", 0, "069"); t.put("player", 2, "030");
  t.e.state.player.deck = []; t.e.state.enemy.deck = [];
  t.e.state.step = "CALC"; t.e.state.lane = 0;
  t.e.step();
  ok(t.e.isOver() && t.e.state.result === "lose", "monstro inimigo acerta zona vazia do jogador: derrota");
  // sem deck mas com mesa cheia o duelo segue
  const u = mk();
  for (let i = 0; i < 3; i++) { u.put("player", i, "030"); u.put("enemy", i, "030"); }
  u.e.state.player.deck = []; u.e.state.enemy.deck = [];
  ok(!u.e.checkMatchOver(), "deck vazio com mesa cheia não encerra o duelo");
}
{
  // Mão cheia descarta a carta mais antiga (nunca peça de Exodia)
  const { e, ev, put } = mk();
  const p = e.state.player;
  p.zones = [null, null, null];
  p.hand = ["017", "781", "337", "336", "893", "895"];
  p.deck = ["784"]; p.graveyardMonsters = [];
  e.state.enemy.deck = ["030"]; e.state.enemy.zones = [null, null, null];
  e.stepDraw();
  ok(p.hand.length <= (RULES.handMax || 6), "a mão respeita o limite");
  ok(p.hand.includes("017"), "peça de Exodia não é descartada");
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
