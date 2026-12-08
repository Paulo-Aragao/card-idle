/**
 * Motor do Auto-Battler 3v3 (Idle) estilo Yu-Gi-Oh! The Sacred Cards.
 *
 * Melhorias de gameplay & feedback:
 * - Compra passo-a-passo: cada invocação e cada Magia/Armadilha tem seu tempo de palco
 * - Efeitos reais e assinaturas para as 127 Magias/Rituais/Armadilhas:
 *   Raigeki, Dark Hole, Monster Reborn (ressuscita o monstro mais forte do GY),
 *   Change of Heart (rouba inimigo), Equipamentos (anexam na carta!), Bolas de Fogo,
 *   Curas, Campos, Pot of Greed, Espadas de Luz e Armadilhas clássicas
 * - Combate em 2 tempos por coluna:
 *   (1) Cálculo Elemental (destaca Fogo > Vento > Terra > Trovão > Água > Fogo e Iniciativa)
 *   (2) Impacto (First Strike / Contra-ataque / Simultâneo) com HP antes/depois para trilha de dano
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
      step: "TURN_BEGIN", // TURN_BEGIN -> DRAW_STEP -> COMBAT_CALC_0 -> COMBAT_STRIKE_0 -> ... -> MATCH_END
      phaseLabel: "COMPRA",
      activeLane: null,
      result: null,
      player: {
        deck: shuffle(playerDeckIds),
        zones: [null, null, null],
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

  createMonsterInstance(card, bonusAtk = 0, bonusHp = 0, equips = []) {
    return {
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
    const atk = Math.max(100, mon.baseAtk + mon.bonusAtk + synBonus);
    const maxHp = Math.max(100, mon.baseMaxHp + synBonus);
    const hp = Math.max(0, maxHp - mon.damageTaken);
    return { atk, maxHp, hp };
  }

  sendMonsterToGraveyard(sideKey, lane) {
    const side = this.state[sideKey];
    const mon = side.zones[lane];
    if (!mon) return;
    side.zones[lane] = null;
    side.graveyard += 1 + (mon.equips?.length || 0);
    side.graveyardMonsters.push(mon.card);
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

    // Equipamentos anexados em monstros ficam na carta até o monstro morrer; demais vão direto ao GY
    let goesToGyNow = true;
    const targets = []; // [{ side, lane, text, cls, killed, element }]

    // 1) RAIGEKI — Raios caem do céu em TODOS os inimigos!
    if (prof.kind === "raigeki") {
      const enemies = this.getLivingSlots(oppKey);
      if (enemies.length > 0) {
        for (const t of enemies) {
          t.mon.damageTaken += prof.power;
          const died = this.getStats(t.mon).hp <= 0;
          if (died) this.sendMonsterToGraveyard(oppKey, t.lane);
          targets.push({
            side: oppKey,
            lane: t.lane,
            text: `-${prof.power}`,
            cls: "float-dmg",
            killed: died,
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
          effectBanner: `⚡ ${enemies.length} ALVO(S) ATINGIDOS!`,
          text: `⚡ ${who} RAIGEKI fulminou ${enemies.length} monstro(s) inimigo(s) com raios (-${prof.power} HP)!`,
        });
      } else {
        // Campo inimigo vazio: raio acerta o deck inimigo e descarta 1 carta
        if (oppSide.deck.length > 0) {
          oppSide.deck.shift();
          oppSide.graveyard++;
        }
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

    // 2) DARK HOLE / TORRENTIAL TRIBUTE — Board Wipe
    else if (prof.kind === "board_wipe") {
      const enemies = this.getLivingSlots(oppKey);
      const allies = this.getLivingSlots(sideKey);
      for (const t of enemies) {
        t.mon.damageTaken += prof.enemyDmg;
        const died = this.getStats(t.mon).hp <= 0;
        if (died) this.sendMonsterToGraveyard(oppKey, t.lane);
        targets.push({ side: oppKey, lane: t.lane, text: `-${prof.enemyDmg}`, cls: "float-dmg", killed: died, element: t.mon.card.element });
      }
      for (const t of allies) {
        t.mon.damageTaken += prof.allyDmg;
        const died = this.getStats(t.mon).hp <= 0;
        if (died) this.sendMonsterToGraveyard(sideKey, t.lane);
        targets.push({ side: sideKey, lane: t.lane, text: `-${prof.allyDmg}`, cls: "float-dmg", killed: died, element: t.mon.card.element });
      }
      this.emit({
        type: "spell_cast",
        isTrap,
        side: sideKey,
        card,
        profile: prof,
        targets,
        effectBanner: `${prof.badge} NO CAMPO!`,
        text: `🕳️ ${who} [${card.name}] devastou o campo (${targets.length} monstro(s) atingidos)!`,
      });
    }

    // 3) MONSTER REBORN — Ressuscita o monstro mais forte do Cemitério!
    else if (prof.kind === "reborn") {
      const rebornCard = this.popStrongestDeadMonster(sideKey) || this.popStrongestDeadMonster(oppKey);
      if (rebornCard) {
        const queuedBuff = ownSide.laneBuffs[lane];
        const queuedEq = ownSide.laneEquips[lane];
        ownSide.laneBuffs[lane] = 0;
        ownSide.laneEquips[lane] = [];
        ownSide.zones[lane] = this.createMonsterInstance(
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
        // Nenhum monstro morreu ainda: abençoa a zona com +400 ATK/HP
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

    // 4) CHANGE OF HEART / BRAIN CONTROL — Rouba o monstro inimigo mais forte!
    else if (prof.kind === "mind_control") {
      const stolen = this.pickStrongestLiving(oppKey);
      if (stolen && ownSide.zones[lane] === null) {
        oppSide.zones[stolen.lane] = null;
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

    // 5) EQUIP SPELLS — A carta voa e SE EQUIPA fisicamente em um monstro aliado!
    else if (prof.kind === "equip") {
      const target = this.pickStrongestLiving(sideKey);
      if (target) {
        goesToGyNow = false;
        target.mon.bonusAtk += prof.atkBonus;
        target.mon.baseMaxHp += prof.hpBonus;
        target.mon.equips.push(card);
        targets.push({
          side: sideKey,
          lane: target.lane,
          text: `+${prof.atkBonus} ATK / +${prof.hpBonus} HP`,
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
          text: `🗡️ ${who} [${card.name}] equipou ${target.mon.card.name} (+${prof.atkBonus} ATK / +${prof.hpBonus} HP)!`,
        });
      } else {
        // Nenhum aliado ainda: reserva equipamento na zona para acoplar no monstro que entrar
        goesToGyNow = false;
        ownSide.laneBuffs[lane] += prof.atkBonus;
        ownSide.laneEquips[lane].push(card);
        targets.push({
          side: sideKey,
          lane,
          text: `🗡️ +${prof.atkBonus} ATK`,
          cls: "float-buff",
          killed: false,
          element: "Neutral",
        });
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

    // 6) FIELD SPELLS — Fortalece TODOS os monstros aliados!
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

    // 7) HEAL SPELLS — Cura TODOS os aliados feridos!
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

    // 8) BURN / FIREBALL — Lança bola de fogo no inimigo mais forte!
    else if (prof.kind === "burn") {
      const target = this.pickStrongestLiving(oppKey);
      if (target) {
        target.mon.damageTaken += prof.dmg;
        const died = this.getStats(target.mon).hp <= 0;
        if (died) this.sendMonsterToGraveyard(oppKey, target.lane);
        targets.push({ side: oppKey, lane: target.lane, text: `🔥 -${prof.dmg}`, cls: "float-dmg", killed: died, element: "Fire" });
        this.emit({
          type: "spell_cast",
          isTrap,
          side: sideKey,
          card,
          profile: prof,
          targets,
          effectBanner: `🔥 BOLA DE FOGO (-${prof.dmg} HP)!`,
          text: `🔥 ${who} [${card.name}] queimou ${target.mon.card.name} (-${prof.dmg} HP${died ? ", Destruído!" : ""})!`,
        });
      } else {
        if (oppSide.deck.length > 0) {
          oppSide.deck.shift();
          oppSide.graveyard++;
        }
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
      let milled = 0;
      for (let i = 0; i < (prof.millCount || 1) && oppSide.deck.length > 0; i++) {
        oppSide.deck.shift();
        oppSide.graveyard++;
        milled++;
      }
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

    // 10) DEBUFF EM ÁREA (Swords of Revealing Light, Crush Card, Shadow Spell, etc.)
    else if (prof.kind === "debuff_all") {
      const enemies = this.getLivingSlots(oppKey);
      if (enemies.length > 0) {
        for (const e of enemies) {
          e.mon.bonusAtk -= prof.debuff;
          targets.push({ side: oppKey, lane: e.lane, text: `-${prof.debuff} ATK`, cls: "float-debuff", killed: false, element: e.mon.card.element });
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

    // 11) DANO EM ÁREA (Harpie's Feather Duster, Acid Rain, Heavy Storm, etc.)
    else if (prof.kind === "aoe_dmg") {
      const enemies = this.getLivingSlots(oppKey);
      if (enemies.length > 0) {
        for (const e of enemies) {
          e.mon.damageTaken += prof.dmg;
          const died = this.getStats(e.mon).hp <= 0;
          if (died) this.sendMonsterToGraveyard(oppKey, e.lane);
          targets.push({ side: oppKey, lane: e.lane, text: `-${prof.dmg}`, cls: "float-dmg", killed: died, element: e.mon.card.element });
        }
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

    // 12) RITUAL — Fortalece aliado ou revive do GY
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
          ownSide.zones[lane] = this.createMonsterInstance(revived, extraInf + 200, extraInf + 200);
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

    // 13) ARMADILHAS DE ABATE / EMBOSCADA (Acid Trap Hole, Widespread Ruin, Bear Trap, etc.)
    else {
      const target = this.pickStrongestLiving(oppKey);
      if (target) {
        if (prof.dmg) target.mon.damageTaken += prof.dmg;
        if (prof.debuff) target.mon.bonusAtk -= prof.debuff;
        const died = this.getStats(target.mon).hp <= 0;
        if (died) this.sendMonsterToGraveyard(oppKey, target.lane);
        const popTxt = prof.debuff ? `-${prof.debuff} ATK / -${prof.dmg}` : `💥 -${prof.dmg}`;
        targets.push({
          side: oppKey,
          lane: target.lane,
          text: popTxt,
          cls: prof.debuff ? "float-debuff" : "float-dmg",
          killed: died,
          element: target.mon.card.element,
        });
        this.emit({
          type: "spell_cast",
          isTrap: true,
          side: sideKey,
          card,
          profile: prof,
          targets,
          effectBanner: `🪤 ${card.name.toUpperCase()} ATIVADA!`,
          text: `🪤 ${who} Armadilha [${card.name}] atingiu ${target.mon.card.name} (${popTxt}${died ? ", Destruído!" : ""})!`,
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

  // Compra 1 única ação por tick (1 invocação OU 1 magia/armadilha) para dar palco visual a tudo!
  stepOneDraw() {
    for (const sideKey of ["player", "enemy"]) {
      const side = this.state[sideKey];
      const extraInf = sideKey === "enemy" ? this.state.infiniteBonus : 0;

      for (let lane = 0; lane < 3; lane++) {
        if (side.zones[lane] !== null || side.deck.length === 0) continue;

        const nextId = side.deck.shift();
        const card = this.cardDb.byId.get(nextId);
        if (!card) return { acted: true, delayMs: 120 };

        if (card.isMonster) {
          const queuedBuff = side.laneBuffs[lane];
          const queuedEquips = side.laneEquips[lane];
          side.laneBuffs[lane] = 0;
          side.laneEquips[lane] = [];

          side.zones[lane] = this.createMonsterInstance(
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

  checkMatchOver() {
    const pEmpty =
      this.state.player.deck.length === 0 &&
      this.state.player.zones.every((z) => z === null);
    const eEmpty =
      this.state.enemy.deck.length === 0 &&
      this.state.enemy.zones.every((z) => z === null);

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

  resolveLaneCombat(lane) {
    const pMon = this.state.player.zones[lane];
    const eMon = this.state.enemy.zones[lane];
    this.state.activeLane = lane;

    if (!pMon && !eMon) return false;

    // Ataque direto do jogador
    if (pMon && !eMon) {
      if (this.state.enemy.deck.length > 0) {
        const milledId = this.state.enemy.deck.shift();
        const milled = this.cardDb.byId.get(milledId);
        this.state.enemy.graveyard++;
        if (milled?.isMonster) this.state.enemy.graveyardMonsters.push(milled);
        this.emit({
          type: "direct_attack",
          attackerSide: "player",
          attackerElement: pMon.card.element,
          lane,
          text: `💥 ${pMon.card.name} atacou diretamente! Descartou [${milled?.name || "carta"}] do deck inimigo.`,
        });
      } else {
        const flankIdx = this.state.enemy.zones.findIndex((z) => z !== null);
        if (flankIdx !== -1) {
          const target = this.state.enemy.zones[flankIdx];
          const beforeHp = this.getStats(target).hp;
          const dmg = this.getStats(pMon).atk;
          target.damageTaken += dmg;
          const afterHp = this.getStats(target).hp;
          const died = afterHp <= 0;
          if (died) this.sendMonsterToGraveyard("enemy", flankIdx);
          this.emit({
            type: "flank_attack",
            attackerSide: "player",
            attackerElement: pMon.card.element,
            lane,
            targetSide: "enemy",
            targetLane: flankIdx,
            targetElement: target.card.element,
            dmg,
            beforeHp,
            afterHp,
            died,
            text: `💥 ${pMon.card.name} flanqueou ${target.card.name} (-${dmg}${died ? ", destruído!" : ""})!`,
          });
          this.recalcSynergy("enemy");
        }
      }
      return true;
    }

    // Ataque direto do oponente
    if (!pMon && eMon) {
      if (this.state.player.deck.length > 0) {
        const milledId = this.state.player.deck.shift();
        const milled = this.cardDb.byId.get(milledId);
        this.state.player.graveyard++;
        if (milled?.isMonster) this.state.player.graveyardMonsters.push(milled);
        this.emit({
          type: "direct_attack",
          attackerSide: "enemy",
          attackerElement: eMon.card.element,
          lane,
          text: `💥 ${eMon.card.name} inimigo atacou diretamente! Descartou [${milled?.name || "carta"}] do seu deck.`,
        });
      } else {
        const flankIdx = this.state.player.zones.findIndex((z) => z !== null);
        if (flankIdx !== -1) {
          const target = this.state.player.zones[flankIdx];
          const beforeHp = this.getStats(target).hp;
          const dmg = this.getStats(eMon).atk;
          target.damageTaken += dmg;
          const afterHp = this.getStats(target).hp;
          const died = afterHp <= 0;
          if (died) this.sendMonsterToGraveyard("player", flankIdx);
          this.emit({
            type: "flank_attack",
            attackerSide: "enemy",
            attackerElement: eMon.card.element,
            lane,
            targetSide: "player",
            targetLane: flankIdx,
            targetElement: target.card.element,
            dmg,
            beforeHp,
            afterHp,
            died,
            text: `💥 ${eMon.card.name} inimigo flanqueou ${target.card.name} (-${dmg}${died ? ", destruído!" : ""})!`,
          });
          this.recalcSynergy("player");
        }
      }
      return true;
    }

    // Combate 1v1
    const pStats = this.getStats(pMon);
    const eStats = this.getStats(eMon);
    const pAdv = hasElementalAdvantage(pMon.card.element, eMon.card.element);
    const eAdv = hasElementalAdvantage(eMon.card.element, pMon.card.element);

    let pDmgTaken = 0;
    let eDmgTaken = 0;
    let pDied = false;
    let eDied = false;
    let firstStrikeSide = null;
    let counterAttacked = false;

    if (pAdv) {
      firstStrikeSide = "player";
      eDmgTaken = pStats.atk;
      eMon.damageTaken += eDmgTaken;
      if (this.getStats(eMon).hp <= 0) {
        eDied = true;
        this.sendMonsterToGraveyard("enemy", lane);
      } else {
        counterAttacked = true;
        pDmgTaken = eStats.atk;
        pMon.damageTaken += pDmgTaken;
        if (this.getStats(pMon).hp <= 0) {
          pDied = true;
          this.sendMonsterToGraveyard("player", lane);
        }
      }
    } else if (eAdv) {
      firstStrikeSide = "enemy";
      pDmgTaken = eStats.atk;
      pMon.damageTaken += pDmgTaken;
      if (this.getStats(pMon).hp <= 0) {
        pDied = true;
        this.sendMonsterToGraveyard("player", lane);
      } else {
        counterAttacked = true;
        eDmgTaken = pStats.atk;
        eMon.damageTaken += eDmgTaken;
        if (this.getStats(eMon).hp <= 0) {
          eDied = true;
          this.sendMonsterToGraveyard("enemy", lane);
        }
      }
    } else {
      eDmgTaken = pStats.atk;
      pDmgTaken = eStats.atk;
      eMon.damageTaken += eDmgTaken;
      pMon.damageTaken += pDmgTaken;

      if (this.getStats(eMon).hp <= 0) {
        eDied = true;
        this.sendMonsterToGraveyard("enemy", lane);
      }
      if (this.getStats(pMon).hp <= 0) {
        pDied = true;
        this.sendMonsterToGraveyard("player", lane);
      }
    }

    const pHpAfter = pDied ? 0 : this.getStats(pMon).hp;
    const eHpAfter = eDied ? 0 : this.getStats(eMon).hp;

    let summary = "";
    if (firstStrikeSide === "player" && eDied) {
      summary = `⚡ INICIATIVA (${pMon.card.elementInfo.label} > ${eMon.card.elementInfo.label})! ${pMon.card.name} abateu ${eMon.card.name} (-${eDmgTaken}) sem sofrer contra-ataque!`;
    } else if (firstStrikeSide === "enemy" && pDied) {
      summary = `⚡ INICIATIVA INIMIGA (${eMon.card.elementInfo.label} > ${pMon.card.elementInfo.label})! ${eMon.card.name} abateu ${pMon.card.name} (-${pDmgTaken}) sem contra-ataque!`;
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
      pHpBefore: pStats.hp,
      pHpAfter,
      pMaxHp: pStats.maxHp,
      eHpBefore: eStats.hp,
      eHpAfter,
      eMaxHp: eStats.maxHp,
      pDmgTaken,
      eDmgTaken,
      pDied,
      eDied,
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
      // Todas as zonas preenchidas (ou decks vazios) -> entra no combate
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
        // Apenas 1 lado na coluna -> golpe direto sem precisar de tela de cálculo elemental
        this.state.step = `COMBAT_STRIKE_${lane}`;
        this.tick();
        return;
      }

      // Acabaram as 3 colunas -> próximo turno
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
