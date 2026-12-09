/**
 * GameUI — casca do console: HUD (DP, Dex), velocidade/pausa/áudio, abas, campanha,
 * estatísticas, registro + ticker da arena, configurações/save e modal de ganhos offline.
 * Em tick de combate só toca no log/ticker; listas pesadas (Deck/Dex) ficam em collection.js.
 */

import { getDuelistInfo, powerMatchup, formatPower } from "./cardData.js";
import {
  ROSTER, MAX_LEVEL, BASE_DUELISTS, SECRET_DUELISTS, LEVEL_FIRST_CLEAR, challengeKey, infiniteKey, parseKey,
  isOpen, isBeaten, isRevealed, levelOf, infiniteUnlocked, infiniteBest, baseAtLevel, gateExample, conditionText, challengeInfo,
} from "./duelistsData.js";
import { RELICS, RELIC_REWARDS, RELIC_SLOT_KEYS } from "./relicsData.js";
import { portraitHTML, setPortrait, poseHTML, hasPose } from "./portraits.js";
import { exportSaveToBase64 } from "./storage.js";
import { sound } from "./sound.js";
import { LOW_RATE, lossPenalty, offlineDpPerMin, challengeWinRate } from "./economy.js";
import { countTo, formatNum, escapeHtml, toast, flyCoins, settle, popText } from "./fx.js";

const gsap = () => window.gsap || null;
const LOG_MAX = 80;
const LOG_CLASS = { turn_start: "turn", spell_cast: "spell", keyword: "kw" };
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
    this.$("btn-sfx").addEventListener("click", () => this.app.toggleSetting("sfxMuted"));
    this.$("btn-music").addEventListener("click", () => this.app.toggleSetting("musicMuted"));
    this.$("btn-settings").addEventListener("click", () => this.openSettings());
    this.$("auto-advance").addEventListener("change", (e) => {
      this.app.save.autoAdvance = e.target.checked;
      this.app.persist();
    });
    const pick = (e) => {
      const btn = e.target.closest("[data-key]");
      if (btn && !btn.disabled) this.app.challenge(btn.dataset.key);
    };
    this.$("campaign").addEventListener("click", pick);
    this.$("campaign-focus").addEventListener("click", pick);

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
      "Rival: stats base + bônus fixo do desafio por monstro + Equipamentos da IA. Você: Estrelas e Equipamentos incluídos.",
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
    // pose de vitória (100×100) saindo da silhueta; sem pose (Shay/Vagabond) cai no rosto neutro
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

  renderCampaign() {
    const s = this.app.save;
    const cur = s.challenge;
    const curP = parseKey(cur) || {};
    const revealedN = BASE_DUELISTS.length + SECRET_DUELISTS.filter((d) => isRevealed(s, d.slug)).length;
    const maxed = ROSTER.filter((d) => isRevealed(s, d.slug) && levelOf(s, d.slug) >= MAX_LEVEL).length;
    this.$("campaign-count").textContent = `Duelistas ${revealedN}/${ROSTER.length} · Nv ${MAX_LEVEL}: ${maxed}`;
    this.renderFocus(cur);

    const mine = this.app.myPower();
    const rows = [];
    for (const d of ROSTER) {
      if (!isRevealed(s, d.slug)) {
        const i = challengeInfo(challengeKey(d.slug, 1));
        rows.push(`
          <li class="duel-row secret" aria-disabled="true" title="${escapeHtml(conditionText(d.unlock, s))}">
            <div class="duel-main">${portraitHTML(i, { size: "sm", silhouette: true })}
              <span class="duel-text"><span class="duel-name">???</span><span class="duel-meta">${escapeHtml(conditionText(d.unlock, s))}</span></span>
            </div>
          </li>`);
        continue;
      }
      const lv = levelOf(s, d.slug);
      const keys = Array.from({ length: MAX_LEVEL }, (_, n) => challengeKey(d.slug, n + 1));
      const openKeys = keys.filter((k) => isOpen(s, k));
      const target = curP.slug === d.slug ? cur : openKeys[openKeys.length - 1];
      const i = getDuelistInfo(target || keys[0]);
      const isCur = curP.slug === d.slug;
      const nextOpen = keys.find((k) => !isBeaten(s, k) && isOpen(s, k));
      const nextLv = nextOpen ? parseKey(nextOpen).level : 0;
      const pips = keys
        .map((k, n) => {
          const beaten = isBeaten(s, k);
          const open = isOpen(s, k);
          const st = k === cur ? " current" : beaten ? " beaten" : open ? " open" : "";
          const fp = this.app.foePower(k);
          const pm = powerMatchup(fp.power, mine.power);
          const tip = `${beaten ? `Nv ${n + 1}: vencido` : open ? `Nv ${n + 1}: liberado` : `Nv ${n + 1}: bloqueado`} · ⚡ ${formatPower(fp.power)}${pm ? ` (${pm.label})` : ""}`;
          return `<button class="pip${st}" data-key="${k}" ${open ? "" : "disabled"} aria-label="${tip}" title="${tip}"></button>`;
        })
        .join("");
      let meta;
      let metaHtml = null;
      if (!target) {
        const g = gateExample(keys[0]);
        meta = g ? `Libera ao vencer ${getDuelistInfo(g).name} (${getDuelistInfo(g).label})` : "Bloqueado";
      } else {
        const r = this.rateOf(target);
        meta = `${i.label} · +${formatNum(i.reward)} DP${r.games ? ` · ${r.wins}/${r.games}` : ""}`;
        metaHtml = `${this.powerChip(this.app.foePower(target), mine)} · ${escapeHtml(meta)}`;
      }
      const r = target ? this.rateOf(target) : null;
      const up = nextLv > 1 && nextOpen !== cur ? `<button class="lvl-up" data-key="${nextOpen}" title="Desafiar o Nv ${nextLv}">▲ Nv ${nextLv}</button>` : "";
      rows.push(`
        <li class="duel-row${isCur ? " current" : ""}${target ? "" : " locked"}${d.secret ? " is-secret" : ""}" style="--foe-color:${d.color}">
          <button class="duel-main" ${target ? `data-key="${target}"` : "disabled"} aria-current="${isCur ? "step" : "false"}"
              title="${escapeHtml(target ? (isCur ? "Duelando agora" : `Desafiar ${i.name} (${i.label})`) + ` · Derrota: -${lossPenalty(i.reward)} DP` : meta)}">
            ${portraitHTML(i, { size: "sm" })}
            <span class="duel-text"><span class="duel-name">${escapeHtml(d.name)}${lv ? ` <span class="duel-lv">Nv ${lv}/${MAX_LEVEL}</span>` : ""}</span><span class="duel-meta">${metaHtml ?? escapeHtml(meta)}</span></span>
            ${r?.risky ? `<span class="stop-rate risky" title="Taxa de vitória baixa: escolha um oponente que você vence antes de sair">⚠</span>` : ""}
          </button>
          <div class="duel-side"><div class="pips" role="group" aria-label="Níveis de ${escapeHtml(d.name)}">${pips}</div>${up}</div>
        </li>`);
    }
    // Torneio Infinito (pós-jogo)
    if (infiniteUnlocked(s)) {
      const k = curP.infinite ? cur : infiniteKey(infiniteBest(s) + 1);
      const i = getDuelistInfo(k);
      rows.push(`
        <li class="duel-row infinite${curP.infinite ? " current" : ""}" style="--foe-color:#ffcf4a">
          <button class="duel-main" data-key="${k}" title="Torneio Infinito: os duelistas base no limite, mais fortes a cada vitória">
            ${portraitHTML({ portrait: null, monogram: "∞", color: "#ffcf4a", name: "Torneio Infinito" }, { size: "sm" })}
            <span class="duel-text"><span class="duel-name">Torneio Infinito ${parseKey(k).infinite}</span><span class="duel-meta">${this.powerChip(this.app.foePower(k), mine)} · vs ${escapeHtml(i.name)} · +${formatNum(i.reward)} DP · recorde ${infiniteBest(s)}</span></span>
          </button>
        </li>`);
    } else {
      rows.push(`
        <li class="duel-row infinite locked" aria-disabled="true">
          <div class="duel-main">${portraitHTML({ portrait: null, monogram: "∞", color: "#8a7a50", name: "Torneio Infinito" }, { size: "sm" })}
            <span class="duel-text"><span class="duel-name">Torneio Infinito</span><span class="duel-meta">Leve os ${BASE_DUELISTS.length} duelistas base ao Nv ${MAX_LEVEL} (${baseAtLevel(s, MAX_LEVEL)}/${BASE_DUELISTS.length})</span></span>
          </div>
        </li>`);
    }
    const list = this.$("campaign");
    const scroll = list.scrollTop;
    list.innerHTML = rows.join("");
    list.scrollTop = scroll;
    const curRow = list.querySelector(".duel-row.current");
    if (curRow && (curRow.offsetTop < list.scrollTop || curRow.offsetTop + curRow.offsetHeight > list.scrollTop + list.clientHeight)) {
      list.scrollTop = curRow.offsetTop - list.clientHeight / 2 + curRow.offsetHeight / 2;
    }
    this.renderStats();
  }

  /** Cartão fixo do desafio atual: retrato grande, níveis, prêmio/penalidade, taxa e próximo passo. */
  renderFocus(key) {
    const s = this.app.save;
    const i = getDuelistInfo(key);
    const p = parseKey(key) || {};
    const r = this.rateOf(key);
    const beaten = isBeaten(s, key);
    const pen = lossPenalty(i.reward);
    let pips = "";
    let next = "";
    if (!p.infinite) {
      const lv = levelOf(s, i.slug);
      pips = Array.from({ length: MAX_LEVEL }, (_, n) => {
        const k = challengeKey(i.slug, n + 1);
        const st = k === key ? " current" : isBeaten(s, k) ? " beaten" : isOpen(s, k) ? " open" : "";
        return `<button class="pip${st}" data-key="${k}" ${isOpen(s, k) ? "" : "disabled"} aria-label="Nv ${n + 1}" title="Nv ${n + 1}"></button>`;
      }).join("");
      const nk = lv < MAX_LEVEL ? challengeKey(i.slug, lv + 1) : null;
      if (nk && nk !== key) {
        if (isOpen(s, nk)) next = `<button class="btn small primary lvl-up" data-key="${nk}">▲ Subir para Nv ${lv + 1}</button>`;
        else {
          const g = gateExample(nk);
          next = `<span class="focus-hint">Nv ${lv + 1}: ${lv + 1 > 1 && !isBeaten(s, challengeKey(i.slug, lv)) ? `vença o Nv ${lv}` : g ? `vença ${escapeHtml(getDuelistInfo(g).name)} (${escapeHtml(getDuelistInfo(g).label)})` : "bloqueado"}</span>`;
        }
      } else if (!nk) next = `<span class="focus-hint">Nível máximo!</span>`;
    }
    const uniq = beaten ? "" : this.firstClearText(key);
    const rateTxt = r.games ? `${r.wins}/${r.games} recentes` : beaten ? "já vencido" : "primeiro duelo";
    this.$("campaign-focus").style.setProperty("--foe-color", i.color);
    // vencido e com pose: pose de vitória (100×100) + selo; senão o rosto neutro, como sempre
    const posed = beaten && hasPose(i.portrait, "win");
    const face = posed
      ? `<div class="focus-pose">${poseHTML(i, "win", 100)}<span class="focus-seal" title="Desafio vencido">✔ Vencido</span></div>`
      : portraitHTML(i, { size: "lg" });
    this.$("campaign-focus").innerHTML = `
      ${face}
      <div class="focus-body">
        <div class="focus-name">${escapeHtml(i.name)} <span class="focus-label">${escapeHtml(i.label)}</span></div>
        <div class="focus-title-row"><div class="focus-title">${escapeHtml(i.title)}</div>${this.powerChip(this.app.foePower(key), this.app.myPower())}</div>
        ${pips ? `<div class="pips big" role="group" aria-label="Níveis">${pips}</div>` : ""}
        <div class="focus-stats">
          <span>Vitória <b>+${formatNum(i.reward)} DP</b></span>
          <span>Derrota <b class="neg">−${formatNum(pen)} DP</b></span>
          <span class="${r.risky ? "risky" : ""}">${r.risky ? "⚠ " : ""}${rateTxt}</span>
        </div>
        <div class="focus-foot">${uniq ? `<span class="focus-uniq" title="Recompensa da 1ª vitória">1ª vitória: ${escapeHtml(uniq)}</span>` : ""}${next}</div>
      </div>`;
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
      [`${s.stats.sold || 0}`, "Cartas vendidas"],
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
