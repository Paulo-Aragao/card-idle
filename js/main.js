/**
 * Bootstrap do Sacred Cards Idle: carrega as 900 cartas, o save, liga motor ↔ arena ↔ console
 * e cuida da economia (DP, desbloqueio de fases, ganhos offline).
 */

import { loadCardDatabase, buildStarterDeck, getDuelistInfo, RARITY, autoPickField, autoBuildDeck, CAMPAIGN_LENGTH } from "./cardData.js";
import { RELICS, RELIC_REWARDS, relicSlotsFor, fragmentsForWin } from "./relicsData.js";
import { maxCopies, deckCapacity, deckCost, STARS, starCost, CRAFT, craftEffect, craftCost, activeEngravings } from "./rulesData.js";
import { BattleEngine, BattleClock } from "./battleEngine.js";
import { loadSave, persistSave, resetStoredSave, importSaveFromBase64, sanitizeExternalSave } from "./storage.js";
import { CloudSync } from "./cloud.js";
import { MarketView, AccountView } from "./market.js";
import { ArenaVFX } from "./vfx.js";
import { ArenaView } from "./arena.js";
import { BoosterShop } from "./boosters.js";
import { CollectionView } from "./collection.js";
import { GameUI } from "./ui.js";
import { RelicView } from "./relics.js";
import { buildCardImages } from "./cardFrame.js";
import { sound } from "./sound.js";
import { initPerfectPixel, getCell } from "./pixel.js";
import { juice, setSpeed, t, formatNum } from "./fx.js";

const OFFLINE_CAP_MIN = 8 * 60;
const OFFLINE_MIN_MIN = 3;
const OFFLINE_EFFICIENCY = 0.2; // fração do DP/min de jogar ativo na maior fase vencida
const AVG_MATCH_MIN = 1.5;

class SacredCardsIdleApp {
  async init() {
    const status = document.getElementById("loading-status");
    try {
      status.textContent = "Embaralhando 900 cartas…";
      this.cardDb = await loadCardDatabase();
      status.textContent = "Montando as molduras…";
      await buildCardImages(this.cardDb.list);
    } catch (err) {
      console.error(err);
      status.textContent = "Não consegui ler cards.json. Abra o jogo por um servidor local (python -m http.server 8080).";
      return;
    }
    this.validIds = new Set(this.cardDb.byId.keys());
    this.starter = buildStarterDeck(this.cardDb.list);
    const { save, isNew } = loadSave(this.validIds, this.starter);
    this.save = save;
    this.normalizeDeckAndField();
    if (this.enforceCapacity()) this.capacityRebuilt = true;
    this.paused = false;

    this.motionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    this.motionQuery?.addEventListener?.("change", () => this.applySettings());

    this.vfx = new ArenaVFX(document.getElementById("arena-vfx"), document.getElementById("mat"), {
      ambient: true,
      getCell,
      reducedMotion: () => juice.reduced,
    });
    initPerfectPixel(() => this.vfx.resize());

    this.engine = new BattleEngine(this.cardDb, { onEvent: (ev, state) => this.onEngineEvent(ev, state) });
    this.clock = new BattleClock(this.engine, {
      onStep: () => this.arena.sync(this.engine.state),
      onMatchEnd: () => this.startMatch(),
    });
    this.arena = new ArenaView({
      engine: this.engine,
      vfx: this.vfx,
      onInspect: (id) => this.collection.inspect(id, { reveal: true }),
      holdClock: (ms) => this.clock.requestHold(ms),
    });
    this.ui = new GameUI(this);
    this.collection = new CollectionView(this);
    this.boosters = new BoosterShop(this);
    this.relics = new RelicView(this);
    this.cloud = new CloudSync(this);
    this.account = new AccountView(this);
    this.market = new MarketView(this);

    this.applySettings();
    this.setSpeed(this.save.speed, true);
    this.ui.renderHud(false);
    this.ui.renderControls();
    this.ui.renderCampaign();
    this.boosters.updateDot();

    this.unlockAudioOnGesture();
    window.addEventListener("beforeunload", () => persistSave(this.save));
    this.cloud.start();
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) return persistSave(this.save);
      if (this.staleArena) {
        this.staleArena = false;
        this.arena.clearBoard();
        this.arena.sync(this.engine.state);
      }
    });

    // gancho de depuração/teste: só existe com ?debug na URL
    if (new URLSearchParams(location.search).has("debug")) window.sacredDebug = this;

    const offline = isNew ? null : this.computeOffline();
    this.persist();
    this.hideLoading();
    this.startMatch();
    if (offline) setTimeout(() => this.ui.showOffline(offline, (btn) => this.collectOffline(offline, btn)), 700);
    else if (isNew) setTimeout(() => this.ui.toast("Seu deck duela sozinho. Ganhe DP, abra boosters e monte um deck mais forte!"), 1600);
    if (this.capacityRebuilt) setTimeout(() => this.ui.toast(`🎴 Nova regra: Capacidade de Deck (${formatNum(this.capacity())}). Seu deck foi remontado para caber.`), 2400);
  }

  /**
   * Magias de Campo não ficam mais nos 30: saves antigos têm o campo tirado do deck,
   * vai para o slot de Campo, e o deck é completado com as melhores cartas restantes.
   */
  normalizeDeckAndField() {
    const save = this.save;
    const byId = this.cardDb.byId;
    const fieldsInDeck = save.deck.filter((id) => byId.get(id)?.isField);
    if (save.field && !byId.get(save.field)?.isField) save.field = null;
    // deck com cartas acima do limite (ex.: 3 Raigeki de antes das Limitadas): tira o excesso e completa
    const lim = {};
    const trimmed = save.deck.filter((id) => (lim[id] = (lim[id] || 0) + 1) <= maxCopies(id));
    const needsFill = trimmed.length !== save.deck.length || save.deck.length < 30;
    if (needsFill) save.deck = trimmed;
    if (!fieldsInDeck.length && !needsFill) return;
    if (!save.field && fieldsInDeck.length) save.field = fieldsInDeck[0];
    const deck = save.deck.filter((id) => !byId.get(id)?.isField);
    const counts = {};
    deck.forEach((id) => (counts[id] = (counts[id] || 0) + 1));
    const pool = Object.keys(save.collection)
      .map((id) => byId.get(id))
      .filter((c) => c && !c.isField)
      .sort((a, b) => b.power - a.power);
    for (const c of pool) {
      while (deck.length < 30 && (counts[c.id] || 0) < Math.min(maxCopies(c.id), save.collection[c.id])) {
        deck.push(c.id);
        counts[c.id] = (counts[c.id] || 0) + 1;
      }
    }
    if (deck.length === 30) save.deck = deck;
    else save.deck = [...this.starter];
    if (!save.field) save.field = autoPickField(save.deck, save.collection, byId);
  }

  hideLoading() {
    const ov = document.getElementById("loading-overlay");
    ov.classList.add("done");
    setTimeout(() => ov.classList.add("hidden"), 450);
  }

  // ==================== DUELO ====================

  startMatch() {
    this.clock.clear();
    this.ui.clearLog();
    const delay = this.engine.startMatch(this.save.currentWave, this.save.deck, this.save.field, this.equippedRelics(), this.playerMods());
    this.arena.sync(this.engine.state);
    if (!this.paused) this.clock.start(delay);
  }

  // ==================== CAPACIDADE · ESTRELAS · GRAVAÇÕES ====================

  /** Capacidade de Deck atual (soma máxima do Custo das 30 cartas). */
  capacity() {
    return deckCapacity(this.save.maxUnlockedWave - 1, CAMPAIGN_LENGTH);
  }

  deckCost(ids = this.save.deck) {
    return deckCost(ids, this.cardDb.byId);
  }

  /** Deck salvo acima da Capacidade (save antigo / regra nova): remonta dentro do limite. */
  enforceCapacity() {
    const cap = this.capacity();
    if (this.deckCost() <= cap) return false;
    const ids = autoBuildDeck(this.save.collection, this.cardDb.byId, cap);
    if (!ids) return false;
    this.save.deck = ids;
    this.save.field = autoPickField(ids, this.save.collection, this.cardDb.byId) || this.save.field;
    return true;
  }

  /** Estrelas e Gravações da coleção, no formato do motor. */
  playerMods() {
    const crafted = activeEngravings(this.save.deck, this.save.crafted, this.cardDb.byId);
    return { stars: { ...(this.save.stars || {}) }, crafted };
  }

  starLevel(id) {
    return this.save.stars?.[id] || 1;
  }

  /** O que falta para subir a Estrela: { ok, reason, copies, dp, next } */
  starCheck(id) {
    const card = this.cardDb.byId.get(id);
    const cur = this.starLevel(id);
    if (!card?.isMonster) return { ok: false, reason: "Só monstros sobem de Estrela." };
    if (cur >= STARS.max) return { ok: false, reason: `Estrela máxima (★${STARS.max}).`, next: null };
    const next = cur + 1;
    const cost = starCost(card, next);
    const spare = this.spareCopies(id);
    if (spare < cost.copies) return { ok: false, reason: `Precisa de ${cost.copies} cópia(s) livre(s) (fora do deck): você tem ${spare}.`, ...cost, next };
    if (this.save.dp < cost.dp) return { ok: false, reason: `Precisa de ${formatNum(cost.dp)} DP.`, ...cost, next };
    return { ok: true, ...cost, next };
  }

  upgradeStar(id) {
    const chk = this.starCheck(id);
    if (!chk.ok) return chk;
    const s = this.save;
    s.collection[id] -= chk.copies;
    s.dp -= chk.dp;
    s.stars[id] = chk.next;
    this.persist();
    this.ui.renderHud();
    return chk;
  }

  /** Gravação: 1 keyword por carta. Regravar troca a anterior (paga de novo). */
  craftCheck(id, recipe) {
    const card = this.cardDb.byId.get(id);
    if (!card?.isMonster) return { ok: false, reason: "Só monstros recebem Gravação." };
    if (!CRAFT.recipes[recipe]) return { ok: false, reason: "Gravação desconhecida." };
    if (this.save.crafted?.[id] === recipe) return { ok: false, reason: "Esta carta já tem essa Gravação." };
    const eff = craftEffect(recipe, card);
    if (card.effects.some((e) => e.type === eff.type)) return { ok: false, reason: "A carta já tem essa keyword de nascença." };
    const cost = craftCost(recipe, card);
    const spare = this.spareCopies(id);
    if (spare < cost.copies) return { ok: false, reason: `Precisa de ${cost.copies} cópia(s) livre(s) (fora do deck): você tem ${spare}.`, ...cost };
    if (this.save.dp < cost.dp) return { ok: false, reason: `Precisa de ${formatNum(cost.dp)} DP.`, ...cost };
    return { ok: true, ...cost, effect: eff };
  }

  craftCard(id, recipe) {
    const chk = this.craftCheck(id, recipe);
    if (!chk.ok) return chk;
    const s = this.save;
    s.collection[id] -= chk.copies;
    s.dp -= chk.dp;
    s.crafted[id] = recipe;
    this.persist();
    this.ui.renderHud();
    return chk;
  }

  // ==================== RELÍQUIAS ====================

  relicSlots() {
    return relicSlotsFor(this.save.maxUnlockedWave - 1);
  }

  equippedRelics() {
    const r = this.save.relics;
    return r.equipped.slice(0, this.relicSlots()).map((id) => ({ id, level: r.owned[id] || 1 }));
  }

  /** 1ª vitória contra o duelista da relíquia + Fragmentos no Torneio Infinito. */
  grantRelicRewards(wave) {
    const r = this.save.relics;
    const msgs = [];
    const id = RELIC_REWARDS[wave];
    if (id && !r.owned[id]) {
      r.owned[id] = 1;
      if (r.equipped.length < this.relicSlots()) r.equipped.push(id);
      msgs.push({ relic: id });
    }
    const frags = fragmentsForWin(wave, CAMPAIGN_LENGTH);
    if (frags) r.fragments += frags;
    return { msgs, frags };
  }

  /** Clique na campanha: troca de duelista na hora. */
  challenge(wave) {
    if (wave > this.save.maxUnlockedWave) return;
    sound.playUiClick();
    this.save.currentWave = wave;
    this.persist();
    this.arena.clearBoard();
    this.startMatch();
    this.ui.renderCampaign();
  }

  onEngineEvent(ev, state) {
    // aba oculta: o duelo segue, mas sem enfileirar animações que tocariam todas ao voltar
    if (document.hidden) this.staleArena = true;
    else this.arena.handle(ev, state);
    this.ui.log(ev);
    if (ev.type === "match_end") this.onMatchResult(ev);
  }

  onMatchResult(ev) {
    const s = this.save;
    const slotsBefore = this.relicSlots();
    s.dp += ev.earnedDp;
    s.stats.kills += ev.stats?.player?.kills || 0;
    if (ev.won) {
      s.totalWins++;
      s.winStreak++;
      s.bestStreak = Math.max(s.bestStreak, s.winStreak);
      if (ev.wave === s.maxUnlockedWave) {
        s.maxUnlockedWave++;
        const next = getDuelistInfo(s.maxUnlockedWave);
        setTimeout(() => this.ui.toast(`${next.avatar} ${next.name} quer duelar! Fase ${next.wave} liberada.`, "good"), t(1600));
        if (Number.isFinite(this.capacity())) setTimeout(() => this.ui.toast(`🎴 Capacidade de Deck: ${formatNum(this.capacity())}`, "good"), t(3000));
      }
      if (s.autoAdvance && ev.wave === s.currentWave) s.currentWave = Math.min(s.maxUnlockedWave, ev.wave + 1);
      const reward = this.grantRelicRewards(ev.wave);
      const slotsNow = this.relicSlots();
      for (const m of reward.msgs) setTimeout(() => this.ui.relicUnlocked(RELICS[m.relic]), t(2200));
      if (slotsNow > slotsBefore && !reward.msgs.length) setTimeout(() => this.ui.toast(`Novo slot de Relíquia liberado (${slotsNow}/3)!`, "good"), t(2200));
      if (reward.frags) setTimeout(() => this.ui.toast(`+${reward.frags} Fragmento(s) do Milênio`, "good"), t(1800));
      this.relics?.render();
    } else {
      s.totalLosses++;
      s.winStreak = 0;
    }
    this.persist();
    // moedas saem da arena quando o banner aparece
    setTimeout(() => {
      this.ui.coinsToHud(document.getElementById("match-banner"), ev.earnedDp);
      this.ui.renderCampaign();
      this.boosters.updateDot();
      if (this.ui.activeTab === "shop") this.boosters.render();
    }, t(900));
  }

  setSpeed(speed, silent = false) {
    if (![1, 2, 4].includes(speed)) return;
    this.save.speed = speed;
    this.clock.setSpeed(speed);
    setSpeed(speed);
    if (!silent) {
      sound.playUiClick();
      this.persist();
    }
    this.ui.renderControls();
  }

  togglePause() {
    this.paused = this.clock.togglePause();
    const g = window.gsap;
    if (g) g.globalTimeline.paused(this.paused);
    document.body.classList.toggle("is-paused", this.paused);
    sound.playUiClick();
    this.ui.renderControls();
  }

  // ==================== ECONOMIA ====================

  spendDp(cost) {
    if (this.save.dp < cost) return false;
    this.save.dp -= cost;
    this.ui.renderHud();
    this.boosters.updateDot();
    return true;
  }

  addDp(delta) {
    this.save.dp = Math.max(0, this.save.dp + delta);
    this.ui.renderHud();
  }

  /** Coloca cartas na coleção. Cópias extras (além das 3 do deck) ficam guardadas para o mercado. */
  addCards(cards) {
    const col = this.save.collection;
    return cards.map((card) => {
      const owned = col[card.id] || 0;
      col[card.id] = owned + 1;
      if (owned === 0) this.save.seen[card.id] = false;
      return { card, isNew: owned === 0 };
    });
  }

  computeOffline() {
    const s = this.save;
    const minutes = Math.min(OFFLINE_CAP_MIN, Math.floor((Date.now() - s.lastSeen) / 60000));
    if (minutes < OFFLINE_MIN_MIN || s.totalWins === 0) return null;
    const wave = Math.max(1, s.maxUnlockedWave - 1);
    const perMin = (getDuelistInfo(wave).reward / AVG_MATCH_MIN) * OFFLINE_EFFICIENCY;
    const dp = Math.floor(minutes * perMin);
    return dp > 0 ? { minutes, dp, wave } : null;
  }

  collectOffline(offline, fromEl) {
    this.save.dp += offline.dp;
    this.persist();
    this.ui.coinsToHud(fromEl, offline.dp);
    this.boosters.updateDot();
  }

  onCollectionChanged() {
    this.ui.renderHud();
    this.collection.refresh(this.ui.activeTab);
    if (this.ui.activeTab === "shop") this.boosters.render();
  }

  onDeckCommitted() {
    this.ui.toast("Deck salvo. Ele entra no próximo duelo.", "good");
  }

  updateNewBadge() {
    this.ui.updateNewBadge();
  }

  persist() {
    persistSave(this.save);
    this.cloud?.markDirty();
  }

  /** Só o localStorage (a nuvem decide quando subir). */
  persistLocal() {
    persistSave(this.save);
  }

  /** Cópias que podem ir ao mercado: o que sobra além do deck salvo e do slot de Campo. */
  spareCopies(id) {
    const s = this.save;
    const inDeck = s.deck.filter((d) => d === id).length + (s.field === id ? 1 : 0);
    return Math.max(0, (s.collection[id] || 0) - inDeck);
  }

  /** Save que veio da nuvem substitui o local; recarrega para todo módulo partir do mesmo estado. */
  adoptCloudSave(data, message) {
    this.save = sanitizeExternalSave(data, this.validIds, this.starter);
    this.normalizeDeckAndField();
    if (this.enforceCapacity()) this.capacityRebuilt = true;
    persistSave(this.save);
    this.ui.toast(`${message} Recarregando…`, "good");
    setTimeout(() => location.reload(), 900);
  }

  /** Alguém comprou cartas suas enquanto você jogava ou estava fora. */
  onMarketSales(items, dp) {
    this.save.stats.sold = (this.save.stats.sold || 0) + items.length;
    this.persistLocal();
    sound.playMarketSold();
    for (const it of items.slice(0, 4)) {
      const name = this.cardDb.byId.get(String(it.card_id))?.name || "carta";
      this.ui.toast(`💰 ${it.from || "Alguém"} comprou ${name} por ${formatNum(it.dp)} DP.`, "good");
    }
    if (items.length > 4) this.ui.toast(`…e mais ${items.length - 4} venda(s).`, "good");
    this.ui.coinsToHud(document.getElementById("toasts"), dp);
    if (this.ui.activeTab === "market") this.market.load();
  }

  toast(text, kind) {
    this.ui.toast(text, kind);
  }

  reducedMotion() {
    return juice.reduced;
  }

  // ==================== CONFIGURAÇÕES ====================

  toggleSetting(key) {
    this.setSetting(key, !this.save.settings[key]);
  }

  setSetting(key, value) {
    this.save.settings[key] = value;
    this.applySettings();
    this.persist();
    if (key !== "sfxMuted" || !value) sound.playUiClick();
  }

  applySettings() {
    const st = this.save.settings;
    sound.configure({ sfxMuted: st.sfxMuted, musicMuted: st.musicMuted });
    if (st.musicMuted) sound.stopMusic();
    else if (this.audioUnlocked) sound.startMusic();
    document.body.classList.toggle("lcd", st.lcd);
    const systemReduced = Boolean(this.motionQuery?.matches);
    juice.reduced = st.motion === "reduced" || (st.motion === "auto" && systemReduced);
    document.body.classList.toggle("motion-reduced", st.motion === "reduced");
    document.body.classList.toggle("motion-full", st.motion === "full");
    this.ui?.renderControls();
  }

  /** Navegadores só liberam áudio após um gesto do usuário. */
  unlockAudioOnGesture() {
    const unlock = () => {
      if (this.audioUnlocked) return;
      this.audioUnlocked = true;
      sound.ensureContext();
      if (!this.save.settings.musicMuted) sound.startMusic();
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
  }

  // ==================== SAVE ====================

  importSave(code) {
    this.save = importSaveFromBase64(code, this.validIds, this.starter);
    this.normalizeDeckAndField();
    if (this.enforceCapacity()) this.capacityRebuilt = true;
    this.ui.toast("Save carregado. Reiniciando…", "good");
    setTimeout(() => location.reload(), 600);
  }

  resetSave() {
    this.save = resetStoredSave(this.starter);
    this.normalizeDeckAndField();
    if (this.enforceCapacity()) this.capacityRebuilt = true;
    location.reload();
  }
}

const app = new SacredCardsIdleApp();
window.addEventListener("DOMContentLoaded", () => app.init());
