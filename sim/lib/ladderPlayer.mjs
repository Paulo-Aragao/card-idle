/**
 * Jogador virtual da escada de desafios (duelistas × níveis), do zero, no motor real.
 * Boosters com pity real (Cidade até d 5, Veterano até 10, depois Sagradas), Montar automático,
 * Equipamentos automáticos, Estrelas, relíquias (recompensas/slots reais), derrota custa DP,
 * bônus de 1ª vitória por nível e secretos revelados pelas condições declaradas.
 * Política: sempre tenta o próximo desafio da escada; com menos de 25% em 8 tentativas farma
 * o desafio vencido de melhor DP esperado por 12 duelos.
 * Quando um desafio ABRE, guarda o deck do momento (`snapshots[chave]`).
 */
import { duel } from "./duel.mjs";
import { BOOSTER_PACKS, openBoosterPack, autoBuildDeck, autoPickField, buildStarterDeck, createRng } from "../../js/cardData.js";
import { LADDER, MAX_LEVEL, LEVEL_FIRST_CLEAR, difficultyOf, isOpen, nextChallenge, pendingReveals, parseKey, rewardFor } from "../../js/duelistsData.js";
import { RELIC_REWARDS, relicSlotsFor, fragmentsForWin, RELIC_UPGRADE } from "../../js/relicsData.js";
import { starCost, STARS } from "../../js/rulesData.js";
import { autoGear } from "../../js/gearData.js";
import { lossPenalty } from "../../js/economy.js";

export function simulatePlayer(db, { seed = 1, hours = 40, maxMatches = 40000, stopAt = null } = {}) {
  const rng = createRng(seed);
  const engineSeed = () => Math.floor(rng() * 2 ** 31);
  const starter = buildStarterDeck(db.list);
  const s = { dp: 80, beaten: {}, revealed: {}, collection: {}, stats: { kills: 0, packsOpened: 0 }, totalWins: 0, bestStreak: 0, winStreak: 0, pity: { super: 0, legend: 0 } };
  for (const id of starter) s.collection[id] = (s.collection[id] || 0) + 1;
  s.collection["301"] = 1;
  const stars = {};
  const shards = {}; // fragmentos por carta (v9)
  const relics = { owned: {}, equipped: [], fragments: 0 };
  const deck = { ids: [...starter], field: null, relics: [], mods: { stars, gear: {} } };
  const hist = {};
  const snapshots = {};
  let minutes = 0;
  let matches = 0;
  let farmLeft = 0;
  let maxSteps = 0;

  const snapDeck = () => ({ ids: [...deck.ids], field: deck.field, relics: deck.relics.map((r) => ({ ...r })), mods: { stars: { ...stars }, gear: structuredClone(deck.mods.gear) } });
  const rebuild = () => {
    const ids = autoBuildDeck(s.collection, db.byId);
    if (ids) deck.ids = ids;
    deck.field = autoPickField(deck.ids, s.collection, db.byId);
    const owned = {};
    for (const [id, n] of Object.entries(s.collection)) if (db.byId.get(id)?.isGear) owned[id] = n;
    deck.mods.gear = autoGear(deck.ids, owned, db.byId, (id) => stars[id] || 1);
  };
  const equipRelics = () => {
    deck.relics = relics.equipped.slice(0, relicSlotsFor(s.beaten)).map((id) => ({ id, level: relics.owned[id] }));
  };
  const markOpen = () => {
    for (const r of pendingReveals(s)) s.revealed[r] = minutes || 0.001;
    for (const c of LADDER) {
      if (!snapshots[c.key] && !s.beaten[c.key] && isOpen(s, c.key)) snapshots[c.key] = { minutes, matches, deck: snapDeck() };
    }
  };
  const shop = () => {
    let bought = false;
    for (;;) {
      for (const id of relics.equipped) {
        const lv = relics.owned[id];
        const cost = RELIC_UPGRADE[lv + 1];
        if (cost && relics.fragments >= cost.fragments && s.dp >= cost.dp) {
          relics.fragments -= cost.fragments;
          s.dp -= cost.dp;
          relics.owned[id] = lv + 1;
        }
      }
      const inDeck = {};
      for (const id of deck.ids) inDeck[id] = (inDeck[id] || 0) + 1;
      for (const c of Object.keys(inDeck).map((id) => db.byId.get(id)).filter((c) => c.isMonster).sort((x, y) => y.power - x.power)) {
        const next = (stars[c.id] || 1) + 1;
        if (next > STARS.max) continue;
        // v9: cópia sobrando = 1 fragmento; estrela custa fragmentos + DP por cópia do deck (o sim usa 1 nível por id)
        const spare = s.collection[c.id] - inDeck[c.id];
        if (spare > 0) {
          shards[c.id] = (shards[c.id] || 0) + spare;
          s.collection[c.id] -= spare;
        }
        const n = inDeck[c.id];
        const cost = starCost(c, next);
        if ((shards[c.id] || 0) >= cost.shards * n && s.dp >= cost.dp * n + 200) {
          shards[c.id] -= cost.shards * n;
          s.dp -= cost.dp * n;
          stars[c.id] = next;
        }
      }
      const top = Math.max(0, ...Object.keys(s.beaten).map(difficultyOf));
      const pack = top < 5 ? BOOSTER_PACKS[0] : top < 10 ? BOOSTER_PACKS[1] : BOOSTER_PACKS[2];
      if (s.dp < pack.cost) break;
      s.dp -= pack.cost;
      s.stats.packsOpened++;
      const r = openBoosterPack(pack, db.list, s.pity, rng);
      s.pity = r.pity;
      for (const c of r.cards) s.collection[c.id] = (s.collection[c.id] || 0) + 1;
      bought = true;
    }
    if (bought) rebuild();
    equipRelics();
  };
  const rate = (k) => (hist[k]?.n ? hist[k].w / hist[k].n : null);

  markOpen();
  while (minutes < hours * 60 && matches < maxMatches) {
    const next = nextChallenge(s);
    if (!next || (stopAt && s.beaten[stopAt])) break;
    let target = next;
    const h = hist[next];
    if (farmLeft > 0 || (h && h.n >= 8 && h.w / h.n < 0.25)) {
      if (farmLeft <= 0) {
        farmLeft = 12;
        if (h) { h.w *= 0.5; h.n *= 0.5; }
      }
      farmLeft--;
      let best = null;
      let bestEv = -Infinity;
      for (const key of Object.keys(s.beaten)) {
        const rw = rewardFor(difficultyOf(key));
        const p = rate(key) ?? 0.9;
        const ev = p * rw - (1 - p) * lossPenalty(rw);
        if (ev > bestEv) { bestEv = ev; best = key; }
      }
      if (best) target = best;
    }
    const r = duel(db, deck, { wave: target }, engineSeed());
    matches++;
    minutes += r.ms4 / 60000;
    maxSteps = Math.max(maxSteps, r.steps);
    const won = r.winner === "a";
    const hh = (hist[target] ||= { w: 0, n: 0 });
    hh.w += won ? 1 : 0;
    hh.n++;
    if (hh.n > 10) { hh.w *= 10 / 11; hh.n = 10; }
    s.stats.kills += r.stats?.player?.kills || 0;
    const d = difficultyOf(target);
    const rw = rewardFor(d);
    if (won) {
      s.dp += rw;
      s.totalWins++;
      s.winStreak++;
      s.bestStreak = Math.max(s.bestStreak, s.winStreak);
      if (!s.beaten[target]) {
        s.beaten[target] = minutes;
        const lv = parseKey(target).level || MAX_LEVEL;
        const fc = LEVEL_FIRST_CLEAR[lv] || {};
        s.dp += (fc.dpMult || 0) * rw;
        relics.fragments += fc.fragments || 0;
        const rid = RELIC_REWARDS[target];
        if (rid && !relics.owned[rid]) { relics.owned[rid] = 1; relics.equipped.push(rid); }
        farmLeft = 0;
      }
      relics.fragments += fragmentsForWin(d);
    } else {
      s.dp = Math.max(0, s.dp - lossPenalty(rw));
      s.winStreak = 0;
    }
    shop();
    markOpen();
  }
  return { snapshots, beaten: s.beaten, minutes, matches, revealed: s.revealed, maxSteps, dex: Object.keys(s.collection).length, deck: snapDeck() };
}
