/**
 * Editor visual de duelistas (34 × 5 níveis + Torneio Infinito): deck de 30, campo e tabela de drops com probabilidades.
 * Reaproveita os módulos reais do jogo (cardData/cardFrame/duelistsData). Salva em data/duelists.json.
 * Abra por `python dev-tools/server.py` → http://localhost:8091/dev-tools/
 */
const realFetch = window.fetch.bind(window);
window.fetch = (u, o) => realFetch(typeof u === "string" && u.startsWith("./") ? "../" + u.slice(2) : u, o);

const { loadCardDatabase, setDuelistData, challengePower, RARITY, RARITY_ORDER, TYPE_PT } = await import("../js/cardData.js");
const { buildCardImages } = await import("../js/cardFrame.js");
const { maxCopies } = await import("../js/rulesData.js");
const { DUELISTS, ROSTER, MAX_LEVEL, challengeKey, difficultyOf } = await import("../js/duelistsData.js");
const { FIELD_DEFS } = await import("../js/fieldsData.js");

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const DEFAULT_P = { common: 4, rare: 2.5, super: 1.2, legend: 0.5, secret: 0.15 };

const db = await loadCardDatabase();
await buildCardImages(db.list, "../art/atlas.png");
const cards = db.list;
const byId = db.byId;
const rOrder = (c) => RARITY_ORDER.indexOf(c.rarity);

let data;
let savedText = "";
const state = { kind: "duelist", slug: ROSTER[0].slug, level: 1, pk: { q: "", cat: "", rar: "", nodrop: false, limit: 120 } };

const J = JSON.stringify;
const keys = () => ROSTER.flatMap((d) => Array.from({ length: MAX_LEVEL }, (_, i) => challengeKey(d.slug, i + 1)));
function format(d) {
  const dl = (arr) => "[\n" + arr.map((x) => `      ${J(x)}`).join(",\n") + "\n    ]";
  const dk = Object.keys(d.decks);
  const ds = Object.keys(d.drops);
  return `{\n  "version": 1,\n  "decks": {\n${dk.map((k) => `    ${J(k)}: ${J({ deck: d.decks[k].deck, field: d.decks[k].field ?? null })}`).join(",\n")}\n  },\n  "drops": {\n${ds.map((k) => `    ${J(k)}: ${dl(d.drops[k])}`).join(",\n")}\n  }\n}\n`;
}
async function load() {
  data = JSON.parse(await (await realFetch("../data/duelists.json", { cache: "no-store" })).text());
  for (const k of keys()) {
    data.decks[k] ||= { deck: [], field: null };
    data.drops[k] ||= [];
  }
  data.drops.inf ||= [];
  savedText = format(data);
  setDuelistData(data);
}
await load();
const isDirty = () => format(data) !== savedText;

function toast(msg, bad = false) {
  const el = $("toast");
  el.textContent = msg;
  el.className = "toast" + (bad ? " bad" : "");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.add("hidden"), 3800);
}

const curKey = () => (state.kind === "infinite" ? "inf" : challengeKey(state.slug, state.level));
const curDuelist = () => DUELISTS.find((d) => d.slug === state.slug);
const curDeck = () => (state.kind === "duelist" ? data.decks[curKey()] : null);
const curDrops = () => data.drops[curKey()];
const curLabel = () => (state.kind === "infinite" ? "Torneio Infinito" : `${curDuelist().name} Nv.${state.level}`);

function validate(k) {
  const t = data.decks[k];
  const issues = [];
  const cnt = {};
  for (const id of t.deck) cnt[id] = (cnt[id] || 0) + 1;
  if (t.deck.length !== 30) issues.push(`deck com ${t.deck.length} cartas (precisa de 30)`);
  for (const [id, n] of Object.entries(cnt)) {
    const c = byId.get(id);
    if (!c) issues.push(`carta desconhecida ${id}`);
    else if (c.offDeck) issues.push(`${c.name} é campo/equipamento: não entra no deck`);
    else if (n > maxCopies(id)) issues.push(`${c.name} ×${n} (máx. ${maxCopies(id)})`);
  }
  if (t.field && !byId.get(t.field)?.isField) issues.push(`campo ${t.field} inválido`);
  return issues;
}
const dropIssues = () => Object.entries(data.drops).flatMap(([k, l]) => l.filter((d) => !byId.has(d.id)).map((d) => `${k}: drop ${d.id} desconhecido`));
const allIssues = () => keys().flatMap((k) => validate(k).map((m) => `${k}: ${m}`)).concat(dropIssues());

function dropIndex() {
  const m = new Map();
  for (const [k, l] of Object.entries(data.drops)) for (const x of l) (m.get(x.id) || m.set(x.id, []).get(x.id)).push(`${k === "inf" ? "Infinito" : k.replace(/-[a-z]+:/, ":").split(":").join(" Nv")} ${x.p}%`);
  return m;
}

const sprite = (c) => `<img class="spr" src="${c.image}" alt="" />`;
const thumb = (c) => `<img src="${c.artImage || c.image}" alt="" />`;
const stat = (c) => (c.isMonster ? `${c.atk}/${c.hp}` : c.isField ? "campo" : c.isGear ? "equip." : c.category === "Trap" ? "armadilha" : "magia");
const rbadge = (c) => `<span class="rbadge r-${c.rarity}">${RARITY[c.rarity].short}</span>`;

function renderSide() {
  const bad = new Set(keys().filter((k) => validate(k).length).map((k) => k.split(":")[0]));
  const item = (d) => `<button class="duel-item${state.kind === "duelist" && state.slug === d.slug ? " active" : ""}" data-slug="${d.slug}" style="--c:${d.color}">
      <span class="av">${esc(d.name[0])}</span><span>${esc(d.name)}<small>${d.secret ? "🔒 secreto · " : ""}dificuldade ${d.rank}</small></span>${bad.has(d.slug) ? '<span class="warn-badge" title="Deck inválido">⚠</span>' : ""}</button>`;
  $("side").innerHTML =
    `<h3>Campanha</h3>${ROSTER.filter((d) => !d.secret).map(item).join("")}<h3>Secretos</h3>${ROSTER.filter((d) => d.secret).map(item).join("")}` +
    `<h3>Endgame</h3><button class="duel-item${state.kind === "infinite" ? " active" : ""}" data-kind="infinite" style="--c:#ffcf4a"><span class="av">∞</span><span>Torneio Infinito<small>${data.drops.inf.length} drops raros</small></span></button>` +
    `<h3>Visão geral</h3><button class="duel-item${state.kind === "coverage" ? " active" : ""}" data-kind="coverage"><span class="av">%</span><span>Cobertura de drops<small>cartas sem dono, resumo</small></span></button>`;
}

function deckStats(k) {
  const t = data.decks[k];
  const mons = t.deck.map((id) => byId.get(id)).filter((c) => c?.isMonster);
  const sp = t.deck.filter((id) => byId.get(id)?.category === "Magic").length;
  const tr = t.deck.filter((id) => byId.get(id)?.category === "Trap").length;
  const avg = (f) => (mons.length ? Math.round(mons.reduce((n, c) => n + f(c), 0) / mons.length) : 0);
  let power = "—";
  try { power = Math.round(challengePower(k, db)?.power ?? challengePower(k, db)); } catch { /* ignora */ }
  const issues = validate(k);
  const elems = {};
  mons.forEach((c) => (elems[c.element] = (elems[c.element] || 0) + 1));
  return `<div class="stats">
    <span class="chip ${t.deck.length === 30 ? "good" : "bad"}">${t.deck.length}/30 cartas</span>
    <span class="chip">${mons.length} monstros · ${sp} magias · ${tr} armadilhas</span>
    <span class="chip">ATK médio ${avg((c) => c.atk)} · HP médio ${avg((c) => c.hp)}</span>
    <span class="chip" title="Poder do rival no jogo (inclui o bônus plano do desafio)">poder do rival ${power}</span>
    <span class="chip">${Object.entries(elems).map(([e, n]) => `${e} ${n}`).join(" · ")}</span>
    ${issues.map((m) => `<span class="chip bad">⚠ ${esc(m)}</span>`).join("")}</div>`;
}

function deckGrid(k) {
  const t = data.decks[k];
  const cnt = {};
  t.deck.forEach((id) => (cnt[id] = (cnt[id] || 0) + 1));
  const aces = new Set(Object.entries(curDuelist().aces || {}).filter(([lv]) => Number(lv) <= state.level).flatMap(([, ids]) => ids));
  const ids = Object.keys(cnt).sort((a, b) => {
    const A = byId.get(a), B = byId.get(b);
    const kind = (c) => (c?.isMonster ? 0 : c?.category === "Magic" ? 1 : 2);
    return kind(A) - kind(B) || (B?.power || 0) - (A?.power || 0);
  });
  return `<div class="cardgrid">${ids
    .map((id) => {
      const c = byId.get(id);
      if (!c) return `<div class="cell" data-deck="${id}"><div class="nm">?? ${id}</div><span class="qty">${cnt[id]}</span></div>`;
      return `<div class="cell r-${c.rarity}${aces.has(id) ? " sig" : ""}" data-deck="${id}" title="${esc(c.name)} · ${stat(c)}\nClique: −1 · Botão direito: +1">${sprite(c)}<div class="nm">${esc(c.name)}</div><div class="st">${stat(c)}</div><span class="qty">×${cnt[id]}</span></div>`;
    })
    .join("")}</div>`;
}

function dropsTable(list) {
  const rows = list.map((d, i) => ({ d, i, c: byId.get(d.id) })).sort((a, b) => (b.c ? rOrder(b.c) : 0) - (a.c ? rOrder(a.c) : 0) || a.d.id.localeCompare(b.d.id));
  const sum = list.reduce((n, d) => n + d.p, 0);
  return `<div class="meta-row">
      <span class="chip good">${list.length} cartas · ${(sum / 100).toFixed(2)} cartas por vitória · ~${sum ? (100 / sum).toFixed(1) : "∞"} vitórias por carta</span>
      <label>Normalizar soma para <input id="norm-target" type="number" step="0.05" min="0.05" value="${(sum / 100).toFixed(2)}" style="width:70px" /> cartas/vitória</label>
      <button class="btn sm" id="btn-norm">Aplicar</button>
    </div>
    <table class="drops"><thead><tr><th></th><th>Carta</th><th>Raridade</th><th>ATK/HP</th><th>% por vitória</th><th>1 a cada</th><th></th></tr></thead><tbody>
    ${rows
      .map(({ d, i, c }) => `<tr><td>${c ? thumb(c) : ""}</td><td>${c ? esc(c.name) : "?? " + d.id} <span class="muted">#${d.id}${c?.isMonster ? ` · ${TYPE_PT[c.monsterType] || c.monsterType}` : ""}</span></td>
        <td>${c ? rbadge(c) : ""}</td><td class="muted">${c ? stat(c) : ""}</td>
        <td><input type="number" step="0.05" min="0.01" max="100" value="${d.p}" data-p="${i}" /></td><td class="muted">${(100 / d.p).toFixed(d.p < 1 ? 0 : 1)} vit.</td>
        <td><button class="btn sm" data-rm-drop="${i}" title="Remover dos drops">✕</button></td></tr>`)
      .join("")}</tbody></table>`;
}

function renderEditor() {
  const el = $("editor");
  if (state.kind === "coverage") return (el.innerHTML = coverageHtml());
  if (state.kind === "infinite") {
    el.innerHTML = `<h2>∞ Torneio Infinito</h2>
      <p class="muted">Endgame sem fim: o deck do rival é gerado por poder. Esta lista guarda as cartas raras que não couberam nos duelistas (Secretas e monstros de poder ≥ 6500), com chance fixa por vitória em qualquer fase do torneio.</p>
      <h3 class="sec">Drops</h3>${dropsTable(data.drops.inf)}`;
    return;
  }
  const d = curDuelist();
  const k = curKey();
  const t = data.decks[k];
  const fields = cards.filter((c) => c.isField);
  el.innerHTML = `<h2><span class="av" style="background:${d.color};color:#1a0f05;padding:0 10px">${esc(d.name[0])}</span> ${esc(d.name)} <span class="muted">${esc(d.title)}${d.secret ? " · secreto" : ""}</span></h2>
    <div class="meta-row"><span class="chip">dificuldade ${difficultyOf(k)}</span><span class="chip">tema ${(d.theme?.types || []).map((x) => TYPE_PT[x] || x).join("/")}${d.theme?.el ? " · " + d.theme.el : ""}</span>
      <span class="chip" title="Cartas-assinatura (aces) deste nível, borda dourada no deck">assinatura: ${Object.entries(d.aces || {}).filter(([lv]) => Number(lv) <= state.level).flatMap(([, ids]) => ids).map((id) => esc(byId.get(id)?.name || id)).join(", ") || "—"}</span></div>
    <div class="tabs">${Array.from({ length: MAX_LEVEL }, (_, i) => `<button class="tab${i + 1 === state.level ? " active" : ""}" data-level="${i + 1}">Nível ${i + 1}</button>`).join("")}</div>
    <h3 class="sec">Deck do nível ${state.level} <span class="muted" style="text-transform:none;letter-spacing:0">clique −1 · botão direito +1 · borda dourada = assinatura</span></h3>
    ${deckStats(k)}
    <div class="slotrow meta-row"><label>Campo <select data-field>
      <option value="">(nenhum)</option>${fields.map((f) => `<option value="${f.id}"${t.field === f.id ? " selected" : ""}>${esc(f.name)}${FIELD_DEFS[f.id]?.kind === "classic" ? " (clássico)" : ""}</option>`).join("")}
    </select></label></div>
    ${deckGrid(k)}
    <h3 class="sec">Drops de ${esc(d.name)} Nv.${state.level}</h3>
    <p class="muted">Cada linha rola sozinha a cada vitória (% independente). Carta forte demais para o nível fácil: ponha só nos níveis altos.</p>
    ${dropsTable(data.drops[k])}`;
}

function coverageHtml() {
  const idx = dropIndex();
  const none = cards.filter((c) => !idx.has(c.id));
  const per = RARITY_ORDER.map((r) => {
    const all = cards.filter((c) => c.rarity === r);
    return `<span class="chip r-${r}" style="border-color:var(--rc)">${RARITY[r].label}: ${all.filter((c) => idx.has(c.id)).length}/${all.length} com drop</span>`;
  }).join("");
  const rows = ROSTER.map((d) => `<tr><td>${esc(d.name)}</td>${Array.from({ length: MAX_LEVEL }, (_, i) => {
    const l = data.drops[challengeKey(d.slug, i + 1)] || [];
    return `<td>${l.length} · ${(l.reduce((n, x) => n + x.p, 0) / 100).toFixed(2)}/vit.</td>`;
  }).join("")}</tr>`).join("");
  return `<h2>Cobertura de drops</h2><div class="stats">${per}</div>
    <h3 class="sec">Cartas sem nenhum dono (${none.length})</h3>
    ${none.length ? `<div class="cov">${none.map((c) => `<div>${thumb(c)} ${esc(c.name)} ${rbadge(c)}</div>`).join("")}</div>` : '<p class="muted">Todas as cartas caem de pelo menos um desafio. ✔</p>'}
    <h3 class="sec">Resumo por duelista (cartas na lista · cartas esperadas por vitória)</h3>
    <table class="drops"><thead><tr><th>Duelista</th>${Array.from({ length: MAX_LEVEL }, (_, i) => `<th>Nv.${i + 1}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table>`;
}

function renderPickerList() {
  const p = state.pk;
  const idx = dropIndex();
  const q = p.q.trim().toLowerCase();
  let list = cards.filter((c) => {
    if (q && !(c.name.toLowerCase().includes(q) || c.id.includes(q) || (c.monsterType || "").toLowerCase().includes(q) || (TYPE_PT[c.monsterType] || "").toLowerCase().includes(q))) return false;
    if (p.cat === "monster" && !c.isMonster) return false;
    if (p.cat === "magic" && !(c.category === "Magic" && !c.offDeck)) return false;
    if (p.cat === "trap" && c.category !== "Trap") return false;
    if (p.cat === "field" && !c.isField) return false;
    if (p.cat === "gear" && !c.isGear) return false;
    if (p.rar && c.rarity !== p.rar) return false;
    if (p.nodrop && idx.has(c.id)) return false;
    return true;
  });
  list.sort((a, b) => rOrder(b) - rOrder(a) || (b.power || 0) - (a.power || 0));
  const total = list.length;
  list = list.slice(0, p.limit);
  const hasList = state.kind !== "coverage";
  const hasDeck = state.kind === "duelist";
  $("pk-list").innerHTML =
    `<div class="muted" style="margin:4px 0">${total} cartas${hasList ? ` · adicionando em <b>${esc(curLabel())}</b>` : ""}</div>` +
    list.map((c) => {
      const w = idx.get(c.id) || [];
      return `<div class="pk-row r-${c.rarity}"><img src="${c.artImage || c.image}" alt="" />
        <div><div class="nm">${esc(c.name)} ${rbadge(c)} <span class="muted">#${c.id} ${stat(c)}</span></div>
        <div class="where${w.length ? "" : " none"}">${w.length ? esc(w.slice(0, 3).join(" · ")) + (w.length > 3 ? ` +${w.length - 3}` : "") : "sem drop"}</div></div>
        <div class="pk-actions">${hasDeck && !c.offDeck ? `<button class="btn sm" data-add-deck="${c.id}">+Deck</button>` : ""}${hasDeck && c.isField ? `<button class="btn sm" data-set-field="${c.id}">Campo</button>` : ""}${hasList ? `<button class="btn sm" data-add-drop="${c.id}">+Drop</button>` : ""}</div></div>`;
    }).join("") +
    (total > p.limit ? `<button class="btn" id="pk-more" style="margin:8px 0">Mostrar mais (${total - p.limit})</button>` : "");
}

function renderPicker() {
  $("picker").innerHTML = `<div class="pk-filters">
      <input id="pk-q" type="search" placeholder="Buscar por nome, número ou tipo…" value="${esc(state.pk.q)}" />
      <select id="pk-cat"><option value="">Todas</option><option value="monster">Monstros</option><option value="magic">Magias</option><option value="trap">Armadilhas</option><option value="field">Campos</option><option value="gear">Equipamentos</option></select>
      <select id="pk-rar"><option value="">Raridade</option>${RARITY_ORDER.map((r) => `<option value="${r}">${RARITY[r].label}</option>`).join("")}</select>
      <label class="muted"><input type="checkbox" id="pk-nodrop" /> sem drop</label></div>
    <div id="pk-list" class="pk-list"></div>`;
  $("pk-cat").value = state.pk.cat;
  $("pk-rar").value = state.pk.rar;
  $("pk-nodrop").checked = state.pk.nodrop;
  renderPickerList();
}

function refresh() {
  setDuelistData(data);
  renderSide();
  renderEditor();
  renderPickerList();
  const bad = allIssues().length;
  $("status").textContent = `${isDirty() ? "● alterações não salvas" : "salvo"}${bad ? ` · ${bad} aviso(s)` : ""}`;
  $("status").className = "status" + (isDirty() ? " dirty" : "");
}

// ---------- eventos ----------
$("side").addEventListener("click", (e) => {
  const b = e.target.closest(".duel-item");
  if (!b) return;
  if (b.dataset.kind) state.kind = b.dataset.kind;
  else { state.kind = "duelist"; state.slug = b.dataset.slug; }
  refresh();
});
$("editor").addEventListener("click", (e) => {
  const tab = e.target.closest("[data-level]");
  if (tab) { state.level = Number(tab.dataset.level); return refresh(); }
  const cell = e.target.closest("[data-deck]");
  const t = curDeck();
  if (cell && t) {
    const i = t.deck.indexOf(cell.dataset.deck);
    if (i >= 0) t.deck.splice(i, 1);
    return refresh();
  }
  const rm = e.target.closest("[data-rm-drop]");
  if (rm) { curDrops().splice(Number(rm.dataset.rmDrop), 1); return refresh(); }
  if (e.target.id === "btn-norm") {
    const list = curDrops();
    const sum = list.reduce((n, d) => n + d.p, 0);
    const target = Number($("norm-target").value) * 100;
    if (sum > 0 && target > 0) list.forEach((d) => (d.p = Math.min(100, Math.max(0.01, +((d.p * target) / sum).toFixed(2)))));
    refresh();
  }
});
$("editor").addEventListener("contextmenu", (e) => {
  const cell = e.target.closest("[data-deck]");
  const t = curDeck();
  if (!cell || !t) return;
  e.preventDefault();
  const id = cell.dataset.deck;
  if (t.deck.filter((x) => x === id).length >= maxCopies(id)) return toast(`Máximo de ${maxCopies(id)} cópia(s) desta carta.`, true);
  t.deck.push(id);
  t.deck.sort();
  refresh();
});
$("editor").addEventListener("change", (e) => {
  const t = e.target;
  if (t.dataset.p !== undefined) curDrops()[Number(t.dataset.p)].p = Math.min(100, Math.max(0.01, Number(t.value) || 0.01));
  else if (t.dataset.field !== undefined && curDeck()) curDeck().field = t.value || null;
  else return;
  refresh();
});
$("picker").addEventListener("input", (e) => {
  if (e.target.id === "pk-q") { state.pk.q = e.target.value; state.pk.limit = 120; renderPickerList(); }
});
$("picker").addEventListener("change", (e) => {
  if (e.target.id === "pk-cat") state.pk.cat = e.target.value;
  else if (e.target.id === "pk-rar") state.pk.rar = e.target.value;
  else if (e.target.id === "pk-nodrop") state.pk.nodrop = e.target.checked;
  else return;
  state.pk.limit = 120;
  renderPickerList();
});
$("picker").addEventListener("click", (e) => {
  const t = curDeck();
  const addDeck = e.target.closest("[data-add-deck]");
  const addDrop = e.target.closest("[data-add-drop]");
  const setField = e.target.closest("[data-set-field]");
  if (e.target.id === "pk-more") { state.pk.limit += 200; return renderPickerList(); }
  if (addDeck && t) {
    const id = addDeck.dataset.addDeck;
    if (t.deck.length >= 30) return toast("Deck já tem 30 cartas: remova uma antes.", true);
    if (t.deck.filter((x) => x === id).length >= maxCopies(id)) return toast(`Máximo de ${maxCopies(id)} cópia(s) desta carta.`, true);
    t.deck.push(id);
    t.deck.sort();
    refresh();
  } else if (addDrop && state.kind !== "coverage") {
    const id = addDrop.dataset.addDrop;
    const list = curDrops();
    if (list.some((d) => d.id === id)) return toast("Essa carta já está nos drops desta lista.", true);
    list.push({ id, p: DEFAULT_P[byId.get(id).rarity] });
    refresh();
  } else if (setField && t) {
    t.field = setField.dataset.setField;
    refresh();
  }
});

async function save() {
  const issues = allIssues();
  if (issues.length && !confirm(`Há ${issues.length} aviso(s):\n\n${issues.slice(0, 8).join("\n")}\n\nSalvar mesmo assim? (decks incompletos caem no deck gerado pelo jogo)`)) return;
  const text = format(data);
  try {
    const r = await realFetch("/api/duelists", { method: "POST", headers: { "Content-Type": "application/json" }, body: text });
    const j = await r.json();
    if (!j.ok) throw new Error(j.error);
    savedText = text;
    toast("Salvo em data/duelists.json (backup em data/duelists.backup.json). Recarregue o jogo para ver.");
  } catch (err) {
    toast(`Não consegui salvar (${err.message}).\nUse "python dev-tools/server.py" ou o botão ⬇ JSON.`, true);
  }
  refresh();
}
$("btn-save").addEventListener("click", save);
$("btn-revert").addEventListener("click", async () => {
  if (isDirty() && !confirm("Descartar as alterações não salvas?")) return;
  await load();
  refresh();
});
$("btn-download").addEventListener("click", () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([format(data)], { type: "application/json" }));
  a.download = "duelists.json";
  a.click();
});
window.addEventListener("beforeunload", (e) => { if (isDirty()) { e.preventDefault(); e.returnValue = ""; } });

renderPicker();
refresh();
