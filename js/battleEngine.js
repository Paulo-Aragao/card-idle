/**
 * Motor do Auto-Battler 3v3 — máquina de estados determinística e PURA (sem DOM/áudio/GSAP).
 *
 * Uso:
 *   const engine = new BattleEngine(cardDb, { onEvent, rng });
 *   engine.startMatch(wave, playerDeckIds);
 *   const delay = engine.step();   // executa UMA batida; devolve o tempo sugerido (ms @1x) até a próxima
 *
 * `BattleClock` (abaixo) agenda as batidas com setTimeout respeitando velocidade e pausa.
 * Simulações headless chamam `step()` em loop sem relógio.
 *
 * Cada monstro em campo tem `uid` único para a UI manter o mesmo nó DOM entre eventos
 * (inclusive quando troca de lado no Controle Mental).
 *
 * Keywords (declaradas em effectsData.js): rescue, first_strike, piercing, deathtouch, sturdy, reflect, fury, lifesteal,
 * recruit, direct_strike, aura, negate_traps, spellproof, grave_power, slayer, weaken, legacy, channel.
 */

import { hasElementalAdvantage, isOpposed, getWaveConfig, getDuelistInfo, TYPE_PT } from "./cardData.js";
import { RELICS, relicValue } from "./relicsData.js";
import { RULES, synergyBonus, synergyPct, groupOf } from "./rulesData.js";
import { RITUALS, RITUAL_RULES, EXODIA_PARTS, ritualCost } from "./ritualsData.js";
import { gearTotal, gearEffects } from "./gearData.js";
import { FIELD_DEFS, fieldBonus, fieldKeywords, fieldCurse, fieldPurity, purityMult, affixLabel, levelMult } from "./fieldsData.js";

const TURN_HARD_CAP = 250; // rede de segurança; as regras anti-empate já encerram muito antes

export const OTHER = { player: "enemy", enemy: "player" };

function shuffle(array, rng) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Embaralha a fila de cópias de cada carta (qual cópia sai primeiro do deck é sorte, como a ordem das cartas). */
function shuffleCopies(copies, rng) {
  const out = {};
  for (const [id, list] of Object.entries(copies || {})) out[id] = shuffle(list.map((x) => ({ foil: !!x.foil, gear: [...(x.gear || [])] })), rng);
  return out;
}

function createSide(deckIds, rng, field = null, relics = [], { gear = null, foil = null, copies = null } = {}, fieldEq = null) {
  const rel = {};
  for (const r of relics || []) if (RELICS[r?.id] && r.level > 0) rel[r.id] = Math.min(3, r.level);
  return {
    deck: shuffle(deckIds, rng),
    relics: rel, // { id: nível } — Relíquias do Milênio equipadas
    eyeLeft: relicValue("eye", rel.eye || 0),
    hand: [], // MÃO: Magias/Armadilhas/Rituais guardados (ids) e peças de Exodia; usadas na hora certa (stepDraw)
    banished: [], // cartas banidas pelos Rituais (fora do Cemitério)
    wardLeft: 0, // Selo Anti-Magia: Magias inimigas que ainda serão anuladas
    puzzleCount: 0,
    rodStacks: 0,
    field, // Magia de Campo do slot próprio (ativa desde o início) ou null
    fieldEq, // { def, level, affix, purity } — nível e efeito sorteado do campo (fieldsData.js)
    zones: [null, null, null],
    pendingRecruit: [null, null, null],
    pendingLegacy: [], // 🕯️ Legado: heranças de quem morreu no turno (pagas aos sobreviventes no fim dele)
    pendingRescue: [false, false, false], // a vaga recebe um monstro resgatado (volta com 1 HP)
    laneBuffs: [0, 0, 0],
    laneEquips: [[], [], []],
    graveyard: 0,
    graveyardMonsters: [],
    synergyType: null,
    synergyTypePt: null,
    synergyCount: 0,
    foil: foil ? { ...foil } : {}, // { id: cópias FOIL do deck } — cosmético: só marca o monstro (mon.foil)
    gear: gear || {}, // { monsterId: [equipIds] } — Equipamentos de inventário (gearData.js)
    copies: copies ? shuffleCopies(copies, rng) : null, // save v10: { id: [{ foil, gear }] } — cada cópia com o que é dela (vence foil/gear)
  };
}

export class BattleEngine {
  constructor(cardDb, { onEvent = null, rng = Math.random } = {}) {
    this.cardDb = cardDb;
    this.onEvent = onEvent;
    this.rng = rng;
    this.state = null;
    this.uidSeq = 0;
  }

  // ==================== CICLO DE VIDA ====================

  /** @param {string|null} playerFieldId carta do slot de Campo do jogador (fora dos 30) */
  /** @param {{copies?:object}} playerMods cópias do deck do jogador: { id: [{ foil, gear }] } */
  /** @param {string|number} challenge desafio `slug:nível` / `inf:N` (número = fase antiga, para saves/simulações velhas) */
  startMatch(challenge, playerDeckIds, playerFieldId = null, playerRelics = [], playerMods = {}) {
    const waveCfg = getWaveConfig(challenge, this.cardDb.list);
    const duelist = getDuelistInfo(waveCfg.key);
    this.state = {
      wave: waveCfg.key, // chave estável do desafio (o nome ficou por compatibilidade)
      challengeLabel: `${duelist.name} · ${duelist.label}`,
      duelist,
      opponentName: duelist.name,
      rewardDp: waveCfg.reward,
      infiniteBonus: waveCfg.infiniteBonus,
      turn: 1,
      step: "TURN_BEGIN",
      lane: 0,
      phase: "draw",
      activeLane: null,
      result: null,
      stats: { player: { kills: 0, dmg: 0 }, enemy: { kills: 0, dmg: 0 } },
      player: this.makeSide(playerDeckIds, playerFieldId, playerRelics, playerMods),
      enemy: this.makeSide(waveCfg.deckIds, { id: waveCfg.fieldId, level: waveCfg.fieldLevel || 1 }, waveCfg.relics || [], { gear: waveCfg.gear || {} }),
    };
    this.emit({
      type: "match_start",
      wave: duelist.key,
      duelist,
      text: `Duelo contra ${duelist.name} (${duelist.label}, +${waveCfg.reward} DP).`,
    });
    let delay = 600;
    for (const side of ["player", "enemy"]) {
      const list = Object.entries(this.state[side].relics).map(([id, level]) => ({ id, level }));
      if (list.length) this.emit({ type: "relics_ready", side, relics: list });
    }
    for (const side of ["player", "enemy"]) {
      const field = this.state[side].field;
      if (!field) continue;
      const p = field.spellProfile;
      const eq = this.state[side].fieldEq;
      const boostPt = [...p.boost.map((t) => TYPE_PT[t] || t), ...(p.elements || []), ...(FIELD_DEFS[field.id]?.label ? [FIELD_DEFS[field.id].label] : [])].join(", ");
      const pure = eq && eq.def.kind !== "classic" ? purityMult(eq.purity) : 1;
      const mult = levelMult(eq?.level || 1) * pure;
      const atk = Math.round(p.atkBonus * mult);
      const hp = Math.round(p.hpBonus * mult);
      this.emit({
        type: "field_activate",
        side,
        card: field,
        boost: p.boost,
        elements: p.elements || [],
        weaken: p.weaken,
        atk,
        hp,
        level: eq?.level || 1,
        affix: eq?.affix || null,
        purity: pure,
        text: `🌍 ${side === "player" ? "Seu campo" : "Campo rival"}: ${field.name} Nv${eq?.level || 1} (${boostPt} +${atk} ATK / +${hp} HP${pure < 1 ? `, pureza ${Math.round(pure * 100)}%` : ""})${eq?.affix ? ` · ${affixLabel(eq.affix)}` : ""}.`,
      });
      delay += 700;
    }
    return delay;
  }

  relicLevel(sideKey, id) {
    return this.state?.[sideKey]?.relics?.[id] || 0;
  }

  /** Disparo de relíquia: a UI pisca o ícone e mostra o cartão na 1ª vez do duelo. */
  emitRelic(sideKey, id, extra = {}) {
    const r = RELICS[id];
    const level = this.relicLevel(sideKey, id);
    this.emit({ type: "relic_proc", side: sideKey, relic: id, level, name: r.name, icon: r.icon, ...extra });
  }

  /** Enigma: elementos diferentes entre os monstros do lado (conta só a partir de 2). */
  puzzleElements(sideKey) {
    const els = new Set(this.state[sideKey].zones.filter(Boolean).map((m) => m.card.element));
    return els.size >= 2 ? Math.min(3, els.size) : 0;
  }

  /** Lado do duelo; `field` = id do campo ou { id, level, affix }. */
  makeSide(deckIds, field, relics, mods = {}) {
    const f = typeof field === "string" ? { id: field } : field || {};
    const card = this.fieldCard(f.id);
    const def = card ? FIELD_DEFS[card.id] : null;
    const eq = def
      ? { def, level: f.level || 1, affix: f.affix || null, purity: fieldPurity(def, deckIds.map((id) => this.cardDb.byId.get(id))) }
      : null;
    return createSide(deckIds, this.rng, card, relics, mods, eq);
  }

  fieldCard(id) {
    const c = id ? this.cardDb.byId.get(id) : null;
    return c?.isField ? c : null;
  }

  isOver() {
    return !this.state || this.state.step === "MATCH_END";
  }

  emit(event) {
    if (this.onEvent) this.onEvent(event, this.state);
  }

  /** Executa uma batida da máquina de estados. Devolve o atraso sugerido (ms @1x). */
  step() {
    const s = this.state;
    if (!s || s.step === "MATCH_END") return 0;

    switch (s.step) {
      case "TURN_BEGIN":
        return this.stepTurnBegin();
      case "DRAW":
        return this.stepDraw();
      case "CALC":
        return this.stepCalc();
      case "STRIKE":
        return this.stepStrike();
      case "COUNTER":
        return this.stepCounter();
      case "RESOLVE":
        return this.stepResolve();
      default:
        s.step = "TURN_BEGIN";
        return 100;
    }
  }

  // ==================== HELPERS DE KEYWORDS ====================

  /** Keywords do monstro: próprias + Traço de Tribo (enquanto a sinergia do Tipo está ativa). */
  getEffects(mon) {
    return mon?.allEffects || mon?.card?.effects || [];
  }

  hasEffect(mon, type) {
    return this.getEffects(mon).some((e) => e.type === type);
  }

  getEffect(mon, type) {
    return this.getEffects(mon).find((e) => e.type === type) || null;
  }

  createMonster(sideKey, card, bonusAtk = 0, bonusHp = 0, equips = []) {
    const side = this.state?.[sideKey];
    let foil;
    let gearSrc;
    const cq = side?.copies?.[card.id];
    if (cq) {
      // save v10/v11: a próxima cópia desta carta (foil e equipamentos dela); revividos/extras sem cópia = comum sem nada
      const x = cq.shift() || { foil: false, gear: [] };
      foil = !!x.foil;
      gearSrc = x.gear;
    } else {
      const fq = side?.foil;
      foil = fq?.[card.id] > 0 ? (fq[card.id]--, true) : false; // as cópias do deck que são foil
      gearSrc = side?.gear?.[card.id];
    }
    // Equipamentos de inventário: já entram equipados (bônus plano + keywords que o equipamento concede)
    const gearIds = (gearSrc || []).filter((id) => this.cardDb.byId.get(id)?.isGear);
    const own = [...(card.effects || []), ...fieldKeywords(side?.fieldEq, card), ...gearEffects(gearIds, card)];
    const g = gearIds.length ? gearTotal(gearIds, card, this.cardDb.byId) : { atk: 0, hp: 0 };
    return {
      uid: ++this.uidSeq,
      sideKey,
      card,
      foil,
      baseAtk: card.atk,
      bonusAtk: bonusAtk + g.atk,
      baseMaxHp: card.hp + bonusHp + g.hp,
      gear: gearIds,
      gearAtk: g.atk,
      gearHp: g.hp,
      damageTaken: 0,
      synBonus: 0,
      ownEffects: own,
      allEffects: own,
      sturdyUsed: false,
      equips: [...equips],
      dead: false,
      pendingPierce: false,
    };
  }

  getStats(mon) {
    const synBonus = mon.synBonus || 0;
    const synPctAtk = mon.synPct ? Math.round((mon.baseAtk * mon.synPct) / 100) : 0;
    const synPctHp = mon.synPct ? Math.round((mon.card.hp * mon.synPct) / 100) : 0;
    let auraAtk = 0;
    let auraHp = 0;
    let dynamicAtk = 0;
    let fieldAtk = 0;
    let fieldHp = 0;

    if (this.state && mon.sideKey) {
      const own = this.state[mon.sideKey];
      const opp = this.state[OTHER[mon.sideKey]];
      const fb = fieldBonus(own.fieldEq, mon, Boolean(own.synergyType));
      fieldAtk = fb.atk - fieldCurse(opp.fieldEq);
      fieldHp = fb.hp;
      if (own.rodStacks) fieldAtk += own.rodStacks * relicValue("rod", own.relics.rod);
      const pz = own.relics.puzzle;
      if (pz) fieldAtk += this.puzzleElements(mon.sideKey) * relicValue("puzzle", pz);

      for (const ally of own.zones) {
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

      for (const eff of this.getEffects(mon)) {
        if (eff.type === "grave_power") {
          const cnt = eff.filterType
            ? own.graveyardMonsters.filter((c) => c.monsterType === eff.filterType).length
            : eff.filterElement
              ? own.graveyardMonsters.filter((c) => c.element === eff.filterElement).length
              : own.graveyardMonsters.length;
          dynamicAtk += cnt * (eff.value || 100);
        } else if (eff.type === "slayer") {
          const hit = (c) => (eff.targetType ? c.monsterType === eff.targetType : eff.targetElement ? c.element === eff.targetElement : false);
          const field = opp.zones.filter((z) => z && hit(z.card)).length;
          const gy = opp.graveyardMonsters.filter(hit).length;
          dynamicAtk += (field + gy) * (eff.value || 500);
        }
      }
    }

    const atk = Math.max(100, mon.baseAtk + mon.bonusAtk + synBonus + synPctAtk + auraAtk + dynamicAtk + fieldAtk);
    const maxHp = Math.max(100, mon.baseMaxHp + synBonus + synPctHp + auraHp + fieldHp);
    const hp = Math.max(0, maxHp - mon.damageTaken);
    return { atk, maxHp, hp };
  }

  /** Dano com 🛡️ Sobrevida (só se hpBefore > 1) e ☠️ Toque Mortífero. */
  applyDamage(mon, rawDmg, { deathtouch = false } = {}) {
    const none = { applied: 0, sturdy: false, deathtouch: false, died: false };
    if (!mon || rawDmg <= 0) return none;
    const { hp: hpBefore, maxHp } = this.getStats(mon);
    if (hpBefore <= 0) return { ...none, died: true };

    const lethal = rawDmg >= hpBefore || deathtouch;
    if (lethal && this.hasEffect(mon, "sturdy") && hpBefore > 1 && !(RULES.sturdyOnce && mon.sturdyUsed)) {
      mon.sturdyUsed = true;
      mon.damageTaken = maxHp - 1;
      return { applied: hpBefore - 1, sturdy: true, deathtouch: false, died: false };
    }
    if (deathtouch && rawDmg < hpBefore) {
      mon.damageTaken = maxHp;
      mon.dead = true;
      return { applied: rawDmg, sturdy: false, deathtouch: true, died: true };
    }
    mon.damageTaken += rawDmg;
    const died = this.getStats(mon).hp <= 0;
    if (died) mon.dead = true;
    return { applied: rawDmg, sturdy: false, deathtouch: false, died };
  }

  millDeck(sideKey, count) {
    const side = this.state[sideKey];
    const cards = [];
    for (let i = 0; i < count && side.deck.length > 0; i++) {
      const c = this.cardDb.byId.get(side.deck.shift());
      side.graveyard++;
      if (c?.isMonster) side.graveyardMonsters.push(c);
      if (c) cards.push(c);
    }
    if (cards.length) {
      this.emit({ type: "mill", side: sideKey, count: cards.length, cards });
      const thief = OTHER[sideKey];
      const keyLv = this.relicLevel(thief, "key");
      const allies = keyLv ? this.living(thief) : [];
      if (allies.length) {
        const v = relicValue("key", keyLv) * cards.length;
        for (const a of allies) a.mon.bonusAtk += v;
        this.emitRelic(thief, "key", { lane: allies[0].lane, uid: allies[0].mon.uid, pop: `🗝️ +${v}`, text: `🗝️ Chave do Milênio: ${cards.length} carta(s) descartada(s), seus monstros ganham +${v} ATK.` });
      }
    }
    return cards;
  }

  /** Remove do campo, manda ao Cemitério e dispara 📣 Recrutar. */
  destroyMonster(sideKey, lane, cause = "combat") {
    const side = this.state[sideKey];
    const mon = side.zones[lane];
    if (!mon) return;
    side.zones[lane] = null;
    side.graveyard += 1 + (mon.equips?.length || 0);
    side.graveyardMonsters.push(mon.card);
    this.state.stats[OTHER[sideKey]].kills++;
    this.emit({
      type: "destroyed",
      side: sideKey,
      lane,
      uid: mon.uid,
      card: mon.card,
      cause,
      text: `${mon.card.name} foi destruído.`,
    });

    const rescueEff = this.getEffect(mon, "rescue");
    if (rescueEff && !side.pendingRecruit[lane]) {
      // 🚑 Resgate X: revive o mais forte do Tipo X (padrão: o próprio Tipo) no Cemitério que não tenha Resgate (volta com 1 HP)
      const rescueType = rescueEff.monsterType || mon.card.monsterType;
      const anyType = rescueType === "Any"; // Resgate Qualquer: o mais forte de QUALQUER Tipo, também do Cemitério inimigo
      let best = null;
      let bestIdx = -1;
      let bestSide = side;
      const scan = (sd) => sd.graveyardMonsters.forEach((c, i) => {
        if (!c || c === mon.card || (!anyType && c.monsterType !== rescueType)) return;
        if ((c.effects || []).some((ef) => ef.type === "rescue")) return;
        if (!best || c.power > best.power) {
          best = c;
          bestIdx = i;
          bestSide = sd;
        }
      });
      scan(side);
      if (anyType) scan(this.state[OTHER[sideKey]]);
      const typePt = anyType ? "monstro" : TYPE_PT[rescueType] || rescueType;
      const base = { type: "keyword", keyword: "rescue", side: sideKey, lane, uid: mon.uid, sourceCard: mon.card, typePt };
      if (best) {
        bestSide.graveyardMonsters.splice(bestIdx, 1);
        bestSide.graveyard = Math.max(0, bestSide.graveyard - 1);
        side.pendingRecruit[lane] = best;
        side.pendingRescue[lane] = rescueEff.hp > 0 ? rescueEff.hp : true; // hp = % do HP máx. ao voltar (padrão: 1 HP)
        this.emit({ ...base, card: best, found: true, text: `🚑 ${mon.card.name} resgatou ${best.name} do Cemitério: volta na zona ${lane + 1} com ${rescueEff.hp > 0 ? `${rescueEff.hp}% do HP` : "1 HP"} no próximo turno.`, pop: `🚑 ${best.name}` });
      } else {
        this.emit({ ...base, card: null, found: false, text: `🚑 ${mon.card.name} tentou resgatar, mas não há ${typePt} sem Resgate no Cemitério.`, pop: "🚑 ninguém" });
      }
    }

    const legacyEff = this.getEffect(mon, "legacy");
    if (legacyEff) {
      const st = this.getStats(mon);
      side.pendingLegacy.push({ eff: legacyEff, atk: st.atk, hp: st.maxHp, lane, uid: mon.uid, card: mon.card });
    }
    const weakenDeath = this.getEffects(mon).find((e) => e.type === "weaken" && e.trigger === "death");
    if (weakenDeath) this.applyWeaken(sideKey, lane, mon, weakenDeath, "death");

    const recruitEff = this.getEffect(mon, "recruit");
    if (recruitEff && !side.pendingRecruit[lane]) {
      const targetType = recruitEff.monsterType || null;
      let bestIdx = -1;
      let best = null;
      for (let i = 0; i < side.deck.length; i++) {
        const c = this.cardDb.byId.get(side.deck[i]);
        if (!c || !c.isMonster) continue;
        if (targetType && c.monsterType !== targetType) continue;
        if (!best || c.power > best.power) {
          best = c;
          bestIdx = i;
        }
      }
      const typePt = targetType ? TYPE_PT[targetType] || targetType : "Monstro";
      const base = {
        type: "keyword",
        keyword: "recruit",
        side: sideKey,
        lane,
        uid: mon.uid,
        sourceCard: mon.card,
        searchType: targetType,
        typePt,
      };
      if (best) {
        side.deck.splice(bestIdx, 1);
        side.pendingRecruit[lane] = best;
        this.emit({
          ...base,
          card: best,
          found: true,
          text: `📣 ${mon.card.name} buscou ${best.name}, o ${typePt} mais forte do deck: entra na zona ${lane + 1} no próximo turno.`,
          pop: `📣 ${best.name}`,
        });
      } else {
        this.emit({
          ...base,
          card: null,
          found: false,
          text: `📣 ${mon.card.name} tentou recrutar, mas não há ${typePt} no deck.`,
          pop: "📣 nada no deck",
        });
      }
    }
  }

  /** 📉 Enfraquecer X%: reduz para sempre X% do ATK atual do monstro oposto (acumula; piso de 100 ATK em getStats). */
  applyWeaken(sourceSide, lane, source, eff, cause) {
    const foeSide = OTHER[sourceSide];
    const foe = this.state[foeSide].zones[lane];
    if (!foe || foe.dead) return;
    const before = this.getStats(foe).atk;
    foe.bonusAtk -= Math.round((before * (eff.value || 10)) / 100);
    const lost = before - this.getStats(foe).atk;
    this.emit({
      type: "keyword",
      keyword: "weaken",
      side: sourceSide,
      lane,
      uid: source.uid,
      targetUid: foe.uid,
      amount: lost,
      pct: eff.value || 10,
      cause,
      pop: `📉 -${lost}`,
      text: `📉 Enfraquecer: ${source.card.name} reduziu ${foe.card.name} em ${lost} ATK para sempre.`,
    });
  }

  /** 🕯️ Legado X/Y: ao fim do turno, divide X% do ATK e Y% do HP de quem morreu entre os sobreviventes. */
  payLegacies() {
    for (const sideKey of ["player", "enemy"]) {
      const side = this.state[sideKey];
      const list = side.pendingLegacy.splice(0);
      for (const inh of list) {
        const heirs = this.living(sideKey);
        if (!heirs.length) continue;
        const atk = Math.round((inh.atk * (inh.eff.atk ?? 0)) / 100 / heirs.length);
        const hp = Math.round((inh.hp * (inh.eff.hp ?? 0)) / 100 / heirs.length);
        if (!atk && !hp) continue;
        for (const h of heirs) {
          h.mon.bonusAtk += atk;
          h.mon.baseMaxHp += hp;
        }
        this.emit({
          type: "keyword",
          keyword: "legacy",
          side: sideKey,
          lane: inh.lane,
          uid: inh.uid,
          sourceCard: inh.card,
          heirs: heirs.map((h) => ({ lane: h.lane, uid: h.mon.uid })),
          atk,
          hp,
          pop: `🕯️ +${atk}/${hp}`,
          text: `🕯️ Legado: ${inh.card.name} deixou +${atk} ATK / +${hp} HP para ${heirs.length} sobrevivente(s).`,
        });
      }
    }
  }

  popStrongestDead(sideKey) {
    const list = this.state[sideKey].graveyardMonsters;
    if (!list.length) return null;
    let bestIdx = 0;
    for (let i = 1; i < list.length; i++) if (list[i].power > list[bestIdx].power) bestIdx = i;
    const [chosen] = list.splice(bestIdx, 1);
    this.state[sideKey].graveyard = Math.max(0, this.state[sideKey].graveyard - 1);
    return chosen;
  }

  recalcSynergy(sideKey) {
    const side = this.state[sideKey];
    const counts = new Map();
    for (const mon of side.zones) {
      if (mon?.card.monsterType) counts.set(mon.card.monsterType, (counts.get(mon.card.monsterType) || 0) + 1);
    }
    let bestType = null;
    let bestCount = 0;
    for (const [t, n] of counts) {
      if (n >= 2 && n > bestCount) {
        bestType = t;
        bestCount = n;
      }
    }
    if (side.relics.puzzle) {
      const n = this.puzzleElements(sideKey);
      if (n > side.puzzleCount) {
        const v = relicValue("puzzle", side.relics.puzzle);
        this.emitRelic(sideKey, "puzzle", { pop: `🔺 +${n * v}`, text: `🔺 Enigma do Milênio: ${n} elementos em campo, +${n * v} ATK para todos.` });
      }
      side.puzzleCount = n;
    }
    const prev = side.synergyType;
    const prevCount = side.synergyCount;
    side.synergyType = bestType;
    side.synergyCount = bestCount;
    side.synergyTypePt = bestType ? TYPE_PT[bestType] || bestType : null;
    const bonus = bestType ? synergyBonus(bestCount) : 0;
    const bonusPct = bestType ? synergyPct(bestCount) : 0;
    for (const mon of side.zones) {
      if (!mon) continue;
      mon.synBonus = bonus;
      mon.synPct = bonusPct;
      const { maxHp } = this.getStats(mon);
      if (mon.damageTaken >= maxHp) mon.damageTaken = maxHp - 1; // perder a sinergia nunca mata
    }
    if (prev !== bestType || prevCount !== bestCount) {
      this.emit({
        type: "synergy",
        side: sideKey,
        active: Boolean(bestType),
        typePt: side.synergyTypePt,
        count: bestCount,
        bonus,
        text: bestType
          ? `✨ ${sideKey === "player" ? "Você ativou" : "Oponente ativou"} sinergia ${side.synergyTypePt} ×${bestCount}: +${bonus} ATK/HP.`
          : `Sinergia ${sideKey === "player" ? "sua" : "do oponente"} desfeita.`,
      });
    }
  }

  recalcAllSynergy() {
    this.recalcSynergy("player");
    this.recalcSynergy("enemy");
  }

  living(sideKey) {
    return this.state[sideKey].zones.map((mon, lane) => (mon ? { mon, lane } : null)).filter(Boolean);
  }

  strongest(sideKey, filter = null) {
    const alive = this.living(sideKey).filter((s) => (filter ? filter(s) : true));
    if (!alive.length) return null;
    alive.sort((a, b) => this.getStats(b.mon).atk - this.getStats(a.mon).atk);
    return alive[0];
  }

  // ==================== MAGIAS & ARMADILHAS ====================

  castSpell(sideKey, lane, card) {
    const oppKey = OTHER[sideKey];
    const own = this.state[sideKey];
    const opp = this.state[oppKey];
    const prof = card.spellProfile || { kind: "equip", atkBonus: 300, hpBonus: 150, vfx: "equip", badge: "✨ MAGIA" };
    const isTrap = card.category === "Trap";
    const extraInf = sideKey === "enemy" ? this.state.infiniteBonus : 0;
    const who = sideKey === "player" ? "Sua" : "Do oponente:";

    if (opp.eyeLeft > 0) {
      opp.eyeLeft--;
      own.graveyard++;
      this.emitRelic(oppKey, "eye", { card, pop: "👁️ ANULADA", text: `👁️ Olho do Milênio previu e anulou ${isTrap ? "a armadilha" : "a magia"} ${card.name}.` });
      return;
    }
    if (opp.wardLeft > 0) {
      opp.wardLeft--;
      own.graveyard++;
      this.emitRelic(oppKey, "eye", { card, pop: "🛡️ ANULADA", text: `🛡️ Selo Anti-Magia anulou ${isTrap ? "a armadilha" : "a magia"} ${card.name}.` });
      return;
    }
    if (isTrap) {
      const jinzo = this.living(oppKey).find((s) => this.hasEffect(s.mon, "negate_traps"));
      if (jinzo) {
        own.graveyard++;
        this.emit({
          type: "keyword",
          keyword: "negate_traps",
          side: oppKey,
          lane: jinzo.lane,
          card,
          pop: "🚫 ANULADA",
          text: `🚫 ${jinzo.mon.card.name} anulou a armadilha ${card.name}.`,
        });
        return;
      }
    }

    const targets = [];
    const kills = [];
    const extra = {};
    let toGraveyard = true;
    let banner = prof.badge;

    const push = (side, ln, mon, kind, amount, text) =>
      targets.push({ side, lane: ln, uid: mon?.uid ?? null, element: mon?.card.element || "Neutral", kind, amount, text });

    const hostileDamage = (slot, dmg) => {
      if (this.hasEffect(slot.mon, "spellproof")) return push(oppKey, slot.lane, slot.mon, "immune", 0, "✨ IMUNE");
      const res = this.applyDamage(slot.mon, dmg);
      push(oppKey, slot.lane, slot.mon, res.sturdy ? "sturdy" : "dmg", res.applied, res.sturdy ? "🛡️ 1 HP" : `-${res.applied}`);
      if (res.died) kills.push([oppKey, slot.lane]);
    };
    const selfDamage = (slot, dmg) => {
      const res = this.applyDamage(slot.mon, dmg);
      push(sideKey, slot.lane, slot.mon, res.sturdy ? "sturdy" : "dmg", res.applied, res.sturdy ? "🛡️ 1 HP" : `-${res.applied}`);
      if (res.died) kills.push([sideKey, slot.lane]);
    };
    const takeLaneQueue = (ln) => {
      const q = { buff: own.laneBuffs[ln], equips: own.laneEquips[ln] };
      own.laneBuffs[ln] = 0;
      own.laneEquips[ln] = [];
      return q;
    };
    const millEnemy = (n, element) => {
      const milled = this.millDeck(oppKey, n);
      targets.push({ side: oppKey, lane, uid: null, element, kind: "mill", amount: milled.length, text: `-${milled.length} DECK` });
      return milled.length;
    };
    const laneBuff = (sideObj, sKey, ln, amount, element, text) => {
      sideObj.laneBuffs[ln] += amount;
      targets.push({ side: sKey, lane: ln, uid: null, element, kind: amount >= 0 ? "buff" : "debuff", amount, text });
    };

    let log = "";
    switch (prof.kind) {
      case "raigeki": {
        const enemies = this.living(oppKey);
        if (enemies.length) {
          enemies.forEach((t) => hostileDamage(t, prof.power));
          log = `⚡ ${who} Raigeki atingiu ${enemies.length} monstro(s) (-${prof.power} HP).`;
        } else {
          millEnemy(1, "Thunder");
          log = `⚡ ${who} Raigeki queimou 1 carta do deck inimigo.`;
        }
        break;
      }
      case "board_wipe": {
        this.living(oppKey).forEach((t) => hostileDamage(t, prof.enemyDmg));
        this.living(sideKey).forEach((t) => selfDamage(t, prof.allyDmg));
        log = `🕳️ ${who} ${card.name} devastou o campo.`;
        break;
      }
      case "reborn": {
        const revived = this.popStrongestDead(sideKey) || this.popStrongestDead(oppKey);
        if (revived && !own.zones[lane]) {
          const q = takeLaneQueue(lane);
          const mon = this.createMonster(sideKey, revived, q.buff + extraInf + 150, extraInf + 150, q.equips);
          own.zones[lane] = mon;
          extra.summoned = { side: sideKey, lane, uid: mon.uid, card: revived };
          push(sideKey, lane, mon, "buff", 0, "✝️ REVIVEU");
          banner = `✝️ ${revived.name}`;
          log = `✝️ ${who} ${card.name} ressuscitou ${revived.name}.`;
        } else {
          laneBuff(own, sideKey, lane, 400, "Neutral", "+400 ATK");
          log = `✝️ ${who} ${card.name} abençoou a zona ${lane + 1} (+400 ATK).`;
        }
        break;
      }
      case "mind_control": {
        const stolen = this.strongest(oppKey, (s) => !this.hasEffect(s.mon, "spellproof"));
        if (stolen && !own.zones[lane]) {
          opp.zones[stolen.lane] = null;
          stolen.mon.sideKey = sideKey;
          own.zones[lane] = stolen.mon;
          extra.stolen = { fromSide: oppKey, fromLane: stolen.lane, toSide: sideKey, toLane: lane, uid: stolen.mon.uid };
          push(sideKey, lane, stolen.mon, "debuff", 0, "💜 DOMINADO");
          banner = `💜 ${stolen.mon.card.name}`;
          log = `💜 ${who} ${card.name} tomou o controle de ${stolen.mon.card.name}.`;
        } else {
          laneBuff(own, sideKey, lane, 400, "Neutral", "+400 ATK");
          log = `💜 ${who} ${card.name} canalizou +400 ATK na zona ${lane + 1}.`;
        }
        break;
      }
      case "equip": {
        toGraveyard = false;
        const target = this.strongest(sideKey);
        if (target) {
          const mult = 1;
          const atkAdd = Math.round(prof.atkBonus * RULES.equipMult);
          const hpAdd = Math.round(prof.hpBonus * RULES.equipMult);
          target.mon.bonusAtk += atkAdd;
          target.mon.baseMaxHp += hpAdd;
          target.mon.equips.push(card);
          extra.equipTarget = { side: sideKey, lane: target.lane, uid: target.mon.uid, mult };
          push(sideKey, target.lane, target.mon, "buff", atkAdd, `${mult === 2 ? "2x " : ""}+${atkAdd} ATK`);
          log = `🗡️ ${who} ${card.name} equipou ${target.mon.card.name} (+${atkAdd} ATK / +${hpAdd} HP).`;
        } else {
          own.laneBuffs[lane] += Math.round(prof.atkBonus * RULES.equipMult);
          own.laneEquips[lane].push(card);
          extra.equipTarget = { side: sideKey, lane, uid: null, mult: 1 };
          targets.push({ side: sideKey, lane, uid: null, element: "Neutral", kind: "buff", amount: prof.atkBonus, text: `+${prof.atkBonus} ATK` });
          log = `🗡️ ${who} ${card.name} aguarda o próximo monstro da zona ${lane + 1}.`;
        }
        break;
      }
      case "field": {
        const allies = this.living(sideKey);
        if (allies.length) {
          for (const a of allies) {
            a.mon.bonusAtk += prof.atkBonus;
            a.mon.baseMaxHp += prof.hpBonus;
            push(sideKey, a.lane, a.mon, "buff", prof.atkBonus, `+${prof.atkBonus}`);
          }
        } else {
          for (let i = 0; i < 3; i++) own.laneBuffs[i] += prof.atkBonus;
          targets.push({ side: sideKey, lane, uid: null, element: prof.element, kind: "buff", amount: prof.atkBonus, text: "CAMPO" });
        }
        log = `🌍 ${who} campo ${card.name} fortaleceu os aliados (+${prof.atkBonus} ATK/HP).`;
        break;
      }
      case "heal": {
        const allies = this.living(sideKey);
        if (allies.length) {
          for (const a of allies) {
            const amount = prof.healPct ? Math.round((this.getStats(a.mon).maxHp * prof.healPct) / 100) : prof.heal;
            const healed = Math.min(a.mon.damageTaken, amount);
            a.mon.damageTaken -= healed;
            const overflow = healed < amount ? Math.round((amount - healed) * (prof.overflow ?? 0.4)) : 0;
            a.mon.baseMaxHp += overflow;
            push(sideKey, a.lane, a.mon, "heal", healed + overflow, `+${healed + overflow} HP`);
          }
        } else {
          laneBuff(own, sideKey, lane, 250, "Water", "+250 ATK");
        }
        log = `💚 ${who} ${card.name} curou os aliados (${prof.healPct ? `+${prof.healPct}% do HP` : `+${prof.heal} HP`}).`;
        break;
      }
      case "burn": {
        const target = this.strongest(oppKey);
        if (target) {
          hostileDamage(target, prof.dmg);
          log = `🔥 ${who} ${card.name} atingiu ${target.mon.card.name} (-${prof.dmg}).`;
        } else {
          millEnemy(1, "Fire");
          log = `🔥 ${who} ${card.name} queimou 1 carta do deck inimigo.`;
        }
        break;
      }
      case "ward": {
        own.wardLeft += prof.count || 1;
        log = `🛡️ ${who} ${card.name}: as próximas ${prof.count || 1} Magias/Armadilhas inimigas serão anuladas.`;
        break;
      }
      case "burn_pct": {
        // 🔥 Dano em % do HP máx. do inimigo mais forte: escala contra os grandões
        const target = this.strongest(oppKey);
        if (target) {
          const dmg = Math.round((this.getStats(target.mon).maxHp * prof.pct) / 100);
          hostileDamage(target, dmg);
          log = `🔥 ${who} ${card.name} queimou ${target.mon.card.name} (-${prof.pct}% do HP: -${dmg}).`;
        } else {
          millEnemy(2, "Fire");
          log = `🔥 ${who} ${card.name} queimou 2 cartas do deck inimigo.`;
        }
        break;
      }
      case "team_buff": {
        // ⚔️ Dá keywords a TODO o seu time até o fim do turno (efeitos `temp`, removidos em endTurn)
        const allies = this.living(sideKey);
        if (allies.length) {
          for (const a of allies) {
            a.mon.allEffects = [...this.getEffects(a.mon).filter((e) => !prof.grants.some((g) => g.type === e.type && e.temp)), ...prof.grants.map((g) => ({ ...g, temp: true }))];
            push(sideKey, a.lane, a.mon, "buff", 0, prof.tag || "⚔️ TIME");
          }
          log = `⚔️ ${who} ${card.name}: todo o time ganhou ${prof.grants.map((g) => g.type).join(" + ")} neste turno.`;
        } else {
          laneBuff(own, sideKey, lane, 300, "Neutral", "+300 ATK");
          log = `⚔️ ${who} ${card.name} abençoou a zona ${lane + 1} (+300 ATK).`;
        }
        break;
      }
      case "mill": {
        const n = millEnemy(prof.millCount || 1, "Wind");
        const ally = this.strongest(sideKey);
        if (ally) {
          ally.mon.bonusAtk += 250;
          push(sideKey, ally.lane, ally.mon, "buff", 250, "+250 ATK");
        }
        log = `🏺 ${who} ${card.name} descartou ${n} carta(s) do deck inimigo.`;
        break;
      }
      case "debuff_all": {
        const enemies = this.living(oppKey);
        if (enemies.length) {
          for (const e of enemies) {
            if (this.hasEffect(e.mon, "spellproof")) push(oppKey, e.lane, e.mon, "immune", 0, "✨ IMUNE");
            else {
              e.mon.bonusAtk -= prof.debuff;
              push(oppKey, e.lane, e.mon, "debuff", prof.debuff, `-${prof.debuff} ATK`);
            }
          }
        } else {
          for (let i = 0; i < 3; i++) opp.laneBuffs[i] -= Math.round(prof.debuff * 0.7);
          targets.push({ side: oppKey, lane, uid: null, element: "Neutral", kind: "debuff", amount: prof.debuff, text: `-${prof.debuff} ATK` });
        }
        log = `🕸️ ${who} ${card.name} enfraqueceu o campo inimigo (-${prof.debuff} ATK).`;
        break;
      }
      case "aoe_dmg": {
        const enemies = this.living(oppKey);
        if (enemies.length) enemies.forEach((e) => hostileDamage(e, prof.dmg));
        else {
          for (let i = 0; i < 3; i++) opp.laneBuffs[i] -= 250;
          targets.push({ side: oppKey, lane, uid: null, element: "Wind", kind: "debuff", amount: 250, text: "-250 ZONA" });
        }
        log = `🌪️ ${who} ${card.name} varreu o campo inimigo (-${prof.dmg} HP).`;
        break;
      }
      case "ritual": {
        const plan = this.ritualPlan(sideKey, card);
        const mcard = plan ? this.cardDb.byId.get(plan.def.monster) : null;
        if (plan && mcard && !own.zones[lane]) {
          // 🔮 Ritual jogável: paga o custo (BANE do Cemitério/mão) e invoca o monstro Ritual (carta azul, só do duelo)
          const gone = [];
          for (const i of [...plan.gy].sort((a, b) => b - a)) {
            const [c] = own.graveyardMonsters.splice(i, 1);
            own.graveyard = Math.max(0, own.graveyard - 1);
            own.banished.push(c);
            gone.push(c);
          }
          for (const i of [...plan.hand].sort((a, b) => b - a)) {
            const [hid] = own.hand.splice(i, 1);
            const c = this.cardDb.byId.get(hid);
            own.banished.push(c);
            gone.push(c);
          }
          const ex = RITUAL_RULES.exodia || {};
          if (plan.def.exodia && ex.contract === "win") {
            extra.banished = gone;
            extra.exodiaWin = true;
            banner = "🗿 EXODIA";
            log = `🗿 ${who} ${card.name}: as 5 peças de Exodia foram banidas!`;
            break;
          }
          const bonus = plan.def.exodia ? ex.bonus || 0 : plan.def.bonus || 0;
          const q = takeLaneQueue(lane);
          const mon = this.createMonster(sideKey, mcard, q.buff + extraInf + bonus, extraInf + bonus, q.equips);
          if (plan.def.exodia) mon.allEffects = [...this.getEffects(mon), { type: "spellproof" }];
          own.zones[lane] = mon;
          extra.summoned = { side: sideKey, lane, uid: mon.uid, card: mcard };
          extra.ritual = { banished: gone, monster: mcard };
          push(sideKey, lane, mon, "buff", 0, "🔮 RITUAL");
          banner = `🔮 ${mcard.name}`;
          log = `🔮 ${who} ${card.name} baniu ${gone.length} carta(s) e invocou ${mcard.name}!`;
          break;
        }
        const ally = this.strongest(sideKey);
        if (ally) {
          ally.mon.bonusAtk += prof.atkBonus;
          ally.mon.baseMaxHp += prof.hpBonus;
          push(sideKey, ally.lane, ally.mon, "buff", prof.atkBonus, `+${prof.atkBonus}`);
          log = `🔮 ${who} ritual ${card.name} abençoou ${ally.mon.card.name}.`;
        } else {
          const revived = this.popStrongestDead(sideKey);
          if (revived && !own.zones[lane]) {
            const q = takeLaneQueue(lane);
            const mon = this.createMonster(sideKey, revived, q.buff + extraInf + 200, extraInf + 200, q.equips);
            own.zones[lane] = mon;
            extra.summoned = { side: sideKey, lane, uid: mon.uid, card: revived };
            push(sideKey, lane, mon, "buff", 0, "🔮 INVOCADO");
            log = `🔮 ${who} ritual ${card.name} invocou ${revived.name}.`;
          } else {
            laneBuff(own, sideKey, lane, prof.atkBonus, "Neutral", `+${prof.atkBonus}`);
            log = `🔮 ${who} ritual ${card.name} preparou a zona ${lane + 1}.`;
          }
        }
        break;
      }
      default: {
        // Armadilhas (trap_snipe / trap_weaken)
        const target = this.strongest(oppKey);
        if (target) {
          if (this.hasEffect(target.mon, "spellproof")) push(oppKey, target.lane, target.mon, "immune", 0, "✨ IMUNE");
          else {
            if (prof.debuff) target.mon.bonusAtk -= prof.debuff;
            if (prof.dmg) hostileDamage(target, prof.dmg);
            else push(oppKey, target.lane, target.mon, "debuff", prof.debuff, `-${prof.debuff} ATK`);
          }
          log = `🪤 ${who} armadilha ${card.name} atingiu ${target.mon.card.name}.`;
        } else {
          laneBuff(opp, oppKey, lane, -350, "Neutral", "-350 ATK");
          log = `🪤 ${who} armadilha ${card.name} armou emboscada na zona ${lane + 1}.`;
        }
      }
    }

    this.emit({
      type: "spell_cast",
      side: sideKey,
      lane,
      isTrap,
      card,
      profile: prof,
      targets,
      banner,
      ...extra,
      text: log,
    });

    for (const [sKey, ln] of kills) this.destroyMonster(sKey, ln, "spell");
    if (extra.exodiaWin) {
      this.finish(sideKey === "player");
      return;
    }
    if (toGraveyard) own.graveyard++;
    this.channelSpell(sideKey);
    this.recalcAllSynergy();
  }

  /** 🔮 Canalizar X/Y: cada Magia/Armadilha usada pelo seu lado dá +X ATK / +Y HP permanentes a quem a tem. */
  channelSpell(sideKey) {
    for (const { mon, lane } of this.living(sideKey)) {
      const ch = this.getEffect(mon, "channel");
      if (!ch) continue;
      // pct = ganho em % do ATK/HP ATUAL (acumula como juros); atk/hp = ganho fixo
      let dAtk = ch.atk || 0;
      let dHp = ch.hp || 0;
      if (ch.pct > 0) {
        const st = this.getStats(mon);
        dAtk += Math.round((st.atk * ch.pct) / 100);
        dHp += Math.round((st.maxHp * ch.pct) / 100);
      }
      mon.bonusAtk += dAtk;
      mon.baseMaxHp += dHp;
      this.emit({
        type: "keyword",
        keyword: "channel",
        side: sideKey,
        lane,
        uid: mon.uid,
        atk: dAtk,
        hp: dHp,
        pop: `🔮 +${dAtk}/${dHp}`,
        text: `🔮 Canalizar: ${mon.card.name} ganhou +${dAtk} ATK / +${dHp} HP.`,
      });
    }
  }

  // ==================== PASSOS ====================

  stepTurnBegin() {
    const s = this.state;
    s.activeLane = null;
    s.phase = "draw";
    this.emit({ type: "turn_start", turn: s.turn, text: `Turno ${s.turn}` });
    if (s.turn > 1) {
      for (const sideKey of ["player", "enemy"]) {
        s[sideKey].zones.forEach((mon, lane) => {
          const fury = mon && this.getEffect(mon, "fury");
          if (fury && fury.trigger !== "kill") {
            mon.bonusAtk += fury.value;
            this.emit({
              type: "keyword",
              keyword: "fury",
              side: sideKey,
              lane,
              uid: mon.uid,
              amount: fury.value,
              pop: `🔥 +${fury.value}`,
              text: `🔥 Fúria: ${mon.card.name} ganhou +${fury.value} ATK.`,
            });
          }
        });
      }
    }
    s.step = "DRAW";
    return 260;
  }

  /** Balança: bônus de HP se o deck do lado tem menos cartas que o do rival. */
  scaleBonus(sideKey) {
    this.lastScale = 0;
    const lv = this.relicLevel(sideKey, "scale");
    if (!lv) return 0;
    const s = this.state;
    if (s[sideKey].deck.length >= s[OTHER[sideKey]].deck.length) return 0;
    this.lastScale = relicValue("scale", lv);
    return this.lastScale;
  }

  /** Colar: traz para o topo o monstro com vantagem elemental sobre o rival da zona. */
  necklaceForesee(sideKey, lane) {
    const lv = this.relicLevel(sideKey, "necklace");
    if (!lv) return;
    const side = this.state[sideKey];
    const foe = this.state[OTHER[sideKey]].zones[lane];
    if (!foe) return;
    const top = this.cardDb.byId.get(side.deck[0]);
    // só substitui um monstro sem vantagem (nunca empurra magias/armadilhas para baixo)
    if (!top?.isMonster || hasElementalAdvantage(top.element, foe.card.element)) return;
    const n = Math.min(relicValue("necklace", lv), side.deck.length);
    let pick = -1;
    for (let i = 1; i < n; i++) {
      const c = this.cardDb.byId.get(side.deck[i]);
      if (c?.isMonster && hasElementalAdvantage(c.element, foe.card.element) && c.power >= top.power * 0.75) {
        pick = i;
        break;
      }
    }
    if (pick <= 0) return;
    const [id] = side.deck.splice(pick, 1);
    side.deck.unshift(id);
    const c = this.cardDb.byId.get(id);
    this.emitRelic(sideKey, "necklace", { lane, card: c, pop: "📿 previsto", text: `📿 Colar do Milênio previu ${c.name}, com vantagem sobre ${foe.card.name}.` });
  }

  /** Entra o monstro pendente (Recrutar/Resgate) da zona `lane`. */
  spawnPending(sideKey, lane) {
    const side = this.state[sideKey];
    const extraInf = sideKey === "enemy" ? this.state.infiniteBonus : 0;
    const card = side.pendingRecruit[lane];
    side.pendingRecruit[lane] = null;
    const q = { buff: side.laneBuffs[lane], equips: side.laneEquips[lane] };
    side.laneBuffs[lane] = 0;
    side.laneEquips[lane] = [];
    const mon = this.createMonster(sideKey, card, q.buff + extraInf, extraInf + this.scaleBonus(sideKey), q.equips);
    mon.scaleHp = this.lastScale;
    const rescued = side.pendingRescue[lane];
    side.pendingRescue[lane] = false;
    side.zones[lane] = mon;
    if (rescued) {
      const maxHp = this.getStats(mon).maxHp;
      mon.damageTaken = rescued === true ? Math.max(0, maxHp - 1) : Math.max(0, Math.min(maxHp - 1, Math.round(maxHp * (1 - rescued / 100))));
    }
    this.emit({
      type: "summon",
      side: sideKey,
      lane,
      uid: mon.uid,
      card,
      source: rescued ? "rescue" : "recruit",
      hpPct: rescued && rescued !== true ? rescued : 0,
      text: rescued ? `🚑 ${card.name} voltou do Cemitério na zona ${lane + 1} com ${rescued !== true ? `${rescued}% do HP` : "1 HP"}.` : `📣 ${card.name} entrou na zona ${lane + 1} (recrutado).`,
    });
    this.recalcSynergy(sideKey);
    return mon;
  }

  /**
   * 📣 Recrutar: o recrutado entra NA HORA (ainda neste turno) e já golpeia, sem revide, quem abateu o recrutador.
   * Resgate segue entrando no próximo turno. Repete se esse golpe abater alguém que também recruta (máx. 4 rodadas).
   */
  resolveRecruits(lane) {
    const s = this.state;
    for (let round = 0; round < 4; round++) {
      let acted = false;
      for (const sk of ["player", "enemy"]) {
        const side = s[sk];
        if (side.zones[lane] || !side.pendingRecruit[lane] || side.pendingRescue[lane]) continue;
        acted = true;
        this.spawnPending(sk, lane);
        const foe = s[OTHER[sk]].zones[lane];
        if (!foe || foe.dead) continue;
        this.executeStrike(sk, lane, { recruit: true });
        this.resolvePierce(sk, lane);
        this.resolvePierce(OTHER[sk], lane);
        for (const k of ["player", "enemy"]) if (s[k].zones[lane]?.dead) this.destroyMonster(k, lane, "combat");
      }
      if (!acted) break;
    }
  }

  // ==================== MÃO, RITUAIS E EXODIA ====================

  /** Custo de um Ritual (índices do Cemitério e da mão) ou null se ainda não dá para pagar. */
  ritualPlan(sideKey, card) {
    const def = RITUALS[card.id];
    if (!def) return null;
    const own = this.state[sideKey];
    if (def.exodia) {
      if (!RITUAL_RULES.exodia?.contract) return null;
      // peças na mão e no Cemitério (`rules.exodia.parts` = quantas das 5 o contrato exige; padrão 5)
      const gy = [];
      const hand = [];
      for (const pid of EXODIA_PARTS) {
        const h = own.hand.indexOf(pid);
        if (h >= 0) {
          hand.push(h);
          continue;
        }
        const g = own.graveyardMonsters.findIndex((c) => c.id === pid);
        if (g >= 0) gy.push(g);
      }
      if (hand.length + gy.length < (RITUAL_RULES.exodia.parts || 5)) return null;
      return { def, gy, hand };
    }
    const gy = ritualCost(own.graveyardMonsters, def.need, groupOf);
    return gy ? { def, gy, hand: [] } : null;
  }

  /** Carta da mão que PREENCHE uma zona vazia agora (Ritual pronto > Controle Mental > Reborn), ou null. */
  pickFiller(sideKey) {
    const own = this.state[sideKey];
    const oppKey = OTHER[sideKey];
    if (!own.hand.length || own.zones.every(Boolean)) return null;
    let best = null;
    own.hand.forEach((id, idx) => {
      const c = this.cardDb.byId.get(id);
      if (!c || c.isMonster) return;
      let score = 0;
      if (c.spellProfile?.kind === "ritual") {
        const plan = this.ritualPlan(sideKey, c);
        if (plan) score = 100 + (this.cardDb.byId.get(plan.def.monster)?.power || 0) / 100;
      } else if (c.spellProfile?.kind === "mind_control") {
        if (this.strongest(oppKey, (s) => !this.hasEffect(s.mon, "spellproof"))) score = 50;
      } else if (c.spellProfile?.kind === "reborn") {
        if (own.graveyardMonsters.length || this.state[oppKey].graveyardMonsters.length) score = 40;
      }
      if (score > 0 && (!best || score > best.score)) best = { idx, card: c, score };
    });
    return best;
  }

  /** Vale a pena usar esta carta da mão AGORA (com as 3 zonas ocupadas)? 0 = segura. */
  spellWorth(sideKey, card) {
    const own = this.state[sideKey];
    const oppKey = OTHER[sideKey];
    const foes = this.living(oppKey).length;
    const mine = this.living(sideKey);
    const kind = card.spellProfile?.kind;
    if (card.category === "Trap") return foes ? 2 : 0;
    switch (kind) {
      case "raigeki":
        return foes >= 2 || (foes >= 1 && own.deck.length === 0) ? 3 : 0;
      case "board_wipe":
        return foes > mine.length || (foes >= 1 && own.deck.length === 0) ? 3 : 0;
      case "equip":
        return mine.length ? 2 : 0;
      case "heal":
        return mine.some((m) => m.mon.damageTaken > 0) ? 2 : 0;
      case "burn":
      case "burn_pct":
      case "debuff_all":
        return foes ? 2 : 0;
      case "aoe_dmg":
        return foes >= 2 ? 2 : 0;
      case "team_buff":
        return mine.length >= 2 ? 2 : 0;
      case "ward":
        return this.state[oppKey].deck.length || this.state[oppKey].hand.length ? 1 : 0;
      case "mill":
        return this.state[oppKey].deck.length ? 1 : 0;
      case "reborn":
      case "mind_control":
      case "ritual":
        return 0; // preenchem zona vazia: ficam na mão até haver vaga e alvo
      default:
        return 1;
    }
  }

  /** Melhor carta de apoio da mão para usar agora (zonas ocupadas), ou null. */
  pickSupport(sideKey) {
    const own = this.state[sideKey];
    let best = null;
    own.hand.forEach((id, idx) => {
      const c = this.cardDb.byId.get(id);
      if (!c || c.isMonster) return;
      const w = this.spellWorth(sideKey, c);
      if (w > 0 && (!best || w > best.score)) best = { idx, card: c, score: w };
    });
    return best;
  }

  /** Guarda uma carta na mão; passou do limite, descarta a mais antiga que não é peça de Exodia. */
  pushHand(sideKey, card, lane) {
    const own = this.state[sideKey];
    own.hand.push(card.id);
    const part = EXODIA_PARTS.includes(card.id) && RITUAL_RULES.exodia?.hold;
    this.emit({
      type: "spell_hold",
      side: sideKey,
      lane,
      card,
      held: own.hand.length,
      part: !!part,
      text: part
        ? `🧩 ${sideKey === "player" ? "Você guardou" : "Oponente guardou"} ${card.name} (peça de Exodia ${own.hand.filter((x) => EXODIA_PARTS.includes(x)).length}/5).`
        : `🃏 ${sideKey === "player" ? "Você guardou" : "Oponente guardou"} ${card.name} na mão (${own.hand.length}).`,
    });
    const max = RULES.handMax || 6;
    while (own.hand.length > max) {
      let i = own.hand.findIndex((x) => !EXODIA_PARTS.includes(x));
      if (i < 0) i = 0;
      const [gone] = own.hand.splice(i, 1);
      const gc = this.cardDb.byId.get(gone);
      own.graveyard++;
      if (gc?.isMonster) own.graveyardMonsters.push(gc);
      this.emit({ type: "hand_discard", side: sideKey, card: gc, text: `🗑️ ${gc?.name || "Carta"} foi descartada (mão cheia).` });
    }
  }

  /** Exodia natural: as 5 partes na mão = vitória (se `rules.exodia.naturalWin`). */
  checkExodia() {
    if (!RITUAL_RULES.exodia?.naturalWin) return false;
    for (const sk of ["player", "enemy"]) {
      const h = this.state[sk].hand;
      if (EXODIA_PARTS.filter((p) => h.includes(p)).length >= (RITUAL_RULES.exodia.naturalParts || 5)) {
        this.emit({ type: "exodia_win", side: sk, text: `🗿 Exodia, o Proibido! ${sk === "player" ? "Você venceu" : "O oponente venceu"} com as 5 peças.` });
        this.finish(sk === "player");
        return true;
      }
    }
    return false;
  }

  /** Mão: monstros entram direto; Magias/Rituais/Armadilhas esperam o momento certo. Uma ação por batida. */
  stepDrawHand() {
    const s = this.state;
    if (this.checkExodia()) return 2400;
    const order = RULES.alternatePriority && s.turn % 2 === 0 ? ["enemy", "player"] : ["player", "enemy"];
    for (const sideKey of order) {
      const side = s[sideKey];
      const extraInf = sideKey === "enemy" ? s.infiniteBonus : 0;
      for (let lane = 0; lane < 3; lane++) {
        if (side.zones[lane]) continue;
        if (side.pendingRecruit[lane]) {
          this.spawnPending(sideKey, lane);
          return 460;
        }
        // vaga aberta: Ritual pronto / Controle Mental / Reborn da mão preenchem na hora
        const filler = this.pickFiller(sideKey);
        if (filler) {
          side.hand.splice(filler.idx, 1);
          this.emit({ type: "spell_draw", side: sideKey, lane, card: filler.card, fromHand: true });
          this.castSpell(sideKey, lane, filler.card);
          if (this.checkMatchOver()) return 2400;
          return 1050;
        }
        if (!side.deck.length) continue;
        this.necklaceForesee(sideKey, lane);
        const card = this.cardDb.byId.get(side.deck.shift());
        if (!card) return 100;
        if (card.isMonster && !(RITUAL_RULES.exodia?.hold && EXODIA_PARTS.includes(card.id))) {
          const q = { buff: side.laneBuffs[lane], equips: side.laneEquips[lane] };
          side.laneBuffs[lane] = 0;
          side.laneEquips[lane] = [];
          const mon = this.createMonster(sideKey, card, q.buff + extraInf, extraInf + this.scaleBonus(sideKey), q.equips);
          mon.scaleHp = this.lastScale;
          side.zones[lane] = mon;
          this.emit({
            type: "summon",
            side: sideKey,
            lane,
            uid: mon.uid,
            card,
            source: "deck",
            queuedBuff: q.buff,
            text: `${sideKey === "player" ? "Você invocou" : "Oponente invocou"} ${card.name} (${card.atk}/${card.hp}).`,
          });
          this.recalcSynergy(sideKey);
          if (mon.scaleHp) this.emitRelic(sideKey, "scale", { lane, uid: mon.uid, pop: `⚖️ +${mon.scaleHp} HP`, text: `⚖️ Balança do Milênio: ${card.name} entrou com +${mon.scaleHp} HP (deck em desvantagem).` });
          if (this.checkExodia()) return 2400;
          return 340;
        }
        // Magia/Armadilha/Ritual/peça de Exodia: vai para a mão e a vaga continua precisando de corpo
        this.pushHand(sideKey, card, lane);
        if (this.checkExodia()) return 2400;
        return 420;
      }
      // zonas ocupadas (ou sem corpos para comprar): usa UMA carta de apoio da mão, se valer a pena
      const full = side.zones.every(Boolean) || side.deck.length === 0;
      if (full) {
        const pick = this.pickSupport(sideKey);
        if (pick) {
          side.hand.splice(pick.idx, 1);
          const lane = side.zones.findIndex((z) => z) >= 0 ? side.zones.findIndex((z) => z) : 1;
          this.emit({ type: "spell_draw", side: sideKey, lane, card: pick.card, fromHand: true });
          this.castSpell(sideKey, lane, pick.card);
          if (this.checkMatchOver()) return 2400;
          return 1050;
        }
      }
    }
    if (this.checkMatchOver()) return 2400;
    s.phase = "combat";
    s.step = "CALC";
    s.lane = 0;
    return 300;
  }

  /** Uma ação de compra por batida (legibilidade). Jogador primeiro, depois oponente. */
  stepDraw() {
    if (RULES.handLogic) return this.stepDrawHand();
    return this.stepDrawLegacy();
  }

  /** Regra antiga (standby): mantida só para A/B nas simulações (`RULES.handLogic = false`). */
  stepDrawLegacy() {
    const s = this.state;
    const order = RULES.alternatePriority && s.turn % 2 === 0 ? ["enemy", "player"] : ["player", "enemy"];
    for (const sideKey of order) {
      const side = s[sideKey];
      const extraInf = sideKey === "enemy" ? s.infiniteBonus : 0;
      // 🃏 Standby: com as 3 zonas ocupadas (ou sem deck para comprar), usa uma Magia da mão por batida
      if (RULES.spellStandby && side.hand.length && (side.zones.every(Boolean) || side.deck.length === 0)) {
        const hid = side.hand.shift();
        const hcard = this.cardDb.byId.get(hid);
        if (hcard) {
          this.emit({ type: "spell_draw", side: sideKey, lane: 1, card: hcard, fromHand: true });
          this.castSpell(sideKey, 1, hcard);
          if (this.checkMatchOver()) return 2400;
          return 1050;
        }
      }
      for (let lane = 0; lane < 3; lane++) {
        if (side.zones[lane]) continue;

        const takeQueue = () => {
          const q = { buff: side.laneBuffs[lane], equips: side.laneEquips[lane] };
          side.laneBuffs[lane] = 0;
          side.laneEquips[lane] = [];
          return q;
        };

        if (side.pendingRecruit[lane]) {
          this.spawnPending(sideKey, lane);
          return 460;
        }

        if (!side.deck.length) continue;
        this.necklaceForesee(sideKey, lane);
        const card = this.cardDb.byId.get(side.deck.shift());
        if (!card) return 100;

        if (card.isMonster) {
          const q = takeQueue();
          const mon = this.createMonster(sideKey, card, q.buff + extraInf, extraInf + this.scaleBonus(sideKey), q.equips);
          mon.scaleHp = this.lastScale;
          side.zones[lane] = mon;
          this.emit({
            type: "summon",
            side: sideKey,
            lane,
            uid: mon.uid,
            card,
            source: "deck",
            queuedBuff: q.buff,
            text: `${sideKey === "player" ? "Você invocou" : "Oponente invocou"} ${card.name} (${card.atk}/${card.hp}).`,
          });
          this.recalcSynergy(sideKey);
          if (mon.scaleHp) this.emitRelic(sideKey, "scale", { lane, uid: mon.uid, pop: `⚖️ +${mon.scaleHp} HP`, text: `⚖️ Balança do Milênio: ${card.name} entrou com +${mon.scaleHp} HP (deck em desvantagem).` });
          return 340;
        }

        if (RULES.spellStandby && !side.zones.every(Boolean) && !(RULES.spellStandbyExempt || []).includes(card.spellProfile?.kind)) {
          // zonas vazias: a Magia fica na mão (standby) e a vaga continua precisando de monstro
          side.hand.push(card.id);
          this.emit({
            type: "spell_hold",
            side: sideKey,
            lane,
            card,
            held: side.hand.length,
            text: `🃏 ${sideKey === "player" ? "Você guardou" : "Oponente guardou"} ${card.name} na mão (standby ${side.hand.length}) — só entra com as 3 zonas ocupadas.`,
          });
          return 420;
        }
        this.emit({ type: "spell_draw", side: sideKey, lane, card });
        this.castSpell(sideKey, lane, card);
        if (this.checkMatchOver()) return 2400;
        return 1050;
      }
    }

    if (this.checkMatchOver()) return 2400;
    s.phase = "combat";
    s.step = "CALC";
    s.lane = 0;
    return 300;
  }

  /** Avança até a próxima coluna com algo para resolver. */
  stepCalc() {
    const s = this.state;
    while (s.lane < 3) {
      const p = s.player.zones[s.lane];
      const e = s.enemy.zones[s.lane];
      if (!p && !e) {
        s.lane++;
        continue;
      }
      s.activeLane = s.lane;
      if (p && e) {
        let pAdv = hasElementalAdvantage(p.card.element, e.card.element);
        let eAdv = hasElementalAdvantage(e.card.element, p.card.element);
        const opposed = isOpposed(p.card.element, e.card.element);
        if (opposed) {
          // Luz × Trevas: o mais forte (ATK atual) golpeia primeiro; empate = simultâneo
          const pa = this.getStats(p).atk;
          const ea = this.getStats(e).atk;
          pAdv = pa > ea;
          eAdv = ea > pa;
        }
        // ⚡ Primeiro Golpe dá prioridade; se os dois têm prioridade (elemento ou keyword), vira simultâneo
        const pFirst = this.hasEffect(p, "first_strike");
        const eFirst = this.hasEffect(e, "first_strike");
        const pPri = pAdv || pFirst;
        const ePri = eAdv || eFirst;
        const viaFirst = (pPri && !ePri && !pAdv) || (ePri && !pPri && !eAdv);
        pAdv = pPri && !ePri;
        eAdv = ePri && !pPri;
        s.advantageSide = pAdv ? "player" : eAdv ? "enemy" : null;
        this.emit({
          type: "combat_calc",
          lane: s.lane,
          advantageSide: s.advantageSide,
          opposed,
          viaFirst,
          firstStrike: pFirst || eFirst ? (pFirst && !eFirst ? "player" : eFirst && !pFirst ? "enemy" : "both") : null,
          player: { uid: p.uid, card: p.card, ...this.getStats(p) },
          enemy: { uid: e.uid, card: e.card, ...this.getStats(e) },
        });
        s.step = "STRIKE";
        return 560;
      }
      return this.resolveOneSided(s.lane);
    }
    return this.endTurn();
  }

  endTurn() {
    const s = this.state;
    s.activeLane = null;
    this.payLegacies();
    for (const sk of ["player", "enemy"]) {
      for (const mon of s[sk].zones) if (mon?.allEffects?.some((e) => e.temp)) mon.allEffects = mon.allEffects.filter((e) => !e.temp);
    }
    s.turn++;
    s.step = "TURN_BEGIN";
    if (s.turn > TURN_HARD_CAP) return this.forceDecision();
    return 480;
  }

  resolveOneSided(lane) {
    const s = this.state;
    const attackerSide = s.player.zones[lane] ? "player" : "enemy";
    const defenderSide = OTHER[attackerSide];
    const attacker = s[attackerSide].zones[lane];

    if (RULES.directHitLoses) {
      // ⚔️ Golpe sem defesa: zona vazia levando ataque = 1 golpe e o duelo acaba (deck vazio não perde sozinho)
      this.emit({
        type: "direct_attack",
        attackerSide,
        lane,
        uid: attacker.uid,
        element: attacker.card.element,
        milled: null,
        lethal: true,
        text: `⚔️ ${attacker.card.name} atacou a zona ${lane + 1} sem defesa: golpe direto! ${attackerSide === "player" ? "Você venceu" : "Você perdeu"}.`,
      });
      this.finish(attackerSide === "player");
      return 2400;
    }
    if (s[defenderSide].deck.length > 0) {
      const milled = this.millDeck(defenderSide, 1);
      this.emit({
        type: "direct_attack",
        attackerSide,
        lane,
        uid: attacker.uid,
        element: attacker.card.element,
        milled: milled[0] || null,
        text: `💥 ${attacker.card.name} atacou direto: ${milled[0]?.name || "carta"} foi descartada.`,
      });
    } else {
      const targetLane = s[defenderSide].zones.findIndex((z) => z !== null);
      if (targetLane !== -1) {
        const target = s[defenderSide].zones[targetLane];
        const dmg = this.getStats(attacker).atk;
        const res = this.applyDamage(target, dmg, { deathtouch: this.hasEffect(attacker, "deathtouch") });
        s.stats[attackerSide].dmg += res.applied;
        this.emit({
          type: "flank_attack",
          attackerSide,
          lane,
          uid: attacker.uid,
          element: attacker.card.element,
          targetSide: defenderSide,
          targetLane,
          targetUid: target.uid,
          dmg: res.applied,
          sturdy: res.sturdy,
          died: res.died,
          text: `💥 ${attacker.card.name} flanqueou ${target.card.name} (-${res.applied}).`,
        });
        if (res.died) this.destroyMonster(defenderSide, targetLane, "combat");
        this.recalcSynergy(defenderSide);
      }
    }
    if (this.checkMatchOver()) return 2400;
    s.lane++;
    s.step = "CALC";
    return 700;
  }

  /**
   * Golpe individual (com Ataque Direto, Toque Mortífero, Sobrevida, Dreno, Reflexo, Perfurante, Fúria).
   * Emite `strike` e os `keyword` correspondentes.
   */
  executeStrike(attackerSide, lane, { firstStrike = false, counter = false, clash = false, recruit = false } = {}) {
    const s = this.state;
    const defenderSide = OTHER[attackerSide];
    const attacker = s[attackerSide].zones[lane];
    const defender = s[defenderSide].zones[lane];
    if (!attacker || !defender) return;

    const base = { attackerSide, defenderSide, lane, attackerUid: attacker.uid, defenderUid: defender.uid, firstStrike, counter, clash, recruit };

    if (this.hasEffect(attacker, "direct_strike") && s[defenderSide].deck.length > 0) {
      // vários Ataque Direto (próprio + campo): vale o maior
      const directN = Math.max(1, ...this.getEffects(attacker).filter((e) => e.type === "direct_strike").map((e) => e.value || 1));
      const milled = this.millDeck(defenderSide, directN);
      this.emit({ type: "strike", ...base, dmg: 0, phantom: true, element: attacker.card.element });
      this.emit({
        type: "keyword",
        keyword: "direct_strike",
        side: attackerSide,
        lane,
        uid: attacker.uid,
        pop: `👻 -${milled.length || 1} DECK`,
        text: `👻 ${attacker.card.name} atravessou e descartou ${milled[0]?.name || "1 carta"}.`,
      });
      return;
    }

    let atk = this.getStats(attacker).atk;
    const ringLv = this.relicLevel(attackerSide, "ring");
    let ringed = false;
    if (ringLv && this.strongest(defenderSide)?.mon === defender) {
      atk = Math.round(atk * (1 + relicValue("ring", ringLv) / 100));
      ringed = true;
    }
    const hpBefore = this.getStats(defender).hp;
    const deathtouch = this.hasEffect(attacker, "deathtouch");
    const hit = this.applyDamage(defender, atk, { deathtouch });
    s.stats[attackerSide].dmg += hit.applied;

    this.emit({
      type: "strike",
      ...base,
      element: attacker.card.element,
      atk,
      dmg: hit.applied,
      overkill: Math.max(0, atk - hpBefore),
      lethal: hit.died,
      sturdy: hit.sturdy,
      deathtouch: hit.deathtouch,
      hpAfter: this.getStats(defender).hp,
      maxHp: this.getStats(defender).maxHp,
    });
    if (ringed) this.emitRelic(attackerSide, "ring", { lane, uid: attacker.uid, pop: `⭕ +${relicValue("ring", ringLv)}%`, text: `⭕ Anel do Milênio: golpe no mais forte (+${relicValue("ring", ringLv)}%).` });

    if (hit.sturdy) {
      this.emit({ type: "keyword", keyword: "sturdy", side: defenderSide, lane, uid: defender.uid, pop: "🛡️ 1 HP", text: `🛡️ ${defender.card.name} resistiu com 1 HP.` });
    } else if (hit.deathtouch) {
      this.emit({ type: "keyword", keyword: "deathtouch", side: defenderSide, lane, uid: defender.uid, pop: "☠️ LETAL", text: `☠️ Toque mortífero de ${attacker.card.name}.` });
    }

    const weaken = this.getEffects(attacker).find((e) => e.type === "weaken" && e.trigger !== "death");
    if (weaken && !hit.died && !defender.dead) this.applyWeaken(attackerSide, lane, attacker, weaken, "strike");

    const ls = this.getEffect(attacker, "lifesteal");
    if (ls && hit.applied > 0) {
      const heal = Math.min(attacker.damageTaken, Math.round((hit.applied * ls.value) / 100));
      if (heal > 0) {
        attacker.damageTaken -= heal;
        this.emit({ type: "keyword", keyword: "lifesteal", side: attackerSide, lane, uid: attacker.uid, amount: heal, pop: `🩸 +${heal}`, text: `🩸 ${attacker.card.name} drenou ${heal} HP.` });
      }
    }

    const ref = this.getEffect(defender, "reflect");
    if (ref && hit.applied > 0) {
      const back = Math.round((hit.applied * ref.value) / 100);
      if (back > 0) {
        const r = this.applyDamage(attacker, back);
        this.emit({
          type: "keyword",
          keyword: "reflect",
          side: attackerSide,
          lane,
          uid: attacker.uid,
          amount: r.applied,
          pop: r.sturdy ? "🛡️ 1 HP" : `🪞 -${r.applied}`,
          text: `🪞 ${defender.card.name} refletiu ${r.applied} de dano.`,
        });
      }
    }

    if (hit.died) {
      const rodLv = this.relicLevel(attackerSide, "rod");
      if (rodLv) {
        const own = s[attackerSide];
        own.rodStacks++;
        const total = own.rodStacks * relicValue("rod", rodLv);
        this.emitRelic(attackerSide, "rod", { lane, uid: attacker.uid, stacks: own.rodStacks, pop: `🪄 +${total}`, text: `🪄 Cetro do Milênio: ${own.rodStacks} abate(s), seus monstros têm +${total} ATK.` });
      }
      // Perfurante: só vale se vencer a batalha (abateu e continua vivo); resolvido em resolvePierce()
      if (this.getEffect(attacker, "piercing")) attacker.pendingPierce = true;
      const fury = this.getEffect(attacker, "fury");
      if (fury && fury.trigger === "kill" && !attacker.dead) {
        attacker.bonusAtk += fury.value;
        this.emit({ type: "keyword", keyword: "fury", side: attackerSide, lane, uid: attacker.uid, amount: fury.value, pop: `🔥 +${fury.value}`, text: `🔥 Fúria por abate: +${fury.value} ATK.` });
      }
    }
  }

  stepStrike() {
    const s = this.state;
    const lane = s.lane;
    const adv = s.advantageSide;
    if (adv) {
      this.executeStrike(adv, lane, { firstStrike: true });
      const defender = s[OTHER[adv]].zones[lane];
      const attacker = s[adv].zones[lane];
      if (defender && !defender.dead && attacker && !attacker.dead) {
        s.step = "COUNTER";
        return 520;
      }
    } else {
      // Simultâneo: os dois golpeiam com os stats atuais
      this.executeStrike("player", lane, { clash: true });
      this.executeStrike("enemy", lane, { clash: true });
    }
    s.step = "RESOLVE";
    return 440;
  }

  stepCounter() {
    const s = this.state;
    const counterSide = OTHER[s.advantageSide];
    this.executeStrike(counterSide, s.lane, { counter: true });
    s.step = "RESOLVE";
    return 440;
  }

  /** 🗡️ Perfurante: venceu a batalha = abateu o inimigo e sobreviveu à troca. */
  resolvePierce(sideKey, lane) {
    const mon = this.state[sideKey].zones[lane];
    if (!mon || !mon.pendingPierce) return;
    mon.pendingPierce = false;
    if (mon.dead) return;
    const pierce = this.getEffect(mon, "piercing");
    if (!pierce) return;
    const milled = this.millDeck(OTHER[sideKey], pierce.value || 1);
    if (milled.length) {
      this.emit({ type: "keyword", keyword: "piercing", side: sideKey, lane, uid: mon.uid, amount: milled.length, pop: `🗡️ -${milled.length} DECK`, text: `🗡️ Perfurante: venceu a batalha, -${milled.length} carta(s) do deck rival.` });
    }
  }

  stepResolve() {
    const s = this.state;
    const lane = s.lane;
    const e = s.enemy.zones[lane];
    const p = s.player.zones[lane];
    this.resolvePierce("player", lane);
    this.resolvePierce("enemy", lane);
    if (e?.dead) this.destroyMonster("enemy", lane, "combat");
    if (p?.dead) this.destroyMonster("player", lane, "combat");
    this.resolveRecruits(lane);
    this.recalcAllSynergy();
    if (this.checkMatchOver()) return 2400;
    s.lane++;
    s.step = "CALC";
    return 380;
  }

  checkMatchOver() {
    const s = this.state;
    if (s.step === "MATCH_END") return true;
    const empty = (sk) => {
      const side = s[sk];
      return side.deck.length === 0 && side.zones.every((z) => z === null) && side.pendingRecruit.every((r) => r === null) && !(RULES.handLogic && this.pickFiller(sk));
    };
    const pEmpty = empty("player");
    const eEmpty = empty("enemy");
    if (!pEmpty && !eEmpty) return false;
    this.finish(eEmpty); // destruição mútua no último monstro favorece o jogador
    return true;
  }

  /** Rede de segurança: decide pelo que sobrou (deck + campo). Não deve acontecer em jogo normal. */
  forceDecision() {
    const s = this.state;
    const score = (side) =>
      side.deck.length * 1000 + side.zones.reduce((acc, z) => acc + (z ? this.getStats(z).hp + this.getStats(z).atk : 0), 0);
    this.finish(score(s.player) >= score(s.enemy));
    return 2400;
  }

  finish(won) {
    const s = this.state;
    s.result = won ? "win" : "lose";
    s.step = "MATCH_END";
    s.activeLane = null;
    s.phase = "end";
    const earnedDp = won ? s.rewardDp : Math.max(5, Math.round(s.rewardDp * 0.15));
    this.emit({
      type: "match_end",
      won,
      earnedDp,
      wave: s.wave,
      turns: s.turn,
      stats: s.stats,
      text: won
        ? `🏆 Vitória contra ${s.challengeLabel}. +${earnedDp} DP.`
        : `💀 Derrota contra ${s.challengeLabel}. +${earnedDp} DP de consolação.`,
    });
  }
}

/**
 * Relógio que agenda as batidas do motor com velocidade 1x/2x/4x e pausa.
 * `onMatchEnd()` é chamado depois do intervalo pós-partida para iniciar a próxima.
 */
/** Teto de compensação (ms reais): só cobre aba oculta/atrasada; suspensão do computador não vira farm grátis. */
const CATCHUP_MAX_MS = 15 * 60 * 1000;
/** Atraso abaixo disso é jitter normal do timer e não entra na dívida. */
const CATCHUP_JITTER_MS = 100;

/**
 * Cronômetro externo: timer dentro de um Web Worker (o Chrome não estrangula timers de Worker como faz com
 * aba oculta: 1/s e depois 1/min). Sem Worker (Node, sim/) cai no setTimeout normal.
 */
class TickTimer {
  constructor(onTick) {
    this.onTick = onTick;
    this.worker = null;
    this.t = null;
    if (typeof Worker !== "undefined" && typeof Blob !== "undefined" && typeof URL !== "undefined" && URL.createObjectURL) {
      try {
        const src = "let t=null;onmessage=e=>{clearTimeout(t);if(e.data>=0)t=setTimeout(()=>postMessage(0),e.data)}";
        this.worker = new Worker(URL.createObjectURL(new Blob([src], { type: "text/javascript" })));
        this.worker.onmessage = () => this.onTick();
        this.worker.onerror = () => {
          this.worker = null; // Worker bloqueado (CSP etc.): volta ao setTimeout
        };
      } catch {
        this.worker = null;
      }
    }
  }

  set(ms) {
    this.cancel();
    if (this.worker) this.worker.postMessage(ms);
    else this.t = setTimeout(() => this.onTick(), ms);
  }

  cancel() {
    if (this.worker) this.worker.postMessage(-1);
    if (this.t) clearTimeout(this.t);
    this.t = null;
  }
}

export class BattleClock {
  constructor(engine, { onMatchEnd = null, onStep = null } = {}) {
    this.engine = engine;
    this.onMatchEnd = onMatchEnd;
    this.onStep = onStep;
    this.speed = 1;
    this.paused = false;
    this.timer = null; // truthy enquanto há batida agendada
    this.hold = 0; // ms extras pedidos pela UI (ex.: hit-stop ou cut-in longo)
    this.dueAt = 0; // quando a batida agendada deveria ocorrer (Date.now)
    this.debt = 0; // ms reais de atraso a compensar rodando batidas em lote
    this.catchingUp = false; // true durante um lote longo de recuperação (a UI não coreografa)
    this.ticker = new TickTimer(() => this.tick());
  }

  start(initialDelay = 600) {
    this.schedule(initialDelay);
  }

  setSpeed(speed) {
    this.speed = speed;
  }

  togglePause() {
    this.paused = !this.paused;
    if (this.paused) this.clear();
    else this.schedule(180);
    return this.paused;
  }

  /** A UI pode pedir para segurar a próxima batida (ms @1x) quando uma coreografia é longa. */
  requestHold(ms) {
    this.hold = Math.max(this.hold, ms);
  }

  clear() {
    this.ticker.cancel();
    this.timer = null;
    this.debt = 0;
  }

  /** Atraso real de uma batida de `baseMs` (@1x) na velocidade atual. */
  scaled(baseMs) {
    return Math.max(70, Math.round(baseMs / this.speed));
  }

  schedule(baseMs) {
    this.ticker.cancel();
    this.timer = null;
    if (this.paused) return;
    const total = baseMs + this.hold;
    this.hold = 0;
    const delay = this.scaled(total);
    this.dueAt = Date.now() + delay;
    this.timer = true;
    this.ticker.set(delay);
  }

  tick() {
    this.timer = null;
    if (this.paused) return;
    // atraso real (aba oculta, máquina ocupada): vira "dívida" e é paga rodando batidas extras
    const late = Date.now() - this.dueAt;
    if (late > CATCHUP_JITTER_MS) this.debt = Math.min(CATCHUP_MAX_MS, this.debt + late);
    if (this.engine.isOver()) {
      if (this.onMatchEnd) this.onMatchEnd();
      return;
    }
    let delay = this.engine.step();
    // compensação em lote: o motor é puro e leve, então só o último estado vai para a UI.
    // Lote longo (≥ 3 batidas) = `catchingUp`: a UI não coreografa cada batida (no celular, animar tudo
    // junto gerava mais atraso e mais lote: espiral de lag); ela redesenha o estado final no onStep.
    let n = 0;
    this.catchingUp = this.debt >= this.scaled(delay) * 3;
    while (this.debt >= this.scaled(delay) && !this.engine.isOver() && n++ < 5000) {
      this.debt -= this.scaled(delay);
      delay = this.engine.step();
    }
    this.catchingUp = false;
    this.onStep?.();
    this.schedule(delay);
  }
}
