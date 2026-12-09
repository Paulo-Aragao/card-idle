/**
 * Loja de boosters + Teatro em tela cheia (a arena continua duelando por trás).
 * Antecipação crescente: aura no pacote lacrado pela melhor raridade, auras nas cartas viradas,
 * a melhor carta por último; Ultra Rara e Secreta ganham pausa dramática, raios e tremor.
 */

import { BOOSTER_PACKS, PITY_RULES, RARITY, RARITY_ORDER, openBoosterPack } from "./cardData.js";
import { ArenaVFX, ELEMENT_PALETTE } from "./vfx.js";
import { sound } from "./sound.js";
import { juice, settle, escapeHtml, formatNum } from "./fx.js";
import { getCell } from "./pixel.js";
import { rarityIcon } from "./cardFrame.js";

const gsap = () => window.gsap || null;

export class BoosterShop {
  constructor(app) {
    this.app = app;
    this.$ = (id) => document.getElementById(id);
    this.theater = this.$("theater");
    this.sealed = this.$("sealed-pack");
    this.foil = this.$("pack-foil");
    this.row = this.$("reveal-row");
    this.godrays = this.$("godrays");
    this.current = null; // { pack, cards, results }
    this.busy = false;
    this.vfx = new ArenaVFX(this.$("theater-vfx"), this.theater, { getCell, reducedMotion: () => juice.reduced });
    this.bind();
  }

  bind() {
    this.$("packs").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-buy]");
      if (btn) this.buy(btn.dataset.buy);
    });
    this.sealed.addEventListener("click", () => this.tear());
    this.sealed.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        this.tear();
      }
    });
    this.sealed.addEventListener("pointermove", (e) => this.tilt(e));
    this.sealed.addEventListener("pointerleave", () => this.tilt(null));
    this.$("btn-flip-all").addEventListener("click", () => this.flipAll());
    this.$("btn-skip-pack").addEventListener("click", () => this.skip());
    const chk = this.$("chk-skip-packs");
    chk.checked = !!this.app.save.settings.skipPacks;
    chk.addEventListener("change", () => {
      this.app.save.settings.skipPacks = chk.checked;
      this.app.persist();
      if (chk.checked && this.current) this.skip();
    });
    this.$("btn-theater-close").addEventListener("click", () => this.close());
    this.$("btn-open-again").addEventListener("click", () => {
      if (this.current) this.buy(this.current.pack.id, true);
    });
    this.row.addEventListener("click", (e) => {
      const slot = e.target.closest(".flip-slot");
      if (!slot) return;
      // carta já revelada: abre os detalhes por cima do teatro
      if (slot.classList.contains("flipped")) return this.inspectSlot(slot);
      this.flip(slot);
    });
    this.row.addEventListener("contextmenu", (e) => {
      const slot = e.target.closest(".flip-slot.flipped");
      if (!slot) return;
      e.preventDefault();
      this.inspectSlot(slot);
    });
    this.row.addEventListener("keydown", (e) => {
      const slot = e.target.closest(".flip-slot");
      if (slot && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        this.flip(slot);
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !this.theater.classList.contains("hidden") && document.getElementById("card-modal").classList.contains("hidden")) this.close();
    });
  }

  // ==================== loja ====================

  render() {
    const save = this.app.save;
    const sPct = Math.min(100, (save.pity.super / PITY_RULES.super) * 100);
    const lPct = Math.min(100, (save.pity.legend / PITY_RULES.legend) * 100);
    this.$("pity").innerHTML = `
      <div class="pity-meter" title="A cada ${PITY_RULES.super} pacotes sem Super Rara, a próxima vem garantida">
        <span>Super Rara garantida em <b>${Math.max(1, PITY_RULES.super - save.pity.super)}</b> pacote(s)</span>
        <div class="pity-bar"><i class="r-super" style="width:${sPct}%"></i></div>
      </div>
      <div class="pity-meter" title="A cada ${PITY_RULES.legend} pacotes sem Ultra Rara (ou Secreta), a próxima vem garantida">
        <span>Ultra Rara garantida em <b>${Math.max(1, PITY_RULES.legend - save.pity.legend)}</b> pacote(s)</span>
        <div class="pity-bar"><i class="r-legend" style="width:${lPct}%"></i></div>
      </div>`;

    this.$("packs").innerHTML = BOOSTER_PACKS.map((p) => {
      const total = RARITY_ORDER.reduce((a, r) => a + p.weights[r], 0);
      const pct = (r) => {
        const v = ((p.weights[r] || 0) / total) * 100;
        return v >= 1 ? `${Math.round(v)}%` : `${v.toFixed(1).replace(".", ",")}%`;
      };
      const odds = RARITY_ORDER.filter((r) => p.weights[r] > 0)
        .map((r) => `<span class="odd">${rarityIcon(r, RARITY[r].label)} ${pct(r)}</span>`)
        .join("");
      const can = save.dp >= p.cost;
      return `
        <article class="pack tier-${p.tier}">
          <div class="pack-art" aria-hidden="true">${p.icon}</div>
          <div class="pack-name">${escapeHtml(p.name)}</div>
          <p class="pack-desc">${escapeHtml(p.desc)}</p>
          <div class="pack-odds" title="Chance por carta">${odds}</div>
          <button class="btn ${can ? "primary" : ""}" data-buy="${p.id}" ${can ? "" : "disabled"}>
            Abrir por ${formatNum(p.cost)} DP
          </button>
        </article>`;
    }).join("");
    this.updateDot();
  }

  updateDot() {
    const cheapest = Math.min(...BOOSTER_PACKS.map((p) => p.cost));
    this.$("shop-dot").classList.toggle("hidden", this.app.save.dp < cheapest);
  }

  buy(packId, again = false) {
    if (this.busy) return;
    const pack = BOOSTER_PACKS.find((p) => p.id === packId);
    if (!pack) return;
    if (!this.app.spendDp(pack.cost)) {
      sound.playError();
      this.app.toast(`Faltam ${formatNum(pack.cost - this.app.save.dp)} DP para este pacote.`, "bad");
      return;
    }
    sound.playUiClick();
    this.openPack(pack, again);
  }

  /** Booster grátis (recompensa de Conquista): mesmo Teatro, sem cobrar DP. */
  grantFree(packId) {
    const pack = BOOSTER_PACKS.find((p) => p.id === packId);
    if (!pack) return false;
    this.busy = false;
    this.openPack(pack);
    return true;
  }

  openPack(pack, again = false) {
    const res = openBoosterPack(pack, this.app.cardDb.list, this.app.save.pity);
    this.app.save.pity = res.pity;
    const results = this.app.addCards(res.cards);
    this.app.save.stats.packsOpened++;
    this.app.save.stats.legendsPulled += res.cards.filter((c) => c.rarityInfo.order >= RARITY.legend.order).length;
    this.app.persist();
    this.current = { pack, cards: res.cards, results, pityTriggered: res.pityTriggered };
    this.render();
    this.openTheater(again);
  }

  // ==================== teatro ====================

  openTheater() {
    const { pack, cards } = this.current;
    const best = cards.reduce((b, c) => (c.rarityInfo.order > b ? c.rarityInfo.order : b), 0);
    this.theater.classList.remove("hidden");
    this.row.classList.add("hidden");
    this.row.innerHTML = "";
    this.sealed.classList.remove("hidden");
    this.godrays.classList.remove("legend", "secret");
    this.foil.className = `pack-foil tier-${pack.tier}${best >= 4 ? " aura-secret" : best >= 3 ? " aura-legend" : best >= 2 ? " aura-super" : ""}`;
    this.$("pack-emblem").textContent = pack.icon;
    this.$("pack-title").textContent = pack.name;
    this.$("theater-summary").textContent = this.current.pityTriggered ? "Garantia ativada neste pacote!" : "";
    this.setBarState("sealed");
    this.busy = false;
    if (this.app.save.settings.skipPacks) return this.skip();
    const g = gsap();
    if (g) g.fromTo(this.foil, { y: 120, opacity: 0, rotation: -6 }, { y: 0, opacity: 1, rotation: 0, duration: 0.45, ease: "back.out(1.6)" });
    this.sealed.focus({ preventScroll: true });
  }

  setBarState(state) {
    this.$("btn-flip-all").classList.toggle("hidden", state !== "reveal");
    this.$("btn-skip-pack").classList.toggle("hidden", state === "done");
    this.$("btn-open-again").classList.toggle("hidden", state !== "done");
    const again = this.$("btn-open-again");
    if (this.current) {
      again.disabled = this.app.save.dp < this.current.pack.cost;
      again.textContent = `Abrir outro (${formatNum(this.current.pack.cost)} DP)`;
    }
  }

  tilt(e) {
    const g = gsap();
    if (!g || this.busy || juice.reduced) return;
    if (!e) {
      g.to(this.foil, { rotationX: 0, rotationY: 0, duration: 0.4 });
      this.foil.style.setProperty("--sheen", "50%");
      return;
    }
    const r = this.foil.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width - 0.5;
    const ny = (e.clientY - r.top) / r.height - 0.5;
    g.to(this.foil, { rotationY: nx * 22, rotationX: -ny * 18, duration: 0.25 });
    this.foil.style.setProperty("--sheen", `${Math.round((nx + 0.5) * 100)}%`);
  }

  tear() {
    if (this.busy || !this.current || this.sealed.classList.contains("hidden")) return;
    this.busy = true;
    const g = gsap();
    const r = this.foil.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const reveal = () => {
      sound.playPackTear();
      this.vfx.flashScreen("#fff7d6", 0.7, 0.25);
      this.vfx.confetti(cx, cy, { count: 60 });
      this.vfx.burst(cx, r.top + 20, { palette: ELEMENT_PALETTE.Gold, count: 40, speed: 380 });
      this.sealed.classList.add("hidden");
      settle(this.foil, "transform");
      this.showCards();
    };
    if (!g || juice.reduced) return reveal();
    // três puxões crescentes antes de rasgar
    const tl = g.timeline({ onComplete: reveal });
    [4, 7, 11].forEach((amp, i) => {
      tl.to(this.foil, { x: amp, rotation: amp * 0.3, duration: 0.05, onStart: () => sound.playPackShake() })
        .to(this.foil, { x: -amp, rotation: -amp * 0.3, duration: 0.05 })
        .to(this.foil, { x: 0, rotation: 0, duration: 0.05 })
        .to({}, { duration: 0.08 + i * 0.02 });
    });
    tl.to(this.$("pack-tear"), { y: -60, x: 40, rotation: 20, opacity: 0, duration: 0.2 })
      .to(this.foil, { scale: 1.15, opacity: 0, duration: 0.18 }, "-=0.05");
  }

  inspectSlot(slot) {
    const card = this.current?.results[Number(slot.dataset.index)]?.card;
    if (card) this.app.collection.inspect(card.id, { reveal: true });
  }

  /** Pula tudo: pacote some, cartas aparecem já viradas, um único estouro pela melhor raridade. */
  skip() {
    if (!this.current) return;
    const g = gsap();
    if (g) g.killTweensOf([this.foil, this.$("pack-tear")]);
    settle(this.foil, "transform,opacity");
    const tear = this.$("pack-tear");
    settle(tear, "transform,opacity");
    this.sealed.classList.add("hidden");
    if (this.row.classList.contains("hidden") || !this.row.children.length) this.showCards({ instant: true });
    const slots = [...this.row.querySelectorAll(".flip-slot:not(.flipped)")];
    slots.forEach((s) => {
      if (g) g.killTweensOf(s);
      settle(s);
      delete s.dataset.flipping;
      const card = this.current.results[Number(s.dataset.index)].card;
      s.classList.remove(`aura-${card.rarity}`);
      s.classList.add("flipped", "settled");
    });
    const best = this.current.results.reduce((b, r) => (r.card.rarityInfo.order > b.rarityInfo.order ? r.card : b), this.current.results[0].card);
    sound.playCardFlip(best.rarity);
    const r = this.row.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    if (best.rarityInfo.order >= RARITY.legend.order) {
      this.godrays.classList.add(best.rarity === "secret" ? "secret" : "legend");
      this.vfx.confetti(cx, cy, { count: 90 });
    } else {
      this.vfx.burst(cx, cy, { palette: ELEMENT_PALETTE.Gold, count: 24, speed: 260 });
    }
    this.busy = false;
    this.checkDone();
  }

  showCards({ instant = false } = {}) {
    const { results } = this.current;
    this.row.innerHTML = results
      .map(({ card, isNew }, i) => `
        <div class="flip-slot aura-${card.rarity}" data-index="${i}" tabindex="0" role="button" aria-label="Virar carta ${i + 1}">
          <div class="flip-inner">
            <div class="flip-face flip-back"></div>
            <div class="flip-face flip-front rar-${card.rarity}">
              ${isNew ? `<span class="flip-new">NOVA</span>` : ""}
              <div class="flip-art rf rar-${card.rarity}"><img class="card-sprite" src="${card.image}" alt="${escapeHtml(card.name)}" /></div>
              <div class="flip-name" title="${escapeHtml(card.name)}">${escapeHtml(card.name)}</div>
              <div class="flip-tag">${rarityIcon(card.rarity, card.rarityInfo.label)}${card.isMonster ? `<span>${card.atk}/${card.hp}</span>` : ""}</div>
            </div>
          </div>
        </div>`)
      .join("");
    this.row.classList.remove("hidden");
    this.setBarState("reveal");
    this.busy = false;
    if (instant) return;
    const g = gsap();
    const slots = [...this.row.querySelectorAll(".flip-slot")];
    if (g) {
      g.fromTo(slots, { y: 140, opacity: 0, rotation: (i) => (i - 2) * 12 }, {
        y: 0,
        opacity: 1,
        rotation: 0,
        duration: 0.45,
        stagger: 0.07,
        ease: "back.out(1.6)",
        onComplete: () => settle(slots, "transform,opacity"),
      });
    }
    slots[0]?.focus({ preventScroll: true });
  }

  /** @param {{quiet?:boolean}} opts quiet: vira sem pausa dramática e com efeito mínimo (Virar todas) */
  flip(slot, opts = {}) {
    if (slot.classList.contains("flipped") || slot.dataset.flipping) return;
    const card = this.current.results[Number(slot.dataset.index)].card;
    const doFlip = () => {
      delete slot.dataset.flipping;
      slot.classList.add("flipped");
      slot.classList.remove(`aura-${card.rarity}`);
      sound.playCardFlip(card.rarity);
      const r = slot.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      if (opts.quiet) {
        this.vfx.burst(cx, cy, { palette: [card.rarityInfo.color, "#ffffff"], count: 8, speed: 140 });
      } else if (card.rarity === "secret") {
        this.godrays.classList.remove("legend");
        this.godrays.classList.add("secret");
        this.vfx.flashScreen("#ffffff", 0.9, 0.4);
        this.vfx.confetti(cx, cy, { count: 160, palette: ["#ff5070", "#ffbe3c", "#78f078", "#46c8ff", "#be6eff", "#ffffff"] });
        ["#ff5070", "#ffbe3c", "#46c8ff", "#be6eff"].forEach((color, i) => setTimeout(() => this.vfx.ring(cx, cy, { color, maxR: 140 + i * 50, life: 0.8, thickness: 2 }), i * 90));
        this.shakeTheater(14);
      } else if (card.rarity === "legend") {
        this.godrays.classList.add("legend");
        this.vfx.flashScreen("#fff5b8", 0.8, 0.3);
        this.vfx.confetti(cx, cy, { count: 110, palette: ["#ffffff", "#b452f0", "#3aa8f0", "#e0a8ff", "#8cd0ff"] });
        this.vfx.ring(cx, cy, { color: "#b452f0", maxR: 180, life: 0.7, thickness: 2 });
        this.vfx.ring(cx, cy, { color: "#3aa8f0", maxR: 130, life: 0.7, thickness: 2 });
        this.shakeTheater(10);
      } else if (card.rarity === "super") {
        this.vfx.flashScreen("#ffe0a0", 0.35);
        this.vfx.burst(cx, cy, { palette: ELEMENT_PALETTE.Gold, count: 50, speed: 320 });
        this.vfx.ring(cx, cy, { color: "#ffa21a", maxR: 120 });
        this.shakeTheater(5);
      } else if (card.rarity === "rare") {
        this.vfx.burst(cx, cy, { palette: ELEMENT_PALETTE.Water, count: 26, speed: 240 });
      } else {
        this.vfx.burst(cx, cy, { palette: ["#e0e0e6", "#a8a8b0", "#6c6c74"], count: 10, speed: 150 });
      }
      const inner = slot.querySelector(".flip-inner");
      const done = () => slot.classList.add("settled");
      inner.addEventListener("transitionend", (e) => e.propertyName === "transform" && done(), { once: true });
      setTimeout(done, 750);
      this.checkDone();
    };
    // pausa dramática antes das raras
    const big = card.rarityInfo.order >= RARITY.super.order;
    if (big && !juice.reduced && !opts.quiet) {
      slot.dataset.flipping = "1";
      const level = card.rarityInfo.order - 1; // SR 1 · UR 2 · SEC 3
      sound.playAnticipation(level);
      const g = gsap();
      if (g) {
        g.timeline({ onComplete: () => { settle(slot); doFlip(); } })
          .to(slot, { y: -14, duration: 0.18, ease: "power2.out" })
          .to(slot, { x: 3, duration: 0.04, repeat: [0, 5, 9, 15][level] || 5, yoyo: true })
          .to(slot, { y: 0, x: 0, duration: 0.1 });
        return;
      }
    }
    doFlip();
  }

  shakeTheater(amp) {
    const g = gsap();
    if (!g || juice.reduced) return;
    const stage = this.theater.querySelector(".theater-stage");
    g.timeline({ onComplete: () => settle(stage) })
      .to(stage, { x: amp, duration: 0.04 })
      .to(stage, { x: -amp, duration: 0.04 })
      .to(stage, { x: Math.round(amp / 2), duration: 0.04 })
      .to(stage, { x: 0, duration: 0.05 });
  }

  /** Vira todas de uma vez; só a melhor carta ainda ganha a pausa dramática e o efeito completo. */
  flipAll() {
    const slots = [...this.row.querySelectorAll(".flip-slot:not(.flipped):not([data-flipping])")];
    if (!slots.length) return;
    const cardOf = (s) => this.current.results[Number(s.dataset.index)].card;
    const best = slots.reduce((b, s) => (cardOf(s).rarityInfo.order > cardOf(b).rarityInfo.order ? s : b), slots[0]);
    slots.filter((s) => s !== best).forEach((s) => this.flip(s, { quiet: true }));
    this.flip(best);
  }

  checkDone() {
    const left = this.row.querySelectorAll(".flip-slot:not(.flipped)").length;
    if (left) return;
    const res = this.current.results;
    const news = res.filter((r) => r.isNew).length;
    const parts = [`${news} nova(s)`];
    if (this.current.pityTriggered) parts.push("garantia ativada");
    this.$("theater-summary").textContent = `${parts.join(" · ")} · clique numa carta para ver detalhes`;
    this.setBarState("done");
  }

  close() {
    if (this.current && this.row.querySelector(".flip-slot:not(.flipped)")) {
      // cartas já estão na coleção; fechar só pula a revelação
    }
    this.theater.classList.add("hidden");
    this.godrays.classList.remove("legend", "secret");
    this.current = null;
    this.busy = false;
    this.app.onCollectionChanged();
  }
}
