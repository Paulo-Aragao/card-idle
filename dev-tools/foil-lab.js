import { loadCardDatabase } from "../js/cardData.js";
import { buildCardImages, cardImage } from "../js/cardFrame.js";
import { FOIL_TYPES, FOIL_BY_ID, makeBase, FoilLoop, FoilView, W, H } from "../js/foil.js";

const $ = (id) => document.getElementById(id);
const loop = new FoilLoop();
const opts = { intensity: 1, speed: 1, scope: "art", animate: true, levels: 12, tilt: null, frameSparks: true };
const state = { card: null, stars: 0, typeId: "prata", rar: "all", q: "" };
const RAR_LABEL = { common: "N", rare: "R", super: "SR", legend: "UR", secret: "SEC" };

const baseCache = new Map();
function getBase(card, stars) {
  const key = `${card.id}|${stars}`;
  if (!baseCache.has(key)) {
    baseCache.set(
      key,
      (async () => {
        const img = new Image();
        img.src = cardImage(card, stars);
        await img.decode();
        const c = document.createElement("canvas");
        c.width = W;
        c.height = H;
        const x = c.getContext("2d");
        x.drawImage(img, 0, 0);
        return makeBase(x.getImageData(0, 0, W, H), stars);
      })()
    );
  }
  return baseCache.get(key);
}

let views = []; // vistas das grades (recriadas ao trocar de carta)
function mk(parent, card, type, scale, caption, cls = "") {
  const fig = document.createElement("figure");
  if (cls) fig.className = cls;
  const cv = document.createElement("canvas");
  cv.style.width = `${W * scale}px`;
  cv.style.height = `${H * scale}px`;
  fig.append(cv);
  if (caption) {
    const cap = document.createElement("div");
    cap.className = "nm";
    cap.textContent = caption;
    fig.append(cap);
  }
  parent.append(fig);
  const v = new FoilView(cv, loop);
  getBase(card, state.stars).then((b) => v.set(b, type, opts));
  views.push(v);
  return fig;
}

let bigViews = [];
function renderBig() {
  bigViews.forEach((v) => v.dispose());
  bigViews = [];
  const type = FOIL_BY_ID[state.typeId];
  [["big0", null], ["big1", type]].forEach(([id, t]) => {
    const cv = $(id);
    cv.style.width = `${W * 8}px`;
    cv.style.height = `${H * 8}px`;
    const v = new FoilView(cv, loop);
    getBase(state.card, state.stars).then((b) => v.set(b, t, opts));
    bigViews.push(v);
  });
  $("bigcap").textContent = type.nome;
  $("desc").textContent = type.desc;
  $("cur").textContent = `#${String(state.card.id).padStart(3, "0")} ${state.card.name} · ${RAR_LABEL[state.card.rarity] || state.card.rarity}`;
}

function renderGrids() {
  views.forEach((v) => v.dispose());
  views = [];
  const types = $("types");
  types.replaceChildren();
  for (const t of FOIL_TYPES) {
    const fig = mk(types, state.card, t, 4, t.nome, t.id === state.typeId ? "on" : "");
    fig.onclick = () => {
      state.typeId = t.id;
      renderBig();
      renderSizes();
      renderOthers();
      [...types.children].forEach((f) => f.classList.toggle("on", f === fig));
    };
  }
  renderSizes();
  renderOthers();
}

function renderSizes() {
  const box = $("sizes");
  box.querySelectorAll("canvas").forEach((cv) => views.filter((v) => v.canvas === cv).forEach((v) => v.dispose()));
  views = views.filter((v) => v.canvas.isConnected);
  box.replaceChildren();
  const t = FOIL_BY_ID[state.typeId];
  for (const s of [1, 2, 3, 4]) mk(box, state.card, t, s, `${s}× (${W * s}×${H * s})`);
  mk(box, state.card, null, 3, "3× sem foil");
}

let othersViews = [];
function renderOthers() {
  othersViews.forEach((v) => v.dispose());
  const box = $("others");
  box.replaceChildren();
  const before = views.length;
  const t = FOIL_BY_ID[state.typeId];
  const pool = cards.filter((c) => c.id !== state.card.id);
  for (let i = 0; i < 12; i++) {
    const c = pool[Math.floor(Math.random() * pool.length)];
    const fig = document.createElement("figure");
    const cv = document.createElement("canvas");
    cv.style.width = `${W * 4}px`;
    cv.style.height = `${H * 4}px`;
    fig.append(cv);
    const cap = document.createElement("div");
    cap.className = "nm";
    cap.style.fontSize = "11px";
    cap.textContent = `#${c.id} ${c.name}`.slice(0, 22);
    fig.append(cap);
    box.append(fig);
    const v = new FoilView(cv, loop);
    getBase(c, 0).then((b) => v.set(b, t, opts));
    othersViews.push(v);
    fig.onclick = () => pick(c);
  }
  void before;
}

function renderList() {
  const q = state.q.trim().toLowerCase();
  const list = cards
    .filter((c) => (state.rar === "all" || c.rarity === state.rar) && (!q || c.name.toLowerCase().includes(q) || String(c.id).includes(q)))
    .slice(0, 120);
  const box = $("list");
  box.replaceChildren();
  for (const c of list) {
    const b = document.createElement("button");
    b.className = c.id === state.card.id ? "on" : "";
    b.innerHTML = `<span class="rar">#${String(c.id).padStart(3, "0")} ${RAR_LABEL[c.rarity] || ""}</span> `;
    b.append(c.name);
    b.onclick = () => pick(c);
    box.append(b);
  }
}

function pick(card) {
  state.card = card;
  renderBig();
  renderGrids();
  renderList();
}

let cards = [];
(async () => {
  const db = await loadCardDatabase();
  await buildCardImages(db.list);
  cards = db.list;
  state.card = cards.find((c) => /Blue-Eyes White Dragon/i.test(c.name)) || cards[0];

  const rars = $("rars");
  for (const r of ["all", "common", "rare", "super", "legend", "secret"]) {
    const b = document.createElement("button");
    b.textContent = r === "all" ? "Todas" : RAR_LABEL[r];
    b.className = r === "all" ? "on" : "";
    b.onclick = () => {
      state.rar = r;
      [...rars.children].forEach((x) => x.classList.toggle("on", x === b));
      renderList();
    };
    rars.append(b);
  }
  $("q").oninput = (e) => {
    state.q = e.target.value;
    renderList();
  };
  $("rand").onclick = () => pick(cards[Math.floor(Math.random() * cards.length)]);
  $("reroll").onclick = renderOthers;
  $("int").oninput = (e) => (opts.intensity = Number(e.target.value));
  $("spd").oninput = (e) => (opts.speed = Number(e.target.value));
  $("scope").onchange = (e) => (opts.scope = e.target.value);
  $("fs").onchange = (e) => (opts.frameSparks = e.target.checked);
  $("post").onchange = (e) => (opts.levels = e.target.checked ? 12 : 0);
  const bigCv = $("big1");
  bigCv.onmousemove = (e) => {
    const r = bigCv.getBoundingClientRect();
    opts.tilt = [((e.clientX - r.left) / r.width - 0.5) * 2, ((e.clientY - r.top) / r.height - 0.5) * 2];
  };
  bigCv.onmouseleave = () => (opts.tilt = null);
  $("anim").onchange = (e) => (opts.animate = e.target.checked);
  $("stars").onchange = (e) => {
    state.stars = Number(e.target.value);
    renderBig();
    renderGrids();
  };
  pick(state.card);
})();
