/**
 * Nuvem (Supabase) sem dependências: fala direto com a API REST via fetch.
 *  - SupabaseRest: login só com nome de usuário (+ senha), sessão com refresh e chamadas RPC/REST.
 *  - CloudSync: save na nuvem com versão (`rev`), fila serial de operações, caixa de entrada do mercado.
 * Toda regra que importa (quem tem a carta, quem tem DP) é conferida no banco: supabase/schema.sql.
 */
import { CLOUD, cloudConfigured } from "./cloudConfig.js";

const SESSION_KEY = "sacred_cards_cloud_session";
const META_KEY = "sacred_cards_cloud_meta";
const SYNC_MS = 15000;

export const USERNAME_RE = /^[a-z0-9_]{3,16}$/;

const MESSAGES = {
  no_spare_copy: "Essa carta não tem cópia livre (as do deck salvo e do slot de Campo ficam presas).",
  not_enough_dp: "DP insuficiente.",
  listing_closed: "Esse anúncio já foi vendido ou cancelado.",
  own_listing: "Esse anúncio é seu.",
  too_many_listings: "Limite de 20 anúncios abertos.",
  invalid_price: "Preço inválido.",
  no_save: "Seu save ainda não subiu para a nuvem. Tente de novo em alguns segundos.",
  not_authenticated: "Sua sessão expirou. Entre de novo.",
  user_already_exists: "Esse nome de usuário já existe.",
  invalid_credentials: "Usuário ou senha errados.",
  weak_password: "Senha fraca: use pelo menos 6 caracteres.",
  confirm_email: "O Supabase está pedindo confirmação de e-mail. Desligue 'Confirm email' em Authentication → Sign In / Providers → Email.",
  email_address_invalid: "O Supabase recusou o e-mail interno da conta. Veja o domínio em js/cloudConfig.js.",
  over_request_rate_limit: "Muitas tentativas. Espere um minuto.",
  network: "Sem conexão com o servidor.",
  not_configured: "A nuvem ainda não foi configurada (falta a chave em js/cloudConfig.js).",
};

export class CloudError extends Error {
  constructor(code, detail = "") {
    super(MESSAGES[code] || detail || code);
    this.code = code;
  }
}

const readJson = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
};
const writeJson = (key, value) => {
  if (value == null) localStorage.removeItem(key);
  else localStorage.setItem(key, JSON.stringify(value));
};

// ============================================================================
// REST
// ============================================================================
class SupabaseRest {
  constructor() {
    this.session = readJson(SESSION_KEY);
  }

  get user() {
    return this.session?.user || null;
  }

  emailFor(username) {
    return `${username}@${CLOUD.emailDomain}`;
  }

  async request(path, { method = "GET", body, auth = true, keepalive = false, retry = true } = {}) {
    if (!cloudConfigured()) throw new CloudError("not_configured");
    const headers = { apikey: CLOUD.key, "Content-Type": "application/json" };
    if (auth) headers.Authorization = `Bearer ${await this.accessToken()}`;
    let res;
    try {
      res = await fetch(`${CLOUD.url}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined, keepalive });
    } catch {
      throw new CloudError("network");
    }
    const text = await res.text();
    const data = text ? JSON.parse(text) : null;
    if (res.ok) return data;
    // token vencido no meio do caminho: renova uma vez e tenta de novo
    if (res.status === 401 && auth && retry && this.session?.refresh_token) {
      await this.refresh();
      return this.request(path, { method, body, auth, keepalive, retry: false });
    }
    const code = data?.error_code || data?.message || data?.error || `http_${res.status}`;
    const known = code === "invalid_grant" ? "invalid_credentials" : code;
    throw new CloudError(MESSAGES[known] ? known : "unknown", data?.msg || data?.error_description || data?.message || code);
  }

  setSession(data) {
    if (!data?.access_token) throw new CloudError("confirm_email");
    const expiresAt = data.expires_at ? data.expires_at * 1000 : Date.now() + (data.expires_in || 3600) * 1000;
    this.session = { access_token: data.access_token, refresh_token: data.refresh_token, expires_at: expiresAt, user: data.user };
    writeJson(SESSION_KEY, this.session);
    return this.session.user;
  }

  async accessToken() {
    if (!this.session) throw new CloudError("not_authenticated");
    if (Date.now() > this.session.expires_at - 60000) await this.refresh();
    return this.session.access_token;
  }

  async refresh() {
    const rt = this.session?.refresh_token;
    if (!rt) throw new CloudError("not_authenticated");
    try {
      const data = await this.request("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: { refresh_token: rt }, auth: false });
      this.setSession(data);
    } catch (err) {
      if (err.code !== "network") this.clear();
      throw err.code === "network" ? err : new CloudError("not_authenticated");
    }
  }

  async signUp(username, password) {
    const data = await this.request("/auth/v1/signup", {
      method: "POST",
      auth: false,
      body: { email: this.emailFor(username), password, data: { username } },
    });
    return this.setSession(data);
  }

  async signIn(username, password) {
    const data = await this.request("/auth/v1/token?grant_type=password", {
      method: "POST",
      auth: false,
      body: { email: this.emailFor(username), password },
    });
    return this.setSession(data);
  }

  async signOut() {
    try {
      if (this.session) await this.request("/auth/v1/logout", { method: "POST", retry: false });
    } catch {
      /* sair localmente mesmo sem rede */
    }
    this.clear();
  }

  clear() {
    this.session = null;
    writeJson(SESSION_KEY, null);
  }

  rpc(name, args = {}, opts = {}) {
    return this.request(`/rest/v1/rpc/${name}`, { method: "POST", body: args, ...opts });
  }

  select(query) {
    return this.request(`/rest/v1/${query}`);
  }
}

// ============================================================================
// SYNC
// ============================================================================
export class CloudSync {
  constructor(app) {
    this.app = app;
    this.api = new SupabaseRest();
    this.meta = readJson(META_KEY) || {};
    this.queue = Promise.resolve();
    this.dirty = false;
    this.status = "off"; // off | syncing | ok | error
    this.lastError = "";
    this.listeners = new Set();
  }

  get configured() {
    return cloudConfigured();
  }
  get loggedIn() {
    return Boolean(this.api.user);
  }
  get userId() {
    return this.api.user?.id || null;
  }
  get username() {
    const u = this.api.user;
    return u?.user_metadata?.username || u?.email?.split("@")[0] || "";
  }

  onChange(fn) {
    this.listeners.add(fn);
  }
  emit() {
    for (const fn of this.listeners) fn(this);
  }
  setStatus(status, error = "") {
    this.status = status;
    this.lastError = error;
    this.emit();
  }

  /** Fila serial: push, compra e venda nunca se atropelam (senão a versão do save se perde). */
  run(fn) {
    const p = this.queue.then(fn);
    this.queue = p.catch(() => {});
    return p;
  }

  start() {
    if (!this.configured) return;
    setInterval(() => this.tick(), SYNC_MS);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") this.flushOnHide();
      else this.tick();
    });
    if (this.loggedIn) this.run(() => this.reconcile()).catch((err) => this.setStatus("error", err.message));
  }

  markDirty() {
    if (this.loggedIn) this.dirty = true;
  }

  saveMeta(rev) {
    this.meta = { userId: this.userId, rev };
    writeJson(META_KEY, this.meta);
  }

  // ---------- conta ----------
  async signUp(username, password) {
    await this.api.signUp(username, password);
    this.meta = {};
    await this.run(() => this.reconcile());
  }

  async signIn(username, password) {
    await this.api.signIn(username, password);
    await this.run(() => this.reconcile());
  }

  async signOut() {
    await this.run(async () => {
      if (this.dirty) await this.push().catch(() => {});
      await this.api.signOut();
      this.meta = {};
      writeJson(META_KEY, null);
      this.dirty = false;
      this.setStatus("off");
    });
  }

  /** Depois de entrar (ou ao abrir o jogo logado): decide entre o save deste aparelho e o da nuvem. */
  async reconcile() {
    this.setStatus("syncing");
    const cloud = await this.api.rpc("pull_save");
    const sameAccount = this.meta.userId === this.userId;
    if (!cloud?.data) {
      // conta nova: o progresso deste aparelho sobe
      this.saveMeta(0);
      await this.push(true);
    } else if (sameAccount && this.meta.rev === cloud.rev) {
      if (this.dirty) await this.push();
    } else if (sameAccount) {
      // outro aparelho gravou depois: a nuvem manda
      this.adopt(cloud, "Save atualizado com a nuvem.");
      return;
    } else {
      const local = this.app.save;
      const hasLocalProgress = local.totalWins > 0 || local.stats.packsOpened > 0;
      const choice = hasLocalProgress ? await this.app.account.chooseCloudSave(local, cloud.data) : "cloud";
      if (choice === "cloud") {
        this.adopt(cloud, "Save da nuvem carregado.");
        return;
      }
      this.saveMeta(cloud.rev);
      await this.push(true);
    }
    await this.claim();
    this.setStatus("ok");
  }

  adopt(cloud, message) {
    this.saveMeta(cloud.rev);
    this.dirty = false;
    this.app.adoptCloudSave(cloud.data, message);
  }

  async push(force = false) {
    this.dirty = false;
    this.app.persistLocal();
    const r = await this.api.rpc("push_save", { p_data: this.app.save, p_rev: this.meta.rev || 0, p_force: force });
    if (r.ok) {
      this.saveMeta(r.rev);
      return true;
    }
    this.adopt(r, "Seu save foi alterado em outro aparelho: carreguei a versão da nuvem.");
    return false;
  }

  /** DP das vendas que aconteceram enquanto você estava fora. */
  async claim() {
    const r = await this.api.rpc("claim_inbox");
    if (!r?.dp) return;
    this.app.save.dp += r.dp;
    this.saveMeta(r.rev);
    this.app.persistLocal();
    this.app.onMarketSales(r.items || [], r.dp);
  }

  tick() {
    if (!this.loggedIn || document.visibilityState === "hidden") return;
    this.run(async () => {
      this.setStatus("syncing");
      if (this.dirty) {
        const ok = await this.push();
        if (!ok) return;
      }
      await this.claim();
      this.setStatus("ok");
    }).catch((err) => this.setStatus("error", err.message));
  }

  /** Aba fechando: última gravação (keepalive aguenta ~64 KB). */
  flushOnHide() {
    if (!this.loggedIn || !this.dirty) return;
    const body = { p_data: this.app.save, p_rev: this.meta.rev || 0, p_force: false };
    if (JSON.stringify(body).length > 60000) return this.tick();
    this.dirty = false;
    this.api
      .rpc("push_save", body, { keepalive: true })
      .then((r) => r?.ok && this.saveMeta(r.rev))
      .catch(() => (this.dirty = true));
  }

  // ---------- mercado (cada operação: grava o save, chama a função, aplica o mesmo efeito aqui) ----------
  market(fn) {
    return this.run(async () => {
      if (!this.loggedIn) throw new CloudError("not_authenticated");
      if (this.dirty || !this.meta.rev) {
        const ok = await this.push();
        if (!ok) throw new CloudError("unknown", "Save sincronizado de outro aparelho. Tente de novo.");
      }
      const out = await fn();
      this.dirty = true; // o resto do progresso local sobe no próximo ciclo
      this.app.persistLocal();
      this.emit();
      return out;
    });
  }

  /** Anuncia UMA cópia (`uid`; Campo/Equipamento podem ir sem uid). O banco confere a posse e devolve a cópia que saiu. */
  sell(cardId, price, uid = null) {
    return this.market(async () => {
      const r = await this.api.rpc("create_listing", { p_card: cardId, p_price: price, p_uid: uid });
      const save = this.app.save;
      const gone = r.uid || uid;
      if (gone && save.cards?.[gone]) delete save.cards[gone];
      this.app.syncInventory();
      this.saveMeta(r.rev);
      return r;
    });
  }

  /** Cópia que voltou/chegou pelo Mercado (mesmo uid que o banco gravou). */
  giveCopy(r) {
    const save = this.app.save;
    const had = save.collection[r.card_id] || 0;
    if (r.uid) (save.cards ||= {})[r.uid] = { id: r.card_id, star: Math.max(1, Math.min(6, r.star || 1)), foil: !!r.foil, gear: [] };
    this.app.syncInventory();
    return had;
  }

  cancel(listingId) {
    return this.market(async () => {
      const r = await this.api.rpc("cancel_listing", { p_id: listingId });
      this.giveCopy(r);
      this.saveMeta(r.rev);
      return r;
    });
  }

  buy(listingId) {
    return this.market(async () => {
      const r = await this.api.rpc("buy_listing", { p_id: listingId });
      const save = this.app.save;
      save.dp = Math.max(0, save.dp - r.price);
      const had = this.giveCopy(r);
      if (!had) save.seen[r.card_id] = false;
      save.stats.bought = (save.stats.bought || 0) + 1;
      this.saveMeta(r.rev);
      return r;
    });
  }

  openListings() {
    return this.api.select(
      "listings?select=id,card_id,price,star,foil,created_at,seller,profiles!listings_seller_fkey(username)&status=eq.open&order=created_at.desc&limit=300",
    );
  }

  myListings() {
    return this.api.select(
      `listings?select=id,card_id,price,star,foil,status,created_at,closed_at,buyer:profiles!listings_buyer_fkey(username)&seller=eq.${this.userId}&order=created_at.desc&limit=60`,
    );
  }
}
