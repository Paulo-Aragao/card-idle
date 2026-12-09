/**
 * Duelo headless deck × deck usando o BattleEngine REAL do jogo (js/battleEngine.js).
 *
 * O motor só sabe montar "jogador × fase da campanha". Para duelar dois decks quaisquer
 * (PvP assíncrono, espelhos, arquétipos) montamos os dois lados com o próprio startMatch
 * e trocamos o lado inimigo — sem alterar nenhuma regra.
 *
 * Atenção: o lado "player" tem prioridade de compra/magia e vence destruição mútua no
 * último monstro. Por isso `duelPair` joga cada confronto nos dois lados (A como player
 * e B como player) e mede esse viés à parte.
 */
import { BattleEngine } from "../../js/battleEngine.js";
import { createRng } from "../../js/cardData.js";

const MAX_STEPS = 20000;

/**
 * @param {object} db banco de cartas (loadDb)
 * @param {object} a  { ids:string[30], field?:string, relics?:[{id,level}] } — joga como "player"
 * @param {object} b  idem — joga como "enemy" (ou `wave` para usar a fase real da campanha)
 * @returns {{ winner:"a"|"b", turns, steps, ms, forced, stats }}
 */
export function duel(db, a, b, seed = 1) {
  const rng = createRng(seed);
  let forced = false;
  const syn = { calcs: 0, a: 0, b: 0 };
  const engine = new BattleEngine(db, {
    rng,
    onEvent: (ev, st) => {
      if (ev.type === "match_end" && engine.state.turn > 250) forced = true;
      else if (ev.type === "combat_calc") {
        syn.calcs++;
        if (st.player.synergyType) syn.a++;
        if (st.enemy.synergyType) syn.b++;
      }
    },
  });
  let ms = 0;
  if (b.wave) {
    ms += engine.startMatch(b.wave, a.ids, a.field || null, a.relics || [], a.mods || {});
  } else {
    engine.startMatch(1, b.ids, b.field || null, b.relics || [], b.mods || {});
    const sideB = engine.state.player;
    ms += engine.startMatch(1, a.ids, a.field || null, a.relics || [], a.mods || {});
    engine.state.enemy = sideB;
    engine.state.infiniteBonus = 0;
  }
  let steps = 0;
  let ms4 = Math.max(70, Math.round(ms / 4));
  while (!engine.isOver() && steps < MAX_STEPS) {
    const d = engine.step();
    ms += d;
    ms4 += Math.max(70, Math.round(d / 4)); // BattleClock: atraso mínimo de 70 ms por batida
    steps++;
  }
  const s = engine.state;
  return {
    winner: s.result === "win" ? "a" : "b",
    turns: s.turn,
    steps,
    ms,
    ms4,
    forced: forced || steps >= MAX_STEPS,
    stats: s.stats,
    reward: s.rewardDp,
    synA: syn.calcs ? syn.a / syn.calcs : 0,
    synB: syn.calcs ? syn.b / syn.calcs : 0,
  };
}

/**
 * Joga `games` duelos entre A e B, metade com cada um no lado "player".
 * Devolve vitórias de A, viés do lado player e médias.
 */
export function duelPair(db, A, B, games = 100, seedBase = 1) {
  let aWins = 0;
  let playerSideWins = 0;
  let turns = 0;
  let ms = 0;
  let forced = 0;
  let synA = 0;
  let synB = 0;
  for (let g = 0; g < games; g++) {
    const seed = seedBase * 100003 + Math.floor(g / 2) * 7919; // mesma semente nos dois lados
    const aIsPlayer = g % 2 === 0;
    const r = aIsPlayer ? duel(db, A, B, seed) : duel(db, B, A, seed);
    const aWon = aIsPlayer ? r.winner === "a" : r.winner === "b";
    if (aWon) aWins++;
    if (r.winner === "a") playerSideWins++;
    turns += r.turns;
    ms += r.ms;
    if (r.forced) forced++;
    synA += aIsPlayer ? r.synA : r.synB;
    synB += aIsPlayer ? r.synB : r.synA;
  }
  return { aWins, games, aRate: aWins / games, playerSideRate: playerSideWins / games, avgTurns: turns / games, avgMs: ms / games, forced, synA: synA / games, synB: synB / games };
}
