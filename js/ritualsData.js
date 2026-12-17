/**
 * Rituais jogáveis — fonte única (dados em `data/rituals.json`).
 *
 * Cada Magia de Ritual invoca UM monstro Ritual (carta de borda azul que só existe no duelo: `ritualOnly`, fora de deck,
 * coleção, booster e drops). `need` descreve o custo, pago do SEU Cemitério (as cartas usadas são BANIDAS, limpando a "comida"
 * de Reborn/Resgate/Poder Sombrio):
 *   { type, n }            n monstros de um Tipo
 *   { types: [..], n }     n monstros de qualquer um dos Tipos
 *   { element, n }         n monstros de um Elemento
 *   { ids: [..] }          essas cartas exatas (reimpressões do mesmo nome contam como a mesma)
 * `exodia: true` = Contrato do Proibido (as 5 partes na mão ou no Cemitério; ver `rules.exodia`).
 * Sem imports de DOM: o motor e as simulações leem daqui.
 */
import { DATA } from "./dataStore.js";

export const RITUALS = DATA.rituals.defs; // id da Magia → { monster, need | exodia }
export const RITUAL_RULES = DATA.rituals.rules;

/** Monstros que só nascem de ritual (exceto a cabeça de Exodia, que também é uma peça normal). */
export const RITUAL_ONLY = new Set(Object.values(RITUALS).filter((d) => !d.exodia).map((d) => d.monster));

/** As 5 partes de Exodia (pernas, braços e a cabeça). */
export const EXODIA_PARTS = ["017", "018", "019", "020", "021"];

export const isRitualSpell = (id) => !!RITUALS[id];

/**
 * Escolhe quais cartas do Cemitério pagam o custo (as mais fracas que servem, para guardar as fortes).
 * @param {object[]} gy monstros do Cemitério (cartas)
 * @param {object} need custo do ritual
 * @param {(id:string)=>string} groupOf grupo de reimpressões
 * @returns {number[]|null} índices em `gy`, ou null se não dá para pagar
 */
export function ritualCost(gy, need, groupOf = (x) => x) {
  if (!need) return null;
  const order = gy.map((c, i) => i).sort((a, b) => gy[a].power - gy[b].power);
  if (need.ids) {
    const used = new Set();
    const out = [];
    for (const want of need.ids) {
      const g = groupOf(want);
      const i = order.find((k) => !used.has(k) && groupOf(gy[k].id) === g);
      if (i === undefined) return null;
      used.add(i);
      out.push(i);
    }
    return out;
  }
  const ok = (c) => (need.type ? c.monsterType === need.type : need.types ? need.types.includes(c.monsterType) : need.element ? c.element === need.element : true);
  const pick = order.filter((i) => ok(gy[i])).slice(0, need.n || 1);
  return pick.length >= (need.n || 1) ? pick : null;
}

/** Texto curto do custo (UI/Inspetor). */
export function needText(need, nameOf = (x) => x, typePt = (x) => x) {
  if (!need) return "";
  if (need.ids) return need.ids.map(nameOf).join(" + ");
  const n = need.n || 1;
  if (need.type) return `${n} ${typePt(need.type)}`;
  if (need.types) return `${n} ${need.types.map(typePt).join(" ou ")}`;
  if (need.element) return `${n} de ${need.element}`;
  return `${n} monstros`;
}
