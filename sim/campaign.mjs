/**
 * Balanceamento da campanha, do farm e da progressão.
 *   node sim/campaign.mjs --games=200 --players=12
 *
 *  1. Curva de dificuldade: win% de decks de cada fase da coleção contra cada duelista (lado "player", como no jogo)
 *  2. Teto do Torneio Infinito (+150 ATK/HP por nível em cada monstro rival)
 *  3. Farm: DP por minuto em cada fase, e conferência do ganho offline
 *  4. Progressão completa: jogador virtual começa do zero, duela no motor real, compra boosters
 *     (openBoosterPack com pity real), remonta o deck com autoBuildDeck e equipa relíquias.
 *
 * LEGADO: modela a campanha linear antiga (fases 1..13 + Infinito), traduzida para os desafios novos
 * por legacyWaveToKey (fase N = Nv1 do N-ésimo duelista base). A escada atual de duelistas × níveis
 * é medida por sim/ladder.mjs (e calibrada por sim/tune_ladder.mjs).
 */
import { loadDb } from "./lib/load.mjs";
import { duel } from "./lib/duel.mjs";
import { DeckLab, deckProfile, TIER_PT } from "./lib/decks.mjs";
import { BOOSTER_PACKS, openBoosterPack, autoBuildDeck, autoPickField, buildStarterDeck, getDuelistInfo, createRng, CAMPAIGN_LENGTH, RARITY } from "../js/cardData.js";
import { RELIC_REWARDS, relicSlotsFor, fragmentsForWin, RELIC_UPGRADE } from "../js/relicsData.js";
import { legacyWaveToKey, migrateLegacyProgress, difficultyOf } from "../js/duelistsData.js";
import { starCost, STARS } from "../js/rulesData.js";
import { pct, num, table, save, args, timer } from "./lib/util.mjs";

const WAVES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16, 18, 23, 28, 33, 43, 53, 63];
const waveLabel = (w) => (w <= 13 ? `${w}. ${getDuelistInfo(w).name.split(" ")[0]}` : `Inf ${w - 13}`);

function vsWave(db, deck, wave, games, seed = 1) {
  let w = 0;
  let ms = 0;
  let ms4 = 0;
  for (let g = 0; g < games; g++) {
    const r = duel(db, deck, { wave }, seed * 7777 + g * 31 + wave);
    if (r.winner === "a") w++;
    ms += r.ms;
    ms4 += r.ms4;
  }
  return { rate: w / games, min1: ms / games / 60000, min4: ms4 / games / 60000 };
}

const consolation = (reward) => Math.max(5, Math.round(reward * 0.15));

// ------------------------------------------------------------------ progressão
function simulatePlayer(db, lab, { packPolicy, wavePolicy, seed, maxHours, speed, useStars = false }) {
  const rng = createRng(seed);
  const engineSeed = () => Math.floor(rng() * 2 ** 31);
  const starter = buildStarterDeck(db.list);
  const collection = {};
  for (const id of starter) collection[id] = (collection[id] || 0) + 1;
  const stars = {};
  const shards = {}; // fragmentos por carta (v9)
  let deck = { ids: [...starter], field: null, relics: [], mods: { stars } };
  const st = { dp: 80, maxUnlocked: 1, pity: { super: 0, legend: 0 }, minutes: 0, matches: 0, packs: 0, spent: 0 };
  const relics = { owned: {}, equipped: [], fragments: 0 };
  const firstWin = {};
  const history = {}; // wave -> {w, n} recentes
  const timeline = [];
  let current = 1;
  let sinceWall = 0;

  const slots = () => relicSlotsFor(migrateLegacyProgress({ maxUnlockedWave: st.maxUnlocked }).beaten);
  const rebuild = () => {
    const ids = autoBuildDeck(collection, db.byId);
    if (ids) deck.ids = ids;
    deck.field = autoPickField(deck.ids, collection, db.byId);
  };
  const equipRelics = () => {
    deck.relics = relics.equipped.slice(0, slots()).map((id) => ({ id, level: relics.owned[id] }));
  };

  const packOrder = () => {
    if (packPolicy === "cheap") return [BOOSTER_PACKS[0]];
    if (packPolicy === "veteran") return [BOOSTER_PACKS[1]];
    if (packPolicy === "legend") return [BOOSTER_PACKS[2]];
    // "smart": barato até a fase 5, Veterano até a 10, depois Cartas Sagradas
    if (st.maxUnlocked <= 5) return [BOOSTER_PACKS[0]];
    if (st.maxUnlocked <= 10) return [BOOSTER_PACKS[1]];
    return [BOOSTER_PACKS[2]];
  };

  const shop = () => {
    let bought = false;
    for (;;) {
      // upgrade de relíquia tem prioridade quando possível
      for (const id of relics.equipped) {
        const lv = relics.owned[id];
        const cost = RELIC_UPGRADE[lv + 1];
        if (cost && relics.fragments >= cost.fragments && st.dp >= cost.dp) {
          relics.fragments -= cost.fragments;
          st.dp -= cost.dp;
          relics.owned[id] = lv + 1;
          equipRelics();
        }
      }
      // Estrelas: com cópias sobrando, funde as cartas do deck (mais fortes primeiro) antes de comprar pacotes
      if (useStars) {
        const inDeck = {};
        for (const id of deck.ids) inDeck[id] = (inDeck[id] || 0) + 1;
        const cands = Object.keys(inDeck).map((id) => db.byId.get(id)).filter((c) => c.isMonster).sort((x, y) => y.power - x.power);
        for (const c of cands) {
          const next = (stars[c.id] || 1) + 1;
          if (next > STARS.max) continue;
          // v9: cópia sobrando = 1 fragmento (desmanchar); estrela custa fragmentos + DP POR CÓPIA do deck (o sim usa 1 nível por id)
          const spare = collection[c.id] - inDeck[c.id];
          if (spare > 0) {
            shards[c.id] = (shards[c.id] || 0) + spare;
            collection[c.id] -= spare;
          }
          const n = inDeck[c.id];
          const cost = starCost(c, next);
          if ((shards[c.id] || 0) >= cost.shards * n && st.dp >= cost.dp * n) {
            shards[c.id] -= cost.shards * n;
            st.dp -= cost.dp * n;
            st.spent += cost.dp * n;
            stars[c.id] = next;
            st.starUps = (st.starUps || 0) + 1;
          }
        }
      }
      const pack = packOrder()[0];
      if (st.dp < pack.cost) break;
      st.dp -= pack.cost;
      st.spent += pack.cost;
      st.packs++;
      const r = openBoosterPack(pack, db.list, st.pity, rng);
      st.pity = r.pity;
      for (const c of r.cards) collection[c.id] = (collection[c.id] || 0) + 1;
      bought = true;
    }
    if (bought) rebuild();
  };

  const recent = (w) => history[w] || { w: 0, n: 0 };
  while (st.minutes < maxHours * 60 && st.matches < 60000) {
    // escolha da fase
    if (wavePolicy === "auto") {
      // padrão do jogo: "Avançar sozinho" ligado → sempre a maior fase liberada
      current = st.maxUnlocked;
    } else {
      // "esperto": tenta a parede; se ela está < 15% nas últimas tentativas, farma a melhor fase (DP esperado) e volta à parede a cada 15 duelos
      const wall = recent(st.maxUnlocked);
      if (wall.n < 6 || wall.w / wall.n >= 0.15 || sinceWall >= 15) {
        current = st.maxUnlocked;
        if (sinceWall >= 15) sinceWall = 0;
      } else {
        let best = 1;
        let bestEv = -1;
        for (let w = 1; w < st.maxUnlocked; w++) {
          const h = recent(w);
          const rate = h.n ? h.w / h.n : 0.9;
          const rew = getDuelistInfo(w).reward;
          const ev = rate * rew + (1 - rate) * consolation(rew);
          if (ev > bestEv) { bestEv = ev; best = w; }
        }
        current = best;
        sinceWall++;
      }
    }
    const r = duel(db, deck, { wave: current }, engineSeed());
    st.matches++;
    st.minutes += (speed === 4 ? r.ms4 : r.ms) / 60000;
    const won = r.winner === "a";
    const h = (history[current] = history[current] || { w: 0, n: 0 });
    h.w += won ? 1 : 0;
    h.n++;
    if (h.n > 20) { h.w *= 20 / 21; h.n = 20; } // janela móvel
    if (won) {
      st.dp += r.reward;
      if (current === st.maxUnlocked) {
        firstWin[current] = { minutes: st.minutes, matches: st.matches, packs: st.packs, dex: Object.keys(collection).length, power: deckProfile(db, deck).avgPower };
        st.maxUnlocked++;
        sinceWall = 0;
      }
      const rid = RELIC_REWARDS[legacyWaveToKey(current)];
      if (rid && !relics.owned[rid]) {
        relics.owned[rid] = 1;
        relics.equipped.push(rid);
      }
      relics.fragments += fragmentsForWin(difficultyOf(legacyWaveToKey(current)));
      equipRelics();
    } else {
      st.dp += consolation(r.reward);
    }
    shop();
    if (st.matches % 50 === 0) timeline.push({ minutes: st.minutes, maxWave: st.maxUnlocked - 1, dex: Object.keys(collection).length });
  }
  return { firstWin, st, dex: Object.keys(collection).length, finalWave: st.maxUnlocked - 1, timeline, deck };
}

async function main() {
  const a = args();
  const games = a.games || 200;
  const players = a.players || 10;
  const maxHours = a.hours || 30;
  const db = await loadDb();
  const lab = new DeckLab(db);
  const md = [];
  const json = {};

  // ---------------------------------------------------------------- 1. curva de dificuldade
  const stop1 = timer("curva");
  const refDecks = [
    lab.starter(),
    { ...lab.brute("early", 0, 0), name: "Coleção inicial (N+R) 30M" },
    { ...lab.tribal("early", "Warrior", 0, "Guerreiro"), name: "Tribal Guerreiro (N+R)" },
    { ...lab.brute("mid", 0, 0), name: "Coleção média (até SR) 30M" },
    { ...lab.tribal("mid", "Dragon", 0, "Dragão"), name: "Tribal Dragão (até SR)" },
    { ...lab.brute("late", 6, 0), name: "Coleção forte (até UR) 24M+6Mg" },
    { ...lab.brute("end", 12, 0), name: "Endgame 18M+12Mg" },
    lab.valkyries(0),
    lab.crystalBeasts(0),
  ];
  const curve = refDecks.map((d) => WAVES.map((w) => vsWave(db, d, w, games, 3)));
  stop1();
  json.curve = { waves: WAVES, decks: refDecks.map((d) => d.name), rates: curve.map((row) => row.map((x) => x.rate)) };
  md.push(`## Campanha — curva de dificuldade\n`);
  md.push(`Win% de decks de referência (no lado "player", como no jogo real) contra cada duelista. ${games} duelos por célula. "Inf N" = Torneio Infinito N (rival ganha +150×N de ATK e HP em todo monstro).\n`);
  md.push(table(["Deck", ...WAVES.map(waveLabel)], refDecks.map((d, i) => [d.name, ...curve[i].map((x) => (x.rate >= 0.995 ? "100" : x.rate < 0.005 ? "·" : (x.rate * 100).toFixed(0)))])));
  md.push(`\n"·" = menos de 0,5% de vitórias.\n`);

  // ---------------------------------------------------------------- 2. farm
  md.push(`## Farm — DP por minuto (velocidade 4x)\n`);
  md.push(`DP/min = (win% × recompensa + derrotas × consolo de 15%) ÷ duração média. Só fases que o deck alcança: 🧱 = a \"parede\" (primeira fase com menos de 50% de vitórias); \"—\" = ainda bloqueada. Em **negrito** a melhor fase para farmar com aquele deck.\n`);
  const farmRows = [];
  json.farm = {};
  for (let i = 0; i < refDecks.length; i++) {
    const cells = WAVES.map((w, k) => {
      const x = curve[i][k];
      const rew = getDuelistInfo(w).reward;
      const ev = x.rate * rew + (1 - x.rate) * consolation(rew);
      return ev / x.min4;
    });
    // só fases alcançáveis: até a primeira onde o deck vence < 50% (a "parede", inclusive)
    let frontier = curve[i].findIndex((x) => x.rate < 0.5);
    if (frontier === -1) frontier = WAVES.length - 1;
    const reach = cells.slice(0, frontier + 1);
    const best = Math.max(...reach);
    const bestWin = Math.max(...reach.slice(0, frontier).concat(0));
    json.farm[refDecks[i].name] = { cells, frontier, best, bestWin, wall: cells[frontier] };
    farmRows.push([refDecks[i].name, ...cells.map((v, k) => (k > frontier ? "—" : v === best ? `**${num(v)}**` : k === frontier ? `${num(v)} 🧱` : num(v)))]);
  }
  md.push(table(["Deck", ...WAVES.map(waveLabel)], farmRows));
  const allMin1 = curve.flat().map((x) => x.min1);
  const allMin4 = curve.flat().map((x) => x.min4);
  const avg = (v) => v.reduce((s, x) => s + x, 0) / v.length;
  md.push(`\nDuração média de um duelo: **${num(avg(allMin1), 2)} min a 1x** e **${num(avg(allMin4), 2)} min a 4x** (só os atrasos do motor; a coreografia da arena pode segurar mais). O cálculo de ganho offline usa \`AVG_MATCH_MIN = 1.5\` com 100% de vitórias e 20% de eficiência.\n`);
  json.matchMinutes = { min1: avg(allMin1), min4: avg(allMin4) };

  // ---------------------------------------------------------------- 3. progressão
  md.push(`## Progressão do zero (jogador virtual)\n`);
  md.push(`Cada jogador começa com o deck inicial e 80 DP, duela no motor real (a 4x), ganha DP, compra boosters com a regra de garantia real, remonta o deck com o **Montar automático** do jogo (\`autoBuildDeck\` + \`autoPickField\`) e equipa/melhora relíquias. Sem ganhos offline e sem Mercado. ${players} jogadores por estratégia, até ${maxHours} h de jogo.\n`);
  md.push(`- **Fase:** *auto* = "Avançar sozinho" (sempre a maior fase liberada); *esperto* = se a parede está abaixo de 15% de vitória, farma a fase de melhor DP esperado e volta à parede a cada 15 duelos.\n- **Booster:** *cheap* = só Cidade das Batalhas (60); *veteran* = só Duelista Veterano (150); *legend* = só Cartas Sagradas (360); *smart* = Cidade até a fase 5, Veterano até a 10, depois Sagradas.\n`);
  const stop3 = timer("progressão");
  const strategies = [];
  for (const wavePolicy of ["auto", "smart"]) for (const packPolicy of ["cheap", "veteran", "legend", "smart"]) strategies.push({ wavePolicy, packPolicy });
  strategies.push({ wavePolicy: "auto", packPolicy: "smart", useStars: true }, { wavePolicy: "smart", packPolicy: "smart", useStars: true }, { wavePolicy: "smart", packPolicy: "veteran", useStars: true });
  const milestones = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 18, 23, 33];
  const progRows = [];
  json.progression = [];
  for (const s of strategies) {
    const runs = [];
    for (let p = 0; p < players; p++) runs.push(simulatePlayer(db, lab, { ...s, seed: 1000 + p, maxHours, speed: 4 }));
    const med = (vals) => {
      const v = vals.filter((x) => x !== undefined).sort((x, y) => x - y);
      return v.length >= Math.ceil(runs.length / 2) ? v[Math.floor(v.length / 2)] : undefined;
    };
    const cells = milestones.map((m) => {
      const t = med(runs.map((r) => r.firstWin[m]?.minutes));
      return t === undefined ? "—" : t < 60 ? `${num(t)} min` : `${num(t / 60, 1)} h`;
    });
    const finalWave = med(runs.map((r) => r.finalWave));
    const dex = med(runs.map((r) => r.dex));
    progRows.push([`${s.wavePolicy} / ${s.packPolicy}${s.useStars ? " + ★" : ""}`, ...cells, waveLabel(finalWave), num(dex)]);
    json.progression.push({ ...s, runs: runs.map((r) => ({ firstWin: r.firstWin, finalWave: r.finalWave, dex: r.dex, packs: r.st.packs, timeline: r.timeline })) });
    console.log(`  ${s.wavePolicy}/${s.packPolicy}${s.useStars ? "+★" : ""}: fase final ${finalWave}, dex ${dex}`);
  }
  stop3();
  md.push(`Tempo (mediana, a 4x) até a **primeira vitória** contra cada duelista. "—" = metade ou mais dos jogadores não chegou em ${maxHours} h.\n`);
  md.push(table(["Fase / Booster", ...milestones.map(waveLabel), `Fase em ${maxHours} h`, `Dex em ${maxHours} h`], progRows));
  md.push("");

  save("campaign", md.join("\n"), json);
}

main();
