/**
 * Montador de deck com orçamento (Capacidade de Deck). Dois estilos:
 *  - "balanced": todas as cartas do mesmo nível de custo (maximiza o poder total com custo convexo)
 *  - "bombs": as mais fortes que couberem primeiro, o resto com enchimento barato
 */
import { cardCost, maxCopies } from "../../js/rulesData.js";

function takeCopies(list, slots, count, out, costCap = Infinity) {
  for (const c of list) {
    if (out.length >= slots) break;
    if (cardCost(c) > costCap) continue;
    while (out.length < slots && (count[c.id] || 0) < maxCopies(c.id)) {
      out.push(c);
      count[c.id] = (count[c.id] || 0) + 1;
    }
  }
  return out;
}

/**
 * @param {object[]} pool monstros permitidos (preferidos), já filtrados pelo arquétipo
 * @param {object[]} filler monstros de enchimento quando o pool não basta
 * @param {string[]} spells ids de não-monstros (entram primeiro)
 */
export function buildBudget(pool, filler, budget, spells, mode, byId) {
  const spellCards = spells.map((id) => byId.get(id));
  const spellCost = spellCards.reduce((s, c) => s + cardCost(c), 0);
  const slots = 30 - spells.length;
  const B = budget - spellCost;
  if (B <= 0) return null;
  const byPower = (xs) => xs.slice().sort((a, b) => b.power - a.power);
  const P = byPower(pool);
  const F = byPower(filler);
  const cheapest = (cnt) => {
    const all = [...P, ...F].sort((a, b) => cardCost(a) - cardCost(b));
    return takeCopies(all, slots, { ...cnt }, []).reduce((s, c) => s + cardCost(c), 0);
  };

  let mons = null;
  if (mode === "balanced") {
    const caps = [...new Set([...P, ...F].map(cardCost))].sort((a, b) => a - b);
    let lo = 0;
    let hi = caps.length - 1;
    let best = null;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const count = {};
      const out = takeCopies(P, slots, count, [], caps[mid]);
      takeCopies(F.filter((c) => cardCost(c) <= caps[mid]), slots, count, out);
      const cost = out.reduce((s, c) => s + cardCost(c), 0);
      if (out.length === slots && cost <= B) { best = out; lo = mid + 1; } else hi = mid - 1;
    }
    if (!best) return null;
    mons = best;
  } else {
    // bombas: mais forte que couber deixando orçamento para o enchimento mais barato
    const count = {};
    mons = [];
    let left = B;
    const fillCostEach = (() => {
      const all = [...P, ...F].map(cardCost).sort((a, b) => a - b);
      return all[0] ?? 0;
    })();
    for (const c of [...P, ...F].sort((a, b) => b.power - a.power)) {
      while (mons.length < slots && (count[c.id] || 0) < maxCopies(c.id)) {
        const reserve = (slots - mons.length - 1) * fillCostEach;
        if (cardCost(c) + reserve > left) break;
        mons.push(c);
        count[c.id] = (count[c.id] || 0) + 1;
        left -= cardCost(c);
      }
    }
    if (mons.length < slots) return null;
  }

  // melhoria gulosa: troca a cópia mais fraca pela mais forte que couber no que sobrou
  let left = B - mons.reduce((s, c) => s + cardCost(c), 0);
  for (let guard = 0; guard < 60; guard++) {
    const count = {};
    for (const c of mons) count[c.id] = (count[c.id] || 0) + 1;
    mons.sort((a, b) => a.power - b.power);
    const weak = mons[0];
    const up = [...P, ...F].find((c) => c.power > weak.power && (count[c.id] || 0) < maxCopies(c.id) && cardCost(c) - cardCost(weak) <= left);
    if (!up) break;
    left -= cardCost(up) - cardCost(weak);
    mons[0] = up;
  }
  void cheapest;
  mons.sort((a, b) => b.power - a.power);
  return { ids: [...spells, ...mons.map((c) => c.id)], cost: budget - left };
}
