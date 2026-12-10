/**
 * Fragmentos de carta (lógica pura, sem DOM): desmanchar cópias ★0 e subir estrelas.
 * `save.shards = { id: n }` é o cofre por carta (preso à conta, não negociável); não confundir com
 * `save.relics.fragments` (Fragmentos do Milênio). Usado por `main.js` (`shardOptions`/`disenchant`/`starUp`) e por `sim/shards_check.mjs`.
 */
import { STARS, SHARD_CAP, starCost, starLevelsOf, levelCounts, deckFoil, foilCount, shardCount } from "./rulesData.js";
import { gearUsed } from "./gearData.js";

const num = (n) => Math.floor(n).toLocaleString("pt-BR");

/** Cópias do deck salvo + slot de Campo + Equipamentos presos (o que `spareCopies` desconta). */
function reservedCopies(save, id) {
  return (save.deck || []).filter((d) => d === id).length + (save.field === id ? 1 : 0) + (gearUsed(save.gear)[id] || 0);
}

/** Cópias que podem ir ao mercado: o que sobra além do deck salvo, do slot de Campo, dos Equipamentos e das foil guardadas. */
export function spareCopiesOf(save, id) {
  const foilKept = Math.max(0, foilCount(save.foil, id) - (deckFoil(save.deck, save.stars, save.foil)[id] || 0));
  return Math.max(0, (save.collection[id] || 0) - reservedCopies(save, id) - foilKept);
}

/** Cópias que Campo/fragmentos podem gastar: as livres, mas a última cópia nunca é consumida. */
export function fusibleCopiesOf(save, id) {
  return Math.max(0, Math.min(spareCopiesOf(save, id), (save.collection[id] || 0) - 1));
}

/**
 * Quantas cópias ★0 NÃO-foil de `id` podem ser desmanchadas agora: livres (fora do deck salvo e do Campo),
 * nunca a última cópia, nunca estreladas nem foil.
 */
export function disenchantableCopies(save, id) {
  const plain = levelCounts(save.collection, save.stars, id, save.foil)[1] || 0;
  // o deck usa primeiro as estreladas, depois as foil; o resto das vagas ocupa cópias ★0 comuns
  const inDeck = reservedCopies(save, id);
  const plainReserved = Math.max(0, inDeck - starLevelsOf(save.stars, id).length - (deckFoil(save.deck, save.stars, save.foil)[id] || 0));
  return Math.max(0, Math.min(fusibleCopiesOf(save, id), plain - plainReserved));
}

/**
 * Desmanche: `qty` cópias ★0 comuns → +1 fragmento da carta cada.
 * @returns {{ok:boolean, reason?:string, gained:number, shards:number, max:number}}
 */
export function disenchantApply(save, card, qty = 1) {
  const id = card?.id;
  const max = id ? disenchantableCopies(save, id) : 0;
  const have = id ? shardCount(save.shards, id) : 0;
  if (!card?.isMonster) return { ok: false, reason: "Só monstros viram fragmentos.", gained: 0, shards: have, max: 0 };
  qty = Math.max(1, Math.floor(qty) || 1);
  if (max < 1) return { ok: false, reason: "Nenhuma cópia ★0 livre (fora do deck, sem foil, e a última fica).", gained: 0, shards: have, max };
  if (have >= SHARD_CAP) return { ok: false, reason: "Cofre de fragmentos cheio.", gained: 0, shards: have, max };
  const n = Math.min(qty, max, SHARD_CAP - have);
  save.collection[id] -= n;
  (save.shards ||= {})[id] = have + n;
  return { ok: true, gained: n, shards: have + n, max: max - n };
}

/** Estado de cada degrau possível para `card` (uma cópia de nível `level` → `level+1`). */
function stepInfo(save, card, level, counts) {
  const cost = starCost(card, level + 1);
  const have = shardCount(save.shards, card.id);
  const hasCopy = (counts[level] || 0) > 0;
  const ok = hasCopy && have >= cost.shards && save.dp >= cost.dp;
  let reason = null;
  if (!hasCopy) reason = "Sem cópia nesse nível (foil não sobe nesta versão).";
  else if (have < cost.shards) reason = `Faltam ${num(cost.shards - have)} fragmento(s).`;
  else if (save.dp < cost.dp) reason = `Faltam ${num(cost.dp - save.dp)} DP.`;
  return { level, next: level + 1, copies: counts[level] || 0, shards: cost.shards, dp: cost.dp, ok, reason };
}

/**
 * Subir estrela: aplica fragmentos + DP em UMA cópia não-foil de nível interno `level` (ela vira `level+1`).
 * Não consome a cópia. A cópia pode estar no deck (o deck usa as melhores cópias).
 * @returns {{ok:boolean, reason?:string, next?:number, shards?:number, dp?:number, left?:number}}
 */
export function starUpApply(save, card, level) {
  if (!card?.isMonster) return { ok: false, reason: "Só monstros têm estrelas." };
  level = Math.floor(level);
  if (!(level >= 1 && level < STARS.max)) return { ok: false, reason: "Estrela máxima." };
  const counts = levelCounts(save.collection, save.stars, card.id, save.foil);
  const step = stepInfo(save, card, level, counts);
  if (!step.ok) return { ok: false, ...step };
  const arr = [...starLevelsOf(save.stars, card.id)];
  if (level > 1) arr.splice(arr.indexOf(level), 1);
  arr.push(level + 1);
  arr.sort((a, b) => b - a);
  (save.stars ||= {})[card.id] = arr;
  save.shards[card.id] = shardCount(save.shards, card.id) - step.shards;
  if (save.shards[card.id] <= 0) delete save.shards[card.id];
  save.dp -= step.dp;
  return { ok: true, ...step, left: shardCount(save.shards, card.id) };
}

/**
 * Painel por carta (só monstros que o jogador tem ou tem fragmentos): desmanchável agora, fragmentos e degraus.
 * @returns {Array<{id:string, shards:number, disenchantable:number, levels:Object, steps:Array}>}
 */
export function shardOptionsOf(save, cardById) {
  const ids = new Set([...Object.keys(save.collection), ...Object.keys(save.shards || {})]);
  const out = [];
  for (const id of ids) {
    const card = cardById.get(id);
    if (!card?.isMonster) continue;
    const counts = levelCounts(save.collection, save.stars, id, save.foil);
    const steps = [];
    for (let l = 1; l < STARS.max; l++) if (counts[l]) steps.push(stepInfo(save, card, l, counts));
    const shards = shardCount(save.shards, id);
    const disenchantable = disenchantableCopies(save, id);
    if (shards || disenchantable || steps.length) out.push({ id, shards, disenchantable, levels: counts, steps });
  }
  return out;
}
