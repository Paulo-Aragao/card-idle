/**
 * Interface de Jogo Completa com Máximo Juiciness & Feedback:
 * - Coreografias completas para Magias & Armadilhas (Raigeki, Monster Reborn,
 *   Equipamentos voando e acoplando na carta, Dark Hole, Fireballs, Curas, Change of Heart)
 * - Combate em 2 tempos com Callout de Cálculo Elemental (Fogo > Vento > Terra > Trovão > Água > Fogo)
 *   e barras de HP com trilha branca de dano (fighting game damage trail)
 * - Teatro Full-Screen de Boosters (envelope 3D que inclina com o mouse, tampa que rasga,
 *   auras de antecipação antes de virar, confete Canvas 60fps e holografia em Lendárias)
 */

import {
  BOOSTER_PACKS,
  hasElementalAdvantage,
  openBoosterPack,
  getWaveConfig,
} from "./cardData.js";
import {
  exportSaveToBase64,
  importSaveFromBase64,
  persistSave,
  resetStoredSave,
} from "./storage.js";
import { sound } from "./sound.js";
import { ArenaVFX } from "./vfx.js";
import { KEYWORD_META, formatEffectBadge, formatEffectTitle, formatEffectDesc } from "./effectsData.js";

const DEX_PAGE_SIZE = 60;
const DUELIST_AVATARS = ["🥊", "💖", "🔥", "🐛", "🦖", "🌊", "🪶", "📡", "⚙️", "👁️", "🐉", "👑", "☠️"];

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function getCardRarity(card) {
  if (!card.isMonster) {
    if (["337", "336", "895", "789", "784", "657", "304"].includes(card.id)) {
      return { key: "super", label: "★ ICÔNICA" };
    }
    return { key: "rare", label: card.category === "Trap" ? "ARMADILHA" : "MAGIA" };
  }
  if (card.power >= 4200) return { key: "legend", label: "★ LENDÁRIA ★" };
  if (card.power >= 3000) return { key: "super", label: "SUPER RARA" };
  if (card.power >= 2000) return { key: "rare", label: "RARA" };
  return { key: "common", label: "COMUM" };
}

export class GameUI {
  constructor(app) {
    this.app = app;
    this.activeTab = "arena";
    this.dexPage = 1;
    this.lastOpenedPackId = null;
    this.pendingPack = null;
    this.currentPackStats = null;
    this.workingDeck = [...app.save.deck];
    this.winStreak = 0;
    this.cutinTimer = null;
    this.clashCalcState = null; // { lane, advantageSide }
    this.prevHpPct = new Map(); // "player-0" -> pct for white damage trail

    this.cacheElements();
    this.syncPerfectPixelScale();
    window.addEventListener("resize", () => this.syncPerfectPixelScale());
    this.vfx = new ArenaVFX(this.el.vfxCanvas, this.el.battlefield, true);
    this.packVfx = new ArenaVFX(this.el.packVfxCanvas, this.el.packTheater, false);
    this.bindEvents();
    this.renderPacksShop();
    this.refreshAllStaticViews();
  }

  cacheElements() {
    this.el = {
      loadingOverlay: document.getElementById("loading-overlay"),
      globalFxLayer: document.getElementById("global-fx-layer"),
      hudDpPill: document.getElementById("hud-dp-pill"),
      hudDp: document.getElementById("hud-dp-value"),
      hudDex: document.getElementById("hud-dex-value"),
      hudStage: document.getElementById("hud-stage-value"),
      btnPause: document.getElementById("btn-pause"),
      btnLcdFilter: document.getElementById("btn-lcd-filter"),
      btnMute: document.getElementById("btn-mute"),
      speedBtns: [...document.querySelectorAll(".speed-btn")],
      btnSaveModal: document.getElementById("btn-save-modal"),
      btnResetSave: document.getElementById("btn-reset-save"),

      // Arena
      arenaStage: document.getElementById("arena-stage"),
      battlefield: document.getElementById("battlefield"),
      vfxCanvas: document.getElementById("arena-vfx-canvas"),
      arenaOpponentAvatar: document.getElementById("arena-opponent-avatar"),
      arenaWaveBadge: document.getElementById("arena-wave-badge"),
      arenaOpponentName: document.getElementById("arena-opponent-name"),
      arenaRewardTag: document.getElementById("arena-reward-tag"),
      arenaStreakPill: document.getElementById("arena-streak-pill"),
      arenaTurnLabel: document.getElementById("arena-turn-label"),
      arenaPhaseBadge: document.getElementById("arena-phase-badge"),
      momentumFill: document.getElementById("momentum-player-fill"),
      enemyDeckCount: document.getElementById("enemy-deck-count"),
      enemyGyCount: document.getElementById("enemy-gy-count"),
      enemyGyPile: document.getElementById("enemy-gy-pile"),
      enemyDeckStack: document.getElementById("enemy-deck-stack"),
      enemyDeckPile: document.getElementById("enemy-deck-pile"),
      enemySynergy: document.getElementById("enemy-synergy-badge"),
      playerDeckCount: document.getElementById("player-deck-count"),
      playerGyCount: document.getElementById("player-gy-count"),
      playerGyPile: document.getElementById("player-gy-pile"),
      playerDeckStack: document.getElementById("player-deck-stack"),
      playerDeckPile: document.getElementById("player-deck-pile"),
      playerSynergy: document.getElementById("player-synergy-badge"),
      enemyZones: [...document.querySelectorAll("#enemy-zones .card-zone")],
      playerZones: [...document.querySelectorAll("#player-zones .card-zone")],
      laneVs: [...document.querySelectorAll("#lane-dividers .vs-gem")],
      clashCallout: document.getElementById("clash-callout"),
      flyingSpellCard: document.getElementById("flying-spell-card"),
      flyingSpellImg: document.getElementById("flying-spell-img"),
      spellCutin: document.getElementById("spell-cutin"),
      cutinSprite: document.getElementById("cutin-sprite"),
      cutinKind: document.getElementById("cutin-kind"),
      cutinName: document.getElementById("cutin-name"),
      cutinEffect: document.getElementById("cutin-effect"),
      matchBanner: document.getElementById("match-banner"),
      arenaLastEvent: document.getElementById("arena-last-event"),

      // Tabs
      tabBtns: [...document.querySelectorAll(".cart-tab")],
      tabPanes: [...document.querySelectorAll(".tab-pane")],
      tabDeckBadge: document.getElementById("tab-deck-badge"),
      shopAffordDot: document.getElementById("shop-afford-dot"),

      // Arena tab
      chkAutoAdvance: document.getElementById("chk-auto-advance"),
      btnPrevWave: document.getElementById("btn-prev-wave"),
      btnNextWave: document.getElementById("btn-next-wave"),
      waveDetailTitle: document.getElementById("wave-detail-title"),
      waveDetailSub: document.getElementById("wave-detail-sub"),
      btnRestartDuel: document.getElementById("btn-restart-duel"),
      deckPendingNote: document.getElementById("deck-pending-note"),
      battleLog: document.getElementById("battle-log"),
      btnClearLog: document.getElementById("btn-clear-log"),

      // Shop & Full-Screen Pack Theater
      packsGrid: document.getElementById("packs-grid"),
      packTheater: document.getElementById("pack-theater"),
      packVfxCanvas: document.getElementById("pack-vfx-canvas"),
      packGodrays: document.getElementById("pack-godrays"),
      packLiveDp: document.getElementById("pack-live-dp"),
      packRevealTitle: document.getElementById("pack-reveal-title"),
      btnClosePackTheater: document.getElementById("btn-close-pack-theater"),
      btnFlipAll: document.getElementById("btn-flip-all"),
      btnOpenAgain: document.getElementById("btn-open-again"),
      packSummaryStrip: document.getElementById("pack-summary-strip"),
      sealedPackStage: document.getElementById("sealed-pack-stage"),
      sealedPackFoil: document.getElementById("sealed-pack-foil"),
      foilTearCap: document.getElementById("foil-tear-cap"),
      sealedPackIcon: document.getElementById("sealed-pack-icon"),
      sealedPackName: document.getElementById("sealed-pack-name"),
      packRevealCards: document.getElementById("pack-reveal-cards"),

      // Deck
      deckCountText: document.getElementById("deck-count-text"),
      deckSummary: document.getElementById("deck-summary"),
      deckStatusMsg: document.getElementById("deck-status-msg"),
      deckList: document.getElementById("deck-list"),
      deckPoolGrid: document.getElementById("deck-pool-grid"),
      btnAutoDeck: document.getElementById("btn-auto-deck"),
      btnClearDeck: document.getElementById("btn-clear-deck"),
      deckSearch: document.getElementById("deck-search"),
      deckFilterCat: document.getElementById("deck-filter-cat"),
      deckFilterEl: document.getElementById("deck-filter-el"),
      deckSort: document.getElementById("deck-sort"),

      // Collection (Card Dex)
      dexProgressLabel: document.getElementById("dex-progress-label"),
      dexProgressFill: document.getElementById("dex-progress-fill"),
      dexSearch: document.getElementById("dex-search"),
      dexFilterOwned: document.getElementById("dex-filter-owned"),
      dexFilterCat: document.getElementById("dex-filter-cat"),
      dexFilterEl: document.getElementById("dex-filter-el"),
      dexPrevPage: document.getElementById("dex-prev-page"),
      dexNextPage: document.getElementById("dex-next-page"),
      dexPageInfo: document.getElementById("dex-page-info"),
      dexGrid: document.getElementById("dex-grid"),

      // Modals
      cardModal: document.getElementById("card-modal"),
      cardModalClose: document.getElementById("card-modal-close"),
      cardModalContent: document.getElementById("card-modal-content"),
      saveModal: document.getElementById("save-modal"),
      saveModalClose: document.getElementById("save-modal-close"),
      saveExportText: document.getElementById("save-export-text"),
      btnCopySave: document.getElementById("btn-copy-save"),
      saveCopyFeedback: document.getElementById("save-copy-feedback"),
      saveImportText: document.getElementById("save-import-text"),
      btnImportSave: document.getElementById("btn-import-save"),
      saveImportFeedback: document.getElementById("save-import-feedback"),
    };
  }

  bindEvents() {
    for (const btn of this.el.tabBtns) {
      btn.addEventListener("click", () => {
        sound.playUiClick();
        this.switchTab(btn.dataset.tab);
      });
    }

    for (const btn of this.el.speedBtns) {
      btn.addEventListener("click", () => {
        sound.playUiClick();
        this.app.setSpeed(Number(btn.dataset.speed));
        this.updateSpeedButtons();
      });
    }

    this.el.btnPause.addEventListener("click", () => {
      sound.playUiClick();
      const paused = this.app.engine.togglePause();
      this.el.btnPause.textContent = paused ? "▶" : "⏸";
      this.el.btnPause.classList.toggle("active", paused);
    });

    this.el.btnLcdFilter.addEventListener("click", () => {
      sound.playUiClick();
      const active = document.body.classList.toggle("lcd-filter");
      this.el.btnLcdFilter.classList.toggle("active", active);
    });

    this.el.btnMute.addEventListener("click", () => {
      const muted = sound.toggleMute();
      this.el.btnMute.textContent = muted ? "🔇" : "🔊";
      this.el.btnMute.classList.toggle("active", muted);
    });

    this.el.chkAutoAdvance.addEventListener("change", () => {
      sound.playUiClick();
      this.app.save.autoAdvance = this.el.chkAutoAdvance.checked;
      persistSave(this.app.save);
    });

    this.el.btnPrevWave.addEventListener("click", () => {
      if (this.app.save.currentWave > 1) {
        sound.playUiClick();
        this.app.changeWave(this.app.save.currentWave - 1);
      }
    });

    this.el.btnNextWave.addEventListener("click", () => {
      if (this.app.save.currentWave < this.app.save.maxUnlockedWave) {
        sound.playUiClick();
        this.app.changeWave(this.app.save.currentWave + 1);
      }
    });

    this.el.btnRestartDuel.addEventListener("click", () => {
      sound.playUiClick();
      this.el.deckPendingNote.classList.add("hidden");
      this.app.engine.startMatch(this.app.save.currentWave);
    });

    this.el.btnClearLog.addEventListener("click", () => {
      this.el.battleLog.innerHTML = "";
    });

    // Booster Pack Full-Screen Theater + 3D Mouse Tilt
    this.el.sealedPackFoil.addEventListener("click", () => this.tearOpenPendingPack());
    this.el.sealedPackFoil.addEventListener("mousemove", (e) => {
      const r = this.el.sealedPackFoil.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width - 0.5;
      const ny = (e.clientY - r.top) / r.height - 0.5;
      this.el.sealedPackFoil.style.transform = `rotateY(${nx * 24}deg) rotateX(${-ny * 20}deg) scale(1.06)`;
    });
    this.el.sealedPackFoil.addEventListener("mouseleave", () => {
      this.el.sealedPackFoil.style.transform = "";
    });

    this.el.btnFlipAll.addEventListener("click", () => this.flipAllPackCards());
    this.el.btnOpenAgain.addEventListener("click", () => {
      if (this.lastOpenedPackId) this.handleBuyPack(this.lastOpenedPackId);
    });
    this.el.btnClosePackTheater.addEventListener("click", () => {
      sound.playUiClick();
      this.el.packTheater.classList.add("hidden");
      this.el.packGodrays.classList.remove("hyper");
    });

    // Deck Builder
    this.el.btnAutoDeck.addEventListener("click", () => {
      sound.playUiClick();
      this.autoBuildBestDeck();
    });
    this.el.btnClearDeck.addEventListener("click", () => {
      sound.playUiClick();
      this.workingDeck = [];
      this.renderDeckTab();
    });

    for (const ctrl of [
      this.el.deckSearch,
      this.el.deckFilterCat,
      this.el.deckFilterEl,
      this.el.deckSort,
    ]) {
      ctrl.addEventListener("input", () => this.renderDeckPool());
      ctrl.addEventListener("change", () => this.renderDeckPool());
    }

    // Card Dex
    for (const ctrl of [
      this.el.dexSearch,
      this.el.dexFilterOwned,
      this.el.dexFilterCat,
      this.el.dexFilterEl,
    ]) {
      ctrl.addEventListener("input", () => {
        this.dexPage = 1;
        this.renderCollectionTab();
      });
      ctrl.addEventListener("change", () => {
        this.dexPage = 1;
        this.renderCollectionTab();
      });
    }

    this.el.dexPrevPage.addEventListener("click", () => {
      if (this.dexPage > 1) {
        sound.playUiClick();
        this.dexPage--;
        this.renderCollectionTab();
      }
    });

    this.el.dexNextPage.addEventListener("click", () => {
      sound.playUiClick();
      this.dexPage++;
      this.renderCollectionTab();
    });

    // Modals
    this.el.cardModalClose.addEventListener("click", () => this.closeModal(this.el.cardModal));
    this.el.cardModal.addEventListener("click", (e) => {
      if (e.target === this.el.cardModal) this.closeModal(this.el.cardModal);
    });

    this.el.btnSaveModal.addEventListener("click", () => {
      sound.playUiClick();
      this.openSaveModal();
    });
    this.el.saveModalClose.addEventListener("click", () => this.closeModal(this.el.saveModal));
    this.el.saveModal.addEventListener("click", (e) => {
      if (e.target === this.el.saveModal) this.closeModal(this.el.saveModal);
    });

    this.el.btnCopySave.addEventListener("click", async () => {
      sound.playUiClick();
      try {
        await navigator.clipboard.writeText(this.el.saveExportText.value);
        this.el.saveCopyFeedback.textContent = "Copiado!";
      } catch {
        this.el.saveExportText.select();
        document.execCommand("copy");
        this.el.saveCopyFeedback.textContent = "Selecionado!";
      }
      setTimeout(() => (this.el.saveCopyFeedback.textContent = ""), 2500);
    });

    this.el.btnImportSave.addEventListener("click", () => {
      try {
        const validIds = new Set(this.app.cardDb.byId.keys());
        const imported = importSaveFromBase64(
          this.el.saveImportText.value,
          validIds,
          this.app.starterDeckIds
        );
        sound.playWin();
        this.app.applyLoadedSave(imported);
        this.workingDeck = [...this.app.save.deck];
        this.el.saveImportFeedback.style.color = "#7ef797";
        this.el.saveImportFeedback.textContent = "Save importado com sucesso!";
        this.el.saveExportText.value = exportSaveToBase64(this.app.save);
        this.refreshAllStaticViews();
        this.app.engine.startMatch(this.app.save.currentWave);
      } catch (err) {
        this.el.saveImportFeedback.style.color = "#ff857d";
        this.el.saveImportFeedback.textContent = `Erro: ${err.message}`;
      }
    });

    this.el.btnResetSave.addEventListener("click", () => {
      if (!window.confirm("Tem certeza que deseja resetar TODO o seu progresso?")) return;
      const fresh = resetStoredSave(this.app.starterDeckIds);
      this.winStreak = 0;
      this.app.applyLoadedSave(fresh);
      this.workingDeck = [...this.app.save.deck];
      this.el.battleLog.innerHTML = "";
      this.el.packTheater.classList.add("hidden");
      this.refreshAllStaticViews();
      this.app.engine.startMatch(this.app.save.currentWave);
    });

    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        this.closeModal(this.el.cardModal);
        this.closeModal(this.el.saveModal);
        this.el.packTheater.classList.add("hidden");
      }
    });
  }

  /**
   * Calcula múltiplos inteiros exatos em pixels físicos do monitor (considerando
   * window.devicePixelRatio / escala 125%-150% do Windows) para eliminar mixels e blur.
   */
  syncPerfectPixelScale() {
    const dpr = window.devicePixelRatio || 1;
    const root = document.documentElement.style;
    const setTier = (tier, desiredCssScale) => {
      const physPerTexel = Math.max(1, Math.round(desiredCssScale * dpr));
      const cssScale = physPerTexel / dpr;
      root.setProperty(`--pp-w${tier}`, `${(28 * cssScale).toFixed(4)}px`);
      root.setProperty(`--pp-h${tier}`, `${(32 * cssScale).toFixed(4)}px`);
      if (tier === 3) {
        root.setProperty("--pp-cell", `${cssScale.toFixed(4)}px`);
      }
    };
    setTier(1, 1);
    setTier(2, 2);
    setTier(3, 3);
    setTier(4, 4);
  }

  hideLoading() {
    if (window.gsap) {
      window.gsap.to(this.el.loadingOverlay, {
        opacity: 0,
        duration: 0.35,
        onComplete: () => this.el.loadingOverlay.classList.add("hidden"),
      });
    } else {
      this.el.loadingOverlay.classList.add("hidden");
    }
  }

  switchTab(tabName) {
    this.activeTab = tabName;
    for (const btn of this.el.tabBtns) {
      btn.classList.toggle("active", btn.dataset.tab === tabName);
    }
    for (const pane of this.el.tabPanes) {
      pane.classList.toggle("active", pane.id === `tab-${tabName}`);
    }
    if (tabName === "shop") this.updateShopButtons();
    if (tabName === "deck") this.renderDeckTab();
    if (tabName === "collection") this.renderCollectionTab();
  }

  updateSpeedButtons() {
    for (const btn of this.el.speedBtns) {
      btn.classList.toggle("active", Number(btn.dataset.speed) === this.app.save.speed);
    }
  }

  refreshHud() {
    const ownedUnique = Object.keys(this.app.save.collection).length;
    const formattedDp = this.app.save.dp.toLocaleString("pt-BR");
    this.el.hudDp.textContent = formattedDp;
    if (this.el.packLiveDp) this.el.packLiveDp.textContent = formattedDp;
    this.el.hudDex.textContent = `${ownedUnique}/900`;
    this.el.hudStage.textContent = String(this.app.save.currentWave);
    this.el.chkAutoAdvance.checked = this.app.save.autoAdvance;

    const cheapest = Math.min(...BOOSTER_PACKS.map((p) => p.cost));
    this.el.shopAffordDot.classList.toggle("hidden", this.app.save.dp < cheapest);

    this.updateSpeedButtons();
    this.updateShopButtons();
    this.refreshWaveControls();
  }

  refreshWaveControls() {
    const wave = this.app.save.currentWave;
    const cfg = getWaveConfig(wave, this.app.cardDb.list);
    this.el.waveDetailTitle.textContent = `Fase ${wave} — ${cfg.name} (+${cfg.reward} DP)`;
    this.el.waveDetailSub.textContent = `Vitórias: ${this.app.save.totalWins} • Derrotas: ${this.app.save.totalLosses} • Maior Fase: ${this.app.save.maxUnlockedWave}`;
    this.el.btnPrevWave.disabled = wave <= 1;
    this.el.btnNextWave.disabled = wave >= this.app.save.maxUnlockedWave;
  }

  refreshAllStaticViews() {
    this.refreshHud();
    this.renderDeckTab();
    this.renderCollectionTab();
  }

  // ==================== JUICINESS HELPERS ====================

  shakeEl(el, intensity = 6) {
    if (!el || !window.gsap) return;
    window.gsap.killTweensOf(el, "x,y");
    window.gsap.fromTo(
      el,
      { x: -intensity, y: intensity * 0.45 },
      { x: 0, y: 0, duration: 0.3, ease: "elastic.out(1.7, 0.25)" }
    );
  }

  shakeBoard(intensity = 6) {
    this.shakeEl(this.el.battlefield, intensity);
  }

  animateLunge(slotEl, isPlayer) {
    if (!slotEl || !window.gsap) return;
    const dir = isPlayer ? -24 : 24;
    const cardEl = slotEl.querySelector(".battle-card") || slotEl;
    window.gsap.fromTo(
      cardEl,
      { y: 0, scale: 1 },
      { y: dir, scale: 1.09, duration: 0.12, ease: "power2.out", yoyo: true, repeat: 1 }
    );
  }

  animateHit(slotEl) {
    if (!slotEl || !window.gsap) return;
    const cardEl = slotEl.querySelector(".battle-card") || slotEl;
    window.gsap.fromTo(
      cardEl,
      { x: -8, filter: "brightness(2.5) saturate(2)" },
      { x: 0, filter: "brightness(1) saturate(1)", duration: 0.3, ease: "elastic.out(1.6, 0.28)" }
    );
  }

  animateSummon(slotEl, side, element) {
    if (!slotEl) return;
    this.vfx.spawnSummonBurst(slotEl, element);
    const cardEl = slotEl.querySelector(".battle-card");
    if (cardEl && window.gsap) {
      window.gsap.fromTo(
        cardEl,
        { scale: 0.3, x: 46, y: side === "player" ? 28 : -28, rotation: side === "player" ? 12 : -12, opacity: 0.15 },
        { scale: 1, x: 0, y: 0, rotation: 0, opacity: 1, duration: Math.max(0.18, 0.34 / this.app.save.speed), ease: "back.out(1.7)" }
      );
    }
  }

  animateFlyingSpell(card, isTrap, fromEl, toEl) {
    if (!card || !window.gsap) return;
    const matRect = this.el.battlefield.getBoundingClientRect();
    const fromPt = fromEl
      ? {
          x: fromEl.getBoundingClientRect().left - matRect.left + fromEl.offsetWidth / 2,
          y: fromEl.getBoundingClientRect().top - matRect.top + fromEl.offsetHeight / 2,
        }
      : { x: matRect.width / 2, y: matRect.height / 2 };

    const centerX = matRect.width / 2;
    const centerY = matRect.height / 2;
    const toPt = toEl
      ? {
          x: toEl.getBoundingClientRect().left - matRect.left + toEl.offsetWidth / 2,
          y: toEl.getBoundingClientRect().top - matRect.top + toEl.offsetHeight / 2,
        }
      : { x: centerX, y: centerY };

    const el = this.el.flyingSpellCard;
    this.el.flyingSpellImg.src = card.image;
    el.classList.remove("hidden");
    el.classList.toggle("is-trap", isTrap);

    const spd = Math.max(0.45, 1 / this.app.save.speed);
    window.gsap.killTweensOf(el);
    const tl = window.gsap.timeline({
      onComplete: () => el.classList.add("hidden"),
    });

    tl.set(el, { left: fromPt.x, top: fromPt.y, scale: 0.35, opacity: 0, rotation: -16 })
      .to(el, { left: centerX, top: centerY, scale: 1.15, opacity: 1, rotation: 0, duration: 0.22 * spd, ease: "back.out(1.6)" })
      .to(el, { scale: 1.24, duration: 0.18 * spd, ease: "power1.inOut" })
      .to(el, {
        left: toPt.x,
        top: toPt.y,
        scale: toEl ? 0.3 : 1.5,
        opacity: 0,
        rotation: toEl ? 14 : 0,
        duration: 0.28 * spd,
        ease: "power2.in",
      });
  }

  showSpellCutin(card, isTrap, badgeText, effectText) {
    if (!card) return;
    clearTimeout(this.cutinTimer);
    this.el.spellCutin.classList.remove("hidden");
    this.el.spellCutin.classList.toggle("is-trap", isTrap);
    this.el.cutinSprite.src = card.image;
    this.el.cutinKind.textContent = badgeText || (isTrap ? "🪤 ARMADILHA ATIVADA!" : "🪄 MAGIA ATIVADA!");
    this.el.cutinName.textContent = card.name;
    this.el.cutinEffect.textContent = effectText;

    if (window.gsap) {
      window.gsap.killTweensOf(this.el.spellCutin);
      window.gsap.fromTo(
        this.el.spellCutin,
        { xPercent: -35, opacity: 0, scaleY: 0.45 },
        { xPercent: 0, opacity: 1, scaleY: 1, duration: 0.17, ease: "power3.out" }
      );
    }

    const dur = Math.max(420, Math.round(880 / this.app.save.speed));
    this.cutinTimer = setTimeout(() => {
      if (window.gsap) {
        window.gsap.to(this.el.spellCutin, {
          xPercent: 35,
          opacity: 0,
          duration: 0.18,
          onComplete: () => this.el.spellCutin.classList.add("hidden"),
        });
      } else {
        this.el.spellCutin.classList.add("hidden");
      }
    }, dur);
  }

  showClashCallout(event) {
    const pEl = event.pCard.elementInfo;
    const eEl = event.eCard.elementInfo;
    const adv = event.advantageSide;

    this.el.clashCallout.className = `clash-callout ${adv ? `adv-${adv}` : ""}`;
    if (adv === "player") {
      this.el.clashCallout.innerHTML = `
        <div class="clash-formula">
          <span class="el-tag ${pEl.css}">${pEl.icon} ${pEl.label}</span>
          <strong>▶ VENCE ▶</strong>
          <span class="el-tag ${eEl.css}">${eEl.icon} ${eEl.label}</span>
        </div>
        <div class="clash-verdict">⚡ SUA INICIATIVA! ATACA PRIMEIRO!</div>
      `;
    } else if (adv === "enemy") {
      this.el.clashCallout.innerHTML = `
        <div class="clash-formula">
          <span class="el-tag ${eEl.css}">${eEl.icon} ${eEl.label}</span>
          <strong>▶ VENCE ▶</strong>
          <span class="el-tag ${pEl.css}">${pEl.icon} ${pEl.label}</span>
        </div>
        <div class="clash-verdict">⚠ INICIATIVA INIMIGA! ATACA PRIMEIRO!</div>
      `;
    } else {
      this.el.clashCallout.innerHTML = `
        <div class="clash-formula">
          <span class="el-tag ${pEl.css}">${pEl.icon} ${pEl.label}</span>
          <strong>VS</strong>
          <span class="el-tag ${eEl.css}">${eEl.icon} ${eEl.label}</span>
        </div>
        <div class="clash-verdict">⚔️ NEUTRO • COMBATE SIMULTÂNEO</div>
      `;
    }

    if (window.gsap) {
      window.gsap.killTweensOf(this.el.clashCallout);
      window.gsap.fromTo(
        this.el.clashCallout,
        { scale: 0.55, opacity: 0 },
        { scale: 1, opacity: 1, duration: 0.16, ease: "back.out(2)" }
      );
    }
  }

  hideClashCallout() {
    this.el.clashCallout.classList.add("hidden");
  }

  spawnFlyingCoins(count = 8) {
    if (!window.gsap) return;
    const fromRect = this.el.battlefield.getBoundingClientRect();
    const toRect = this.el.hudDpPill.getBoundingClientRect();
    const startX = fromRect.left + fromRect.width / 2;
    const startY = fromRect.top + fromRect.height * 0.42;
    const endX = toRect.left + toRect.width / 2;
    const endY = toRect.top + toRect.height / 2;

    for (let i = 0; i < count; i++) {
      const coin = document.createElement("div");
      coin.className = "flying-coin";
      coin.textContent = "🪙";
      coin.style.left = `${startX}px`;
      coin.style.top = `${startY}px`;
      this.el.globalFxLayer.appendChild(coin);

      const spreadX = (Math.random() - 0.5) * 130;
      const spreadY = (Math.random() - 0.5) * 85;

      window.gsap
        .timeline({
          delay: i * 0.05,
          onComplete: () => {
            coin.remove();
            window.gsap.fromTo(this.el.hudDpPill, { scale: 1.2 }, { scale: 1, duration: 0.18 });
          },
        })
        .to(coin, { x: spreadX, y: spreadY - 30, scale: 1.3, duration: 0.22, ease: "power2.out" })
        .to(coin, { x: endX - startX, y: endY - startY, scale: 0.65, duration: 0.46, ease: "power2.in" });
    }
  }

  spawnFloatPop(slotEl, text, cls) {
    if (!slotEl) return;
    const node = document.createElement("div");
    node.className = `float-pop ${cls}`;
    node.textContent = text;
    slotEl.appendChild(node);

    if (window.gsap) {
      window.gsap.fromTo(
        node,
        { y: 6, scale: 0.45, opacity: 0 },
        {
          y: -50,
          scale: 1.18,
          opacity: 1,
          duration: 0.28,
          ease: "back.out(2.2)",
          onComplete: () => {
            window.gsap.to(node, {
              y: -78,
              opacity: 0,
              duration: 0.45,
              ease: "power1.in",
              onComplete: () => node.remove(),
            });
          },
        }
      );
    } else {
      setTimeout(() => node.remove(), 800);
    }
  }

  pulseDeckPile(side) {
    const pile = side === "player" ? this.el.playerDeckPile : this.el.enemyDeckPile;
    if (!pile || !window.gsap) return;
    window.gsap.fromTo(pile, { scale: 1.15, borderColor: "#ffae42" }, { scale: 1, borderColor: "rgba(230, 184, 76, 0.35)", duration: 0.3 });
  }

  // ==================== COREOGRAFIA DE MAGIAS & ARMADILHAS ====================

  playSpellChoreography(event) {
    const { card, profile, side, targets, isTrap, effectBanner, equipTarget, rebornCard, stolenFrom } = event;
    const deckPile = side === "player" ? this.el.playerDeckPile : this.el.enemyDeckPile;
    const gyPile = side === "player" ? this.el.playerGyPile : this.el.enemyGyPile;

    this.showSpellCutin(card, isTrap, profile?.badge, effectBanner);

    const targetEls = (targets || []).map((t) => this.getZoneEl(t.side, t.lane)).filter(Boolean);
    const primaryTargetEl = equipTarget
      ? this.getZoneEl(equipTarget.side, equipTarget.lane)
      : targetEls[0] || null;

    // A carta fisicamente voa do deck ao centro e ao alvo!
    this.animateFlyingSpell(card, isTrap, deckPile, profile?.vfx === "equip" ? primaryTargetEl : null);

    // VFX + SFX assinatura de acordo com o efeito real da carta
    const vfxKind = profile?.vfx || "equip";
    if (vfxKind === "raigeki") {
      sound.playRaigeki();
      this.vfx.spawnRaigekiStorm(targetEls);
      this.shakeBoard(11);
    } else if (vfxKind === "dark_hole" || vfxKind === "tsunami") {
      sound.playRaigeki();
      this.vfx.spawnDarkHole(vfxKind === "tsunami");
      this.shakeBoard(10);
    } else if (vfxKind === "reborn") {
      sound.playReborn();
      if (primaryTargetEl) {
        this.vfx.spawnRebornPillar(gyPile, primaryTargetEl);
        if (rebornCard) this.animateSummon(primaryTargetEl, side, rebornCard.element);
      }
    } else if (vfxKind === "equip") {
      sound.playEquip();
      if (primaryTargetEl) {
        setTimeout(() => this.vfx.spawnEquipForge(primaryTargetEl), Math.max(90, Math.round(240 / this.app.save.speed)));
      }
    } else if (vfxKind === "fireball") {
      sound.playFireball();
      if (primaryTargetEl) this.vfx.spawnFireball(primaryTargetEl);
      this.shakeBoard(7);
    } else if (vfxKind === "heal") {
      sound.playHeal();
      this.vfx.spawnHealBeams(targetEls);
    } else if (vfxKind === "light_swords") {
      sound.playSpell();
      this.vfx.spawnLightSwords(targetEls);
    } else if (vfxKind === "mind_control") {
      sound.playTrap();
      if (stolenFrom && primaryTargetEl) {
        const fromSlot = this.getZoneEl(stolenFrom.side, stolenFrom.lane);
        this.vfx.spawnAttack(fromSlot, primaryTargetEl, "Neutral", true);
        this.animateSummon(primaryTargetEl, side, "Neutral");
      }
    } else {
      isTrap ? sound.playTrap() : sound.playSpell();
      for (const el of targetEls) this.vfx.spawnMagicCircle(el, isTrap);
      if (isTrap) this.shakeBoard(6);
    }

    // Floating texts + Shatter nos monstros abatidos pela magia/armadilha
    for (const t of targets || []) {
      const slot = this.getZoneEl(t.side, t.lane);
      if (!slot) continue;
      this.spawnFloatPop(slot, t.text, t.cls);
      if (t.cls === "float-dmg") this.animateHit(slot);
      if (t.killed) {
        sound.playDestroy();
        this.vfx.spawnCardShatter(slot, t.element || "Neutral");
      }
    }
  }

  // ==================== ARENA DE COMBATE ====================

  handleBattleEvent(event, state) {
    if (event.type === "request_next_match") {
      this.el.deckPendingNote.classList.add("hidden");
      this.app.engine.startMatch(this.app.save.currentWave);
      return;
    }

    if (event.type === "combat_calc") {
      this.clashCalcState = { lane: event.lane, advantageSide: event.advantageSide };
    } else if (event.type === "combat" || event.type === "turn_start" || event.type === "match_start") {
      this.clashCalcState = null;
      this.hideClashCallout();
    }

    this.renderArena(state);

    if (event.text) {
      this.el.arenaLastEvent.textContent = event.text;
      this.appendLog(event.text, event.type);
    }

    if (event.type === "match_start") {
      this.prevHpPct.clear();
      this.el.matchBanner.classList.add("hidden");
      this.el.spellCutin.classList.add("hidden");
      this.hideClashCallout();
    } else if (event.type === "summon") {
      event.isRecruit ? sound.playReborn() : sound.playSummon();
      const slot = this.getZoneEl(event.side, event.lane);
      this.animateSummon(slot, event.side, event.card?.element || "Neutral");
      if (event.isRecruit) {
        this.spawnFloatPop(slot, "📣 RECRUTADO!", "float-buff");
      }
      this.pulseDeckPile(event.side);
    } else if (event.type === "keyword_proc") {
      const slot = this.getZoneEl(event.side, event.lane);
      if (event.keyword === "negate_traps") {
        sound.playEquip();
        if (slot) this.vfx.spawnEquipForge(slot);
      } else if (event.keyword === "recruit") {
        sound.playReborn();
        if (slot) this.vfx.spawnMagicCircle(slot, false);
      } else if (event.keyword === "fury") {
        sound.playSynergy();
      }
      if (slot && event.popText) {
        this.spawnFloatPop(slot, event.popText, event.popClass || "float-buff");
      }
    } else if (event.type === "synergy") {
      sound.playSynergy();
    } else if (event.type === "spell_cast") {
      this.playSpellChoreography(event);
    } else if (event.type === "combat_calc") {
      sound.playElementalLock(Boolean(event.advantageSide));
      this.showClashCallout(event);
      if (event.advantageSide) {
        const pSlot = this.getZoneEl("player", event.lane);
        const eSlot = this.getZoneEl("enemy", event.lane);
        const winEl = event.advantageSide === "player" ? event.pCard.element : event.eCard.element;
        this.vfx.spawnElementalLink(pSlot, eSlot, event.advantageSide, winEl);
      }
    } else if (event.type === "direct_attack") {
      sound.playDirectAttack();
      const attackerSlot = this.getZoneEl(event.attackerSide, event.lane);
      const targetSide = event.attackerSide === "player" ? "enemy" : "player";
      const targetDeckPile = targetSide === "player" ? this.el.playerDeckPile : this.el.enemyDeckPile;
      this.animateLunge(attackerSlot, event.attackerSide === "player");
      this.vfx.spawnAttack(attackerSlot, targetDeckPile, event.attackerElement || "Neutral", false);
      this.pulseDeckPile(targetSide);
      this.spawnFloatPop(this.getZoneEl(targetSide, event.lane), "-1 CARTA!", "float-direct");
      this.shakeBoard(4);
    } else if (event.type === "flank_attack") {
      const attackerSlot = this.getZoneEl(event.attackerSide, event.lane);
      const targetSlot = this.getZoneEl(event.targetSide, event.targetLane);
      this.animateLunge(attackerSlot, event.attackerSide === "player");
      this.vfx.spawnAttack(attackerSlot, targetSlot, event.attackerElement || "Neutral", false);
      this.animateHit(targetSlot);
      this.spawnFloatPop(targetSlot, `-${event.dmg}`, "float-dmg");
      sound.playHit(event.dmg >= 1400);
      if (event.died) {
        sound.playDestroy();
        this.vfx.spawnCardShatter(targetSlot, event.targetElement || "Neutral");
        this.shakeBoard(8);
      }
    } else if (event.type === "combat") {
      const pSlot = this.getZoneEl("player", event.lane);
      const eSlot = this.getZoneEl("enemy", event.lane);

      if (event.firstStrikeSide) {
        sound.playFirstStrike();
        const advSlot = event.firstStrikeSide === "player" ? pSlot : eSlot;
        const cleanKill = (event.firstStrikeSide === "player" && event.eDied) || (event.firstStrikeSide === "enemy" && event.pDied);
        this.spawnFloatPop(advSlot, cleanKill ? "⚡ ABATE 1º GOLPE!" : "⚡ INICIATIVA!", "float-crit");
      }

      if (event.eDmgTaken > 0) {
        this.animateLunge(pSlot, true);
        this.vfx.spawnAttack(pSlot, eSlot, event.pElement || "Neutral", event.firstStrikeSide === "player");
        this.animateHit(eSlot);
        this.spawnFloatPop(eSlot, `-${event.eDmgTaken}`, "float-dmg");
      }

      if (event.pDmgTaken > 0) {
        const delayMs = event.firstStrikeSide === "player" && event.counterAttacked ? 170 : 0;
        const runCounter = () => {
          this.animateLunge(eSlot, false);
          this.vfx.spawnAttack(eSlot, pSlot, event.eElement || "Neutral", event.firstStrikeSide === "enemy");
          this.animateHit(pSlot);
          this.spawnFloatPop(pSlot, `-${event.pDmgTaken}`, "float-dmg");
          if (event.counterAttacked) {
            this.spawnFloatPop(eSlot, "↩ CONTRA-ATAQUE!", "float-direct");
          }
        };
        if (delayMs) setTimeout(runCounter, delayMs);
        else runCounter();
      }

      const maxDmg = Math.max(event.pDmgTaken, event.eDmgTaken);
      sound.playHit(maxDmg >= 1400);

      if (event.eDied) {
        sound.playDestroy();
        this.vfx.spawnCardShatter(eSlot, event.eElement || "Neutral");
      }
      if (event.pDied) {
        sound.playDestroy();
        this.vfx.spawnCardShatter(pSlot, event.pElement || "Neutral");
      }
      if (event.eDied || event.pDied || maxDmg >= 1400) {
        this.shakeBoard(event.eDied || event.pDied ? 9 : 5);
      }

      // Feedback visual & sonoro das Keywords disparadas no combate
      if (Array.isArray(event.kwPops)) {
        event.kwPops.forEach((kp, idx) => {
          setTimeout(() => {
            const tSlot = this.getZoneEl(kp.targetSide, kp.lane);
            if (kp.keyword === "sturdy") {
              sound.playEquip();
              if (tSlot) this.vfx.spawnEquipForge(tSlot);
            } else if (kp.keyword === "piercing" || kp.keyword === "direct_strike") {
              sound.playDirectAttack();
              const aSlot = this.getZoneEl(kp.attackerSide, kp.lane);
              const deckPile = kp.targetSide === "player" ? this.el.playerDeckPile : this.el.enemyDeckPile;
              this.vfx.spawnAttack(aSlot, deckPile, kp.keyword === "piercing" ? "Fire" : "Wind", true);
              this.pulseDeckPile(kp.targetSide);
            } else if (kp.keyword === "deathtouch") {
              sound.playTrap();
              if (tSlot) this.vfx.spawnMagicCircle(tSlot, true);
            } else if (kp.keyword === "lifesteal") {
              sound.playHeal();
            } else if (kp.keyword === "reflect") {
              sound.playEquip();
              if (tSlot) this.animateHit(tSlot);
            }
            if (tSlot) this.spawnFloatPop(tSlot, kp.popText, kp.popClass || "float-crit");
          }, 90 + idx * 120);
        });
      }
    } else if (event.type === "match_win" || event.type === "match_lose") {
      this.hideClashCallout();
      if (event.won) {
        this.winStreak++;
        sound.playWin();
        this.vfx.spawnVictoryBurst();
        this.spawnFlyingCoins(9);
      } else {
        this.winStreak = 0;
        sound.playLose();
      }
      this.showMatchBanner(event.won, event.earnedDp, state.opponentName);
    }
  }

  getZoneEl(side, lane) {
    return side === "player" ? this.el.playerZones[lane] : this.el.enemyZones[lane];
  }

  showMatchBanner(won, earnedDp, opponentName) {
    this.el.matchBanner.className = `match-banner ${won ? "win" : "lose"}`;
    this.el.matchBanner.innerHTML = `
      <div class="banner-title">${won ? "🏆 VITÓRIA!" : "💀 DERROTA"}</div>
      <div class="banner-sub">${escapeHtml(opponentName)}</div>
      <div class="banner-dp">🪙 +${earnedDp} DP</div>
    `;
    if (window.gsap) {
      window.gsap.fromTo(this.el.matchBanner, { opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1, duration: 0.28, ease: "back.out(1.7)" });
    }
  }

  renderArena(state) {
    const avatar = DUELIST_AVATARS[(state.wave - 1) % DUELIST_AVATARS.length];
    this.el.arenaOpponentAvatar.textContent = avatar;
    this.el.arenaWaveBadge.textContent = `FASE ${state.wave}`;
    this.el.arenaOpponentName.textContent = state.opponentName;
    this.el.arenaRewardTag.textContent = `🪙 +${state.rewardDp} DP`;

    if (this.winStreak >= 2) {
      this.el.arenaStreakPill.classList.remove("hidden");
      this.el.arenaStreakPill.textContent = `🔥 ${this.winStreak} Vitórias`;
    } else {
      this.el.arenaStreakPill.classList.add("hidden");
    }

    this.el.arenaTurnLabel.textContent = `T${state.turn}`;
    this.el.arenaPhaseBadge.textContent = state.phaseLabel;

    this.el.enemyDeckCount.textContent = String(state.enemy.deck.length);
    this.el.enemyGyCount.textContent = String(state.enemy.graveyard);
    this.el.playerDeckCount.textContent = String(state.player.deck.length);
    this.el.playerGyCount.textContent = String(state.player.graveyard);

    this.updateDeckStackVisual(this.el.enemyDeckStack, state.enemy.deck.length);
    this.updateDeckStackVisual(this.el.playerDeckStack, state.player.deck.length);

    const pAlive = state.player.zones.filter(Boolean).length;
    const eAlive = state.enemy.zones.filter(Boolean).length;
    const pScore = state.player.deck.length + pAlive * 2.5;
    const eScore = state.enemy.deck.length + eAlive * 2.5;
    const total = Math.max(1, pScore + eScore);
    const pct = Math.max(5, Math.min(95, Math.round((pScore / total) * 100)));
    this.el.momentumFill.style.width = `${pct}%`;

    this.renderSynergyBadge(this.el.enemySynergy, state.enemy.synergyTypePt);
    this.renderSynergyBadge(this.el.playerSynergy, state.player.synergyTypePt);

    for (let lane = 0; lane < 3; lane++) {
      const pMon = state.player.zones[lane];
      const eMon = state.enemy.zones[lane];
      const pAdv = Boolean(pMon && eMon && hasElementalAdvantage(pMon.card.element, eMon.card.element));
      const eAdv = Boolean(pMon && eMon && hasElementalAdvantage(eMon.card.element, pMon.card.element));
      const isCalcLane = this.clashCalcState && this.clashCalcState.lane === lane;

      this.renderZoneSlot(
        this.el.enemyZones[lane],
        "enemy",
        lane,
        eMon,
        state.enemy.laneBuffs[lane],
        state.enemy.pendingRecruit?.[lane] || null,
        eAdv,
        isCalcLane,
        isCalcLane ? (eAdv ? "winner" : pAdv ? "loser" : null) : null
      );
      this.renderZoneSlot(
        this.el.playerZones[lane],
        "player",
        lane,
        pMon,
        state.player.laneBuffs[lane],
        state.player.pendingRecruit?.[lane] || null,
        pAdv,
        isCalcLane,
        isCalcLane ? (pAdv ? "winner" : eAdv ? "loser" : null) : null
      );

      const vsGem = this.el.laneVs[lane];
      vsGem.className = "vs-gem";
      if (pAdv) {
        vsGem.classList.add("adv-player");
        vsGem.textContent = "▲ 1º";
      } else if (eAdv) {
        vsGem.classList.add("adv-enemy");
        vsGem.textContent = "▼ 1º";
      } else {
        vsGem.textContent = "VS";
      }
    }
  }

  updateDeckStackVisual(stackEl, count) {
    stackEl.classList.toggle("empty", count === 0);
    stackEl.classList.toggle("low", count > 0 && count <= 10);
  }

  renderSynergyBadge(el, typePt) {
    if (typePt) {
      el.classList.remove("hidden");
      el.textContent = `✨ SINERGIA ${typePt.toUpperCase()} (+200 ATK / +200 HP) ✨`;
    } else {
      el.classList.add("hidden");
    }
  }

  renderZoneSlot(slotEl, side, lane, mon, queuedBuff, pendingRecruit, hasAdv, isActiveLane, elHighlight) {
    const floats = [...slotEl.querySelectorAll(".float-pop")];
    const key = `${side}-${lane}`;

    slotEl.classList.toggle("is-active-lane", Boolean(isActiveLane));

    if (!mon) {
      this.prevHpPct.delete(key);
      slotEl.classList.remove("has-monster");
      let chip = "";
      if (pendingRecruit) {
        chip = `<div class="zone-recruit-chip" title="Entra no próximo turno!">📣 ${escapeHtml(pendingRecruit.name)}</div>`;
      } else if (queuedBuff > 0) {
        chip = `<div class="zone-pending-chip">+${queuedBuff} ATK</div>`;
      } else if (queuedBuff < 0) {
        chip = `<div class="zone-pending-chip debuff">${queuedBuff} ATK</div>`;
      }
      slotEl.innerHTML = `<div class="zone-empty-label">ZONA<br/>VAZIA${chip}</div>`;
      for (const f of floats) slotEl.appendChild(f);
      return;
    }

    const stats = this.app.engine.getStats(mon);
    const hpPct = Math.max(0, Math.min(100, Math.round((stats.hp / stats.maxHp) * 100)));
    const prevPct = this.prevHpPct.has(key) ? this.prevHpPct.get(key) : hpPct;
    const trailStart = Math.max(hpPct, prevPct);
    this.prevHpPct.set(key, hpPct);

    const hpCls = hpPct <= 35 ? "hp-low" : hpPct <= 65 ? "hp-mid" : "";
    const isWounded = hpPct <= 45;
    const elInfo = mon.card.elementInfo;
    const atkCls = stats.atk > mon.card.atk ? "buffed" : stats.atk < mon.card.atk ? "debuffed" : "";
    const elCls = elHighlight === "winner" ? "el-winner" : elHighlight === "loser" ? "el-loser" : "";

    const equipsHtml =
      mon.equips && mon.equips.length > 0
        ? `<div class="bc-equips-strip">${mon.equips
            .slice(-3)
            .map(
              (eq) =>
                `<div class="equip-mini-badge" title="Equipado: ${escapeHtml(eq.name)}"><img src="${eq.image}" alt="${escapeHtml(eq.name)}" /></div>`
            )
            .join("")}</div>`
        : "";

    const kwHtml =
      mon.card.effects && mon.card.effects.length > 0
        ? `<div class="bc-kw-strip">${mon.card.effects
            .map((eff) => {
              const meta = KEYWORD_META[eff.type];
              const brokenCls = eff.type === "sturdy" && stats.hp <= 1 ? "broken" : "";
              return `<span class="kw-badge ${meta?.css || ""} ${brokenCls}" title="${escapeHtml(formatEffectTitle(eff))}: ${escapeHtml(formatEffectDesc(eff))}">${escapeHtml(formatEffectBadge(eff))}</span>`;
            })
            .join("")}</div>`
        : "";

    slotEl.classList.add("has-monster");
    slotEl.innerHTML = `
      <div class="battle-card side-${side} ${hasAdv ? "has-advantage" : ""} ${isWounded ? "is-wounded" : ""} ${mon.hasSynergy ? "has-synergy" : ""}" data-inspect-id="${mon.card.id}">
        <div class="bc-head">
          <span class="el-tag ${elInfo.css} ${elCls}">${elInfo.icon} ${elInfo.label}</span>
          ${hasAdv ? `<span class="first-strike-badge">⚡1º</span>` : ""}
        </div>
        ${kwHtml}
        ${equipsHtml}
        <div class="bc-art-frame">
          <img class="card-sprite" src="${mon.card.image}" alt="${escapeHtml(mon.card.name)}" />
          ${isWounded ? `<div class="bc-wounded-overlay"></div>` : ""}
        </div>
        <div class="bc-name" title="${escapeHtml(mon.card.name)}">${escapeHtml(mon.card.name)}</div>
        <div class="bc-type">${escapeHtml(mon.card.monsterTypePt || "")}</div>
        <div class="bc-stats">
          <span class="bc-atk ${atkCls}">⚔${stats.atk}</span>
          <span class="bc-hp">♥${stats.hp}</span>
        </div>
        <div class="hp-meter" title="HP ${stats.hp} / ${stats.maxHp}">
          <div class="hp-meter-trail" style="width: ${trailStart}%"></div>
          <div class="hp-meter-fill ${hpCls}" style="width: ${hpPct}%"></div>
        </div>
      </div>
    `;

    // Anima a trilha branca de dano retraindo suavemente até o HP atual
    if (trailStart > hpPct) {
      const trailEl = slotEl.querySelector(".hp-meter-trail");
      if (trailEl) {
        requestAnimationFrame(() => {
          trailEl.style.width = `${hpPct}%`;
        });
      }
    }

    const cardNode = slotEl.querySelector("[data-inspect-id]");
    if (cardNode) {
      cardNode.addEventListener("click", () => {
        sound.playUiClick();
        this.openCardModal(mon.card.id);
      });
    }

    for (const f of floats) slotEl.appendChild(f);
  }

  appendLog(text, type) {
    const div = document.createElement("div");
    let cls = "log-entry";
    if (type === "turn_start" || type === "match_start") cls += " log-turn";
    else if (type === "combat" || type === "direct_attack" || type === "flank_attack") cls += " log-combat";
    else if (type === "spell_cast") cls += text.includes("🪤") ? " log-trap" : " log-spell";
    else if (type === "keyword_proc") cls += " log-synergy";
    else if (type === "synergy") cls += " log-synergy";
    else if (type === "match_win") cls += " log-win";
    else if (type === "match_lose") cls += " log-lose";

    div.className = cls;
    div.textContent = text;
    this.el.battleLog.prepend(div);

    while (this.el.battleLog.children.length > 75) {
      this.el.battleLog.lastElementChild.remove();
    }
  }

  // ==================== LOJA DE BOOSTERS + TEATRO FULL-SCREEN DE DOPAMINA ====================

  renderPacksShop() {
    this.el.packsGrid.innerHTML = BOOSTER_PACKS.map(
      (pack) => `
      <div class="pack-box">
        <div class="pack-foil-preview ${pack.tierClass}">
          <div class="pack-icon">${pack.icon}</div>
          <div class="pack-title">${escapeHtml(pack.name)}</div>
        </div>
        <div class="pack-desc">${escapeHtml(pack.desc)}</div>
        <div class="pack-bottom">
          <span class="pack-cost">🪙 ${pack.cost} DP</span>
          <button class="gba-btn btn-gold btn-xs btn-buy-pack" data-pack-id="${pack.id}">Comprar</button>
        </div>
      </div>
    `
    ).join("");

    for (const btn of this.el.packsGrid.querySelectorAll(".btn-buy-pack")) {
      btn.addEventListener("click", () => this.handleBuyPack(btn.dataset.packId));
    }
    this.updateShopButtons();
  }

  updateShopButtons() {
    const dp = this.app.save.dp;
    for (const btn of this.el.packsGrid.querySelectorAll(".btn-buy-pack")) {
      const pack = BOOSTER_PACKS.find((p) => p.id === btn.dataset.packId);
      btn.disabled = !pack || dp < pack.cost;
    }
    if (this.lastOpenedPackId) {
      const lastPack = BOOSTER_PACKS.find((p) => p.id === this.lastOpenedPackId);
      this.el.btnOpenAgain.disabled = !lastPack || dp < lastPack.cost;
      if (lastPack) {
        this.el.btnOpenAgain.textContent = `🎁 Abrir Outro (${lastPack.cost} DP)`;
      }
    }
  }

  handleBuyPack(packId) {
    const pack = BOOSTER_PACKS.find((p) => p.id === packId);
    if (!pack || this.app.save.dp < pack.cost) return;

    sound.playUiClick();
    this.app.save.dp -= pack.cost;
    this.lastOpenedPackId = packId;

    const pulled = openBoosterPack(pack, this.app.cardDb.list);
    const items = pulled.map((card) => {
      const prevQty = this.app.save.collection[card.id] || 0;
      this.app.save.collection[card.id] = prevQty + 1;
      return { card, isNew: prevQty === 0, rarity: getCardRarity(card) };
    });

    persistSave(this.app.save);
    this.refreshHud();

    this.pendingPack = { pack, items };
    this.currentPackStats = {
      newCount: items.filter((i) => i.isNew).length,
      bestRarity: items.some((i) => i.rarity.key === "legend")
        ? "★ LENDÁRIA!"
        : items.some((i) => i.rarity.key === "super")
        ? "SUPER RARA!"
        : "RARA",
      flipped: 0,
    };

    // Abre o Teatro Full-Screen de Dopamina!
    this.el.packTheater.classList.remove("hidden");
    this.packVfx.resize();
    this.el.packGodrays.classList.remove("hyper");
    this.el.packRevealTitle.textContent = `✨ ${pack.name.toUpperCase()}`;
    this.el.sealedPackStage.classList.remove("hidden");
    this.el.packRevealCards.classList.add("hidden");
    this.el.btnFlipAll.classList.add("hidden");
    this.el.btnOpenAgain.classList.add("hidden");
    this.el.packSummaryStrip.textContent = "Clique no pacote brilhante para rasgar o lacre!";

    this.el.sealedPackFoil.className = `sealed-pack-foil ${pack.tierClass}`;
    this.el.sealedPackFoil.style.transform = "";
    this.el.sealedPackIcon.textContent = pack.icon;
    this.el.sealedPackName.textContent = pack.name;

    if (window.gsap) {
      window.gsap.set(this.el.foilTearCap, { y: 0, x: 0, rotation: 0, opacity: 1 });
      window.gsap.fromTo(
        this.el.sealedPackFoil,
        { scale: 0.35, y: 60, rotation: -14, opacity: 0 },
        { scale: 1, y: 0, rotation: 0, opacity: 1, duration: 0.42, ease: "back.out(1.7)" }
      );
    }

    if (this.activeTab === "deck") this.renderDeckTab();
    if (this.activeTab === "collection") this.renderCollectionTab();
  }

  tearOpenPendingPack() {
    if (!this.pendingPack) return;
    sound.playPackTear();

    const { items } = this.pendingPack;
    this.pendingPack = null;

    const showCards = () => {
      this.el.sealedPackStage.classList.add("hidden");
      this.el.packRevealCards.classList.remove("hidden");
      this.el.btnFlipAll.classList.remove("hidden");
      this.el.btnOpenAgain.classList.remove("hidden");
      this.el.packSummaryStrip.textContent = "Clique em cada carta para revelar (observe as auras brilhando!)";
      this.updateShopButtons();

      this.el.packRevealCards.innerHTML = items
        .map(({ card, isNew, rarity }) => {
          const statsLine = card.isMonster
            ? `⚔${card.atk} ♥${card.hp}`
            : card.category === "Trap"
            ? "🪤 Armadilha"
            : "🪄 Magia";
          const auraCls = rarity.key !== "common" ? `aura-${rarity.key}` : "";
          const holo = rarity.key === "legend" || rarity.key === "super" ? `<div class="holo-sheen"></div>` : "";
          return `
          <div class="flip-slot ${auraCls}" data-rarity="${rarity.key}" data-card-id="${card.id}">
            <div class="flip-inner">
              <div class="flip-face flip-back">
                <div class="flip-back-emblem">◈</div>
                <div class="flip-back-tap">${rarity.key === "legend" ? "🔥 BRILHO DOURADO!" : rarity.key === "super" ? "⚡ AURA RARA!" : "CLIQUE P/ VIRAR"}</div>
              </div>
              <div class="flip-face flip-front rarity-${rarity.key}">
                ${holo}
                ${isNew ? `<span class="new-stamp">NOVA!</span>` : ""}
                <span class="rarity-tag">${rarity.label}</span>
                <img class="card-sprite" src="${card.image}" alt="${escapeHtml(card.name)}" />
                <div class="pool-card-name" title="${escapeHtml(card.name)}">${escapeHtml(card.name)}</div>
                <div class="pool-card-meta">${statsLine}</div>
                <span class="el-tag ${card.elementInfo.css}">${card.elementInfo.icon} ${card.isMonster ? card.elementInfo.label : card.category}</span>
              </div>
            </div>
          </div>
        `;
        })
        .join("");

      const slots = [...this.el.packRevealCards.querySelectorAll(".flip-slot")];
      slots.forEach((slot) => {
        slot.addEventListener("click", () => {
          if (!slot.classList.contains("flipped")) {
            this.flipSingleCard(slot);
          } else {
            sound.playUiClick();
            this.openCardModal(slot.dataset.cardId);
          }
        });
      });

      if (window.gsap) {
        window.gsap.fromTo(
          slots,
          { y: 90, scale: 0.45, opacity: 0, rotation: (i) => (i - 2) * 14 },
          { y: 0, scale: 1, opacity: 1, rotation: 0, duration: 0.48, stagger: 0.075, ease: "back.out(1.7)" }
        );
      }
    };

    // Explosão cinematográfica de rasgo da tampa foil!
    this.packVfx.triggerFlash("#fff7d6", 0.65);
    this.packVfx.spawnConfettiBurst(this.packVfx.width / 2, this.packVfx.height * 0.46, 55, [
      "#ffffff",
      "#ffe285",
      "#ffaa2b",
      "#5ef5be",
    ]);

    if (window.gsap) {
      const tl = window.gsap.timeline({ onComplete: showCards });
      tl.to(this.el.foilTearCap, { y: -70, x: 55, rotation: 26, opacity: 0, duration: 0.24, ease: "power2.out" })
        .to(this.el.sealedPackFoil, { scale: 1.25, opacity: 0, duration: 0.2, ease: "power2.in" }, "-=0.08");
    } else {
      showCards();
    }
  }

  flipSingleCard(slotEl) {
    if (slotEl.classList.contains("flipped")) return;
    slotEl.classList.add("flipped");
    const rarity = slotEl.dataset.rarity || "common";
    sound.playCardFlip(rarity);

    const rect = slotEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    if (rarity === "legend") {
      this.el.packGodrays.classList.add("hyper");
      this.packVfx.triggerFlash("#fff5b8", 0.78);
      this.packVfx.spawnConfettiBurst(cx, cy, 85, [
        "#ffffff",
        "#ffe270",
        "#ff9e2c",
        "#ff5ec8",
        "#5ef5be",
        "#60a5fa",
      ]);
      this.shakeEl(this.el.packTheater, 12);
      if (window.gsap) {
        window.gsap.fromTo(slotEl, { scale: 1.28 }, { scale: 1, duration: 0.55, ease: "elastic.out(1.4, 0.35)" });
      }
    } else if (rarity === "super") {
      this.packVfx.triggerFlash("#e280ff", 0.35);
      this.packVfx.spawnConfettiBurst(cx, cy, 42, ["#ffffff", "#e280ff", "#a855f7", "#ffe285"]);
      this.shakeEl(this.el.packTheater, 6);
      if (window.gsap) {
        window.gsap.fromTo(slotEl, { scale: 1.18 }, { scale: 1, duration: 0.4, ease: "elastic.out(1.3, 0.4)" });
      }
    } else if (rarity === "rare") {
      this.packVfx.spawnConfettiBurst(cx, cy, 22, ["#ffffff", "#60c0ff", "#38bdf8"]);
    }

    const remaining = this.el.packRevealCards.querySelectorAll(".flip-slot:not(.flipped)").length;
    if (remaining === 0) {
      this.el.btnFlipAll.classList.add("hidden");
      if (this.currentPackStats) {
        const n = this.currentPackStats.newCount;
        this.el.packSummaryStrip.innerHTML = `
          <span>✨ Pacote revelado!</span>
          <span>📖 <strong>${n > 0 ? `+${n} NOVA(S) NA DEX!` : "Todas já obtidas (cópias somadas)"}</strong></span>
          <span>🏆 Melhor: <strong>${this.currentPackStats.bestRarity}</strong></span>
        `;
      }
    }
  }

  flipAllPackCards() {
    const unflipped = [...this.el.packRevealCards.querySelectorAll(".flip-slot:not(.flipped)")];
    unflipped.forEach((slot, i) => {
      setTimeout(() => this.flipSingleCard(slot), i * 160);
    });
  }

  // ==================== GERENCIADOR DE DECK ====================

  getDeckCountMap(deckArr) {
    const map = new Map();
    for (const id of deckArr) map.set(id, (map.get(id) || 0) + 1);
    return map;
  }

  commitWorkingDeckIfValid() {
    if (this.workingDeck.length === 30) {
      this.app.save.deck = [...this.workingDeck];
      persistSave(this.app.save);
      this.el.deckPendingNote.classList.remove("hidden");
      return true;
    }
    return false;
  }

  addCardToDeck(cardId) {
    if (this.workingDeck.length >= 30) return;
    const owned = this.app.save.collection[cardId] || 0;
    const inDeck = this.workingDeck.filter((id) => id === cardId).length;
    if (inDeck >= 3 || inDeck >= owned) return;

    sound.playUiClick();
    this.workingDeck.push(cardId);
    this.commitWorkingDeckIfValid();
    this.renderDeckTab();
  }

  removeCardFromDeck(cardId) {
    const idx = this.workingDeck.lastIndexOf(cardId);
    if (idx === -1) return;
    sound.playUiClick();
    this.workingDeck.splice(idx, 1);
    this.commitWorkingDeckIfValid();
    this.renderDeckTab();
  }

  autoBuildBestDeck() {
    const ownedEntries = Object.entries(this.app.save.collection)
      .map(([id, qty]) => ({ card: this.app.cardDb.byId.get(id), qty: Math.min(3, qty) }))
      .filter((x) => x.card);

    const monsters = ownedEntries
      .filter((x) => x.card.isMonster)
      .sort((a, b) => b.card.power - a.card.power);
    const spells = ownedEntries.filter((x) => x.card.category === "Magic");
    const traps = ownedEntries.filter((x) => x.card.category === "Trap");

    const nextDeck = [];
    const pushFrom = (arr, limitTotal) => {
      for (const item of arr) {
        for (let i = 0; i < item.qty && nextDeck.length < limitTotal; i++) {
          nextDeck.push(item.card.id);
        }
        if (nextDeck.length >= limitTotal) break;
      }
    };

    pushFrom(monsters, 24);
    pushFrom(spells, 28);
    pushFrom(traps, 30);
    pushFrom(monsters, 30);
    pushFrom(spells, 30);
    pushFrom(traps, 30);

    this.workingDeck = nextDeck.slice(0, 30);
    this.commitWorkingDeckIfValid();
    this.renderDeckTab();
  }

  renderDeckTab() {
    const total = this.workingDeck.length;
    this.el.deckCountText.textContent = `${total}/30`;
    this.el.tabDeckBadge.textContent = String(total);
    this.el.tabDeckBadge.classList.toggle("invalid", total !== 30);

    let monsterCount = 0;
    let spellCount = 0;
    let trapCount = 0;
    let sumAtk = 0;
    let sumHp = 0;

    for (const id of this.workingDeck) {
      const c = this.app.cardDb.byId.get(id);
      if (!c) continue;
      if (c.isMonster) {
        monsterCount++;
        sumAtk += c.atk;
        sumHp += c.hp;
      } else if (c.category === "Trap") {
        trapCount++;
      } else {
        spellCount++;
      }
    }

    const avgAtk = monsterCount ? Math.round(sumAtk / monsterCount) : 0;
    const avgHp = monsterCount ? Math.round(sumHp / monsterCount) : 0;
    this.el.deckSummary.innerHTML = `
      <span>🐉 <strong>${monsterCount}</strong></span>
      <span>🪄 <strong>${spellCount}</strong></span>
      <span>🪤 <strong>${trapCount}</strong></span>
      <span>⚔ <strong>${avgAtk}</strong></span>
      <span>♥ <strong>${avgHp}</strong></span>
    `;

    if (total === 30) {
      this.el.deckStatusMsg.className = "deck-status-msg ok";
      this.el.deckStatusMsg.textContent = "✓ Deck válido (30/30) salvo!";
    } else {
      this.el.deckStatusMsg.className = "deck-status-msg error";
      this.el.deckStatusMsg.textContent = `⚠ Faltam ${30 - total} carta(s) para 30.`;
    }

    const counts = this.getDeckCountMap(this.workingDeck);
    const grouped = [...counts.entries()]
      .map(([id, qty]) => ({ card: this.app.cardDb.byId.get(id), qty }))
      .filter((x) => x.card)
      .sort((a, b) => {
        if (a.card.isMonster !== b.card.isMonster) return a.card.isMonster ? -1 : 1;
        return b.card.power - a.card.power;
      });

    this.el.deckList.innerHTML = grouped
      .map(
        ({ card, qty }) => `
      <div class="deck-row" data-remove-id="${card.id}" title="Clique para remover 1 cópia">
        <img class="card-sprite" src="${card.image}" alt="${escapeHtml(card.name)}" />
        <div class="deck-row-info">
          <div class="deck-row-name">${escapeHtml(card.name)}</div>
          <div class="deck-row-stats">
            ${
              card.isMonster
                ? `${card.elementInfo.icon} ⚔${card.atk} ♥${card.hp}`
                : escapeHtml(card.spellProfile?.badge || card.category)
            }
          </div>
        </div>
        <span class="deck-row-qty">x${qty}</span>
      </div>
    `
      )
      .join("");

    for (const row of this.el.deckList.querySelectorAll("[data-remove-id]")) {
      row.addEventListener("click", () => this.removeCardFromDeck(row.dataset.removeId));
    }

    this.renderDeckPool();
  }

  renderDeckPool() {
    const q = this.el.deckSearch.value.trim().toLowerCase();
    const cat = this.el.deckFilterCat.value;
    const elFilter = this.el.deckFilterEl.value;
    const sortBy = this.el.deckSort.value;
    const deckCounts = this.getDeckCountMap(this.workingDeck);

    const ownedCards = Object.entries(this.app.save.collection)
      .map(([id, owned]) => ({ card: this.app.cardDb.byId.get(id), owned }))
      .filter(({ card }) => {
        if (!card) return false;
        if (cat === "with_effects" && (!card.effects || card.effects.length === 0)) return false;
        if (cat !== "all" && cat !== "with_effects" && card.category !== cat) return false;
        if (elFilter !== "all" && card.element !== elFilter) return false;
        if (q) {
          const kwText = (card.effects || []).map((e) => formatEffectTitle(e)).join(" ");
          const hay = `${card.id} ${card.name} ${card.monsterTypePt || ""} ${card.monsterType || ""} ${kwText}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

    ownedCards.sort((a, b) => {
      if (sortBy === "atk") return b.card.atk - a.card.atk;
      if (sortBy === "def") return b.card.hp - a.card.hp;
      if (sortBy === "id") return a.card.number - b.card.number;
      if (sortBy === "name") return a.card.name.localeCompare(b.card.name);
      return b.card.power - a.card.power;
    });

    if (ownedCards.length === 0) {
      this.el.deckPoolGrid.innerHTML = `<div style="color:var(--ink-muted);padding:10px;">Nenhuma carta encontrada.</div>`;
      return;
    }

    this.el.deckPoolGrid.innerHTML = ownedCards
      .map(({ card, owned }) => {
        const inDeck = deckCounts.get(card.id) || 0;
        const maxed = inDeck >= Math.min(3, owned) || this.workingDeck.length >= 30;
        const stats = card.isMonster
          ? `⚔${card.atk} ♥${card.hp}`
          : escapeHtml(card.spellProfile?.badge || card.category);

        const kwBadges = (card.effects || [])
          .map((e) => `<span class="kw-badge ${KEYWORD_META[e.type]?.css || ""}" title="${escapeHtml(formatEffectTitle(e))}">${escapeHtml(formatEffectBadge(e))}</span>`)
          .join("");

        return `
        <div class="pool-card ${maxed ? "maxed" : ""}" data-add-id="${card.id}">
          <span class="pool-count-pill">x${owned}</span>
          ${inDeck > 0 ? `<span class="pool-in-deck-pill">${inDeck}/3</span>` : ""}
          <img class="card-sprite" src="${card.image}" alt="${escapeHtml(card.name)}" loading="lazy" />
          <div class="pool-card-name" title="${escapeHtml(card.name)}">${escapeHtml(card.name)}</div>
          <div class="pool-card-meta">${stats}</div>
          ${kwBadges ? `<div class="mini-kw-row">${kwBadges}</div>` : ""}
          <span class="el-tag ${card.elementInfo.css}">${card.elementInfo.icon} ${card.isMonster ? escapeHtml(card.monsterTypePt) : card.category}</span>
        </div>
      `;
      })
      .join("");

    for (const el of this.el.deckPoolGrid.querySelectorAll("[data-add-id]")) {
      el.addEventListener("click", () => this.addCardToDeck(el.dataset.addId));
      el.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        sound.playUiClick();
        this.openCardModal(el.dataset.addId);
      });
    }
  }

  // ==================== COLEÇÃO (CARD DEX) ====================

  renderCollectionTab() {
    const ownedMap = this.app.save.collection;
    const uniqueOwned = Object.keys(ownedMap).length;
    const totalCards = this.app.cardDb.list.length;
    const pct = ((uniqueOwned / totalCards) * 100).toFixed(1);

    this.el.dexProgressLabel.textContent = `${uniqueOwned} / ${totalCards} (${pct}%)`;
    this.el.dexProgressFill.style.width = `${pct}%`;

    const q = this.el.dexSearch.value.trim().toLowerCase();
    const ownedFilter = this.el.dexFilterOwned.value;
    const catFilter = this.el.dexFilterCat.value;
    const elFilter = this.el.dexFilterEl.value;

    const filtered = this.app.cardDb.list.filter((card) => {
      const isOwned = (ownedMap[card.id] || 0) > 0;
      if (ownedFilter === "owned" && !isOwned) return false;
      if (ownedFilter === "locked" && isOwned) return false;
      if (catFilter === "game_only" && !card.isGameOnly) return false;
      if (catFilter === "with_effects" && (!card.effects || card.effects.length === 0)) return false;
      if (catFilter !== "all" && catFilter !== "game_only" && catFilter !== "with_effects" && card.category !== catFilter) return false;
      if (elFilter !== "all" && card.element !== elFilter) return false;
      if (q) {
        const kwText = (card.effects || []).map((e) => formatEffectTitle(e)).join(" ");
        const hay = `${card.id} ${card.name} ${card.tscName} ${card.monsterTypePt || ""} ${card.monsterType || ""} ${kwText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const totalPages = Math.max(1, Math.ceil(filtered.length / DEX_PAGE_SIZE));
    if (this.dexPage > totalPages) this.dexPage = totalPages;
    const start = (this.dexPage - 1) * DEX_PAGE_SIZE;
    const pageCards = filtered.slice(start, start + DEX_PAGE_SIZE);

    this.el.dexPageInfo.textContent = `Página ${this.dexPage} / ${totalPages} (${filtered.length})`;
    this.el.dexPrevPage.disabled = this.dexPage <= 1;
    this.el.dexNextPage.disabled = this.dexPage >= totalPages;

    this.el.dexGrid.innerHTML = pageCards
      .map((card) => {
        const qty = ownedMap[card.id] || 0;
        const locked = qty === 0;
        const kwBadges = !locked && card.effects?.length
          ? `<div class="mini-kw-row">${card.effects.map((e) => `<span class="kw-badge ${KEYWORD_META[e.type]?.css || ""}">${escapeHtml(formatEffectBadge(e))}</span>`).join("")}</div>`
          : "";
        return `
        <div class="dex-card ${locked ? "locked" : ""}" data-dex-id="${card.id}" ${locked ? "" : `title="${escapeHtml(card.name)}"`}>
          <span class="dex-num">#${card.id}</span>
          ${!locked ? `<span class="dex-owned-qty">x${qty}</span>` : ""}
          <img class="card-sprite" src="${card.image}" alt="${locked ? "Bloqueada" : escapeHtml(card.name)}" loading="lazy" />
          <div class="dex-name">${locked ? "???" : escapeHtml(card.name)}</div>
          ${kwBadges}
        </div>
      `;
      })
      .join("");

    for (const el of this.el.dexGrid.querySelectorAll(".dex-card:not(.locked)")) {
      el.addEventListener("click", () => {
        sound.playUiClick();
        this.openCardModal(el.dataset.dexId);
      });
    }
  }

  // ==================== MODAIS ====================

  openCardModal(cardId) {
    const card = this.app.cardDb.byId.get(cardId);
    if (!card) return;
    const qty = this.app.save.collection[card.id] || 0;

    const effectsBlock =
      card.effects && card.effects.length > 0
        ? `<div class="inspector-effects">${card.effects
            .map(
              (eff) =>
                `<div class="inspector-eff-row"><strong>${escapeHtml(KEYWORD_META[eff.type]?.icon || "★")} ${escapeHtml(formatEffectTitle(eff))}</strong>${escapeHtml(formatEffectDesc(eff))}</div>`
            )
            .join("")}</div>`
        : "";

    this.el.cardModalContent.innerHTML = `
      <div class="card-inspector">
        <div class="inspector-art">
          <img class="card-sprite" src="${card.image}" alt="${escapeHtml(card.name)}" />
          <span class="el-tag ${card.elementInfo.css}">${card.elementInfo.icon} ${card.elementInfo.label}</span>
          <span style="font-size:16px;color:var(--gold-bright);">Coleção: x${qty}</span>
        </div>
        <div class="inspector-details">
          <h3>#${card.id} — ${escapeHtml(card.name)}</h3>
          <div class="inspector-tags">
            <span class="el-tag el-neutral">${card.isMonster ? escapeHtml(card.monsterTypePt) : escapeHtml(card.spellProfile?.badge || card.rawCardType)}</span>
            ${card.rawAlignment ? `<span class="el-tag el-neutral">TSC: ${escapeHtml(card.rawAlignment)}</span>` : ""}
            ${card.isGameOnly ? `<span class="el-tag el-fire">Exclusiva GBA</span>` : ""}
          </div>
          ${effectsBlock}
          ${
            card.isMonster
              ? `<div class="inspector-stats">
                  <div>⚔ ATK: <strong>${card.atk}</strong></div>
                  <div>♥ HP (DEF): <strong>${card.hp}</strong>${card.def === 0 ? " <small>(DEF 0)</small>" : ""}</div>
                  <div>★ Nível: <strong>${card.level}</strong></div>
                  <div>💎 Cost: <strong>${card.deckCost}</strong></div>
                </div>`
              : `<div class="inspector-stats">
                  <div>Efeito no Duelo:</div>
                  <div><strong>${escapeHtml(card.spellProfile?.summary || "Efeito automático")}</strong></div>
                </div>`
          }
          <div class="inspector-desc">${escapeHtml(card.desc)}</div>
        </div>
      </div>
    `;
    this.el.cardModal.classList.remove("hidden");
  }

  openSaveModal() {
    this.el.saveExportText.value = exportSaveToBase64(this.app.save);
    this.el.saveImportText.value = "";
    this.el.saveCopyFeedback.textContent = "";
    this.el.saveImportFeedback.textContent = "";
    this.el.saveModal.classList.remove("hidden");
  }

  closeModal(modalEl) {
    modalEl.classList.add("hidden");
  }
}
