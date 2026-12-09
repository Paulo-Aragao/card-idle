/**
 * Regras puras da economia de derrota e do ganho offline (sem DOM): usadas por main.js, ui.js e sim/offline_check.mjs.
 * Derrota custa DP e o ganho offline depende da fase em que o jogador deixou o jogo.
 */

export const OFFLINE_CAP_MIN = 8 * 60;
export const OFFLINE_MIN_MIN = 3;
export const OFFLINE_EFFICIENCY = 0.2; // fração do DP/min de jogar ativo
export const AVG_MATCH_MIN = 1.5;
export const LOSS_PENALTY_PCT = 0.2; // da recompensa de vitória da fase
export const LOSS_PENALTY_MIN = 10;
export const RECENT_MAX = 10;
export const LOW_RATE = 0.5;

export const lossPenalty = (reward) => Math.max(LOSS_PENALTY_MIN, Math.round(reward * LOSS_PENALTY_PCT));

/**
 * Taxa de vitória recente de um desafio (últimos 10), por chave (`slug:nível` / `inf:N`).
 * Sem histórico: 100% se já vencido (`beaten` = save.beaten ou booleano), 50% se ainda não.
 */
export function challengeWinRate(record, key, beaten) {
  const rec = record?.[key];
  const recent = rec?.recent || [];
  if (recent.length) {
    const wins = recent.reduce((a, b) => a + b, 0);
    return { rate: wins / recent.length, wins, games: recent.length, estimated: false };
  }
  const won = typeof beaten === "object" && beaten ? Boolean(beaten[key]) : Boolean(beaten);
  return { rate: won ? 1 : 0.5, wins: 0, games: 0, estimated: true };
}

/** DP/min offline esperado (pode ser negativo). */
export function offlineDpPerMin(reward, rate) {
  const net = rate * reward - (1 - rate) * lossPenalty(reward);
  return (net / AVG_MATCH_MIN) * OFFLINE_EFFICIENCY;
}

/** Total da ausência: nunca negativo (o jogador não perde DP offline). */
export function offlineTotal(minutes, reward, rate) {
  return Math.max(0, Math.floor(Math.min(OFFLINE_CAP_MIN, minutes) * offlineDpPerMin(reward, rate)));
}
