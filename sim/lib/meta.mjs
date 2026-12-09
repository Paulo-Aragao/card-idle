/** Ferramentas de meta: dinâmica do replicador e diversidade. */
export function replicator(M, iters = 4000) {
  const n = M.length;
  let x = Array(n).fill(1 / n);
  for (let it = 0; it < iters; it++) {
    const fit = M.map((row) => row.reduce((s, v, j) => s + v * x[j], 0));
    const avg = fit.reduce((s, f, i) => s + f * x[i], 0);
    x = x.map((xi, i) => xi * (1 + 2 * (fit[i] - avg)));
    const sum = x.reduce((s, v) => s + v, 0);
    x = x.map((v) => (v / sum < 1e-6 ? 0 : v / sum));
  }
  return x;
}

/** Nº efetivo de decks no meta (exp da entropia de Shannon). */
export function effectiveN(shares) {
  const h = -shares.reduce((s, p) => s + (p > 0 ? p * Math.log(p) : 0), 0);
  return Math.exp(h);
}

/**
 * Equilíbrio de Nash do jogo simétrico de soma zero "escolha de deck" (fictitious play).
 * É o meta para onde jogadores racionais convergem: a fatia de cada deck na mistura ótima.
 */
export function nash(M, iters = 30000) {
  const n = M.length;
  const counts = Array(n).fill(0);
  const payoff = Array(n).fill(0); // soma de M[i][j] contra as escolhas passadas
  let pick = 0;
  for (let t = 0; t < iters; t++) {
    counts[pick]++;
    for (let i = 0; i < n; i++) payoff[i] += M[i][pick];
    let best = 0;
    for (let i = 1; i < n; i++) if (payoff[i] > payoff[best]) best = i;
    pick = best;
  }
  return counts.map((c) => c / iters);
}

/** Quantos decks estão a até `gap` pontos do 1º colocado (win% médio). */
export function nearTop(rows, gap = 0.05) {
  const top = rows[0].avg;
  return rows.filter((r) => r.avg >= top - gap).length;
}
