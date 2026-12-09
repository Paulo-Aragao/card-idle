/**
 * Calibra BONUS_CURVE (js/duelistsData.js): o bônus plano da IA por dificuldade.
 *   node sim/tune_ladder.mjs --iters=3 --players=4 --eval=16 --target=0.7
 *   node sim/tune_ladder.mjs --residual   (curva fixa; imprime CHALLENGE_TUNE por desafio)
 *
 * Laço de ponto fixo: (1) jogadores virtuais do zero sobem a escada com a curva atual e guardam o deck
 * no momento em que cada desafio abre; (2) para cada desafio, bissecção do bônus que deixa esses decks
 * com ~target de vitórias; (3) a curva vira uma função não-decrescente de d (regressão isotônica +
 * pontos a cada ~1,2 de d) e volta ao passo 1. Imprime a curva para colar em duelistsData.js.
 */
import { loadDb } from "./lib/load.mjs";
import { duel } from "./lib/duel.mjs";
import { simulatePlayer } from "./lib/ladderPlayer.mjs";
import { LADDER, BONUS_CURVE, CHALLENGE_TUNE, statBonusFor, INF_D0 } from "../js/duelistsData.js";
import { args, timer } from "./lib/util.mjs";

const a = args();
const ITERS = a.iters || 3;
const PLAYERS = a.players || 4;
const EVAL = a.eval || 16;
const TARGET = a.target || 0.7;
const HOURS = a.hours || 60;
const db = await loadDb();

const setCurve = (pts) => {
  BONUS_CURVE.length = 0;
  for (const p of pts) BONUS_CURVE.push([...p]);
};
const withConst = (b, fn) => {
  const saved = BONUS_CURVE.map((p) => [...p]);
  setCurve([[0, b], [100, b]]);
  try { return fn(); } finally { setCurve(saved); }
};
function rateAt(key, decks, b, salt) {
  return withConst(b, () => {
    let w = 0;
    let n = 0;
    for (const [pi, deck] of decks.entries()) {
      for (let g = 0; g < EVAL; g++) {
        if (duel(db, deck, { wave: key }, 7717 * (pi + 1) + g * 131 + salt).winner === "a") w++;
        n++;
      }
    }
    return w / n;
  });
}
function isotonic(xs, ys) { // pool adjacent violators, não-decrescente
  const blocks = ys.map((y, i) => ({ s: y, n: 1, x: [xs[i]] }));
  for (let i = 0; i < blocks.length - 1; ) {
    if (blocks[i].s / blocks[i].n > blocks[i + 1].s / blocks[i + 1].n) {
      blocks[i].s += blocks[i + 1].s; blocks[i].n += blocks[i + 1].n; blocks[i].x.push(...blocks[i + 1].x);
      blocks.splice(i + 1, 1);
      if (i > 0) i--;
    } else i++;
  }
  const out = [];
  for (const b of blocks) for (const x of b.x) out.push([x, b.s / b.n]);
  return out;
}

function fitKey(c, i, decks) {
  let lo = 0;
  let hi = 9000;
  if (rateAt(c.key, decks, 0, i) <= TARGET) return 0;
  for (let k = 0; k < 8; k++) {
    const mid = (lo + hi) / 2;
    if (rateAt(c.key, decks, mid, i) > TARGET) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

if (a.residual) {
  // CHALLENGE_TUNE atual some durante a medição (withConst ignora a curva, não o ajuste): zera antes
  for (const k of Object.keys(CHALLENGE_TUNE)) delete CHALLENGE_TUNE[k];
  const runs = Array.from({ length: PLAYERS }, (_, p) => simulatePlayer(db, { seed: 4242 + p * 97, hours: HOURS }));
  const out = {};
  for (const [i, c] of LADDER.entries()) {
    const decks = runs.map((r) => r.snapshots[c.key]?.deck).filter(Boolean);
    if (decks.length < Math.max(1, PLAYERS / 2)) continue;
    const t = Math.round((fitKey(c, i, decks) - statBonusFor(c.d)) / 50) * 50;
    const v = Math.max(-900, Math.min(900, t));
    if (Math.abs(v) >= 100) out[c.key] = v;
  }
  console.log(`export const CHALLENGE_TUNE = ${JSON.stringify(out)};`);
  process.exit(0);
}

for (let it = 1; it <= ITERS; it++) {
  const stop = timer(`iteração ${it}`);
  const runs = Array.from({ length: PLAYERS }, (_, p) => simulatePlayer(db, { seed: 4242 + p * 97, hours: HOURS }));
  console.log(`  jogadores: ${runs.map((r) => `${Object.keys(r.beaten).length} em ${(r.minutes / 60).toFixed(1)}h`).join(" · ")}`);
  const fit = [];
  for (const [i, c] of LADDER.entries()) {
    const decks = runs.map((r) => r.snapshots[c.key]?.deck).filter(Boolean);
    if (decks.length < Math.max(1, PLAYERS / 2)) continue;
    let lo = 0;
    let hi = 9000;
    if (rateAt(c.key, decks, 0, i) <= TARGET) { fit.push([c.d, 0]); continue; }
    for (let k = 0; k < 8; k++) {
      const mid = (lo + hi) / 2;
      if (rateAt(c.key, decks, mid, i) > TARGET) lo = mid; else hi = mid;
    }
    fit.push([c.d, (lo + hi) / 2]);
  }
  const iso = isotonic(fit.map((f) => f[0]), fit.map((f) => f[1]));
  // pontos a cada ~1,2 de d (média dos isotônicos no intervalo)
  const pts = [[1, 0]];
  const top = LADDER[LADDER.length - 1].d;
  for (let d0 = 1; d0 < top + 0.01; d0 += 1.2) {
    const inBin = iso.filter(([x]) => x >= d0 && x < d0 + 1.2);
    if (!inBin.length) continue;
    const x = inBin.reduce((s, p) => s + p[0], 0) / inBin.length;
    const y = inBin.reduce((s, p) => s + p[1], 0) / inBin.length;
    const prev = pts[pts.length - 1];
    pts.push([Math.round(x * 10) / 10, Math.max(prev[1], Math.round(y / 10) * 10)]);
  }
  // Torneio Infinito: segue a inclinação média dos últimos 5 pontos d, pelo menos 150/ponto
  const tail = pts.slice(-5);
  const slope = Math.max(150, (tail[tail.length - 1][1] - tail[0][1]) / Math.max(1, tail[tail.length - 1][0] - tail[0][0]));
  const last = pts[pts.length - 1];
  pts.push([Math.round((INF_D0 + 20) * 10) / 10, Math.round(last[1] + slope * (INF_D0 + 20 - last[0]))]);
  // amortece: média com a curva anterior a partir da 2ª iteração
  const blended = it === 1 ? pts : pts.map(([x, y]) => [x, Math.round((y + statBonusFor(x)) / 2 / 10) * 10]);
  for (let k = 1; k < blended.length; k++) blended[k][1] = Math.max(blended[k][1], blended[k - 1][1]);
  setCurve(blended);
  stop();
  console.log(`  curva: ${JSON.stringify(BONUS_CURVE)}`);
}
console.log(`\nexport const BONUS_CURVE = ${JSON.stringify(BONUS_CURVE)};`);
