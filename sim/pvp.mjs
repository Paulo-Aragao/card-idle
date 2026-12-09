/**
 * Simulação de um PvP assíncrono futuro: o atacante duela contra um "deck de defesa" salvo de outro jogador
 * (os dois decks são controlados pelo mesmo motor — atacar = defender).
 *   node sim/pvp.mjs --games=120
 *
 *  1. Vantagem de mesa: atacante como "player" (compra primeiro, vence destruição mútua) × "enemy"
 *  2. Abismo de coleção: torneio misturando decks de 4 fases da coleção (N+R, até SR, até UR, tudo)
 *  3. Ladder Elo com 400 jogadores e matchmaking por Elo (amostrado da matriz real de confrontos)
 *  4. Meta estável: dinâmica do replicador sobre a matriz do Endgame (quais decks sobrevivem num meta)
 *  5. Relíquias no PvP: melhor trio e quanto 3 relíquias Nv3 mudam o confronto
 */
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { loadDb } from "./lib/load.mjs";
import { duel, duelPair } from "./lib/duel.mjs";
import { DeckLab, deckProfile, TIER_PT } from "./lib/decks.mjs";
import { RELICS, RELIC_ORDER } from "../js/relicsData.js";
import { createRng } from "../js/cardData.js";
import { pct, num, table, save, args, timer, OUT } from "./lib/util.mjs";

function tierRoster(lab, tier) {
  const t = TIER_PT[tier].split(" ")[0];
  const tag = (d) => ({ ...d, key: `${d.key}@${tier}`, name: `${d.name} [${t}]`, tier });
  return [
    tag(lab.brute(tier, 0, 0)),
    tag(lab.brute(tier, 6, 0)),
    tag(lab.tribal(tier, "Dragon", 0, "Dragão")),
    tag(lab.tribal(tier, "Warrior", 0, "Guerreiro")),
    tag(lab.tribal(tier, "Fiend", 0, "Demônio")),
    tag(lab.keyword(tier, "sturdy", "Sobrevida")),
    tag(lab.rainbow(tier)),
    tag(lab.millDeck(tier)),
  ];
}

function replicator(M, iters = 4000) {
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

async function main() {
  const a = args();
  const games = a.games || 120;
  const db = await loadDb();
  const lab = new DeckLab(db);
  const md = [];
  const json = {};

  // ---------------------------------------------------------------- 1. vantagem de mesa
  {
    const stop = timer("mesa");
    md.push(`## PvP assíncrono — vantagem de quem está no lado "player"\n`);
    md.push(`No motor, o lado "player" preenche as zonas e conjura magias antes, e vence a destruição mútua do último monstro. Num PvP assíncrono o atacante ocuparia esse lado. Abaixo, cada deck contra si mesmo (espelho) e contra decks parecidos, ${games * 2} duelos: win% do lado "player".\n`);
    const decks = [
      lab.brute("end", 0, 0), lab.brute("end", 6, 0), lab.brute("end", 15, 0), lab.brute("end", 0, 12),
      lab.tribal("end", "Dragon", 0, "Dragão"), lab.tribal("mid", "Warrior", 0, "Guerreiro"), lab.keyword("mid", "sturdy", "Sobrevida"),
      lab.valkyries(0), lab.crystalBeasts(0), lab.starter(), lab.millDeck("end"), lab.rainbow("mid"),
    ];
    const rows = [];
    let tot = 0;
    let n = 0;
    let closeTot = 0;
    let closeN = 0;
    for (const d of decks) {
      let w = 0;
      for (let g = 0; g < games * 2; g++) if (duel(db, d, d, 500 + g).winner === "a") w++;
      const r = w / (games * 2);
      tot += w;
      n += games * 2;
      rows.push([d.name, pct(r, 1)]);
    }
    // confrontos equilibrados (40–60%): quanto muda trocar de lado
    for (let i = 0; i < decks.length; i++) for (let j = i + 1; j < decks.length; j++) {
      let asP = 0;
      let asE = 0;
      for (let g = 0; g < games; g++) {
        if (duel(db, decks[i], decks[j], 900 + g).winner === "a") asP++;
        if (duel(db, decks[j], decks[i], 900 + g).winner === "b") asE++;
      }
      const avg = (asP + asE) / (2 * games);
      if (avg >= 0.35 && avg <= 0.65) { closeTot += Math.abs(asP - asE) / games; closeN++; }
    }
    rows.push(["**Média dos espelhos**", `**${pct(tot / n, 1)}**`]);
    md.push(table(["Deck (espelho)", "Win% do lado player"], rows));
    md.push(`\nEm confrontos equilibrados (35–65%) entre decks diferentes, trocar de lado muda o resultado em **${pct(closeN ? closeTot / closeN : 0, 1)}** em média (${closeN} confrontos).\n`);
    json.sideBias = { mirror: tot / n, closeSwing: closeN ? closeTot / closeN : 0 };
    stop();
  }

  // ---------------------------------------------------------------- 2. abismo entre fases da coleção
  let cross;
  {
    const stop = timer("abismo");
    const roster = ["early", "mid", "late", "end"].flatMap((t) => tierRoster(lab, t));
    roster.push({ ...lab.valkyries(0), tier: "end" }, { ...lab.crystalBeasts(0), tier: "end" }, { ...lab.starter(), tier: "starter" });
    const n = roster.length;
    const M = Array.from({ length: n }, () => Array(n).fill(0.5));
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const r = duelPair(db, roster[i], roster[j], games, 3000 + i * 100 + j).aRate;
      M[i][j] = r;
      M[j][i] = 1 - r;
    }
    cross = { roster, M };
    md.push(`## PvP — abismo entre fases da coleção\n`);
    md.push(`8 arquétipos montados com 4 limites de raridade (+ Valquírias, Crystal Beasts e o deck inicial), todos contra todos, ${games} duelos por confronto. Win% da fase da linha contra a fase da coluna (média dos arquétipos).\n`);
    const tiers = ["starter", "early", "mid", "late", "end"];
    const tname = { starter: "Deck inicial", ...TIER_PT };
    const cellTier = (ti, tj) => {
      const I = roster.map((d, k) => (d.tier === ti ? k : -1)).filter((k) => k >= 0);
      const J = roster.map((d, k) => (d.tier === tj ? k : -1)).filter((k) => k >= 0);
      let s = 0;
      let c = 0;
      for (const i of I) for (const j of J) if (i !== j) { s += M[i][j]; c++; }
      return c ? s / c : 0.5;
    };
    md.push(table(["Fase", ...tiers.map((t) => tname[t])], tiers.map((ti) => [tname[ti], ...tiers.map((tj) => pct(cellTier(ti, tj)))])));
    // melhores decks de cada fase contra a fase acima
    md.push(`\n**Melhor deck de cada fase contra a fase seguinte** (dá para "subir" com sinergia?)\n`);
    const rows = [];
    for (let k = 1; k < tiers.length - 1; k++) {
      const ti = tiers[k];
      const tj = tiers[k + 1];
      const I = roster.map((d, x) => (d.tier === ti ? x : -1)).filter((x) => x >= 0);
      const J = roster.map((d, x) => (d.tier === tj ? x : -1)).filter((x) => x >= 0);
      let best = null;
      for (const i of I) {
        const v = J.reduce((s, j) => s + M[i][j], 0) / J.length;
        if (!best || v > best.v) best = { i, v };
      }
      const bestOpp = Math.max(...J.map((j) => M[best.i][j]));
      const oppName = roster[J.find((j) => M[best.i][j] === bestOpp)].name;
      rows.push([tname[ti], roster[best.i].name, pct(best.v, 1), `${pct(bestOpp)} vs ${oppName}`]);
    }
    md.push(table(["Fase", "Melhor deck", "Win% médio contra a fase seguinte", "Melhor confronto"], rows));
    md.push("");
    json.cross = { names: roster.map((d) => d.name), tiers: roster.map((d) => d.tier), M };
    stop();
  }

  // ---------------------------------------------------------------- 3. ladder Elo
  {
    const stop = timer("ladder");
    const { roster, M } = cross;
    const rng = createRng(77);
    const tierWeight = { starter: 0.1, early: 0.3, mid: 0.3, late: 0.2, end: 0.1 };
    const players = [];
    const byTier = {};
    roster.forEach((d, k) => (byTier[d.tier] = byTier[d.tier] || []).push(k));
    for (let p = 0; p < 400; p++) {
      let x = rng();
      let tier = "end";
      for (const [t, w] of Object.entries(tierWeight)) { if (x < w) { tier = t; break; } x -= w; }
      const pool = byTier[tier];
      players.push({ deck: pool[Math.floor(rng() * pool.length)], elo: 1000, games: 0 });
    }
    const K = 24;
    for (let m = 0; m < 60000; m++) {
      const att = players[Math.floor(rng() * players.length)];
      // defensor: um dos 10 mais próximos em Elo
      const near = players.filter((p) => p !== att).sort((x, y) => Math.abs(x.elo - att.elo) - Math.abs(y.elo - att.elo)).slice(0, 10);
      const def = near[Math.floor(rng() * near.length)];
      const p = M[att.deck][def.deck];
      const win = rng() < p ? 1 : 0;
      const exp = 1 / (1 + 10 ** ((def.elo - att.elo) / 400));
      att.elo += K * (win - exp);
      def.elo -= K * (win - exp);
      att.games++;
      def.games++;
    }
    players.sort((x, y) => y.elo - x.elo);
    const tname = { starter: "Deck inicial", ...TIER_PT };
    const byT = {};
    for (const p of players) (byT[roster[p.deck].tier] = byT[roster[p.deck].tier] || []).push(p.elo);
    md.push(`## PvP — ladder Elo simulada\n`);
    md.push(`400 jogadores (10% deck inicial, 30% N+R, 30% até SR, 20% até UR, 10% endgame), 60.000 ataques assíncronos com matchmaking entre os 10 Elos mais próximos, K=24. Resultados sorteados da matriz real de confrontos acima.\n`);
    md.push(table(["Fase da coleção", "Jogadores", "Elo médio", "Elo mín.", "Elo máx."], Object.keys(tname).filter((t) => byT[t]).map((t) => {
      const v = byT[t];
      return [tname[t], v.length, num(v.reduce((s, x) => s + x, 0) / v.length), num(Math.min(...v)), num(Math.max(...v))];
    })));
    const top = players.slice(0, 40);
    const comp = {};
    for (const p of top) comp[roster[p.deck].name] = (comp[roster[p.deck].name] || 0) + 1;
    md.push(`\n**Top 40 da ladder:** ${Object.entries(comp).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ×${v}`).join(", ")}.\n`);
    // arquétipo com melhor Elo dentro de cada fase
    const archRows = [];
    for (const t of ["early", "mid", "late", "end"]) {
      const ar = {};
      for (const p of players) if (roster[p.deck].tier === t) (ar[roster[p.deck].name] = ar[roster[p.deck].name] || []).push(p.elo);
      const sorted = Object.entries(ar).map(([k, v]) => [k, v.reduce((s, x) => s + x, 0) / v.length]).sort((x, y) => y[1] - x[1]);
      archRows.push([tname[t], `${sorted[0][0]} (${num(sorted[0][1])})`, `${sorted.at(-1)[0]} (${num(sorted.at(-1)[1])})`]);
    }
    md.push(table(["Fase", "Arquétipo com maior Elo", "Arquétipo com menor Elo"], archRows));
    md.push("");
    json.ladder = { byTier: Object.fromEntries(Object.entries(byT).map(([k, v]) => [k, v.reduce((s, x) => s + x, 0) / v.length])) };
    stop();
  }

  // ---------------------------------------------------------------- 4. meta estável (replicador)
  {
    const f = path.join(OUT, "tournament_end.json");
    md.push(`## PvP — meta estável do Endgame\n`);
    if (existsSync(f)) {
      const T = JSON.parse(readFileSync(f, "utf8"));
      const x = replicator(T.matrix);
      const alive = x.map((v, i) => ({ v, i })).filter((o) => o.v > 0.01).sort((p, q) => q.v - p.v);
      md.push(`Dinâmica do replicador sobre a matriz do torneio Endgame (${T.decks.length} decks): jogadores trocam para os decks que estão vencendo até o meta parar de mudar. Decks que sobrevivem com mais de 1% do meta:\n`);
      md.push(table(["Deck", "Fatia do meta"], alive.map((o) => [T.decks[o.i].name, pct(o.v, 1)])));
      md.push(`\n${alive.length <= 2 ? "⚠️ O meta converge para quase um deck só: não há ciclo pedra-papel-tesoura forte o bastante." : "O meta mantém mais de um deck: existe algum contra-jogo."}\n`);
      json.meta = alive.map((o) => ({ name: T.decks[o.i].name, share: o.v }));
    } else md.push("(rode o torneio Endgame antes)\n");
  }

  // ---------------------------------------------------------------- 5. relíquias no PvP
  {
    const stop = timer("relíquias pvp");
    md.push(`## PvP — relíquias\n`);
    const deck = lab.brute("end", 12, 0);
    const opps = [lab.brute("end", 12, 0), lab.brute("end", 6, 0), lab.tribal("end", "Dragon", 6, "Dragão"), lab.millDeck("end"), lab.brute("end", 0, 0)];
    const vs = (d, seed) => opps.reduce((s, o, k) => s + duelPair(db, d, o, games, seed + k).aRate, 0) / opps.length;
    const base = vs(deck, 61);
    const trios = [];
    for (let i = 0; i < 7; i++) for (let j = i + 1; j < 7; j++) for (let k = j + 1; k < 7; k++) {
      const relics = [RELIC_ORDER[i], RELIC_ORDER[j], RELIC_ORDER[k]].map((id) => ({ id, level: 3 }));
      trios.push({ relics, r: vs({ ...deck, relics }, 61) });
    }
    trios.sort((p, q) => q.r - p.r);
    md.push(`Deck Endgame 18M+12Mg contra 5 decks Endgame **sem** relíquias. Base sem relíquias: ${pct(base, 1)}.\n`);
    md.push(table(["Trio (Nv3)", "Win%", "Ganho"], [...trios.slice(0, 6), ...trios.slice(-3)].map((t) => [t.relics.map((r) => `${RELICS[r.id].icon} ${RELICS[r.id].name.replace(" do Milênio", "")}`).join(" + "), pct(t.r, 1), `${t.r - base >= 0 ? "+" : ""}${((t.r - base) * 100).toFixed(1)} pts`])));
    // mesmo deck com e sem o melhor trio, espelho
    const bestTrio = trios[0].relics;
    const mirror = duelPair(db, { ...deck, relics: bestTrio }, deck, games * 4, 71).aRate;
    md.push(`\nNo espelho (mesmo deck), quem tem o melhor trio Nv3 vence **${pct(mirror, 1)}**.\n`);
    json.relicsPvp = { base, best: trios[0], worst: trios.at(-1), mirror };
    stop();
  }

  save("pvp", md.join("\n"), json);
}

main();
