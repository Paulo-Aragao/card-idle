/**
 * GameUI — casca do console: HUD (DP, Pó, Dex), velocidade/pausa/áudio, abas, campanha,
 * estatísticas, registro + ticker da arena, configurações/save e modal de ganhos offline.
 * Em tick de combate só toca no log/ticker; listas pesadas (Deck/Dex) ficam em collection.js.
 */

import { CAMPAIGN_LENGTH, getDuelistInfo } from "./cardData.js";
import { exportSaveToBase64 } from "./storage.js";
import { sound } from "./sound.js";
import { countTo, formatNum, escapeHtml, toast, flyCoins, settle } from "./fx.js";

const gsap = () => window.gsap || null;
const LOG_MAX = 80;
const LOG_CLASS = { turn_start: "turn", spell_cast: "spell", keyword: "kw" };
const QUIET_EVENTS = new Set(["combat_calc", "spell_draw"]);

export class GameUI {
  constructor(app) {
    this.app = app;
    this.$ = (id) => document.getElementById(id);
    this.activeTab = "duel";
    this.shown = { dp: app.save.dp, chips: app.save.starChips };
    this.bind();
  }

  bind() {
    document.querySelectorAll(".tab").forEach((tab) => tab.addEventListener("click", () => this.switchTab(tab.dataset.tab)));
    document.querySelectorAll(".speed-btn").forEach((b) => b.addEventListener("click", () => this.app.setSpeed(Number(b.dataset.speed))));
    this.$("btn-pause").addEventListener("click", () => this.app.togglePause());
    this.$("btn-sfx").addEventListener("click", () => this.app.toggleSetting("sfxMuted"));
    this.$("btn-music").addEventListener("click", () => this.app.toggleSetting("musicMuted"));
    this.$("btn-settings").addEventListener("click", () => this.openSettings());
    this.$("auto-advance").addEventListener("change", (e) => {
      this.app.save.autoAdvance = e.target.checked;
      this.app.persist();
    });
    this.$("campaign").addEventListener("click", (e) => {
      const stop = e.target.closest(".stop");
      if (stop && !stop.disabled) this.app.challenge(Number(stop.dataset.wave));
    });

    // configurações
    const modal = this.$("settings-modal");
    modal.addEventListener("click", (e) => {
      if (e.target === modal || e.target.closest("[data-close]")) this.closeModal(modal);
    });
    this.$("set-sfx").addEventListener("change", (e) => this.app.setSetting("sfxMuted", !e.target.checked));
    this.$("set-music").addEventListener("change", (e) => this.app.setSetting("musicMuted", !e.target.checked));
    this.$("set-lcd").addEventListener("change", (e) => this.app.setSetting("lcd", e.target.checked));
    this.$("set-motion").addEventListener("change", (e) => this.app.setSetting("motion", e.target.value));
    this.$("btn-export").addEventListener("click", () => {
      this.$("save-code").value = exportSaveToBase64(this.app.save);
      this.$("save-code").select();
      this.setSaveError("");
      sound.playUiClick();
    });
    this.$("btn-copy").addEventListener("click", async () => {
      const box = this.$("save-code");
      if (!box.value) box.value = exportSaveToBase64(this.app.save);
      try {
        await navigator.clipboard.writeText(box.value);
        this.toast("Código copiado.", "good");
      } catch {
        box.select();
        this.toast("Selecionei o código: copie com Ctrl+C.");
      }
    });
    this.$("btn-import").addEventListener("click", () => {
      try {
        this.app.importSave(this.$("save-code").value);
      } catch (err) {
        sound.playError();
        this.setSaveError(err.message);
      }
    });
    this.$("btn-reset").addEventListener("click", () => {
      if (window.confirm("Apagar todo o progresso deste navegador? Isso não pode ser desfeito.")) this.app.resetSave();
    });

    document.addEventListener("keydown", (e) => {
      if (e.target.closest?.("input, textarea, select")) return;
      if (e.key === "Escape" && !modal.classList.contains("hidden")) this.closeModal(modal);
      if (document.querySelector(".modal:not(.hidden)") || !this.$("theater").classList.contains("hidden")) return;
      if (e.code === "Space") {
        e.preventDefault();
        this.app.togglePause();
      } else if (["1", "2", "4"].includes(e.key)) {
        this.app.setSpeed(Number(e.key));
      }
    });
  }

  toast(text, kind) {
    toast(this.$("toasts"), text, kind);
  }

  /** Relíquia nova: toast especial + som + ponto na aba. */
  relicUnlocked(relic) {
    sound.playRelicUnlock();
    toast(this.$("toasts"), `${relic.icon} Você obteve o ${relic.name}! Equipe na aba Relíquias.`, "relic");
    this.$("relic-dot")?.classList.remove("hidden");
    if (this.activeTab === "relics") this.app.relics.render();
  }

  // ==================== HUD ====================

  renderHud(animate = true) {
    const s = this.app.save;
    if (s.dp !== this.shown.dp) {
      countTo(this.$("hud-dp-value"), animate ? this.shown.dp : s.dp, s.dp, { pill: animate ? this.$("hud-dp-pill") : null });
      this.shown.dp = s.dp;
    } else this.$("hud-dp-value").textContent = formatNum(s.dp);
    if (s.starChips !== this.shown.chips) {
      countTo(this.$("hud-chips-value"), animate ? this.shown.chips : s.starChips, s.starChips, { pill: animate ? this.$("hud-chips-pill") : null });
      this.shown.chips = s.starChips;
    } else this.$("hud-chips-value").textContent = formatNum(s.starChips);
    this.$("hud-dex-value").textContent = `${Object.keys(s.collection).length}/${this.app.cardDb.list.length}`;
    this.updateNewBadge();
  }

  /** Moedas voam de `fromEl` até o contador de DP; o número sobe quando a última chega. */
  coinsToHud(fromEl, amount) {
    const rect = fromEl.getBoundingClientRect();
    const n = Math.max(4, Math.min(16, Math.round(amount / 25)));
    flyCoins(this.$("coin-layer"), rect, this.$("hud-dp-pill"), this.app.reducedMotion() ? 0 : n, (last) => {
      sound.playCoin();
      if (last) this.renderHud();
    });
  }

  updateNewBadge() {
    const s = this.app.save;
    const n = Object.keys(s.collection).filter((id) => s.seen[id] === false).length;
    const el = this.$("dex-new-count");
    el.textContent = n > 99 ? "99+" : String(n);
    el.classList.toggle("hidden", n === 0);
  }

  renderControls() {
    const s = this.app.save;
    document.querySelectorAll(".speed-btn").forEach((b) => b.setAttribute("aria-checked", String(Number(b.dataset.speed) === s.speed)));
    const pause = this.$("btn-pause");
    pause.classList.toggle("is-paused", this.app.paused);
    pause.textContent = this.app.paused ? "▶" : "❚❚";
    pause.setAttribute("aria-label", this.app.paused ? "Continuar duelo" : "Pausar duelo");
    this.$("btn-sfx").classList.toggle("is-off", s.settings.sfxMuted);
    this.$("btn-music").classList.toggle("is-off", s.settings.musicMuted);
    this.$("auto-advance").checked = s.autoAdvance;
  }

  // ==================== ABAS ====================

  switchTab(tab) {
    if (tab === this.activeTab) return;
    const prev = this.activeTab;
    this.activeTab = tab;
    sound.playUiClick();
    document.querySelectorAll(".tab").forEach((t) => {
      const on = t.dataset.tab === tab;
      t.classList.toggle("is-active", on);
      t.setAttribute("aria-selected", String(on));
    });
    document.querySelectorAll(".panel").forEach((p) => p.classList.toggle("is-active", p.id === `panel-${tab}`));
    if (prev === "dex") this.app.collection.markShownAsSeen();
    if (tab === "deck") this.app.collection.renderDeck();
    if (tab === "dex") this.app.collection.renderDex();
    if (tab === "shop") this.app.boosters.render();
    if (tab === "duel") this.renderCampaign();
    if (tab === "relics") this.app.relics.render();
    const panel = this.$(`panel-${tab}`);
    // celular: as abas ficam no rodapé; leva a tela até o painel (Duelo volta para a arena)
    if (window.matchMedia("(max-width: 620px)").matches) {
      if (tab === "duel") window.scrollTo({ top: 0, behavior: "smooth" });
      else this.$("console")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    const g = gsap();
    if (g && !this.app.reducedMotion()) g.fromTo(panel, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.18, onComplete: () => settle(panel, "transform,opacity") });
  }

  // ==================== CAMPANHA ====================

  renderCampaign() {
    const s = this.app.save;
    const last = Math.max(CAMPAIGN_LENGTH, s.maxUnlockedWave);
    const stops = [];
    for (let w = 1; w <= last; w++) {
      // no Torneio Infinito, mostra só as últimas fases para a lista não crescer sem fim
      if (w > CAMPAIGN_LENGTH && w < last - 2) continue;
      const d = getDuelistInfo(w);
      const cleared = w < s.maxUnlockedWave;
      const locked = w > s.maxUnlockedWave;
      const current = w === s.currentWave;
      const meta = locked ? "Bloqueado" : cleared ? `Vencido · +${d.reward} DP` : `Recompensa +${d.reward} DP`;
      stops.push(`
        <li><button class="stop${cleared ? " cleared" : ""}${current ? " current" : ""}${d.infinite ? " infinite" : ""}" data-wave="${w}" ${locked ? "disabled" : ""}
            style="--foe-color:${d.color}" aria-current="${current ? "step" : "false"}" title="${locked ? "Vença a fase anterior para liberar" : current ? "Duelando agora" : "Desafiar este duelista"}">
          <span class="stop-avatar" aria-hidden="true">${locked ? "🔒" : d.avatar}</span>
          <span class="stop-text"><span class="stop-name">${w}. ${escapeHtml(d.name)}</span><span class="stop-meta">${escapeHtml(d.title)} · ${meta}</span></span>
        </button></li>`);
    }
    if (s.maxUnlockedWave <= CAMPAIGN_LENGTH) {
      stops.push(`<li><div class="stop infinite" aria-disabled="true"><span class="stop-avatar">🏆</span><span class="stop-text"><span class="stop-name">Torneio Infinito</span><span class="stop-meta">Vença Marik para liberar</span></span></div></li>`);
    }
    this.$("campaign").innerHTML = stops.join("");
    this.$("campaign").querySelector(".current")?.scrollIntoView({ block: "nearest" });
    this.renderStats();
  }

  renderStats() {
    const s = this.app.save;
    const games = s.totalWins + s.totalLosses;
    const rate = games ? Math.round((s.totalWins / games) * 100) : 0;
    const items = [
      [`${s.totalWins}`, `Vitórias (${rate}%)`],
      [`${s.winStreak}`, `Sequência · recorde ${s.bestStreak}`],
      [`${formatNum(s.stats.kills)}`, "Monstros destruídos"],
      [`${s.stats.packsOpened}`, "Pacotes abertos"],
      [`${s.stats.legendsPulled}`, "UR/SEC tiradas"],
      [`${s.stats.crafted}`, "Cartas criadas"],
    ];
    this.$("duel-stats").innerHTML = items.map(([v, l]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join("");
  }

  // ==================== REGISTRO ====================

  log(ev) {
    if (!ev.text || QUIET_EVENTS.has(ev.type)) return;
    const cls = ev.type === "match_end" ? (ev.won ? "win" : "lose") : LOG_CLASS[ev.type] || "";
    const li = document.createElement("li");
    if (cls) li.className = cls;
    li.textContent = ev.text;
    const log = this.$("log");
    log.prepend(li);
    while (log.children.length > LOG_MAX) log.lastChild.remove();

    if (ev.type === "turn_start" || ev.type === "strike") return; // ticker só com o que importa
    if (ev.type === "relic_proc" && ["ring", "rod", "key", "puzzle", "scale"].includes(ev.relic)) return; // frequentes: só no registro
    const tick = document.createElement("li");
    tick.textContent = ev.text;
    const ticker = this.$("ticker");
    ticker.prepend(tick);
    while (ticker.children.length > 3) ticker.lastChild.remove();
  }

  clearLog() {
    this.$("ticker").innerHTML = "";
  }

  // ==================== MODAIS ====================

  openSettings() {
    const s = this.app.save.settings;
    this.$("set-sfx").checked = !s.sfxMuted;
    this.$("set-music").checked = !s.musicMuted;
    this.$("set-lcd").checked = s.lcd;
    this.$("set-motion").value = s.motion;
    this.$("save-code").value = "";
    this.setSaveError("");
    this.openModal(this.$("settings-modal"));
  }

  setSaveError(msg) {
    const el = this.$("save-error");
    el.textContent = msg;
    el.classList.toggle("hidden", !msg);
  }

  openModal(modal) {
    modal.classList.remove("hidden");
    sound.playUiClick();
    const box = modal.querySelector(".modal-box");
    const g = gsap();
    if (g && !this.app.reducedMotion()) g.fromTo(box, { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.22, ease: "power2.out", onComplete: () => settle(box, "transform,opacity") });
    (modal.querySelector(".modal-close") || modal.querySelector("button"))?.focus({ preventScroll: true });
  }

  closeModal(modal) {
    modal.classList.add("hidden");
    sound.playUiBack();
  }

  showOffline({ minutes, dp, wave }, onCollect) {
    const modal = this.$("offline-modal");
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    const time = h ? `${h} h ${m} min` : `${m} min`;
    this.$("offline-text").textContent = `Você ficou fora por ${time}. Seu deck continuou treinando contra ${getDuelistInfo(wave).name}.`;
    this.$("offline-dp").textContent = formatNum(dp);
    const btn = this.$("btn-offline-collect");
    btn.onclick = () => {
      modal.classList.add("hidden");
      onCollect(btn);
    };
    this.openModal(modal);
    btn.focus({ preventScroll: true });
  }
}
