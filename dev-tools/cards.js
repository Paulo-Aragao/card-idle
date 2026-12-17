/**
 * Editor visual de cartas: cria e edita cartas (monstros, Magias, Armadilhas, Equipamentos), atributos, efeitos (keywords),
 * raridade, perfil de Magia, afinidade/concessões de Equipamento, arte e drops.
 * Reaproveita os módulos reais do jogo. Salva por POST /api/cards (dev-tools/server.py → cards_api.py).
 * Abra por `python dev-tools/server.py` → http://localhost:8091/dev-tools/cards.html
 */
const realFetch = window.fetch.bind(window);
window.fetch = (u, o) => realFetch(typeof u === "string" && u.startsWith("./") ? "../" + u.slice(2) : u, o);

const { loadCardDatabase, RARITY, RARITY_ORDER, TYPE_PT } = await import("../js/cardData.js");
const { buildCardImages } = await import("../js/cardFrame.js");
const { KEYWORD_META, formatEffectDesc, formatEffectTitle } = await import("../js/effectsData.js");

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const J = (x) => JSON.parse(JSON.stringify(x));
const jget = async (f) => JSON.parse(await (await realFetch(`../data/${f}`, { cache: "no-store" })).text());

// ---------- dados brutos (o que será gravado) ----------
const raw = {
  cards: (await jget("cards.json")).cards,
  effects: await jget("effects.json"),
  spells: await jget("spells.json"),
  gear: await jget("gear.json"),
  tax: await jget("taxonomy.json"),
  duel: await jget("duelists.json"),
};
const db = await loadCardDatabase();
await buildCardImages(db.list, "../art/atlas.png");
const byId = db.byId;

const ELEMENTS = ["Fire", "Wind", "Earth", "Thunder", "Water", "Light", "Dark"];
const EL_PT = Object.fromEntries(Object.entries(raw.tax.elements).map(([k, v]) => [k, v.label]));
const TYPES = Object.keys(TYPE_PT);
const MON_KINDS = ["Normal", "Effect", "Ritual"];
const VFX = ["raigeki", "dark_hole", "tsunami", "reborn", "fireball", "fire_storm", "heal", "light_swords", "mill", "mind_control", "ritual", "equip", "field", "team_buff", "acid_rain", "trap_wave", "trap_snipe"];
const ICONS = ["attr-fire", "attr-wind", "attr-earth", "attr-thunder", "attr-water", "attr-light", "attr-dark", "attr-divine", "attr-spell", "attr-trap", "st-continuous", "st-counter", "st-equip", "st-field", "st-quickplay", "st-ritual", "deck-monster", "deck-spell", "type-dragon", "type-warrior", "type-spellcaster", "type-fiend", "type-fairy", "type-zombie", "type-machine"];
const RARITIES = ["common", "rare", "super", "legend", "secret"];
const dropKeys = Object.keys(raw.duel.drops);

// kind de Magia → campos numéricos
const SPELL_KINDS = {
  raigeki: [["power", "Dano (power)"]],
  board_wipe: [["enemyDmg", "Dano inimigos"], ["allyDmg", "Dano aliados"]],
  reborn: [],
  mind_control: [],
  heal: [["heal", "Cura fixa"], ["healPct", "Cura % HP máx."], ["overflow", "Excedente (0–1)", true]],
  burn: [["dmg", "Dano"]],
  burn_pct: [["pct", "% do HP máx."]],
  aoe_dmg: [["dmg", "Dano em todos"]],
  debuff_all: [["debuff", "Redução de ATK"]],
  mill: [["millCount", "Cartas do deck"]],
  ward: [["count", "Magias anuladas"]],
  team_buff: [["tag", "Etiqueta", false, "text"]],
  ritual: [["atkBonus", "+ATK"], ["hpBonus", "+HP"]],
  equip: [["atkBonus", "+ATK"], ["hpBonus", "+HP"]],
  trap_weaken: [["dmg", "Dano"], ["debuff", "Redução de ATK"]],
  trap_snipe: [["dmg", "Dano"], ["debuff", "Redução de ATK"]],
};

// keyword → parâmetros [chave, rótulo, tipo, opções]
const TYPE_OPTS = TYPES;
const KW_PARAMS = {
  piercing: [["value", "Descartar", "int"]],
  deathtouch: [], sturdy: [], first_strike: [], negate_traps: [], spellproof: [],
  reflect: [["value", "% refletido", "int"]],
  fury: [["value", "+ATK", "int"], ["trigger", "Gatilho", "enum", ["turn", "kill"]]],
  lifesteal: [["value", "% dreno", "int"]],
  recruit: [["monsterType", "Tipo", "enum", TYPE_OPTS]],
  rescue: [["monsterType", "Tipo", "enum", ["Any", ...TYPE_OPTS]], ["hp", "% HP ao voltar", "int"]],
  direct_strike: [["value", "Cartas (N)", "int"]],
  aura: [["targetType", "Tipo alvo", "enum", TYPE_OPTS], ["targetElement", "Elemento alvo", "enum", ELEMENTS], ["atk", "+ATK", "int"], ["hp", "+HP", "int"]],
  grave_power: [["value", "+ATK por monstro", "int"], ["filterType", "Filtro de Tipo", "enum", TYPE_OPTS], ["filterElement", "Filtro de Elemento", "enum", ELEMENTS]],
  slayer: [["targetType", "Tipo alvo", "enum", TYPE_OPTS], ["targetElement", "Elemento alvo", "enum", ELEMENTS], ["value", "+ATK por inimigo", "int"]],
  weaken: [["value", "% do ATK", "int"], ["trigger", "Gatilho", "enum", ["strike", "death"]]],
  legacy: [["atk", "% ATK", "int"], ["hp", "% HP", "int"]],
  channel: [["pct", "% (juros)", "int"], ["atk", "+ATK fixo", "int"], ["hp", "+HP fixo", "int"]],
};
const KW_TYPES = Object.keys(KEYWORD_META);

// ---------- estado ----------
const cardsMap = () => new Map(raw.cards.map((c) => [c.tsc_id, c]));
const ui = { sel: null, draft: null, q: "", cat: "", type: "", el: "", rar: "", custom: false, nodrop: false, limit: 120, art: null };
const kindOf = (e) => ({ Monster: "monster", Magic: "spell", Trap: "trap" }[e.sacred_cards.card_type] || "monster");
const isGearId = (id) => raw.gear.defs[id] !== undefined;
const isFieldId = (id) => byId.get(id)?.isField;

function toast(msg, bad = false) {
  const el = $("toast");
  el.textContent = msg;
  el.className = "toast" + (bad ? " bad" : "");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.add("hidden"), 4500);
}
const setStatus = () => {
  const el = $("status");
  const d = dirty();
  el.textContent = d ? "● alterações não salvas" : `${raw.cards.length} cartas`;
  el.className = "status" + (d ? " dirty" : "");
};

// ---------- draft ----------
function dropsOf(id) {
  const out = [];
  for (const [key, list] of Object.entries(raw.duel.drops)) for (const r of list) if (r.id === id) out.push({ key, p: r.p });
  return out;
}
function makeDraft(entry) {
  const id = entry.tsc_id;
  return {
    id,
    isNew: !cardsMap().has(id),
    entry: J(entry),
    effects: J(raw.effects[id] || []),
    rarity: raw.tax.rarityOverride[id] || "",
    spell: raw.spells[id] ? J(raw.spells[id]) : null,
    gearDef: isGearId(id) ? J(raw.gear.defs[id]) : undefined,
    gearGrants: J(raw.gear.grants[id] || []),
    drops: dropsOf(id),
    origDrops: dropsOf(id),
  };
}
const snapshot = (d) => JSON.stringify([d.entry, d.effects, d.rarity, d.spell, d.gearDef, d.gearGrants, d.drops]);
let baseSnap = "";
const dirty = () => !!ui.draft && (ui.draft.isNew || snapshot(ui.draft) !== baseSnap || !!ui.art);
function select(id) {
  if (dirty() && !confirm("Descartar as alterações não salvas desta carta?")) return;
  ui.art = null;
  const entry = cardsMap().get(id);
  if (!entry) return;
  ui.sel = id;
  ui.draft = makeDraft(entry);
  baseSnap = snapshot(ui.draft);
  location.hash = id;
  renderAll();
}

function nextId() {
  const used = new Set(raw.cards.map((c) => Number(c.tsc_id)));
  let n = Math.max(980, ...used) + 1;
  while (used.has(n) || (n >= 962 && n <= 971)) n++;
  return String(n).padStart(3, "0");
}
function newCard(kind) {
  if (dirty() && !confirm("Descartar as alterações não salvas?")) return;
  const id = nextId();
  const name = { monster: "Novo Monstro", spell: "Nova Magia", trap: "Nova Armadilha" }[kind];
  const mon = kind === "monster";
  const entry = {
    tsc_number: Number(id),
    tsc_id: id,
    tsc_name: name,
    tsc_password: null,
    pixelart_image: `cards/${id}.png`,
    has_pixelart: true,
    is_game_only: true,
    match_method: "custom",
    sacred_cards: { deck_cost: 0, card_type: kind === "spell" ? "Magic" : kind === "trap" ? "Trap" : "Monster", monster_type: mon ? "Normal" : null, type: mon ? "Warrior" : null, alignment: mon ? "Light" : null, level: mon ? 4 : null, atk: mon ? 1200 : null, def: mon ? 1000 : null },
    ygoprodeck: { id: null, name, type: mon ? "Normal Monster" : kind === "trap" ? "Trap Card" : "Spell Card", humanReadableCardType: mon ? "Normal Monster" : kind === "trap" ? "Normal Trap" : "Normal Spell", frameType: mon ? "normal" : kind, desc: "", atk: mon ? 1200 : null, def: mon ? 1000 : null, level: mon ? 4 : null, race: mon ? "Warrior" : "Normal", attribute: mon ? "LIGHT" : null },
  };
  ui.sel = id;
  ui.art = null;
  ui.draft = makeDraft(entry);
  ui.draft.isNew = true;
  ui.draft.drops = [{ key: "inf", p: 1 }]; // toda carta precisa de um drop; ajuste depois
  if (!mon) ui.draft.spell = { name, rarity: "rare", kind: kind === "trap" ? "burn" : "burn", ...(kind === "trap" ? { type: "Trap" } : {}), badge: "🔥 NOVA", vfx: "fireball", dmg: 500, summary: "", art: { icon: kind === "trap" ? "attr-trap" : "attr-fire", c1: "#2a0a0a", c2: "#ff7a1c" } };
  baseSnap = "";
  renderAll();
}

// ---------- lista ----------
function matches(c) {
  const sc = c.sacred_cards;
  const q = ui.q.trim().toLowerCase();
  if (q && !`${c.tsc_id} ${c.tsc_name}`.toLowerCase().includes(q)) return false;
  if (ui.cat && kindOf(c) !== ui.cat) return false;
  if (ui.type && sc.type !== ui.type) return false;
  if (ui.el && sc.alignment !== ui.el) return false;
  const card = byId.get(c.tsc_id);
  if (ui.rar && card?.rarity !== ui.rar) return false;
  if (ui.custom && c.match_method !== "custom") return false;
  if (ui.nodrop && dropsOf(c.tsc_id).length) return false;
  return true;
}
function renderList() {
  const rows = raw.cards.filter(matches);
  const shown = rows.slice(0, ui.limit);
  const sel = (id, opts, all) => `<select id="${id}"><option value="">${all}</option>${opts}</select>`;
  const opt = (v, l, cur) => `<option value="${esc(v)}" ${cur === v ? "selected" : ""}>${esc(l)}</option>`;
  $("side").innerHTML = `
    <div class="filters">
      <input type="search" id="f-q" placeholder="buscar nome ou #id" value="${esc(ui.q)}" />
      ${sel("f-cat", ["monster:Monstros", "spell:Magias", "trap:Armadilhas"].map((x) => opt(x.split(":")[0], x.split(":")[1], ui.cat)).join(""), "todas as categorias")}
      ${sel("f-rar", RARITIES.map((r) => opt(r, RARITY[r]?.label || r, ui.rar)).join(""), "toda raridade")}
      ${sel("f-type", TYPES.map((t) => opt(t, TYPE_PT[t], ui.type)).join(""), "todo tipo")}
      ${sel("f-el", ELEMENTS.map((e) => opt(e, EL_PT[e] || e, ui.el)).join(""), "todo elemento")}
      <label><input type="checkbox" id="f-custom" ${ui.custom ? "checked" : ""}/> só customizadas</label>
      <label><input type="checkbox" id="f-nodrop" ${ui.nodrop ? "checked" : ""}/> sem drop</label>
    </div>
    <div class="kw-desc">${rows.length} cartas</div>
    ${shown.map((c) => {
      const card = byId.get(c.tsc_id);
      const cur = c.tsc_id === ui.sel;
      return `<button class="crow ${cur ? "active" : ""} ${cur && dirty() ? "dirty" : ""}" data-id="${c.tsc_id}" style="--rc:var(--r-${card?.rarity || "common"}, var(--line))">
        <img src="${card?.artImage || card?.image || ""}" alt="" /><span class="nm">${esc(c.tsc_name)}<small>#${c.tsc_id} · ${esc(card?.rarity || "")} ${kindOf(c) === "monster" ? `· ${c.sacred_cards.atk}/${c.sacred_cards.def}` : `· ${kindOf(c) === "spell" ? "Magia" : "Armadilha"}`}</small></span></button>`;
    }).join("")}
    ${rows.length > shown.length ? `<button class="btn" id="f-more">mostrar mais (${rows.length - shown.length})</button>` : ""}`;
  const on = (id, ev, fn) => $(id)?.addEventListener(ev, fn);
  on("f-q", "input", (e) => { ui.q = e.target.value; ui.limit = 120; renderList(); $("f-q").focus(); $("f-q").setSelectionRange(ui.q.length, ui.q.length); });
  for (const [id, key] of [["f-cat", "cat"], ["f-rar", "rar"], ["f-type", "type"], ["f-el", "el"]]) on(id, "change", (e) => { ui[key] = e.target.value; ui.limit = 120; renderList(); });
  on("f-custom", "change", (e) => { ui.custom = e.target.checked; renderList(); });
  on("f-nodrop", "change", (e) => { ui.nodrop = e.target.checked; renderList(); });
  on("f-more", "click", () => { ui.limit += 200; renderList(); });
  $("side").querySelectorAll(".crow").forEach((b) => b.addEventListener("click", () => select(b.dataset.id)));
}

// ---------- editor ----------
const optList = (list, cur, labelFn = (x) => x, blank = null) =>
  (blank !== null ? `<option value="">${blank}</option>` : "") + list.map((x) => `<option value="${esc(x)}" ${x === cur ? "selected" : ""}>${esc(labelFn(x))}</option>`).join("");

function fxRowHtml(list, i, ctx) {
  const e = list[i];
  const params = KW_PARAMS[e.type] || [];
  const fields = params.map(([k, label, t, opts]) => {
    const v = e[k];
    if (t === "enum") return `<label>${label}<select data-fx="${ctx}:${i}:${k}"><option value="">—</option>${opts.map((o) => `<option value="${o}" ${v === o ? "selected" : ""}>${esc(TYPE_PT[o] || EL_PT[o] || o)}</option>`).join("")}</select></label>`;
    return `<label>${label}<input type="number" data-fx="${ctx}:${i}:${k}" value="${v ?? ""}" /></label>`;
  }).join("");
  return `<div class="fx-row"><label>Keyword<select data-fxtype="${ctx}:${i}">${KW_TYPES.map((t) => `<option value="${t}" ${t === e.type ? "selected" : ""}>${KEYWORD_META[t].icon} ${esc(KEYWORD_META[t].name)}</option>`).join("")}</select></label>${fields}<button class="btn sm x" data-fxdel="${ctx}:${i}">✕</button></div>
  <div class="kw-desc">${esc(safeDesc(e))}</div>`;
}
const safeDesc = (e) => { try { return formatEffectDesc(e); } catch { return "(parâmetros incompletos)"; } };
function effectsEditor(ctx, list) {
  return `<div id="fx-${ctx}">${list.map((_, i) => fxRowHtml(list, i, ctx)).join("")}
    <button class="btn sm" data-fxadd="${ctx}">+ keyword</button></div>
    <details><summary class="kw-desc">JSON bruto</summary><textarea class="json" data-fxjson="${ctx}">${esc(JSON.stringify(list))}</textarea></details>`;
}
const fxList = (ctx) => (ctx === "mon" ? ui.draft.effects : ctx === "gear" ? ui.draft.gearGrants : ui.draft.spell.grants);

function renderEditor() {
  const d = ui.draft;
  if (!d) {
    $("editor").innerHTML = `<div class="note">Escolha uma carta na lista ou crie uma nova (+ Monstro / + Magia / + Armadilha).</div>`;
    return;
  }
  const e = d.entry, sc = e.sacred_cards, k = kindOf(e);
  const card = byId.get(d.id);
  const gear = d.gearDef !== undefined;
  const fixedFx = !!card?.isGear && card.spellProfile?.kind === "equip";
  const h = [];
  h.push(`<h2>#${d.id} ${esc(e.tsc_name)} ${d.isNew ? '<span class="chip good">nova</span>' : ""}</h2>`);
  h.push(`<h3 class="sec">Básico</h3><div class="form-grid">
    <label class="wide">Nome<input type="text" data-f="name" value="${esc(e.tsc_name)}" /></label>
    <label class="wide">Texto / descrição<textarea data-f="desc">${esc(e.ygoprodeck.desc)}</textarea></label>
    <label>Raridade (forçar)<select data-f="rarity">${optList(RARITIES, d.rarity, (r) => RARITY[r]?.label || r, "automática" + (card ? ` (${card.rarity})` : ""))}</select></label>
    <label>Custo de deck<input type="number" data-f="deck_cost" value="${sc.deck_cost ?? 0}" /></label></div>`);
  if (k === "monster") {
    h.push(`<h3 class="sec">Atributos</h3><div class="form-grid">
      <label>ATK<input type="number" data-f="atk" value="${sc.atk ?? 0}" /></label>
      <label>DEF<input type="number" data-f="def" value="${sc.def ?? 0}" /></label>
      <label>Nível<input type="number" data-f="level" min="1" max="12" value="${sc.level ?? 1}" /></label>
      <label>Tipo<select data-f="type">${optList(TYPES, sc.type, (t) => TYPE_PT[t] || t)}</select></label>
      <label>Elemento<select data-f="alignment">${optList([...new Set([...ELEMENTS, sc.alignment].filter(Boolean))], sc.alignment, (t) => EL_PT[t] || t)}</select></label>
      <label>Categoria<select data-f="monster_type">${optList(MON_KINDS, sc.monster_type)}</select></label></div>
      <div class="note">HP = DEF (mín. max(300, ATK/2) quando DEF 0). Elemento e Tipo definem sinergias, campos e equipamentos.</div>`);
    h.push(`<h3 class="sec">Efeitos (keywords)</h3>${effectsEditor("mon", d.effects)}`);
  }
  if (k !== "monster") {
    if (card?.isField) {
      h.push(`<div class="note warn">Campo: edite em <code>data/fields.json</code> (níveis, pureza, efeitos). Aqui só nome, texto, raridade e drops.</div>`);
    } else if (gear) {
      const def = d.gearDef || {};
      h.push(`<h3 class="sec">Equipamento</h3><div class="form-grid">
        <label>Afinidade por Tipo<select data-f="gearType"><option value="">—</option>${optList(TYPES, def.type, (t) => TYPE_PT[t] || t)}</select></label>
        <label>Afinidade por Elemento<select data-f="gearEl"><option value="">—</option>${optList(ELEMENTS, def.element, (t) => EL_PT[t] || t)}</select></label></div>
        <div class="note">Bônus de ATK/HP vêm do perfil da carta (código) ×1,6 (×1,5 com afinidade). A keyword abaixo <b>só vale em monstro com afinidade</b>.</div>
        <h3 class="sec">Keywords concedidas</h3>${effectsEditor("gear", d.gearGrants)}`);
    } else {
      h.push(spellForm(d, card));
    }
  }
  h.push(`<h3 class="sec">Arte</h3>${artForm(d, k)}`);
  h.push(`<h3 class="sec">Drops (quem dá a carta)</h3>${dropsForm(d)}`);
  h.push(`<div class="savebar"><button class="btn primary" id="btn-save">💾 Salvar carta</button><button class="btn" id="btn-revert">↺ Descartar</button>
    <span class="kw-desc" id="save-hint"></span></div>`);
  $("editor").innerHTML = h.join("");
  bindEditor();
  renderPreview();
}

function spellForm(d, card) {
  const sp = d.spell;
  const cur = card?.spellProfile;
  if (!sp) {
    return `<h3 class="sec">Perfil da carta</h3><div class="note">Perfil clássico definido em código (<code>${esc(cur?.kind || "?")}</code>: ${esc(cur?.summary || "")}).
      Para mudar valores, crie um perfil customizado (copia o atual para <code>data/spells.json</code>).</div>
      <button class="btn" id="btn-spell-custom">Criar perfil customizado</button>`;
  }
  const fields = SPELL_KINDS[sp.kind] || [];
  const hasArt = !!sp.art;
  return `<h3 class="sec">Perfil da Magia/Armadilha</h3><div class="form-grid">
    <label>Efeito (kind)<select data-s="kind">${optList(Object.keys(SPELL_KINDS), sp.kind)}</select></label>
    <label>Tipo da carta<select data-s="type">${optList(["Spell", "Trap"], sp.type === "Trap" ? "Trap" : "Spell", (x) => (x === "Trap" ? "Armadilha" : "Magia"))}</select></label>
    <label>Raridade<select data-s="rarity">${optList(RARITIES, sp.rarity, (r) => RARITY[r]?.label || r)}</select></label>
    <label>Selo (badge)<input type="text" data-s="badge" value="${esc(sp.badge)}" /></label>
    <label>Efeito visual<select data-s="vfx">${optList(VFX, sp.vfx)}</select></label>
    ${fields.map(([key, label, opt, t]) => `<label>${label}<input type="${t || "number"}" ${t ? "" : 'step="any"'} data-s="${key}" value="${esc(sp[key] ?? "")}" /></label>`).join("")}
    <label class="wide">Resumo (aparece no Inspetor)<input type="text" data-s="summary" value="${esc(sp.summary)}" /></label></div>
    ${["team_buff", "equip"].includes(sp.kind) ? `<h3 class="sec">Keywords concedidas</h3>${effectsEditor("spell", sp.grants || (sp.grants = []))}` : ""}
    ${hasArt ? `<div class="form-grid"><label>Ícone da arte<select data-s="art.icon">${optList(ICONS, sp.art.icon)}</select></label>
      <label>Cor 1 (topo)<input type="color" data-s="art.c1" value="${esc(sp.art.c1)}" /></label>
      <label>Cor 2 (base)<input type="color" data-s="art.c2" value="${esc(sp.art.c2)}" /></label></div>` : `<div class="note">Perfil sobre carta existente: a arte original é mantida.</div>`}
    ${d.isNew ? "" : `<button class="btn sm" id="btn-spell-reset">Voltar ao perfil de código</button>`}`;
}

function artForm(d, k) {
  const sp = d.spell;
  if (k !== "monster" && sp?.art) return `<div class="note">Arte gerada por código (degradê + ícone) ao salvar. Ajuste ícone e cores acima.</div>`;
  if (k !== "monster") return `<div class="note">Mantém a arte atual.</div>`;
  return `<div class="note">Envie uma imagem (PNG/JPG/WebP); o servidor roda <code>tools/custom_art.py</code> (recorte quadrado → 22×22 → paleta GBA) e <code>build_art.py</code>. ${d.isNew ? "<b>Obrigatória para carta nova.</b>" : "Opcional: sem arquivo, mantém a arte."}</div>
    <input type="file" id="art-file" accept="image/png,image/jpeg,image/webp" /> ${ui.art ? `<img src="${ui.art}" class="art" style="width:66px;height:66px;image-rendering:pixelated;vertical-align:middle" alt="" />` : ""}`;
}

function dropsForm(d) {
  const rows = d.drops.map((r, i) => `<div class="fx-row"><label>Desafio<input list="dl-keys" data-dk="${i}" value="${esc(r.key)}" /></label>
    <label>% por vitória<input type="number" step="0.01" data-dp="${i}" value="${r.p}" /></label><button class="btn sm x" data-ddel="${i}">✕</button></div>`).join("");
  return `<datalist id="dl-keys">${dropKeys.map((x) => `<option value="${x}">`).join("")}</datalist>${rows || '<div class="note warn">Sem drop: toda carta precisa de ao menos um (<code>sim/duelists_check.mjs</code>).</div>'}
    <button class="btn sm" id="btn-drop-add">+ drop</button>`;
}

// ---------- bindings ----------
const num = (v) => (v === "" || v == null ? null : Number(v));
function bindEditor() {
  const d = ui.draft, e = d.entry, sc = e.sacred_cards, yg = e.ygoprodeck;
  const root = $("editor");
  root.querySelectorAll("[data-f]").forEach((el) => {
    el.addEventListener("input", () => {
      const f = el.dataset.f, v = el.value;
      if (f === "name") { e.tsc_name = v; yg.name = v; if (d.spell) d.spell.name = v; }
      else if (f === "desc") yg.desc = v;
      else if (f === "rarity") d.rarity = v;
      else if (f === "deck_cost") sc.deck_cost = num(v) ?? 0;
      else if (f === "atk" || f === "def" || f === "level") { sc[f] = num(v); yg[f] = num(v); }
      else if (f === "type") { sc.type = v; yg.race = v; }
      else if (f === "alignment") { sc.alignment = v; yg.attribute = v.toUpperCase(); }
      else if (f === "monster_type") { sc.monster_type = v; yg.type = v === "Normal" ? "Normal Monster" : v === "Ritual" ? "Ritual Monster" : "Effect Monster"; yg.humanReadableCardType = yg.type; yg.frameType = v === "Normal" ? "normal" : v === "Ritual" ? "ritual" : "effect"; }
      else if (f === "gearType") d.gearDef = { ...(d.gearDef || {}), type: v || undefined, ...(v ? { element: undefined } : {}) };
      else if (f === "gearEl") d.gearDef = { ...(d.gearDef || {}), element: v || undefined, ...(v ? { type: undefined } : {}) };
      if (f.startsWith("gear")) { d.gearDef = JSON.parse(JSON.stringify(d.gearDef)); if (!d.gearDef.type && !d.gearDef.element) d.gearDef = null; }
      touch(f === "gearType" || f === "gearEl");
    });
  });
  root.querySelectorAll("[data-s]").forEach((el) => {
    el.addEventListener("input", () => {
      const key = el.dataset.s, sp = d.spell;
      let v = el.value;
      if (key === "kind") { sp.kind = v; touch(true); return; }
      if (key === "type") { if (v === "Trap") sp.type = "Trap"; else delete sp.type; sc.card_type = v === "Trap" ? "Trap" : "Magic"; yg.type = v === "Trap" ? "Trap Card" : "Spell Card"; yg.frameType = v === "Trap" ? "trap" : "spell"; yg.humanReadableCardType = v === "Trap" ? "Normal Trap" : "Normal Spell"; touch(false); return; }
      if (key.startsWith("art.")) { sp.art[key.slice(4)] = v; touch(false); return; }
      const nums = (SPELL_KINDS[sp.kind] || []).find((f) => f[0] === key);
      sp[key] = nums && !nums[3] ? num(v) : v;
      if (sp[key] === null) delete sp[key];
      touch(false);
    });
  });
  // keywords
  root.querySelectorAll("[data-fx]").forEach((el) => el.addEventListener("input", () => {
    const [ctx, i, k] = el.dataset.fx.split(":");
    const e0 = fxList(ctx)[Number(i)];
    const v = el.tagName === "SELECT" ? el.value : el.value === "" ? "" : Number(el.value);
    if (v === "") delete e0[k]; else e0[k] = v;
    touch(false); refreshFxDesc(ctx);
  }));
  root.querySelectorAll("[data-fxtype]").forEach((el) => el.addEventListener("change", () => {
    const [ctx, i] = el.dataset.fxtype.split(":");
    fxList(ctx)[Number(i)] = defaultFx(el.value);
    touch(true);
  }));
  root.querySelectorAll("[data-fxdel]").forEach((el) => el.addEventListener("click", () => { const [ctx, i] = el.dataset.fxdel.split(":"); fxList(ctx).splice(Number(i), 1); touch(true); }));
  root.querySelectorAll("[data-fxadd]").forEach((el) => el.addEventListener("click", () => { fxList(el.dataset.fxadd).push(defaultFx("piercing")); touch(true); }));
  root.querySelectorAll("[data-fxjson]").forEach((el) => el.addEventListener("change", () => {
    try { const v = JSON.parse(el.value); if (!Array.isArray(v)) throw new Error("precisa ser uma lista"); const l = fxList(el.dataset.fxjson); l.length = 0; l.push(...v); touch(true); }
    catch (err) { toast("JSON inválido: " + err.message, true); }
  }));
  // drops
  root.querySelectorAll("[data-dk]").forEach((el) => el.addEventListener("input", () => { d.drops[Number(el.dataset.dk)].key = el.value; touch(false); }));
  root.querySelectorAll("[data-dp]").forEach((el) => el.addEventListener("input", () => { d.drops[Number(el.dataset.dp)].p = Number(el.value); touch(false); }));
  root.querySelectorAll("[data-ddel]").forEach((el) => el.addEventListener("click", () => { d.drops.splice(Number(el.dataset.ddel), 1); touch(true); }));
  $("btn-drop-add")?.addEventListener("click", () => { d.drops.push({ key: "inf", p: 1 }); touch(true); });
  $("btn-spell-custom")?.addEventListener("click", () => {
    const c = byId.get(d.id)?.spellProfile || {};
    const { summary, ...rest } = c;
    d.spell = { name: e.tsc_name, rarity: byId.get(d.id)?.rarity || "rare", ...rest, summary: summary || "" };
    touch(true);
  });
  $("btn-spell-reset")?.addEventListener("click", () => { d.spell = null; touch(true); });
  $("art-file")?.addEventListener("change", (ev) => {
    const f = ev.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => { ui.art = r.result; touch(true); };
    r.readAsDataURL(f);
  });
  $("btn-save").addEventListener("click", save);
  $("btn-revert").addEventListener("click", () => { ui.art = null; if (d.isNew) { ui.draft = null; ui.sel = null; renderAll(); } else { ui.draft = makeDraft(cardsMap().get(d.id)); baseSnap = snapshot(ui.draft); renderAll(); } });
}
const defaultFx = (type) => ({ type, ...Object.fromEntries((KW_PARAMS[type] || []).filter(([, , t]) => t === "int").slice(0, 1).map(([k]) => [k, 1])) });
function refreshFxDesc() { renderPreview(); setStatus(); renderListSoon(); }
function touch(full) {
  if (full) { const y = $("editor").scrollTop; renderEditor(); $("editor").scrollTop = y; } else renderPreview();
  setStatus();
  renderListSoon();
}
let listTimer;
const renderListSoon = () => { clearTimeout(listTimer); listTimer = setTimeout(() => { const s = $("side").scrollTop; const q = document.activeElement?.id === "f-q"; if (!q) { renderList(); $("side").scrollTop = s; } }, 250); };

// ---------- prévia ----------
function renderPreview() {
  const d = ui.draft;
  if (!d) { $("preview").innerHTML = ""; return; }
  const card = byId.get(d.id);
  const e = d.entry, sc = e.sacred_cards;
  const k = kindOf(e);
  const hp = k === "monster" ? Math.max(sc.def || 0, sc.def ? 0 : Math.max(300, Math.floor((sc.atk || 0) / 2))) : 0;
  const fx = k === "monster" ? d.effects : d.gearDef !== undefined ? d.gearGrants : d.spell?.grants || [];
  $("preview").innerHTML = `<div class="prev-card">${card ? `<img class="spr" src="${card.image}" alt="" />` : '<div class="note">carta nova: aparece aqui depois de salvar (com arte)</div>'}
    ${ui.art ? `<div><img class="art" src="${ui.art}" alt="" /></div>` : ""}</div>
    <h2>${esc(e.tsc_name)}</h2>
    <div class="stats">${k === "monster" ? `<span class="chip">ATK ${sc.atk ?? 0}</span><span class="chip">HP ${hp || sc.def}</span><span class="chip">${esc(TYPE_PT[sc.type] || sc.type || "")}</span><span class="chip">${esc(EL_PT[sc.alignment] || sc.alignment || "")}</span><span class="chip">Nv ${sc.level ?? "?"}</span>` : `<span class="chip">${k === "spell" ? "Magia" : "Armadilha"}</span>${d.spell ? `<span class="chip">${esc(d.spell.kind)}</span>` : ""}`}
      <span class="chip ${card ? "" : "bad"}">${esc(d.rarity || card?.rarity || "—")}${d.rarity ? " (forçada)" : ""}</span></div>
    ${fx.map((x) => `<div class="kw-desc"><b>${esc(safeTitle(x))}</b> — ${esc(safeDesc(x))}</div>`).join("")}
    ${d.spell?.summary ? `<div class="kw-desc">${esc(d.spell.summary)}</div>` : ""}
    <div class="kw-desc">${esc(e.ygoprodeck.desc || "")}</div>
    <div id="validate-box" class="vlist"></div>`;
}
const safeTitle = (x) => { try { return formatEffectTitle(x); } catch { return x.type; } };

// ---------- salvar ----------
async function post(path, body) {
  const r = await realFetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({ ok: false, error: "resposta inválida (o servidor é o dev-tools/server.py?)" }));
  if (!j.ok) throw new Error(j.error || "erro");
  return j;
}
function problems(d) {
  const p = [];
  const sc = d.entry.sacred_cards;
  if (!d.entry.tsc_name.trim()) p.push("nome vazio");
  if (kindOf(d.entry) === "monster") { if (!(sc.atk >= 0)) p.push("ATK inválido"); if (!(sc.def >= 0)) p.push("DEF inválida"); if (!sc.type) p.push("sem Tipo"); }
  if (d.isNew && kindOf(d.entry) === "monster" && !ui.art) p.push("carta nova de monstro precisa de arte");
  if (!d.drops.length) p.push("precisa de ao menos um drop");
  for (const r of d.drops) if (!dropKeys.includes(r.key) || !(r.p > 0)) p.push(`drop inválido (${r.key})`);
  if (kindOf(d.entry) !== "monster" && !d.spell && !byId.get(d.id)?.spellProfile) p.push("sem perfil de Magia");
  return p;
}
async function save() {
  const d = ui.draft;
  const bad = problems(d);
  if (bad.length) return toast("Corrija: " + bad.join("; "), true);
  const k = kindOf(d.entry);
  const payload = { cards: { [d.id]: d.entry }, drops: [] };
  const effects = (k === "monster" ? d.effects : []).filter((x) => x.type);
  if (k === "monster") payload.effects = { [d.id]: effects.length ? effects : null };
  payload.rarity = { [d.id]: d.rarity || null };
  if (d.spell) { const s = J(d.spell); s.name = d.entry.tsc_name; payload.spells = { [d.id]: s }; }
  else if (raw.spells[d.id]) payload.spells = { [d.id]: null };
  if (d.gearDef !== undefined) { payload.gearDefs = { [d.id]: d.gearDef }; payload.gearGrants = { [d.id]: d.gearGrants.length ? d.gearGrants : null }; }
  const keep = new Set(d.drops.map((r) => r.key));
  for (const o of d.origDrops) if (!keep.has(o.key)) payload.drops.push({ op: "remove", key: o.key, id: d.id });
  for (const r of d.drops) payload.drops.push({ op: "add", key: r.key, id: d.id, p: r.p });
  $("btn-save").disabled = true;
  $("save-hint").textContent = "salvando…";
  try {
    const res = await post("/api/cards", payload);
    let msg = `Salvo: ${res.saved.join(", ")}`;
    const needArt = ui.art || (d.spell?.art && (d.isNew || JSON.stringify(d.spell.art) !== JSON.stringify(raw.spells[d.id]?.art)));
    if (needArt) {
      $("save-hint").textContent = "gerando arte…";
      await post("/api/art", { id: d.id, image: k === "monster" ? ui.art : undefined });
      msg += " · arte gerada";
    }
    sessionStorage.setItem("cards-toast", msg);
    location.hash = d.id;
    location.reload();
  } catch (err) {
    toast("Falha ao salvar: " + err.message, true);
    $("btn-save").disabled = false;
    $("save-hint").textContent = "";
  }
}

$("btn-validate").addEventListener("click", async () => {
  $("btn-validate").disabled = true;
  try {
    const r = await (await realFetch("/api/validate", { cache: "no-store" })).json();
    const html = `<h3 class="sec">Validação</h3>${r.selftest?.length ? `<div class="note warn">Arquivos fora do formato do editor: ${r.selftest.join(", ")}</div>` : ""}${r.results.map((x) => `<div class="${x.ok ? "ok" : "no"}">${x.ok ? "✔" : "✘"} ${x.name}</div>${x.ok ? "" : `<pre>${esc(x.out)}</pre>`}`).join("")}`;
    ($("validate-box") || $("preview")).innerHTML = html;
    toast(r.results.every((x) => x.ok) ? "Validação OK" : "Há falhas na validação", !r.results.every((x) => x.ok));
  } catch (err) { toast("Falha: " + err.message, true); }
  $("btn-validate").disabled = false;
});
$("btn-new-monster").addEventListener("click", () => newCard("monster"));
$("btn-new-spell").addEventListener("click", () => newCard("spell"));
$("btn-new-trap").addEventListener("click", () => newCard("trap"));
window.addEventListener("beforeunload", (ev) => { if (dirty()) { ev.preventDefault(); ev.returnValue = ""; } });

function renderAll() { renderList(); renderEditor(); setStatus(); }
const t = sessionStorage.getItem("cards-toast");
if (t) { sessionStorage.removeItem("cards-toast"); toast(t); }
const start = location.hash.slice(1);
if (start && cardsMap().has(start)) select(start); else renderAll();
