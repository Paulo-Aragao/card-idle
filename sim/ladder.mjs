/**
 * Escada de desafios (duelistas × níveis): dificuldade monotônica, decks válidos e progressão do zero.
 *   node sim/ladder.mjs --games=60 --players=6 --hours=40 [--quick]
 *
 *  1. Integridade: todo desafio (155 + Infinito 1–20) tem deck de 30, máx. de cópias (Magias 1), sem Campo/Equipamento no deck.
 *  2. Curva fixa: win% de decks de referência (lado "player") contra a escada inteira, em ordem de dificuldade,
 *     e as "inversões" (desafio seguinte mais fácil que o anterior além do ruído).
 *  3. Progressão: jogadores virtuais do zero (boosters com pity real, autoBuildDeck, relíquias, Estrelas,
 *     Equipamentos, derrota custa DP, secretos revelados pelas condições). No momento em que cada desafio
 *     ABRE, guardamos o deck do jogador e medimos o win% dele contra o desafio novo e contra o anterior.
 *  4. Teto: nenhuma partida chega a 3000 batidas (anti-empate).
 */
import { loadDb } from "./lib/load.mjs";
import { duel } from "./lib/duel.mjs";
import { DeckLab } from "./lib/decks.mjs";
import { getWaveConfig } from "../js/cardData.js";
import { LADDER, challengeInfo, difficultyOf, infiniteKey, rewardFor, statBonusFor, INF_D0 } from "../js/duelistsData.js";
import { maxCopies } from "../js/rulesData.js";
import { simulatePlayer } from "./lib/ladderPlayer.mjs";
import { num, table, save, args, timer } from "./lib/util.mjs";

const a = args();
const quick = Boolean(a.quick);
const GAMES = a.games || (quick ? 16 : 60);
const PLAYERS = a.players || (quick ? 2 : 6);
const HOURS = a.hours || (quick ? 6 : 40);
const EVAL = a.eval || (quick ? 10 : 30);

const db = await loadDb();
const lab = new DeckLab(db);
const md = [];
const json = {};
const label = (key) => {
  const i = challengeInfo(key);
  return `${i.name.split(" ")[0]} ${i.label}`;
};
const ALL = [...LADDER.map((c) => c.key), ...Array.from({ length: 20 }, (_, i) => infiniteKey(i + 1))];

// ---------------------------------------------------------------- 1. integridade
const errors = [];
let maxSteps = 0;
for (const key of ALL) {
  const w = getWaveConfig(key, db.list);
  const cnt = {};
  for (const id of w.deckIds) cnt[id] = (cnt[id] || 0) + 1;
  if (w.deckIds.length !== 30) errors.push(`${key}: ${w.deckIds.length} cartas`);
  for (const [id, n] of Object.entries(cnt)) {
    const c = db.byId.get(id);
    if (n > maxCopies(id)) errors.push(`${key}: ${c.name} ×${n}`);
    if (c.offDeck) errors.push(`${key}: ${c.name} (Campo/Equipamento) no deck`);
  }
}
console.log(`integridade: ${ALL.length} desafios, ${errors.length} erro(s)`);
md.push(`## Escada de desafios — integridade\n`, `${ALL.length} desafios (${LADDER.length} de duelistas + Torneio Infinito 1–20): ${errors.length ? errors.join("; ") : "todos com 30 cartas, máx. de cópias respeitado (Magias 1) e sem Campo/Equipamento no deck."}\n`);

// ---------------------------------------------------------------- 2. curva fixa
const stop2 = timer("curva fixa");
const refs = [
  lab.starter(),
  { ...lab.brute("early", 0, 0), name: "Coleção inicial (N+R)" },
  { ...lab.brute("mid", 3, 0), name: "Coleção média (até SR)" },
  { ...lab.brute("late", 6, 0), name: "Coleção forte (até UR)" },
  { ...lab.brute("end", 9, 0), name: "Endgame" },
  { ...lab.brute("end", 9, 0), name: "Endgame ★5 + equip.", mods: { stars: {}, gear: {} } },
];
// Endgame com Estrelas e equipamentos (o teto real do jogador)
{
  const r = refs[5];
  for (const id of r.ids) if (db.byId.get(id).isMonster) r.mods.stars[id] = 5;
  r.mods.gear = lab.gearFor(r.ids, "end", { copies: 3, star: 5 });
  r.relics = [{ id: "rod", level: 3 }, { id: "ring", level: 3 }, { id: "puzzle", level: 3 }];
}
const curve = {};
for (const key of ALL) {
  curve[key] = refs.map((r, i) => {
    let w = 0;
    for (let g = 0; g < GAMES; g++) {
      const res = duel(db, r, { wave: key }, 7919 * (i + 1) + g * 31 + 1);
      if (res.winner === "a") w++;
      maxSteps = Math.max(maxSteps, res.steps);
      if (res.steps >= 3000) errors.push(`${key}: ${res.steps} batidas`);
    }
    return w / GAMES;
  });
}
stop2();
const noise = 2 * Math.sqrt(0.25 / GAMES); // ~2 desvios de uma proporção perto de 50%
let inversions = 0;
let pairs = 0;
const invList = [];
for (let r = 0; r < refs.length; r++) {
  for (let i = 1; i < LADDER.length; i++) {
    const prev = curve[LADDER[i - 1].key][r];
    const cur = curve[LADDER[i].key][r];
    if (prev <= 0.03 || prev >= 0.97) continue; // fora da faixa informativa
    pairs++;
    if (cur - prev > noise + 0.05) {
      inversions++;
      invList.push(`${refs[r].name}: ${label(LADDER[i - 1].key)} ${Math.round(prev * 100)}% → ${label(LADDER[i].key)} ${Math.round(cur * 100)}%`);
    }
  }
}
// tendência: média móvel de 5 desafios por deck deve cair (monotonia "global")
const smooth = (r) => LADDER.map((_, i) => {
  const win = LADDER.slice(Math.max(0, i - 2), i + 3).map((c) => curve[c.key][r]);
  return win.reduce((s, x) => s + x, 0) / win.length;
});
let trendBreaks = 0;
for (let r = 0; r < refs.length; r++) {
  const s = smooth(r);
  for (let i = 1; i < s.length; i++) if (s[i] - s[i - 1] > 0.06) trendBreaks++;
}
json.curve = { refs: refs.map((r) => r.name), keys: ALL, rates: ALL.map((k) => curve[k]) };
md.push(`## Curva fixa (win% de decks de referência contra cada desafio, em ordem de dificuldade)\n`);
md.push(`${GAMES} duelos por célula. "d" = dificuldade (\`rank + 2,4 × (nível − 1)\`). Inversões = o desafio seguinte da escada ficou mais fácil que o anterior além do ruído (+${Math.round((noise + 0.05) * 100)} pts) num deck da faixa informativa (3–97%): **${inversions} de ${pairs} pares**. Quebras na média móvel de 5 (subida > 6 pts): **${trendBreaks}**.\n`);
const pctCell = (x) => (x >= 0.995 ? "100" : x < 0.005 ? "·" : (x * 100).toFixed(0));
md.push(table(["#", "Desafio", "d", "DP", "Bônus IA", ...refs.map((r) => r.name)], ALL.map((k, i) => [i + 1, label(k), difficultyOf(k), rewardFor(difficultyOf(k)), statBonusFor(difficultyOf(k)), ...curve[k].map(pctCell)])));
if (invList.length) md.push(`\nInversões:\n- ${invList.slice(0, 40).join("\n- ")}${invList.length > 40 ? `\n- …e mais ${invList.length - 40}` : ""}\n`);

// ---------------------------------------------------------------- 3. progressão
const stop3 = timer("progressão");
const runs = [];
for (let p = 0; p < PLAYERS; p++) {
  const r = simulatePlayer(db, { seed: 4242 + p * 97, hours: HOURS });
  maxSteps = Math.max(maxSteps, r.maxSteps);
  runs.push(r);
  console.log(`  jogador ${p + 1}: ${Object.keys(r.beaten).length} desafios vencidos em ${num(r.minutes / 60, 1)} h (${r.matches} duelos), ${Object.keys(r.revealed).length} secretos`);
}
stop3();

// avaliação no momento em que cada desafio abriu
const stop4 = timer("avaliação");
const rows = [];
json.ladder = [];
const med = (v) => (v.length ? v.slice().sort((x, y) => x - y)[Math.floor(v.length / 2)] : null);
for (let i = 0; i < LADDER.length; i++) {
  const key = LADDER[i].key;
  const prevKey = i > 0 ? LADDER[i - 1].key : null;
  const wNew = [];
  const wPrev = [];
  const times = [];
  for (const [pi, run] of runs.entries()) {
    const snap = run.snapshots[key];
    if (!snap) continue;
    times.push(snap.minutes);
    let wn = 0;
    let wp = 0;
    for (let g = 0; g < EVAL; g++) {
      const seed = 99991 * (pi + 1) + g * 13 + i;
      if (duel(db, snap.deck, { wave: key }, seed).winner === "a") wn++;
      if (prevKey && duel(db, snap.deck, { wave: prevKey }, seed).winner === "a") wp++;
    }
    wNew.push(wn / EVAL);
    if (prevKey) wPrev.push(wp / EVAL);
  }
  const t = med(times);
  const row = { key, d: LADDER[i].d, reached: times.length, minutes: t, wNew: med(wNew), wPrev: med(wPrev) };
  json.ladder.push(row);
  rows.push([i + 1, label(key) + (LADDER[i].secret ? " (secreto)" : ""), row.d, rewardFor(row.d), `${times.length}/${runs.length}`, t == null ? "—" : t < 60 ? `${num(t)} min` : `${num(t / 60, 1)} h`, row.wNew == null ? "—" : `${Math.round(row.wNew * 100)}%`, row.wPrev == null ? "—" : `${Math.round(row.wPrev * 100)}%`]);
}
stop4();
const inBand = json.ladder.filter((r) => r.wNew != null && r.wNew >= 0.6 && r.wNew <= 0.8).length;
const evaluated = json.ladder.filter((r) => r.wNew != null).length;
const harder = json.ladder.filter((r) => r.wNew != null && r.wPrev != null && r.wPrev + 1e-9 >= r.wNew).length;
md.push(`## Progressão do zero (jogador virtual) — o deck do momento contra o desafio recém-liberado\n`);
md.push(`${PLAYERS} jogadores, até ${HOURS} h a 4x: boosters com pity real (Cidade até d 5, Veterano até 10, depois Sagradas), Montar automático, Equipamentos automáticos, Estrelas, relíquias, derrota custa DP, bônus de 1ª vitória por nível, secretos pelas condições. Política: sempre tenta o próximo desafio da escada; com menos de 25% em 8 tentativas farma o desafio vencido de melhor DP esperado por 12 duelos. Quando um desafio ABRE, o deck do jogador é guardado e enfrenta ${EVAL}× o desafio novo e o anterior da escada (mediana entre jogadores).\n`);
md.push(`**${inBand} de ${evaluated}** desafios avaliados ficaram na faixa 60–80% no momento em que abriram; **${harder} de ${evaluated}** foram mais difíceis (ou iguais) que o anterior para o mesmo deck. Maior partida: **${maxSteps} batidas** (limite 3000).\n`);
md.push(table(["#", "Desafio", "d", "DP", "Chegaram", "Abriu em (mediana)", "Win% novo", "Win% anterior"], rows));

if (errors.length) md.push(`\n**Erros:** ${errors.join("; ")}\n`);
save("ladder", md.join("\n"), json);
console.log(`\ninversões ${inversions}/${pairs} · quebras de tendência ${trendBreaks} · faixa 60–80%: ${inBand}/${evaluated} · mais difícil que o anterior: ${harder}/${evaluated} · maxSteps ${maxSteps} · erros ${errors.length}`);
console.log("→ sim/out/ladder.md");
process.exit(errors.length ? 1 : 0);
