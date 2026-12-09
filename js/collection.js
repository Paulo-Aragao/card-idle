/**
 * Coleção: Gerenciador de Deck (rascunho → só vale quando tem 30 cartas), Card Dex paginada
 * e Inspetor de carta (keywords, atributos, anunciar cópia extra no mercado).
 * Nada aqui roda em tick de combate: só re-renderiza quando a coleção/aba muda.
 */

import { RARITY, RARITY_ORDER, ELEMENT_INFO, ELEMENT_BEATS, ELEMENT_OPPOSED, autoBuildDeck, autoPickField, fieldBonusFor, deckPowerDetail, powerMatchup, formatPower, TYPE_PT, elementIcon, typeIcon, categoryIcon } from "./cardData.js";
import { KEYWORD_META, formatEffectTitle, formatEffectDesc, formatEffectBadge } from "./effectsData.js";
import { sound } from "./sound.js";
import { maxCopies, isSpellId, starMultiplier, STARS } from "./rulesData.js";
import { GEAR_RULES, gearBonus, affinityLabel } from "./gearData.js";
import { FIELD_DEFS, FIELD_RULES, fieldBonus, fieldPurity, purityMult, levelMult, affixLabel, tierInfo } from "./fieldsData.js";
import { rarityIcon } from "./cardFrame.js";
import { escapeHtml, formatNum, settle, enableLongPress } from "./fx.js";

const gsap = () => window.gsap || null;
const DECK_SIZE = 30;
const MAX_COPIES = 3;
const DEX_PAGE = 60;
const ELEMENT_ORDER = ["Fire", "Water", "Wind", "Earth", "Thunder", "Light", "Dark"];
const CAT_PT = { Monster: "Monstro", Magic: "Magia", Trap: "Armadilha" };
const kindOrder = (c) => (c.isMonster ? 0 : c.isField ? 2 : c.category === "Magic" ? 1 : 3);
const SORTERS = {
  power: (a, b) => b.power - a.power || a.id.localeCompare(b.id),
  atk: (a, b) => b.atk - a.atk || b.hp - a.hp,
  hp: (a, b) => b.hp - a.hp || b.atk - a.atk,
  type: (a, b) => kindOrder(a) - kindOrder(b) || (a.monsterTypePt || "").localeCompare(b.monsterTypePt || "") || b.power - a.power,
  rarity: (a, b) => b.rarityInfo.order - a.rarityInfo.order || b.power - a.power,
  name: (a, b) => a.name.localeCompare(b.name),
  number: (a, b) => a.id.localeCompare(b.id),
};

export class CollectionView {
  constructor(app) {
    this.app = app;
    this.$ = (id) => document.getElementById(id);
    this.draft = [...app.save.deck];
    this.dexPage = 0;
    this.shownNew = new Set(); // cartas exibidas com selo NOVA nesta visita à Dex
    this.modal = this.$("card-modal");
    this.inspecting = null;
    this.previewId = null;
    this.lastAdded = null;
    this.dex = { filter: "all", rarity: "all", sort: "number", desc: false };
    this.bind();
  }

  get db() {
    return this.app.cardDb;
  }

  bind() {
    // ---- Deck: busca em lista (direita) ----
    ["pool-search", "pool-cat", "pool-el", "pool-sort"].forEach((id) => this.$(id).addEventListener("input", () => this.renderPool()));
    const pool = this.$("pool");
    // esquerdo = detalhes (como no resto do jogo) · direito = pôr no deck
    pool.addEventListener("click", (e) => {
      const row = e.target.closest(".s-row");
      if (row) this.inspect(row.dataset.id);
    });
    pool.addEventListener("contextmenu", (e) => {
      const row = e.target.closest(".s-row");
      if (!row) return;
      e.preventDefault();
      this.addToDraft(row.dataset.id, row);
    });
    pool.addEventListener("keydown", (e) => {
      const row = e.target.closest(".s-row");
      if (!row) return;
      if (e.key === "Enter") this.inspect(row.dataset.id);
      else if (e.key === "+" || e.key === " ") {
        e.preventDefault();
        this.addToDraft(row.dataset.id, row);
      }
    });
    // ---- Deck: grid (esquerda) ----
    const grid = this.$("deck-grid");
    // esquerdo = detalhes · direito = tirar do deck
    grid.addEventListener("click", (e) => {
      const slot = e.target.closest(".d-slot[data-id]");
      if (slot) this.inspect(slot.dataset.id);
    });
    grid.addEventListener("contextmenu", (e) => {
      const slot = e.target.closest(".d-slot[data-id]");
      if (!slot) return;
      e.preventDefault();
      this.removeFromDraft(slot.dataset.id);
    });
    grid.addEventListener("keydown", (e) => {
      const slot = e.target.closest(".d-slot[data-id]");
      if (slot && (e.key === "Delete" || e.key === "Backspace" || e.key === "-")) {
        e.preventDefault();
        this.removeFromDraft(slot.dataset.id);
      }
    });
    const fslot = this.$("deck-field");
    fslot.addEventListener("click", () => fslot.dataset.id && this.inspect(fslot.dataset.id));
    fslot.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      this.setField(null);
    });
    const deckPanel = this.$("panel-deck");
    const idAt = (e) => e.target.closest("[data-id]")?.dataset.id || null;
    // nenhum menu do navegador sobre cartas do deck editor
    deckPanel.addEventListener("contextmenu", (e) => idAt(e) && e.preventDefault());
    enableLongPress(deckPanel); // celular: segurar a carta = botão direito (pôr/tirar)
    // prévia ao passar o mouse / focar
    const preview = (e) => {
      const id = idAt(e);
      if (id && id !== this.previewId) this.renderPreview(id);
    };
    deckPanel.addEventListener("pointerover", preview);
    deckPanel.addEventListener("focusin", preview);
    // arrastar e soltar entre as listas
    deckPanel.addEventListener("dragstart", (e) => {
      const el = e.target.closest("[draggable][data-id]");
      if (!el) return;
      e.dataTransfer.setData("text/plain", JSON.stringify({ id: el.dataset.id, from: el.dataset.from }));
      e.dataTransfer.effectAllowed = "move";
      el.classList.add("dragging");
    });
    deckPanel.addEventListener("dragend", (e) => e.target.closest?.(".dragging")?.classList.remove("dragging"));
    const dropZone = (el, from, onDrop) => {
      el.addEventListener("dragover", (e) => {
        e.preventDefault();
        el.classList.add("drop-hover");
      });
      el.addEventListener("dragleave", (e) => {
        if (!el.contains(e.relatedTarget)) el.classList.remove("drop-hover");
      });
      el.addEventListener("drop", (e) => {
        e.preventDefault();
        el.classList.remove("drop-hover");
        let data = null;
        try {
          data = JSON.parse(e.dataTransfer.getData("text/plain"));
        } catch {
          return;
        }
        if (data && data.from === from) onDrop(data.id);
      });
    };
    dropZone(this.$("deck-board"), "pool", (id) => this.addToDraft(id, null));
    dropZone(this.$("deck-search"), "deck", (id) => (this.app.save.field === id && this.cardById(id)?.isField ? this.setField(null) : this.removeFromDraft(id)));
    this.$("btn-autodeck").addEventListener("click", () => this.autoDeck());
    this.$("btn-autogear").addEventListener("click", () => this.autoGearClick());

    // ---- Dex ----
    const rerenderDex = () => {
      this.dexPage = 0;
      this.renderDex();
    };
    this.$("dex-search").addEventListener("input", rerenderDex);
    this.$("dex-rarity").innerHTML =
      `<button class="seg-btn on" data-v="all">Todas</button>` +
      RARITY_ORDER.map((r) => `<button class="seg-btn rar-btn" data-v="${r}" title="${RARITY[r].label}">${rarityIcon(r, RARITY[r].label)}</button>`).join("");
    const segGroup = (id, key) =>
      this.$(id).addEventListener("click", (e) => {
        const b = e.target.closest(".seg-btn[data-v]");
        if (!b) return;
        this.dex[key] = b.dataset.v;
        this.$(id).querySelectorAll(".seg-btn[data-v]").forEach((x) => x.classList.toggle("on", x === b));
        sound.playUiClick();
        rerenderDex();
      });
    segGroup("dex-filter", "filter");
    segGroup("dex-rarity", "rarity");
    segGroup("dex-sort", "sort");
    this.$("dex-dir").addEventListener("click", () => {
      this.dex.desc = !this.dex.desc;
      this.$("dex-dir").textContent = this.dex.desc ? "↑" : "↓";
      sound.playUiClick();
      rerenderDex();
    });
    this.$("dex-prev").addEventListener("click", () => this.pageDex(-1));
    this.$("dex-next").addEventListener("click", () => this.pageDex(1));
    this.$("dex-grid").addEventListener("click", (e) => {
      const tile = e.target.closest(".tile");
      if (tile) this.inspect(tile.dataset.id);
    });

    this.modal.addEventListener("click", (e) => {
      if (e.target === this.modal || e.target.closest("[data-close]")) this.closeInspect();
      const act = e.target.closest("[data-act]");
      if (act) this.inspectAction(act.dataset.act, act);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !this.modal.classList.contains("hidden")) this.closeInspect();
    });
  }

  cardById(id) {
    return this.db.byId.get(id) || null;
  }

  // ==================== DECK ====================

  draftCounts() {
    const counts = {};
    for (const id of this.draft) counts[id] = (counts[id] || 0) + 1;
    return counts;
  }

  addToDraft(id, srcEl) {
    const card = this.cardById(id);
    if (!card) return;
    if (card.isField) return this.setField(id, srcEl);
    if (card.isGear) return this.denied("Equipamento não entra no deck: abra um monstro no Inspetor e equipe por lá (ou use 🗡 Equipar automático).");
    const owned = this.app.save.collection[id] || 0;
    const counts = this.draftCounts();
    const inDeck = counts[id] || 0;
    if (this.draft.length >= DECK_SIZE) return this.denied("O deck já tem 30 cartas. Botão direito numa carta do deck para tirá-la.");
    const cap = maxCopies(id);
    if (inDeck >= cap) return this.denied(cap === 1 ? (isSpellId(id) ? "Magias: só 1 cópia de cada por deck." : "Carta Limitada: só 1 cópia por deck.") : "Máximo de 3 cópias por carta.");
    if (inDeck >= owned) return this.denied("Você não tem mais cópias desta carta.");
    this.draft.push(id);
    sound.playDraw();
    this.flyToDeck(srcEl, this.$("deck-grid"));
    this.lastAdded = id;
    this.afterDraftChange();
  }

  removeFromDraft(id) {
    const i = this.draft.lastIndexOf(id);
    if (i < 0) return;
    this.draft.splice(i, 1);
    sound.playUiBack();
    this.afterDraftChange();
  }

  /** Slot de Campo: salva na hora (não depende dos 30). */
  setField(id, srcEl = null) {
    const save = this.app.save;
    if (id && !(save.collection[id] > 0)) return this.denied("Você não tem esta Magia de Campo.");
    if (save.field === id) return;
    if (!id && !save.field) return;
    save.field = id;
    this.app.persist();
    if (id) {
      sound.playFieldActivate();
      this.flyToDeck(srcEl, this.$("deck-field"));
      this.app.toast(`Campo ${this.cardById(id).name} equipado. Vale a partir do próximo duelo.`, "good");
    } else {
      sound.playUiBack();
    }
    this.renderDeck();
  }

  denied(msg) {
    sound.playError();
    this.app.toast(msg, "bad");
  }

  autoDeck() {
    const ids = autoBuildDeck(this.app.save.collection, this.db.byId);
    if (!ids) return this.denied("Você precisa de pelo menos 30 cartas (fora as de Campo) na coleção.");
    this.draft = ids;
    const field = autoPickField(ids, this.app.save.collection, this.db.byId, (id) => this.app.fieldInfo(id).level);
    if (field) this.app.save.field = field;
    sound.playCraft();
    this.afterDraftChange();
    this.app.toast(`Deck montado com as cartas mais fortes e o tipo dominante${field ? ` + campo ${this.cardById(field).name}` : ""}.`, "good");
  }

  afterDraftChange() {
    if (this.draft.length === DECK_SIZE) {
      const changed = this.draft.join() !== this.app.save.deck.join();
      this.app.save.deck = [...this.draft];
      this.app.persist();
      if (changed) this.app.onDeckCommitted();
    } else {
      this.app.persist();
    }
    this.renderDeck();
  }

  /** Mini-carta voa da origem até o destino (feedback de "entrou"). */
  flyToDeck(srcEl, target) {
    const g = gsap();
    const img = srcEl?.querySelector("img");
    if (!g || !img || !target || this.app.reducedMotion()) return;
    const a = img.getBoundingClientRect();
    const b = target.getBoundingClientRect();
    const ghost = img.cloneNode();
    ghost.className = "card-sprite fly-ghost";
    Object.assign(ghost.style, { position: "fixed", left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px`, zIndex: 60, pointerEvents: "none" });
    document.body.appendChild(ghost);
    g.to(ghost, {
      x: b.left + b.width / 2 - a.left - a.width / 2,
      y: b.top + b.height / 2 - a.top - a.height / 2,
      opacity: 0.2,
      duration: 0.32,
      ease: "power2.in",
      onComplete: () => ghost.remove(),
    });
  }

  sortedDraft() {
    const cards = this.draft.map((id) => this.cardById(id)).filter(Boolean);
    const group = (c) => (c.isMonster ? 0 : c.category === "Magic" ? 1 : 2);
    return cards.sort((a, b) => group(a) - group(b) || b.power - a.power || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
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

    const sorted = this.sortedDraft();
    let html = "";
    const pulse = this.lastAdded;
    let pulsed = false;
    for (let i = 0; i < DECK_SIZE; i++) {
      const c = sorted[i];
      if (!c) {
        html += `<div class="d-slot empty" aria-hidden="true"></div>`;
        continue;
      }
      const isPulse = !pulsed && c.id === pulse;
      if (isPulse) pulsed = true;
      html += `<button class="d-slot rf rar-${c.rarity}${isPulse ? " just-added" : ""}" data-id="${c.id}" data-from="deck" draggable="true" title="${escapeHtml(c.name)}">
        <img class="card-sprite" src="${c.image}" alt="${escapeHtml(c.name)}" draggable="false" />
      </button>`;
    }
    this.$("deck-grid").innerHTML = html;
    this.lastAdded = null;

    const field = this.app.save.field ? this.cardById(this.app.save.field) : null;
    const fslot = this.$("deck-field");
    fslot.classList.toggle("empty", !field);
    fslot.className = `deck-field-slot${field ? ` rf rar-${field.rarity}` : " empty"}`;
    if (field) {
      fslot.dataset.id = field.id;
      fslot.dataset.from = "deck";
      fslot.draggable = true;
      fslot.title = `${field.name}: clique para detalhes, botão direito para tirar`;
      fslot.innerHTML = `<img class="card-sprite" src="${field.image}" alt="${escapeHtml(field.name)}" draggable="false" />`;
    } else {
      delete fslot.dataset.id;
      fslot.draggable = false;
      fslot.title = "Sem Magia de Campo: botão direito numa carta de Campo da lista (filtro Campo)";
      fslot.innerHTML = `<span>🌍</span>`;
    }

    const uniq = Object.keys(counts).map((id) => this.cardById(id)).filter(Boolean);
    this.renderAnalytics(uniq, counts, field);
    this.renderPower();
    this.renderPool();
    if (!this.previewId || !this.cardById(this.previewId)) this.renderPreview(sorted[0]?.id || null);
  }

  /** Poder do deck em edição (rascunho) no cabeçalho de largura fixa + compatibilidade com o rival atual. */
  renderPower() {
    const el = this.$("deck-power");
    if (!el) return;
    const save = this.app.save;
    const me = { ...deckPowerDetail(this.draft, this.db, { stars: save.stars || {}, gear: save.gear || {} }), incomplete: this.draft.length < DECK_SIZE };
    const foe = this.app.foePower(save.challenge);
    const m = powerMatchup(foe.power, me.power);
    const tip = escapeHtml(this.app.ui.powerTip(foe, me, m));
    el.innerHTML = `<span class="pw" title="${tip}">⚡ Poder <span class="pw-n">${formatPower(me.power)}</span>${me.incomplete ? ' <small>incompleto</small>' : ""}${m ? ` <span class="pw-${m.tier}"><i>${m.icon}</i> <em class="pw-word">${m.label}</em></span>` : ""}</span>`;
  }

  renderAnalytics(cards, counts, field) {
    let mons = 0, spells = 0, traps = 0, atk = 0, hp = 0, fx = 0, boosted = 0;
    const els = {};
    const types = {};
    for (const c of cards) {
      const q = counts[c.id];
      if (c.isMonster) {
        mons += q;
        atk += c.atk * q;
        hp += c.hp * q;
        if (c.effects.length) fx += q;
        if (field && fieldBonusFor(field, c).atk > 0) boosted += q;
        els[c.element] = (els[c.element] || 0) + q;
        const tk = c.monsterType;
        types[tk] = (types[tk] || 0) + q;
      } else if (c.category === "Trap") traps += q;
      else spells += q;
    }
    const topRaw = Object.entries(types).sort((a, b) => b[1] - a[1])[0];
    const topType = topRaw ? [{ key: topRaw[0], pt: TYPE_PT[topRaw[0]] || topRaw[0] }, topRaw[1]] : null;
    // layout fixo: sempre os mesmos blocos e os 7 elementos na mesma ordem (zerados ficam apagados)
    const elCells = ELEMENT_ORDER.map(
      (el) => `<span class="da-el${els[el] ? "" : " zero"}" title="${ELEMENT_INFO[el].label}: ${els[el] || 0}">${elementIcon(el, false)}<b>${els[el] || 0}</b></span>`
    ).join("");
    const avg = (v) => (mons ? Math.round(v / mons) : 0);
    this.$("deck-analytics").innerHTML = `
      <div class="da-group" aria-label="Composição">
        <span class="da-cell" title="Monstros"><img class="px-icon" src="ui/icons/deck-monster.png" alt="" /><b>${mons}</b></span>
        <span class="da-cell" title="Magias"><img class="px-icon" src="ui/icons/attr-spell.png" alt="" /><b>${spells}</b></span>
        <span class="da-cell" title="Armadilhas"><img class="px-icon" src="ui/icons/attr-trap.png" alt="" /><b>${traps}</b></span>
      </div>
      <div class="da-group" aria-label="Média dos monstros">
        <span class="da-cell" title="ATK médio dos monstros">ATK <b>${avg(atk)}</b></span>
        <span class="da-cell" title="HP médio dos monstros">HP <b>${avg(hp)}</b></span>
        <span class="da-cell" title="Monstros com efeito (keyword)">Efeito <b>${fx}</b></span>
      </div>
      <div class="da-group da-els" aria-label="Elementos">${elCells}</div>
      <div class="da-group da-type" title="${topType ? "Tipo com mais monstros: 3 do mesmo tipo em campo ativam sinergia" : ""}">
        ${topType ? `${typeIcon(topType[0].key)}<span class="da-ellip">${escapeHtml(topType[0].pt)}</span><b>×${topType[1]}</b>` : `<span class="muted">Sem monstros</span>`}
      </div>
      <div class="da-group da-field" title="${field ? `${escapeHtml(field.name)}: fortalece ${boosted} monstro(s) do deck` : "Sem Magia de Campo"}">
        <img class="px-icon" src="ui/icons/st-field.png" alt="Campo" />
        ${field ? `<span class="da-ellip">${escapeHtml(field.name)}</span><b>+${boosted}</b>` : `<span class="muted">Sem campo</span>`}
      </div>`;
  }

  /** Painel de detalhes da carta sob o mouse (estilo deck editor). */
  renderPreview(id) {
    this.previewId = id;
    const el = this.$("deck-preview");
    const c = id ? this.cardById(id) : null;
    if (!c) {
      el.innerHTML = `<p class="empty-note">Passe o mouse numa carta para ver os detalhes.</p>`;
      return;
    }
    // tamanho fixo (CSS): trocar de carta nunca empurra o grid do deck
    const kws = c.isMonster
      ? c.effects.map((eff) => {
          const meta = KEYWORD_META[eff.type];
          return `<li><b>${meta?.icon || "✦"} ${escapeHtml(formatEffectTitle(eff))}</b> ${escapeHtml(formatEffectDesc(eff))}</li>`;
        })
      : [`<li>${escapeHtml(c.spellProfile?.summary || "")}</li>`];
    const owned = this.app.save.collection[c.id] || 0;
    const inDeck = c.isField ? (this.app.save.field === c.id ? 1 : 0) : this.draftCounts()[c.id] || 0;
    const fieldNote = (() => {
      const f = this.app.save.field ? this.cardById(this.app.save.field) : null;
      if (!f || !c.isMonster) return "";
      const b = this.fieldBonusNow(f, c);
      if (!b.atk) return "";
      return `<span class="chip ${b.atk > 0 ? "chip-good" : "chip-bad"}">🌍 ${b.atk > 0 ? "+" : ""}${b.atk} no campo</span>`;
    })();
    el.innerHTML = `
      <div class="pv-art rf rar-${c.rarity}"><img class="card-sprite" src="${c.image}" alt="" /></div>
      <div class="pv-body">
        <div class="pv-name">${escapeHtml(c.name)}</div>
        <div class="pv-tags">
          ${rarityIcon(c.rarity, c.rarityInfo.label)}
          <span class="chip frame-chip frame-${c.frame || "normal"}">${c.frameInfo?.label || CAT_PT[c.category]}</span>
          ${c.isMonster ? `<span class="chip chip-ic">${elementIcon(c.element)}${typeIcon(c.monsterType)} ${escapeHtml(c.monsterTypePt)}</span>` : `<span class="chip chip-ic">${categoryIcon(c)}</span>`}
          ${fieldNote}
        </div>
        <div class="pv-stats">${c.isMonster ? `<span>ATK <b>${c.atk}</b></span><span>HP <b>${c.hp}</b></span>${c.level ? `<span class="pv-lv"><img class="px-lv" src="ui/icons/lv-level.png" alt="Nível" /><b>${c.level}</b></span>` : ""}` : `<span>${escapeHtml(c.spellProfile?.badge || CAT_PT[c.category])}</span>`}</div>
        <ul class="pv-kw">${kws.join("") || `<li class="muted">Sem efeito: só atributos.</li>`}</ul>
        <div class="pv-own">No deck ${inDeck} · você tem ${owned}</div>
      </div>`;
  }

  renderPool() {
    const q = this.$("pool-search").value.trim().toLowerCase();
    const cat = this.$("pool-cat").value;
    const el = this.$("pool-el").value;
    const sort = this.$("pool-sort").value;
    const col = this.app.save.collection;
    const counts = this.draftCounts();
    const field = this.app.save.field;
    let list = Object.keys(col).map((id) => this.cardById(id)).filter(Boolean);
    if (q) list = list.filter((c) => c.name.toLowerCase().includes(q) || c.id.includes(q) || (c.monsterTypePt || "").toLowerCase().includes(q));
    if (cat === "effect") list = list.filter((c) => c.effects.length);
    else if (cat === "field") list = list.filter((c) => c.isField);
    else if (cat === "Magic") list = list.filter((c) => c.category === "Magic" && !c.isField);
    else if (cat !== "all") list = list.filter((c) => c.category === cat);
    if (el !== "all") list = list.filter((c) => c.isMonster && c.element === el);
    list.sort(SORTERS[sort] || SORTERS.power);
    this.$("pool").innerHTML = list.length
      ? list.map((c) => {
          const owned = c.isField ? col[c.id] : Math.min(maxCopies(c.id), col[c.id]);
          const used = c.isField ? (field === c.id ? 1 : 0) : counts[c.id] || 0;
          const left = c.isField ? (field === c.id ? 0 : 1) : owned - used;
          const sub = c.isMonster
            ? `${elementIcon(c.element)}${typeIcon(c.monsterType)} ${this.starTag(c.id)}${this.app.gearOf(c.id).length ? `<b class="gear-tag" title="${this.app.gearOf(c.id).length} Equipamento(s)">🗡${this.app.gearOf(c.id).length}</b> ` : ""}${c.atk}/${c.hp}${c.effects.length ? ` · ${c.effects.map((e) => KEYWORD_META[e.type]?.icon || "✦").join("")}` : ""}`
            : c.isGear
              ? `${categoryIcon(c)} 🗡 ${escapeHtml(affinityLabel(c.id, (t) => TYPE_PT[t] || t, (e) => ELEMENT_INFO[e]?.label || e))} · ${this.app.gearFree(c.id)} livre(s)`
              : c.isField
              ? `${categoryIcon(c)} ${this.fieldTag(c.id)}${this.fieldWho(c)}`
              : `${categoryIcon(c)} ${escapeHtml(c.spellProfile?.badge || CAT_PT[c.category])}`;
          return `
            <li class="s-row r-edge-${c.rarity}${left <= 0 ? " maxed" : ""}" data-id="${c.id}" data-from="pool" draggable="true" tabindex="0"
                title="Clique para detalhes · botão direito para pôr no ${c.isField ? "slot de Campo" : "deck"}">
              <span class="s-art"><img class="card-sprite" src="${c.image}" alt="" loading="lazy" draggable="false" /></span>
              <span class="s-main"><b>${escapeHtml(c.name)}</b><small>${sub}</small></span>
              <span class="s-rar">${rarityIcon(c.rarity, c.rarityInfo.label)}</span>
              <span class="s-qty" title="No deck / disponíveis">${used}/${owned}</span>
            </li>`;
        }).join("")
      : `<li class="empty-note">Nenhuma carta com esses filtros.</li>`;
  }

  // ==================== DEX ====================

  dexList() {
    const q = this.$("dex-search").value.trim().toLowerCase();
    const { filter: f, rarity: r, sort, desc } = this.dex;
    const col = this.app.save.collection;
    const seen = this.app.save.seen;
    const list = this.db.list.filter((c) => {
      const owned = (col[c.id] || 0) > 0;
      if (f === "owned" && !owned) return false;
      if (f === "missing" && owned) return false;
      if (f === "new" && !(owned && seen[c.id] === false)) return false;
      if (r !== "all" && c.rarity !== r) return false;
      if (q && !(c.name.toLowerCase().includes(q) || c.id.includes(q) || String(c.number).includes(q))) return false;
      return true;
    });
    const isNew = (c) => ((col[c.id] || 0) > 0 && seen[c.id] === false ? 1 : 0);
    const sorters = {
      ...SORTERS,
      number: (a, b) => a.id.localeCompare(b.id),
      new: (a, b) => isNew(b) - isNew(a) || (col[b.id] ? 1 : 0) - (col[a.id] ? 1 : 0) || a.id.localeCompare(b.id),
    };
    list.sort(sorters[sort] || sorters.number);
    if (desc) list.reverse();
    return list;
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
              <span class="tile-art"><img class="card-sprite" src="${c.image}" alt="" loading="lazy" /></span>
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

  /** @param {{reveal?:boolean}} opts reveal: mostra a art mesmo sem possuir (cartas vistas no duelo/booster) */
  inspect(id, opts = {}) {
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
    const showArt = known || !!opts.reveal;
    const frame = this.$("inspect-frame");
    frame.className = `inspect-frame rf rar-${c.rarity}`;
    const img = this.$("inspect-img");
    img.src = c.image;
    img.alt = c.name;
    img.classList.toggle("silhouette", !showArt);
    this.$("inspect-rarity").innerHTML = `${rarityIcon(c.rarity, c.rarityInfo.label)} <span class="rar-text rar-text-${c.rarity}">${c.rarityInfo.label}</span>`;
    this.$("inspect-owned").textContent = known ? `Você tem ${qty} cópia(s)` : "NÃO OBTIDA";
    this.$("inspect-name").textContent = c.name;

    const tags = [`<span class="chip">#${c.id}</span>`, `<span class="chip frame-chip frame-${c.frame || "normal"}">${c.frameInfo?.label || CAT_PT[c.category]}</span>`];
    if (c.isMonster) {
      tags.push(`<span class="chip chip-ic">${elementIcon(c.element)} ${c.elementInfo?.label || c.element}</span>`);
      tags.push(`<span class="chip chip-ic">${typeIcon(c.monsterType)} ${escapeHtml(c.monsterTypePt)}</span>`);
      if (c.level) tags.push(`<span class="chip chip-ic"><img class="px-lv" src="ui/icons/lv-level.png" alt="" /> Nível ${c.level}</span>`);
    } else {
      tags.push(`<span class="chip chip-ic">${categoryIcon(c)} ${CAT_PT[c.category]}</span>`);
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

    const beatsEl = c.isMonster ? ELEMENT_BEATS[c.element] || ELEMENT_OPPOSED[c.element] : null;
    const beats = beatsEl ? ELEMENT_INFO[beatsEl] : null;
    const beatsNote = ELEMENT_OPPOSED[c.element] ? " <small>(se tiver mais ATK)</small>" : "";
    const star = this.app.starLevel(c.id);
    const mult = starMultiplier(star);
    const sAtk = Math.round(c.atk * mult);
    const sHp = Math.round(c.hp * mult);
    const up = (base, v) => (v !== base ? `${v} <small class="star-up-val">(base ${base})</small>` : `${v}`);
    const gb = c.isMonster ? this.app.gearBonusOf(c.id) : { atk: 0, hp: 0 };
    const gTag = (v) => (v ? ` <small class="gear-tag">+${v} 🗡</small>` : "");
    this.$("inspect-stats").innerHTML = c.isMonster
      ? `<dt>ATK</dt><dd>${up(c.atk, sAtk)}${gTag(gb.atk)}</dd><dt>HP</dt><dd>${up(c.hp, sHp)}${gTag(gb.hp)}${c.def === 0 ? " <small>(piso)</small>" : ""}</dd>
         <dt>Poder</dt><dd>${sAtk + sHp}</dd><dt>Vence</dt><dd>${beats ? `${elementIcon(beats.key)} ${beats.label}${beatsNote}` : "—"}</dd>
         <dt>Estrela</dt><dd class="star-row">${this.starTag(c.id, true)}</dd>`
      : c.isField && FIELD_DEFS[c.id]
        ? this.fieldStatsHtml(c)
        : `<dt>Tipo</dt><dd>${CAT_PT[c.category]}</dd><dt>Efeito</dt><dd>${escapeHtml(c.spellProfile?.badge || "—")}</dd>`;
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
    const counts = this.draftCounts();
    const actions = [];
    const spare = this.app.spareCopies?.(c.id) || 0;
    if (spare > 0 && this.app.market) {
      actions.push(`<button class="btn primary" data-act="sell" title="Cópias que não estão no seu deck salvo">Anunciar no mercado (${spare} livre${spare > 1 ? "s" : ""})</button>`);
    }
    if (c.isField) {
      if (qty > 0 && save.field !== c.id) actions.push(`<button class="btn" data-act="add">Pôr no slot de Campo</button>`);
      if (save.field === c.id) actions.push(`<button class="btn" data-act="remove">Tirar do Campo</button>`);
    } else if (c.isGear) {
      actions.push(this.gearCardHtml(c));
    } else {
      if (qty > 0 && (counts[c.id] || 0) < Math.min(qty, maxCopies(c.id)) && this.draft.length < DECK_SIZE) {
        actions.push(`<button class="btn" data-act="add">Pôr no deck</button>`);
      }
      if ((counts[c.id] || 0) > 0) actions.push(`<button class="btn" data-act="remove">Tirar do deck (${counts[c.id]})</button>`);
    }
    if (c.isMonster && qty > 0) actions.push(this.gearHtml(c));
    if (c.isMonster && qty > 0) actions.push(this.forgeHtml(c));
    if (c.isField && FIELD_DEFS[c.id] && qty > 0) actions.push(this.fieldForgeHtml(c));
    this.$("inspect-actions").innerHTML = actions.join("");
  }

  /** ★ (só mostra acima de ★1, ou sempre com `full`) */
  starTag(id, full = false) {
    const lv = this.app.starLevel(id);
    if (!full) return lv > 1 ? `<b class="star-tag">★${lv}</b> ` : "";
    return `<span class="stars" aria-label="${lv} de ${STARS.max} estrelas">${"★".repeat(lv)}<span class="stars-off">${"★".repeat(STARS.max - lv)}</span></span> <small>+${Math.round((starMultiplier(lv) - 1) * 100)}% ATK/HP</small>`;
  }

  /** Oficina: Fundir cópias (Estrela). */
  forgeHtml(c) {
    const chk = this.app.starCheck(c.id);
    const starBtn = chk.next
      ? `<button class="btn forge-star${chk.ok ? " primary" : ""}" data-act="star" ${chk.ok ? "" : "aria-disabled=\"true\""} title="${escapeHtml(chk.ok ? "Consome as cópias livres e o DP" : chk.reason)}">⭐ Fundir → ★${chk.next} <small>(${chk.copies} cópia${chk.copies > 1 ? "s" : ""} + ${formatNum(chk.dp)} DP)</small></button>`
      : `<span class="forge-max">★ máxima</span>`;
    return `<div class="forge" role="group" aria-label="Oficina">
      <p class="forge-title">⚒ Oficina <small>${chk.ok || !chk.next ? "" : escapeHtml(chk.reason)}</small></p>
      ${starBtn}
    </div>`;
  }

  inspectAction(act, el = null) {
    const c = this.inspecting;
    if (!c) return;
    if (act === "gear-on") return this.doGear(c, el.dataset.gear);
    if (act === "gear-off") return this.doUngear(c, Number(el.dataset.idx));
    if (act === "sell") return this.app.market.openSell(c.id);
    if (act === "star") return this.doStar(c);
    if (act === "field-up") return this.doFieldUp(c);
    else if (act === "add") this.addToDraft(c.id, null);
    else if (act === "remove") (c.isField ? this.setField(null) : this.removeFromDraft(c.id));
    this.renderInspectActions();
    this.$("inspect-owned").textContent = `Você tem ${this.app.save.collection[c.id] || 0} cópia(s)`;
  }

  doStar(c) {
    const res = this.app.upgradeStar(c.id);
    if (!res.ok) return this.denied(res.reason);
    sound.playStarUp(res.next);
    this.app.toast(`⭐ ${c.name} agora é ★${res.next}: +${Math.round((starMultiplier(res.next) - 1) * 100)}% ATK/HP em todas as cópias.`, "good");
    this.inspect(c.id);
    this.forgeFx("star-burst");
    this.renderPool();
  }

  // ---------- Equipamentos de inventário ----------

  /** Bloco do Inspetor de um monstro: slots com o que está equipado + Equipamentos livres para pôr. */
  gearHtml(c) {
    const app = this.app;
    const list = app.gearOf(c.id);
    const slots = app.gearSlots(c.id);
    const tot = app.gearBonusOf(c.id);
    const master = c.effects.some((e) => e.type === "equip_master");
    const chips = list
      .map((id, i) => {
        const eq = this.cardById(id);
        const b = gearBonus(eq, c);
        return `<button class="gear-chip${b.affinity ? " aff" : ""}" data-act="gear-off" data-idx="${i}" title="Clique para tirar">🗡 ${escapeHtml(eq.name)} <small>+${b.atk * (master ? 2 : 1)}/+${b.hp * (master ? 2 : 1)}${b.affinity ? " ⚡" : ""}</small> ✕</button>`;
      })
      .join("");
    const empty = Math.max(0, slots - list.length);
    let options = "";
    if (empty) {
      const free = Object.keys(app.save.collection)
        .map((id) => this.cardById(id))
        .filter((eq) => eq?.isGear && app.gearFree(eq.id) > 0)
        .map((eq) => ({ eq, b: gearBonus(eq, c) }))
        .sort((x, y) => y.b.atk + y.b.hp - (x.b.atk + x.b.hp))
        .slice(0, 6);
      options = free.length
        ? `<div class="gear-opts">${free
            .map(({ eq, b }) => `<button class="btn gear-opt${b.affinity ? " aff" : ""}" data-act="gear-on" data-gear="${eq.id}" title="${escapeHtml(eq.name)}: combina com ${escapeHtml(affinityLabel(eq.id, (t) => TYPE_PT[t] || t, (e) => ELEMENT_INFO[e]?.label || e))} · ${app.gearFree(eq.id)} livre(s)">+ ${escapeHtml(eq.name)} <small>+${b.atk}/+${b.hp}${b.affinity ? " ⚡" : ""}</small></button>`)
            .join("")}</div>`
        : `<p class="muted gear-none">Nenhum Equipamento livre. Eles caem nos boosters (Equip Spells).</p>`;
    }
    const nextSlot = slots < 3 ? ` · ${slots === 1 ? "★3" : "★5"} abre +1 slot` : "";
    return `<div class="forge gear-box" role="group" aria-label="Equipamentos">
      <p class="forge-title">🗡 Equipamentos <small>${list.length}/${slots}${nextSlot}${tot.atk ? ` · total +${tot.atk} ATK / +${tot.hp} HP` : ""}${master ? " · Mestre de Armas ×2" : ""}</small></p>
      ${chips ? `<div class="gear-chips">${chips}</div>` : ""}
      ${"<span class=\"gear-slot-empty\" aria-hidden=\"true\"></span>".repeat(empty)}
      ${options}
    </div>`;
  }

  /** Inspetor de uma carta de Equipamento: onde está equipada e cópias livres. */
  gearCardHtml(c) {
    const app = this.app;
    const where = Object.entries(app.save.gear || {})
      .filter(([, l]) => l.includes(c.id))
      .map(([monId, l]) => `${escapeHtml(this.cardById(monId)?.name || monId)}${l.filter((x) => x === c.id).length > 1 ? ` ×${l.filter((x) => x === c.id).length}` : ""}`);
    const aff = affinityLabel(c.id, (t) => TYPE_PT[t] || t, (e) => ELEMENT_INFO[e]?.label || e);
    const p = c.spellProfile;
    return `<div class="forge gear-box" role="group" aria-label="Equipamento">
      <p class="forge-title">🗡 Equipamento de inventário</p>
      <p class="gear-info">+${Math.round(p.atkBonus * GEAR_RULES.mult)} ATK / +${Math.round(p.hpBonus * GEAR_RULES.mult)} HP · <b>${escapeHtml(aff)}</b>${aff !== "Qualquer monstro" ? ` ganha ×${GEAR_RULES.affinityMult} (+${Math.round(p.atkBonus * GEAR_RULES.mult * GEAR_RULES.affinityMult)})` : ""}</p>
      <p class="gear-info">Equipado em: ${where.length ? where.join(", ") : "<span class=\"muted\">nenhum</span>"} · ${app.gearFree(c.id)} livre(s)</p>
      <p class="muted gear-info">Não entra no deck. Abra um monstro e equipe pelo Inspetor.</p>
    </div>`;
  }

  doGear(c, eqId) {
    const res = this.app.equipGear(c.id, eqId);
    if (!res.ok) return this.denied(res.reason);
    const b = gearBonus(this.cardById(eqId), c);
    sound.playGearEquip(b.affinity);
    this.app.toast(`🗡 ${this.cardById(eqId).name} equipado em ${c.name}: +${b.atk} ATK / +${b.hp} HP${b.affinity ? " (afinidade ⚡)" : ""} em todas as cópias.`, "good");
    this.inspect(c.id);
    this.forgeFx("gear-burst");
    this.renderPool();
  }

  doUngear(c, idx) {
    const res = this.app.unequipGear(c.id, idx);
    if (!res.ok) return;
    sound.playUiClick();
    this.inspect(c.id);
    this.renderPool();
  }

  autoGearClick() {
    const n = this.app.autoEquip(this.app.save.deck);
    if (!n) return this.denied("Você não tem Equipamentos livres (Equip Spells dos boosters).");
    sound.playGearEquip(true);
    this.app.toast(`🗡 ${n} Equipamento(s) distribuídos pelos monstros do deck salvo.`, "good");
    this.renderPool();
  }

  // ---------- Campos: nível + efeito sorteado ----------

  /** "Nv3 " (só acima de Nv1) + bolinha da qualidade do efeito */
  fieldTag(id) {
    const f = this.app.fieldInfo(id);
    const lv = f.level > 1 ? `<b class="field-lv">Nv${f.level}</b> ` : "";
    const fx = f.affix ? `<span class="affix-dot" style="--tier:${tierInfo(f.affix.tier).color}" title="${escapeHtml(affixLabel(f.affix))}"></span>` : "";
    return lv + fx;
  }

  fieldWho(c) {
    const d = FIELD_DEFS[c.id];
    if (!d) return "";
    return escapeHtml([...d.boost.map((t) => TYPE_PT[t] || t), ...d.elements.map((e) => ELEMENT_INFO[e]?.label || e)].join(", "));
  }

  /** bônus real do campo para um monstro do deck em edição (nível, pureza e efeito) */
  fieldBonusNow(fieldCard, monCard) {
    const def = FIELD_DEFS[fieldCard.id];
    if (!def) return fieldBonusFor(fieldCard, monCard);
    const info = this.app.fieldInfo(fieldCard.id);
    const deck = this.draft.map((id) => this.cardById(id));
    const purity = fieldPurity(def, deck);
    return fieldBonus({ def, level: info.level, affix: info.affix, purity }, { card: monCard, baseAtk: monCard.atk }, false);
  }

  fieldStatsHtml(c) {
    const def = FIELD_DEFS[c.id];
    const info = this.app.fieldInfo(c.id);
    const mult = levelMult(info.level);
    const kind = def.kind === "classic" ? "Clássico (sem pureza)" : def.kind === "type" ? "de Tipo" : "de Atributo";
    let pure = "";
    if (def.kind !== "classic") {
      const deck = this.draft.map((id) => this.cardById(id));
      const share = fieldPurity(def, deck);
      const pm = purityMult(share);
      pure = `<dt>Pureza</dt><dd>${Math.round(share * 30)}/30 cartas → <b>${Math.round(pm * 100)}%</b> do bônus <small>(0% abaixo de ${Math.round(FIELD_RULES.purityFloor * 30)}, cheio com ${Math.round(FIELD_RULES.purityFull * 30)})</small></dd>`;
    }
    const fx = info.affix
      ? `<span class="affix-chip" style="--tier:${tierInfo(info.affix.tier).color}">${tierInfo(info.affix.tier).label}</span> ${escapeHtml(affixLabel(info.affix))}`
      : `<span class="muted">Nenhum: cada cópia que cair sorteia um efeito</span>`;
    return `<dt>Campo</dt><dd>${kind}</dd>
      <dt>Fortalece</dt><dd>${this.fieldWho(c)}</dd>
      <dt>Nível</dt><dd class="field-lv-row"><b class="field-lv">Nv${info.level}</b>/${FIELD_RULES.maxLevel} · +${Math.round(def.atk * mult)} ATK / +${Math.round(def.hp * mult)} HP</dd>
      ${pure}
      <dt>Efeito</dt><dd>${fx}</dd>`;
  }

  fieldForgeHtml(c) {
    const chk = this.app.fieldCheck(c.id);
    const def = FIELD_DEFS[c.id];
    const btn = chk.next
      ? `<button class="btn forge-star${chk.ok ? " primary" : ""}" data-act="field-up" ${chk.ok ? "" : "aria-disabled=\"true\""} title="${escapeHtml(chk.ok ? "Consome as cópias livres e o DP" : chk.reason)}">🌍 Subir → Nv${chk.next} <small>(+${Math.round(def.atk * levelMult(chk.next))} · ${chk.copies} cópia${chk.copies > 1 ? "s" : ""} + ${formatNum(chk.dp)} DP)</small></button>`
      : `<span class="forge-max">Nível máximo</span>`;
    return `<div class="forge" role="group" aria-label="Oficina do Campo">
      <p class="forge-title">⚒ Oficina <small>${chk.ok || !chk.next ? "" : escapeHtml(chk.reason)}</small></p>
      ${btn}
    </div>`;
  }

  doFieldUp(c) {
    const res = this.app.upgradeField(c.id);
    if (!res.ok) return this.denied(res.reason);
    sound.playFieldUp(res.next);
    this.app.toast(`🌍 ${c.name} subiu para Nv${res.next}: bônus ×${res.mult.toFixed(1)}.`, "good");
    this.inspect(c.id);
    this.forgeFx("field-burst");
    this.renderPool();
  }

  /** brilho na moldura do Inspetor (classe CSS com animação; some sozinha) */
  forgeFx(cls) {
    const frame = this.$("inspect-frame");
    frame.classList.remove("star-burst", "field-burst", "gear-burst");
    void frame.offsetWidth;
    frame.classList.add(cls);
    setTimeout(() => frame.classList.remove(cls), 1200);
    const g = gsap();
    if (g && !this.app.reducedMotion()) g.fromTo(frame, { scale: 1.08 }, { scale: 1, duration: 0.45, ease: "back.out(3)", onComplete: () => settle(frame, "transform") });
  }

  closeInspect() {
    this.modal.classList.add("hidden");
    this.inspecting = null;
  }

  /** Chamado quando a coleção muda (booster, estrela, import). */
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
