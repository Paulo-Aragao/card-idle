/**
 * ArenaView — traduz os eventos do motor em coreografia (DOM + GSAP + Canvas VFX + som).
 *
 * Cada monstro em campo é um nó DOM persistente indexado pelo `uid` da instância do motor:
 * nada é recriado a cada evento, então as animações nunca são cortadas no meio.
 * `sync(state)` (chamado após cada batida) atualiza números, pilhas e destaques sem recriar nós.
 */

import { affixLabel, tierInfo } from "./fieldsData.js";
import { ELEMENT_INFO, FIELD_SPELLS, hasElementalAdvantage, elementIcon } from "./cardData.js";
import { RELICS, relicValue } from "./relicsData.js";
import { KEYWORD_META, formatEffectBadge, formatEffectTitle, formatEffectDesc } from "./effectsData.js";
import { cardImage } from "./cardFrame.js";
import { ELEMENT_PALETTE } from "./vfx.js";
import { sound } from "./sound.js";
import { setPortrait, setMood } from "./portraits.js";
import { FoeBackdrop } from "./backdrop.js";
import { juice, t, shake, settle, popText, tierOf, escapeHtml, replayClass } from "./fx.js";

/** Escreve texto só se mudou (trocar o nó de texto invalida o layout mesmo com o mesmo valor). */
function setText(el, text) {
  if (el && el.textContent !== text) el.textContent = text;
}

const gsap = () => window.gsap || null;
const PHASE_LABEL = { draw: "Compra", combat: "Combate", end: "Fim" };
const SPELL_KIND_LABEL = { Magic: "Magia", Trap: "Armadilha" };
const OTHER_SIDE = { player: "enemy", enemy: "player" };
/** Resumo curto (cabe no cartão) de um efeito contínuo. */
function passiveLine(eff) {
  switch (eff.type) {
    case "aura":
      return `+${eff.atk || 0} ATK${eff.hp ? ` / +${eff.hp} HP` : ""} para aliados ${formatEffectTitle(eff).replace("Aura ", "")}`;
    case "negate_traps":
      return "Armadilhas rivais não funcionam";
    case "spellproof":
      return "Imune a magias e armadilhas";
    case "grave_power":
      return `+${eff.value || 100} ATK por monstro no cemitério`;
    case "slayer":
      return `+${eff.value || 500} ATK por ${formatEffectTitle(eff).replace(/^Caçador | \(\+\d+\)$/g, "")} rival`;
    default:
      return formatEffectTitle(eff);
  }
}

// efeitos contínuos: não emitem evento próprio, então se anunciam ao entrar em campo
const PASSIVE_KEYWORDS = new Set(["aura", "negate_traps", "spellproof", "grave_power", "slayer"]);

export class ArenaView {
  constructor({ engine, vfx, onInspect, onLog, holdClock }) {
    this.engine = engine;
    this.vfx = vfx;
    this.onInspect = onInspect;
    this.onLog = onLog;
    this.holdClock = holdClock;
    this.units = new Map(); // uid -> unit
    this.deferred = new Set(); // uids que aparecem só quando a coreografia mandar
    this.moving = new Set(); // uids em animação de troca de zona
    this.hpLock = new Map(); // uid -> timestamp até quando o HP não deve ser atualizado
    this.hiddenChips = new Set(); // "side-lane" cuja ficha de recrutamento espera a revelação
    this.callouts = new Map();
    this.introToken = 0;
    this.endTimers = [];
    this.$ = (id) => document.getElementById(id);
    this.mat = this.$("mat");
    this.fxLayer = this.$("fx-layer");
    this.zones = {
      player: [0, 1, 2].map((i) => this.$(`zone-player-${i}`)),
      enemy: [0, 1, 2].map((i) => this.$(`zone-enemy-${i}`)),
    };
    this.piles = {
      player: { deck: this.$("player-deck"), gy: this.$("player-gy"), deckCount: this.$("player-deck-count"), gyCount: this.$("player-gy-count") },
      enemy: { deck: this.$("enemy-deck"), gy: this.$("enemy-gy"), deckCount: this.$("enemy-deck-count"), gyCount: this.$("enemy-gy-count") },
    };
    this.hands = { player: this.$("player-hand"), enemy: this.$("enemy-hand") };
    this.handShown = { player: "", enemy: "" };
    this.handOrigin = null; // lado cuja Magia sai da mão (a carta voa de lá)
    this.gems = [0, 1, 2].map((i) => this.$(`lane-gem-${i}`));
    this.synergyTags = { player: this.$("player-synergy"), enemy: this.$("enemy-synergy") };
    this.fieldSlots = { player: this.$("player-field"), enemy: this.$("enemy-field") };
    this.fieldShown = { player: null, enemy: null };
    for (const side of ["player", "enemy"]) {
      this.fieldSlots[side].addEventListener("click", () => {
        const id = this.fieldSlots[side].dataset.id;
        if (id) this.onInspect?.(id);
      });
    }
    this.backdrop = new FoeBackdrop(this.mat);
    this.cutin = this.$("cutin");
    this.banner = this.$("match-banner");
    this.calcBadge = null;
  }

  // ==================== utilidades ====================

  at(el) {
    return this.vfx.centerOf(el);
  }

  pop(el, text, kind, tier = 0, opts) {
    const c = this.at(el);
    popText(this.fxLayer, { x: c.x, y: c.y - (c.h || 0) * 0.15 }, text, kind, tier, opts);
  }

  palette(element) {
    return ELEMENT_PALETTE[element] || ELEMENT_PALETTE.Neutral;
  }

  lockHp(uid, ms) {
    if (uid == null) return;
    this.hpLock.set(uid, performance.now() + t(ms));
  }

  unlockHp(uid) {
    this.hpLock.delete(uid);
    this.syncUnit(uid);
  }

  pulsePile(el) {
    replayClass(el, "pulse");
  }

  // ==================== unidades ====================

  createUnit(mon) {
    const card = mon.card;
    const el = document.createElement("div");
    el.className = `unit side-${mon.sideKey}`;
    el.dataset.uid = mon.uid;
    el.style.setProperty("--el", `var(--el-${card.element.toLowerCase()})`);
    el.tabIndex = 0;
    el.setAttribute("role", "button");
    el.setAttribute("aria-label", `${card.name}, ver detalhes`);
    // keywords próprias; o Traço de Tribo aparece como contorno quando ativo
    const kw = (mon.ownEffects || card.effects)
      .map((eff) => {
        return `<span class="kw" data-kw="${eff.type}" title="${escapeHtml(formatEffectTitle(eff))}: ${escapeHtml(formatEffectDesc(eff))}">${escapeHtml(formatEffectBadge(eff))}</span>`;
      })
      .join("");
    const gearBadge = mon.gear?.length ? `<span class="unit-gear" title="Equipamentos: ${mon.gear.map((id) => this.engine?.cardDb?.byId.get(id)?.name || id).join(", ")} (+${mon.gearAtk} ATK / +${mon.gearHp} HP)">🗡${mon.gear.length > 1 ? mon.gear.length : ""}</span>` : "";
    el.innerHTML = `
      <div class="unit-frame rf rar-${card.rarity}">
        <img class="card-sprite" src="${mon.foil ? cardImage(card, true) : card.image}" alt="" draggable="false" />
        <div class="unit-flash"></div>${gearBadge}
        <div class="kw-row">${kw}</div>
        <div class="equip-row"></div>
        <span class="el-badge">${elementIcon(card.element)}</span>
      </div>
      <div class="unit-name">${escapeHtml(card.name)}</div>
      <div class="unit-stats"><span class="unit-atk">⚔0</span><span class="unit-hp">♥0</span></div>
      <div class="hpbar"><i class="trail"></i><i class="fill"></i></div>`;
    const open = () => this.onInspect?.(card.id);
    el.addEventListener("click", open);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        open();
      }
    });
    const unit = {
      uid: mon.uid,
      el,
      img: el.querySelector(".card-sprite"),
      atkEl: el.querySelector(".unit-atk"),
      hpEl: el.querySelector(".unit-hp"),
      fill: el.querySelector(".fill"),
      trail: el.querySelector(".trail"),
      equipRow: el.querySelector(".equip-row"),
      kwRow: el.querySelector(".kw-row"),
      side: mon.sideKey,
      lastAtk: null,
      lastHp: null,
      equipCount: 0,
    };
    this.units.set(mon.uid, unit);
    return unit;
  }

  findMon(state, uid) {
    for (const side of ["player", "enemy"]) {
      const lane = state[side].zones.findIndex((m) => m && m.uid === uid);
      if (lane !== -1) return { mon: state[side].zones[lane], side, lane };
    }
    return null;
  }

  placeUnit(unit, side, lane) {
    const zone = this.zones[side][lane];
    if (unit.el.parentElement !== zone) zone.appendChild(unit.el);
    unit.side = side;
    unit.el.classList.toggle("side-player", side === "player");
    unit.el.classList.toggle("side-enemy", side === "enemy");
  }

  /** Animação de entrada de um monstro. */
  /** Monstro entra já equipado (inventário): brilho de aço + tinido. */
  gearGlint(unit, side) {
    const c = this.at(unit.el);
    if (!juice.reduced) {
      this.vfx.ring(c.x, c.y, { color: "#cfe3ff", maxR: 46, life: 0.4, thickness: 2 });
      this.vfx.burst(c.x, c.y, { palette: ["#ffffff", "#cfe3ff", "#8aa8d0"], count: 10, speed: 120, gravity: 0, life: 0.35 });
    }
    unit.el.classList.remove("gear-in");
    void unit.el.offsetWidth;
    unit.el.classList.add("gear-in");
    if (side === "player") sound.playGearEquip(false, true);
  }

  appear(unit, { source = "deck", side = "player", rarity = "common", element = "Neutral" } = {}) {
    const g = gsap();
    const dir = side === "player" ? 1 : -1;
    const c = this.at(unit.el);
    const pal = this.palette(element);
    if (source === "recruit") this.vfx.pillar(c.x, c.y + (c.h || 0) / 2, { palette: ELEMENT_PALETTE.Water, width: 40 });
    if (rarity === "secret") {
      // entrada de Deus / fusão extrema: flash, anéis prismáticos, pilar e tremor
      this.vfx.flashScreen("#ffffff", 0.55, 0.3);
      ["#ff5070", "#ffbe3c", "#46c8ff", "#be6eff"].forEach((color, i) =>
        setTimeout(() => this.vfx.ring(c.x, c.y, { color, maxR: 60 + i * 30, life: 0.6, thickness: 2 }), t(i * 70))
      );
      this.vfx.pillar(c.x, c.y + (c.h || 0) / 2, { palette: ELEMENT_PALETTE.Gold, width: 56, life: 1 });
      this.vfx.rise(c.x, c.y + 30, 90, { palette: ["#ff5070", "#ffbe3c", "#78f078", "#46c8ff", "#be6eff"], count: 50 });
      shake(this.mat, 6);
      this.holdClock?.(500);
    } else if (rarity === "legend" || rarity === "super") {
      const legend = rarity === "legend";
      this.vfx.ring(c.x, c.y, { color: legend ? "#b452f0" : "#ffa21a", maxR: 70, life: 0.5 });
      if (legend) this.vfx.ring(c.x, c.y, { color: "#3aa8f0", maxR: 50, life: 0.5 });
      this.vfx.rise(c.x, c.y + 30, 70, { palette: legend ? ["#b452f0", "#3aa8f0", "#e0a8ff", "#8cd0ff"] : ELEMENT_PALETTE.Gold, count: 26 });
    }
    this.vfx.burst(c.x, c.y + (c.h || 0) / 3, { palette: pal, count: 14, speed: 140, gravity: 200, life: 0.45, spread: Math.PI, angle: -Math.PI / 2 });
    if (!g) return;
    g.fromTo(
      unit.el,
      { y: -26 * dir, opacity: 0 },
      { y: 0, opacity: 1, duration: t(240) / 1000, ease: "back.out(2.2)", onComplete: () => settle(unit.el, "transform,opacity") }
    );
  }

  /** Atualiza números/barra de um uid a partir do estado atual. */
  syncUnit(uid, state = this.engine.state) {
    const unit = this.units.get(uid);
    if (!unit || !state) return;
    const found = this.findMon(state, uid);
    if (!found) return;
    const { mon } = found;
    const st = this.engine.getStats(mon);
    if (unit.lastAtk !== st.atk) {
      unit.atkEl.textContent = `⚔${st.atk}`;
      unit.atkEl.classList.toggle("up", st.atk > mon.card.atk);
      unit.atkEl.classList.toggle("down", st.atk < mon.card.atk);
      if (unit.lastAtk !== null) this.tick(unit.atkEl);
      unit.lastAtk = st.atk;
    }
    const locked = (this.hpLock.get(uid) || 0) > performance.now();
    if (!locked) {
      const pct = Math.max(0, Math.min(100, (st.hp / st.maxHp) * 100));
      if (unit.lastHp !== st.hp) {
        unit.hpEl.textContent = `♥${st.hp}`;
        if (unit.lastHp !== null) this.tick(unit.hpEl);
        unit.lastHp = st.hp;
      }
      const sturdyBroken = Boolean(mon.sturdyUsed) || st.hp <= 1;
      if (unit.lastPct !== pct || unit.lastSturdy !== sturdyBroken) {
        unit.lastPct = pct;
        unit.lastSturdy = sturdyBroken;
        unit.fill.style.width = `${pct}%`;
        unit.fill.classList.toggle("mid", pct <= 60 && pct > 30);
        unit.fill.classList.toggle("low", pct <= 30);
        // trilha branca só recua depois (transition com atraso no CSS); nunca fica menor que o HP
        unit.trail.style.width = `${pct}%`;
        unit.el.classList.toggle("wounded", pct <= 35);
        const sturdyBadge = unit.kwRow.querySelector('[data-kw="sturdy"]');
        if (sturdyBadge) sturdyBadge.classList.toggle("broken", sturdyBroken);
      }
    }
    unit.el.classList.toggle("synergy", (mon.synBonus || 0) > 0);
    const gearCards = (mon.gear || []).map((id) => this.engine.cardDb.byId.get(id)).filter(Boolean);
    const nEq = gearCards.length + mon.equips.length;
    if (nEq !== unit.equipCount) {
      unit.equipCount = nEq;
      unit.equipRow.innerHTML = [...gearCards.map((eq) => ({ eq, gear: true })), ...mon.equips.map((eq) => ({ eq, gear: false }))]
        .slice(-3)
        .map(({ eq, gear }) => `<div class="equip-chip${gear ? " gear" : ""}" title="${escapeHtml(eq.name)}${gear ? " (Equipamento de inventário)" : ""}"><img src="${eq.artImage || eq.image}" alt="" /></div>`)
        .join("");
    }
  }

  tick(el) {
    replayClass(el, "tick"); // sem forçar layout a cada mudança de ATK/HP
  }

  // ==================== sincronização geral ====================

  sync(state) {
    if (!state) return;
    const live = new Set();
    for (const side of ["player", "enemy"]) {
      state[side].zones.forEach((mon, lane) => {
        if (!mon) return;
        live.add(mon.uid);
        if (this.deferred.has(mon.uid)) return;
        let unit = this.units.get(mon.uid);
        if (!unit) {
          unit = this.createUnit(mon);
          this.placeUnit(unit, side, lane);
          this.appear(unit, { side, rarity: mon.card.rarity, element: mon.card.element });
          if (mon.gear?.length) this.gearGlint(unit, side);
        } else if (!this.moving.has(mon.uid)) {
          this.placeUnit(unit, side, lane);
        }
        this.syncUnit(mon.uid, state);
      });
    }
    for (const [uid, unit] of this.units) {
      if (!live.has(uid) && !unit.dying) {
        unit.el.remove();
        this.units.delete(uid);
      }
    }

    // pilhas
    // rival preocupado com o deck acabando (só troca a posição do fundo, sem layout)
    const low = state.enemy.deck.length <= 8 && state.turn > 1;
    if (low !== (this.baseMood === "worried") && !this.moodLock) {
      this.baseMood = low ? "worried" : "neutral";
      if (["neutral", "worried"].includes(this.$("foe-avatar").dataset.mood)) this.mood(this.baseMood, 0);
    }
    for (const side of ["player", "enemy"]) {
      const p = this.piles[side];
      const s = state[side];
      this.syncField(side, s.field);
      setText(p.deckCount, String(s.deck.length));
      setText(p.gyCount, String(s.graveyard));
      this.syncHand(side, state);
      p.deck.classList.toggle("empty", s.deck.length === 0);
      p.deck.classList.toggle("low", s.deck.length > 0 && s.deck.length <= 8);
      const tag = this.synergyTags[side];
      if (s.synergyTypePt) {
        const bonus = s.zones.find((m) => m && m.synBonus)?.synBonus || 200;
        setText(tag, `Sinergia ${s.synergyTypePt} ×${s.synergyCount || 2} +${bonus}`);
        tag.title = "2 do mesmo Tipo em campo: +200 ATK/HP; 3: +400";
        tag.classList.remove("hidden");
      } else tag.classList.add("hidden");

      // fichas de zona vazia (buff pendente / recrutamento)
      s.zones.forEach((mon, lane) => {
        const zone = this.zones[side][lane];
        let chip = zone.querySelector(".zone-chip");
        let html = "";
        let cls = "";
        if (!mon) {
          if (s.pendingRecruit[lane] && !this.hiddenChips.has(`${side}-${lane}`)) {
            const rc = s.pendingRecruit[lane];
            html = `<img src="${rc.artImage || rc.image}" alt="" /><span><b>${escapeHtml(rc.name)}</b><small>📣 entra no próximo turno</small></span>`;
            cls = "recruit";
          } else if (s.laneBuffs[lane] > 0) html = `+${s.laneBuffs[lane]} ATK`;
          else if (s.laneBuffs[lane] < 0) {
            html = `${s.laneBuffs[lane]} ATK`;
            cls = "debuff";
          }
        }
        if (!html) chip?.remove();
        else {
          if (!chip) {
            chip = document.createElement("div");
            zone.appendChild(chip);
          }
          const className = `zone-chip ${cls}`;
          if (chip.className !== className) chip.className = className;
          if (chip._html !== html) {
            chip._html = html; // reescrever o mesmo HTML a cada batida recarregava a imagem e o layout
            chip.innerHTML = html;
          }
        }
      });
    }

    // colunas
    for (let lane = 0; lane < 3; lane++) {
      const p = state.player.zones[lane];
      const e = state.enemy.zones[lane];
      const gem = this.gems[lane];
      const pAdv = p && e && this.hasAdv(p, e);
      const eAdv = p && e && this.hasAdv(e, p);
      const gemClass = `lane-gem${pAdv ? " adv-player" : eAdv ? " adv-enemy" : ""}${state.activeLane === lane ? " is-active" : ""}`;
      if (gem.className !== gemClass) gem.className = gemClass;
      setText(gem, pAdv ? "▲ 1º" : eAdv ? "▼ 1º" : "VS");
      for (const side of ["player", "enemy"]) this.zones[side][lane].classList.toggle("is-active", state.activeLane === lane);
      if (p) this.units.get(p.uid)?.el.classList.toggle("adv", Boolean(pAdv));
      if (e) this.units.get(e.uid)?.el.classList.toggle("adv", Boolean(eAdv));
    }

    setText(this.$("turn-label"), `Turno ${state.turn}`);
    const chip = this.$("phase-chip");
    setText(chip, PHASE_LABEL[state.phase] || "");
    chip.classList.toggle("combat", state.phase === "combat");

    const score = (s) => s.deck.length + s.zones.filter(Boolean).length * 2.5;
    const ps = score(state.player);
    const es = score(state.enemy);
    const pct = Math.max(4, Math.min(96, Math.round((ps / Math.max(1, ps + es)) * 100)));
    if (this.lastMomentum !== pct) {
      this.lastMomentum = pct;
      this.$("momentum-fill").style.width = `${pct}%`;
    }
  }

  hasAdv(a, b) {
    return hasElementalAdvantage(a.card.element, b.card.element);
  }

  clearBoard() {
    for (const unit of this.units.values()) unit.el.remove();
    this.units.clear();
    this.deferred.clear();
    this.moving.clear();
    this.hpLock.clear();
    this.fxLayer.innerHTML = "";
    for (const side of ["player", "enemy"]) for (const z of this.zones[side]) z.innerHTML = "";
    this.hideCalc();
    this.hideCutin();
    this.hideBanner();
    this.endTimers?.forEach(clearTimeout);
    this.endTimers = [];
    this.backdrop.clearStage();
    this.hiddenChips.clear();
    for (const el of this.callouts.values()) el.remove();
    this.callouts.clear();
  }

  // ==================== eventos ====================

  handle(ev, state) {
    if (ev.type === "summon" || ev.type === "destroyed" || ev.type === "strike") this.moodFor(ev);
    switch (ev.type) {
      case "match_start":
        return this.onMatchStart(ev, state);
      case "turn_start":
        return this.hideCalc();
      case "summon":
        return this.onSummon(ev, state);
      case "spell_cast":
        return this.onSpell(ev, state);
      case "spell_hold":
        return this.onSpellHold(ev);
      case "spell_draw":
        this.handOrigin = ev.fromHand ? ev.side : null;
        return this.flashHandCard(ev.side, ev.card?.id);
      case "hand_discard":
        return this.onHandDiscard(ev);
      case "exodia_win":
        return this.onExodiaWin(ev);
      case "combat_calc":
        return this.onCalc(ev, state);
      case "strike":
        return this.onStrike(ev, state);
      case "keyword":
        return this.onKeyword(ev, state);
      case "destroyed":
        return this.onDestroyed(ev, state);
      case "direct_attack":
        return this.onDirect(ev, state);
      case "flank_attack":
        return this.onFlank(ev, state);
      case "mill":
        return this.onMill(ev, state);
      case "synergy":
        return this.onSynergy(ev, state);
      case "field_activate":
        return this.onFieldActivate(ev, state);
      case "relics_ready":
        return this.renderRelicBar(ev.side, ev.relics);
      case "relic_proc":
        return this.onRelicProc(ev, state);
      case "match_end":
        return this.onMatchEnd(ev, state);
      default:
        return null;
    }
  }

  /** Slot de Campo na pilha + tom do campo no lado do tapete. */
  syncField(side, field) {
    const id = field?.id || null;
    if (this.fieldShown[side] === id) return;
    this.fieldShown[side] = id;
    const slot = this.fieldSlots[side];
    const sideEl = slot.closest(".side");
    slot.classList.toggle("empty", !id);
    slot.dataset.id = id || "";
    slot.innerHTML = id ? `<img src="${field.artImage || field.image}" alt="" />` : "";
    slot.title = id ? `${field.name}: ${field.spellProfile.summary}` : side === "player" ? "Sem Magia de Campo" : "Oponente sem Magia de Campo";
    const color = id ? FIELD_SPELLS[id]?.color : null;
    sideEl.classList.toggle("has-field", !!color);
    if (color) sideEl.style.setProperty("--field-color", color);
  }

  /** Ícones das relíquias equipadas (cabeçalho = rival, barra de momento = você). */
  renderRelicBar(side, relics) {
    const bar = this.$(`${side}-relics`);
    if (!bar) return;
    bar.innerHTML = relics
      .map(({ id, level }) => {
        const r = RELICS[id];
        return `<span class="relic-pip" data-relic="${id}" style="--relic:${r.color}" title="${escapeHtml(`${r.name} (Nv ${level}): ${r.desc(relicValue(id, level))}`)}">${r.icon}</span>`;
      })
      .join("");
  }

  /**
   * Disparo de relíquia: o ícone sempre pisca e o número sobe na unidade;
   * o cartão de ativação aparece só na 1ª vez de cada relíquia no duelo (para não poluir).
   */
  onRelicProc(ev) {
    const pip = this.$(`${ev.side}-relics`)?.querySelector(`[data-relic="${ev.relic}"]`);
    if (pip) {
      pip.classList.remove("proc");
      void pip.offsetWidth;
      pip.classList.add("proc");
    }
    sound.playRelic(ev.relic);
    const unit = ev.uid != null ? this.units.get(ev.uid) : null;
    if (unit && ev.pop) {
      const c = this.at(unit.el);
      popText(this.fxLayer, { x: c.x, y: c.top - 4 }, ev.pop, "relic", 0);
    } else if (ev.pop) {
      const zone = ev.lane != null ? this.zones[ev.side]?.[ev.lane] : null;
      const c = zone ? this.at(zone) : this.at(this.mat);
      popText(this.fxLayer, { x: c.x, y: c.y }, ev.pop, "relic", 0);
    }
    this.relicSeen = this.relicSeen || new Set();
    const key = `${ev.side}-${ev.relic}`;
    if (this.relicSeen.has(key)) return;
    this.relicSeen.add(key);
    this.relicCallout(ev);
  }

  relicCallout(ev) {
    const r = RELICS[ev.relic];
    if (!r) return;
    const el = document.createElement("div");
    el.className = `relic-callout side-${ev.side}`;
    el.style.setProperty("--relic", r.color);
    el.innerHTML = `
      <span class="relic-callout-icon">${r.icon}</span>
      <div class="callout-text">
        <div class="callout-title">${escapeHtml(r.name)} <small>Nv ${ev.level}</small></div>
        <div class="callout-line">${escapeHtml(ev.text || r.desc(relicValue(ev.relic, ev.level)))}</div>
      </div>`;
    this.fxLayer.appendChild(el);
    if (!juice.reduced) {
      const c = this.at(this.mat);
      this.vfx.ring(c.x, ev.side === "player" ? this.mat.clientHeight * 0.75 : this.mat.clientHeight * 0.25, { color: r.color, maxR: 90, life: 0.6 });
    }
    const g = gsap();
    const life = Math.max(t(1400), 900);
    if (g) {
      g.fromTo(el, { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: 0.18, ease: "back.out(2)" });
      g.to(el, { opacity: 0, duration: 0.25, delay: life / 1000, onComplete: () => el.remove() });
    } else setTimeout(() => el.remove(), life);
  }

  onFieldActivate(ev) {
    const side = ev.side;
    // depois da tela de VS; o campo rival entra logo após o seu
    const delay = 1350 + (side === "enemy" ? 700 : 0);
    setTimeout(() => {
      const slot = this.fieldSlots[side];
      const sideEl = slot.closest(".side");
      this.showCutin({ card: ev.card, side, isTrap: false, profile: ev.card.spellProfile });
      const lv = ev.level > 1 ? ` Nv${ev.level}` : "";
      this.$("cutin-kind").textContent = `${side === "player" ? "Seu Campo" : "Campo do oponente"}${lv}${ev.affix ? ` · ${affixLabel(ev.affix)}` : ""}`;
      slot.dataset.level = ev.level > 1 ? `Nv${ev.level}` : "";
      if (ev.affix) slot.style.setProperty("--tier", tierInfo(ev.affix.tier).color);
      slot.classList.toggle("has-affix", !!ev.affix);
      slot.title = `${ev.card.name}${lv}: +${ev.atk} ATK / +${ev.hp} HP${ev.purity < 1 ? ` (pureza ${Math.round(ev.purity * 100)}%)` : ""}${ev.affix ? ` · ${affixLabel(ev.affix)}` : ""}`;
      sound.playFieldActivate();
      const color = FIELD_SPELLS[ev.card.id]?.color || "#7dffd2";
      const r = sideEl.getBoundingClientRect();
      const m = this.mat.getBoundingClientRect();
      const y = r.top - m.top + r.height / 2;
      if (!juice.reduced) {
        for (let i = 0; i < 4; i++) {
          const x = (m.width * (i + 0.5)) / 4;
          setTimeout(() => this.vfx.rise(x, y + r.height / 2, r.height, { palette: [color, "#ffffff", this.palette(ev.card.spellProfile.element || "Light")[0]], count: 18 }), t(i * 60));
        }
        this.vfx.flashScreen(color, 0.22);
      }
      slot.classList.remove("field-pop");
      void slot.offsetWidth;
      slot.classList.add("field-pop");
      sideEl.classList.add("field-wave");
      setTimeout(() => sideEl.classList.remove("field-wave"), 900);
      setTimeout(() => this.hideCutin(), Math.max(t(900), 600));
    }, t(delay));
  }

  onMatchStart(ev) {
    this.clearBoard();
    this.relicSeen = new Set();
    this.renderRelicBar("player", []);
    this.renderRelicBar("enemy", []);
    const d = ev.duelist;
    this.foe = d;
    this.moodLock = false;
    this.baseMood = "neutral";
    clearTimeout(this.moodTimer);
    setPortrait(this.$("foe-avatar"), d, { mood: "neutral" });
    this.backdrop.mood("neutral");
    this.$("foe-name").textContent = d.name;
    this.$("foe-title").textContent = d.title;
    this.$("foe-wave").textContent = d.label;
    this.$("reward-tag").textContent = `+${d.reward} DP`;

    // fundo = arte do rival; a apresentação (faixa diagonal + arte atravessando o campo) roda no palco da arena
    const token = ++this.introToken;
    const ready = this.backdrop.setFoe(d);
    // ninguém vendo (aba oculta/arena rolada para fora): só troca o fundo, sem intro nem som
    if (document.hidden || juice.offstage) return;
    this.holdClock?.(1000);
    sound.playWhoosh();
    Promise.race([ready, new Promise((r) => setTimeout(r, 600))]).then(() => {
      if (token !== this.introToken || this.foe !== d) return;
      this.backdrop.intro(d);
      if (!juice.reduced) setTimeout(() => token === this.introToken && sound.playHit(1), t(380));
    });
  }

  /**
   * Expressão do rival no cabeçalho (retratos). `ms` = volta ao neutro depois disso (0 = fica).
   * Só muda background-position + um pulinho GSAP (classe CSS se offline); nunca re-renderiza nada.
   */
  mood(mood, ms = 2500) {
    const el = this.$("foe-avatar");
    const slug = this.foe?.portrait;
    if (!slug || !el) return;
    clearTimeout(this.moodTimer);
    this.backdrop.mood(mood);
    if (setMood(el, slug, mood) && mood !== "neutral" && !juice.reduced) {
      const g = gsap();
      if (g) g.fromTo(el, { y: -3, scale: 1.08 }, { y: 0, scale: 1, duration: 0.28, ease: "back.out(3)", onComplete: () => settle(el, "transform") });
      else {
        el.classList.remove("mood-bump");
        void el.offsetWidth;
        el.classList.add("mood-bump");
      }
      sound.playPortraitMood?.(mood);
    }
    if (ms > 0) this.moodTimer = setTimeout(() => {
      if (this.moodLock) return;
      setMood(el, slug, this.baseMood || "neutral");
      this.backdrop.mood(this.baseMood || "neutral");
    }, t(ms));
  }

  /** Reações do rival aos eventos do duelo. */
  moodFor(ev) {
    if (this.moodLock) return;
    const rank = { common: 0, rare: 1, super: 2, legend: 3, secret: 4 };
    const r = rank[ev.card?.rarity] ?? 0;
    if (ev.type === "summon" && ev.card?.isMonster !== false) {
      if (ev.side === "enemy" && r >= 2) this.mood("happy");
      else if (ev.side === "player" && r >= 3) this.mood("surprised");
    } else if (ev.type === "destroyed" && ev.side === "enemy") this.mood("angry");
    else if (ev.type === "strike" && ev.defenderSide === "enemy" && ev.maxHp && ev.dmg >= ev.maxHp * 0.5 && !ev.lethal) this.mood("angry", 1600);
  }

  hideBanner() {
    this.banner.classList.add("hidden");
    this.banner.classList.remove("banner-end");
    this.banner.style.opacity = "";
    this.banner.innerHTML = "";
  }

  onSummon(ev, state) {
    const pile = this.piles[ev.side].deck;
    if (ev.source === "deck") {
      this.flyCard(pile, this.zones[ev.side][ev.lane], { back: true, duration: 190, reveal: { img: ev.card.image, rarity: ev.card.rarity } });
      sound.playDraw();
    }
    // a unidade é criada no sync (logo após a batida); aqui só preparamos som/raridade
    this.deferred.add(ev.uid);
    setTimeout(() => {
      this.deferred.delete(ev.uid);
      const found = this.findMon(this.engine.state, ev.uid);
      if (!found) return;
      const unit = this.units.get(ev.uid) || this.createUnit(found.mon);
      this.placeUnit(unit, found.side, found.lane);
      this.syncUnit(ev.uid);
      this.appear(unit, { source: ev.source, side: found.side, rarity: ev.card.rarity, element: ev.card.element });
      sound.playSummon(ev.card.rarity);
      if (ev.source === "rescue") {
        sound.playRecruitEnter();
        this.procCallout({ side: found.side, lane: found.lane, card: ev.card, keyword: "rescue", line: ev.hpPct ? `Resgatado: volta com ${ev.hpPct}% do HP!` : "Resgatado: volta com 1 HP!", ms: 900 });
      } else if (ev.source === "recruit") {
        sound.playRecruitEnter();
        this.procCallout({ side: found.side, lane: found.lane, card: ev.card, keyword: "recruit", line: "Recrutado: entrou em campo!", ms: 900 });
      } else {
        this.introEffects(unit, ev.card, found.side, found.lane);
      }
    }, t(ev.source === "deck" ? 150 : 40));
  }

  /** Ao entrar, as keywords da carta piscam; efeitos contínuos (que nunca "disparam") se anunciam. */
  introEffects(unit, card, side, lane) {
    if (!card.effects?.length) return;
    [...unit.kwRow.querySelectorAll(".kw")].forEach((b, i) => {
      setTimeout(() => {
        b.classList.remove("proc");
        void b.offsetWidth;
        b.classList.add("proc");
      }, t(260 + i * 140));
    });
    const passive = card.effects.find((e) => PASSIVE_KEYWORDS.has(e.type));
    if (passive) {
      setTimeout(() => {
        this.procCallout({ side, lane, card, keyword: passive.type, line: passiveLine(passive), ms: 1100, tone: "passive" });
        sound.playKeyword(passive.type);
      }, t(320));
    }
  }

  flyCard(fromEl, toEl, { back = false, img = null, duration = 200, onDone = null, reveal = null } = {}) {
    const g = gsap();
    if (!g || !fromEl || !toEl || juice.reduced) {
      onDone?.();
      return;
    }
    const a = this.at(fromEl);
    const b = this.at(toEl);
    const el = document.createElement("div");
    el.className = `flying-card${back ? " back" : ""}`;
    if (img) el.innerHTML = `<img class="card-sprite" src="${img}" alt="" />`;
    this.fxLayer.appendChild(el);
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    if (reveal?.img) {
      // carta comprada: sai de costas, desvira no meio do voo com brilho da raridade e pousa de frente
      el.classList.add(`rv-${reveal.rarity || "common"}`);
      const dur = t(duration) / 1000;
      const tl = g.timeline({ onComplete: () => { el.remove(); onDone?.(); } });
      tl.fromTo(el, { x: Math.round(a.x - w / 2), y: Math.round(a.y - h / 2), rotation: -8, opacity: 0.9, scale: 1 },
        { x: Math.round((a.x + b.x) / 2 - w / 2), y: Math.round((a.y + b.y) / 2 - h / 2) - 8, rotation: 0, scaleX: 0, scaleY: 1.18, duration: dur * 0.5, ease: "power2.in" });
      tl.add(() => {
        el.classList.remove("back");
        el.classList.add("revealed");
        el.innerHTML = `<img class="card-sprite" src="${reveal.img}" alt="" />`;
      });
      tl.to(el, { scaleX: 1.12, scaleY: 1.12, duration: dur * 0.2, ease: "power2.out" });
      tl.to(el, { x: Math.round(b.x - w / 2), y: Math.round(b.y - h / 2), scaleX: 1, scaleY: 1, duration: dur * 0.5, ease: "power2.inOut" });
      return;
    }
    g.fromTo(
      el,
      { x: Math.round(a.x - w / 2), y: Math.round(a.y - h / 2), rotation: -8, opacity: 0.9 },
      {
        x: Math.round(b.x - w / 2),
        y: Math.round(b.y - h / 2),
        rotation: 0,
        opacity: 1,
        duration: t(duration) / 1000,
        ease: "power2.inOut",
        onComplete: () => {
          el.remove();
          onDone?.();
        },
      }
    );
  }

  // ---------- magias ----------

  /** Magia comprada sem as 3 zonas ocupadas: fica em standby na mão (carta voa para a pilha do deck e some). */
  onSpellHold(ev) {
    const pile = this.piles[ev.side].deck;
    this.pop(pile, ev.part ? `🧩 peça ×${ev.held}` : `🃏 mão ×${ev.held}`, "info", 0, { rise: 26 });
    this.flyCard(pile, this.hands[ev.side], { back: true, duration: 170 });
    sound.playHold?.();
  }

  /** Faixa da mão: cartas guardadas (Magias, Rituais, Armadilhas, peças de Exodia). Seu lado de frente; o do rival de costas. */
  syncHand(side, state) {
    const ids = state[side].hand;
    const key = ids.join(",");
    if (this.handShown[side] === key) return;
    const prev = this.handShown[side] ? this.handShown[side].split(",") : [];
    this.handShown[side] = key;
    const row = this.hands[side];
    row.classList.toggle("empty", !ids.length);
    row.innerHTML = ids
      .map((id, i) => {
        const c = this.engine?.cardDb?.byId.get(id);
        const fresh = i >= prev.length ? " new" : "";
        const kind = !c ? "spell" : c.isMonster ? "part" : c.category === "Trap" ? "trap" : c.spellProfile?.kind === "ritual" ? "ritual" : "spell";
        if (side === "enemy") return `<span class="hand-card back${fresh}" data-id="${id}" title="Carta na mão do oponente"></span>`;
        return `<span class="hand-card kind-${kind}${fresh}" data-id="${id}" title="${c ? `${c.name}: ${c.spellProfile?.summary || c.desc || ""}` : ""}"><img src="${c?.artImage || c?.image || ""}" alt="" /></span>`;
      })
      .join("");
  }

  flashHandCard(side, id) {
    const el = id ? this.hands[side].querySelector(`.hand-card[data-id="${id}"]`) : null;
    if (el) el.classList.add("used");
  }

  onHandDiscard(ev) {
    this.pop(this.hands[ev.side], "🗑️ mão cheia", "info", 0, { rise: 22 });
    sound.playHold?.();
  }

  onExodiaWin(ev) {
    const c = this.at(this.mat);
    this.vfx.flashScreen("#ffd24a", 0.7, 0.4);
    this.vfx.runeCircle(c.x, c.y, { palette: ELEMENT_PALETTE.Gold, radius: 120, life: 1.2 });
    this.pop(this.mat, "🗿 EXODIA!", "crit", 3, { rise: 40 });
    sound.playSpell();
    shake(this.mat, 8);
  }

  onSpell(ev, state) {
    const isTrap = ev.isTrap;
    const prof = ev.profile;
    const pile = this.piles[ev.side].deck;
    const mid = this.mat;
    // pede tempo extra no relógio para a coreografia não atropelar a próxima batida
    this.holdClock?.(150);

    // trava HP dos alvos até o impacto da magia
    const IMPACT = 430;
    for (const tg of ev.targets) this.lockHp(tg.uid, IMPACT + 60);
    if (ev.summoned) this.deferred.add(ev.summoned.uid);
    if (ev.stolen) this.moving.add(ev.stolen.uid);

    const origin = this.handOrigin === ev.side ? this.hands[ev.side] : pile;
    this.handOrigin = null;
    this.flyCard(origin, mid, { img: ev.card.image, duration: 170 });
    setTimeout(() => this.showCutin(ev), t(130));
    if (isTrap) sound.playTrap();
    else sound.playSpell();

    const center = this.at(mid);
    this.vfx.runeCircle(center.x, center.y, { palette: isTrap ? ELEMENT_PALETTE.Trap : ELEMENT_PALETTE.Spell, radius: 90, life: 0.9 });

    setTimeout(() => this.spellImpact(ev, state), t(IMPACT));
    setTimeout(() => this.hideCutin(), t(860));
  }

  showCutin(ev) {
    const c = this.cutin;
    c.classList.toggle("trap", ev.isTrap);
    c.classList.toggle("enemy", ev.side === "enemy");
    this.$("cutin-img").src = ev.card.image;
    this.$("cutin-kind").textContent = `${SPELL_KIND_LABEL[ev.card.category] || "Magia"} ${ev.side === "enemy" ? "do oponente" : "sua"}`;
    this.$("cutin-name").textContent = ev.card.name;
    this.$("cutin-effect").textContent = ev.profile.summary || "";
    c.classList.remove("hidden");
    const g = gsap();
    if (g) {
      const dir = ev.side === "player" ? -1 : 1;
      g.fromTo(c, { opacity: 0, x: 80 * dir }, { opacity: 1, x: 0, duration: t(160) / 1000, ease: "power3.out", onComplete: () => settle(c) });
    }
  }

  hideCutin() {
    const g = gsap();
    if (g) g.to(this.cutin, { opacity: 0, duration: t(140) / 1000, onComplete: () => this.cutin.classList.add("hidden") });
    else this.cutin.classList.add("hidden");
  }

  targetEl(tg) {
    if (tg.uid != null && this.units.has(tg.uid)) return this.units.get(tg.uid).el.querySelector(".unit-frame");
    if (tg.kind === "mill") return this.piles[tg.side].deck;
    return this.zones[tg.side][tg.lane];
  }

  spellImpact(ev) {
    const prof = ev.profile;
    const vfxKind = prof.vfx || prof.kind;
    const center = this.at(this.mat);
    const targetEls = ev.targets.map((tg) => this.targetEl(tg));

    switch (vfxKind) {
      case "raigeki":
        this.vfx.flashScreen("#fffbd0", 0.6, 0.22);
        targetEls.forEach((el, i) => setTimeout(() => {
          const c = this.at(el);
          this.vfx.lightning(c.x, c.y);
        }, t(i * 70)));
        shake(this.mat, 7);
        sound.playRaigeki();
        break;
      case "dark_hole":
      case "tsunami":
        this.vfx.vortex(center.x, center.y, { palette: vfxKind === "tsunami" ? ELEMENT_PALETTE.Water : ELEMENT_PALETTE.Shadow, radius: center.w * 0.45 });
        this.vfx.flashScreen(vfxKind === "tsunami" ? "#bfe8ff" : "#2a0f4a", 0.5, 0.3);
        shake(this.mat, 8);
        sound.playDarkHole();
        break;
      case "reborn":
      case "ritual": {
        if (ev.ritual) {
          // 🔮 Ritual jogável: cartas banidas somem do Cemitério, a runa azul sobe e o monstro Ritual surge
          const gy = this.piles[ev.side].gy;
          this.pop(gy, `🌀 ${ev.ritual.banished.length} banidas`, "info", 1, { rise: 30 });
          this.vfx.flashScreen("#6aa8ff", 0.4, 0.3);
          targetEls.forEach((el) => {
            const c = this.at(el);
            this.vfx.runeCircle(c.x, c.y, { palette: ELEMENT_PALETTE.Spell, radius: 70, life: 1 });
            this.vfx.pillar(c.x, c.y + (c.h || 60) / 2, { palette: ELEMENT_PALETTE.Spell, width: 60 });
          });
          shake(this.mat, 6);
          sound.playRitualSummon?.();
          break;
        }
        const pal = vfxKind === "reborn" ? ELEMENT_PALETTE.Gold : ELEMENT_PALETTE.Neutral;
        targetEls.forEach((el) => {
          const c = this.at(el);
          this.vfx.pillar(c.x, c.y + (c.h || 60) / 2, { palette: pal, width: 46 });
        });
        sound.playReborn();
        break;
      }
      case "mind_control":
        sound.playMindControl();
        break;
      case "equip":
        targetEls.forEach((el) => {
          const c = this.at(el);
          this.vfx.projectile(center, c, { palette: ELEMENT_PALETTE.Spell, duration: t(200) / 1000, size: 2, onHit: () => {
            this.vfx.ring(c.x, c.y, { color: "#7dffd2", maxR: 50 });
            this.vfx.burst(c.x, c.y, { palette: ELEMENT_PALETTE.Spell, count: 16, speed: 160 });
          } });
        });
        sound.playEquip();
        break;
      case "field":
        targetEls.forEach((el) => {
          const c = this.at(el);
          this.vfx.rise(c.x, c.y + 40, 80, { palette: this.palette(prof.element), count: 22 });
        });
        this.vfx.flashScreen("#d9ffcf", 0.18);
        sound.playSynergy();
        break;
      case "heal":
        targetEls.forEach((el) => {
          const c = this.at(el);
          this.vfx.pillar(c.x, c.y + (c.h || 60) / 2, { palette: ELEMENT_PALETTE.Heal, width: 34 });
        });
        sound.playHeal();
        break;
      case "fireball":
        targetEls.forEach((el) => {
          const c = this.at(el);
          this.vfx.projectile(center, c, {
            palette: ELEMENT_PALETTE.Fire,
            duration: t(240) / 1000,
            size: 4,
            arc: 50,
            onHit: () => {
              this.vfx.burst(c.x, c.y, { palette: ELEMENT_PALETTE.Fire, count: 40, speed: 280 });
              this.vfx.ring(c.x, c.y, { color: "#ffb547", maxR: 56 });
              shake(this.mat, 4);
            },
          });
        });
        sound.playFireball();
        break;
      case "mill":
        sound.playMill();
        break;
      case "fire_storm":
        targetEls.forEach((el, i) => setTimeout(() => {
          const c = this.at(el);
          this.vfx.pillar(c.x, c.y + (c.h || 60) / 2, { palette: ELEMENT_PALETTE.Fire, width: 52 });
          this.vfx.burst(c.x, c.y, { palette: ELEMENT_PALETTE.Fire, count: 36, speed: 260 });
        }, t(i * 90)));
        this.vfx.flashScreen("#ff8a3c", 0.3, 0.25);
        shake(this.mat, 6);
        sound.playFireball();
        break;
      case "team_buff":
        targetEls.forEach((el, i) => setTimeout(() => {
          const c = this.at(el);
          this.vfx.ring(c.x, c.y, { color: "#ffe27a", maxR: 58, life: 0.55, thickness: 2 });
          this.vfx.rise(c.x, c.y + 30, 70, { palette: ELEMENT_PALETTE.Gold, count: 18 });
          this.vfx.slash(c.x, c.y, { palette: ELEMENT_PALETTE.Gold, angle: -Math.PI / 4, length: 70 });
        }, t(i * 70)));
        this.vfx.flashScreen("#fff2b0", 0.18, 0.2);
        sound.playTeamBuff();
        break;
      case "light_swords":
      case "trap_wave":
        targetEls.forEach((el) => {
          const c = this.at(el);
          this.vfx.slash(c.x, c.y, { palette: vfxKind === "light_swords" ? ELEMENT_PALETTE.Gold : ELEMENT_PALETTE.Trap, angle: Math.PI / 2, length: 80 });
        });
        sound.playHit(0);
        break;
      case "wind_storm":
      case "acid_rain":
        targetEls.forEach((el) => {
          const c = this.at(el);
          this.vfx.burst(c.x, c.y, { palette: vfxKind === "wind_storm" ? ELEMENT_PALETTE.Wind : ELEMENT_PALETTE.Spell, count: 34, speed: 240 });
        });
        shake(this.mat, 5);
        sound.playHit(1);
        break;
      case "trap_snipe":
        targetEls.forEach((el) => {
          const c = this.at(el);
          this.vfx.burst(c.x, c.y, { palette: ELEMENT_PALETTE.Fire, count: 44, speed: 300 });
          this.vfx.ring(c.x, c.y, { color: "#f05ec2", maxR: 60 });
        });
        shake(this.mat, 5);
        sound.playHit(2);
        break;
      default:
        targetEls.forEach((el) => {
          const c = this.at(el);
          this.vfx.burst(c.x, c.y, { palette: ELEMENT_PALETTE.Spell, count: 18 });
        });
    }

    // números por alvo
    ev.targets.forEach((tg, i) => {
      const el = this.targetEl(tg);
      if (!el) return;
      const kind = { dmg: "dmg", heal: "heal", buff: "buff", debuff: "debuff", immune: "info", sturdy: "kw", mill: "info" }[tg.kind] || "info";
      this.pop(el, tg.text, kind, tg.kind === "dmg" ? tierOf(tg.amount) : 0, { delay: i * 40 });
      if (tg.uid != null) {
        const u = this.units.get(tg.uid);
        if (u && (tg.kind === "dmg" || tg.kind === "sturdy")) this.flashUnit(u);
        setTimeout(() => this.unlockHp(tg.uid), t(60));
      }
    });

    // Reviver / Ritual: o monstro surge no pilar
    if (ev.summoned) {
      setTimeout(() => {
        this.deferred.delete(ev.summoned.uid);
        const found = this.findMon(this.engine.state, ev.summoned.uid);
        if (!found) return;
        const unit = this.units.get(found.mon.uid) || this.createUnit(found.mon);
        this.placeUnit(unit, found.side, found.lane);
        this.syncUnit(found.mon.uid);
        this.appear(unit, { side: found.side, rarity: found.mon.card.rarity, element: found.mon.card.element });
      }, t(160));
    }

    // Controle Mental: a carta cruza o campo
    if (ev.stolen) this.moveUnit(ev.stolen);
  }

  /** FLIP: move o nó da unidade para outra zona animando a travessia. */
  moveUnit({ uid, toSide, toLane, fromSide, fromLane }) {
    const unit = this.units.get(uid);
    if (!unit) {
      this.moving.delete(uid);
      return;
    }
    const before = unit.el.getBoundingClientRect();
    const fromZone = this.zones[fromSide][fromLane];
    const a = this.at(fromZone);
    this.placeUnit(unit, toSide, toLane);
    const after = unit.el.getBoundingClientRect();
    const b = this.at(this.zones[toSide][toLane]);
    this.vfx.elementLink(a, b, { palette: ELEMENT_PALETTE.Neutral, life: 0.6 });
    const g = gsap();
    if (g) {
      g.fromTo(
        unit.el,
        { x: Math.round(before.left - after.left), y: Math.round(before.top - after.top) },
        {
          x: 0,
          y: 0,
          duration: t(420) / 1000,
          ease: "power2.inOut",
          onComplete: () => {
            settle(unit.el);
            this.moving.delete(uid);
            this.vfx.ring(b.x, b.y, { color: "#c39bff", maxR: 60 });
          },
        }
      );
    } else this.moving.delete(uid);
  }

  flashUnit(unit) {
    unit.el.classList.remove("hit");
    void unit.el.offsetWidth;
    unit.el.classList.add("hit");
  }

  // ---------- combate ----------

  onCalc(ev) {
    const pu = this.units.get(ev.player.uid);
    const eu = this.units.get(ev.enemy.uid);
    if (!pu || !eu) return;
    const pc = this.at(pu.el.querySelector(".unit-frame"));
    const ec = this.at(eu.el.querySelector(".unit-frame"));
    const adv = ev.advantageSide;
    const winEl = adv === "player" ? ev.player.card.element : adv === "enemy" ? ev.enemy.card.element : "Neutral";
    this.vfx.elementLink(pc, ec, { palette: this.palette(winEl), life: 0.5 });
    sound.playCalc(Boolean(adv));

    this.hideCalc();
    const badge = document.createElement("div");
    const pI = ELEMENT_INFO[ev.player.card.element];
    const eI = ELEMENT_INFO[ev.enemy.card.element];
    if (adv) {
      const [w, l] = adv === "player" ? [pI, eI] : [eI, pI];
      badge.className = "calc-badge";
      const verb = ev.opposed ? "mais forte que" : "vence";
      badge.innerHTML = `${ev.viaFirst ? "⚡ Primeiro Golpe" : `${elementIcon(w.key, false)} ${verb} ${elementIcon(l.key, false)}`} <span class="arrow">${adv === "player" ? "▲ você ataca primeiro" : "▼ rival ataca primeiro"}</span>`;
    } else {
      badge.className = "calc-badge neutral";
      badge.innerHTML = `${elementIcon(pI.key, false)} = ${elementIcon(eI.key, false)} golpes simultâneos`;
    }
    const gem = this.at(this.gems[ev.lane]);
    badge.style.left = `${Math.round(gem.x)}px`;
    badge.style.top = `${Math.round(gem.y)}px`;
    this.fxLayer.appendChild(badge);
    this.calcBadge = badge;
    const g = gsap();
    if (g) g.fromTo(badge, { scale: 0.4, opacity: 0 }, { scale: 1, opacity: 1, duration: t(160) / 1000, ease: "back.out(2.5)" });
    setTimeout(() => this.hideCalc(badge), t(900));
  }

  hideCalc(only = null) {
    if (this.calcBadge && (!only || only === this.calcBadge)) {
      this.calcBadge.remove();
      this.calcBadge = null;
    }
  }

  onStrike(ev) {
    const a = this.units.get(ev.attackerUid);
    const d = this.units.get(ev.defenderUid);
    if (!a || !d) return;
    const g = gsap();
    const aFrame = a.el.querySelector(".unit-frame");
    const dFrame = d.el.querySelector(".unit-frame");
    const ac = this.at(aFrame);
    const dc = this.at(dFrame);
    const dist = Math.round((dc.y - ac.y) * (ev.clash ? 0.42 : 0.62));
    const lethal = ev.lethal;
    const big = ev.dmg >= 1500;
    const hitstop = lethal ? 95 : big ? 60 : 30;
    this.lockHp(ev.defenderUid, 400);

    const impact = () => {
      const pal = this.palette(ev.element);
      if (ev.phantom) {
        this.pop(dFrame, "👻 atravessou", "info", 0);
        this.vfx.burst(dc.x, dc.y, { palette: ELEMENT_PALETTE.Shadow, count: 14, speed: 120 });
        sound.playWhoosh();
        this.unlockHp(ev.defenderUid);
        return;
      }
      const ang = (ev.attackerSide === "player" ? -0.8 : 0.8) + (Math.random() - 0.5) * 0.4;
      this.vfx.slash(dc.x, dc.y, { palette: lethal ? ELEMENT_PALETTE.Gold : pal, angle: ang, length: lethal ? 110 : 80, width: lethal ? 3 : 2 });
      this.vfx.burst(dc.x, dc.y, { palette: pal, count: lethal ? 36 : big ? 26 : 16, speed: lethal ? 320 : 220, life: 0.55 });
      if (ev.clash && ev.attackerSide === "player") {
        const mid = { x: (ac.x + dc.x) / 2, y: (ac.y + dc.y) / 2 };
        this.vfx.ring(mid.x, mid.y, { color: "#fff0a8", maxR: 46, life: 0.3 });
      }
      this.flashUnit(d);
      const crit = ev.firstStrike && lethal;
      const tier = Math.max(tierOf(ev.dmg), lethal ? 1 : 0);
      this.pop(dFrame, `-${ev.dmg}`, crit ? "crit" : "dmg", tier);
      shake(this.mat, lethal ? 6 : big ? 4 : 2);
      sound.playHit(lethal ? 2 : big ? 1 : 0, crit);
      this.unlockHp(ev.defenderUid);
    };

    if (!g) {
      impact();
      return;
    }
    g.killTweensOf(a.el);
    g.timeline({ onComplete: () => settle(a.el) })
      .to(a.el, { y: Math.round(dist * -0.12), duration: t(70) / 1000, ease: "power1.out" })
      .to(a.el, { y: dist, duration: t(90) / 1000, ease: "power3.in", opacity: ev.phantom ? 0.45 : 1, onComplete: impact })
      .to(a.el, { y: dist, duration: t(hitstop) / 1000 })
      .to(a.el, { y: 0, opacity: 1, duration: t(170) / 1000, ease: "power2.out" });
  }

  onDestroyed(ev) {
    const unit = this.units.get(ev.uid);
    const gy = this.piles[ev.side].gy;
    if (!unit) return;
    unit.dying = true;
    this.units.delete(ev.uid);
    const delay = ev.cause === "spell" ? 470 : 60;
    setTimeout(() => {
      this.vfx.shatterSprite(unit.img, { element: ev.card.element, side: ev.side });
      sound.playShatter();
      shake(this.mat, 3);
      unit.el.style.visibility = "hidden";
      const c = this.at(unit.el);
      this.vfx.projectile(c, this.at(gy), { palette: ELEMENT_PALETTE.Shadow, duration: t(300) / 1000, size: 1, onHit: () => this.pulsePile(gy) });
      setTimeout(() => unit.el.remove(), t(400));
    }, t(delay));
  }

  // ==================== keywords ====================

  /** Texto curto do cartão de ativação: o que o efeito FEZ agora. */
  keywordLine(ev) {
    switch (ev.keyword) {
      case "recruit":
        return ev.found ? `Busca o ${ev.typePt} mais forte do deck` : `Nenhum ${ev.typePt} no deck`;
      case "rescue":
        return ev.found ? `Resgata ${ev.card.name} do Cemitério` : `Nenhum ${ev.typePt} sem Resgate no Cemitério`;
      case "weaken":
        return `${ev.cause === "death" ? "Ao morrer" : "Golpe"}: -${ev.amount} ATK (-${ev.pct}%) no oposto, para sempre`;
      case "legacy":
        return `Deixa +${ev.atk} ATK / +${ev.hp} HP para quem sobreviveu`;
      case "channel":
        return `Magia usada: +${ev.atk} ATK / +${ev.hp} HP`;
      case "sturdy":
        return "Resistiu ao golpe com 1 HP";
      case "deathtouch":
        return "Destruiu o alvo de uma vez";
      case "reflect":
        return `Devolveu ${ev.amount ?? ""} de dano`;
      case "lifesteal":
        return `Recuperou ${ev.amount} HP`;
      case "fury":
        return `Abate: +${ev.amount} ATK`;
      case "piercing":
        return `Descartou ${ev.amount} carta(s) do deck rival`;
      case "negate_traps":
        return `Anulou ${ev.card?.name || "a armadilha"}`;
      case "direct_strike":
        return "Atravessou: -1 carta do deck rival";
      default:
        return ev.text || "";
    }
  }

  /**
   * Cartão de ativação: art de quem ativou + ícone/nome da keyword + o que aconteceu.
   * Fica preso à zona (acima no seu lado, abaixo no rival) e some sozinho.
   */
  procCallout({ side, lane, card, keyword, line, ms = 1000, tone = "" }) {
    const zone = this.zones[side]?.[lane];
    if (!zone || !card) return;
    const meta = KEYWORD_META[keyword] || { icon: "✦", name: keyword };
    const key = `${side}-${lane}`;
    this.callouts = this.callouts || new Map();
    this.callouts.get(key)?.remove();
    const el = document.createElement("div");
    el.className = `proc-callout side-${side} kw-${keyword} ${tone}`;
    el.innerHTML = `
      <img class="callout-art" src="${card.artImage || card.image}" alt="" />
      <div class="callout-text">
        <div class="callout-title"><span class="callout-icon">${meta.icon}</span> ${escapeHtml(meta.name)}</div>
        <div class="callout-card">${escapeHtml(card.name)}</div>
        <div class="callout-line">${escapeHtml(line)}</div>
      </div>`;
    this.fxLayer.appendChild(el);
    this.callouts.set(key, el);
    const c = this.at(zone);
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const maxX = this.mat.clientWidth - w - 4;
    const left = Math.max(4, Math.min(maxX, Math.round(c.x - w / 2)));
    const top = side === "player" ? Math.round(c.top - h + 10) : Math.round(c.top + c.h - 10);
    el.style.left = `${left}px`;
    el.style.top = `${Math.max(2, top)}px`;
    const g = gsap();
    // piso em tempo real: a 4x o duelo acelera, mas o texto do efeito continua legível
    const lifeMs = Math.max(t(juice.speed >= 4 ? ms * 0.7 : ms), Math.min(ms, 650));
    const remove = () => {
      if (this.callouts.get(key) === el) this.callouts.delete(key);
      el.remove();
    };
    if (!g) {
      setTimeout(remove, lifeMs);
      return el;
    }
    const dy = side === "player" ? 10 : -10;
    g.timeline({ onComplete: remove })
      .fromTo(el, { y: dy, opacity: 0 }, { y: 0, opacity: 1, duration: t(140) / 1000, ease: "back.out(2)", onComplete: () => settle(el, "transform") })
      .to(el, { opacity: 0, y: -dy / 2, duration: t(200) / 1000, delay: lifeMs / 1000 });
    return el;
  }

  /** Cópia fantasma do sprite (para quem já saiu de campo, como o Sangan ao morrer). */
  ghost(card, zone, side) {
    const g = gsap();
    if (!g || juice.reduced || !zone || !card) return;
    const el = document.createElement("div");
    el.className = "ghost-card";
    el.innerHTML = `<img class="card-sprite" src="${card.image}" alt="" />`;
    this.fxLayer.appendChild(el);
    const c = this.at(zone);
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const dir = side === "player" ? -1 : 1;
    g.timeline({ onComplete: () => el.remove() })
      .fromTo(el, { x: Math.round(c.x - w / 2), y: Math.round(c.y - h / 2), opacity: 0 }, { opacity: 0.75, duration: t(160) / 1000 })
      .to(el, { y: Math.round(c.y - h / 2 + 16 * dir), duration: t(420) / 1000, ease: "sine.out" }, "<")
      .to(el, { opacity: 0, duration: t(260) / 1000 });
  }

  onKeyword(ev) {
    if (ev.keyword === "recruit" || ev.keyword === "rescue") return this.onRecruit(ev);
    const unit = ev.uid != null ? this.units.get(ev.uid) : null;
    const zone = this.zones[ev.side]?.[ev.lane];
    const anchor = unit ? unit.el.querySelector(".unit-frame") : zone;
    if (!anchor) return;
    const c = this.at(anchor);
    const srcCard = ev.keyword === "negate_traps" ? this.findMon(this.engine.state, ev.uid)?.mon.card || unit?.card : null;
    const owner = unit ? this.findMon(this.engine.state, unit.uid)?.mon.card : null;
    const badge = unit?.kwRow.querySelector(`[data-kw="${ev.keyword}"]`);
    if (badge) {
      badge.classList.remove("proc");
      void badge.offsetWidth;
      badge.classList.add("proc");
    }
    if (unit) {
      unit.el.classList.remove("kw-glow");
      void unit.el.offsetWidth;
      unit.el.classList.add("kw-glow");
    }
    // quem ativou: em reflect/sturdy/deathtouch o evento aponta para o alvo, então buscamos o dono certo
    const activator = this.keywordOwner(ev) || owner || srcCard;
    const big = ["negate_traps", "piercing", "direct_strike", "sturdy", "deathtouch", "reflect", "weaken", "legacy"].includes(ev.keyword);
    setTimeout(() => {
      if (activator) this.procCallout({ side: this.keywordOwnerSide(ev), lane: ev.lane, card: activator, keyword: ev.keyword, line: this.keywordLine(ev), ms: big ? 1000 : 750 });
      else if (ev.pop) this.pop(anchor, ev.pop, "kw", 0, { rise: 60 });
      sound.playKeyword(ev.keyword);
      switch (ev.keyword) {
        case "sturdy":
          this.vfx.ring(c.x, c.y, { color: "#ffd65a", maxR: 52, thickness: 2 });
          this.vfx.burst(c.x, c.y, { palette: ELEMENT_PALETTE.Gold, count: 18, speed: 160 });
          this.pop(anchor, "1 HP", "kw", 1, { rise: 40 });
          break;
        case "deathtouch":
          this.vfx.burst(c.x, c.y, { palette: ELEMENT_PALETTE.Shadow, count: 30, speed: 200 });
          this.pop(anchor, "☠", "dmg", 2, { rise: 30 });
          break;
        case "reflect": {
          this.vfx.ring(c.x, c.y, { color: "#8fdcff", maxR: 48, thickness: 2 });
          const from = this.zones[OTHER_SIDE[ev.side]]?.[ev.lane];
          if (from) this.vfx.projectile(this.at(from), c, { palette: ELEMENT_PALETTE.Water, duration: t(200) / 1000, size: 2 });
          if (ev.amount) this.pop(anchor, `-${ev.amount}`, "dmg", tierOf(ev.amount), { delay: 200 });
          break;
        }
        case "lifesteal":
          this.vfx.rise(c.x, c.y + 30, 60, { palette: ELEMENT_PALETTE.Blood, count: 18 });
          this.pop(anchor, `+${ev.amount}`, "heal", tierOf(ev.amount), { rise: 50 });
          break;
        case "fury":
          this.vfx.rise(c.x, c.y + 30, 70, { palette: ELEMENT_PALETTE.Fire, count: 24 });
          this.pop(anchor, `+${ev.amount} ATK`, "buff", 1, { rise: 50 });
          break;
        case "piercing": {
          const target = this.piles[OTHER_SIDE[ev.side]].deck;
          for (let i = 0; i < Math.min(3, ev.amount || 1); i++) {
            setTimeout(() => this.vfx.projectile(c, this.at(target), { palette: ELEMENT_PALETTE.Gold, duration: t(220) / 1000, size: 2, onHit: () => this.pulsePile(target) }), t(i * 90));
          }
          break;
        }
        case "negate_traps":
          this.vfx.burst(c.x, c.y, { palette: ELEMENT_PALETTE.Neutral, count: 26, speed: 220 });
          this.vfx.ring(c.x, c.y, { color: "#ff5a4f", maxR: 70, thickness: 2 });
          this.vfx.flashScreen("#2a0010", 0.25);
          this.hideCutin();
          break;
        case "direct_strike":
          this.vfx.burst(c.x, c.y, { palette: ELEMENT_PALETTE.Shadow, count: 16, speed: 150 });
          break;
        case "weaken": {
          // 📉 o ATK do oposto murcha: projétil sombrio até ele + número que cai
          const foeUnit = this.units.get(ev.targetUid);
          const foeAnchor = foeUnit?.el.querySelector(".unit-frame") || this.zones[OTHER_SIDE[ev.side]]?.[ev.lane];
          if (foeAnchor) {
            const fc = this.at(foeAnchor);
            this.vfx.projectile(c, fc, { palette: ELEMENT_PALETTE.Shadow, duration: t(200) / 1000, size: 2 });
            setTimeout(() => {
              this.vfx.burst(fc.x, fc.y, { palette: ELEMENT_PALETTE.Shadow, count: 18, speed: 120, gravity: 260 });
              this.pop(foeAnchor, `-${ev.amount} ATK`, "dmg", 1, { rise: 40 });
            }, t(200));
          }
          break;
        }
        case "legacy":
          // 🕯️ chamas sobem do cemitério e pousam em cada herdeiro
          for (const h of ev.heirs || []) {
            const hz = this.units.get(h.uid)?.el.querySelector(".unit-frame") || this.zones[ev.side]?.[h.lane];
            if (!hz) continue;
            const hc = this.at(hz);
            this.vfx.projectile(c, hc, { palette: ELEMENT_PALETTE.Gold, duration: t(320) / 1000, size: 2, arc: 30 });
            setTimeout(() => {
              this.vfx.rise(hc.x, hc.y + 30, 50, { palette: ELEMENT_PALETTE.Gold, count: 16 });
              this.pop(hz, `+${ev.atk}/${ev.hp}`, "buff", 1, { rise: 50 });
            }, t(320));
          }
          break;
        case "channel":
          this.vfx.ring(c.x, c.y, { color: "#7dffd2", maxR: 46, thickness: 2 });
          this.vfx.rise(c.x, c.y + 30, 60, { palette: ELEMENT_PALETTE.Spell, count: 18 });
          this.pop(anchor, `+${ev.atk}/${ev.hp}`, "buff", 1, { rise: 50 });
          break;
        default:
          break;
      }
    }, t(120));
  }

  /** Lado do monstro que TEM a keyword (sturdy/deathtouch chegam com o lado do alvo). */
  keywordOwnerSide(ev) {
    if (ev.keyword === "deathtouch" || ev.keyword === "reflect") return OTHER_SIDE[ev.side];
    return ev.side;
  }

  keywordOwner(ev) {
    const state = this.engine.state;
    const side = this.keywordOwnerSide(ev);
    if (ev.keyword === "reflect") return state?.[OTHER_SIDE[ev.side]]?.zones[ev.lane]?.card || null;
    if (ev.keyword === "negate_traps") {
      const z = state?.[ev.side]?.zones[ev.lane];
      return z?.card || null;
    }
    if (ev.keyword === "legacy") return ev.sourceCard || null;
    return state?.[side]?.zones[ev.lane]?.card || null;
  }

  /**
   * 📣 Recrutar em 4 batidas: cartão do efeito → fantasma de quem morreu aponta para o deck →
   * carta sai do deck e se revela → encolhe na ficha "entra no próximo turno".
   */
  onRecruit(ev) {
    const { side, lane } = ev;
    const zone = this.zones[side][lane];
    const kw = ev.keyword;
    const deck = kw === "rescue" ? this.piles[side].gy : this.piles[side].deck;
    const key = `${side}-${lane}`;
    if (ev.found) this.hiddenChips.add(key);
    this.holdClock?.(ev.found ? 1500 : 800);
    setTimeout(() => {
      this.procCallout({ side, lane, card: ev.sourceCard, keyword: kw, line: this.keywordLine(ev), ms: ev.found ? 1500 : 1100, tone: ev.found ? "" : "fail" });
      sound.playKeyword(kw);
      this.ghost(ev.sourceCard, zone, side);
      const zc = this.at(zone);
      const dc = this.at(deck);
      this.vfx.elementLink(zc, dc, { palette: ELEMENT_PALETTE.Water, life: 0.6 });
      this.vfx.runeCircle(dc.x, dc.y, { palette: ELEMENT_PALETTE.Water, radius: 30, life: 0.8 });
      this.pulsePile(deck);
      if (!ev.found) {
        setTimeout(() => {
          this.pop(deck, "✖ nada", "info", 0);
          sound.playError();
          const g = gsap();
          if (g && !juice.reduced) g.timeline({ onComplete: () => settle(deck) }).to(deck, { x: 3, duration: 0.05, repeat: 3, yoyo: true }).to(deck, { x: 0, duration: 0.05 });
        }, t(380));
        return;
      }
      setTimeout(() => this.revealSearch(ev.card, deck, zone, side, () => {
        this.hiddenChips.delete(key);
        this.sync(this.engine.state);
        const chip = zone.querySelector(".zone-chip");
        if (chip) {
          chip.classList.remove("bump-in");
          void chip.offsetWidth;
          chip.classList.add("bump-in");
        }
      }), t(360));
    }, t(380));
  }

  /** Carta virada sai do deck, para sobre a zona, vira revelando o achado e desce para a ficha. */
  revealSearch(card, deckEl, zoneEl, side, onDone) {
    const g = gsap();
    if (!g || juice.reduced) {
      this.pop(zoneEl, `🔎 ${card.name}`, "info", 0);
      onDone();
      return;
    }
    sound.playRecruitSearch();
    const el = document.createElement("div");
    el.className = "search-card";
    el.innerHTML = `<div class="search-back"></div><img class="card-sprite search-front" src="${card.image}" alt="" />`;
    this.fxLayer.appendChild(el);
    const a = this.at(deckEl);
    const b = this.at(zoneEl);
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const lift = side === "player" ? -18 : 18;
    const front = el.querySelector(".search-front");
    const back = el.querySelector(".search-back");
    g.timeline({
      onComplete: () => {
        el.remove();
        onDone();
      },
    })
      .fromTo(el, { x: Math.round(a.x - w / 2), y: Math.round(a.y - h / 2), rotation: -10 }, { x: Math.round(b.x - w / 2), y: Math.round(b.y - h / 2 + lift), rotation: 0, duration: t(300) / 1000, ease: "power2.out" })
      .to(el, { scaleX: 0, duration: t(90) / 1000, ease: "power1.in" })
      .add(() => {
        back.style.display = "none";
        front.style.display = "block";
        sound.playRecruitFound(card.rarity);
        const c = this.at(el);
        this.vfx.burst(c.x, c.y, { palette: ELEMENT_PALETTE.Water, count: 22, speed: 180 });
        this.vfx.ring(c.x, c.y, { color: "#a6f0ff", maxR: 46 });
        popText(this.fxLayer, { x: c.x, y: c.top - 10 }, `🔎 ${card.name}`, "info", 0, { rise: 26 });
      })
      .to(el, { scaleX: 1, duration: t(110) / 1000, ease: "back.out(2)" })
      .to({}, { duration: Math.max(t(420), 280) / 1000 })
      .to(el, { y: Math.round(b.y - h / 2 + lift * -0.4), scale: 0.4, opacity: 0, duration: t(220) / 1000, ease: "power2.in" });
  }

  onDirect(ev) {
    const unit = this.units.get(ev.uid);
    const defender = ev.attackerSide === "player" ? "enemy" : "player";
    const target = ev.lethal ? this.zones[defender][ev.lane] : this.piles[defender].deck;
    if (!unit) return;
    if (ev.lethal) {
      // ⚔️ golpe sem defesa: zona vazia levou o ataque (fim do duelo)
      const tc = this.at(target);
      this.vfx.projectile(this.at(unit.el), tc, { palette: this.palette(ev.element), duration: t(220) / 1000, size: 5, arc: 20, onHit: () => {
        this.vfx.burst(tc.x, tc.y, { palette: this.palette(ev.element), count: 60, speed: 320 });
        this.vfx.flashScreen("#ff4a4a", 0.45, 0.35);
        this.pop(target, "⚔️ GOLPE DIRETO", "crit", 3, { rise: 36 });
        sound.playDirect();
        shake(this.mat, 9);
      } });
      return;
    }
    const g = gsap();
    const ac = this.at(unit.el);
    const tc = this.at(target);
    const hit = () => {
      this.vfx.burst(tc.x, tc.y, { palette: this.palette(ev.element), count: 22, speed: 220 });
      this.pulsePile(target);
      this.pop(target, "-1 carta", "info", 0);
      sound.playDirect();
      shake(this.mat, 2);
    };
    this.vfx.projectile(ac, tc, { palette: this.palette(ev.element), duration: t(220) / 1000, size: 3, arc: 24, onHit: hit });
    if (g) {
      const dir = ev.attackerSide === "player" ? -1 : 1;
      g.timeline({ onComplete: () => settle(unit.el) })
        .to(unit.el, { y: 18 * dir, duration: t(100) / 1000, ease: "power2.in" })
        .to(unit.el, { y: 0, duration: t(180) / 1000, ease: "power2.out" });
    }
  }

  onFlank(ev) {
    const a = this.units.get(ev.uid);
    const d = this.units.get(ev.targetUid);
    if (!a || !d) return;
    this.lockHp(ev.targetUid, 400);
    const g = gsap();
    const ac = this.at(a.el);
    const dc = this.at(d.el.querySelector(".unit-frame"));
    const impact = () => {
      this.vfx.slash(dc.x, dc.y, { palette: this.palette(ev.element), angle: 0.2 });
      this.vfx.burst(dc.x, dc.y, { palette: this.palette(ev.element), count: 24, speed: 240 });
      this.flashUnit(d);
      this.pop(d.el.querySelector(".unit-frame"), ev.sturdy ? "🛡️ 1 HP" : `-${ev.dmg}`, ev.sturdy ? "kw" : "dmg", tierOf(ev.dmg));
      shake(this.mat, ev.died ? 6 : 3);
      sound.playHit(ev.died ? 2 : 1);
      this.unlockHp(ev.targetUid);
    };
    if (!g) return impact();
    const dx = Math.round((dc.x - ac.x) * 0.6);
    const dy = Math.round((dc.y - ac.y) * 0.6);
    g.timeline({ onComplete: () => settle(a.el) })
      .to(a.el, { x: dx, y: dy, duration: t(130) / 1000, ease: "power3.in", onComplete: impact })
      .to(a.el, { x: dx, y: dy, duration: t(70) / 1000 })
      .to(a.el, { x: 0, y: 0, duration: t(180) / 1000, ease: "power2.out" });
  }

  onMill(ev) {
    const p = this.piles[ev.side];
    const n = Math.min(3, ev.count);
    for (let i = 0; i < n; i++) {
      setTimeout(() => this.flyCard(p.deck, p.gy, { back: true, duration: 220, onDone: () => this.pulsePile(p.gy) }), t(i * 70));
    }
    this.pulsePile(p.deck);
    sound.playMill();
  }

  onSynergy(ev, state) {
    if (!ev.active) return;
    const tag = this.synergyTags[ev.side];
    const g = gsap();
    setTimeout(() => {
      if (g && !tag.classList.contains("hidden")) g.fromTo(tag, { scale: 1.6 }, { scale: 1, duration: t(260) / 1000, ease: "back.out(2)", onComplete: () => settle(tag) });
      for (const mon of state[ev.side].zones) {
        if (!mon) continue;
        const u = this.units.get(mon.uid);
        if (!u) continue;
        const c = this.at(u.el.querySelector(".unit-frame"));
        this.vfx.rise(c.x, c.y + 40, 70, { palette: ELEMENT_PALETTE.Gold, count: 14 });
      }
      sound.playSynergy();
    }, t(260));
  }

  /**
   * Fim do duelo em tela cheia (FoeBackdrop.endPose): você venceu = pose derrotada do rival cai, a tela dessatura
   * e vira cacos; você perdeu = pose vitoriosa dá um slam gigante com tremor e tinta vermelha. Depois a pose
   * recua atrás do banner (título, moedas) e tudo dissolve. Movimento reduzido: fades estáticos.
   */
  onMatchEnd(ev) {
    this.hideCalc();
    const won = ev.won;
    const d = this.foe;
    // rival envergonhado na derrota dele, feliz na sua; a expressão fica até o próximo duelo
    this.mood(won ? "ashamed" : "happy", 0);
    this.moodLock = true;
    const later = (fn, ms) => this.endTimers.push(setTimeout(fn, t(ms)));
    const c = () => this.at(this.mat);
    later(() => {
      this.backdrop.endPose(d, won);
      if (juice.reduced) return;
      // o impacto cai ~34% da duração da pose (900-1100 ms @1x)
      later(() => {
        const k = c();
        if (won) {
          shake(this.mat, 4);
          this.vfx.confetti(k.x, k.y, { count: 46, palette: [d?.color || "#c9a45a", "#d9d9d9", "#7a7a7a", "#ffffff"] });
          this.vfx.flashScreen("#bcbcbc", 0.3);
        } else {
          shake(this.mat, 9);
          this.vfx.flashScreen("#a00000", 0.45, 0.35);
        }
        sound.playHit(2);
      }, won ? 440 : 310);
    }, 250);
    const dropsHtml = ev.drops?.length
      ? `<div class="banner-drops" aria-label="Cartas obtidas">${ev.drops
          .map((c) => `<span class="drop-chip rar-${c.rarity}${c.foil ? " foil" : ""}" title="${escapeHtml(c.name)}${c.foil ? " (FOIL)" : ""}"><img src="${c.artImage || c.image}" alt="" />${c.foil ? "<b class=\"foil-tag\">FOIL</b>" : c.isNew ? "<b>NOVA</b>" : ""}</span>`)
          .join("")}</div>`
      : "";
    later(() => {
      this.banner.innerHTML = `
        <div class="banner-title ${won ? "win" : "lose"}">${won ? "Vitória!" : "Derrota"}</div>
        <div class="banner-sub">${won ? `${escapeHtml(d ? `${d.name} (${d.label})` : "Duelo")} vencido em ${ev.turns} turnos` : "Melhore o deck ou troque de oponente"}</div>
        <div class="banner-reward${ev.earnedDp < 0 ? " loss" : ""}">${ev.earnedDp < 0 ? "−" : "+"}${Math.abs(ev.earnedDp)} DP</div>${dropsHtml}`;
      this.banner.classList.add("banner-end");
      this.banner.classList.remove("hidden");
      this.backdrop.settleEnd(500);
      const g = gsap();
      const title = this.banner.querySelector(".banner-title");
      if (g && !juice.reduced) g.fromTo(title, { scale: 2.6, opacity: 0 }, { scale: 1, opacity: 1, duration: t(320) / 1000, ease: "back.out(2.4)", onComplete: () => settle(title, "transform,opacity") });
      const k = c();
      if (won) {
        this.vfx.confetti(k.x, k.y + 40, { count: 90 });
        this.vfx.flashScreen("#fff0a8", 0.35);
        sound.playWin();
      } else {
        sound.playLose();
      }
    }, 850);
    later(() => {
      this.backdrop.fadeStage(260);
      if (gsap()) gsap().to(this.banner, { opacity: 0, duration: t(220) / 1000, onComplete: () => this.hideBanner() });
      else this.hideBanner();
    }, 2650);
  }
}
