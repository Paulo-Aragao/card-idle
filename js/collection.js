/**
 * Coleção: Gerenciador de Deck (rascunho → só vale quando tem 30 cartas), Card Dex paginada
 * e Inspetor de carta (keywords, atributos, criar cópia com Pó estelar).
 * Nada aqui roda em tick de combate: só re-renderiza quando a coleção/aba muda.
 */

import { RARITY, RARITY_ORDER, ELEMENT_INFO, ELEMENT_BEATS, autoBuildDeck } from "./cardData.js";
import { KEYWORD_META, formatEffectTitle, formatEffectDesc, formatEffectBadge } from "./effectsData.js";
import { sound } from "./sound.js";
import { rarityIcon } from "./cardFrame.js";
import { escapeHtml, formatNum, settle } from "./fx.js";

const gsap = () => window.gsap || null;
const DECK_SIZE = 30;
const MAX_COPIES = 3;
const DEX_PAGE = 60;
const CAT_PT = { Monster: "Monstro", Magic: "Magia", Trap: "Armadilha" };

export class CollectionView {
  constructor(app) {
    this.app = app;
    this.$ = (id) => document.getElementById(id);
    this.draft = [...app.save.deck];
    this.dexPage = 0;
    this.shownNew = new Set(); // cartas exibidas com selo NOVA nesta visita à Dex
    this.modal = this.$("card-modal");
    this.inspecting = null;
    this.bind();
  }

  get db() {
    return this.app.cardDb;
  }

  bind() {
    const rerenderPool = () => this.renderPool();
    ["pool-search", "pool-cat", "pool-el", "pool-sort"].forEach((id) => this.$(id).addEventListener("input", rerenderPool));
    this.$("pool").addEventListener("click", (e) => {
      const tile = e.target.closest(".tile");
      if (tile) this.addToDraft(tile.dataset.id, tile);
    });
    this.$("pool").addEventListener("contextmenu", (e) => {
      const tile = e.target.closest(".tile");
      if (!tile) return;
      e.preventDefault();
      this.inspect(tile.dataset.id);
    });
    this.$("deck-list").addEventListener("click", (e) => {
      const row = e.target.closest(".deck-row");
      if (!row) return;
      if (e.target.closest("[data-inspect]")) return this.inspect(row.dataset.id);
      this.removeFromDraft(row.dataset.id);
    });
    this.$("btn-autodeck").addEventListener("click", () => this.autoDeck());

    const rerenderDex = () => {
      this.dexPage = 0;
      this.renderDex();
    };
    ["dex-search", "dex-filter", "dex-rarity"].forEach((id) => this.$(id).addEventListener("input", rerenderDex));
    this.$("dex-prev").addEventListener("click", () => this.pageDex(-1));
    this.$("dex-next").addEventListener("click", () => this.pageDex(1));
    this.$("dex-grid").addEventListener("click", (e) => {
      const tile = e.target.closest(".tile");
      if (tile) this.inspect(tile.dataset.id);
    });

    this.modal.addEventListener("click", (e) => {
      if (e.target === this.modal || e.target.closest("[data-close]")) this.closeInspect();
      const act = e.target.closest("[data-act]");
      if (act) this.inspectAction(act.dataset.act);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !this.modal.classList.contains("hidden")) this.closeInspect();
    });
  }

  // ==================== DECK ====================

  draftCounts() {
    const counts = {};
    for (const id of this.draft) counts[id] = (counts[id] || 0) + 1;
    return counts;
  }

  addToDraft(id, tileEl) {
    const owned = this.app.save.collection[id] || 0;
    const counts = this.draftCounts();
    const inDeck = counts[id] || 0;
    if (this.draft.length >= DECK_SIZE) return this.denied("O deck já tem 30 cartas. Clique numa carta do deck para tirá-la.");
    if (inDeck >= MAX_COPIES) return this.denied("Máximo de 3 cópias por carta.");
    if (inDeck >= owned) return this.denied("Você não tem mais cópias desta carta.");
    this.draft.push(id);
    sound.playDraw();
    this.flyToDeck(tileEl);
    this.afterDraftChange();
  }

  removeFromDraft(id) {
    const i = this.draft.lastIndexOf(id);
    if (i < 0) return;
    this.draft.splice(i, 1);
    sound.playUiBack();
    this.afterDraftChange();
  }

  denied(msg) {
    sound.playError();
    this.app.toast(msg, "bad");
  }

  autoDeck() {
    const ids = autoBuildDeck(this.app.save.collection, this.db.byId);
    if (!ids) return this.denied("Você precisa de pelo menos 30 cartas na coleção.");
    this.draft = ids;
    sound.playCraft();
    this.afterDraftChange();
    this.app.toast("Deck montado com as cartas mais fortes e o tipo dominante.", "good");
  }

  afterDraftChange() {
    if (this.draft.length === DECK_SIZE) {
      const changed = this.draft.join() !== this.app.save.deck.join();
      this.app.save.deck = [...this.draft];
      this.app.persist();
      if (changed) this.app.onDeckCommitted();
    }
    this.renderDeck();
  }

  /** Mini-carta voa do tile até a lista do deck (feedback de "entrou"). */
  flyToDeck(tileEl) {
    const g = gsap();
    const img = tileEl?.querySelector("img");
    const target = this.$("deck-list");
    if (!g || !img || this.app.reducedMotion()) return;
    const a = img.getBoundingClientRect();
    const b = target.getBoundingClientRect();
    const ghost = img.cloneNode();
    ghost.className = "card-sprite fly-ghost";
    Object.assign(ghost.style, { position: "fixed", left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px`, zIndex: 60, pointerEvents: "none" });
    document.body.appendChild(ghost);
    g.to(ghost, {
      x: b.left + 20 - a.left,
      y: b.top + 10 - a.top,
      opacity: 0.2,
      duration: 0.32,
      ease: "power2.in",
      onComplete: () => ghost.remove(),
    });
  }

  renderDeck() {
    const counts = this.draftCounts();
    const n = this.draft.length;
    const countEl = this.$("deck-count");
    countEl.textContent = `${n}/${DECK_SIZE}`;
    countEl.classList.toggle("ok", n === DECK_SIZE);
    const status = this.$("deck-status");
    status.classList.toggle("warn", n !== DECK_SIZE);
    status.textContent =
      n === DECK_SIZE
        ? "Deck pronto. Mudanças valem a partir do próximo duelo."
        : `Faltam ${DECK_SIZE - n} carta(s). Enquanto isso, o duelo usa o último deck completo.`;

    const cards = Object.keys(counts).map((id) => this.db.byId.get(id)).filter(Boolean);
    const groups = [
      ["Monstros", cards.filter((c) => c.isMonster).sort((a, b) => b.power - a.power)],
      ["Magias", cards.filter((c) => c.category === "Magic").sort((a, b) => a.name.localeCompare(b.name))],
      ["Armadilhas", cards.filter((c) => c.category === "Trap").sort((a, b) => a.name.localeCompare(b.name))],
    ];
    this.$("deck-list").innerHTML = groups
      .filter(([, list]) => list.length)
      .map(([label, list]) => {
        const qty = list.reduce((a, c) => a + counts[c.id], 0);
        return `<li class="deck-group">${label} (${qty})</li>` +
          list.map((c) => `
            <li class="deck-row r-edge-${c.rarity}" data-id="${c.id}" title="Clique para tirar do deck">
              <img class="card-sprite" src="${c.image}" alt="" data-inspect title="Ver detalhes" />
              <span class="deck-row-name">${escapeHtml(c.name)}${c.isMonster ? ` <small>${c.atk}/${c.hp}</small>` : ""}</span>
              <span class="deck-row-qty">×${counts[c.id]}</span>
            </li>`).join("");
      })
      .join("") || `<li class="deck-group">Deck vazio: clique nas cartas da coleção para adicionar.</li>`;

    this.renderAnalytics(cards, counts);
    this.renderPool();
  }

  renderAnalytics(cards, counts) {
    let mons = 0, spells = 0, traps = 0, atk = 0, hp = 0, fx = 0;
    const els = {};
    const types = {};
    for (const c of cards) {
      const q = counts[c.id];
      if (c.isMonster) {
        mons += q;
        atk += c.atk * q;
        hp += c.hp * q;
        if (c.effects.length) fx += q;
        els[c.element] = (els[c.element] || 0) + q;
        types[c.monsterTypePt] = (types[c.monsterTypePt] || 0) + q;
      } else if (c.category === "Trap") traps += q;
      else spells += q;
    }
    const topType = Object.entries(types).sort((a, b) => b[1] - a[1])[0];
    const elChips = Object.entries(els)
      .sort((a, b) => b[1] - a[1])
      .map(([el, q]) => `<span class="chip" title="${ELEMENT_INFO[el]?.label || el}">${ELEMENT_INFO[el]?.icon || ""} <b>${q}</b></span>`)
      .join("");
    this.$("deck-analytics").innerHTML = `
      <span class="chip">Monstros <b>${mons}</b></span>
      <span class="chip">Magias <b>${spells}</b></span>
      <span class="chip">Armadilhas <b>${traps}</b></span>
      <span class="chip" title="Média dos monstros">ATK médio <b>${mons ? Math.round(atk / mons) : 0}</b></span>
      <span class="chip" title="Média dos monstros">HP médio <b>${mons ? Math.round(hp / mons) : 0}</b></span>
      <span class="chip" title="Monstros com keyword">Com efeito <b>${fx}</b></span>
      ${topType ? `<span class="chip" title="Três ou mais monstros do mesmo tipo em campo ativam sinergia">Tipo principal <b>${escapeHtml(topType[0])} ×${topType[1]}</b></span>` : ""}
      ${elChips}`;
  }

  renderPool() {
    const q = this.$("pool-search").value.trim().toLowerCase();
    const cat = this.$("pool-cat").value;
    const el = this.$("pool-el").value;
    const sort = this.$("pool-sort").value;
    const col = this.app.save.collection;
    const counts = this.draftCounts();
    let list = Object.keys(col).map((id) => this.db.byId.get(id)).filter(Boolean);
    if (q) list = list.filter((c) => c.name.toLowerCase().includes(q) || c.id.includes(q));
    if (cat === "effect") list = list.filter((c) => c.effects.length);
    else if (cat !== "all") list = list.filter((c) => c.category === cat);
    if (el !== "all") list = list.filter((c) => c.isMonster && c.element === el);
    const sorters = {
      power: (a, b) => b.power - a.power,
      atk: (a, b) => b.atk - a.atk,
      hp: (a, b) => b.hp - a.hp,
      rarity: (a, b) => b.rarityInfo.order - a.rarityInfo.order || b.power - a.power,
      number: (a, b) => a.id.localeCompare(b.id),
    };
    list.sort(sorters[sort] || sorters.power);
    this.$("pool").innerHTML = list.length
      ? list.map((c) => {
          const owned = Math.min(MAX_COPIES, col[c.id]);
          const left = owned - (counts[c.id] || 0);
          return `
            <button class="tile rar-${c.rarity}${left <= 0 ? " maxed" : ""}" data-id="${c.id}" title="${escapeHtml(c.name)} — clique para pôr no deck, botão direito para detalhes">
              <span class="tile-rar">${rarityIcon(c.rarity, c.rarityInfo.label)}</span>
              <span class="tile-qty">${left}</span>
              <img class="card-sprite" src="${c.image}" alt="" loading="lazy" />
              <span class="tile-name">${escapeHtml(c.name)}</span>
              <span class="tile-num">${c.isMonster ? `${c.atk}/${c.hp}` : CAT_PT[c.category]}</span>
            </button>`;
        }).join("")
      : `<p class="empty-note">Nenhuma carta com esses filtros.</p>`;
  }

  // ==================== DEX ====================

  dexList() {
    const q = this.$("dex-search").value.trim().toLowerCase();
    const f = this.$("dex-filter").value;
    const r = this.$("dex-rarity").value;
    const col = this.app.save.collection;
    const seen = this.app.save.seen;
    return this.db.list.filter((c) => {
      const owned = (col[c.id] || 0) > 0;
      if (f === "owned" && !owned) return false;
      if (f === "missing" && owned) return false;
      if (f === "new" && !(owned && seen[c.id] === false)) return false;
      if (r !== "all" && c.rarity !== r) return false;
      if (q && !(c.name.toLowerCase().includes(q) || c.id.includes(q) || String(c.number).includes(q))) return false;
      return true;
    });
  }

  pageDex(d) {
    const pages = Math.max(1, Math.ceil(this.dexList().length / DEX_PAGE));
    const next = Math.min(pages - 1, Math.max(0, this.dexPage + d));
    if (next === this.dexPage) return;
    this.dexPage = next;
    sound.playUiClick();
    this.renderDex();
    this.$("dex-grid").scrollTop = 0;
  }

  renderDex() {
    const col = this.app.save.collection;
    const seen = this.app.save.seen;
    const owned = Object.keys(col).length;
    const total = this.db.list.length;
    this.$("dex-progress").innerHTML = `<span>${owned}/${total}</span><div class="bar" role="progressbar" aria-valuenow="${owned}" aria-valuemax="${total}"><i style="width:${(owned / total) * 100}%"></i></div>`;

    const list = this.dexList();
    const pages = Math.max(1, Math.ceil(list.length / DEX_PAGE));
    this.dexPage = Math.min(this.dexPage, pages - 1);
    const slice = list.slice(this.dexPage * DEX_PAGE, (this.dexPage + 1) * DEX_PAGE);
    this.$("dex-grid").innerHTML = slice.length
      ? slice.map((c) => {
          const qty = col[c.id] || 0;
          const isNew = qty > 0 && seen[c.id] === false;
          if (isNew) this.shownNew.add(c.id);
          return `
            <button class="tile rar-${c.rarity}${qty ? "" : " locked"}${isNew ? " is-new" : ""}" data-id="${c.id}" title="${qty ? escapeHtml(c.name) : "Ainda não obtida"}">
              <span class="tile-rar">${rarityIcon(c.rarity, c.rarityInfo.label)}</span>
              ${qty ? `<span class="tile-qty">×${qty}</span>` : ""}
              <img class="card-sprite" src="${c.image}" alt="" loading="lazy" />
              <span class="tile-name">${qty ? escapeHtml(c.name) : "???"}</span>
              <span class="tile-num">#${c.id}</span>
            </button>`;
        }).join("")
      : `<p class="empty-note">Nenhuma carta encontrada.</p>`;
    this.$("dex-page").textContent = `${this.dexPage + 1}/${pages}`;
    this.$("dex-prev").disabled = this.dexPage === 0;
    this.$("dex-next").disabled = this.dexPage >= pages - 1;
  }

  /** Ao sair da Dex, as cartas que já apareceram com "NOVA" deixam de ser novas. */
  markShownAsSeen() {
    if (!this.shownNew.size) return;
    for (const id of this.shownNew) this.app.save.seen[id] = true;
    this.shownNew.clear();
    this.app.persist();
    this.app.updateNewBadge();
  }

  // ==================== INSPETOR ====================

  inspect(id) {
    const c = this.db.byId.get(id);
    if (!c) return;
    const save = this.app.save;
    const qty = save.collection[id] || 0;
    this.inspecting = c;
    if (qty && save.seen[id] === false) {
      save.seen[id] = true;
      this.app.persist();
      this.app.updateNewBadge();
    }
    const known = qty > 0;
    const frame = this.$("inspect-frame");
    frame.className = `inspect-frame rf rar-${c.rarity}`;
    const img = this.$("inspect-img");
    img.src = c.image;
    img.alt = c.name;
    img.classList.toggle("silhouette", !known);
    this.$("inspect-rarity").innerHTML = `${rarityIcon(c.rarity, c.rarityInfo.label)} <span class="r-${c.rarity}">${c.rarityInfo.label}</span>`;
    this.$("inspect-owned").textContent = known ? `Você tem ${qty} cópia(s)` : "Ainda não obtida";
    this.$("inspect-name").textContent = c.name;

    const tags = [`<span class="chip">#${c.id}</span>`, `<span class="chip frame-chip frame-${c.frame || "normal"}">${c.frameInfo?.label || CAT_PT[c.category]}</span>`];
    if (c.isMonster) {
      tags.push(`<span class="chip">${c.elementInfo?.icon || ""} ${c.elementInfo?.label || c.element}</span>`);
      tags.push(`<span class="chip">${escapeHtml(c.monsterTypePt)}</span>`);
      if (c.level) tags.push(`<span class="chip">Nível ${c.level}</span>`);
    }
    this.$("inspect-tags").innerHTML = tags.join("");

    const kws = c.isMonster
      ? c.effects.map((eff) => {
          const meta = KEYWORD_META[eff.type];
          return `<div class="kw-card"><b>${meta?.icon || "✦"} ${escapeHtml(formatEffectTitle(eff))}</b> <span class="kw ${meta?.css || ""}">${escapeHtml(formatEffectBadge(eff))}</span><p>${escapeHtml(formatEffectDesc(eff))}</p></div>`;
        })
      : c.spellProfile
        ? [`<div class="kw-card"><b>${c.category === "Trap" ? "Armadilha" : "Magia"} no duelo</b><p>${escapeHtml(c.spellProfile.summary || "")}</p></div>`]
        : [];
    this.$("inspect-kw").innerHTML = kws.join("");

    const beats = c.isMonster && ELEMENT_BEATS[c.element] ? ELEMENT_INFO[ELEMENT_BEATS[c.element]] : null;
    this.$("inspect-stats").innerHTML = c.isMonster
      ? `<dt>ATK</dt><dd>${c.atk}</dd><dt>HP</dt><dd>${c.hp}${c.def === 0 ? " <small>(piso)</small>" : ""}</dd>
         <dt>Poder</dt><dd>${c.power}</dd><dt>Vence</dt><dd>${beats ? `${beats.icon} ${beats.label}` : "—"}</dd>`
      : `<dt>Tipo</dt><dd>${CAT_PT[c.category]}</dd><dt>Efeito</dt><dd>${escapeHtml(c.spellProfile?.badge || "—")}</dd>`;
    this.$("inspect-desc").textContent = c.desc;
    this.renderInspectActions();

    this.modal.classList.remove("hidden");
    sound.playUiClick();
    const g = gsap();
    const box = this.modal.querySelector(".modal-box");
    if (g && !this.app.reducedMotion()) g.fromTo(box, { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.22, ease: "power2.out", onComplete: () => settle(box, "transform,opacity") });
    this.modal.querySelector(".modal-close").focus({ preventScroll: true });
  }

  renderInspectActions() {
    const c = this.inspecting;
    if (!c) return;
    const save = this.app.save;
    const qty = save.collection[c.id] || 0;
    const cost = RARITY[c.rarity].craft;
    const counts = this.draftCounts();
    const actions = [];
    if (qty < MAX_COPIES) {
      const can = save.starChips >= cost;
      actions.push(`<button class="btn ${can ? "primary" : ""}" data-act="craft" ${can ? "" : "disabled"} title="Pó vem de cópias além da 3ª">Criar cópia · ${formatNum(cost)} ★</button>`);
    } else {
      actions.push(`<span class="chip">Coleção completa (3/3)</span>`);
    }
    if (qty > 0 && (counts[c.id] || 0) < Math.min(qty, MAX_COPIES) && this.draft.length < DECK_SIZE) {
      actions.push(`<button class="btn" data-act="add">Pôr no deck</button>`);
    }
    if ((counts[c.id] || 0) > 0) actions.push(`<button class="btn" data-act="remove">Tirar do deck (${counts[c.id]})</button>`);
    this.$("inspect-actions").innerHTML = actions.join("");
  }

  inspectAction(act) {
    const c = this.inspecting;
    if (!c) return;
    if (act === "craft") this.craft(c);
    else if (act === "add") this.addToDraft(c.id, null);
    else if (act === "remove") this.removeFromDraft(c.id);
    this.renderInspectActions();
    this.$("inspect-owned").textContent = `Você tem ${this.app.save.collection[c.id] || 0} cópia(s)`;
  }

  craft(c) {
    const save = this.app.save;
    const cost = RARITY[c.rarity].craft;
    if ((save.collection[c.id] || 0) >= MAX_COPIES || save.starChips < cost) return this.denied("Pó estelar insuficiente.");
    this.app.addChips(-cost);
    const wasNew = !save.collection[c.id];
    save.collection[c.id] = (save.collection[c.id] || 0) + 1;
    save.seen[c.id] = true;
    save.stats.crafted++;
    this.app.persist();
    sound.playCraft();
    const img = this.$("inspect-img");
    img.classList.remove("silhouette");
    const g = gsap();
    const frame = this.$("inspect-frame");
    if (g && !this.app.reducedMotion()) {
      g.timeline({ onComplete: () => settle(frame) })
        .to(frame, { y: -6, duration: 0.1 })
        .to(frame, { y: 0, duration: 0.25, ease: "bounce.out" });
    }
    this.app.toast(wasNew ? `${c.name} entrou na coleção!` : `Nova cópia de ${c.name}.`, "good");
    this.app.onCollectionChanged();
  }

  closeInspect() {
    this.modal.classList.add("hidden");
    this.inspecting = null;
  }

  /** Chamado quando a coleção muda (booster, craft, import). */
  refresh(activeTab) {
    // garante que o rascunho não usa cartas que não existem mais (import de save)
    if (this.draft.length === DECK_SIZE || this.draft.some((id) => !this.app.save.collection[id])) {
      this.draft = [...this.app.save.deck];
    }
    if (activeTab === "deck") this.renderDeck();
    if (activeTab === "dex") this.renderDex();
  }
}

export { RARITY_ORDER };
