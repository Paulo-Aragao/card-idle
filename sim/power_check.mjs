/**
 * Calibração por Poder do deck: a razão de poder (rival ÷ você) prevê o win%?
 *   node sim/power_check.mjs [--games=40] [--quick]
 * Decks de referência (incl. Estrelas/Equipamentos) × TODA a escada (155 desafios + Infinito 1–20).
 * Poder = deckPower (cardData.js): (ΣATK + ΣHP) ÷ 2 dos monstros do deck; rival com bônus plano + equip. da IA.
 * Só mede e reporta (sem retunar). Saída: sim/out/power_check.md/.json
 */
import { loadDb } from "./lib/load.mjs";
import { duel } from "./lib/duel.mjs";
import { DeckLab } from "./lib/decks.mjs";
import { challengePower, deckPowerDetail, powerMatchup } from "../js/cardData.js";
import { LADDER, challengeInfo, infiniteKey } from "../js/duelistsData.js";
import { table, save, args, timer, num } from "./lib/util.mjs";

const a = args();
const GAMES = a.games || (a.quick ? 12 : 40);
const db = await loadDb();
const lab = new DeckLab(db);
const ALL = [...LADDER.map((c) => c.key), ...Array.from({ length: 20 }, (_, i) => infiniteKey(i + 1))];

const refs = [
  lab.starter(),
  { ...lab.brute("early", 0, 0), name: "Inicial (N+R)" },
  { ...lab.brute("mid", 3, 0), name: "Média (até SR)" },
  { ...lab.brute("late", 6, 0), name: "Forte (até UR)" },
  { ...lab.brute("end", 9, 0), name: "Endgame" },
  { ...lab.brute("end", 9, 0), name: "Endgame ★5+equip" },
  { ...lab.random("mid", 11, 4), name: "Aleatório meio 1" },
  { ...lab.random("late", 12, 4), name: "Aleatório fim 1" },
];
{
  const r = refs[5];
  r.mods = { stars: {}, gear: {} };
  for (const id of r.ids) if (db.byId.get(id).isMonster) r.mods.stars[id] = 5;
  r.mods.gear = lab.gearFor(r.ids, "end", { copies: 3, star: 5 });
  r.relics = [{ id: "rod", level: 3 }, { id: "ring", level: 3 }, { id: "puzzle", level: 3 }];
}
const myPower = refs.map((r) => deckPowerDetail(r.ids, db, { stars: r.mods?.stars || {}, gear: r.mods?.gear || {} }).power);
const foe = Object.fromEntries(ALL.map((k) => [k, challengePower(k, db)]));

const stop = timer("duelos");
const cells = [];
for (const key of ALL) {
  refs.forEach((r, i) => {
    let w = 0;
    for (let g = 0; g < GAMES; g++) if (duel(db, r, { wave: key }, 7919 * (i + 1) + g * 31 + 1).winner === "a") w++;
    cells.push({ key, ref: i, ratio: foe[key].power / myPower[i], win: w / GAMES });
  });
}
stop();

// ---- estatística
const pearson = (xs, ys) => {
  const n = xs.length;
  const mx = xs.reduce((s, v) => s + v, 0) / n;
  const my = ys.reduce((s, v) => s + v, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0;
};
const rank = (v) => {
  const idx = v.map((x, i) => [x, i]).sort((p, q) => p[0] - q[0]);
  const r = new Array(v.length);
  for (let i = 0; i < idx.length;) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    for (let k = i; k <= j; k++) r[idx[k][1]] = (i + j) / 2;
    i = j + 1;
  }
  return r;
};
const spearman = (xs, ys) => pearson(rank(xs), rank(ys));
const corr = (rows) => ({
  n: rows.length,
  pearsonRatio: pearson(rows.map((c) => c.ratio), rows.map((c) => c.win)),
  pearsonLog: pearson(rows.map((c) => Math.log(c.ratio)), rows.map((c) => c.win)),
  spearman: spearman(rows.map((c) => c.ratio), rows.map((c) => c.win)),
});
const informative = cells.filter((c) => c.win > 0.03 && c.win < 0.97);
const all = corr(cells);
const inf = corr(informative);
const perRef = refs.map((r, i) => ({ name: r.name, power: myPower[i], ...corr(cells.filter((c) => c.ref === i)), inf: corr(informative.filter((c) => c.ref === i)) }));

// faixas de razão → win% médio
const BINS = [[0, 0.5], [0.5, 0.7], [0.7, 0.85], [0.85, 1.0], [1.0, 1.15], [1.15, 1.4], [1.4, 1.8], [1.8, 2.5], [2.5, Infinity]];
const binRows = BINS.map(([lo, hi]) => {
  const rows = cells.filter((c) => c.ratio >= lo && c.ratio < hi);
  const m = rows.length ? rows.reduce((s, c) => s + c.win, 0) / rows.length : null;
  return { lo, hi, n: rows.length, win: m };
});
// regressão logística-like simples: onde a razão cruza 50%
const near = cells.filter((c) => c.win > 0.35 && c.win < 0.65).map((c) => c.ratio).sort((x, y) => x - y);
const r50 = near.length ? near[Math.floor(near.length / 2)] : null;

const md = [];
md.push(`## Poder do deck × win% (escada inteira)\n`);
md.push(`${refs.length} decks de referência × ${ALL.length} desafios × ${GAMES} duelos. Poder = (ΣATK + ΣHP) ÷ 2 dos monstros (rival: + bônus plano do desafio + equip. da IA; você: Estrelas + equip.). Razão = poder do rival ÷ poder do deck. Ignorado pelo poder: Magias/Armadilhas, Campo, Relíquias, Sinergia, keywords.\n`);
md.push(`**Correlação razão × win% (todas as ${all.n} células):** Pearson ${all.pearsonRatio.toFixed(3)} · Pearson com log(razão) ${all.pearsonLog.toFixed(3)} · Spearman ${all.spearman.toFixed(3)}.`);
md.push(`**Só faixa informativa (3–97%, ${inf.n} células):** Pearson ${inf.pearsonRatio.toFixed(3)} · log ${inf.pearsonLog.toFixed(3)} · Spearman ${inf.spearman.toFixed(3)}.`);
md.push(`Razão mediana onde o win% fica entre 35–65% (≈ parelho real): **${r50 ? r50.toFixed(2) : "—"}** (os rótulos usam 0,85–1,15 como "parelho").\n`);
md.push(table(["Razão rival/você", "Células", "Win% médio", "Rótulo"], binRows.map((b) => [`${b.lo}–${b.hi === Infinity ? "∞" : b.hi}`, b.n, b.win == null ? "—" : `${(b.win * 100).toFixed(0)}%`, powerMatchup(b.lo + 0.001, 1)?.label || "fácil"])));
md.push(`\n### Por deck de referência\n`);
md.push(table(["Deck", "Poder", "Spearman (todas)", "Spearman (3–97%)", "Pearson log (3–97%)"], perRef.map((p) => [p.name, num(p.power), p.spearman.toFixed(3), p.inf.spearman.toFixed(3), p.inf.pearsonLog.toFixed(3)])));
md.push(`\n### Rival por desafio (poder) e win% dos decks de referência\n`);
md.push(table(["#", "Desafio", "Poder rival", ...refs.map((r) => r.name)], ALL.map((k, n) => {
  const i = challengeInfo(k);
  return [n + 1, `${i.name.split(" ")[0]} ${i.label}`, num(foe[k].power), ...refs.map((_, r) => `${Math.round(cells.find((c) => c.key === k && c.ref === r).win * 100)}% (${cells.find((c) => c.key === k && c.ref === r).ratio.toFixed(2)})`)];
})));
save("power_check", md.join("\n"), { games: GAMES, myPower, all, informative: inf, perRef, bins: binRows, r50, foe: Object.fromEntries(ALL.map((k) => [k, foe[k].power])) });
console.log(md.slice(0, 6).join("\n"));
console.log(binRows.map((b) => `${b.lo}-${b.hi}: n=${b.n} win=${b.win == null ? "-" : (b.win * 100).toFixed(0) + "%"}`).join("\n"));
console.log("→ sim/out/power_check.md");
