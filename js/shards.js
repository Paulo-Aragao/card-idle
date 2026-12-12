/**
 * Fragmentos de carta (lógica pura, sem DOM): desmanchar cópias ★0 e subir estrelas de UMA cópia.
 * `save.shards = { id: n }` é o cofre por carta (preso à conta, não negociável); não confundir com
 * `save.relics.fragments` (Fragmentos do Milênio). Save v10: cada cópia é uma instância (`js/inventory.js`).
 * Usado por `main.js` (`shardOptions`/`disenchant`/`starUp`) e por `sim/shards_check.mjs`.
 */
import { STARS, SHARD_CAP, starCost, shardCount } from "./rulesData.js";
import { instList, instIndex, freeInsts, worstFirst, bestFirst, deckUidSet, rebuildDerived } from "./inventory.js";

const num = (n) => Math.floor(n).toLocaleString("pt-BR");

/** Cópias que podem ir ao mercado: as livres (fora de todo deck, do Campo e das presas como Equipamento). */
export function spareCopiesOf(save, id, byId) {
  return freeInsts(save, id, byId).length;
}

/** Cópias que Campo/fragmentos podem gastar: as livres, mas a última cópia nunca é consumida. */
export function fusibleCopiesOf(save, id, byId) {
  return Math.max(0, Math.min(spareCopiesOf(save, id, byId), instList(save, id).length - 1));
}

/** Cópias ★0, não-foil e sem Equipamento, livres (fora de deck/Campo): as únicas que viram fragmento. */
function plainFree(save, id, byId, ix = null) {
  return freeInsts(save, id, byId, ix).filter((x) => x.star === 1 && !x.foil && !x.gear?.length);
}

/** Quantas cópias de `id` podem ser desmanchadas agora (nunca a última cópia). */
export function disenchantableCopies(save, id, byId, ix = null) {
  const total = ix ? (ix.byId.get(id) || []).length : instList(save, id).length;
  return Math.max(0, Math.min(plainFree(save, id, byId, ix).length, total - 1));
}

/**
 * Desmanche: `qty` cópias ★0 comuns livres → +1 fragmento da carta cada (as cópias somem).
 * @returns {{ok:boolean, reason?:string, gained:number, shards:number, max:number}}
 */
export function disenchantApply(save, card, qty = 1, byId) {
  const id = card?.id;
  const max = id ? disenchantableCopies(save, id, byId) : 0;
  const have = id ? shardCount(save.shards, id) : 0;
  if (!card?.isMonster) return { ok: false, reason: "Só monstros viram fragmentos.", gained: 0, shards: have, max: 0 };
  qty = Math.max(1, Math.floor(qty) || 1);
  if (max < 1) return { ok: false, reason: "Nenhuma cópia ★0 livre (fora de deck, sem foil nem equipamento, e a última fica).", gained: 0, shards: have, max };
  if (have >= SHARD_CAP) return { ok: false, reason: "Cofre de fragmentos cheio.", gained: 0, shards: have, max };
  const n = Math.min(qty, max, SHARD_CAP - have);
  for (const x of plainFree(save, id, byId).sort((a, b) => parseInt(b.uid, 36) - parseInt(a.uid, 36)).slice(0, n)) delete save.cards[x.uid];
  (save.shards ||= {})[id] = have + n;
  rebuildDerived(save);
  return { ok: true, gained: n, shards: have + n, max: max - n };
}

/** { nível interno: cópias } das cópias NÃO-foil de `id` (foil ainda não sobe de estrela: GDD §11). */
function levelsOf(save, id, ix = null) {
  const out = {};
  for (const x of ix ? ix.byId.get(id) || [] : instList(save, id)) if (!x.foil) out[x.star] = (out[x.star] || 0) + 1;
  return out;
}

/** Estado de cada degrau possível para `card` (uma cópia de nível `level` → `level+1`). */
function stepInfo(save, card, level, counts) {
  const cost = starCost(card, level + 1);
  const have = shardCount(save.shards, card.id);
  const hasCopy = (counts[level] || 0) > 0;
  const ok = hasCopy && have >= cost.shards && save.dp >= cost.dp;
  let reason = null;
  if (!hasCopy) reason = "Sem cópia nesse nível.";
  else if (have < cost.shards) reason = `Faltam ${num(cost.shards - have)} fragmento(s).`;
  else if (save.dp < cost.dp) reason = `Faltam ${num(cost.dp - save.dp)} DP.`;
  return { level, next: level + 1, copies: counts[level] || 0, shards: cost.shards, dp: cost.dp, ok, reason };
}

/** A cópia que sobe quando ninguém escolheu: a melhor daquele nível (no deck primeiro, depois a mais equipada). */
export function starUpTarget(save, id, level, byId) {
  const inDeck = deckUidSet(save);
  const list = instList(save, id).filter((x) => x.star === level && !x.foil);
  return bestFirst(list, byId).sort((a, b) => (inDeck.has(b.uid) ? 1 : 0) - (inDeck.has(a.uid) ? 1 : 0))[0] || null;
}

/**
 * Subir estrela: aplica fragmentos + DP em UMA cópia de nível interno `level` (ela vira `level+1`).
 * `uid` escolhe a cópia (tem de estar nesse nível); sem ele vai `starUpTarget`. A cópia pode estar no deck.
 * @returns {{ok:boolean, reason?:string, next?:number, shards?:number, dp?:number, left?:number, uid?:string}}
 */
export function starUpApply(save, card, level, uid = null, byId = null) {
  if (!card?.isMonster) return { ok: false, reason: "Só monstros têm estrelas." };
  level = Math.floor(level);
  if (!(level >= 1 && level < STARS.max)) return { ok: false, reason: "Estrela máxima." };
  const step = stepInfo(save, card, level, levelsOf(save, card.id));
  if (!step.ok) return { ok: false, ...step };
  const target = uid ? save.cards[uid] && save.cards[uid].id === card.id && save.cards[uid].star === level && !save.cards[uid].foil && { uid } : starUpTarget(save, card.id, level, byId || new Map());
  if (!target) return { ...step, ok: false, reason: "Essa cópia não está nesse nível." };
  save.cards[target.uid].star = level + 1;
  save.shards[card.id] = shardCount(save.shards, card.id) - step.shards;
  if (save.shards[card.id] <= 0) delete save.shards[card.id];
  save.dp -= step.dp;
  rebuildDerived(save);
  return { ok: true, ...step, uid: target.uid, left: shardCount(save.shards, card.id) };
}

/**
 * Painel por carta (só monstros que o jogador tem ou tem fragmentos): desmanchável agora, fragmentos e degraus.
 * @returns {Array<{id:string, shards:number, disenchantable:number, levels:Object, steps:Array}>}
 */
export function shardOptionsOf(save, cardById) {
  const ids = new Set([...Object.keys(save.collection || {}), ...Object.keys(save.shards || {})]);
  const out = [];
  const ix = instIndex(save); // uma varredura só: antes era O(ids × cópias) e travava com coleção grande
  for (const id of ids) {
    const card = cardById.get(id);
    if (!card?.isMonster) continue;
    const counts = levelsOf(save, id, ix);
    const steps = [];
    for (let l = 1; l < STARS.max; l++) if (counts[l]) steps.push(stepInfo(save, card, l, counts));
    const shards = shardCount(save.shards, id);
    const disenchantable = disenchantableCopies(save, id, cardById, ix);
    if (shards || disenchantable || steps.length) out.push({ id, shards, disenchantable, levels: counts, steps });
  }
  return out;
}
