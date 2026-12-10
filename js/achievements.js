/**
 * Aba Troféus (Conquistas e Coleções): progresso, miniaturas das cartas do conjunto,
 * resgate único e idempotente (`save.achievements.claimed[id] = timestamp`) e título ativo.
 * Nunca roda em tick de combate: `refresh()` só é chamado quando a coleção muda,
 * ao fim de um duelo, ao abrir booster ou ao vender no mercado.
 */

import { ALL_ACHIEVEMENTS, ACHIEVEMENT_BY_ID, isCollection, reqIds, ownedOf, progressOf, isClaimed, claimableItems } from "./achievementsData.js";
import { BOOSTER_PACKS } from "./cardData.js";
import { sound } from "./sound.js";
import { escapeHtml, formatNum, settle } from "./fx.js";

const gsap = () => window.gsap || null;

const FILTERS = {
  all: () => true,
  collections: (a) => isCollection(a) && a.group !== "Assinaturas",
  signatures: (a) => a.group === "Assinaturas",
  goals: (a) => !isCollection(a),
};

export class AchievementView {
  constructor(app) {
    this.app = app;
    this.$ = (id) => document.getElementById(id);
    this.filter = "all";
    this.onlyReady = false;
    this.ready = new Set(claimableItems(app.save, app.cardDb.byId).map((a) => a.id));
    this.bind();
    this.updateDot();
  }

  get data() {
    return this.app.save.achievements;
  }

  bind() {
    const panel = this.$("panel-achievements");
    panel.addEventListener("click", (e) => {
      const claim = e.target.closest("[data-ach-claim]");
      if (claim) return this.claim(claim.dataset.achClaim, claim);
      const thumb = e.target.closest("[data-card]");
      if (thumb) return this.app.collection.inspect(thumb.dataset.card, { mode: "view" });
      const seg = e.target.closest("#ach-filter [data-v]");
      if (seg) {
        if (seg.dataset.v === "ready") this.onlyReady = !this.onlyReady;
        else this.filter = seg.dataset.v;
        sound.playUiClick();
        this.render();
      }
    });
    this.$("ach-title").addEventListener("change", (e) => {
      const id = e.target.value;
      this.data.title = id && this.data.claimed[id] && ACHIEVEMENT_BY_ID.get(id)?.reward?.title ? id : null;
      sound.playUiClick();
      this.app.persist();
    });
  }

  /** Título ativo (texto) ou null — para outras telas exibirem. */
  activeTitle() {
    const id = this.data.title;
    return id ? ACHIEVEMENT_BY_ID.get(id)?.reward?.title || null : null;
  }

  /** Chamado quando algo que conta para as metas muda. Leve: só recalcula o ponto e, se aberta, a aba. */
  refresh() {
    const now = claimableItems(this.app.save, this.app.cardDb.byId);
    const fresh = now.filter((a) => !this.ready.has(a.id));
    this.ready = new Set(now.map((a) => a.id));
    for (const a of fresh.slice(0, 3)) this.app.toast(`${a.icon} ${isCollection(a) ? "Coleção completa" : "Conquista"}: ${a.name}! Resgate na aba Troféus.`, "relic");
    this.updateDot();
    if (this.app.ui.activeTab === "achievements") this.render();
  }

  updateDot() {
    this.$("ach-dot")?.classList.toggle("hidden", this.ready.size === 0);
  }

  claim(id, btn) {
    const item = ACHIEVEMENT_BY_ID.get(id);
    const save = this.app.save;
    const byId = this.app.cardDb.byId;
    if (!item || isClaimed(item, save)) return;
    const p = progressOf(item, save, byId);
    if (p.have < p.need) {
      sound.playError();
      return this.app.toast("Ainda falta completar este objetivo.", "bad");
    }
    // marca e salva ANTES de entregar: um segundo clique (ou recarga) nunca paga duas vezes
    this.data.claimed[id] = Date.now();
    const reward = item.reward || {};
    if (reward.title && !this.data.title) this.data.title = id;
    if (reward.dp) save.dp += reward.dp;
    this.app.persist();
    this.ready.delete(id);
    this.updateDot();

    const big = Boolean(reward.pack || (reward.dp || 0) >= 1500);
    sound.playAchievement(big);
    if (reward.dp) this.app.ui.coinsToHud(btn, reward.dp);
    this.app.boosters.updateDot();
    const parts = [];
    if (reward.dp) parts.push(`+${formatNum(reward.dp)} DP`);
    if (reward.title) parts.push(`título “${reward.title}”`);
    this.app.toast(`🏆 ${item.name} resgatado! ${parts.join(" · ")}`, "good");

    const pack = reward.pack && BOOSTER_PACKS.find((x) => x.id === reward.pack);
    if (pack) {
      this.app.toast(`${pack.icon} Booster grátis: ${pack.name}!`, "good");
      setTimeout(() => this.app.boosters.grantFree(pack.id), 700);
    }
    this.render();
    this.celebrate(id);
  }

  celebrate(id) {
    const fresh = this.$("ach-list").querySelector(`.ach-card[data-id="${id}"]`);
    if (!fresh) return;
    fresh.classList.add("just-claimed");
    setTimeout(() => fresh.classList.remove("just-claimed"), 900);
    const g = gsap();
    if (!g || this.app.reducedMotion()) return;
    g.fromTo(fresh, { scale: 1.04 }, { scale: 1, duration: 0.35, ease: "back.out(3)", onComplete: () => settle(fresh) });
  }

  render() {
    const save = this.app.save;
    const byId = this.app.cardDb.byId;
    const claimedCount = Object.keys(this.data.claimed).length;
    this.$("ach-count").textContent = `${claimedCount}/${ALL_ACHIEVEMENTS.length}`;

    const titles = ALL_ACHIEVEMENTS.filter((a) => a.reward?.title && this.data.claimed[a.id]);
    this.$("ach-title").innerHTML = `<option value="">Sem título</option>` + titles.map((a) => `<option value="${a.id}"${this.data.title === a.id ? " selected" : ""}>${escapeHtml(a.reward.title)}</option>`).join("");
    this.$("ach-title").disabled = !titles.length;

    this.$("ach-filter").querySelectorAll("[data-v]").forEach((b) => {
      const on = b.dataset.v === "ready" ? this.onlyReady : b.dataset.v === this.filter;
      b.classList.toggle("on", on);
      if (b.dataset.v === "ready") b.textContent = `Prontas (${this.ready.size})`;
    });

    const list = ALL_ACHIEVEMENTS.filter(FILTERS[this.filter] || FILTERS.all).filter((a) => !this.onlyReady || this.ready.has(a.id));
    this.$("ach-list").innerHTML = list.length
      ? list.map((a) => this.itemHtml(a, save, byId)).join("")
      : `<p class="empty-note">Nada pronto para resgatar agora.</p>`;
  }

  itemHtml(a, save, byId) {
    const { have, need } = progressOf(a, save, byId);
    const claimed = isClaimed(a, save);
    const done = have >= need;
    const state = claimed ? " claimed" : done ? " ready" : "";
    const r = a.reward || {};
    const pack = r.pack && BOOSTER_PACKS.find((x) => x.id === r.pack);
    const rewards = [
      r.dp ? `<span class="chip">+${formatNum(r.dp)} DP</span>` : "",
      pack ? `<span class="chip" title="Booster grátis">${pack.icon} ${escapeHtml(pack.name)}</span>` : "",
      r.title ? `<span class="chip chip-title" title="Título">🎖️ ${escapeHtml(r.title)}</span>` : "",
    ].join("");
    const action = claimed
      ? `<span class="ach-done">✔ Resgatado</span>`
      : `<button class="btn small${done ? " primary" : ""}" data-ach-claim="${a.id}" ${done ? "" : "disabled"}>${done ? "Resgatar" : "Em progresso"}</button>`;
    return `<article class="ach-card${state}" data-id="${a.id}">
      <div class="ach-icon" aria-hidden="true">${a.icon}</div>
      <div class="ach-body">
        <div class="ach-head"><b>${escapeHtml(a.name)}</b><span class="ach-group">${escapeHtml(a.group)}</span></div>
        <p class="ach-desc">${escapeHtml(a.desc)}</p>
        ${isCollection(a) ? `<div class="ach-cards">${this.thumbsHtml(a, save, byId)}</div>` : ""}
        <div class="ach-progress" title="${have}/${need}"><div class="bar"><i style="width:${(have / need) * 100}%"></i></div><span>${formatNum(have)}/${formatNum(need)}</span></div>
        <div class="ach-foot"><div class="ach-rewards">${rewards}</div>${action}</div>
      </div>
    </article>`;
  }

  /** Uma miniatura por cópia exigida; as que faltam ficam com a arte apagada (`silhouette`, como no Inspetor). */
  thumbsHtml(a, save, byId) {
    const copies = a.copies || 1;
    const out = [];
    for (const req of a.cards) {
      const ids = reqIds(req);
      const owned = ownedOf(req, save.collection);
      const shownId = ids.find((id) => save.collection[id]) || ids[0];
      const c = byId.get(shownId);
      if (!c) continue;
      for (let i = 0; i < copies; i++) {
        const has = owned > i;
        out.push(`<button class="ach-thumb rf rar-${c.rarity}${has ? "" : " missing"}" data-card="${c.id}" title="${escapeHtml(c.name)}${has ? "" : " (falta)"}"><img class="card-sprite${has ? "" : " silhouette"}" src="${c.image}" alt="" loading="lazy" draggable="false" /></button>`);
      }
    }
    return out.join("");
  }
}
