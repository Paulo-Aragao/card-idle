/**
 * Torneio round-robin (todos contra todos, INCLUINDO espelhos) entre arquétipos.
 *   node sim/tournament.mjs --tier=end --games=200
 * Cada confronto joga metade das partidas com cada deck no lado "player".
 */
import { loadDb } from "./lib/load.mjs";
import { duelPair } from "./lib/duel.mjs";
import { DeckLab, deckProfile, validateDeck, TIER_PT } from "./lib/decks.mjs";
import { pct, num, table, save, args, timer } from "./lib/util.mjs";

export function buildRoster(lab, tier) {
  const R = [];
  const add = (d) => d && R.push(d);
  // Força bruta / contagem de magias e armadilhas
  add(lab.brute(tier, 0, 0));
  add(lab.brute(tier, 3, 0));
  add(lab.brute(tier, 6, 0));
  add(lab.brute(tier, 10, 0));
  add(lab.brute(tier, 15, 0));
  add(lab.brute(tier, 0, 6));
  add(lab.brute(tier, 0, 12));
  add(lab.brute(tier, 3, 3));
  add(lab.bruteNoTribe(tier, 6));
  // Tribais
  const tribes = [
    ["Dragon", "Dragão"], ["Warrior", "Guerreiro"], ["Spellcaster", "Mago"], ["Fiend", "Demônio"], ["Machine", "Máquina"],
    ["Fairy", "Fada"], ["Insect", "Inseto"], ["Aqua", "Aqua"], ["Beast", "Besta"], ["Zombie", "Zumbi"],
    ["Rock", "Rocha"], ["Winged Beast", "Besta Alada"], ["Dinosaur", "Dinossauro"],
  ];
  for (const [t, pt] of tribes) {
    const d = lab.tribal(tier, t, 0, pt);
    if (lab.pool(tier, (c) => c.monsterType === t).length >= 6) add(d);
  }
  add(lab.tribal(tier, "Dragon", 6, "Dragão"));
  add(lab.tribal(tier, "Warrior", 6, "Guerreiro"));
  // Keywords
  add(lab.keyword(tier, "deathtouch", "Toque Mortífero"));
  add(lab.keyword(tier, "sturdy", "Sobrevida (muralha)"));
  add(lab.keyword(tier, "fury", "Fúria"));
  add(lab.keyword(tier, "recruit", "Recrutar (cadeia)"));
  add(lab.keyword(tier, "reflect", "Reflexo"));
  add(lab.millDeck(tier));
  add(lab.weakEffects(tier, 2600));
  add(lab.weakEffects(tier, 3400));
  // Elementos
  add(lab.element(tier, "Dark", "Trevas"));
  add(lab.element(tier, "Light", "Luz"));
  add(lab.element(tier, "Earth", "Terra"));
  add(lab.element(tier, "Water", "Água"));
  add(lab.rainbow(tier));
  // Estratégias próprias (cartas personalizadas)
  add(lab.valkyries(0));
  add(lab.valkyries(3));
  add(lab.crystalBeasts(0));
  add(lab.crystalBeasts(6));
  if (tier === "end") {
    add(lab.heroes());
    add(lab.secretsOnly());
  }
  // Campanha e aleatórios como referência
  add(lab.starter());
  add(lab.wave(10));
  add(lab.wave(13));
  add(lab.wave(23));
  add(lab.random(tier, 1));
  add(lab.random(tier, 2));
  // remove duplicados por key
  const seen = new Set();
  return R.filter((d) => (seen.has(d.key) ? false : seen.add(d.key)));
}

/**
 * Equipamentos de inventário (o jogo de agora): cada deck recebe os Equipamentos do tier via autoGear.
 * Decks da IA usam o equipamento que a própria fase dá. `gear: false` = sem equipamentos (comparação).
 */
export function equipRoster(lab, roster, tier, { gear = true, copies = 3, slots = 1 } = {}) {
  return roster.map((d) => {
    const g = !gear ? {} : d.aiGear || lab.gearFor(d.ids, tier, { copies, slots });
    return { ...d, mods: { ...(d.mods || {}), gear: g } };
  });
}

export function roundRobin(db, roster, games) {
  const n = roster.length;
  const M = Array.from({ length: n }, () => Array(n).fill(null));
  let playerSide = 0;
  let total = 0;
  let forced = 0;
  let maxTurns = 0;
  const syn = Array(n).fill(0);
  const synN = Array(n).fill(0);
  const turns = Array(n).fill(0);
  const mirrorSide = Array(n).fill(0.5);
  const forcedPairs = [];
  for (let i = 0; i < n; i++) {
    for (let j = i; j < n; j++) {
      const r = duelPair(db, roster[i], roster[j], games, i * 1000 + j + 1);
      M[i][j] = r.aRate;
      M[j][i] = 1 - r.aRate;
      if (i === j) mirrorSide[i] = r.playerSideRate; // espelho: win% do lado "player"
      if (r.forced) forcedPairs.push({ a: roster[i].name, b: roster[j].name, forced: r.forced, games });
      playerSide += r.playerSideRate * games;
      total += games;
      forced += r.forced;
      maxTurns = Math.max(maxTurns, r.avgTurns);
      syn[i] += r.synA; synN[i]++;
      syn[j] += r.synB; synN[j]++;
      turns[i] += r.avgTurns; turns[j] += r.avgTurns;
    }
  }
  const rows = roster.map((d, i) => {
    const others = M[i].filter((_, j) => j !== i);
    const avg = others.reduce((a, b) => a + b, 0) / others.length;
    const worst = Math.min(...others);
    const worstIdx = M[i].findIndex((v, j) => j !== i && v === worst);
    const best = Math.max(...others);
    return { i, deck: d, avg, mirror: mirrorSide[i], worst, worstVs: roster[worstIdx].name, best, syn: syn[i] / synN[i], turns: turns[i] / (n + 1) };
  });
  rows.sort((a, b) => b.avg - a.avg);
  return { M, rows, playerSideRate: playerSide / total, forced, total, forcedPairs };
}

async function main() {
  const a = args();
  const tier = a.tier || "end";
  const games = a.games || 200;
  const db = await loadDb();
  const lab = new DeckLab(db);
  const roster = equipRoster(lab, buildRoster(lab, tier), tier);
  const bad = roster.map(validateDeck).filter(Boolean);
  if (bad.length) throw new Error("Decks inválidos: " + bad.join(", "));
  console.log(`Torneio ${tier}: ${roster.length} decks, ${games} jogos por confronto`);
  const stop = timer("torneio");
  const res = roundRobin(db, roster, games);
  stop();

  const md = [];
  md.push(`## Torneio round-robin — ${TIER_PT[tier]}\n`);
  md.push(`${roster.length} decks, todos contra todos **incluindo o espelho de cada um**, ${games} duelos por confronto (metade em cada lado da mesa) = **${num(res.total)} duelos**. Duelos que chegaram ao limite de turnos: ${res.forced}.`);
  md.push(`\nVitórias do lado "player" (quem compra primeiro): **${pct(res.playerSideRate, 1)}**.\n`);
  md.push(table(
    ["#", "Deck", "Grupo", "Win% médio", "Espelho: lado player vence", "Pior confronto", "Sinergia ativa", "M/Mg/Arm", "Poder médio", "Tipo dominante"],
    res.rows.map((r, k) => {
      const p = deckProfile(db, r.deck);
      return [k + 1, r.deck.name + (r.deck.field ? " 🌍" : ""), r.deck.group, `**${pct(r.avg, 1)}**`, pct(r.mirror), `${pct(r.worst)} vs ${r.worstVs}`, pct(r.syn), `${p.monsters}/${p.spells}/${p.traps}`, num(p.avgPower), p.topType];
    }),
  ));
  if (res.forcedPairs.length) {
    const fp = res.forcedPairs.sort((x, y) => y.forced - x.forced).slice(0, 8);
    md.push(`\n**Duelos decididos pelo limite de 250 turnos** (rede de segurança \`forceDecision\`): ${fp.map((f) => `${f.a} × ${f.b} (${f.forced}/${f.games})`).join("; ")}.\n`);
  }
  md.push(`\n🌍 = deck com Magia de Campo no slot próprio. "Sinergia ativa" = % dos combates em que o deck estava com a sinergia de tipo (+200/+200) ligada.\n`);

  // Matriz dos 10 melhores
  const top = res.rows.slice(0, 10);
  md.push(`### Confrontos diretos entre os 10 primeiros (win% da linha contra a coluna)\n`);
  md.push(table(["Deck", ...top.map((_, k) => `#${k + 1}`)], top.map((r, k) => [`#${k + 1} ${r.deck.name}`, ...top.map((c) => pct(res.M[r.i][c.i]))])));

  // Por grupo
  const groups = {};
  for (const r of res.rows) (groups[r.deck.group] = groups[r.deck.group] || []).push(r.avg);
  md.push(`\n### Média por grupo de estratégia\n`);
  md.push(table(["Grupo", "Decks", "Win% médio", "Melhor"], Object.entries(groups).sort((x, y) => Math.max(...y[1]) - Math.max(...x[1])).map(([g, v]) => [g, v.length, pct(v.reduce((a, b) => a + b, 0) / v.length, 1), pct(Math.max(...v), 1)])));

  save(`tournament_${tier}`, md.join("\n"), {
    tier, games, playerSideRate: res.playerSideRate, forced: res.forced,
    decks: roster.map((d) => ({ key: d.key, name: d.name, group: d.group, field: d.field, ids: d.ids })),
    matrix: res.M,
    ranking: res.rows.map((r) => ({ key: r.deck.key, name: r.deck.name, avg: r.avg, mirror: r.mirror, syn: r.syn })),
  });
  console.log(res.rows.slice(0, 12).map((r, k) => `${k + 1}. ${r.deck.name} ${pct(r.avg, 1)}`).join("\n"));
  console.log("player side", pct(res.playerSideRate, 1));
}

if (process.argv[1]?.endsWith("tournament.mjs")) main();
