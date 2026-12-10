/**
 * Coleção: Gerenciador de Deck (rascunho → só vale quando tem 30 cartas), Card Dex paginada
 * e Inspetor de carta (keywords, atributos, anunciar cópia extra no mercado).
 * Nada aqui roda em tick de combate: só re-renderiza quando a coleção/aba muda.
 */

import { RARITY, RARITY_ORDER, ELEMENT_INFO, ELEMENT_BEATS, ELEMENT_OPPOSED, autoBuildDeck, autoPickField, fieldBonusFor, deckPowerDetail, powerMatchup, formatPower, TYPE_PT, elementIcon, typeIcon, categoryIcon } from "./cardData.js";
import { KEYWORD_META, formatEffectTitle, formatEffectDesc, formatEffectBadge } from "./effectsData.js";
import { sound } from "./sound.js";
import { MAX_DECKS } from "./storage.js";
import { maxCopies, deckBlock, assignDeckStars, isSpellId, starMultiplier, starCount, STARS, FOIL, foilCount, deckFoil } from "./rulesData.js";
import { GEAR_RULES, gearBonus, affinityLabel } from "./gearData.js";
import { FIELD_DEFS, FIELD_RULES, fieldBonus, fieldPurity, purityMult, levelMult, affixLabel, tierInfo } from "./fieldsData.js";
import { rarityIcon } from "./cardFrame.js";
import { FOIL_TYPES, FOIL_BY_ID, makeBase, FoilLoop, FoilView, W as FOIL_W, H as FOIL_H } from "./foil.js";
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
    this.draft = [...(app.save.decks?.[app.save.activeDeck]?.ids || app.save.deck)];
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
    this.fillTypeSelects();
    this.$("deck-bar").addEventListener("click", (e) => this.deckBarClick(e));
    ["pool-search", "pool-cat", "pool-el", "pool-type", "pool-sort"].forEach((id) => this.$(id).addEventListener("input", () => this.renderPool()));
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
    this.$("gear-modal").addEventListener("click", (e) => this.gearPickClick(e));
    this.$("fusion-modal").addEventListener("click", (e) => this.fusionClick(e));
    this.$("fusion-modal").addEventListener("input", (e) => { if (e.target.id === "fz-search" && this.fz) { this.fz.q = e.target.value; this.renderFusion(); } });
    this.$("btn-fusion").addEventListener("click", () => this.openFusion(null));
    this.$("btn-autodeck").addEventListener("click", () => this.autoDeck());
    this.$("btn-autogear").addEventListener("click", () => this.autoGearClick());

    // ---- Dex ----
    const rerenderDex = () => {
      this.dexPage = 0;
      this.renderDex();
    };
    this.$("dex-search").addEventListener("input", rerenderDex);
    this.$("dex-type").addEventListener("change", rerenderDex);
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
      if (tile) this.inspect(tile.dataset.id, { star: Number(tile.dataset.star) || null, foil: tile.dataset.foil === "1" });
    });

    this.modal.addEventListener("click", (e) => {
      const act = e.target.closest("[data-act]");
      if (act) this.inspectAction(act.dataset.act, act);
    });
    const fr = this.$("inspect-frame");
    fr.addEventListener("mousemove", (e) => {
      if (!this.foilOpts) return;
      const r = fr.getBoundingClientRect();
      this.foilOpts.tilt = [((e.clientX - r.left) / r.width - 0.5) * 2, ((e.clientY - r.top) / r.height - 0.5) * 2];
    });
    fr.addEventListener("mouseleave", () => this.foilOpts && (this.foilOpts.tilt = null));
    this.$("inspect-foil").addEventListener("click", (e) => {
      const fb = e.target.closest("[data-foil-frame]");
      if (fb) {
        this.foilFrame = this.foilFrame === false;
        if (this.foilOpts) this.foilOpts.frameSparks = this.foilFrame;
        this.renderFoilAdmin();
        return;
      }
      const b = e.target.closest("[data-foil]");
      if (b) this.setInspectFoil(b.dataset.foil || null);
    });
  }

  // ---- ADMIN/TESTE: foil no Inspetor (só visual; não altera save nem coleção) ----
  renderFoilAdmin() {
    const cur = this.foilTestId || "";
    const btn = (id, label, title = "") => `<button class="btn small${id === cur ? " primary" : ""}" data-foil="${id}" title="${escapeHtml(title)}">${label}</button>`;
    this.$("inspect-foil").innerHTML = `<h4>🧪 Foil (teste admin)</h4><div class="foil-btns"><button class="btn small${this.foilFrame !== false ? " primary" : ""}" data-foil-frame="1" title="Centelhas na moldura (ligado por padrão)">✨ Moldura</button>${btn("", "Nenhum")}${FOIL_TYPES.map((f) => btn(f.id, f.nome.split(" · ")[0].split(" (")[0], f.desc)).join("")}</div>`;
  }

  setInspectFoil(id) {
    this.foilTestId = id && FOIL_BY_ID[id] ? id : null;
    this.renderFoilAdmin();
    this.applyInspectFoil();
  }

  applyInspectFoil() {
    const cv = this.$("inspect-foil-cv");
    const c = this.inspecting;
    const effId = () => this.foilTestId || (this.inspectFoil ? FOIL.type : null);
    const type = effId() ? FOIL_BY_ID[effId()] : null;
    if (!c || !type || this.$("inspect-img").classList.contains("silhouette")) {
      cv.hidden = true;
      this.$("inspect-img").style.visibility = "";
      return;
    }
    this.foilLoop ||= new FoilLoop();
    this.foilView ||= new FoilView(cv, this.foilLoop);
    this.foilBases ||= new Map();
    const src = this.cimg(c, this.inspectStar, false); // base SEM foil: o shader/efeito é aplicado ao vivo por cima
    const show = (base) => {
      if (this.inspecting !== c || effId() !== type.id) return;
      const reduced = document.body.classList.contains("motion-reduced");
      this.foilOpts = { intensity: 1, speed: 1, scope: "art", animate: !reduced, levels: 12, tilt: null, frameSparks: this.foilFrame !== false };
      this.foilView.set(base, type, this.foilOpts);
      cv.hidden = false;
      this.$("inspect-img").style.visibility = "hidden";
    };
    if (this.foilBases.has(src)) return show(this.foilBases.get(src));
    const img = new Image();
    img.onload = () => {
      const k = document.createElement("canvas");
      k.width = FOIL_W;
      k.height = FOIL_H;
      const x = k.getContext("2d");
      x.drawImage(img, 0, 0);
      const base = makeBase(x.getImageData(0, 0, FOIL_W, FOIL_H), this.inspectStar > 1 ? this.inspectStar - 1 : 0);
      this.foilBases.set(src, base);
      show(base);
    };
    img.src = src;
  }

  /** Imagem da carta com as estrelas que o jogador fundiu (só monstros). */
  cimg(c, level = null, foil = false) {
    return this.app.cardImg(c, level, foil);
  }

  cardById(id) {
    return this.db.byId.get(id) || null;
  }

  // ==================== DECK ====================

  /** Preenche os filtros de Tipo (Mago, Dragão, Inseto…) com os tipos que existem no jogo. */
  fillTypeSelects() {
    const types = [...new Set(this.db.list.filter((c) => c.isMonster).map((c) => c.monsterType))]
      .map((t) => [t, TYPE_PT[t] || t])
      .sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
    const html = `<option value="all">Tipo</option>` + types.map(([t, pt]) => `<option value="${t}">${escapeHtml(pt)}</option>`).join("");
    this.$("pool-type").innerHTML = html;
    this.$("dex-type").innerHTML = html;
  }

  // ---- vários decks: o ativo é o que duela (espelha save.deck / save.field) ----

  deckList() {
    return this.app.save.decks;
  }

  renderDeckBar() {
    const s = this.app.save;
    const tabs = s.decks
      .map((d, i) => `<button class="deck-tab${i === s.activeDeck ? " on" : ""}" role="tab" aria-selected="${i === s.activeDeck}" data-deck="${i}" title="${i === s.activeDeck ? "Deck em uso nos duelos" : "Usar este deck"}">${i === s.activeDeck ? "⚔ " : ""}${escapeHtml(d.name)} <small class="${d.ids.length === DECK_SIZE ? "ok" : "warn"}">${d.ids.length}/${DECK_SIZE}</small></button>`)
      .join("");
    this.$("deck-bar").innerHTML = `${tabs}
      <span class="deck-bar-actions">
        <button class="btn small" data-deck-act="new" ${s.decks.length >= MAX_DECKS ? "disabled" : ""} title="Cria uma cópia do deck atual">＋ Novo (cópia)</button>
        <button class="btn small" data-deck-act="rename">Renomear</button>
        <button class="btn small" data-deck-act="delete" ${s.decks.length <= 1 ? "disabled" : ""}>Excluir</button>
      </span>`;
  }

  deckBarClick(e) {
    const tab = e.target.closest("[data-deck]");
    if (tab) return this.switchDeck(Number(tab.dataset.deck));
    const act = e.target.closest("[data-deck-act]")?.dataset.deckAct;
    if (act === "new") this.newDeck();
    else if (act === "rename") this.renameDeck();
    else if (act === "delete") this.deleteDeck();
  }

  /** Ativa o deck `i`: cartas que você não tem mais saem (o deck fica incompleto até você completar). */
  switchDeck(i) {
    const s = this.app.save;
    if (i === s.activeDeck || !s.decks[i]) return;
    const d = s.decks[i];
    const used = {};
    const kept = [];
    const ids = d.ids.filter((id) => {
      const c = this.cardById(id);
      if (!c || c.offDeck) return false;
      used[id] = (used[id] || 0) + 1;
      if (used[id] > (s.collection[id] || 0) || deckBlock(kept, id)) return false;
      kept.push(id);
      return true;
    });
    const lost = d.ids.length - ids.length;
    d.ids = ids;
    s.activeDeck = i;
    this.draft = [...ids];
    s.field = d.field && (s.collection[d.field] || 0) > 0 ? d.field : null;
    d.field = s.field;
    if (ids.length === DECK_SIZE) {
      s.deck = [...ids];
      this.app.autoEquip?.(s.deck);
    }
    sound.playUiClick();
    this.app.persist();
    this.app.onDeckCommitted?.();
    if (lost) this.app.toast(`${lost} carta(s) deste deck não estão mais na sua coleção e saíram.`, "bad");
    this.renderDeck();
  }

  newDeck() {
    const s = this.app.save;
    if (s.decks.length >= MAX_DECKS) return;
    let n = s.decks.length + 1;
    while (s.decks.some((d) => d.name === `Deck ${n}`)) n++;
    s.decks.push({ name: `Deck ${n}`, ids: [...this.draft], field: s.field || null });
    s.activeDeck = s.decks.length - 1;
    sound.playCraft();
    this.app.persist();
    this.renderDeck();
    this.app.toast(`Deck ${n} criado como cópia do anterior: edite à vontade.`, "good");
  }

  async renameDeck() {
    const s = this.app.save;
    const d = s.decks[s.activeDeck];
    const name = await this.app.modals.prompt({ title: "Renomear deck", label: "Nome do deck (até 20 letras)", value: d.name });
    if (!name) return;
    d.name = name.slice(0, 20);
    this.app.persist();
    this.renderDeckBar();
  }

  async deleteDeck() {
    const s = this.app.save;
    if (s.decks.length <= 1) return;
    const d = s.decks[s.activeDeck];
    const ok = await this.app.modals.confirm({ title: "Excluir deck", message: `Excluir "${d.name}"? As cartas continuam na sua coleção.`, okLabel: "Excluir", danger: true });
    if (!ok) return;
    s.decks.splice(s.activeDeck, 1);
    const next = Math.min(s.activeDeck, s.decks.length - 1);
    s.activeDeck = -1; // força a troca abaixo mesmo se o índice for igual
    this.switchDeck(next);
  }

  /** Guarda o rascunho e o Campo no deck ativo. */
  commitDeckSlot() {
    const s = this.app.save;
    const d = s.decks?.[s.activeDeck];
    if (!d) return;
    d.ids = [...this.draft];
    d.field = s.field || null;
  }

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
    const block = deckBlock(this.draft, id);
    if (block) return this.denied(block);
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
    this.commitDeckSlot();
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
    this.commitDeckSlot();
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
    this.renderDeckBar();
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
    const slotStars = assignDeckStars(this.draft, this.app.save.stars);
    const slotFoil = deckFoil(this.draft, this.app.save.stars, this.app.save.foil);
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
      const lv = slotStars[c.id]?.shift() || 1;
      const isFoil = lv === 1 && slotFoil[c.id] > 0 && (slotFoil[c.id]--, true);
      html += `<button class="d-slot rf rar-${c.rarity}${isPulse ? " just-added" : ""}${isFoil ? " is-foil" : ""}" data-id="${c.id}" data-from="deck" draggable="true" title="${escapeHtml(c.name)}${isFoil ? " (FOIL)" : ""}">
        <img class="card-sprite" src="${this.cimg(c, lv, isFoil)}" alt="${escapeHtml(c.name)}" draggable="false" />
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
      <div class="pv-art rf rar-${c.rarity}"><img class="card-sprite" src="${this.cimg(c)}" alt="" /></div>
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
    const type = this.$("pool-type").value;
    const sort = this.$("pool-sort").value;
    const col = this.app.save.collection;
    const counts = this.draftCounts();
    const field = this.app.save.field;
    let list = Object.keys(col).map((id) => this.cardById(id)).filter((c) => c && !c.isGear); // Equipamentos não entram no deck: só pelo Inspetor do monstro
    if (q) list = list.filter((c) => c.name.toLowerCase().includes(q) || c.id.includes(q) || (c.monsterTypePt || "").toLowerCase().includes(q));
    if (cat === "effect") list = list.filter((c) => c.effects.length);
    else if (cat === "field") list = list.filter((c) => c.isField);
    else if (cat === "Magic") list = list.filter((c) => c.category === "Magic" && !c.isField);
    else if (cat !== "all") list = list.filter((c) => c.category === cat);
    if (el !== "all") list = list.filter((c) => c.isMonster && c.element === el);
    if (type !== "all") list = list.filter((c) => c.isMonster && c.monsterType === type);
    list.sort(SORTERS[sort] || SORTERS.power);
    this.$("pool").innerHTML = list.length
      ? list.map((c) => {
          const owned = c.isField ? col[c.id] : Math.min(maxCopies(c.id), col[c.id]);
          const used = c.isField ? (field === c.id ? 1 : 0) : counts[c.id] || 0;
          const left = c.isField ? (field === c.id ? 0 : 1) : deckBlock(this.draft, c.id) ? 0 : owned - used;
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
              <span class="s-art"><img class="card-sprite" src="${this.cimg(c)}" alt="" loading="lazy" draggable="false" /></span>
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
    const dexType = this.$("dex-type").value;
    const { filter: f, rarity: r, sort, desc } = this.dex;
    const col = this.app.save.collection;
    const seen = this.app.save.seen;
    const list = this.db.list.filter((c) => {
      const owned = (col[c.id] || 0) > 0;
      if (f === "owned" && !owned) return false;
      if (f === "missing" && owned) return false;
      if (f === "new" && !(owned && seen[c.id] === false)) return false;
      if (r !== "all" && c.rarity !== r) return false;
      if (dexType !== "all" && !(c.isMonster && c.monsterType === dexType)) return false;
      if (q && !(c.name.toLowerCase().includes(q) || c.id.includes(q) || String(c.number).includes(q))) return false;
      return true;
    });
    const isNew = (c) => ((col[c.id] || 0) > 0 && seen[c.id] === false ? 1 : 0);
    const sorters = {
      ...SORTERS,
      number: (a, b) => a.id.localeCompare(b.id),
      qty: (a, b) => (col[b.id] || 0) - (col[a.id] || 0) || b.rarityInfo.order - a.rarityInfo.order || a.id.localeCompare(b.id),
      new: (a, b) => isNew(b) - isNew(a) || (col[b.id] ? 1 : 0) - (col[a.id] ? 1 : 0) || a.id.localeCompare(b.id),
    };
    list.sort(sorters[sort] || sorters.number);
    if (desc) list.reverse();
    return list;
  }

  /** Uma entrada por (carta, estrelas): 1 ★2, 3 ★1 e 8 ★0 do mesmo Blue-Eyes ocupam 3 slots. */
  dexEntries() {
    const col = this.app.save.collection;
    const out = [];
    for (const c of this.dexList()) {
      if (!(col[c.id] > 0)) {
        out.push({ c, level: 1, qty: 0 });
        continue;
      }
      const counts = this.app.levelCounts(c.id);
      for (const lv of Object.keys(counts).map(Number).sort((a, b) => a - b)) if (counts[lv] > 0) out.push({ c, level: lv, qty: counts[lv] });
      const nf = c.isMonster ? foilCount(this.app.save.foil, c.id) : 0;
      if (nf > 0) out.push({ c, level: 1, qty: nf, foil: true });
    }
    return out;
  }

  pageDex(d) {
    const pages = Math.max(1, Math.ceil(this.dexEntries().length / DEX_PAGE));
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

    const list = this.dexEntries();
    const pages = Math.max(1, Math.ceil(list.length / DEX_PAGE));
    const nFuse = this.app.fuseOptions().length;
    const fz = this.$("btn-fusion");
    if (fz) fz.innerHTML = `⚗ Fusões${nFuse ? ` <span class="tab-count">${nFuse}</span>` : ""}`;
    this.dexPage = Math.min(this.dexPage, pages - 1);
    const slice = list.slice(this.dexPage * DEX_PAGE, (this.dexPage + 1) * DEX_PAGE);
    this.$("dex-grid").innerHTML = slice.length
      ? slice.map(({ c, level, qty, foil }, i) => {
          const isNew = qty > 0 && seen[c.id] === false && slice.findIndex((e) => e.c.id === c.id) === i;
          if (isNew) this.shownNew.add(c.id);
          return `
            <button class="tile rar-${c.rarity}${qty ? "" : " locked"}${isNew ? " is-new" : ""}${foil ? " is-foil" : ""}" data-id="${c.id}" data-star="${level}"${foil ? ' data-foil="1"' : ""} title="${qty ? `${escapeHtml(c.name)}${foil ? " · FOIL" : ""}${level > 1 ? ` · ${starCount(level)}★` : ""}` : "Ainda não obtida"}">
              <span class="tile-rar">${rarityIcon(c.rarity, c.rarityInfo.label)}</span>
              ${qty ? `<span class="tile-qty">×${qty}</span>` : ""}${foil ? `<span class="tile-foil">FOIL</span>` : ""}
              <span class="tile-art"><img class="card-sprite" src="${this.cimg(c, level, foil)}" alt="" loading="lazy" /></span>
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

  /**
   * Inspetor de carta (um só popup, dois modos):
   *  - "full" (padrão; Fichário e Deck): ações de pôr/tirar do deck ou Campo, anunciar, equipamentos, Estrelas e Oficina;
   *  - "view": só leitura (duelo, drops, boosters, troféus, mercado) — nada que altere a coleção.
   * @param {{reveal?:boolean, mode?:"full"|"view"}} opts reveal: mostra a art mesmo sem possuir (cartas vistas no duelo/booster)
   */
  inspect(id, opts = {}) {
    const c = this.db.byId.get(id);
    if (!c) return;
    this.inspectMode = opts.mode || (this.modal.classList.contains("hidden") ? "full" : this.inspectMode || "full");
    const save = this.app.save;
    const qty = save.collection[id] || 0;
    const keepStar = this.inspecting?.id === id ? this.inspectStar : null;
    this.inspectStar = c.isMonster && qty ? opts.star ?? keepStar ?? this.app.starLevel(id) : 1;
    this.inspectFoil = !!(c.isMonster && qty && (opts.foil ?? (this.inspecting?.id === id ? this.inspectFoil : false)) && foilCount(save.foil, id) > 0);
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
    img.src = this.cimg(c, this.inspectStar, this.inspectFoil);
    img.alt = c.name;
    img.classList.toggle("silhouette", !showArt);
    this.$("inspect-rarity").innerHTML = `${rarityIcon(c.rarity, c.rarityInfo.label)} <span class="rar-text rar-text-${c.rarity}">${c.rarityInfo.label}</span>`;
    this.$("inspect-owned").textContent = known ? this.ownedText(c) : "NÃO OBTIDA";
    this.$("inspect-name").textContent = c.name;

    const tags = [`<span class="chip">#${c.id}</span>`, `<span class="chip frame-chip frame-${c.frame || "normal"}">${c.frameInfo?.label || CAT_PT[c.category]}</span>`];
    if (c.isMonster) {
      tags.push(`<span class="chip chip-ic">${elementIcon(c.element)} ${c.elementInfo?.label || c.element}</span>`);
      tags.push(`<span class="chip chip-ic">${typeIcon(c.monsterType)} ${escapeHtml(c.monsterTypePt)}</span>`);
      if (c.level) tags.push(`<span class="chip chip-ic"><img class="px-lv" src="ui/icons/lv-level.png" alt="" /> Nível ${c.level}</span>`);
    } else {
      tags.push(`<span class="chip chip-ic">${categoryIcon(c)} ${CAT_PT[c.category]}</span>`);
    }
    if (this.inspectFoil) tags.unshift(`<span class="chip foil-chip">✦ FOIL</span>`);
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
    const star = this.inspectStar;
    const mult = starMultiplier(star);
    const sAtk = Math.round(c.atk * mult);
    const sHp = Math.round(c.hp * mult);
    const up = (base, v) => (v !== base ? `${v} <small class="star-up-val">(base ${base})</small>` : `${v}`);
    const gb = c.isMonster ? this.app.gearBonusOf(c.id) : { atk: 0, hp: 0 };
    const gTag = (v) => (v ? ` <small class="gear-tag">+${v} 🗡</small>` : "");
    this.$("inspect-stats").innerHTML = c.isMonster
      ? `<dt>ATK</dt><dd>${up(c.atk, sAtk)}${gTag(gb.atk)}</dd><dt>HP</dt><dd>${up(c.hp, sHp)}${gTag(gb.hp)}${c.def === 0 ? " <small>(piso)</small>" : ""}</dd>
         <dt>Poder</dt><dd>${sAtk + sHp}</dd><dt>Vence</dt><dd>${beats ? `${elementIcon(beats.key)} ${beats.label}${beatsNote}` : "—"}</dd>
         <dt>Estrela</dt><dd class="star-row">${this.starTag(c.id, true, star)}</dd>`
      : c.isField && FIELD_DEFS[c.id]
        ? this.fieldStatsHtml(c)
        : `<dt>Tipo</dt><dd>${CAT_PT[c.category]}</dd><dt>Efeito</dt><dd>${escapeHtml(c.spellProfile?.badge || "—")}</dd>`;
    this.renderInspectActions();
    this.renderFoilAdmin();
    this.applyInspectFoil();

    this.app.modals.open(this.modal, { onClose: () => (this.inspecting = null) });
  }

  renderInspectActions() {
    const c = this.inspecting;
    if (!c) return;
    if (this.inspectMode === "view") {
      this.$("inspect-actions").innerHTML = "";
      return;
    }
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
      if (qty > 0 && (counts[c.id] || 0) < qty && !deckBlock(this.draft, c.id) && this.draft.length < DECK_SIZE) {
        actions.push(`<button class="btn" data-act="add">Pôr no deck</button>`);
      }
      if ((counts[c.id] || 0) > 0) actions.push(`<button class="btn" data-act="remove">Tirar do deck (${counts[c.id]})</button>`);
    }
    if (c.isMonster && qty > 0) actions.push(this.gearHtml(c));
    if (c.isMonster && qty >= 2) {
      const n = this.app.fuseOptions().filter((o) => o.id === c.id).length;
      actions.push(`<button class="btn fuse-shortcut${n ? " primary" : ""}" data-act="fusion" title="Abre a janela de fusões">⚗ Fusão de cartas${n ? ` (${n} possível${n > 1 ? "is" : ""})` : ""}</button>`);
    }
    if (c.isField && FIELD_DEFS[c.id] && qty > 0) actions.push(this.fieldForgeHtml(c));
    this.$("inspect-actions").innerHTML = actions.join("");
  }

  /** "Você tem 12: 8 ★0 · 3 ★1 · 1 ★2" */
  ownedText(c) {
    const qty = this.app.save.collection[c.id] || 0;
    if (!c.isMonster) return `Você tem ${qty} cópia(s)`;
    const counts = this.app.levelCounts(c.id);
    const parts = Object.keys(counts).map(Number).sort((a, b) => a - b).filter((l) => counts[l] > 0).map((l) => `${counts[l]} ★${starCount(l)}`);
    const nf = foilCount(this.app.save.foil, c.id);
    if (nf) parts.push(`${nf} ✦FOIL`);
    return `Você tem ${qty}${parts.length > 1 ? `: ${parts.join(" · ")}` : " cópia(s)"}`;
  }

  /** ★ (só aparece com estrelas fundidas, ou sempre com `full`); `level` = a cópia que está aberta */
  starTag(id, full = false, level = null) {
    const lv = level ?? this.app.starLevel(id);
    const n = starCount(lv);
    const max = STARS.max - 1;
    if (!full) return n > 0 ? `<b class="star-tag">★${n}</b> ` : "";
    return `<span class="stars" aria-label="${n} de ${max} estrelas">${"★".repeat(n)}<span class="stars-off">${"★".repeat(max - n)}</span></span> <small>+${Math.round((starMultiplier(lv) - 1) * 100)}% ATK/HP</small>`;
  }

  /**
   * Caixa de fusão (Estrelas e nível de Campo): de → para, o que custa (verde = tem, vermelho = falta),
   * o que ganha e um único botão.
   */
  fuseBox({ icon, title, from, to, help, reqs, gain, chk, act, label }) {
    const rows = reqs
      .map((r) => `<li class="${r.have >= r.need ? "ok" : "no"}"><span class="fr-mark">${r.have >= r.need ? "✔" : "✖"}</span><span class="fr-name">${r.name}<small>${r.note}</small></span><b class="fr-n">${formatNum(r.have)} / ${formatNum(r.need)}</b></li>`)
      .join("");
    return `<div class="fuse" role="group" aria-label="${title}">
      <div class="fuse-head"><b>${icon} ${title}</b><span class="fuse-arrow"><i>${from}</i> → <i class="to">${to}</i></span></div>
      <p class="fuse-help">${help}</p>
      <ul class="fuse-reqs">${rows}</ul>
      <p class="fuse-gain">${gain}</p>
      <button class="btn fuse-go${chk.ok ? " primary" : ""}" data-act="${act}" ${chk.ok ? "" : "aria-disabled=\"true\""}>${chk.ok ? label : escapeHtml(chk.reason)}</button>
    </div>`;
  }

  inspectAction(act, el = null) {
    const c = this.inspecting;
    if (!c) return;
    if (act === "gear-slot") return this.openGearPicker(c, Number(el.dataset.idx));
    if (act === "sell") return this.app.market.openSell(c.id);
    if (act === "fusion") return this.openFusion(c.id);
    if (act === "field-up") return this.doFieldUp(c);
    else if (act === "add") this.addToDraft(c.id, null);
    else if (act === "remove") (c.isField ? this.setField(null) : this.removeFromDraft(c.id));
    this.renderInspectActions();
    this.$("inspect-owned").textContent = this.ownedText(c);
  }

  // ---------- Janela de fusões ("forja": escolhe a carta à esquerda, vê e confirma a fusão à direita) ----------

  openFusion(focusId = null) {
    this.fz = { id: focusId, level: null, qty: 1, msg: null, pop: false, q: "" };
    this.$("fusion-body").innerHTML = `
      <div class="fz-head">
        <h3 id="fusion-title">⚗ Forja de cartas</h3>
        <p class="fz-recipe" aria-label="Receitas"><span>0★+0★ → 1★</span><span>1★+1★ → 2★</span><span>2★+2★ → 3★</span><span>3★+3★ → 4★</span><span>4★+4★ → 5★</span></p>
      </div>
      <div class="fz-layout">
        <aside class="fz-side">
          <input type="search" id="fz-search" placeholder="Buscar carta…" aria-label="Buscar carta para fundir" autocomplete="off" spellcheck="false" />
          <ul class="fz-list" id="fz-list"></ul>
        </aside>
        <section class="fz-stage" id="fz-stage" aria-live="polite"></section>
      </div>`;
    this.renderFusion();
    this.app.modals.open(this.$("fusion-modal"));
  }

  /** opções agrupadas por carta { id: [opção por nível] } */
  fzGroups() {
    const by = {};
    for (const o of this.app.fuseOptions()) (by[o.id] ||= []).push(o);
    return by;
  }

  renderFusion() {
    const by = this.fzGroups();
    const fz = this.fz;
    const q = fz.q.trim().toLowerCase();
    let ids = Object.keys(by);
    if (fz.id && !by[fz.id] && this.cardById(fz.id)?.isMonster && (this.app.save.collection[fz.id] || 0) > 0) ids.push(fz.id);
    ids.sort((a, b) => starCount(this.app.starLevel(b)) - starCount(this.app.starLevel(a)) || this.cardById(b).rarityInfo.order - this.cardById(a).rarityInfo.order || this.cardById(a).name.localeCompare(this.cardById(b).name));
    if (!fz.id || !ids.includes(fz.id)) fz.id = Object.keys(by).length ? ids.find((i) => by[i]) : null;
    const opts = by[fz.id] || [];
    if (!opts.some((o) => o.level === fz.level)) fz.level = opts[0]?.level ?? null;
    const shown = q ? ids.filter((i) => this.cardById(i).name.toLowerCase().includes(q) || i.includes(q)) : ids;
    this.$("fz-list").innerHTML = shown.length
      ? shown
          .map((i) => {
            const c = this.cardById(i);
            const n = by[i]?.length || 0;
            const pairs = (by[i] || []).reduce((t, o) => t + Math.floor(o.spare / 2), 0);
            return `<li><button class="fz-item rar-${c.rarity}${i === fz.id ? " on" : ""}${n ? "" : " none"}" data-fzcard="${i}">
              <span class="fz-thumb"><img class="card-sprite" src="${this.cimg(c)}" alt="" draggable="false" /></span>
              <span class="fz-iname"><span class="fz-iline">${escapeHtml(c.name)}${starCount(this.app.starLevel(i)) ? ` <b class="fz-star">★${starCount(this.app.starLevel(i))}</b>` : ""}</span><small>${n ? `${pairs} ${pairs > 1 ? "fusões possíveis" : "fusão possível"}` : "sem fusão agora"}</small></span>
            </button></li>`;
          })
          .join("")
      : `<li class="fz-nolist">${ids.length ? "Nenhuma carta com esse nome." : "Você ainda não tem cartas repetidas para fundir."}</li>`;
    this.renderFzStage(by);
  }

  renderFzStage(by = this.fzGroups()) {
    const app = this.app;
    const fz = this.fz;
    const stage = this.$("fz-stage");
    const c = fz.id ? this.cardById(fz.id) : null;
    if (!c) {
      stage.innerHTML = `<div class="fz-empty"><div class="fz-empty-ic">⚗</div><b>Nada para fundir ainda</b><p>Junte <b>2 cópias da mesma carta com as mesmas estrelas</b> (fora do deck) para criar uma carta mais forte. Cartas repetidas vêm dos duelos.</p></div>`;
      return;
    }
    const opts = by[c.id] || [];
    const o = opts.find((x) => x.level === fz.level);
    const counts = app.levelCounts(c.id);
    const deckUse = {};
    for (const l of assignDeckStars(app.save.deck, app.save.stars)[c.id] || []) deckUse[l] = (deckUse[l] || 0) + 1;
    const inv = Object.keys(counts).map(Number).sort((a, b) => a - b).filter((l) => counts[l] > 0)
      .map((l) => `<span class="fz-pill${o && l === o.level ? " on" : ""}">${starCount(l)}★ <b>×${counts[l]}</b>${deckUse[l] ? `<small>${deckUse[l]} no deck</small>` : ""}</span>`).join("");
    const head = `<div class="fz-title"><span class="rar-text rar-text-${c.rarity}">${rarityIcon(c.rarity, c.rarityInfo.label)}</span><b>${escapeHtml(c.name)}</b><span class="fz-inv" aria-label="Suas cópias">${inv}</span></div>`;
    if (!o) {
      stage.innerHTML = `${head}<div class="fz-empty"><div class="fz-empty-ic">⌛</div><b>Sem fusão possível agora</b><p>Precisa de <b>2 cópias com o mesmo número de estrelas</b>, fora do deck. Cópias que o deck usa não entram: tire-as do deck para fundir.</p></div>`;
      return;
    }
    const maxCards = Math.floor(o.spare / 2);
    const maxAfford = Math.floor(app.save.dp / o.dp);
    const maxQty = Math.max(1, maxCards);
    fz.qty = Math.max(1, Math.min(fz.qty, maxQty));
    const n = fz.qty;
    const cost = o.dp * n;
    const ok = app.save.dp >= cost;
    const m0 = starMultiplier(o.level);
    const m1 = starMultiplier(o.next);
    const row = (label, a, b) => `<div class="fz-stat"><span>${label}</span><i>${a}</i><em>→</em><b>${b}</b><u>+${b - a}</u></div>`;
    const slot = (lv, extra = "", cap = "") => `<div class="fz-slot ${extra}"><span class="fz-bigcard rf rar-${c.rarity}"><img class="card-sprite" src="${app.cardImg(c, lv)}" alt="" draggable="false" /></span><span class="fz-cap">${cap}</span></div>`;
    const tabs = opts
      .map((x) => `<button class="fz-tab${x.level === o.level ? " on" : ""}" data-fzlv="${x.level}" aria-pressed="${x.level === o.level}">${starCount(x.level)}★ → ${starCount(x.next)}★<small>${Math.floor(x.spare / 2)} par${Math.floor(x.spare / 2) > 1 ? "es" : ""}</small></button>`)
      .join("");
    stage.innerHTML = `${head}
      <div class="fz-tabs" role="group" aria-label="Qual fusão">${tabs}</div>
      <div class="fz-forge">
        ${slot(o.level, "in", `${starCount(o.level)}★`)}
        <b class="fz-op">+</b>
        ${slot(o.level, "in", `${starCount(o.level)}★`)}
        <b class="fz-op eq">=</b>
        ${slot(o.next, `out${fz.pop ? " pop" : ""}`, `${starCount(o.next)}★`)}
      </div>
      <p class="fz-msg${fz.msg ? " show" : ""}" role="status">${fz.msg || ""}</p>
      <div class="fz-stats">
        ${row("ATK", Math.round(c.atk * m0), Math.round(c.atk * m1))}
        ${row("HP", Math.round(c.hp * m0), Math.round(c.hp * m1))}
      </div>
      <div class="fz-buy">
        <div class="fz-qty" role="group" aria-label="Quantidade de fusões">
          <button class="btn" data-fzq="-1" ${n <= 1 ? "disabled" : ""} aria-label="Menos">−</button>
          <span><b>${n}</b> ${n > 1 ? "fusões" : "fusão"}</span>
          <button class="btn" data-fzq="1" ${n >= maxQty ? "disabled" : ""} aria-label="Mais">＋</button>
          <button class="btn" data-fzq="max" ${n >= Math.min(maxQty, Math.max(1, maxAfford)) ? "disabled" : ""}>Máx.</button>
        </div>
        <p class="fz-sum">Gasta <b>${2 * n}</b> × ${starCount(o.level)}★ e gera <b>${n}</b> × ${starCount(o.next)}★ · <b class="${ok ? "" : "bad"}">${formatNum(cost)} DP</b> <small>(você tem ${formatNum(app.save.dp)})</small></p>
        <button class="btn fz-go${ok ? " primary" : ""}" data-fzgo="1" ${ok ? "" : 'aria-disabled="true"'}>${ok ? `Fundir${n > 1 ? ` ×${n}` : ""}` : `Faltam ${formatNum(cost - app.save.dp)} DP`}</button>
      </div>`;
    fz.pop = false;
  }

  fusionClick(e) {
    const fz = this.fz;
    if (!fz) return;
    const t = e.target.closest("[data-fzcard],[data-fzlv],[data-fzq],[data-fzgo]");
    if (!t) return;
    if (t.dataset.fzcard) {
      fz.id = t.dataset.fzcard;
      fz.level = null;
      fz.qty = 1;
      fz.msg = null;
      sound.playUiClick();
      return this.renderFusion();
    }
    if (t.dataset.fzlv) {
      fz.level = Number(t.dataset.fzlv);
      fz.qty = 1;
      fz.msg = null;
      sound.playUiClick();
      return this.renderFzStage();
    }
    if (t.dataset.fzq) {
      const o = this.fzGroups()[fz.id]?.find((x) => x.level === fz.level);
      if (!o) return;
      const maxCards = Math.max(1, Math.floor(o.spare / 2));
      fz.qty = t.dataset.fzq === "max" ? Math.min(maxCards, Math.max(1, Math.floor(this.app.save.dp / o.dp))) : Math.max(1, Math.min(maxCards, fz.qty + Number(t.dataset.fzq)));
      sound.playUiClick();
      return this.renderFzStage();
    }
    const c = this.cardById(fz.id);
    const res = this.app.fuse(fz.id, fz.level, fz.qty);
    if (!res.ok) return this.denied(res.reason);
    sound.playStarUp(res.next);
    fz.msg = `✔ ${2 * res.times} × ${starCount(res.level)}★ viraram ${res.times} × <b>${starCount(res.next)}★</b> · −${formatNum(res.spent)} DP`;
    fz.pop = true;
    fz.qty = 1;
    fz.level = res.level; // continua no mesmo degrau se ainda houver par; senão a seleção cai no primeiro disponível
    this.renderFusion();
    this.renderDex();
    this.renderDeck();
    if (this.inspecting?.id === c.id) this.renderInspectActions();
  }

  // ---------- Equipamentos de inventário ----------

  /** Bloco do Inspetor de um monstro: só os slots (clique abre o seletor num popup, sem encher o Inspetor). */
  gearHtml(c) {
    const app = this.app;
    const list = app.gearOf(c.id);
    const slots = app.gearSlots(c.id);
    const tot = app.gearBonusOf(c.id);
    const master = c.effects.some((e) => e.type === "equip_master");
    const boxes = Array.from({ length: slots }, (_, i) => {
      const eq = list[i] ? this.cardById(list[i]) : null;
      if (!eq) return `<button class="gear-slot" data-act="gear-slot" data-idx="${i}" title="Slot livre: clique para equipar"><span class="gs-plus">＋</span></button>`;
      const b = gearBonus(eq, c);
      return `<button class="gear-slot filled${b.affinity ? " aff" : ""}" data-act="gear-slot" data-idx="${i}" title="${escapeHtml(eq.name)} · +${b.atk * (master ? 2 : 1)}/+${b.hp * (master ? 2 : 1)}${b.affinity ? " ⚡" : ""} · clique para trocar ou tirar">
        <img class="card-sprite" src="${eq.artImage || eq.image}" alt="" draggable="false" /><small>+${b.atk * (master ? 2 : 1)}/+${b.hp * (master ? 2 : 1)}</small></button>`;
    }).join("");
    const nextSlot = slots < 3 ? ` · ${slots === 1 ? "2★" : "4★"} abre +1 slot` : "";
    return `<div class="forge gear-box" role="group" aria-label="Equipamentos">
      <p class="forge-title">🗡 Equipamentos <small>${list.length}/${slots}${nextSlot}${tot.atk ? ` · total +${tot.atk} ATK / +${tot.hp} HP` : ""}${master ? " · Mestre de Armas ×2" : ""}</small></p>
      <div class="gear-slots">${boxes}</div>
    </div>`;
  }

  /** Popup do slot: o que está equipado (tirar) + equipamentos livres (equipar/trocar). */
  openGearPicker(c, idx) {
    const app = this.app;
    const cur = app.gearOf(c.id)[idx] ? this.cardById(app.gearOf(c.id)[idx]) : null;
    const master = c.effects.some((e) => e.type === "equip_master");
    const k = master ? 2 : 1;
    const aff = (eq) => affinityLabel(eq.id, (t) => TYPE_PT[t] || t, (e) => ELEMENT_INFO[e]?.label || e);
    const free = Object.keys(app.save.collection)
      .map((id) => this.cardById(id))
      .filter((eq) => eq?.isGear && app.gearFree(eq.id) > 0)
      .map((eq) => ({ eq, b: gearBonus(eq, c) }))
      .sort((x, y) => y.b.atk + y.b.hp - (x.b.atk + x.b.hp));
    const row = ({ eq, b }, btn) => `<li class="gp-row${b.affinity ? " aff" : ""}">
        <span class="gp-art"><img class="card-sprite" src="${eq.artImage || eq.image}" alt="" /></span>
        <span class="gp-main"><b>${escapeHtml(eq.name)}</b><small>+${b.atk * k} ATK / +${b.hp * k} HP${b.affinity ? " · ⚡ afinidade" : ""} · combina com ${escapeHtml(aff(eq))}</small></span>${btn}</li>`;
    this.gearPick = { monId: c.id, idx };
    this.$("gear-modal-body").innerHTML = `
      <h3 id="gear-modal-title">🗡 Slot ${idx + 1} · ${escapeHtml(c.name)}</h3>
      ${cur ? `<p class="gp-label">Equipado agora</p><ul class="gp-list">${row({ eq: cur, b: gearBonus(cur, c) }, `<button class="btn" data-gp="off">Tirar</button>`)}</ul>` : ""}
      <p class="gp-label">${cur ? "Trocar por" : "Equipar"}</p>
      ${free.length ? `<ul class="gp-list">${free.map((x) => row(x, `<button class="btn primary" data-gp="on" data-gear="${x.eq.id}">${cur ? "Trocar" : "Equipar"}</button>`)).join("")}</ul>` : `<p class="muted">Nenhum Equipamento livre. Eles caem dos duelistas (Equip Spells).</p>`}`;
    app.modals.open(this.$("gear-modal"));
  }

  gearPickClick(e) {
    const btn = e.target.closest("[data-gp]");
    if (!btn || !this.gearPick) return;
    const c = this.cardById(this.gearPick.monId);
    const { idx } = this.gearPick;
    this.app.modals.close(this.$("gear-modal"), { silent: true });
    if (btn.dataset.gp === "off") return this.doUngear(c, idx);
    if (this.app.gearOf(c.id)[idx]) this.app.unequipGear(c.id, idx);
    this.doGear(c, btn.dataset.gear);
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
    return escapeHtml([...d.boost.map((t) => TYPE_PT[t] || t), ...d.elements.map((e) => ELEMENT_INFO[e]?.label || e), ...(d.label ? [d.label] : [])].join(", "));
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
    const cur = this.app.fieldInfo(c.id).level;
    if (!chk.next) return `<div class="fuse"><div class="fuse-head"><b>🌍 Nível do Campo</b><span class="fuse-arrow"><i class="to">Nv${cur} — máximo</i></span></div></div>`;
    const qty = this.app.save.collection[c.id] || 0;
    return this.fuseBox({
      icon: "🌍",
      title: "Subir nível do Campo",
      from: `Nv${cur}`,
      to: `Nv${chk.next}`,
      help: `Gasta cópias repetidas e DP. Vale para todas as cópias do Campo.`,
      reqs: [
        { name: "Cópias extras", note: `você tem ${qty} no total; a última e a do slot de Campo não contam`, have: chk.have.spare, need: chk.copies },
        { name: "DP", note: "", have: chk.have.dp, need: chk.dp },
      ],
      gain: `Ganha: +${Math.round(def.atk * levelMult(cur))} → <b>+${Math.round(def.atk * levelMult(chk.next))}</b> ATK/HP para quem o Campo beneficia`,
      chk,
      act: "field-up",
      label: `Subir (${chk.copies} cópia${chk.copies > 1 ? "s" : ""} + ${formatNum(chk.dp)} DP)`,
    });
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
    this.app.modals.close(this.modal);
  }

  /** Chamado quando a coleção muda (booster, estrela, import). */
  refresh(activeTab) {
    // garante que o rascunho não usa cartas que não existem mais (import de save)
    if (this.draft.length === DECK_SIZE || this.draft.some((id) => !this.app.save.collection[id])) {
      this.draft = [...(this.app.save.decks?.[this.app.save.activeDeck]?.ids || this.app.save.deck)];
    }
    if (activeTab === "deck") this.renderDeck();
    if (activeTab === "dex") this.renderDex();
  }
}

export { RARITY_ORDER };
