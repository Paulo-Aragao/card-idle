/**
 * Cópias únicas (save v10) — lógica pura, sem DOM. Cada cópia de carta é uma instância própria:
 *
 *   save.cards   { uid: { id, star, foil, gear } }   ← fonte da verdade
 *                  star = nível interno 1..STARS.max (1 = ★0) · foil = cosmético · gear = [ids de Equip Spell] (só monstros)
 *   save.deck    [uid × 30] (deck ativo) · save.decks[i].uids (decks salvos; podem dividir as mesmas cópias)
 *   save.field   id da Magia de Campo (o nível é por carta em save.fields; prende 1 cópia)
 *
 * `collection` / `stars` / `foil` continuam no save, mas DERIVADOS (rebuildDerived) para quem só lê
 * (Fichário, Conquistas, secretos, nuvem). Toda mudança passa por aqui ou por main.js, que reconstrói.
 * Equipamentos (as cartas Equip Spell) não têm atributos: as cópias usadas = soma de `gear` das instâncias.
 */
import { starMultiplier, STARS } from "./rulesData.js";
import { GEAR_RULES, gearBonus, gearTotal, isGearId } from "./gearData.js";

export const MAX_GEAR = 3;
export const UID_RE = /^[a-z0-9]{1,12}$/;

export function newUid(save) {
  save.uidSeq = (save.uidSeq | 0) + 1;
  return save.uidSeq.toString(36);
}

export function makeInst(id, { star = 1, foil = false, gear = [] } = {}) {
  return { id: String(id), star: Math.max(1, Math.min(STARS.max, Math.floor(star) || 1)), foil: !!foil, gear: [...(gear || [])] };
}

export function addInst(save, id, opts) {
  const uid = newUid(save);
  (save.cards ||= {})[uid] = makeInst(id, opts);
  return uid;
}

export const instOf = (save, uid) => save.cards?.[uid] || null;

/** [{ uid, id, star, foil, gear }] de todas as cópias (ou só de `id`). */
export function instList(save, id = null) {
  const out = [];
  for (const [uid, x] of Object.entries(save.cards || {})) if (id == null || x.id === id) out.push({ uid, ...x });
  return out;
}

/** Reconstrói collection {id:n}, stars {id:[níveis ≥2 desc]} e foil {id:n} a partir das instâncias. */
export function rebuildDerived(save) {
  const collection = {};
  const stars = {};
  const foil = {};
  for (const x of Object.values(save.cards || {})) {
    collection[x.id] = (collection[x.id] || 0) + 1;
    if (x.star > 1) (stars[x.id] ||= []).push(x.star);
    if (x.foil) foil[x.id] = (foil[x.id] || 0) + 1;
  }
  for (const arr of Object.values(stars)) arr.sort((a, b) => b - a);
  save.collection = collection;
  save.stars = stars;
  save.foil = foil;
  return save;
}

/** Cópias presas em algum deck (o ativo e os salvos): não vão ao Mercado nem à Forja. */
export function deckUidSet(save) {
  const set = new Set(save.deck || []);
  for (const d of save.decks || []) for (const u of d.uids || []) set.add(u);
  return set;
}

/** { equipId: cópias presas em monstros } */
export function equipUsed(save) {
  const used = {};
  for (const x of Object.values(save.cards || {})) for (const g of x.gear || []) used[g] = (used[g] || 0) + 1;
  return used;
}

export const copiesOf = (save, id) => instList(save, id).length;

/** Força da cópia (para escolher as melhores): ATK+HP com Estrela e Equipamentos. */
export function instScore(inst, card, byId) {
  if (!card) return 0;
  if (!card.isMonster) return card.power || 0;
  const m = starMultiplier(inst.star);
  const g = inst.gear?.length ? gearTotal(inst.gear, card, byId) : { atk: 0, hp: 0 };
  return Math.round(card.atk * m) + Math.round(card.hp * m) + g.atk + g.hp;
}

/** Melhores primeiro: força, depois foil, depois a mais antiga. */
export function bestFirst(list, byId) {
  return [...list].sort((a, b) => instScore(b, byId.get(b.id), byId) - instScore(a, byId.get(a.id), byId) || (b.foil ? 1 : 0) - (a.foil ? 1 : 0) || parseInt(a.uid, 36) - parseInt(b.uid, 36));
}

/** Piores primeiro (o que a Forja/Campo/Mercado gastam quando ninguém escolheu a cópia). */
export function worstFirst(list, byId) {
  return bestFirst(list, byId).reverse();
}

/**
 * Cópias livres de `id` (fora de qualquer deck, do slot de Campo e, se for Equip Spell, das presas em monstros).
 * Para Campo/Equipamento as cópias são iguais: devolve as de uid mais novo como "livres".
 */
export function freeInsts(save, id, byId, ix = null) {
  const card = byId.get(id);
  const all = ix ? [...(ix.byId.get(id) || [])] : instList(save, id);
  if (card?.isField || isGearId(id)) {
    const held = (save.field === id ? 1 : 0) + ((ix ? ix.equip : equipUsed(save))[id] || 0);
    return all.sort((a, b) => parseInt(b.uid, 36) - parseInt(a.uid, 36)).slice(0, Math.max(0, all.length - held));
  }
  const locked = ix ? ix.locked : deckUidSet(save);
  return all.filter((x) => !locked.has(x.uid));
}

/** Índice de uma passada só (O(n)): cópias por id, uids presos em deck e Equipamentos presos. Use em laços sobre muitas cartas. */
export function instIndex(save) {
  const byId = new Map();
  for (const [uid, x] of Object.entries(save.cards || {})) {
    let l = byId.get(x.id);
    if (!l) byId.set(x.id, (l = []));
    l.push({ uid, ...x });
  }
  return { byId, locked: deckUidSet(save), equip: equipUsed(save) };
}

/** A cópia `uid` pode sair da coleção (Mercado)? Equipamentos dela voltam para o inventário. */
export function canRelease(save, uid, byId) {
  const x = instOf(save, uid);
  if (!x) return false;
  return freeInsts(save, x.id, byId).some((f) => f.uid === uid);
}

/** ids do deck (na ordem das cópias). */
export function deckIdsOf(save, uids = save.deck) {
  return (uids || []).map((u) => save.cards?.[u]?.id).filter(Boolean);
}

/** Formato do motor/poder: { id: [{ star, foil, gear }] } das cópias do deck. */
export function deckCopies(save, uids = save.deck) {
  const out = {};
  for (const u of uids || []) {
    const x = save.cards?.[u];
    if (x) (out[x.id] ||= []).push({ star: x.star, foil: x.foil, gear: [...(x.gear || [])] });
  }
  return out;
}

/** Slots de Equipamento de uma cópia (pela Estrela dela). */
export const gearSlotsOf = (inst) => GEAR_RULES.slotsByStar(inst?.star || 1);

/**
 * Equipa sozinho as cópias `uids` (deck): tira os Equipamentos delas e redistribui todos os livres,
 * gulosamente pelo maior ganho (afinidade, Mestre de Armas, efeitos). Mexe só nessas cópias.
 * @returns {number} quantos Equipamentos ficaram presos nelas
 */
export function autoGearInsts(save, uids, byId) {
  const targets = [...new Set(uids)].map((u) => ({ u, x: save.cards?.[u] })).filter(({ x }) => x && byId.get(x.id)?.isMonster);
  for (const { x } of targets) x.gear = [];
  const used = equipUsed(save);
  const pool = [];
  for (const x of instList(save)) {
    if (!isGearId(x.id)) continue;
    if (used[x.id] > 0) {
      used[x.id]--;
      continue;
    }
    pool.push(byId.get(x.id));
  }
  const eqs = pool.filter(Boolean).sort((a, b) => b.spellProfile.atkBonus + b.spellProfile.hpBonus - (a.spellProfile.atkBonus + a.spellProfile.hpBonus));
  const room = new Map(targets.map(({ u, x }) => [u, gearSlotsOf(x)]));
  let n = 0;
  for (const eq of eqs) {
    let best = null;
    let bestV = 0;
    for (const { u, x } of targets) {
      if (room.get(u) <= 0) continue;
      const c = byId.get(x.id);
      const b = gearBonus(eq, c);
      const master = c.effects?.some((e) => e.type === "equip_master") ? 2 : 1;
      const v = (b.atk + b.hp) * master * (1 + 0.15 * (c.effects?.length || 0));
      if (v > bestV) {
        bestV = v;
        best = { u, x };
      }
    }
    if (!best) break;
    best.x.gear.push(eq.id);
    room.set(best.u, room.get(best.u) - 1);
    n++;
  }
  return n;
}

/** Nunca mais Equipamentos presos que cópias, nem acima dos slots, nem em quem não é monstro. */
export function normalizeGearInsts(save, byId) {
  const left = {};
  for (const x of instList(save)) if (isGearId(x.id)) left[x.id] = (left[x.id] || 0) + 1;
  for (const [, x] of Object.entries(save.cards || {})) {
    if (!x.gear?.length) continue;
    if (!byId.get(x.id)?.isMonster) {
      x.gear = [];
      continue;
    }
    const ok = [];
    for (const g of x.gear) {
      if ((left[g] || 0) > 0 && ok.length < gearSlotsOf(x)) {
        ok.push(g);
        left[g]--;
      }
    }
    x.gear = ok;
  }
}

/**
 * Migração v≤9 → v10: contagens + estrelas por cópia + foil (entre as ★0) + equipamento por id viram instâncias.
 * O equipamento (que valia para todas as cópias) fica na MELHOR cópia; os decks apontam para as melhores cópias,
 * como o motor escolhia antes (estreladas primeiro, depois as foil).
 */
export function migrateToInstances(save, { collection = {}, stars = {}, foil = {}, gear = {}, decks = [], deck = [] }) {
  save.cards = {};
  save.uidSeq = 0;
  const byIdUids = {};
  for (const [id, n] of Object.entries(collection)) {
    const lv = (Array.isArray(stars[id]) ? stars[id] : []).slice(0, n).sort((a, b) => b - a);
    let nf = Math.max(0, Math.min(Math.floor(foil[id] || 0), n - lv.length));
    const uids = [];
    for (let k = 0; k < n; k++) {
      const star = lv[k] || 1;
      const isFoil = star === 1 && nf > 0 ? (nf--, true) : false;
      uids.push(addInst(save, id, { star, foil: isFoil }));
    }
    byIdUids[id] = uids; // já na ordem das melhores (estrela desc, foil, comuns)
    const g = gear[id];
    if (Array.isArray(g) && g.length && uids[0]) save.cards[uids[0]].gear = g.slice(0, MAX_GEAR);
  }
  const toUids = (ids) => {
    const take = {};
    const out = [];
    for (const id of ids || []) {
      const i = take[id] || 0;
      const u = byIdUids[id]?.[i];
      if (u) {
        out.push(u);
        take[id] = i + 1;
      }
    }
    return out;
  };
  save.deck = toUids(deck);
  save.decks = (decks || []).map((d) => ({ name: d.name, uids: toUids(d.ids), field: d.field ?? null }));
  return save;
}
