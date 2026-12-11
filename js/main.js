/**
 * Bootstrap do Sacred Cards Idle: carrega as 900 cartas, o save, liga motor ↔ arena ↔ console
 * e cuida da economia (DP, desbloqueio de desafios/duelistas secretos, ganhos offline).
 */

import { ModalManager } from "./modal.js";
import { cardImage } from "./cardFrame.js";
import { loadCardDatabase, buildStarterDeck, getDuelistInfo, rollDrops, RARITY, autoPickField, challengePower, playerPower } from "./cardData.js";
import { RELICS, RELIC_REWARDS, relicSlotsFor, fragmentsForWin } from "./relicsData.js";
import { LEVEL_FIRST_CLEAR, MAX_LEVEL, isOpen, nextChallenge, frontier, pendingReveals, parseKey, difficultyOf, challengeKey, BASE_DUELISTS } from "./duelistsData.js";
import { loadPortraits } from "./portraits.js";
import { deckBlock, starCount, starLevelsOf, FOIL, shardCount } from "./rulesData.js";
import { shardOptionsOf, disenchantApply, starUpApply } from "./shards.js";
import { GEAR_RULES, gearTotal, isGearId } from "./gearData.js";
import { addInst, instOf, instList, rebuildDerived, deckUidSet, equipUsed, bestFirst, worstFirst, freeInsts, deckIdsOf, deckCopies, gearSlotsOf, autoGearInsts, normalizeGearInsts } from "./inventory.js";
import { FIELD_DEFS, FIELD_RULES, rollAffix, affixScore, affixLabel, tierInfo, levelMult } from "./fieldsData.js";
import { BattleEngine, BattleClock } from "./battleEngine.js";
import { loadSave, persistSave, resetStoredSave, importSaveFromBase64, sanitizeExternalSave } from "./storage.js";
import { CloudSync } from "./cloud.js";
import { MarketView, AccountView } from "./market.js";
import { ArenaVFX } from "./vfx.js";
import { ArenaView } from "./arena.js";
import { BoosterShop } from "./boosters.js";
import { CollectionView } from "./collection.js";
import { GameUI } from "./ui.js";
import { RelicView } from "./relics.js";
import { AchievementView } from "./achievements.js";
import { buildCardImages } from "./cardFrame.js";
import { sound } from "./sound.js";
import { initPerfectPixel, getCell } from "./pixel.js";
import { juice, setSpeed, t, formatNum } from "./fx.js";

import { OFFLINE_CAP_MIN, OFFLINE_MIN_MIN, LOW_RATE, RECENT_MAX, lossPenalty, challengeWinRate, offlineTotal } from "./economy.js";

class SacredCardsIdleApp {
  async init() {
    const status = document.getElementById("loading-status");
    try {
      status.textContent = "Embaralhando 900 cartas…";
      this.cardDb = await loadCardDatabase();
      status.textContent = "Montando as molduras…";
      await Promise.all([buildCardImages(this.cardDb.list), loadPortraits()]);
    } catch (err) {
      console.error(err);
      status.textContent = "Não consegui ler cards.json. Abra o jogo por um servidor local (python -m http.server 8080).";
      return;
    }
    this.validIds = new Set(this.cardDb.byId.keys());
    this.starter = buildStarterDeck(this.cardDb.list);
    this.monsterIds = new Set(this.cardDb.list.filter((c) => c.isMonster).map((c) => c.id));
    const { save, isNew } = loadSave(this.validIds, this.starter, this.monsterIds);
    this.save = save;
    this.normalizeDeckAndField();
    this.normalizeGear();
    this.normalizeProgress(true);
    this.paused = false;

    this.motionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    this.motionQuery?.addEventListener?.("change", () => this.applySettings());

    this.vfx = new ArenaVFX(document.getElementById("arena-vfx"), document.getElementById("mat"), {
      ambient: true,
      getCell,
      reducedMotion: () => juice.reduced,
    });
    initPerfectPixel(() => this.vfx.resize());

    this.engine = new BattleEngine(this.cardDb, { onEvent: (ev, state) => this.onEngineEvent(ev, state) });
    this.clock = new BattleClock(this.engine, {
      onStep: () => this.arena.sync(this.engine.state),
      onMatchEnd: () => this.startMatch(),
    });
    this.arena = new ArenaView({
      engine: this.engine,
      vfx: this.vfx,
      onInspect: (id) => this.collection.inspect(id, { reveal: true, mode: "view" }),
      holdClock: (ms) => this.clock.requestHold(ms),
    });
    this.modals = new ModalManager({ reducedMotion: () => this.reducedMotion() });
    this.ui = new GameUI(this);
    this.collection = new CollectionView(this);
    this.boosters = new BoosterShop(this);
    this.relics = new RelicView(this);
    this.achievements = new AchievementView(this);
    this.cloud = new CloudSync(this);
    this.account = new AccountView(this);
    this.market = new MarketView(this);

    this.applySettings();
    this.setSpeed(this.save.speed, true);
    this.ui.renderHud(false);
    this.ui.renderControls();
    this.ui.renderCampaign();
    this.boosters.updateDot();

    this.unlockAudioOnGesture();
    window.addEventListener("beforeunload", () => persistSave(this.save));
    this.cloud.start();
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) return persistSave(this.save);
      if (this.staleArena) {
        this.staleArena = false;
        this.arena.clearBoard();
        this.arena.sync(this.engine.state);
      }
    });

    // gancho de depuração/teste: só existe com ?debug na URL
    if (new URLSearchParams(location.search).has("debug")) window.sacredDebug = this;

    const offline = isNew ? null : this.computeOffline();
    this.persist();
    this.hideLoading();
    this.startMatch();
    if (offline) setTimeout(() => this.ui.showOffline(offline, (btn) => this.collectOffline(offline, btn)), 700);
    else if (isNew) setTimeout(() => this.ui.toast("Seu deck duela sozinho. Vença duelistas para dropar cartas e monte um deck mais forte!"), 1600);
  }

  /**
   * Deck ativo coerente (uids de cópias): Campo/Equipamento saem dos 30 (o Campo vai para o slot próprio),
   * cópias acima do limite saem e o deck é completado com as melhores cópias livres da coleção.
   */
  normalizeDeckAndField() {
    const save = this.save;
    const byId = this.cardDb.byId;
    const card = (u) => byId.get(save.cards[u]?.id);
    const fieldsInDeck = save.deck.filter((u) => card(u)?.isField).map((u) => save.cards[u].id);
    if (save.field && !byId.get(save.field)?.isField) save.field = null;
    if (save.field && !(save.collection[save.field] > 0)) save.field = null;
    const kept = [];
    const keptIds = [];
    for (const u of save.deck) {
      const c = card(u);
      if (!c || c.offDeck || kept.includes(u) || deckBlock(keptIds, c.id)) continue;
      kept.push(u);
      keptIds.push(c.id);
    }
    const changed = kept.length !== save.deck.length;
    save.deck = kept;
    if (!save.field && fieldsInDeck.length) save.field = fieldsInDeck[0];
    if (save.deck.length < 30) {
      const pool = bestFirst(instList(save).filter((x) => !kept.includes(x.uid) && !byId.get(x.id)?.offDeck), byId)
        .sort((a, b) => byId.get(b.id).power - byId.get(a.id).power);
      for (const x of pool) {
        if (save.deck.length >= 30) break;
        if (deckBlock(keptIds, x.id)) continue;
        save.deck.push(x.uid);
        keptIds.push(x.id);
      }
      if (save.deck.length < 30) {
        // coleção pequena demais (save estranho): volta ao deck inicial, criando as cópias que faltarem
        const taken = new Set();
        save.deck = this.starter.map((id) => {
          const u = instList(save, id).find((x) => !taken.has(x.uid))?.uid || addInst(save, id);
          taken.add(u);
          return u;
        });
        rebuildDerived(save);
      }
    }
    if (!save.field && (changed || fieldsInDeck.length)) save.field = autoPickField(this.deckIds(), save.collection, byId, (id) => this.fieldInfo(id).level);
    this.syncActiveDeck();
  }

  /** ids das cartas do deck ativo (ou de uma lista de uids). */
  deckIds(uids = this.save.deck) {
    return deckIdsOf(this.save, uids);
  }

  /** Cópia `uid` (instância) ou null. */
  inst(uid) {
    return instOf(this.save, uid);
  }

  /** Cópias de `id`, as melhores primeiro. */
  copiesOf(id) {
    return bestFirst(instList(this.save, id), this.cardDb.byId);
  }

  /** Melhor cópia de `id` (o que o Inspetor abre quando ninguém escolheu uma). */
  bestCopy(id) {
    return this.copiesOf(id)[0] || null;
  }

  /** Coleção mudou por fora do inventário (ou dentro dele): refaz collection/stars/foil. */
  syncInventory() {
    rebuildDerived(this.save);
  }

  /**
   * Coerência da campanha: secretos cujas condições já valem são revelados (em silêncio no boot)
   * e o desafio atual precisa estar aberto (senão vai para o próximo da escada).
   */
  normalizeProgress(silent = false) {
    const s = this.save;
    const fresh = pendingReveals(s);
    for (const slug of fresh) s.revealed[slug] = Date.now();
    if (!isOpen(s, s.challenge)) s.challenge = nextChallenge(s) || challengeKey(BASE_DUELISTS[0].slug, 1);
    if (!silent) for (const [i, slug] of fresh.entries()) setTimeout(() => this.ui.secretRevealed(slug), t(2600 + i * 2200));
    return fresh;
  }

  hideLoading() {
    const ov = document.getElementById("loading-overlay");
    ov.classList.add("done");
    setTimeout(() => ov.classList.add("hidden"), 450);
  }

  // ==================== DUELO ====================

  startMatch() {
    this.clock.clear();
    this.ui.clearLog();
    const delay = this.engine.startMatch(this.save.challenge, this.deckIds(), this.playerField(), this.equippedRelics(), this.playerMods());
    this.arena.sync(this.engine.state);
    this.ui.renderPowerStrip();
    if (!this.paused) this.clock.start(delay);
  }

  // ==================== PODER DO DECK ====================

  /** Poder do rival do desafio (cache por chave em cardData). */
  foePower(key) {
    return challengePower(key, this.cardDb);
  }

  /** Poder do seu deck salvo (Estrelas e Equipamentos incluídos); recalcula só se deck/estrelas/equip mudaram. */
  myPower() {
    const s = this.save;
    const sig = JSON.stringify(s.deck.map((u) => s.cards[u]));
    if (this.powerSig !== sig) {
      this.powerSig = sig;
      this.powerMine = playerPower(s, this.cardDb);
    }
    return this.powerMine;
  }

  /** Deck, Estrelas ou Equipamentos mudaram: atualiza a faixa da arena, a campanha e o editor (nunca por tick). */
  refreshPower() {
    if (!this.ui) return;
    this.ui.renderPowerStrip();
    if (this.ui.activeTab === "duel") this.ui.renderCampaign();
    this.collection?.renderPower?.();
  }

  // ==================== ESTRELAS / CÓPIAS ====================

  /** Cópias do deck no formato do motor: { id: [{ star, foil, gear }] } (cada cópia com o que é dela). */
  playerMods() {
    return { copies: deckCopies(this.save) };
  }

  // ==================== EQUIPAMENTOS DE INVENTÁRIO (por cópia) ====================

  gearSlots(uid) {
    return gearSlotsOf(this.inst(uid));
  }

  gearOf(uid) {
    return this.inst(uid)?.gear || [];
  }

  /** cópias do Equipamento ainda não presas em monstro */
  gearFree(eqId) {
    return Math.max(0, (this.save.collection[eqId] || 0) - (equipUsed(this.save)[eqId] || 0));
  }

  gearBonusOf(uid) {
    const x = this.inst(uid);
    return x ? gearTotal(x.gear, this.cardDb.byId.get(x.id), this.cardDb.byId) : { atk: 0, hp: 0 };
  }

  equipGear(uid, eqId) {
    const x = this.inst(uid);
    const mon = x && this.cardDb.byId.get(x.id);
    const eq = this.cardDb.byId.get(eqId);
    if (!mon?.isMonster || !eq?.isGear) return { ok: false, reason: "Só Equipamentos em monstros." };
    const slots = this.gearSlots(uid);
    if (x.gear.length >= slots) return { ok: false, reason: `Sem slot livre (${x.gear.length}/${slots}). 2 estrelas dão 2 slots, 4 dão 3.` };
    if (this.gearFree(eqId) <= 0) return { ok: false, reason: "Todas as cópias deste Equipamento já estão equipadas." };
    x.gear = [...x.gear, eqId];
    this.persist();
    this.refreshPower();
    return { ok: true };
  }

  unequipGear(uid, index) {
    const x = this.inst(uid);
    if (!x || index < 0 || index >= x.gear.length) return { ok: false };
    const list = [...x.gear];
    const [eqId] = list.splice(index, 1);
    x.gear = list;
    this.persist();
    this.refreshPower();
    return { ok: true, eqId };
  }

  /** Redistribui os Equipamentos livres (e os das cópias do deck) pelas cópias do deck salvo. */
  autoEquip(uids = this.save.deck) {
    const n = autoGearInsts(this.save, uids, this.cardDb.byId);
    this.save.gearInit = true;
    this.persist();
    this.refreshPower();
    return n;
  }

  /** Coerência do save: nunca mais equipamentos presos do que cópias, nem acima dos slots da cópia. */
  normalizeGear() {
    normalizeGearInsts(this.save, this.cardDb.byId);
    if (!this.save.gearInit) this.autoEquip();
  }

  /** Cópias que a Forja/Campo podem gastar: as livres, mas a última cópia nunca é consumida. */
  fusibleCopies(id) {
    return Math.max(0, Math.min(this.spareCopies(id), (this.save.collection[id] || 0) - 1));
  }

  /** Imagem da carta com as estrelas (nível interno `level`; padrão = a melhor cópia). Só monstros têm estrelas. */
  cardImg(c, level = null, foil = false) {
    return cardImage(c, c.isMonster ? starCount(level ?? this.starLevel(c.id)) : 0, foil && c.isMonster);
  }

  /** Imagem de uma cópia específica (estrela e foil dela). */
  instImg(uid) {
    const x = this.inst(uid);
    const c = x && this.cardDb.byId.get(x.id);
    return c ? this.cardImg(c, x.star, x.foil) : "";
  }

  /** Níveis internos das cópias com estrela de `id` (maior primeiro). */
  starLevels(id) {
    return starLevelsOf(this.save.stars, id);
  }

  /** Nível da MELHOR cópia (slots de equipamento, miniaturas, tags). */
  starLevel(id) {
    return this.starLevels(id)[0] || 1;
  }

  /** { nível: quantidade } de todas as cópias de `id`. */
  levelCounts(id) {
    const out = {};
    for (const x of instList(this.save, id)) if (!x.foil) out[x.star] = (out[x.star] || 0) + 1; // foil é contado à parte
    return out;
  }

  /**
   * Painel de Fragmentos por carta (só monstros com cópia ou fragmentos). Lógica em `js/shards.js`.
   * @returns {Array<{id:string, shards:number, disenchantable:number, levels:Object<number,number>,
   *   steps:Array<{level:number, next:number, copies:number, shards:number, dp:number, ok:boolean, reason:?string}>}>}
   *   `shards` = fragmentos da carta que você tem; `disenchantable` = cópias ★0 não-foil livres agora;
   *   `levels` = { nível interno: cópias }; `steps` = degraus possíveis (uma cópia de `level` → `next`) com custo e `ok`.
   */
  shardOptions() {
    return shardOptionsOf(this.save, this.cardDb.byId);
  }

  /** Fragmentos da carta `id` (`save.shards[id]`). */
  shardsOf(id) {
    return shardCount(this.save.shards, id);
  }

  /**
   * Desmancha `qty` cópias ★0 não-foil livres de `id` (fora do deck salvo/Campo; a última cópia fica) → +1 fragmento cada.
   * @param {string} id
   * @param {number} [qty=1]
   * @returns {{ok:boolean, reason?:string, gained:number, shards:number, max:number}}
   */
  disenchant(id, qty = 1) {
    const card = this.cardDb.byId.get(id);
    const res = disenchantApply(this.save, card, qty, this.cardDb.byId);
    if (res.ok) this.afterShardChange();
    return res;
  }

  /**
   * Sobe UMA cópia de `id` de nível interno `level` para `level+1` gastando fragmentos da carta + DP (a cópia não some).
   * `uid` escolhe a cópia; sem ele vai a melhor cópia daquele nível (a que tem mais equipamento / está no deck).
   * @param {string} id
   * @param {number} level nível interno atual da cópia (1 = ★0 … 5)
   * @param {string} [uid]
   * @returns {{ok:boolean, reason?:string, next?:number, shards?:number, dp?:number, left?:number, uid?:string}}
   *   em sucesso: `shards`/`dp` = custo pago, `left` = fragmentos que sobraram, `uid` = a cópia que subiu.
   */
  starUp(id, level, uid = null) {
    const card = this.cardDb.byId.get(id);
    const res = starUpApply(this.save, card, level, uid, this.cardDb.byId);
    if (res.ok) this.afterShardChange();
    return res;
  }

  afterShardChange() {
    this.syncInventory();
    this.persist();
    this.ui.renderHud();
    this.refreshPower();
  }

  // ==================== RELÍQUIAS ====================

  relicSlots() {
    return relicSlotsFor(this.save.beaten);
  }

  equippedRelics() {
    const r = this.save.relics;
    return r.equipped.slice(0, this.relicSlots()).map((id) => ({ id, level: r.owned[id] || 1 }));
  }

  /**
   * Recompensas de uma vitória: relíquia da 1ª vitória no desafio (RELIC_REWARDS), Fragmentos pela
   * dificuldade e, na 1ª vitória de um nível ≥ 2, o bônus de DP/Fragmentos de LEVEL_FIRST_CLEAR.
   */
  grantChallengeRewards(key, firstClear, reward) {
    const r = this.save.relics;
    const msgs = [];
    const id = RELIC_REWARDS[key];
    if (id && !r.owned[id]) {
      r.owned[id] = 1;
      if (r.equipped.length < this.relicSlots()) r.equipped.push(id);
      msgs.push({ relic: id });
    }
    let frags = fragmentsForWin(difficultyOf(key));
    let bonusDp = 0;
    if (firstClear) {
      const fc = LEVEL_FIRST_CLEAR[parseKey(key)?.level || MAX_LEVEL] || {};
      bonusDp = Math.round((fc.dpMult || 0) * reward);
      frags += fc.fragments || 0;
    }
    if (frags) r.fragments += frags;
    return { msgs, frags, bonusDp };
  }

  /** Clique na campanha: troca de desafio na hora (a arena nunca desmonta). */
  challenge(key) {
    if (!isOpen(this.save, key)) return;
    sound.playUiClick();
    this.save.challenge = key;
    this.lossRun = { key, n: 0 };
    this.persist();
    this.arena.clearBoard();
    this.startMatch();
    this.ui.followDuel();
  }

  onEngineEvent(ev, state) {
    // aba oculta: o duelo segue, mas sem enfileirar animações que tocariam todas ao voltar
    if (ev.type === "match_end" && !ev.won) this.applyLossPenalty(ev);
    if (ev.type === "match_end" && ev.won) this.grantDrops(ev); // antes da arena ler: o banner mostra as cartas
    // match_start passa sempre: é ele que põe nome/retrato/fundo do rival (senão, aberto em 2º plano, o cabeçalho ficava no padrão)
    if (document.hidden && ev.type !== "match_start") this.staleArena = true;
    else this.arena.handle(ev, state);
    this.ui.log(ev);
    if (ev.type === "match_end") this.onMatchResult(ev);
  }

  /** Sorteia a tabela de drop do desafio vencido (data/duelists.json) e põe as cartas na coleção. */
  grantDrops(ev) {
    const cards = rollDrops(ev.wave).map((id) => this.cardDb.byId.get(id)).filter(Boolean);
    ev.drops = cards.length ? this.addCards(cards).map((r) => ({ ...r.card, isNew: r.isNew, foil: r.foil })) : [];
    if (!ev.drops.length) return;
    const bag = (this.save.dropBag ||= { since: Date.now(), cards: {} });
    for (const c of ev.drops) bag.cards[c.id] = (bag.cards[c.id] || 0) + 1;
    this.ui.renderBag?.();
    const best = ev.drops.reduce((a, b) => (b.rarityInfo.order > a.rarityInfo.order ? b : a));
    setTimeout(() => sound.playDrop?.(best.rarity), t(1700));
    for (const c of ev.drops.filter((x) => x.rarityInfo.order >= RARITY.legend.order)) setTimeout(() => this.ui.toast(`Drop raro: ${c.name}!`, "good"), t(2400));
  }

  /** Derrota custa DP (20% do prêmio da fase, mín. 10, nunca abaixo de 0). Sobrescreve o valor do motor antes da arena ler. */
  applyLossPenalty(ev) {
    const info = getDuelistInfo(ev.wave);
    const penalty = Math.min(this.save.dp, lossPenalty(info.reward));
    ev.earnedDp = -penalty;
    ev.text = `💀 Derrota contra ${info.name} (${info.label}). ${penalty ? `-${penalty} DP.` : "Sem DP para perder."}`;
  }

  recordChallenge(key, won) {
    const rec = (this.save.challengeRecord[key] ||= { w: 0, l: 0, recent: [] });
    if (won) rec.w++;
    else rec.l++;
    rec.recent.push(won ? 1 : 0);
    if (rec.recent.length > RECENT_MAX) rec.recent.splice(0, rec.recent.length - RECENT_MAX);
  }

  onMatchResult(ev) {
    const s = this.save;
    const slotsBefore = this.relicSlots();
    s.dp = Math.max(0, s.dp + ev.earnedDp);
    const key = ev.wave; // chave do desafio
    const info = getDuelistInfo(key);
    this.recordChallenge(key, ev.won);
    if (!this.lossRun || this.lossRun.key !== key) this.lossRun = { key, n: 0 };
    this.lossRun.n = ev.won ? 0 : this.lossRun.n + 1;
    if (!ev.won && this.lossRun.n === 3) {
      setTimeout(() => this.ui.toast(`Você perdeu 3 vezes seguidas para ${info.name} (${info.label}) — considere trocar de oponente`, "bad"), t(2400));
    }
    s.stats.kills += ev.stats?.player?.kills || 0;
    if (ev.won) {
      s.totalWins++;
      s.winStreak++;
      s.bestStreak = Math.max(s.bestStreak, s.winStreak);
      const firstClear = !s.beaten[key];
      const openBefore = new Set(frontier(s));
      if (firstClear) s.beaten[key] = Date.now();
      const reward = this.grantChallengeRewards(key, firstClear, info.reward);
      if (reward.bonusDp) s.dp += reward.bonusDp;
      if (firstClear) {
        // desafios que abriram agora (próximo nível, duelistas da faixa de dificuldade, Infinito)
        const opened = frontier(s).filter((k) => !openBefore.has(k) && k !== key);
        const lv = parseKey(key)?.level;
        if (reward.bonusDp) setTimeout(() => this.ui.toast(`1ª vitória no ${info.label}: +${formatNum(reward.bonusDp)} DP de bônus!`, "good"), t(2000));
        opened.slice(0, 3).forEach((k, i) => setTimeout(() => this.ui.challengeUnlocked(k), t(1600 + i * 1500)));
        if (lv === MAX_LEVEL && !parseKey(key)?.infinite) sound.playLevelUnlock?.();
      }
      // sem auto-avançar (decisão do criador): o jogador escolhe o próximo rival na aba Duelo
      const slotsNow = this.relicSlots();
      for (const m of reward.msgs) setTimeout(() => this.ui.relicUnlocked(RELICS[m.relic]), t(2200));
      if (slotsNow > slotsBefore && !reward.msgs.length) setTimeout(() => this.ui.toast(`Novo slot de Relíquia liberado (${slotsNow}/3)!`, "good"), t(2200));
      if (reward.frags) setTimeout(() => this.ui.toast(`+${reward.frags} Fragmento(s) do Milênio`, "good"), t(1800));
      this.relics?.render();
    } else {
      s.totalLosses++;
      s.winStreak = 0;
    }
    // secretos por vitórias/sequência/monstros destruídos/desafio vencido
    this.normalizeProgress(false);
    this.persist();
    this.achievements.refresh();
    // moedas saem da arena quando o banner aparece
    setTimeout(() => {
      if (ev.earnedDp > 0) this.ui.coinsToHud(document.getElementById("match-banner"), ev.earnedDp);
      else {
        this.ui.dpLoss(-ev.earnedDp);
        this.ui.renderHud();
      }
      this.ui.renderCampaign();
      this.boosters.updateDot();
      if (this.ui.activeTab === "shop") this.boosters.render();
    }, t(900));
  }

  setSpeed(speed, silent = false) {
    if (![1, 2, 4].includes(speed)) return;
    this.save.speed = speed;
    this.clock.setSpeed(speed);
    setSpeed(speed);
    if (!silent) {
      sound.playUiClick();
      this.persist();
    }
    this.ui.renderControls();
  }

  togglePause() {
    this.paused = this.clock.togglePause();
    const g = window.gsap;
    if (g) g.globalTimeline.paused(this.paused);
    document.body.classList.toggle("is-paused", this.paused);
    sound.playUiClick();
    this.ui.renderControls();
  }

  // ==================== ECONOMIA ====================

  spendDp(cost) {
    if (this.save.dp < cost) return false;
    this.save.dp -= cost;
    this.ui.renderHud();
    this.boosters.updateDot();
    return true;
  }

  addDp(delta) {
    this.save.dp = Math.max(0, this.save.dp + delta);
    this.ui.renderHud();
  }

  /** Coloca cartas na coleção: cada uma vira uma cópia nova (★0; foil com 1 em 2.000). */
  addCards(cards) {
    const col = this.save.collection;
    const rolls = [];
    const out = cards.map((card) => {
      const owned = col[card.id] || 0;
      const foil = card.isMonster && Math.random() < FOIL.dropRate; // 1 em 2.000: a cópia que caiu é foil
      const uid = addInst(this.save, card.id, { foil });
      col[card.id] = owned + 1;
      if (owned === 0) this.save.seen[card.id] = false;
      const roll = card.isField ? this.rollFieldAffix(card) : null;
      if (roll) rolls.push(roll);
      return { card, uid, isNew: owned === 0, fieldRoll: roll, foil };
    });
    this.syncInventory();
    out.filter((r) => r.foil).forEach((r, i) => {
      setTimeout(() => {
        this.ui.toast(`✨ FOIL! ${r.card.name} veio brilhando`, "good");
        sound.playFoil?.();
      }, 1400 + i * 1200);
    });
    // efeitos sorteados: avisa depois da revelação do booster
    rolls.forEach((r, i) => setTimeout(() => this.ui.toast(r.text, r.kept ? "good" : undefined), 2600 + i * 1400));
    if (rolls.some((r) => r.kept)) setTimeout(() => sound.playFieldRoll?.(), 2600);
    return out;
  }

  // ==================== CAMPOS (nível + efeito sorteado) ====================

  fieldInfo(id) {
    return this.save.fields?.[id] || { level: 1, affix: null };
  }

  /** Cada campo que cai sorteia um efeito; fica o melhor entre o atual e o novo. */
  rollFieldAffix(card) {
    if (!FIELD_DEFS[card.id]) return null;
    const cur = this.fieldInfo(card.id);
    const affix = rollAffix();
    const kept = affixScore(affix) > affixScore(cur.affix);
    if (kept) (this.save.fields ||= {})[card.id] = { ...cur, affix };
    const tier = tierInfo(affix.tier).label;
    return {
      affix,
      kept,
      text: kept
        ? `🌍 ${card.name}: efeito ${tier} — ${affixLabel(affix)}${cur.affix ? " (substituiu o anterior)" : ""}`
        : `🌍 ${card.name}: sorteou ${tier} (${affixLabel(affix)}), mas o atual é melhor. A cópia fica para subir o nível.`,
    };
  }

  /** O que falta para subir o nível do campo: { ok, reason, copies, dp, next } */
  fieldCheck(id) {
    if (!FIELD_DEFS[id]) return { ok: false, reason: "Não é Magia de Campo." };
    const cur = this.fieldInfo(id).level;
    if (cur >= FIELD_RULES.maxLevel) return { ok: false, reason: `Nível máximo (Nv${FIELD_RULES.maxLevel}).`, next: null };
    const next = cur + 1;
    const copies = FIELD_RULES.upgradeCopies(next);
    const dp = FIELD_RULES.upgradeDp(next);
    const spare = this.fusibleCopies(id);
    const have = { spare, dp: this.save.dp };
    if (spare < copies) return { ok: false, reason: `Faltam ${copies - spare} cópia(s) extra(s).`, copies, dp, next, have, mult: levelMult(next) };
    if (this.save.dp < dp) return { ok: false, reason: `Faltam ${formatNum(dp - this.save.dp)} DP.`, copies, dp, next, have, mult: levelMult(next) };
    return { ok: true, copies, dp, next, have, mult: levelMult(next) };
  }

  upgradeField(id) {
    const chk = this.fieldCheck(id);
    if (!chk.ok) return chk;
    const s = this.save;
    for (const x of worstFirst(freeInsts(s, id, this.cardDb.byId), this.cardDb.byId).slice(0, chk.copies)) delete s.cards[x.uid];
    this.syncInventory();
    s.dp -= chk.dp;
    (s.fields ||= {})[id] = { ...this.fieldInfo(id), level: chk.next };
    this.persist();
    this.ui.renderHud();
    return chk;
  }

  /** Campo equipado no formato do motor. */
  playerField() {
    const id = this.save.field;
    return id ? { id, ...this.fieldInfo(id) } : null;
  }

  computeOffline() {
    const s = this.save;
    const minutes = Math.min(OFFLINE_CAP_MIN, Math.floor((Date.now() - s.lastSeen) / 60000));
    if (minutes < OFFLINE_MIN_MIN || s.totalWins === 0) return null;
    // vale a fase em que o jogador DEIXOU o jogo, não a maior vencida
    const key = s.challenge;
    const reward = getDuelistInfo(key).reward;
    const { rate, wins, games, estimated } = challengeWinRate(s.challengeRecord, key, s.beaten);
    const dp = offlineTotal(minutes, reward, rate);
    return dp > 0 || rate < LOW_RATE ? { minutes, dp, key, rate, wins, games, estimated } : null;
  }

  collectOffline(offline, fromEl) {
    this.save.dp += offline.dp;
    this.persist();
    if (offline.dp > 0) this.ui.coinsToHud(fromEl, offline.dp);
    this.boosters.updateDot();
  }

  onCollectionChanged() {
    // condições de secretos por cartas/Fichário/boosters podem ter sido cumpridas
    if (this.normalizeProgress(false).length) {
      this.persist();
      this.ui.renderCampaign();
    }
    this.ui.renderHud();
    this.collection.refresh(this.ui.activeTab);
    if (this.ui.activeTab === "shop") this.boosters.render();
    this.achievements.refresh();
  }

  /** Os vários decks: o ativo (`save.activeDeck`) espelha `save.deck`/`save.field`, que são o que o motor usa. */
  syncActiveDeck() {
    const s = this.save;
    if (!Array.isArray(s.decks) || !s.decks.length) s.decks = [{ name: "Deck 1", uids: [...s.deck], field: s.field || null }];
    s.activeDeck = Math.min(Math.max(0, s.activeDeck | 0), s.decks.length - 1);
    const a = s.decks[s.activeDeck];
    if (a.uids.length === 30 || !a.uids.length) a.uids = [...s.deck];
    a.field = s.field || null;
  }

  onDeckCommitted() {
    this.refreshPower();
    this.ui.toast("Deck salvo. Ele entra no próximo duelo.", "good");
  }

  updateNewBadge() {
    this.ui.updateNewBadge();
  }

  persist() {
    this.pruneDecks();
    persistSave(this.save);
    this.cloud?.markDirty();
  }

  /** Só o localStorage (a nuvem decide quando subir). */
  persistLocal() {
    persistSave(this.save);
  }

  /** Decks salvos nunca apontam para cópias que saíram da coleção (Mercado, Forja, Campo). */
  pruneDecks() {
    const s = this.save;
    s.deck = s.deck.filter((u) => s.cards[u]);
    for (const d of s.decks || []) d.uids = d.uids.filter((u) => s.cards[u]);
  }

  /** Cópias livres de `id` (fora de todo deck, do slot de Campo e, se for Equipamento, das presas em monstros). */
  freeCopies(id) {
    return freeInsts(this.save, id, this.cardDb.byId);
  }

  /** Quantas cópias de `id` podem ir ao mercado (as livres). */
  spareCopies(id) {
    return this.freeCopies(id).length;
  }

  /** A cópia está em algum deck? */
  inAnyDeck(uid) {
    return deckUidSet(this.save).has(uid);
  }

  /** Save que veio da nuvem substitui o local; recarrega para todo módulo partir do mesmo estado. */
  adoptCloudSave(data, message) {
    this.save = sanitizeExternalSave(data, this.validIds, this.starter, this.monsterIds);
    this.normalizeDeckAndField();
    this.normalizeGear();
    persistSave(this.save);
    this.ui.toast(`${message} Recarregando…`, "good");
    setTimeout(() => location.reload(), 900);
  }

  /** Alguém comprou cartas suas enquanto você jogava ou estava fora. */
  onMarketSales(items, dp) {
    this.save.stats.sold = (this.save.stats.sold || 0) + items.length;
    this.persistLocal();
    sound.playMarketSold();
    this.achievements.refresh();
    for (const it of items.slice(0, 4)) {
      const name = this.cardDb.byId.get(String(it.card_id))?.name || "carta";
      this.ui.toast(`💰 ${it.from || "Alguém"} comprou ${name} por ${formatNum(it.dp)} DP.`, "good");
    }
    if (items.length > 4) this.ui.toast(`…e mais ${items.length - 4} venda(s).`, "good");
    this.ui.coinsToHud(document.getElementById("toasts"), dp);
    if (this.ui.activeTab === "market") this.market.load();
  }

  toast(text, kind) {
    this.ui.toast(text, kind);
  }

  reducedMotion() {
    return juice.reduced;
  }

  // ==================== CONFIGURAÇÕES ====================

  toggleSetting(key) {
    this.setSetting(key, !this.save.settings[key]);
  }

  setSetting(key, value) {
    this.save.settings[key] = value;
    this.applySettings();
    this.persist();
    if (key !== "sfxMuted" || !value) sound.playUiClick();
  }

  applySettings() {
    const st = this.save.settings;
    sound.configure({ sfxMuted: st.sfxMuted, musicMuted: st.musicMuted });
    if (st.musicMuted) sound.stopMusic();
    else if (this.audioUnlocked) sound.startMusic();
    document.body.classList.add("lcd"); // filtro LCD (GBA SP) é obrigatório
    const systemReduced = Boolean(this.motionQuery?.matches);
    juice.reduced = st.motion === "reduced" || (st.motion === "auto" && systemReduced);
    document.body.classList.toggle("motion-reduced", st.motion === "reduced");
    document.body.classList.toggle("motion-full", st.motion === "full");
    this.ui?.renderControls();
  }

  /** Navegadores só liberam áudio após um gesto do usuário. */
  unlockAudioOnGesture() {
    const unlock = () => {
      if (this.audioUnlocked) return;
      this.audioUnlocked = true;
      sound.ensureContext();
      if (!this.save.settings.musicMuted) sound.startMusic();
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
  }

  // ==================== SAVE ====================

  importSave(code) {
    this.save = importSaveFromBase64(code, this.validIds, this.starter, this.monsterIds);
    this.normalizeDeckAndField();
    this.normalizeGear();
    this.ui.toast("Save carregado. Reiniciando…", "good");
    setTimeout(() => location.reload(), 600);
  }

  resetSave() {
    this.save = resetStoredSave(this.starter);
    this.normalizeDeckAndField();
    this.normalizeGear();
    location.reload();
  }
}

const app = new SacredCardsIdleApp();
window.sacredApp = app; // alça para depuração/testes no console (ex.: sacredApp.addCards([...]))
// os módulos têm top-level await (js/dataStore.js): quando chegamos aqui o DOMContentLoaded pode já ter passado
if (document.readyState === "loading") window.addEventListener("DOMContentLoaded", () => app.init());
else app.init();
