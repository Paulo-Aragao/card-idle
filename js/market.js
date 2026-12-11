/**
 * Mercado entre jogadores + conta (nome de usuário) + escolha de save na nuvem.
 * Regras ficam no banco (supabase/schema.sql); aqui só apresentação e feedback.
 */
import { RARITY } from "./cardData.js";
import { rarityIcon } from "./cardFrame.js";
import { escapeHtml, formatNum } from "./fx.js";
import { sound } from "./sound.js";
import { USERNAME_RE } from "./cloud.js";

const gsap = () => window.gsap || null;
const REFRESH_MS = 30000;

function timeAgo(iso) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "agora";
  if (s < 3600) return `${Math.floor(s / 60)} min`;
  if (s < 86400) return `${Math.floor(s / 3600)} h`;
  return `${Math.floor(s / 86400)} d`;
}

// ============================================================================
// MERCADO
// ============================================================================
export class MarketView {
  constructor(app) {
    this.app = app;
    this.cloud = app.cloud;
    this.view = "buy"; // buy | mine
    this.query = "";
    this.rarity = "";
    this.listings = [];
    this.mine = [];
    this.loading = false;
    this.error = "";
    this.lastLoad = 0;
    this.body = document.getElementById("market-body");
    this.bind();
    this.bindSell();
    setInterval(() => this.app.ui.activeTab === "market" && document.visibilityState === "visible" && this.load(), REFRESH_MS);
    this.cloud.onChange(() => this.app.ui.activeTab === "market" && this.renderHead());
  }

  card(id) {
    return this.app.cardDb.byId.get(String(id));
  }

  bind() {
    this.body.addEventListener("click", (e) => {
      const t = e.target.closest("[data-mk]");
      if (!t) {
        const row = e.target.closest(".mk-row[data-card]");
        if (row) this.app.collection.inspect(row.dataset.card, { reveal: true, mode: "view" });
        return;
      }
      const act = t.dataset.mk;
      if (act === "login") this.app.account.open();
      else if (act === "view") {
        this.view = t.dataset.v;
        sound.playUiClick();
        this.render();
        this.load();
      } else if (act === "rar") {
        this.rarity = this.rarity === t.dataset.v ? "" : t.dataset.v;
        this.renderList();
      } else if (act === "buy") this.buy(Number(t.dataset.id), t.closest(".mk-row"));
      else if (act === "cancel") this.cancel(Number(t.dataset.id), t.closest(".mk-row"));
      else if (act === "reload") this.load(true);
    });
    this.body.addEventListener("input", (e) => {
      if (e.target.id !== "mk-search") return;
      this.query = e.target.value.trim().toLowerCase();
      this.renderList();
    });
  }

  /** Chamado ao abrir a aba. */
  render() {
    const c = this.cloud;
    if (!c.configured) {
      this.body.innerHTML = `<p class="mk-empty">O mercado ainda não foi ligado ao servidor.</p>`;
      return;
    }
    if (!c.loggedIn) {
      this.body.innerHTML = `
        <div class="mk-gate">
          <p>Compre e venda cópias extras com outros duelistas. Entre com um nome de usuário para usar o mercado e guardar seu save na nuvem.</p>
          <button class="btn primary" data-mk="login">Entrar ou criar conta</button>
        </div>`;
      return;
    }
    this.body.innerHTML = `
      <div class="mk-head" id="mk-head"></div>
      <div class="mk-tools">
        <div class="seg" role="tablist">
          <button class="seg-btn ${this.view === "buy" ? "on" : ""}" data-mk="view" data-v="buy">Comprar</button>
          <button class="seg-btn ${this.view === "mine" ? "on" : ""}" data-mk="view" data-v="mine">Meus anúncios</button>
        </div>
        ${this.view === "buy" ? `<input type="search" id="mk-search" placeholder="Nome ou número…" value="${escapeHtml(this.query)}" aria-label="Buscar no mercado" />
        <div class="seg">${["common", "rare", "super", "legend", "secret"].map((r) => `<button class="seg-btn rar-btn ${this.rarity === r ? "on" : ""}" data-mk="rar" data-v="${r}" title="${RARITY[r].label}">${rarityIcon(r, RARITY[r].label)}</button>`).join("")}</div>` : ""}
        <button class="btn small" data-mk="reload" title="Atualizar">↻</button>
      </div>
      <ul class="mk-list" id="mk-list"></ul>
      <p class="mk-note">${this.view === "buy" ? "Toque numa carta para ver os detalhes. Para vender, abra uma carta sua no Fichário ou no Deck e use “Anunciar no mercado”." : "Cartas anunciadas saem da sua coleção até venderem. Cancelar devolve a carta."}</p>`;
    this.renderHead();
    this.renderList();
    if (Date.now() - this.lastLoad > 5000) this.load();
  }

  renderHead() {
    const head = document.getElementById("mk-head");
    if (!head) return;
    const c = this.cloud;
    const st = { syncing: "sincronizando…", ok: "save na nuvem em dia", error: c.lastError || "erro de conexão", off: "" }[c.status] || "";
    head.innerHTML = `<span class="chip">👤 <b>${escapeHtml(c.username)}</b></span><span class="chip mk-sync ${c.status}">${escapeHtml(st)}</span><span class="chip">DP <b>${formatNum(this.app.save.dp)}</b></span>`;
  }

  async load(manual = false) {
    if (!this.cloud.loggedIn || this.loading) return;
    this.loading = true;
    this.error = "";
    try {
      if (this.view === "buy") this.listings = await this.cloud.openListings();
      else this.mine = await this.cloud.myListings();
      this.lastLoad = Date.now();
      if (manual) sound.playUiClick();
    } catch (err) {
      this.error = err.message;
    }
    this.loading = false;
    this.renderList();
  }

  renderList() {
    const list = document.getElementById("mk-list");
    if (!list) return;
    this.renderHead();
    if (this.error) {
      list.innerHTML = `<li class="mk-empty">${escapeHtml(this.error)}</li>`;
      return;
    }
    if (this.view === "buy") {
      const me = this.cloud.userId;
      const rows = this.listings
        .map((l) => ({ l, c: this.card(l.card_id) }))
        .filter(({ c }) => c)
        .filter(({ c }) => !this.rarity || c.rarity === this.rarity)
        .filter(({ c }) => !this.query || c.name.toLowerCase().includes(this.query) || String(c.id).includes(this.query));
      if (!rows.length) {
        list.innerHTML = `<li class="mk-empty">${this.loading ? "Carregando…" : this.listings.length ? "Nada com esse filtro." : "Ninguém anunciou nada ainda. Seja o primeiro!"}</li>`;
        return;
      }
      list.innerHTML = rows
        .map(({ l, c }) => {
          const own = l.seller === me;
          const owned = this.app.save.collection[c.id] || 0;
          const can = !own && this.app.save.dp >= l.price;
          return this.rowHtml(c, l, `
            <span class="mk-seller">${own ? "seu anúncio" : escapeHtml(l.profiles?.username || "?")} · ${timeAgo(l.created_at)}${owned ? ` · você tem ${owned}` : ` · <b class="mk-new">nova p/ você</b>`}</span>`,
            own ? `<button class="btn small" data-mk="cancel" data-id="${l.id}">Cancelar</button>` : `<button class="btn small ${can ? "primary" : ""}" data-mk="buy" data-id="${l.id}" ${can ? "" : "disabled"}>Comprar</button>`);
        })
        .join("");
    } else {
      if (!this.mine.length) {
        list.innerHTML = `<li class="mk-empty">${this.loading ? "Carregando…" : "Você ainda não anunciou nada."}</li>`;
        return;
      }
      const label = { open: "à venda", sold: "vendida", cancelled: "cancelada" };
      list.innerHTML = this.mine
        .map((l) => {
          const c = this.card(l.card_id);
          if (!c) return "";
          const info = l.status === "sold" ? `vendida para ${escapeHtml(l.buyer?.username || "?")} · ${timeAgo(l.closed_at)}` : `${label[l.status]} · ${timeAgo(l.created_at)}`;
          return this.rowHtml(c, l, `<span class="mk-seller mk-${l.status}">${info}</span>`, l.status === "open" ? `<button class="btn small" data-mk="cancel" data-id="${l.id}">Cancelar</button>` : "");
        })
        .join("");
    }
  }

  rowHtml(c, l, meta, action) {
    return `
      <li class="mk-row r-edge-${c.rarity}" data-card="${c.id}" data-id="${l.id}">
        <span class="mk-art rf rar-${c.rarity}${l.foil ? " is-foil" : ""}"><img class="card-sprite" src="${this.app.cardImg(c, l.star || 1, !!l.foil)}" alt="" draggable="false" /></span>
        <span class="mk-main"><b>${escapeHtml(c.name)}</b>${(l.star || 1) > 1 ? ` <b class="star-tag">★${(l.star || 1) - 1}</b>` : ""}${l.foil ? ` <b class="mk-foil">FOIL</b>` : ""}${meta}</span>
        <span class="mk-price">${rarityIcon(c.rarity, RARITY[c.rarity].label)}<b>${formatNum(l.price)}</b><small>DP</small></span>
        <span class="mk-act">${action}</span>
      </li>`;
  }

  async buy(id, row) {
    const l = this.listings.find((x) => x.id === id);
    const c = l && this.card(l.card_id);
    if (!c) return;
    row?.querySelectorAll("button").forEach((b) => (b.disabled = true));
    try {
      await this.cloud.buy(id);
      sound.playMarketBuy(c.rarity);
      this.app.toast(`🛒 ${c.name} entrou na sua coleção (−${formatNum(l.price)} DP).`, "good");
      this.listings = this.listings.filter((x) => x.id !== id);
      this.popOut(row, () => this.renderList());
      this.app.onCollectionChanged();
      this.app.ui.renderHud();
    } catch (err) {
      sound.playError();
      this.app.toast(err.message, "bad");
      this.load();
    }
  }

  async cancel(id, row) {
    row?.querySelectorAll("button").forEach((b) => (b.disabled = true));
    try {
      const r = await this.cloud.cancel(id);
      sound.playUiBack();
      this.app.toast(`${this.card(r.card_id)?.name || "Carta"} voltou para a sua coleção.`);
      this.popOut(row, () => this.load());
      this.app.onCollectionChanged();
    } catch (err) {
      sound.playError();
      this.app.toast(err.message, "bad");
      this.load();
    }
  }

  popOut(row, then) {
    const g = gsap();
    if (!row || !g || this.app.reducedMotion()) return then();
    g.timeline({ onComplete: then })
      .to(row, { backgroundColor: "rgba(230,184,76,0.35)", duration: 0.08 })
      .to(row, { x: 24, opacity: 0, duration: 0.22, ease: "power2.in" });
  }

  // ---------- vender ----------
  bindSell() {
    this.sellModal = document.getElementById("sell-modal");
    this.sellModal.addEventListener("click", (e) => {
      const step = e.target.closest("[data-step]");
      if (step) {
        const input = document.getElementById("sell-price");
        input.value = Math.max(1, Math.round((Number(input.value) || 0) * Number(step.dataset.step)));
      }
    });
    document.getElementById("sell-form").addEventListener("submit", (e) => {
      e.preventDefault();
      this.confirmSell();
    });
  }

  /**
   * Anunciar UMA cópia: `uid` (a aberta no Inspetor) ou, sem ela, a cópia livre mais simples (★0, sem foil nem equipamento).
   * Estrela e foil vão junto com a cópia; os Equipamentos dela voltam para o seu inventário.
   */
  openSell(cardId, uid = null) {
    if (!this.cloud.loggedIn) return this.app.account.open("Entre na sua conta para anunciar cartas.");
    const c = this.card(cardId);
    const free = c ? this.app.freeCopies(cardId) : [];
    const plain = (x) => (x.star - 1) * 4 + (x.foil ? 2 : 0) + (x.gear?.length ? 1 : 0);
    const pick = (uid && free.find((x) => x.uid === uid)) || [...free].sort((a, b) => plain(a) - plain(b))[0] || null;
    if (!c || !pick) return this.app.toast(uid ? "Esta cópia está em um deck: tire-a de todos os decks para vender." : "Essa carta não tem cópia livre para vender.", "bad");
    this.selling = c;
    this.sellingUid = c.isMonster ? pick.uid : null;
    const extra = [pick.star > 1 ? `★${pick.star - 1}` : "", pick.foil ? "FOIL" : "", pick.gear?.length ? `${pick.gear.length} Equip. voltam para você` : ""].filter(Boolean).join(" · ");
    document.getElementById("sell-card").innerHTML = `
      <span class="mk-art rf rar-${c.rarity}"><img class="card-sprite" src="${this.app.cardImg(c, pick.star, pick.foil)}" alt="" /></span>
      <span class="mk-main"><b>${escapeHtml(c.name)}</b><span class="mk-seller">${rarityIcon(c.rarity, RARITY[c.rarity].label)} ${RARITY[c.rarity].label} · ${free.length} cópia(s) livre(s)${extra ? ` · ${extra}` : ""}</span></span>`;
    document.getElementById("sell-price").value = RARITY[c.rarity].value;
    document.getElementById("sell-error").textContent = "";
    this.app.collection.closeInspect();
    this.app.ui.openModal(this.sellModal);
    document.getElementById("sell-price").focus();
  }

  async confirmSell() {
    const c = this.selling;
    const price = Math.floor(Number(document.getElementById("sell-price").value));
    const err = document.getElementById("sell-error");
    if (!c) return;
    if (!(price >= 1 && price <= 1000000)) {
      err.textContent = "Preço entre 1 e 1.000.000 DP.";
      return sound.playError();
    }
    const btn = document.getElementById("sell-submit");
    btn.disabled = true;
    try {
      await this.cloud.sell(c.id, price, this.sellingUid || null);
      sound.playMarketList();
      this.app.ui.closeModal(this.sellModal);
      this.app.toast(`📜 ${c.name} anunciada por ${formatNum(price)} DP.`, "good");
      this.app.onCollectionChanged();
      if (this.app.ui.activeTab === "market") this.load();
    } catch (e) {
      err.textContent = e.message;
      sound.playError();
    }
    btn.disabled = false;
  }
}

// ============================================================================
// CONTA
// ============================================================================
export class AccountView {
  constructor(app) {
    this.app = app;
    this.cloud = app.cloud;
    this.modal = document.getElementById("account-modal");
    this.body = document.getElementById("account-body");
    this.modal.addEventListener("click", (e) => {
      if (this.choosing) return;
      const act = e.target.closest("[data-acc]")?.dataset.acc;
      if (act === "logout") this.logout();
      if (act === "sync") this.cloud.tick();
    });
    this.body.addEventListener("submit", (e) => {
      e.preventDefault();
      this.submit(e.submitter?.value || "login");
    });
    document.getElementById("btn-account").addEventListener("click", () => this.open());
    document.getElementById("btn-profile-settings").addEventListener("click", () => {
      this.app.ui.closeModal(this.modal);
      this.app.ui.openSettings();
    });
    this.cloud.onChange(() => {
      this.renderDot();
      if (!this.modal.classList.contains("hidden") && !this.choosing && this.cloud.loggedIn) this.render();
    });
    this.renderDot();
  }

  renderDot() {
    const dot = document.getElementById("cloud-dot");
    if (!dot) return;
    dot.className = `cloud-dot ${this.cloud.loggedIn ? this.cloud.status : "off"}`;
    document.getElementById("btn-account").title = this.cloud.loggedIn ? `Perfil · conta: ${this.cloud.username}` : "Perfil e conta (entrar: save na nuvem e mercado)";
  }

  /** Modal Perfil: estatísticas globais (GameUI.renderProfile) + a conta/nuvem logo abaixo. */
  open(note = "") {
    this.note = note;
    this.app.ui.renderProfile();
    this.render();
    this.app.ui.openModal(this.modal);
  }

  render(error = "") {
    const c = this.cloud;
    if (!c.configured) {
      this.body.innerHTML = `<p class="settings-note">A nuvem ainda não foi configurada neste jogo.</p>`;
      return;
    }
    if (c.loggedIn) {
      const st = { syncing: "Sincronizando…", ok: "Save na nuvem em dia.", error: `Erro: ${c.lastError}`, off: "" }[c.status] || "";
      this.body.innerHTML = `
        <p class="acc-user">👤 <b>${escapeHtml(c.username)}</b></p>
        <p class="settings-note">${escapeHtml(st)} O progresso sobe sozinho a cada poucos segundos; em outro aparelho é só entrar com o mesmo usuário.</p>
        <div class="settings-actions">
          <button class="btn" data-acc="sync">Sincronizar agora</button>
          <button class="btn danger" data-acc="logout">Sair</button>
        </div>`;
      return;
    }
    this.body.innerHTML = `
      <form class="acc-form" autocomplete="on">
        ${this.note ? `<p class="settings-note">${escapeHtml(this.note)}</p>` : ""}
        <label class="field">Nome de usuário
          <input type="text" name="username" id="acc-user" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="16" placeholder="3 a 16: letras, números, _" required />
        </label>
        <label class="field">Senha
          <input type="password" name="password" id="acc-pass" autocomplete="current-password" minlength="6" required />
        </label>
        <p class="settings-error" role="alert">${escapeHtml(error)}</p>
        <div class="settings-actions">
          <button class="btn primary" type="submit" value="login">Entrar</button>
          <button class="btn" type="submit" value="signup">Criar conta</button>
        </div>
        <p class="settings-note">Sem e-mail: guarde o usuário e a senha, eles são a única forma de recuperar o save. Ao criar a conta, o progresso deste aparelho vai junto.</p>
      </form>`;
  }

  async submit(mode) {
    const username = document.getElementById("acc-user").value.trim().toLowerCase();
    const password = document.getElementById("acc-pass").value;
    if (!USERNAME_RE.test(username)) return this.fail("Nome de usuário: 3 a 16 caracteres, só letras minúsculas, números e _.");
    if (password.length < 6) return this.fail("Senha: pelo menos 6 caracteres.");
    this.body.querySelectorAll("button").forEach((b) => (b.disabled = true));
    try {
      if (mode === "signup") await this.cloud.signUp(username, password);
      else await this.cloud.signIn(username, password);
      sound.playRelicUnlock();
      this.app.toast(mode === "signup" ? `Conta criada! Bem-vindo, ${username}.` : `Bem-vindo de volta, ${username}.`, "good");
      if (!this.modal.classList.contains("hidden")) this.app.ui.closeModal(this.modal);
      if (this.app.ui.activeTab === "market") this.app.market.render();
    } catch (err) {
      this.fail(err.message);
    }
  }

  fail(msg) {
    sound.playError();
    const keepUser = document.getElementById("acc-user")?.value || "";
    this.render(msg);
    const u = document.getElementById("acc-user");
    if (u) u.value = keepUser;
  }

  async logout() {
    await this.cloud.signOut();
    sound.playUiBack();
    this.app.toast("Você saiu da conta. O jogo continua salvo neste aparelho.");
    this.render();
    if (this.app.ui.activeTab === "market") this.app.market.render();
  }

  /** Entrou num aparelho que já tem progresso e a conta também tem: o jogador escolhe. */
  chooseCloudSave(local, cloud) {
    const sum = (s) => {
      const cards = Object.keys(s?.collection || {}).length;
      const prog = s?.beaten ? `${Object.keys(s.beaten).length} desafios vencidos` : `Fase ${s?.maxUnlockedWave || 1}`;
      return `${prog} · ${formatNum(s?.dp || 0)} DP · ${cards} cartas · ${s?.totalWins || 0} vitórias`;
    };
    this.choosing = true;
    this.modal.dataset.locked = "1";
    this.body.innerHTML = `
      <p class="settings-note">Esta conta já tem um save na nuvem, e este aparelho também tem progresso. Qual você quer manter?</p>
      <div class="acc-choice">
        <button class="btn primary" data-pick="cloud"><b>Save da nuvem</b><small>${escapeHtml(sum(cloud))}</small></button>
        <button class="btn" data-pick="local"><b>Este aparelho</b><small>${escapeHtml(sum(local))}</small></button>
      </div>
      <p class="settings-note">O que você não escolher é substituído.</p>`;
    if (this.modal.classList.contains("hidden")) this.app.ui.openModal(this.modal);
    return new Promise((resolve) => {
      const onPick = (e) => {
        const pick = e.target.closest("[data-pick]")?.dataset.pick;
        if (!pick) return;
        this.body.removeEventListener("click", onPick);
        this.choosing = false;
        delete this.modal.dataset.locked;
        sound.playUiClick();
        resolve(pick);
      };
      this.body.addEventListener("click", onPick);
    });
  }
}
