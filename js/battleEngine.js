/**
 * Motor do Auto-Battler 3v3 (Idle) estilo Yu-Gi-Oh! The Sacred Cards.
 *
 * Sistema de Efeitos Base (Keywords) implementado:
 * - Perfurante X (piercing): ao derrotar inimigo, descarta X cartas do deck rival
 * - Toque Mortífero (deathtouch): ao causar dano de combate, destrói o alvo
 * - Sobrevida (sturdy): ao levar golpe letal com HP > 1, fica com 1 HP; com 1 HP morre
 * - Reflexo X% (reflect): devolve X% do dano sofrido ao atacante
 * - Fúria +X (fury): ganha +X ATK por turno ("turn") ou ao abater ("kill")
 * - Dreno X% (lifesteal): cura X% do dano causado no próprio HP
 * - Recrutar (recruit): ao morrer, busca o monstro mais forte do Tipo específico no deck
 *   e o coloca no seu lugar no próximo turno
 * - Ataque Direto (direct_strike): tira 1 carta do deck rival (não dá dano ao monstro oposto,
 *   mas sofre o ataque dele normalmente)
 * - Aura (aura): buffa aliados do mesmo Elemento/Tipo enquanto vivo
 * - Anula Armadilhas (negate_traps) / Imune (spellproof)
 * - Poder Sombrio (grave_power) / Caça-Dragão (dragon_slayer) / Mestre Equip. (equip_master)
 */

import { hasElementalAdvantage, getWaveConfig, TYPE_PT } from "./cardData.js";

function shuffle(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export class BattleEngine {
  constructor(cardDb, getPlayerDeckIds, onMatchResult, onEvent) {
    this.cardDb = cardDb;
    this.getPlayerDeckIds = getPlayerDeckIds;
    this.onMatchResult = onMatchResult;
    this.onEvent = onEvent;

    this.paused = false;
    this.speed = 1;
    this.timerId = null;
    this.state = null;
  }

  startMatch(waveNumber) {
    const waveCfg = getWaveConfig(waveNumber, this.cardDb.list);
    const playerDeckIds = this.getPlayerDeckIds();

    this.state = {
      wave: waveCfg.wave,
      opponentName: waveCfg.name,
      rewardDp: waveCfg.reward,
      infiniteBonus: waveCfg.infiniteBonus,
      turn: 1,
      step: "TURN_BEGIN",
      phaseLabel: "COMPRA",
      activeLane: null,
      result: null,
      player: {
        deck: shuffle(playerDeckIds),
        zones: [null, null, null],
        pendingRecruit: [null, null, null],
        laneBuffs: [0, 0, 0],
        laneEquips: [[], [], []],
        graveyard: 0,
        graveyardMonsters: [],
        synergyType: null,
        synergyTypePt: null,
      },
      enemy: {
        deck: shuffle(waveCfg.deckIds),
        zones: [null, null, null],
        pendingRecruit: [null, null, null],
        laneBuffs: [0, 0, 0],
        laneEquips: [[], [], []],
        graveyard: 0,
        graveyardMonsters: [],
        synergyType: null,
        synergyTypePt: null,
      },
    };

    this.emit({
      type: "match_start",
      text: `⚔️ Novo duelo: Fase ${waveCfg.wave} contra ${waveCfg.name} (+${waveCfg.reward} DP)!`,
    });

    this.scheduleNextTick(520);
  }

  setSpeed(speed) {
    this.speed = speed;
    if (!this.paused && this.state) {
      this.scheduleNextTick(220);
    }
  }

  togglePause() {
    this.paused = !this.paused;
    if (this.paused) {
      if (this.timerId) {
        clearTimeout(this.timerId);
        this.timerId = null;
      }
    } else if (this.state) {
      this.scheduleNextTick(180);
    }
    return this.paused;
  }

  scheduleNextTick(baseMs) {
    if (this.timerId) clearTimeout(this.timerId);
    if (this.paused) return;
    const delay = Math.max(85, Math.round(baseMs / this.speed));
    this.timerId = setTimeout(() => this.tick(), delay);
  }

  emit(event) {
    if (this.onEvent) this.onEvent(event, this.state);
  }

  // ==================== HELPERS DE KEYWORDS ====================

  getEffects(mon) {
    return mon?.card?.effects || [];
  }

  hasEffect(mon, type) {
    return this.getEffects(mon).some((e) => e.type === type);
  }

  getEffect(mon, type) {
    return this.getEffects(mon).find((e) => e.type === type) || null;
  }

  createMonsterInstance(sideKey, card, bonusAtk = 0, bonusHp = 0, equips = []) {
    return {
      sideKey,
      card,
      baseAtk: card.atk,
      bonusAtk,
      baseMaxHp: card.hp + bonusHp,
      damageTaken: 0,
      hasSynergy: false,
      equips: [...equips],
    };
  }

  getStats(mon) {
    const synBonus = mon.hasSynergy ? 200 : 0;
    let auraAtk = 0;
    let auraHp = 0;
    let dynamicAtk = 0;

    if (this.state && mon.sideKey) {
      const ownSide = this.state[mon.sideKey];
      const oppSide = this.state[mon.sideKey === "player" ? "enemy" : "player"];

      // 🌟 Auras ativas de monstros aliados em campo
      for (const ally of ownSide.zones) {
        if (!ally) continue;
        for (const eff of this.getEffects(ally)) {
          if (eff.type !== "aura") continue;
          const matchEl = eff.targetElement && mon.card.element === eff.targetElement;
          const matchType = eff.targetType && mon.card.monsterType === eff.targetType;
          if (matchEl || matchType) {
            auraAtk += eff.atk || 0;
            auraHp += eff.hp || 0;
          }
        }
      }

      // ⚰️ Poder Sombrio / 🐉 Caça-Dragão
      for (const eff of this.getEffects(mon)) {
        if (eff.type === "grave_power") {
          const cnt = eff.filterType
            ? ownSide.graveyardMonsters.filter((c) => c.monsterType === eff.filterType).length
            : ownSide.graveyardMonsters.length;
          dynamicAtk += cnt * (eff.value || 100);
        } else if (eff.type === "dragon_slayer") {
          const fieldDragons = oppSide.zones.filter((z) => z && z.card.monsterType === "Dragon").length;
          const gyDragons = oppSide.graveyardMonsters.filter((c) => c.monsterType === "Dragon").length;
          dynamicAtk += (fieldDragons + gyDragons) * (eff.value || 500);
        }
      }
    }

    const atk = Math.max(100, mon.baseAtk + mon.bonusAtk + synBonus + auraAtk + dynamicAtk);
    const maxHp = Math.max(100, mon.baseMaxHp + synBonus + auraHp);
    const hp = Math.max(0, maxHp - mon.damageTaken);
    return { atk, maxHp, hp };
  }

  /**
   * Aplica dano em um monstro respeitando Sobrevida (1 HP) e Toque Mortífero.
   */
  applyDamage(mon, rawDmg, { deathtouch = false } = {}) {
    if (!mon || rawDmg <= 0) {
      return { appliedDmg: 0, survivedSturdy: false, killedByDeathtouch: false, died: false };
    }
    const { hp: hpBefore, maxHp } = this.getStats(mon);
    if (hpBefore <= 0) {
      return { appliedDmg: 0, survivedSturdy: false, killedByDeathtouch: false, died: true };
    }

    const isLethal = rawDmg >= hpBefore || Boolean(deathtouch);

    // 🛡️ SOBREVIDA: se estava com HP > 1 e levaria golpe letal, resiste com 1 HP!
    if (isLethal && this.hasEffect(mon, "sturdy") && hpBefore > 1) {
      mon.damageTaken = maxHp - 1;
      return {
        appliedDmg: hpBefore - 1,
        survivedSturdy: true,
        killedByDeathtouch: false,
        died: false,
      };
    }

    // ☠️ TOQUE MORTÍFERO: qualquer dano mata imediatamente (quando não bloqueado por Sobrevida)
    if (deathtouch && rawDmg < hpBefore) {
      mon.damageTaken = maxHp;
      return {
        appliedDmg: rawDmg,
        survivedSturdy: false,
        killedByDeathtouch: true,
        died: true,
      };
    }

    mon.damageTaken += rawDmg;
    const died = this.getStats(mon).hp <= 0;
    return {
      appliedDmg: rawDmg,
      survivedSturdy: false,
      killedByDeathtouch: false,
      died,
    };
  }

  millDeck(sideKey, count) {
    const side = this.state[sideKey];
    const milledNames = [];
    for (let i = 0; i < count && side.deck.length > 0; i++) {
      const id = side.deck.shift();
      const c = this.cardDb.byId.get(id);
      side.graveyard++;
      if (c?.isMonster) side.graveyardMonsters.push(c);
      milledNames.push(c?.name || "carta");
    }
    return milledNames;
  }

  sendMonsterToGraveyard(sideKey, lane) {
    const side = this.state[sideKey];
    const mon = side.zones[lane];
    if (!mon) return;
    side.zones[lane] = null;
    side.graveyard += 1 + (mon.equips?.length || 0);
    side.graveyardMonsters.push(mon.card);

    // 📣 RECRUTAR: ao morrer, busca o monstro mais forte do Tipo específico no deck
    // e agenda na mesma zona para o próximo turno!
    const recruitEff = this.getEffect(mon, "recruit");
    if (recruitEff && !side.pendingRecruit[lane]) {
      const targetType = recruitEff.monsterType || null;
      let bestIdx = -1;
      let bestCard = null;

      for (let i = 0; i < side.deck.length; i++) {
        const c = this.cardDb.byId.get(side.deck[i]);
        if (!c || !c.isMonster) continue;
        if (targetType && c.monsterType !== targetType) continue;
        if (!bestCard || c.power > bestCard.power) {
          bestCard = c;
          bestIdx = i;
        }
      }

      if (bestIdx !== -1 && bestCard) {
        side.deck.splice(bestIdx, 1);
        side.pendingRecruit[lane] = bestCard;
        const typePt = targetType ? (TYPE_PT[targetType] || targetType) : "Monstro";
        this.emit({
          type: "keyword_proc",
          keyword: "recruit",
          side: sideKey,
          lane,
          card: bestCard,
          popText: `📣 RECRUTOU!`,
          popClass: "float-buff",
          text: `📣 ${mon.card.name} recrutou ${bestCard.name} (${typePt} mais forte do deck) para a Zona ${lane + 1} no próximo turno!`,
        });
      }
    }
  }

  popStrongestDeadMonster(sideKey) {
    const list = this.state[sideKey].graveyardMonsters;
    if (!list.length) return null;
    let bestIdx = 0;
    for (let i = 1; i < list.length; i++) {
      if (list[i].power > list[bestIdx].power) bestIdx = i;
    }
    const [chosen] = list.splice(bestIdx, 1);
    this.state[sideKey].graveyard = Math.max(0, this.state[sideKey].graveyard - 1);
    return chosen;
  }

  recalcSynergy(sideKey) {
    const side = this.state[sideKey];
    const typeCounts = new Map();
    for (const mon of side.zones) {
      if (mon && mon.card.monsterType) {
        const t = mon.card.monsterType;
        typeCounts.set(t, (typeCounts.get(t) || 0) + 1);
      }
    }

    let bestType = null;
    let bestCount = 0;
    for (const [t, cnt] of typeCounts.entries()) {
      if (cnt >= 2 && cnt > bestCount) {
        bestType = t;
        bestCount = cnt;
      }
    }

    const prevType = side.synergyType;
    side.synergyType = bestType;
    side.synergyTypePt = bestType ? (TYPE_PT[bestType] || bestType) : null;

    const active = Boolean(bestType);
    for (const mon of side.zones) {
      if (!mon) continue;
      mon.hasSynergy = active;
      const { maxHp } = this.getStats(mon);
      if (mon.damageTaken >= maxHp && maxHp > 0) {
        mon.damageTaken = maxHp - 1;
      }
    }

    if (active && prevType !== bestType) {
      const who = sideKey === "player" ? "Você ativou" : "Oponente ativou";
      this.emit({
        type: "synergy",
        side: sideKey,
        text: `✨ ${who} Sinergia de ${side.synergyTypePt}: +200 ATK e +200 HP para o campo!`,
      });
    }
  }

  getLivingSlots(sideKey) {
    return this.state[sideKey].zones
      .map((mon, lane) => (mon ? { mon, lane } : null))
      .filter(Boolean);
  }

  pickStrongestLiving(sideKey) {
    const alive = this.getLivingSlots(sideKey);
    if (!alive.length) return null;
    alive.sort((a, b) => this.getStats(b.mon).atk - this.getStats(a.mon).atk);
    return alive[0];
  }

  // ==================== EFEITOS REAIS DE MAGIAS & ARMADILHAS ====================

  triggerSpellOrTrap(sideKey, lane, card) {
    const oppKey = sideKey === "player" ? "enemy" : "player";
    const ownSide = this.state[sideKey];
    const oppSide = this.state[oppKey];
    const who = sideKey === "player" ? "Sua" : "Do oponente:";
    const prof = card.spellProfile || { kind: "equip", atkBonus: 300, hpBonus: 150, vfx: "equip", badge: "✨ MAGIA" };
    const isTrap = card.category === "Trap";
    const extraInf = sideKey === "enemy" ? this.state.infiniteBonus : 0;

    // 🚫 JINZO (Anula Armadilhas inimigas!)
    if (isTrap) {
      const jinzo = this.getLivingSlots(oppKey).find((s) => this.hasEffect(s.mon, "negate_traps"));
      if (jinzo) {
        ownSide.graveyard++;
        this.emit({
          type: "keyword_proc",
          keyword: "negate_traps",
          side: oppKey,
          lane: jinzo.lane,
          popText: "🚫 ANULADA!",
          popClass: "float-crit",
          text: `🚫 ${jinzo.mon.card.name} ANULOU a Armadilha [${card.name}]!`,
        });
        return;
      }
    }

    let goesToGyNow = true;
    const targets = [];

    const tryHostileDamage = (targetSideKey, slot, dmg) => {
      if (this.hasEffect(slot.mon, "spellproof")) {
        targets.push({ side: targetSideKey, lane: slot.lane, text: "✨ IMUNE!", cls: "float-buff", killed: false, element: slot.mon.card.element });
        return;
      }
      const res = this.applyDamage(slot.mon, dmg);
      if (res.died) this.sendMonsterToGraveyard(targetSideKey, slot.lane);
      targets.push({
        side: targetSideKey,
        lane: slot.lane,
        text: res.survivedSturdy ? "🛡️ 1 HP!" : `-${dmg}`,
        cls: res.survivedSturdy ? "float-crit" : "float-dmg",
        killed: res.died,
        element: slot.mon.card.element,
      });
    };

    // 1) RAIGEKI
    if (prof.kind === "raigeki") {
      const enemies = this.getLivingSlots(oppKey);
      if (enemies.length > 0) {
        for (const t of enemies) tryHostileDamage(oppKey, t, prof.power);
        this.emit({
          type: "spell_cast",
          isTrap,
          side: sideKey,
          card,
          profile: prof,
          targets,
          effectBanner: `⚡ ${enemies.length} ALVO(S) ATINGIDOS!`,
          text: `⚡ ${who} RAIGEKI fulminou ${enemies.length} monstro(s) inimigo(s) com raios (-${prof.power} HP)!`,
        });
      } else {
        this.millDeck(oppKey, 1);
        this.emit({
          type: "spell_cast",
          isTrap,
          side: sideKey,
          card,
          profile: prof,
          targets: [{ side: oppKey, lane, text: "⚡ -1 DECK!", cls: "float-direct", killed: false, element: "Thunder" }],
          effectBanner: "⚡ RAIO NO DECK INIMIGO!",
          text: `⚡ ${who} RAIGEKI atingiu o campo vazio e incinerou 1 carta do deck inimigo!`,
        });
      }
    }

    // 2) DARK HOLE / TORRENTIAL TRIBUTE
    else if (prof.kind === "board_wipe") {
      for (const t of this.getLivingSlots(oppKey)) tryHostileDamage(oppKey, t, prof.enemyDmg);
      for (const t of this.getLivingSlots(sideKey)) {
        const res = this.applyDamage(t.mon, prof.allyDmg);
        if (res.died) this.sendMonsterToGraveyard(sideKey, t.lane);
        targets.push({
          side: sideKey,
          lane: t.lane,
          text: res.survivedSturdy ? "🛡️ 1 HP!" : `-${prof.allyDmg}`,
          cls: res.survivedSturdy ? "float-crit" : "float-dmg",
          killed: res.died,
          element: t.mon.card.element,
        });
      }
      this.emit({
        type: "spell_cast",
        isTrap,
        side: sideKey,
        card,
        profile: prof,
        targets,
        effectBanner: `${prof.badge} NO CAMPO!`,
        text: `🕳️ ${who} [${card.name}] devastou o campo (${targets.length} alvo(s))!`,
      });
    }

    // 3) MONSTER REBORN
    else if (prof.kind === "reborn") {
      const rebornCard = this.popStrongestDeadMonster(sideKey) || this.popStrongestDeadMonster(oppKey);
      if (rebornCard) {
        const queuedBuff = ownSide.laneBuffs[lane];
        const queuedEq = ownSide.laneEquips[lane];
        ownSide.laneBuffs[lane] = 0;
        ownSide.laneEquips[lane] = [];
        ownSide.zones[lane] = this.createMonsterInstance(
          sideKey,
          rebornCard,
          queuedBuff + extraInf + 150,
          extraInf + 150,
          queuedEq
        );
        targets.push({ side: sideKey, lane, text: "✝️ RESSUSCITADO!", cls: "float-buff", killed: false, element: rebornCard.element });
        this.emit({
          type: "spell_cast",
          isTrap,
          side: sideKey,
          card,
          profile: prof,
          rebornCard,
          targets,
          effectBanner: `✝️ ${rebornCard.name.toUpperCase()} REVIVEU!`,
          text: `✝️ ${who} [${card.name}] ressuscitou ${rebornCard.name} (ATK ${rebornCard.atk} / HP ${rebornCard.hp}) do Cemitério!`,
        });
      } else {
        ownSide.laneBuffs[lane] += 400;
        targets.push({ side: sideKey, lane, text: "✝️ +400 ATK!", cls: "float-buff", killed: false, element: "Neutral" });
        this.emit({
          type: "spell_cast",
          isTrap,
          side: sideKey,
          card,
          profile: prof,
          targets,
          effectBanner: "✝️ BÊNÇÃO NA ZONA (+400 ATK)!",
          text: `✝️ ${who} [${card.name}] (GY vazio) energizou a Zona ${lane + 1} com +400 ATK!`,
        });
      }
    }

    // 4) CHANGE OF HEART / BRAIN CONTROL
    else if (prof.kind === "mind_control") {
      const stolen = this.getLivingSlots(oppKey)
        .filter((s) => !this.hasEffect(s.mon, "spellproof"))
        .sort((a, b) => this.getStats(b.mon).atk - this.getStats(a.mon).atk)[0];
      if (stolen && ownSide.zones[lane] === null) {
        oppSide.zones[stolen.lane] = null;
        stolen.mon.sideKey = sideKey;
        ownSide.zones[lane] = stolen.mon;
        targets.push({ side: sideKey, lane, text: "💜 ROUBADO!", cls: "float-debuff", killed: false, element: stolen.mon.card.element });
        this.emit({
          type: "spell_cast",
          isTrap,
          side: sideKey,
          card,
          profile: prof,
          stolenFrom: { side: oppKey, lane: stolen.lane },
          targets,
          effectBanner: `💜 ${stolen.mon.card.name} DOMINADO!`,
          text: `💜 ${who} [${card.name}] roubou ${stolen.mon.card.name} do campo inimigo para a Zona ${lane + 1}!`,
        });
      } else {
        ownSide.laneBuffs[lane] += 400;
        targets.push({ side: sideKey, lane, text: "💜 +400 ATK", cls: "float-buff", killed: false, element: "Neutral" });
        this.emit({
          type: "spell_cast",
          isTrap,
          side: sideKey,
          card,
          profile: prof,
          targets,
          effectBanner: "💜 ENERGIA PSÍQUICA (+400 ATK)!",
          text: `💜 ${who} [${card.name}] canalizou +400 ATK na Zona ${lane + 1}!`,
        });
      }
    }

    // 5) EQUIP SPELLS (com suporte a ⚔️ Mestre Equip. / Maha Vailo!)
    else if (prof.kind === "equip") {
      const target = this.pickStrongestLiving(sideKey);
      if (target) {
        goesToGyNow = false;
        const mult = this.hasEffect(target.mon, "equip_master") ? 2 : 1;
        const atkAdd = prof.atkBonus * mult;
        const hpAdd = prof.hpBonus * mult;
        target.mon.bonusAtk += atkAdd;
        target.mon.baseMaxHp += hpAdd;
        target.mon.equips.push(card);
        targets.push({
          side: sideKey,
          lane: target.lane,
          text: `${mult === 2 ? "2x " : ""}+${atkAdd} ATK / +${hpAdd} HP`,
          cls: "float-buff",
          killed: false,
          element: target.mon.card.element,
        });
        this.emit({
          type: "spell_cast",
          isTrap,
          side: sideKey,
          card,
          profile: prof,
          equipTarget: { side: sideKey, lane: target.lane },
          targets,
          effectBanner: `🗡️ EQUIPADO EM ${target.mon.card.name.toUpperCase()}!`,
          text: `🗡️ ${who} [${card.name}] equipou ${target.mon.card.name} (+${atkAdd} ATK / +${hpAdd} HP)!`,
        });
      } else {
        goesToGyNow = false;
        ownSide.laneBuffs[lane] += prof.atkBonus;
        ownSide.laneEquips[lane].push(card);
        targets.push({ side: sideKey, lane, text: `🗡️ +${prof.atkBonus} ATK`, cls: "float-buff", killed: false, element: "Neutral" });
        this.emit({
          type: "spell_cast",
          isTrap,
          side: sideKey,
          card,
          profile: prof,
          equipTarget: { side: sideKey, lane },
          targets,
          effectBanner: `🗡️ EQUIPAMENTO PRONTO NA ZONA ${lane + 1}!`,
          text: `🗡️ ${who} [${card.name}] aguarda na Zona ${lane + 1} (+${prof.atkBonus} ATK ao próximo monstro)!`,
        });
      }
    }

    // 6) FIELD SPELLS
    else if (prof.kind === "field") {
      const allies = this.getLivingSlots(sideKey);
      if (allies.length > 0) {
        for (const a of allies) {
          a.mon.bonusAtk += prof.atkBonus;
          a.mon.baseMaxHp += prof.hpBonus;
          targets.push({ side: sideKey, lane: a.lane, text: `+${prof.atkBonus} ALL`, cls: "float-buff", killed: false, element: prof.element });
        }
      } else {
        for (let i = 0; i < 3; i++) ownSide.laneBuffs[i] += prof.atkBonus;
        targets.push({ side: sideKey, lane, text: "🌍 CAMPO ATIVO!", cls: "float-buff", killed: false, element: prof.element });
      }
      this.emit({
        type: "spell_cast",
        isTrap,
        side: sideKey,
        card,
        profile: prof,
        targets,
        effectBanner: `🌍 CAMPO ${card.name.toUpperCase()} (+${prof.atkBonus} ATK/HP)!`,
        text: `🌍 ${who} Campo [${card.name}] fortaleceu o lado aliado (+${prof.atkBonus} ATK/HP)!`,
      });
    }

    // 7) HEAL SPELLS
    else if (prof.kind === "heal") {
      const allies = this.getLivingSlots(sideKey);
      if (allies.length > 0) {
        for (const a of allies) {
          const healed = Math.min(a.mon.damageTaken, prof.heal);
          a.mon.damageTaken = Math.max(0, a.mon.damageTaken - prof.heal);
          const extraMax = healed < prof.heal ? Math.round((prof.heal - healed) * 0.4) : 0;
          if (extraMax > 0) a.mon.baseMaxHp += extraMax;
          targets.push({ side: sideKey, lane: a.lane, text: `+${healed + extraMax} HP`, cls: "float-buff", killed: false, element: "Water" });
        }
      } else {
        ownSide.laneBuffs[lane] += 250;
        targets.push({ side: sideKey, lane, text: "💚 +250 ATK", cls: "float-buff", killed: false, element: "Water" });
      }
      this.emit({
        type: "spell_cast",
        isTrap,
        side: sideKey,
        card,
        profile: prof,
        targets,
        effectBanner: `💚 CURA +${prof.heal} HP!`,
        text: `💚 ${who} [${card.name}] restaurou a energia dos monstros aliados (+${prof.heal} HP)!`,
      });
    }

    // 8) BURN / FIREBALL
    else if (prof.kind === "burn") {
      const target = this.pickStrongestLiving(oppKey);
      if (target) {
        tryHostileDamage(oppKey, target, prof.dmg);
        this.emit({
          type: "spell_cast",
          isTrap,
          side: sideKey,
          card,
          profile: prof,
          targets,
          effectBanner: `🔥 BOLA DE FOGO (-${prof.dmg} HP)!`,
          text: `🔥 ${who} [${card.name}] lançou chamas em ${target.mon.card.name}!`,
        });
      } else {
        this.millDeck(oppKey, 1);
        targets.push({ side: oppKey, lane, text: "🔥 -1 DECK!", cls: "float-direct", killed: false, element: "Fire" });
        this.emit({
          type: "spell_cast",
          isTrap,
          side: sideKey,
          card,
          profile: prof,
          targets,
          effectBanner: "🔥 QUEIMOU 1 CARTA DO DECK!",
          text: `🔥 ${who} [${card.name}] atingiu diretamente o deck inimigo (-1 carta)!`,
        });
      }
    }

    // 9) POT OF GREED / MILL
    else if (prof.kind === "mill") {
      const milled = this.millDeck(oppKey, prof.millCount || 1).length;
      const ally = this.pickStrongestLiving(sideKey);
      if (ally) {
        ally.mon.bonusAtk += 250;
        targets.push({ side: sideKey, lane: ally.lane, text: "+250 ATK", cls: "float-buff", killed: false, element: "Wind" });
      }
      targets.push({ side: oppKey, lane, text: `-${milled} CARTAS!`, cls: "float-direct", killed: false, element: "Wind" });
      this.emit({
        type: "spell_cast",
        isTrap,
        side: sideKey,
        card,
        profile: prof,
        targets,
        effectBanner: `🏺 -${milled} DECK INIMIGO & +250 ATK!`,
        text: `🏺 ${who} [${card.name}] descartou ${milled} carta(s) do deck inimigo e fortaleceu o campo!`,
      });
    }

    // 10) DEBUFF EM ÁREA
    else if (prof.kind === "debuff_all") {
      const enemies = this.getLivingSlots(oppKey);
      if (enemies.length > 0) {
        for (const e of enemies) {
          if (this.hasEffect(e.mon, "spellproof")) {
            targets.push({ side: oppKey, lane: e.lane, text: "✨ IMUNE!", cls: "float-buff", killed: false, element: e.mon.card.element });
          } else {
            e.mon.bonusAtk -= prof.debuff;
            targets.push({ side: oppKey, lane: e.lane, text: `-${prof.debuff} ATK`, cls: "float-debuff", killed: false, element: e.mon.card.element });
          }
        }
      } else {
        for (let i = 0; i < 3; i++) oppSide.laneBuffs[i] -= Math.round(prof.debuff * 0.7);
        targets.push({ side: oppKey, lane, text: `-${prof.debuff} ATK`, cls: "float-debuff", killed: false, element: "Neutral" });
      }
      this.emit({
        type: "spell_cast",
        isTrap,
        side: sideKey,
        card,
        profile: prof,
        targets,
        effectBanner: `${prof.badge} (-${prof.debuff} ATK)!`,
        text: `🕸️ ${who} [${card.name}] enfraqueceu o lado inimigo (-${prof.debuff} ATK)!`,
      });
    }

    // 11) AOE DAMAGE
    else if (prof.kind === "aoe_dmg") {
      const enemies = this.getLivingSlots(oppKey);
      if (enemies.length > 0) {
        for (const e of enemies) tryHostileDamage(oppKey, e, prof.dmg);
      } else {
        for (let i = 0; i < 3; i++) oppSide.laneBuffs[i] -= 250;
        targets.push({ side: oppKey, lane, text: "-250 ZONA", cls: "float-debuff", killed: false, element: "Wind" });
      }
      this.emit({
        type: "spell_cast",
        isTrap,
        side: sideKey,
        card,
        profile: prof,
        targets,
        effectBanner: `${prof.badge} (-${prof.dmg} HP)!`,
        text: `🌪️ ${who} [${card.name}] varreu o campo inimigo (-${prof.dmg} HP em todos)!`,
      });
    }

    // 12) RITUAL
    else if (prof.kind === "ritual") {
      const ally = this.pickStrongestLiving(sideKey);
      if (ally) {
        ally.mon.bonusAtk += prof.atkBonus;
        ally.mon.baseMaxHp += prof.hpBonus;
        targets.push({ side: sideKey, lane: ally.lane, text: `🔮 +${prof.atkBonus} ALL`, cls: "float-buff", killed: false, element: ally.mon.card.element });
        this.emit({
          type: "spell_cast",
          isTrap,
          side: sideKey,
          card,
          profile: prof,
          targets,
          effectBanner: `🔮 RITUAL EM ${ally.mon.card.name.toUpperCase()}!`,
          text: `🔮 ${who} Ritual [${card.name}] abençoou ${ally.mon.card.name} (+${prof.atkBonus} ATK/HP)!`,
        });
      } else {
        const revived = this.popStrongestDeadMonster(sideKey);
        if (revived) {
          ownSide.zones[lane] = this.createMonsterInstance(sideKey, revived, extraInf + 200, extraInf + 200);
          targets.push({ side: sideKey, lane, text: "🔮 INVOCADO!", cls: "float-buff", killed: false, element: revived.element });
          this.emit({
            type: "spell_cast",
            isTrap,
            side: sideKey,
            card,
            profile: prof,
            rebornCard: revived,
            targets,
            effectBanner: `🔮 ${revived.name.toUpperCase()} INVOCADO!`,
            text: `🔮 ${who} Ritual [${card.name}] invocou ${revived.name} do Cemitério!`,
          });
        } else {
          ownSide.laneBuffs[lane] += prof.atkBonus;
          targets.push({ side: sideKey, lane, text: `🔮 +${prof.atkBonus}`, cls: "float-buff", killed: false, element: "Neutral" });
          this.emit({
            type: "spell_cast",
            isTrap,
            side: sideKey,
            card,
            profile: prof,
            targets,
            effectBanner: `🔮 SELO RITUAL (+${prof.atkBonus} ATK)!`,
            text: `🔮 ${who} Ritual [${card.name}] preparou a Zona ${lane + 1} (+${prof.atkBonus} ATK)!`,
          });
        }
      }
    }

    // 13) ARMADILHAS
    else {
      const target = this.pickStrongestLiving(oppKey);
      if (target) {
        if (this.hasEffect(target.mon, "spellproof")) {
          targets.push({ side: oppKey, lane: target.lane, text: "✨ IMUNE!", cls: "float-buff", killed: false, element: target.mon.card.element });
        } else {
          if (prof.debuff) target.mon.bonusAtk -= prof.debuff;
          const res = prof.dmg ? this.applyDamage(target.mon, prof.dmg) : { died: false, survivedSturdy: false };
          if (res.died) this.sendMonsterToGraveyard(oppKey, target.lane);
          const popTxt = res.survivedSturdy
            ? "🛡️ 1 HP!"
            : prof.debuff
            ? `-${prof.debuff} ATK / -${prof.dmg}`
            : `💥 -${prof.dmg}`;
          targets.push({
            side: oppKey,
            lane: target.lane,
            text: popTxt,
            cls: res.survivedSturdy ? "float-crit" : prof.debuff ? "float-debuff" : "float-dmg",
            killed: res.died,
            element: target.mon.card.element,
          });
        }
        this.emit({
          type: "spell_cast",
          isTrap: true,
          side: sideKey,
          card,
          profile: prof,
          targets,
          effectBanner: `🪤 ${card.name.toUpperCase()} ATIVADA!`,
          text: `🪤 ${who} Armadilha [${card.name}] atingiu ${target.mon.card.name}!`,
        });
      } else {
        oppSide.laneBuffs[lane] -= 350;
        targets.push({ side: oppKey, lane, text: "🪤 ARMADA -350", cls: "float-debuff", killed: false, element: "Neutral" });
        this.emit({
          type: "spell_cast",
          isTrap: true,
          side: sideKey,
          card,
          profile: prof,
          targets,
          effectBanner: `🪤 EMBOSCADA NA ZONA ${lane + 1}!`,
          text: `🪤 ${who} Armadilha [${card.name}] armou emboscada na Zona ${lane + 1} (-350 ATK)!`,
        });
      }
    }

    if (goesToGyNow) ownSide.graveyard++;
    this.recalcSynergy("player");
    this.recalcSynergy("enemy");
  }

  // ==================== FASE DE COMPRA + RECRUTAR ====================

  stepOneDraw() {
    for (const sideKey of ["player", "enemy"]) {
      const side = this.state[sideKey];
      const extraInf = sideKey === "enemy" ? this.state.infiniteBonus : 0;

      for (let lane = 0; lane < 3; lane++) {
        if (side.zones[lane] !== null) continue;

        // 1. Prioridade máxima: Monstro recrutado no turno anterior entra nesta zona!
        if (side.pendingRecruit[lane]) {
          const card = side.pendingRecruit[lane];
          side.pendingRecruit[lane] = null;
          const queuedBuff = side.laneBuffs[lane];
          const queuedEquips = side.laneEquips[lane];
          side.laneBuffs[lane] = 0;
          side.laneEquips[lane] = [];

          side.zones[lane] = this.createMonsterInstance(
            sideKey,
            card,
            queuedBuff + extraInf,
            extraInf,
            queuedEquips
          );
          this.recalcSynergy(sideKey);

          const who = sideKey === "player" ? "Recrutamento trouxe" : "Oponente recrutou";
          this.emit({
            type: "summon",
            isRecruit: true,
            side: sideKey,
            lane,
            card,
            text: `📣 ${who} ${card.name} (ATK ${card.atk} / HP ${card.hp}) para a Zona ${lane + 1}!`,
          });
          return { acted: true, delayMs: 420 };
        }

        // 2. Compra normal do topo do deck
        if (side.deck.length === 0) continue;

        const nextId = side.deck.shift();
        const card = this.cardDb.byId.get(nextId);
        if (!card) return { acted: true, delayMs: 120 };

        if (card.isMonster) {
          const queuedBuff = side.laneBuffs[lane];
          const queuedEquips = side.laneEquips[lane];
          side.laneBuffs[lane] = 0;
          side.laneEquips[lane] = [];

          side.zones[lane] = this.createMonsterInstance(
            sideKey,
            card,
            queuedBuff + extraInf,
            extraInf,
            queuedEquips
          );
          this.recalcSynergy(sideKey);

          const who = sideKey === "player" ? "Você invocou" : "Oponente invocou";
          this.emit({
            type: "summon",
            side: sideKey,
            lane,
            card,
            text: `🃏 ${who} ${card.name} (ATK ${card.atk} / HP ${card.hp}) na Zona ${lane + 1}.`,
          });
          return { acted: true, delayMs: 310 };
        } else {
          this.triggerSpellOrTrap(sideKey, lane, card);
          return { acted: true, delayMs: 960 };
        }
      }
    }

    return { acted: false, delayMs: 0 };
  }

  triggerStartOfTurnFury() {
    for (const sideKey of ["player", "enemy"]) {
      const side = this.state[sideKey];
      for (let lane = 0; lane < 3; lane++) {
        const mon = side.zones[lane];
        if (!mon) continue;
        const fury = this.getEffect(mon, "fury");
        if (fury && fury.trigger !== "kill") {
          mon.bonusAtk += fury.value;
          this.emit({
            type: "keyword_proc",
            keyword: "fury",
            side: sideKey,
            lane,
            popText: `🔥 +${fury.value} ATK!`,
            popClass: "float-buff",
            text: `🔥 Fúria ativou em ${mon.card.name} (+${fury.value} ATK permanente)!`,
          });
        }
      }
    }
  }

  checkMatchOver() {
    const pEmpty =
      this.state.player.deck.length === 0 &&
      this.state.player.zones.every((z) => z === null) &&
      this.state.player.pendingRecruit.every((r) => r === null);
    const eEmpty =
      this.state.enemy.deck.length === 0 &&
      this.state.enemy.zones.every((z) => z === null) &&
      this.state.enemy.pendingRecruit.every((r) => r === null);

    if (!pEmpty && !eEmpty) return false;

    const won = eEmpty;
    this.state.result = won ? "win" : "lose";
    this.state.step = "MATCH_END";
    this.state.activeLane = null;
    this.state.phaseLabel = won ? "VITÓRIA" : "DERROTA";

    const earnedDp = won ? this.state.rewardDp : Math.max(5, Math.round(this.state.rewardDp * 0.15));

    this.emit({
      type: won ? "match_win" : "match_lose",
      won,
      earnedDp,
      text: won
        ? `🏆 VITÓRIA na Fase ${this.state.wave} (${this.state.opponentName})! +${earnedDp} DP!`
        : `💀 Derrota na Fase ${this.state.wave}. Você ganhou +${earnedDp} DP de experiência e tentará novamente.`,
    });

    if (this.onMatchResult) {
      this.onMatchResult({ won, earnedDp, wave: this.state.wave });
    }

    this.scheduleNextTick(2200);
    return true;
  }

  // ==================== COMBATE 1v1 + KEYWORDS ====================

  emitCombatCalc(lane) {
    const pMon = this.state.player.zones[lane];
    const eMon = this.state.enemy.zones[lane];
    if (!pMon || !eMon) return false;

    const pAdv = hasElementalAdvantage(pMon.card.element, eMon.card.element);
    const eAdv = hasElementalAdvantage(eMon.card.element, pMon.card.element);
    const advantageSide = pAdv ? "player" : eAdv ? "enemy" : null;

    this.state.activeLane = lane;
    this.emit({
      type: "combat_calc",
      lane,
      advantageSide,
      pCard: pMon.card,
      eCard: eMon.card,
      pStats: this.getStats(pMon),
      eStats: this.getStats(eMon),
    });
    return true;
  }

  /**
   * Executa um golpe individual de `attacker` contra `defender` (ou direto no deck se `direct_strike`),
   * processando Toque Mortífero, Sobrevida, Dreno, Reflexo, Perfurante e Fúria.
   */
  executeStrike(attacker, attackerSide, defender, defenderSide, lane, kwPops) {
    const atkStats = this.getStats(attacker);

    // 👻 ATAQUE DIRETO: enquanto o deck rival tem cartas, não causa dano ao monstro oposto
    // e tira 1 carta direto do deck rival (mas sofre o ataque inimigo normalmente).
    // Quando o deck rival já está vazio (0 cartas), combate normalmente para evitar empate infinito.
    if (this.hasEffect(attacker, "direct_strike") && this.state[defenderSide].deck.length > 0) {
      const milled = this.millDeck(defenderSide, 1);
      kwPops.push({
        keyword: "direct_strike",
        attackerSide,
        targetSide: defenderSide,
        lane,
        popText: milled.length ? "👻 DIRETO -1!" : "👻 DIRETO!",
        popClass: "float-direct",
      });
      return {
        dmgDealt: 0,
        directMilled: milled.length,
        defenderDied: false,
        attackerDiedFromReflect: false,
        reflectedDmg: 0,
      };
    }

    const deathtouch = this.hasEffect(attacker, "deathtouch");
    const hitRes = this.applyDamage(defender, atkStats.atk, { deathtouch });

    if (hitRes.survivedSturdy) {
      kwPops.push({
        keyword: "sturdy",
        targetSide: defenderSide,
        lane,
        popText: "🛡️ RESISTIU (1 HP)!",
        popClass: "float-crit",
      });
    } else if (hitRes.killedByDeathtouch) {
      kwPops.push({
        keyword: "deathtouch",
        targetSide: defenderSide,
        lane,
        popText: "☠️ LETAL!",
        popClass: "float-debuff",
      });
    }

    // 🩸 DRENO X%
    const lsEff = this.getEffect(attacker, "lifesteal");
    if (lsEff && hitRes.appliedDmg > 0) {
      const healAmt = Math.min(attacker.damageTaken, Math.round((hitRes.appliedDmg * lsEff.value) / 100));
      if (healAmt > 0) {
        attacker.damageTaken -= healAmt;
        kwPops.push({
          keyword: "lifesteal",
          targetSide: attackerSide,
          lane,
          popText: `🩸 +${healAmt} HP`,
          popClass: "float-buff",
        });
      }
    }

    // 🪞 REFLEXO X%
    let reflectedDmg = 0;
    let attackerDiedFromReflect = false;
    const refEff = this.getEffect(defender, "reflect");
    if (refEff && hitRes.appliedDmg > 0) {
      reflectedDmg = Math.round((hitRes.appliedDmg * refEff.value) / 100);
      if (reflectedDmg > 0) {
        const refRes = this.applyDamage(attacker, reflectedDmg);
        attackerDiedFromReflect = refRes.died;
        kwPops.push({
          keyword: "reflect",
          targetSide: attackerSide,
          lane,
          popText: refRes.survivedSturdy ? "🛡️ 1 HP!" : `🪞 -${reflectedDmg}`,
          popClass: refRes.survivedSturdy ? "float-crit" : "float-debuff",
        });
      }
    }

    // Ao derrotar o defensor: 🗡️ PERFURANTE X e 🔥 FÚRIA (por abate)
    if (hitRes.died) {
      const pierceEff = this.getEffect(attacker, "piercing");
      if (pierceEff) {
        const milled = this.millDeck(defenderSide, pierceEff.value || 1);
        if (milled.length > 0) {
          kwPops.push({
            keyword: "piercing",
            attackerSide,
            targetSide: defenderSide,
            lane,
            popText: `🗡️ PERFUROU -${milled.length}!`,
            popClass: "float-direct",
          });
        }
      }

      const furyEff = this.getEffect(attacker, "fury");
      if (furyEff && furyEff.trigger === "kill" && !attackerDiedFromReflect) {
        attacker.bonusAtk += furyEff.value;
        kwPops.push({
          keyword: "fury",
          targetSide: attackerSide,
          lane,
          popText: `🔥 +${furyEff.value} ATK!`,
          popClass: "float-buff",
        });
      }
    }

    return {
      dmgDealt: hitRes.appliedDmg,
      directMilled: 0,
      defenderDied: hitRes.died,
      attackerDiedFromReflect,
      reflectedDmg,
    };
  }

  resolveLaneCombat(lane) {
    const pMon = this.state.player.zones[lane];
    const eMon = this.state.enemy.zones[lane];
    this.state.activeLane = lane;

    if (!pMon && !eMon) return false;

    // Zona oposta vazia -> Ataque Direto / Flanqueamento
    if (pMon && !eMon) {
      if (this.state.enemy.deck.length > 0) {
        const milled = this.millDeck("enemy", 1);
        this.emit({
          type: "direct_attack",
          attackerSide: "player",
          attackerElement: pMon.card.element,
          lane,
          text: `💥 ${pMon.card.name} atacou diretamente! Descartou [${milled[0] || "carta"}] do deck inimigo.`,
        });
      } else {
        const flankIdx = this.state.enemy.zones.findIndex((z) => z !== null);
        if (flankIdx !== -1) {
          const target = this.state.enemy.zones[flankIdx];
          const dmg = this.getStats(pMon).atk;
          const res = this.applyDamage(target, dmg, { deathtouch: this.hasEffect(pMon, "deathtouch") });
          if (res.died) this.sendMonsterToGraveyard("enemy", flankIdx);
          this.emit({
            type: "flank_attack",
            attackerSide: "player",
            attackerElement: pMon.card.element,
            lane,
            targetSide: "enemy",
            targetLane: flankIdx,
            targetElement: target.card.element,
            dmg: res.appliedDmg,
            survivedSturdy: res.survivedSturdy,
            died: res.died,
            text: `💥 ${pMon.card.name} flanqueou ${target.card.name} (-${res.appliedDmg}${res.survivedSturdy ? ", Sobrevida 1 HP!" : res.died ? ", destruído!" : ""})!`,
          });
          this.recalcSynergy("enemy");
        }
      }
      return true;
    }

    if (!pMon && eMon) {
      if (this.state.player.deck.length > 0) {
        const milled = this.millDeck("player", 1);
        this.emit({
          type: "direct_attack",
          attackerSide: "enemy",
          attackerElement: eMon.card.element,
          lane,
          text: `💥 ${eMon.card.name} inimigo atacou diretamente! Descartou [${milled[0] || "carta"}] do seu deck.`,
        });
      } else {
        const flankIdx = this.state.player.zones.findIndex((z) => z !== null);
        if (flankIdx !== -1) {
          const target = this.state.player.zones[flankIdx];
          const dmg = this.getStats(eMon).atk;
          const res = this.applyDamage(target, dmg, { deathtouch: this.hasEffect(eMon, "deathtouch") });
          if (res.died) this.sendMonsterToGraveyard("player", flankIdx);
          this.emit({
            type: "flank_attack",
            attackerSide: "enemy",
            attackerElement: eMon.card.element,
            lane,
            targetSide: "player",
            targetLane: flankIdx,
            targetElement: target.card.element,
            dmg: res.appliedDmg,
            survivedSturdy: res.survivedSturdy,
            died: res.died,
            text: `💥 ${eMon.card.name} inimigo flanqueou ${target.card.name} (-${res.appliedDmg}${res.survivedSturdy ? ", Sobrevida 1 HP!" : res.died ? ", destruído!" : ""})!`,
          });
          this.recalcSynergy("player");
        }
      }
      return true;
    }

    // Combate 1v1 entre monstros
    const pAdv = hasElementalAdvantage(pMon.card.element, eMon.card.element);
    const eAdv = hasElementalAdvantage(eMon.card.element, pMon.card.element);
    const kwPops = [];

    let pDmgTaken = 0;
    let eDmgTaken = 0;
    let pDied = false;
    let eDied = false;
    let firstStrikeSide = null;
    let counterAttacked = false;

    if (pAdv) {
      firstStrikeSide = "player";
      const s1 = this.executeStrike(pMon, "player", eMon, "enemy", lane, kwPops);
      eDmgTaken += s1.dmgDealt;
      eDied = s1.defenderDied;
      if (s1.attackerDiedFromReflect) pDied = true;

      // Só contra-ataca se o defensor sobreviveu!
      if (!eDied) {
        counterAttacked = true;
        const s2 = this.executeStrike(eMon, "enemy", pMon, "player", lane, kwPops);
        pDmgTaken += s2.dmgDealt;
        if (s2.defenderDied) pDied = true;
        if (s2.attackerDiedFromReflect) eDied = true;
      }
    } else if (eAdv) {
      firstStrikeSide = "enemy";
      const s1 = this.executeStrike(eMon, "enemy", pMon, "player", lane, kwPops);
      pDmgTaken += s1.dmgDealt;
      pDied = s1.defenderDied;
      if (s1.attackerDiedFromReflect) eDied = true;

      if (!pDied) {
        counterAttacked = true;
        const s2 = this.executeStrike(pMon, "player", eMon, "enemy", lane, kwPops);
        eDmgTaken += s2.dmgDealt;
        if (s2.defenderDied) eDied = true;
        if (s2.attackerDiedFromReflect) pDied = true;
      }
    } else {
      // Combate simultâneo (ambos executam seus golpes com os stats atuais)
      const sP = this.executeStrike(pMon, "player", eMon, "enemy", lane, kwPops);
      const sE = this.executeStrike(eMon, "enemy", pMon, "player", lane, kwPops);
      eDmgTaken = sP.dmgDealt;
      pDmgTaken = sE.dmgDealt;
      eDied = sP.defenderDied || sE.attackerDiedFromReflect;
      pDied = sE.defenderDied || sP.attackerDiedFromReflect;
    }

    // Envia mortos ao Cemitério (dispara 📣 Recrutar automaticamente!)
    if (eDied) this.sendMonsterToGraveyard("enemy", lane);
    if (pDied) this.sendMonsterToGraveyard("player", lane);

    const pHpAfter = pDied ? 0 : this.getStats(pMon).hp;
    const eHpAfter = eDied ? 0 : this.getStats(eMon).hp;

    let summary = "";
    if (firstStrikeSide === "player" && eDied && !pDied) {
      summary = `⚡ INICIATIVA! ${pMon.card.name} abateu ${eMon.card.name} (-${eDmgTaken}) sem contra-ataque!`;
    } else if (firstStrikeSide === "enemy" && pDied && !eDied) {
      summary = `⚡ INICIATIVA INIMIGA! ${eMon.card.name} abateu ${pMon.card.name} (-${pDmgTaken}) sem contra-ataque!`;
    } else {
      const pRes = pDied ? "destruído" : `HP ${pHpAfter}`;
      const eRes = eDied ? "destruído" : `HP ${eHpAfter}`;
      summary = `⚔️ Z${lane + 1}: ${pMon.card.name} (-${pDmgTaken}, ${pRes}) vs ${eMon.card.name} (-${eDmgTaken}, ${eRes})`;
    }

    this.emit({
      type: "combat",
      lane,
      firstStrikeSide,
      counterAttacked,
      pElement: pMon.card.element,
      eElement: eMon.card.element,
      pDmgTaken,
      eDmgTaken,
      pDied,
      eDied,
      kwPops,
      text: summary,
    });

    this.recalcSynergy("player");
    this.recalcSynergy("enemy");
    return true;
  }

  tick() {
    if (!this.state || this.paused) return;

    if (this.state.step === "MATCH_END") {
      this.emit({ type: "request_next_match" });
      return;
    }

    if (this.state.step === "TURN_BEGIN") {
      this.state.activeLane = null;
      this.state.phaseLabel = "COMPRA";
      this.emit({
        type: "turn_start",
        turn: this.state.turn,
        text: `── Turno ${this.state.turn} ──`,
      });
      if (this.state.turn > 1) {
        this.triggerStartOfTurnFury();
      }
      this.state.step = "DRAW_STEP";
      this.scheduleNextTick(240);
      return;
    }

    if (this.state.step === "DRAW_STEP") {
      const res = this.stepOneDraw();
      if (this.checkMatchOver()) return;
      if (res.acted) {
        this.scheduleNextTick(res.delayMs);
        return;
      }
      this.state.step = "COMBAT_CALC_0";
      this.scheduleNextTick(280);
      return;
    }

    if (this.state.step.startsWith("COMBAT_CALC_")) {
      this.state.phaseLabel = "COMBATE";
      let lane = Number(this.state.step.split("_")[2]);

      while (lane < 3) {
        const pMon = this.state.player.zones[lane];
        const eMon = this.state.enemy.zones[lane];
        if (!pMon && !eMon) {
          lane++;
          continue;
        }
        if (pMon && eMon) {
          this.emitCombatCalc(lane);
          this.state.step = `COMBAT_STRIKE_${lane}`;
          this.scheduleNextTick(520);
          return;
        }
        this.state.step = `COMBAT_STRIKE_${lane}`;
        this.tick();
        return;
      }

      this.state.activeLane = null;
      this.state.turn++;
      this.state.step = "TURN_BEGIN";
      this.scheduleNextTick(450);
      return;
    }

    if (this.state.step.startsWith("COMBAT_STRIKE_")) {
      const lane = Number(this.state.step.split("_")[2]);
      this.resolveLaneCombat(lane);
      if (this.checkMatchOver()) return;

      const nextLane = lane + 1;
      if (nextLane < 3) {
        this.state.step = `COMBAT_CALC_${nextLane}`;
        this.scheduleNextTick(760);
      } else {
        this.state.activeLane = null;
        this.state.turn++;
        this.state.step = "TURN_BEGIN";
        this.scheduleNextTick(660);
      }
    }
  }
}
