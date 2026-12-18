/**
 * GameUI — casca do console: HUD (DP, Dex), velocidade/pausa/áudio, abas, aba Duelo (cabeçalho do rival,
 * seletor de nível, roleta de retratos + lista rápida), Perfil (estatísticas globais, no modal da conta),
 * ticker da arena, configurações/save e modal de ganhos offline.
 * Em tick de combate só toca no ticker; listas pesadas (Deck/Dex) ficam em collection.js.
 */

import { getDuelistInfo, getDropTable, powerMatchup, formatPower, RARITY, RARITY_ORDER } from "./cardData.js";
import {
  ROSTER, MAX_LEVEL, BASE_DUELISTS, SECRET_DUELISTS, LEVEL_FIRST_CLEAR, challengeKey, infiniteKey, parseKey,
  isOpen, isBeaten, isRevealed, levelOf, infiniteUnlocked, infiniteBest, baseAtLevel, gateExample, conditionText, challengeInfo,
} from "./duelistsData.js";
import { RELICS, RELIC_REWARDS, RELIC_SLOT_KEYS } from "./relicsData.js";
import { portraitHTML, setPortrait, poseHTML, hasPose } from "./portraits.js";
import { exportSaveToBase64 } from "./storage.js";
import { sound } from "./sound.js";
import { rarityIcon } from "./cardFrame.js";
import { LOW_RATE, lossPenalty, offlineDpPerMin, challengeWinRate } from "./economy.js";
import { countTo, formatNum, escapeHtml, toast, flyCoins, settle, popText } from "./fx.js";

const gsap = () => window.gsap || null;
const QUIET_EVENTS = new Set(["combat_calc", "spell_draw"]);

export class GameUI {
  constructor(app) {
    this.app = app;
    this.$ = (id) => document.getElementById(id);
    this.activeTab = "duel";
    this.shown = { dp: app.save.dp };
    this.bind();
  }

  bind() {
    document.querySelectorAll(".tab").forEach((tab) => tab.addEventListener("click", () => this.switchTab(tab.dataset.tab)));
    document.querySelectorAll(".speed-btn").forEach((b) => b.addEventListener("click", () => this.app.setSpeed(Number(b.dataset.speed))));
    this.$("btn-pause").addEventListener("click", () => this.app.togglePause());
    this.$("drops-panel").addEventListener("click", (e) => {
      if (e.target.closest("#bag-open")) this.openDropsModal();
      else if (e.target.closest("#bag-clear")) this.clearBag();
      else this.inspectTile(e);
    });
    this.$("drops-modal").addEventListener("click", (e) => this.inspectTile(e));
    this.$("btn-sfx").addEventListener("click", () => this.app.toggleSetting("sfxMuted"));
    this.$("btn-music").addEventListener("click", () => this.app.toggleSetting("musicMuted"));
    this.$("btn-settings").addEventListener("click", () => this.openSettings());
    // Clicar em nível/duelista só PRÉ-VISUALIZA (header e drops mudam); a luta só troca no botão "Desafiar" ([data-go]).
    const pick = (e) => {
      const go = e.target.closest("[data-go]");
      if (go && !go.disabled) return this.app.challenge(go.dataset.go);
      const btn = e.target.closest("[data-key]");
      if (btn && !btn.disabled && btn.getAttribute("aria-disabled") !== "true") this.previewKey(btn.dataset.key);
    };
    this.$("foe-card").addEventListener("click", pick);
    this.bindPicker(pick);

    // configurações
    this.$("set-sfx").addEventListener("change", (e) => this.app.setSetting("sfxMuted", !e.target.checked));
    this.$("set-music").addEventListener("change", (e) => this.app.setSetting("musicMuted", !e.target.checked));
    this.$("set-motion").addEventListener("change", (e) => this.app.setSetting("motion", e.target.value));
    this.$("set-gfx").addEventListener("change", (e) => this.app.setSetting("gfx", e.target.value));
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
    this.$("btn-reset").addEventListener("click", async () => {
      const ok = await this.app.modals.confirm({ title: "Apagar progresso", message: "Apagar todo o progresso deste navegador?\nIsso não pode ser desfeito.", okLabel: "Apagar tudo", danger: true });
      if (ok) this.app.resetSave();
    });

    document.addEventListener("keydown", (e) => {
      if (e.target.closest?.("input, textarea, select")) return;
      if (e.key === "Escape" && !this.$("all-panel").classList.contains("hidden")) return this.toggleAllPanel(false);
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
    this.$("hud-dex-value").textContent = `${Object.keys(s.collection).length}/${this.app.dexTotal}`;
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

  /** DP perdido numa derrota: número vermelho sobe do HUD, sem moedas. */
  dpLoss(amount) {
    if (!(amount > 0)) return;
    const pill = this.$("hud-dp-pill").getBoundingClientRect();
    popText(this.$("coin-layer"), { x: pill.left + pill.width / 2, y: pill.bottom }, `−${formatNum(amount)} DP`, "dploss", 1, { rise: 30 });
    sound.playDpLoss();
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
    if (tab === "duel") this.renderCampaign();
    if (tab === "relics") this.app.relics.render();
    if (tab === "achievements") this.app.achievements.render();
    if (tab === "market") this.app.market.render();
    const panel = this.$(`panel-${tab}`);
    // celular: as abas ficam no rodapé; leva a tela até o painel (Duelo volta para a arena)
    if (window.matchMedia("(max-width: 620px)").matches) {
      if (tab === "duel") window.scrollTo({ top: 0, behavior: "smooth" });
      else this.$("console")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    const g = gsap();
    if (g && !this.app.reducedMotion()) g.fromTo(panel, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.18, onComplete: () => settle(panel, "transform,opacity") });
  }


  // ==================== PODER DO DECK ====================

  /** Chip "⚡ 38.4k ▲ difícil" do rival vs. seu deck (cor + ícone + texto). `foe`/`me` = detalhes de deckPowerDetail. */
  powerChip(foe, me, { word = true } = {}) {
    if (!foe) return "";
    const m = powerMatchup(foe.power, me?.power);
    const cls = m ? ` pw-${m.tier}` : "";
    const tip = escapeHtml(this.powerTip(foe, me, m));
    return `<span class="pw${cls}" title="${tip}">⚡ <span class="pw-n">${formatPower(foe.power)}</span>${m ? ` <i>${m.icon}</i><em class="pw-word">${m.label}</em>` : ""}</span>`;
  }

  powerTip(foe, me, m = powerMatchup(foe?.power, me?.power)) {
    const lines = [
      "Poder do deck = (soma de ATK + soma de HP) dos monstros do deck ÷ 2. Magias, Armadilhas e Campo contam 0 por enquanto.",
      "Rival: stats base + bônus fixo do desafio por monstro + Equipamentos da IA. Você: Equipamentos incluídos.",
      `Rival ${formatNum(foe.power)}${me ? ` ÷ você ${formatNum(me.power)}${me.incomplete ? " (deck incompleto)" : ""}` : ""}${m ? ` = ${m.ratio.toFixed(2)} (${m.label})` : ""}`,
    ];
    return lines.join("\n");
  }

  /** Faixa fixa da arena: poder do rival, compatibilidade e o seu. Só recalcula por evento (nunca por tick). */
  renderPowerStrip() {
    const strip = this.$("power-strip");
    if (!strip) return;
    const key = this.app.save.challenge;
    const foe = this.app.foePower(key);
    const me = this.app.myPower();
    const m = powerMatchup(foe.power, me.power);
    this.$("foe-power").innerHTML = `⚡ <span class="pw-long">Rival</span> <b>${formatPower(foe.power)}</b>`;
    this.$("my-power").innerHTML = `⚡ <span class="pw-long">Você</span> <b>${formatPower(me.power)}${me.incomplete ? "*" : ""}</b>`;
    this.$("power-match").innerHTML = m ? `<span class="pw pw-${m.tier}"><i>${m.icon}</i><em>${m.label}</em></span>` : "";
    strip.title = this.powerTip(foe, me, m);
  }

  // ==================== CAMPANHA ====================

  /** Toast com retrato (desafio liberado / secreto revelado). */
  portraitToast(who, html, kind = "good", opts = {}) {
    const box = this.$("toasts");
    if (!box) return null;
    const el = document.createElement("div");
    el.className = `toast toast-portrait ${kind}`;
    const face = opts.pose ? poseHTML(who, "win", 100) : portraitHTML(who, { size: "toast", silhouette: opts.silhouette });
    el.innerHTML = `${face}<span class="toast-text">${html}</span>`;
    if (opts.pose && opts.silhouette) el.querySelector(".pose-box")?.classList.add("sil");
    box.appendChild(el);
    setTimeout(() => {
      el.style.transition = "opacity 0.3s";
      el.style.opacity = "0";
      setTimeout(() => el.remove(), 320);
    }, opts.ms || 3400);
    return el;
  }

  /** Um desafio abriu (próximo nível, duelista novo na faixa de dificuldade ou Torneio Infinito). */
  challengeUnlocked(key) {
    const i = getDuelistInfo(key);
    sound.playLevelUnlock?.();
    const what = i.infinite ? `${escapeHtml(i.title)} liberado!` : `<b>${escapeHtml(i.name)}</b> quer duelar! ${escapeHtml(i.label)} liberado.`;
    this.portraitToast(i, what);
  }

  /** Secreto revelado: silhueta → cor (GSAP com fallback CSS) + som próprio. */
  secretRevealed(slug) {
    const i = challengeInfo(challengeKey(slug, 1));
    sound.playSecretReveal?.();
    // pose de vitória (100×100) saindo da silhueta; sem pose cai no rosto neutro
    const withPose = hasPose(i.portrait, "win");
    const el = this.portraitToast(i, `Duelista secreto revelado: <b>${escapeHtml(i.name)}</b>!<br><small>${escapeHtml(i.title)}</small>`, "secret", { silhouette: true, ms: 4600, pose: withPose });
    const pt = el?.querySelector(withPose ? ".pose-box" : ".portrait");
    if (!pt) return;
    const unveil = () => {
      if (withPose) pt.classList.remove("sil");
      else setPortrait(pt, i, { size: "toast", mood: "happy" });
    };
    const g = gsap();
    if (g && !this.app.reducedMotion()) {
      g.fromTo(el, { scale: 0.9 }, { scale: 1, duration: 0.35, ease: "back.out(2)", onComplete: () => settle(el, "transform") });
      setTimeout(() => {
        unveil();
        g.fromTo(pt, { filter: "brightness(3) grayscale(1)" }, { filter: "brightness(1) grayscale(0)", duration: 0.6, ease: "power2.out", onComplete: () => settle(pt, "filter") });
      }, 500);
    } else {
      setTimeout(unveil, 400);
    }
    if (this.activeTab === "duel") this.renderCampaign();
  }

  /** Taxa recente do desafio: { wins, games, risky } */
  rateOf(key) {
    const s = this.app.save;
    const r = challengeWinRate(s.challengeRecord, key, s.beaten);
    return { ...r, risky: r.games > 0 && r.rate < LOW_RATE };
  }

  /** Recompensa única da 1ª vitória (relíquia, slot, bônus do nível). */
  firstClearText(key) {
    const p = parseKey(key);
    const out = [];
    const relic = RELIC_REWARDS[key];
    if (relic) out.push(`${RELICS[relic].icon} ${RELICS[relic].name}`);
    const slot = RELIC_SLOT_KEYS.indexOf(key);
    if (slot >= 0) out.push(`slot de Relíquia ${slot + 1}`);
    const fc = LEVEL_FIRST_CLEAR[p?.level || 0];
    if (fc?.dpMult) out.push(`+${formatNum(Math.round(fc.dpMult * getDuelistInfo(key).reward))} DP`);
    if (fc?.fragments) out.push(`+${fc.fragments} Fragmento(s)`);
    return out.join(" · ");
  }

  // ==================== ABA DUELO: cabeçalho do rival + níveis + roleta + lista rápida ====================

  /** Estado de um duelista para o seletor: revelado, nível, desafio-alvo (o que o clique abre), aberto/vencido. */
  duelistState(d) {
    const s = this.app.save;
    const cur = s.challenge;
    const curP = parseKey(cur) || {};
    if (!isRevealed(s, d.slug)) return { d, revealed: false, open: false, lv: 0, target: null, cond: conditionText(d.unlock, s) };
    const keys = Array.from({ length: MAX_LEVEL }, (_, n) => challengeKey(d.slug, n + 1));
    const openKeys = keys.filter((k) => isOpen(s, k));
    const isCur = curP.slug === d.slug;
    const target = isCur ? cur : openKeys[openKeys.length - 1] || null;
    const lv = levelOf(s, d.slug);
    const fresh = keys.some((k) => isOpen(s, k) && !isBeaten(s, k));
    let hint = "";
    if (!target) {
      const g = gateExample(keys[0]);
      hint = g ? `Libera ao vencer ${getDuelistInfo(g).name} (${getDuelistInfo(g).label})` : "Bloqueado";
    }
    return { d, revealed: true, open: Boolean(target), lv, target, isCur, fresh, hint };
  }

  /** Itens da roleta: a escada (ordem de dificuldade) + o Torneio Infinito no fim. */
  pickerItems() {
    const s = this.app.save;
    const items = ROSTER.map((d) => ({ kind: "duelist", slug: d.slug, ...this.duelistState(d) }));
    const curP = parseKey(s.challenge) || {};
    const infOpen = infiniteUnlocked(s);
    items.push({
      kind: "infinite",
      slug: "inf",
      revealed: true,
      open: infOpen,
      isCur: Boolean(curP.infinite),
      target: infOpen ? (curP.infinite ? s.challenge : infiniteKey(infiniteBest(s) + 1)) : null,
      hint: `Leve os ${BASE_DUELISTS.length} duelistas base ao Nv ${MAX_LEVEL} (${baseAtLevel(s, MAX_LEVEL)}/${BASE_DUELISTS.length})`,
    });
    return items;
  }

  renderCampaign() {
    const s = this.app.save;
    const revealedN = BASE_DUELISTS.length + SECRET_DUELISTS.filter((d) => isRevealed(s, d.slug)).length;
    const maxed = ROSTER.filter((d) => isRevealed(s, d.slug) && levelOf(s, d.slug) >= MAX_LEVEL).length;
    this.$("campaign-count").textContent = `${revealedN}/${ROSTER.length} · Nv ${MAX_LEVEL}: ${maxed}`;
    this.items = this.pickerItems();
    // A pré-visualização (viewKey + foco da roleta) é do jogador: vitória/derrota/refresh NÃO a movem.
    // Só começa no desafio atual (1ª vez) ou quando um duelo novo é escolhido (followDuel).
    if (!this.viewKey || !parseKey(this.viewKey)) this.followDuel(true);
    if (this.carIdx == null || this.carIdx >= this.items.length) this.carIdx = Math.max(0, this.items.findIndex((it) => it.isCur));
    this.renderFocus(this.viewKey);
    this.renderCarousel();
    this.renderDrops(this.viewKey);
    if (!this.$("all-panel").classList.contains("hidden")) this.renderAllGrid();
  }

  /** Leva a pré-visualização (header + roleta) para o duelo em curso. Chamado ao iniciar um duelo escolhido. */
  followDuel(silent = false) {
    this.viewKey = this.app.save.challenge;
    this.items = this.pickerItems(); // isCur muda com o duelo novo
    const i = this.items.findIndex((it) => it.isCur);
    this.carIdx = Math.max(0, i);
    if (!silent) this.renderCampaign();
  }

  /** Pré-visualiza um desafio (nível/duelista) no header e nos drops, sem trocar a luta. */
  previewKey(key) {
    if (!parseKey(key)) return;
    this.viewKey = key;
    sound.playUiClick();
    this.renderFocus(key);
    this.renderDrops(key);
    this.renderCaption();
  }

  /** Foca um duelista na roleta (clique/setas/lista rápida) e mostra o desafio dele no header. */
  viewItem(idx) {
    const it = this.items?.[idx];
    if (!it) return;
    this.carIdx = idx;
    this.positionCarousel();
    let key;
    if (it.kind === "infinite") key = it.target || infiniteKey(1);
    else key = it.target || challengeKey(it.slug, 1);
    this.viewKey = key;
    this.renderFocus(key);
    this.renderDrops(key);
  }

  // ---------- cabeçalho do oponente ----------

  /** Vitórias/derrotas contra um duelista (soma dos 5 níveis) e no desafio. */
  recordVs(slug, key) {
    const rec = this.app.save.challengeRecord || {};
    let w = 0;
    let l = 0;
    if (slug === "inf") {
      for (const [k, v] of Object.entries(rec)) if (k.startsWith("inf:")) (w += v.w), (l += v.l);
    } else for (let n = 1; n <= MAX_LEVEL; n++) {
      const v = rec[challengeKey(slug, n)];
      if (v) (w += v.w), (l += v.l);
    }
    const here = rec[key] || { w: 0, l: 0, recent: [] };
    return { w, l, here };
  }

  /** Bloco grande de PODER do rival vs seu deck (número, rótulo, cor, ícone; tooltip com a fórmula). */
  powerBlock(foe, me, stakes = "") {
    const m = powerMatchup(foe.power, me?.power);
    const tip = escapeHtml(this.powerTip(foe, me, m));
    return `<div class="fc-power${m ? ` pw-${m.tier}` : ""}" title="${tip}" data-stakes="${escapeHtml(stakes).replace(/\n/g, "&#10;")}">
        <span class="fc-power-label">Poder</span>
        <b class="fc-power-n">⚡${formatPower(foe.power)}</b>
        <span class="fc-power-tier">${m ? `${m.icon} ${m.label}` : "—"}</span>
        <span class="fc-power-me">você ${formatPower(me?.power || 0)}${me?.incomplete ? "*" : ""}</span>
      </div>`;
  }

  /** Dica de como liberar um nível bloqueado. */
  lockHint(key) {
    const s = this.app.save;
    const p = parseKey(key);
    if (!p || p.infinite) return "Bloqueado";
    if (!isRevealed(s, p.slug)) return "Duelista secreto";
    if (p.level > 1 && !isBeaten(s, challengeKey(p.slug, p.level - 1))) return `Vença o Nv ${p.level - 1} primeiro`;
    const g = gateExample(key);
    return g ? `Vença ${getDuelistInfo(g).name} (${getDuelistInfo(g).label})` : "Bloqueado";
  }

  /** Seletor de nível: 5 fichas (bloqueado 🔒 / liberado / vencido ✓ / atual), tamanho fixo. */
  levelChips(info, key) {
    const s = this.app.save;
    const mine = this.app.myPower();
    if (info.infinite) {
      const best = infiniteBest(s);
      const n = info.infinite;
      const prev = n > 1 ? infiniteKey(n - 1) : null;
      const next = n <= best ? infiniteKey(n + 1) : null;
      return `<div class="lv-chips inf" role="group" aria-label="Torneio Infinito">
          <button class="lv-step" ${prev ? `data-key="${prev}"` : "disabled"} aria-label="Torneio anterior">◀</button>
          <span class="lv-inf"><b>Torneio ${n}</b><small>recorde ${best}</small></span>
          <button class="lv-step" ${next ? `data-key="${next}"` : "disabled"} aria-label="Próximo torneio" title="${next ? "" : "Vença este para liberar o próximo"}">▶</button>
        </div>`;
    }
    const chips = Array.from({ length: MAX_LEVEL }, (_, i) => {
      const n = i + 1;
      const k = challengeKey(info.slug, n);
      const open = isOpen(s, k);
      const beaten = isBeaten(s, k);
      const cur = k === key; // o que o header mostra (pré-visualização)
      const dueling = k === s.challenge; // a luta em curso
      const ci = getDuelistInfo(k);
      const fp = this.app.foePower(k);
      const pm = powerMatchup(fp.power, mine.power);
      const st = `${beaten ? "beaten" : open ? "open" : "locked"}${cur ? " current" : ""}${dueling ? " dueling" : ""}`;
      const status = dueling ? "duelando agora" : beaten ? "vencido" : open ? "liberado" : `bloqueado — ${this.lockHint(k)}`;
      const tip = `Nv ${n}: ${status}\n⚡ Poder ${formatPower(fp.power)}${pm ? ` (${pm.label})` : ""}\nVitória +${formatNum(ci.reward)} DP · Derrota −${formatNum(lossPenalty(ci.reward))} DP`;
      const mark = dueling ? "⚔" : beaten ? "✓" : open ? "★" : "🔒";
      return `<button class="lv-chip ${st}${pm ? ` pw-${pm.tier}` : ""}" data-key="${k}" title="${escapeHtml(tip)}" aria-label="${escapeHtml(tip.replace(/\n/g, " · "))}"${cur ? ` aria-current="true"` : ""}>
          <span class="lv-n">Nv ${n}</span><span class="lv-mark" aria-hidden="true">${mark}</span>
        </button>`;
    }).join("");
    return `<div class="lv-chips" role="group" aria-label="Níveis de ${escapeHtml(info.name)}">${chips}</div>`;
  }

  /** Cabeçalho fixo do rival atual: ROSTO (nunca pose), nome/título/nível, PODER, prêmio/perda, histórico só dele, níveis. */
  renderFocus(key) {
    const s = this.app.save;
    const pk = parseKey(key);
    if (pk && !pk.infinite && !isRevealed(s, pk.slug)) return this.renderSecretFocus(pk.slug);
    const i = getDuelistInfo(key);
    const foe = this.app.foePower(key);
    const me = this.app.myPower();
    const pen = lossPenalty(i.reward);
    const beaten = isBeaten(s, key);
    const rate = this.rateOf(key);
    const slug = i.infinite ? "inf" : i.slug;
    const rv = this.recordVs(slug, key);
    const tot = rv.w + rv.l;
    const pct = tot ? Math.round((rv.w / tot) * 100) : null;
    const recent = rv.here.recent || [];
    const dots = Array.from({ length: 10 }, (_, n) => {
      const x = recent[recent.length - 10 + n];
      return `<i class="rd ${x === 1 ? "w" : x === 0 ? "l" : ""}"></i>`;
    }).join("");
    const open = isOpen(s, key);
    const dueling = key === s.challenge;
    const goBtn = dueling
      ? `<button class="btn fc-go" disabled>⚔ Duelando agora</button>`
      : open
        ? `<button class="btn primary fc-go" data-go="${key}" title="Troca a luta para este desafio (a batalha atual é reiniciada)">⚔ Desafiar${i.infinite ? "" : ` Nv ${i.level}`}</button>`
        : `<button class="btn fc-go" disabled title="${escapeHtml(this.lockHint(key))}">🔒 Bloqueado</button>`;
    const who = i.infinite ? { portrait: null, monogram: "∞", color: "#ffcf4a", name: "Torneio Infinito" } : i;
    const lvTxt = i.infinite ? `vs ${escapeHtml(i.name)}` : `Nv ${i.level}<small>/${MAX_LEVEL}</small>`;
    const card = this.$("foe-card");
    card.style.setProperty("--foe-color", i.color);
    card.innerHTML = `
      <div class="fc-face">${portraitHTML(who, { size: "lg" })}</div>
      <div class="fc-main">
        <div class="fc-name-row"><span class="fc-name">${escapeHtml(i.infinite ? "Torneio Infinito" : i.name)}</span><span class="fc-lv">${lvTxt}</span></div>
        <div class="fc-title">${escapeHtml(i.title)}</div>
        <div class="fc-stakes">
          <span class="fc-win" title="DP por vitória">Vitória <b>+${formatNum(i.reward)}</b> DP</span>
          <span class="fc-loss" title="Derrota custa 20% do prêmio (mín. 10, nunca abaixo de 0)">Derrota <b>−${formatNum(pen)}</b> DP</span>
        </div>
        <div class="fc-record" title="Seu histórico contra ${escapeHtml(i.name)} (todos os níveis) e neste desafio (últimos 10)">
          <span class="fc-vs">Contra ${escapeHtml(i.infinite ? "o Torneio" : i.name.split(" ")[0])}: <b class="w">${rv.w}V</b> <b class="l">${rv.l}D</b>${pct != null ? ` <em>${pct}%</em>` : ""}</span>
          <span class="fc-here${rate.risky ? " risky" : ""}"><span class="rdots" aria-hidden="true">${dots}</span>${rate.games ? `${rate.wins}/${rate.games}${rate.risky ? " ⚠" : ""}` : beaten ? "vencido" : "1º duelo"}</span>
        </div>
      </div>
      ${this.powerBlock(foe, me, `Vitória +${formatNum(i.reward)} DP\nDerrota −${formatNum(pen)} DP`)}
      <div class="fc-foot">
        ${this.levelChips(i, key)}
        <span class="fc-gobox">${goBtn}${open || dueling ? "" : `<small class="fc-lockhint">${escapeHtml(this.lockHint(key))}</small>`}</span>
      </div>`;
  }

  /** Duelista secreto ainda não revelado: silhueta + condição (sem vazar nome/arte). */
  renderSecretFocus(slug) {
    const s = this.app.save;
    const d = ROSTER.find((x) => x.slug === slug);
    const card = this.$("foe-card");
    card.style.setProperty("--foe-color", "#5a5478");
    card.innerHTML = `
      <div class="fc-face">${portraitHTML(challengeInfo(challengeKey(slug, 1)), { size: "lg", silhouette: true })}</div>
      <div class="fc-main">
        <div class="fc-name-row"><span class="fc-name">???</span><span class="fc-lv">secreto</span></div>
        <div class="fc-title">Duelista secreto</div>
        <div class="fc-stakes"><span class="cap-cond">🔒 ${escapeHtml(conditionText(d?.unlock, s))}</span></div>
      </div>
      <div class="fc-foot"><span class="fc-gobox"><button class="btn fc-go" disabled>🔒 Bloqueado</button></span></div>`;
  }

  async clearBag() {
    const ok = await this.app.modals.confirm({ title: "Esvaziar a bolsa", message: "As cartas continuam na sua coleção; só o registro da bolsa de drops zera.", okLabel: "Esvaziar", danger: true });
    if (!ok) return;
    this.app.save.dropBag = { since: Date.now(), cards: {} };
    this.app.persist();
    this.renderBag();
  }

  /** Clique numa carta da bolsa / do popup: Inspetor só de leitura (sem pôr no deck), na cópia comum que cai. */
  inspectTile(e) {
    const t = e.target.closest(".dt[data-id]");
    if (t) this.app.collection.inspect(t.dataset.id, { reveal: true, mode: "view", foil: false }); // a carta que cai nunca é foil
  }

  /** Chance legível: 0,05% … 12% */
  dropPct(p) {
    return `${(p < 1 ? p.toFixed(2) : p < 10 ? p.toFixed(1) : Math.round(p)).toString().replace(".", ",")}%`;
  }

  /** Miniatura de carta com moldura de raridade, tag SR/UR… e (opcional) quantidade; a dica mostra nome e chance. */
  /** Carta que cai do duelista: sempre a cópia comum (foil só sai de booster/sorteio). */
  dropTile(c, { tip, qty, owned = true, isNew = false } = {}) {
    const r = RARITY[c.rarity];
    return `<div class="dt r-${c.rarity}${owned ? "" : " unowned"}" tabindex="0" role="button" data-id="${c.id}" data-tip="${escapeHtml(tip || c.name)}" aria-label="${escapeHtml(tip || c.name)}">
      <div class="dt-art rf rar-${c.rarity}"><img class="card-sprite" src="${this.app.cardImg(c)}" alt="" draggable="false" /></div>
      <span class="dt-tag">${rarityIcon(c.rarity, r.label)}</span>${qty ? `<span class="dt-qty">×${qty}</span>` : ""}${isNew ? '<span class="dt-new">NOVA</span>' : ""}
    </div>`;
  }

  /** Bolsa de drops (aba Duelo): o que caiu dos duelistas desde o último esvaziar, da mais rara para a mais comum. */
  renderBag() {
    const box = this.$("drops-panel");
    if (!box) return;
    const s = this.app.save;
    const byId = this.app.cardDb.byId;
    const items = Object.entries(s.dropBag?.cards || {})
      .map(([id, n]) => ({ c: byId.get(id), n }))
      .filter((x) => x.c)
      .sort((a, b) => b.c.rarityInfo.order - a.c.rarityInfo.order || b.c.power - a.c.power || a.c.id.localeCompare(b.c.id));
    const total = items.reduce((n, x) => n + x.n, 0);
    const mins = Math.max(0, Math.round((Date.now() - (s.dropBag?.since || Date.now())) / 60000));
    const since = mins >= 120 ? `${Math.floor(mins / 60)} h` : `${mins} min`;
    const byRar = RARITY_ORDER.slice().reverse().map((r) => [r, items.filter((x) => x.c.rarity === r).reduce((n, x) => n + x.n, 0)]).filter(([, n]) => n);
    box.innerHTML = `
      <div class="drops-head"><b>🎒 Bolsa de drops</b>
        <span class="bag-sum">${total ? `${total} carta${total > 1 ? "s" : ""} em ${since}` : "vazia"}${byRar.map(([r, n]) => ` <span class="bag-r" title="${RARITY[r].label}">${rarityIcon(r, RARITY[r].label)}<b>${n}</b></span>`).join("")}</span>
        <span class="bag-actions"><button class="btn small" id="bag-open">📋 Drops do duelista</button><button class="btn small" id="bag-clear"${total ? "" : " disabled"}>Esvaziar</button></span></div>
      ${total ? `<div class="bag-grid">${items.map((x) => this.dropTile(x.c, { qty: x.n, tip: `${x.c.name} — ${RARITY[x.c.rarity].label}${x.n > 1 ? ` ×${x.n}` : ""}` })).join("")}</div>` : `<p class="drops-empty">Vença duelos para encher a bolsa: tudo que os duelistas soltarem aparece aqui, ordenado por raridade.</p>`}`;
  }

  /** Popup com a lista de drops do desafio visualizado e a chance de cada carta (no passar do mouse). */
  openDropsModal(key = this.viewKey) {
    const s = this.app.save;
    const pk = parseKey(key);
    const body = this.$("drops-modal-body");
    if (pk && !pk.infinite && !isRevealed(s, pk.slug)) {
      body.innerHTML = `<h3 id="drops-modal-title">Drops</h3><p class="drops-empty">Revele este duelista para ver o que ele solta.</p>`;
    } else {
      const i = getDuelistInfo(key);
      const first = isBeaten(s, key) ? "" : this.firstClearText(key);
      const byId = this.app.cardDb.byId;
      const table = getDropTable(key)
        .map((d) => ({ ...d, c: byId.get(d.id) }))
        .filter((d) => d.c)
        .sort((a, b) => b.c.rarityInfo.order - a.c.rarityInfo.order || b.p - a.p);
      const sum = table.reduce((n, d) => n + d.p, 0);
      const groups = RARITY_ORDER.slice().reverse().map((r) => [r, table.filter((d) => d.c.rarity === r)]).filter(([, l]) => l.length);
      body.innerHTML = `
        <h3 id="drops-modal-title">Drops · ${escapeHtml(i.infinite ? "Torneio Infinito" : i.name)} <small>${escapeHtml(i.label)}</small></h3>
        <ul class="drops-list">
          <li><span class="dr-ico">🪙</span><span>Vitória: <b>+${formatNum(i.reward)} DP</b></span></li>
          ${first ? `<li class="first"><span class="dr-ico">🏆</span><span>1ª vitória: ${escapeHtml(first)}</span></li>` : ""}
          ${table.length ? `<li><span class="dr-ico">🃏</span><span>≈ <b>${(sum / 100).toFixed(2).replace(".", ",")}</b> carta(s) por vitória</span></li>` : ""}
        </ul>
        ${groups.length
          ? groups.map(([r, l]) => `<div class="dg"><div class="dg-head">${rarityIcon(r, RARITY[r].label)} ${RARITY[r].label} <span class="muted">(${l.length})</span></div>
              <div class="bag-grid">${l.map((d) => this.dropTile(d.c, { owned: (s.collection[d.id] || 0) > 0, tip: `${d.c.name} — ${this.dropPct(d.p)} por vitória${(s.collection[d.id] || 0) ? "" : " · você ainda não tem"}` })).join("")}</div></div>`).join("")
          : `<p class="drops-empty">Este desafio não solta cartas.</p>`}
        <p class="muted dg-note">Passe o mouse (ou toque) numa carta para ver a chance. Cada carta rola sozinha a cada vitória; cartas apagadas ainda não estão na sua coleção.</p>`;
    }
    this.openModal(this.$("drops-modal"));
  }

  /** Mantido por compatibilidade: a aba Duelo mostra a bolsa; a lista do duelista vem no popup. */
  renderDrops() {
    this.renderBag();
  }

  // ---------- roleta de retratos ----------

  bindPicker(pick) {
    const track = this.$("car-track");
    const vp = this.$("car-viewport");
    this.$("car-prev").addEventListener("click", () => this.moveCarousel(-1));
    this.$("car-next").addEventListener("click", () => this.moveCarousel(1));
    this.$("carousel").addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") (e.preventDefault(), this.moveCarousel(-1));
      else if (e.key === "ArrowRight") (e.preventDefault(), this.moveCarousel(1));
      else if (e.key === "Home") (e.preventDefault(), this.moveCarousel(-999));
      else if (e.key === "End") (e.preventDefault(), this.moveCarousel(999));
      else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        const k = this.viewKey;
        if (k && isOpen(this.app.save, k) && k !== this.app.save.challenge) this.app.challenge(k);
      }
    });
    track.addEventListener("click", (e) => {
      if (this.dragged) return;
      const btn = e.target.closest(".car-item");
      if (!btn) return;
      const idx = Number(btn.dataset.idx);
      if (idx !== this.carIdx) this.focusCarousel(idx);
    });
    this.$("car-caption").addEventListener("click", pick);
    // arrastar / swipe (mouse e toque)
    let x0 = null;
    let moved = 0;
    vp.addEventListener("pointerdown", (e) => {
      x0 = e.clientX;
      moved = 0;
      this.dragged = false;
    });
    vp.addEventListener("pointermove", (e) => {
      if (x0 == null) return;
      moved = e.clientX - x0;
      if (Math.abs(moved) > 6) {
        this.dragged = true;
        track.style.transition = "none";
        track.style.transform = `translateX(${this.carOffset() + moved}px)`;
      }
    });
    const end = () => {
      if (x0 == null) return;
      x0 = null;
      track.style.transition = "";
      if (this.dragged) {
        const step = Math.round(-moved / this.carSlot());
        if (step) this.moveCarousel(step);
        else this.positionCarousel();
        setTimeout(() => (this.dragged = false), 0);
      }
    };
    vp.addEventListener("pointerup", end);
    vp.addEventListener("pointercancel", end);
    vp.addEventListener("pointerleave", end);
    window.addEventListener("resize", () => this.positionCarousel());
    if (window.ResizeObserver) new ResizeObserver(() => this.positionCarousel()).observe(vp);
    // lista rápida
    this.$("btn-all-duelists").addEventListener("click", () => this.toggleAllPanel());
    this.$("all-panel").addEventListener("click", (e) => {
      if (e.target.closest("[data-close]")) return this.toggleAllPanel(false);
      const f = e.target.closest("[data-filter]");
      if (f) {
        this.allFilter = f.dataset.filter;
        sound.playUiClick();
        return this.renderAllGrid();
      }
      const t = e.target.closest(".all-tile[data-slug]");
      if (t) {
        this.toggleAllPanel(false);
        const idx = this.items.findIndex((it) => it.slug === t.dataset.slug);
        if (idx >= 0) this.viewItem(idx);
      }
    });
    this.$("all-search").addEventListener("input", () => this.renderAllGrid());
    this.$("all-search").addEventListener("keydown", (e) => {
      if (e.key === "Escape") this.toggleAllPanel(false);
    });
  }

  /** Largura real de um item da roleta (CSS decide: 60 px desktop, 52 px celular). */
  carSlot() {
    return this.$("car-track").firstElementChild?.offsetWidth || 60;
  }

  carOffset() {
    const vp = this.$("car-viewport");
    return Math.round(vp.clientWidth / 2 - (this.carIdx + 0.5) * this.carSlot());
  }

  positionCarousel() {
    const track = this.$("car-track");
    if (!track || !this.items) return;
    track.style.transform = `translateX(${this.carOffset()}px)`;
    track.querySelectorAll(".car-item").forEach((el) => {
      const dist = Math.abs(Number(el.dataset.idx) - this.carIdx);
      el.classList.toggle("is-focus", dist === 0);
      el.classList.toggle("near", dist === 1);
      el.setAttribute("aria-selected", String(dist === 0));
      el.tabIndex = -1;
    });
    this.renderCaption();
  }

  moveCarousel(delta) {
    if (!this.items) return;
    this.focusCarousel(Math.max(0, Math.min(this.items.length - 1, this.carIdx + delta)));
  }

  focusCarousel(idx) {
    if (idx === this.carIdx) return;
    sound.playUiClick();
    this.viewItem(idx);
  }

  renderCarousel() {
    const track = this.$("car-track");
    track.innerHTML = this.items
      .map((it, idx) => {
        let face;
        let badge = "";
        let label;
        if (it.kind === "infinite") {
          face = portraitHTML({ portrait: null, monogram: "∞", color: it.open ? "#ffcf4a" : "#8a7a50", name: "Torneio Infinito" }, { size: "md" });
          label = "Torneio Infinito";
          if (!it.open) badge = `<span class="car-lock" aria-hidden="true">🔒</span>`;
        } else if (!it.revealed) {
          face = portraitHTML(challengeInfo(challengeKey(it.slug, 1)), { size: "md", silhouette: true });
          label = "Duelista secreto";
          badge = `<span class="car-q" aria-hidden="true">???</span>`;
        } else {
          face = portraitHTML(challengeInfo(challengeKey(it.slug, 1)), { size: "md" });
          label = it.d.name;
          badge = it.open ? `<span class="car-lv${it.lv >= MAX_LEVEL ? " max" : ""}">${it.lv}/${MAX_LEVEL}</span>` : `<span class="car-lock" aria-hidden="true">🔒</span>`;
          if (it.fresh && !it.isCur) badge += `<span class="car-new" aria-hidden="true"></span>`;
        }
        const cls = ["car-item", it.isCur ? "is-cur" : "", it.open ? "" : "locked", !it.revealed ? "secret" : "", it.kind === "infinite" ? "inf" : ""].filter(Boolean).join(" ");
        const color = it.kind === "infinite" ? "#ffcf4a" : it.d?.color || "#e6b84c";
        return `<button class="${cls}" data-idx="${idx}" role="option" style="--foe-color:${color}" aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}">${face}${badge}</button>`;
      })
      .join("");
    this.positionCarousel();
  }

  /** Legenda fixa sob a roleta: quem está em foco e o que o clique faz. */
  renderCaption() {
    const it = this.items?.[this.carIdx];
    const cap = this.$("car-caption");
    if (!it || !cap) return;
    const mine = this.app.myPower();
    let name;
    let meta;
    let action = "";
    if (it.kind === "infinite") {
      name = "Torneio Infinito";
      if (it.open) {
        const i = getDuelistInfo(it.target);
        meta = `${this.powerChip(this.app.foePower(it.target), mine)} · ${escapeHtml(i.title)} · recorde ${infiniteBest(this.app.save)}`;
      } else meta = escapeHtml(it.hint);
    } else if (!it.revealed) {
      name = "???";
      meta = `<span class="cap-cond">🔒 ${escapeHtml(it.cond)}</span>`;
    } else {
      name = escapeHtml(it.d.name);
      if (it.target) {
        const i = getDuelistInfo(it.target);
        const rv = this.recordVs(it.slug, it.target);
        meta = `${this.powerChip(this.app.foePower(it.target), mine)} · Nv ${it.lv}/${MAX_LEVEL} · ${rv.w}V ${rv.l}D · +${formatNum(i.reward)} DP`;
      } else meta = `<span class="cap-cond">🔒 ${escapeHtml(it.hint)}</span>`;
    }
    if (it.isCur) action = `<span class="cap-now">Duelando</span>`;
    cap.innerHTML = `<div class="cap-text"><b class="cap-name">${name}</b><span class="cap-meta">${meta}</span></div>${action}`;
  }

  // ---------- lista rápida (dropdown em grade) ----------

  toggleAllPanel(force) {
    const panel = this.$("all-panel");
    const open = force ?? panel.classList.contains("hidden");
    panel.classList.toggle("hidden", !open);
    this.$("btn-all-duelists").setAttribute("aria-expanded", String(open));
    if (open) {
      sound.playUiClick();
      this.renderAllGrid();
      this.$("all-search").focus({ preventScroll: true });
    } else {
      sound.playUiBack();
      this.$("btn-all-duelists").focus({ preventScroll: true });
    }
  }

  renderAllGrid() {
    const q = this.$("all-search").value.trim().toLowerCase();
    const f = this.allFilter || "all";
    this.$("all-panel").querySelectorAll("[data-filter]").forEach((b) => b.classList.toggle("on", b.dataset.filter === f));
    const items = (this.items || this.pickerItems()).filter((it) => {
      if (f === "open" && !it.target) return false;
      if (f === "fresh" && !it.fresh) return false;
      if (f === "beaten" && !(it.lv > 0)) return false;
      if (f === "secret" && !(it.d?.secret)) return false;
      if (q) {
        const nm = it.kind === "infinite" ? "torneio infinito" : it.revealed ? it.d.name.toLowerCase() : "???";
        if (!nm.includes(q)) return false;
      }
      return true;
    });
    const mine = this.app.myPower();
    this.$("all-grid").innerHTML = items.length
      ? items
          .map((it) => {
            const key = it.target;
            let face;
            let name;
            let meta;
            if (it.kind === "infinite") {
              face = portraitHTML({ portrait: null, monogram: "∞", color: "#ffcf4a", name: "Torneio Infinito" }, { size: "sm" });
              name = "Torneio Infinito";
              meta = it.open ? `recorde ${infiniteBest(this.app.save)}` : escapeHtml(it.hint);
            } else if (!it.revealed) {
              face = portraitHTML(challengeInfo(challengeKey(it.slug, 1)), { size: "sm", silhouette: true });
              name = "???";
              meta = escapeHtml(it.cond);
            } else {
              face = portraitHTML(challengeInfo(challengeKey(it.slug, 1)), { size: "sm" });
              name = escapeHtml(it.d.name);
              meta = key ? `${this.powerChip(this.app.foePower(key), mine, { word: false })} · Nv ${it.lv}/${MAX_LEVEL}` : escapeHtml(it.hint);
            }
            const st = it.isCur ? " is-cur" : key ? "" : " locked";
            const color = it.kind === "infinite" ? "#ffcf4a" : it.d?.color || "#e6b84c";
            return `<button class="all-tile${st}${it.fresh ? " fresh" : ""}" data-slug="${it.slug}" style="--foe-color:${color}" title="${escapeHtml(it.revealed ? "" : it.cond || "")}">
                ${face}<span class="all-text"><span class="all-name">${name}</span><span class="all-meta">${meta}</span></span>
              </button>`;
          })
          .join("")
      : `<p class="all-empty">Nenhum duelista com esse filtro.</p>`;
  }

  // ==================== PERFIL (estatísticas globais; modal da conta) ====================

  renderProfile() {
    const s = this.app.save;
    const box = this.$("profile-body");
    if (!box) return;
    const games = s.totalWins + s.totalLosses;
    const rate = games ? Math.round((s.totalWins / games) * 100) : 0;
    const revealed = BASE_DUELISTS.length + SECRET_DUELISTS.filter((d) => isRevealed(s, d.slug)).length;
    const beatenN = Object.keys(s.beaten || {}).filter((k) => !k.startsWith("inf:")).length;
    const maxed = ROSTER.filter((d) => levelOf(s, d.slug) >= MAX_LEVEL).length;
    const title = this.app.achievements?.activeTitle?.();
    const me = this.app.myPower();
    const relics = Object.keys(s.relics?.owned || {}).length;
    const items = [
      [`${formatNum(s.totalWins)}`, `Vitórias · ${formatNum(s.totalLosses)} derrotas (${rate}%)`],
      [`${s.winStreak}`, `Sequência · recorde ${s.bestStreak}`],
      [`${formatNum(s.dp)}`, "DP agora"],
      [`⚡${formatPower(me.power)}`, `Poder do deck${me.incomplete ? " (incompleto)" : ""}`],
      [`${revealed}/${ROSTER.length}`, `Duelistas desbloqueados · Nv ${MAX_LEVEL}: ${maxed}`],
      [`${beatenN}/${ROSTER.length * MAX_LEVEL}`, `Desafios vencidos · Infinito ${infiniteBest(s)}`],
      [`${formatNum(s.stats.kills)}`, "Monstros destruídos"],
      [`${formatNum(s.stats.packsOpened)}`, "Pacotes abertos"],
      [`${formatNum(s.stats.legendsPulled)}`, "UR/SEC tiradas"],
      [`${formatNum(s.stats.sold || 0)} / ${formatNum(s.stats.bought || 0)}`, "Cartas vendidas / compradas"],
      [`${Object.keys(s.collection).length}/${this.app.dexTotal}`, "Cartas no Fichário"],
      [`${relics}/7`, `Relíquias · ${s.relics?.fragments || 0} Fragmentos`],
    ];
    box.innerHTML = `
      <div class="prof-head">
        <span class="prof-title">${title ? `🎖️ ${escapeHtml(title)}` : `<span class="muted">Sem título — resgate na aba Troféus</span>`}</span>
      </div>
      <div class="stat-row prof-stats">${items.map(([v, l]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join("")}</div>`;
  }

  // ==================== TICKER (o registro longo do duelo saiu da aba Duelo) ====================

  log(ev) {
    if (!ev.text || QUIET_EVENTS.has(ev.type)) return;
    if (ev.type === "turn_start" || ev.type === "strike") return; // ticker só com o que importa
    if (ev.type === "relic_proc" && ["ring", "rod", "key", "puzzle", "scale"].includes(ev.relic)) return; // frequentes demais
    const tick = document.createElement("li");
    if (ev.type === "match_end") tick.className = ev.won ? "win" : "lose";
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
    this.$("set-motion").value = s.motion;
    this.$("set-gfx").value = s.gfx || "auto";
    this.$("save-code").value = "";
    this.setSaveError("");
    this.openModal(this.$("settings-modal"));
  }

  setSaveError(msg) {
    const el = this.$("save-error");
    el.textContent = msg;
    el.classList.toggle("hidden", !msg);
  }

  /** Atalhos para o ModalManager (app.modals), mantidos para os módulos que já chamam ui.openModal/closeModal. */
  openModal(modal, opts) {
    this.app.modals.open(modal, opts);
  }

  closeModal(modal) {
    this.app.modals.close(modal);
  }

  showOffline({ minutes, dp, key, rate, wins, games, estimated }, onCollect) {
    const modal = this.$("offline-modal");
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    const time = h ? `${h} h ${m} min` : `${m} min`;
    const d = getDuelistInfo(key);
    const pt = this.$("offline-portrait");
    setPortrait(pt, d, { size: "md", mood: rate < LOW_RATE ? "happy" : "worried" });
    pt.classList.remove("hidden");
    const pct = Math.round(rate * 100);
    const basis = estimated ? "estimada" : `${wins}/${games} recentes`;
    const perMin = offlineDpPerMin(d.reward, rate);
    this.$("offline-text").textContent =
      `Você ficou fora por ${time}. Você deixou o jogo contra ${d.name} (${d.label}): ~${pct}% de vitórias (${basis}). ` +
      (perMin > 0 ? `Seu deck rendeu cerca de ${perMin.toFixed(1)} DP/min.` : "As derrotas esperadas anularam os ganhos: nada rendeu.");
    const warn = this.$("offline-warn");
    warn.textContent = "Cuidado: escolha um oponente que você vence antes de sair.";
    warn.classList.toggle("hidden", rate >= LOW_RATE);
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
