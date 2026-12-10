import { deckBlock, STARS } from "./rulesData.js";
import { FIELD_DEFS, FIELD_RULES, AFFIXES, AFFIX_TIERS } from "./fieldsData.js";
import { isGearId } from "./gearData.js";
/**
 * Persistência no localStorage + Exportar/Importar em Base64.
 * A chave continua `sacred_cards_idle_save_v1` (saves antigos são migrados: campos novos recebem default).
 */

import { sanitizeAchievements } from "./achievementsData.js";
import { BASE_DUELISTS, DUELIST_BY_SLUG, challengeKey, isValidKey, migrateLegacyProgress, removedKeyDifficulty, nearestOpenChallenge } from "./duelistsData.js";

const SAVE_KEY = "sacred_cards_idle_save_v1";
// v4: fases lineares → desafios `slug:nível` (duelistsData.js)
// v5: elenco só Duel Monsters — chaves/revelações de duelistas removidos somem na sanitização (isValidKey/DUELIST_BY_SLUG);
//     `autoAdvance` saiu da UI e da lógica (mantido no save só por compatibilidade, sempre false)
export const SAVE_VERSION = 9;
// v7: vários decks (decks/activeDeck) · v8: Estrelas por cópia (stars[id] vira lista)
// v9: cofre de fragmentos `shards` ({ id: n }, por carta; a fusão de pares saiu — estrelas salvas ficam)
// v6: cartas personalizadas #901–#934/#962–#971 arquivadas (archive/); o id #901 agora é o Mundo Toon

const DEFAULT_SETTINGS = {
  sfxMuted: false,
  musicMuted: false,
  motion: "auto", // auto | full | reduced
  skipPacks: false,
};

export function createDefaultSave(starterDeckIds) {
  const collection = {};
  for (const id of starterDeckIds) collection[id] = (collection[id] || 0) + 1;
  collection["301"] = (collection["301"] || 0) + 1; // Legendary Sword: 1º Equipamento de inventário
  return {
    version: SAVE_VERSION,
    dp: 80,
    challenge: challengeKey(BASE_DUELISTS[0].slug, 1), // desafio atual (`slug:nível` ou `inf:N`)
    beaten: {}, // desafios vencidos: { chave: timestamp da 1ª vitória }
    revealed: {}, // duelistas secretos revelados: { slug: timestamp }
    totalWins: 0,
    totalLosses: 0,
    winStreak: 0,
    bestStreak: 0,
    speed: 1,
    autoAdvance: false, // v5: sem auto-avançar (campo mantido só por compatibilidade)
    challengeRecord: {}, // histórico por desafio: { [chave]: { w, l, recent } }
    collection,
    seen: Object.fromEntries(Object.keys(collection).map((id) => [id, true])),
    deck: [...starterDeckIds],
    field: null, // slot de Magia de Campo (fora dos 30)
    relics: { owned: {}, equipped: [], fragments: 0 }, // Relíquias do Milênio (nível por id)
    decks: [], // vários decks: [{ name, ids, field }] (o ativo espelha deck/field)
    activeDeck: 0,
    foil: {}, // cópias FOIL (cosmético): { id: quantidade }; contam na coleção
    stars: {}, // Estrelas POR CÓPIA: { id: [níveis internos 2..6 desc] }; cópias sem estrela = coleção − estreladas
    shards: {}, // v9: fragmentos POR CARTA (monstros): { id: n } — desmanchar cópia ★0 = +1; sobe estrelas (≠ relics.fragments)
    fields: {}, // Campos: { id: { level, affix } } — nível e efeito sorteado no drop
    gear: {}, // Equipamentos de inventário: { monsterId: [equipIds] }
    gearInit: false, // já equipou sozinho uma vez (saves de antes dos Equipamentos)
    achievements: { claimed: {}, title: null }, // Conquistas/Coleções resgatadas (id → timestamp) + título ativo
    pity: { super: 0, legend: 0 },
    dropBag: { since: Date.now(), cards: {} }, // bolsa de drops dos duelistas (Duelo): { id: qtd } desde o último esvaziar
    stats: { packsOpened: 0, kills: 0, legendsPulled: 0, sold: 0, bought: 0 },
    settings: { ...DEFAULT_SETTINGS },
    lastSeen: Date.now(),
  };
}

const int = (v, min = 0, fallback = 0) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.max(min, n) : fallback;
};

export const MAX_DECKS = 8;

/** Vários decks: [{ name, ids (até 30), field }]; cartas desconhecidas saem, o resto é conferido na hora de ativar. */
function sanitizeDecks(raw, validCardIds, collection) {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, MAX_DECKS).map((d, i) => ({
    name: String(d?.name || `Deck ${i + 1}`).slice(0, 20),
    ids: (Array.isArray(d?.ids) ? d.ids : []).filter((id) => validCardIds.has(id)).slice(0, 30),
    field: typeof d?.field === "string" && validCardIds.has(d.field) && (collection[d.field] || 0) > 0 ? d.field : null,
  }));
}

/** Estrelas por cópia: { id: [níveis internos 2..6, do maior ao menor] }. v≤7 guardava um número só (todas as cópias): vira 1 cópia estrelada. */
function sanitizeStars(raw, validCardIds) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [id, v] of Object.entries(raw)) {
    if (!validCardIds.has(id)) continue;
    const arr = (Array.isArray(v) ? v : [v])
      .map((x) => Math.min(STARS.max, Math.floor(Number(x))))
      .filter((x) => x >= 2)
      .sort((a, b) => b - a);
    if (arr.length) out[id] = arr;
  }
  return out;
}

/**
 * Fragmentos de carta: { id: 1..99999 }. Só monstros (fora Campo/Equipamento) de ids conhecidos; o resto é descartado.
 * `monsterIds` (opcional) = ids de monstros do banco; sem ele só filtra Campo/Equipamentos.
 */
function sanitizeShards(raw, validCardIds, monsterIds) {
  const out = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [id, v] of Object.entries(raw)) {
    if (!validCardIds.has(id) || FIELD_DEFS[id] || isGearId(id) || (monsterIds && !monsterIds.has(id))) continue;
    const n = Math.min(99999, Math.floor(Number(v)));
    if (n > 0) out[id] = n;
  }
  return out;
}

/** Foil: { id: quantidade } (só ids conhecidos; nunca mais que as cópias que existem sem estrela). */
function sanitizeFoil(raw, validCardIds, collection, stars) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [id, v] of Object.entries(raw)) {
    if (!validCardIds.has(id)) continue;
    const n = Math.min(Math.floor(Number(v)) || 0, Math.max(0, (collection[id] || 0) - (stars[id]?.length || 0)));
    if (n > 0) out[id] = n;
  }
  return out;
}

/** Campos: { id: { level 1..max, affix {key,tier}|null } } (só ids de campo conhecidos) */
function sanitizeFields(raw, validCardIds) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [id, v] of Object.entries(raw)) {
    if (!FIELD_DEFS[id] || !validCardIds.has(id) || !v || typeof v !== "object") continue;
    const level = Math.max(1, Math.min(FIELD_RULES.maxLevel, Math.floor(Number(v.level)) || 1));
    const a = v.affix;
    const affix = a && AFFIXES[a.key] && AFFIX_TIERS.some((t) => t.key === a.tier) ? { key: a.key, tier: a.tier } : null;
    out[id] = { level, affix };
  }
  return out;
}

/** Equipamentos de inventário: { monsterId: [equipId, ...] } (até 3 por monstro, só Equip Spells conhecidas) */
function sanitizeGear(raw, validCardIds) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [id, list] of Object.entries(raw)) {
    if (!validCardIds.has(id) || isGearId(id) || !Array.isArray(list)) continue;
    const ok = list.filter((g) => typeof g === "string" && isGearId(g) && validCardIds.has(g)).slice(0, 3);
    if (ok.length) out[id] = ok;
  }
  return out;
}

const RELIC_IDS = ["puzzle", "eye", "ring", "rod", "scale", "key", "necklace"];
function sanitizeRelics(raw) {
  const out = { owned: {}, equipped: [], fragments: 0 };
  if (!raw || typeof raw !== "object") return out;
  if (raw.owned && typeof raw.owned === "object") {
    for (const id of RELIC_IDS) {
      const lv = Math.floor(Number(raw.owned[id]));
      if (lv >= 1) out.owned[id] = Math.min(3, lv);
    }
  }
  if (Array.isArray(raw.equipped)) {
    for (const id of raw.equipped) if (out.owned[id] && !out.equipped.includes(id) && out.equipped.length < 3) out.equipped.push(id);
  }
  out.fragments = int(raw.fragments);
  return out;
}

/** { [chave]: { w, l, recent: [0/1 × até 10] } } — 1 = vitória. */
function sanitizeChallengeRecord(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [k, v] of Object.entries(raw)) {
    if (!isValidKey(k) || !v || typeof v !== "object") continue;
    const recent = Array.isArray(v.recent) ? v.recent.filter((x) => x === 0 || x === 1).slice(-10) : [];
    out[k] = { w: int(v.w), l: int(v.l), recent };
  }
  return out;
}

/** { chave válida: timestamp } */
function sanitizeKeyMap(raw, valid) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [k, v] of Object.entries(raw)) {
    const t = Number(v);
    if (valid(k) && Number.isFinite(t) && t > 0) out[k] = t;
  }
  return out;
}

/**
 * Progresso da campanha: v4 lê `beaten`/`challenge`/`challengeRecord`; saves v1–v3 (fases 1..13 +
 * Torneio Infinito) migram por duelistsData.migrateLegacyProgress sem perder o que já foi vencido.
 */
function sanitizeProgress(parsed) {
  const legacy = !parsed.beaten && (parsed.maxUnlockedWave != null || parsed.currentWave != null);
  const m = legacy ? migrateLegacyProgress(parsed) : null;
  const beaten = sanitizeKeyMap(m ? m.beaten : parsed.beaten, isValidKey);
  const revealed = sanitizeKeyMap(parsed.revealed, (slug) => DUELIST_BY_SLUG.get(slug)?.secret === true);
  const record = sanitizeChallengeRecord(m ? m.record : parsed.challengeRecord);
  const cur = m ? m.current : parsed.challenge;
  let challenge = typeof cur === "string" && isValidKey(cur) ? cur : challengeKey(BASE_DUELISTS[0].slug, 1);
  // v5: desafio de um duelista que saiu do elenco (só Duel Monsters) → desafio aberto de dificuldade mais próxima
  const removedD = removedKeyDifficulty(cur);
  if (removedD != null) challenge = nearestOpenChallenge({ beaten, revealed }, removedD);
  return { challenge, beaten, revealed, challengeRecord: record };
}

function sanitizeSave(parsed, validCardIds, starterDeckIds, monsterIds = null) {
  const base = createDefaultSave(starterDeckIds);
  if (!parsed || typeof parsed !== "object") return base;

  const collection = {};
  if (parsed.collection && typeof parsed.collection === "object") {
    for (const [id, qty] of Object.entries(parsed.collection)) {
      if (Number(parsed.version) < 6 && Number(id) === 901) continue;
      if (validCardIds.has(id) && Number.isFinite(qty) && qty > 0) collection[id] = Math.floor(qty);
    }
  }
  if (!Object.keys(collection).length) Object.assign(collection, base.collection);

  const deck = [];
  const counts = {};
  if (Array.isArray(parsed.deck)) {
    for (const id of parsed.deck) {
      if (validCardIds.has(id) && (collection[id] || 0) > (counts[id] || 0) && !deckBlock(deck, id) && deck.length < 30) {
        deck.push(id);
        counts[id] = (counts[id] || 0) + 1;
      }
    }
  }
  let finalDeck = deck;
  // 20–29 cartas (ex.: cópias acima do limite removidas): o main.js completa com a coleção
  if (deck.length !== 30 && deck.length < 20) {
    finalDeck = [...starterDeckIds];
    const need = {};
    for (const id of starterDeckIds) need[id] = (need[id] || 0) + 1;
    for (const [id, q] of Object.entries(need)) collection[id] = Math.max(collection[id] || 0, q);
  }

  const seen = {};
  const rawSeen = parsed.seen && typeof parsed.seen === "object" ? parsed.seen : null;
  for (const id of Object.keys(collection)) seen[id] = rawSeen ? Boolean(rawSeen[id]) : true;

  const progress = sanitizeProgress(parsed);
  const settingsIn = parsed.settings && typeof parsed.settings === "object" ? parsed.settings : {};
  const statsIn = parsed.stats && typeof parsed.stats === "object" ? parsed.stats : {};
  const pityIn = parsed.pity && typeof parsed.pity === "object" ? parsed.pity : {};

  const fieldOut = typeof parsed.field === "string" && validCardIds.has(parsed.field) && (collection[parsed.field] || 0) > 0 ? parsed.field : null;
  const decks = sanitizeDecks(parsed.decks, validCardIds, collection);
  const activeDeck = Math.min(Math.max(0, int(parsed.activeDeck)), Math.max(0, decks.length - 1));
  if (!decks.length) decks.push({ name: "Deck 1", ids: [...finalDeck], field: fieldOut });
  else if (decks[activeDeck].ids.length === 30 || !decks[activeDeck].ids.length) decks[activeDeck] = { ...decks[activeDeck], ids: [...finalDeck], field: fieldOut };
  const stars = sanitizeStars(parsed.stars, validCardIds);
  const fields = sanitizeFields(parsed.fields, validCardIds);
  const foil = sanitizeFoil(parsed.foil, validCardIds, collection, stars);
  // conserto: uma fusão antiga podia gastar a última cópia e deixar a carta com ★/nível sem existir na coleção
  for (const id of Object.keys(stars)) collection[id] = Math.max(collection[id] || 0, stars[id].length);
  for (const id of Object.keys(fields).filter((k) => fields[k].level > 1)) if (!collection[id]) collection[id] = 1;

  return {
    version: SAVE_VERSION,
    // v3: o Pó estelar acabou; o que sobrou vira DP 1:1
    dp: int(parsed.dp) + int(parsed.starChips),
    ...progress, // challenge, beaten, revealed, challengeRecord (main.js confere se o desafio está aberto)
    totalWins: int(parsed.totalWins),
    totalLosses: int(parsed.totalLosses),
    winStreak: int(parsed.winStreak),
    bestStreak: int(parsed.bestStreak),
    speed: [1, 2, 4].includes(Number(parsed.speed)) ? Number(parsed.speed) : 1,
    autoAdvance: false, // v5: removido (ninguém deixa avançar sozinho até cair numa parede); só compatibilidade
    collection,
    seen,
    deck: finalDeck,
    relics: sanitizeRelics(parsed.relics),
    stars,
    shards: sanitizeShards(parsed.shards, validCardIds, monsterIds), // v8→v9: ausente = {}
    foil,
    fields,
    gear: sanitizeGear(parsed.gear, validCardIds),
    gearInit: parsed.gearInit === true,
    achievements: sanitizeAchievements(parsed.achievements),
    field: fieldOut,
    decks,
    activeDeck,
    pity: { super: int(pityIn.super), legend: int(pityIn.legend) },
    dropBag: {
      since: int(parsed.dropBag?.since, 0, Date.now()) || Date.now(),
      cards: Object.fromEntries(Object.entries(parsed.dropBag?.cards || {}).filter(([id, n]) => validCardIds.has(id) && Number(n) > 0).map(([id, n]) => [id, Math.floor(Number(n))])),
    },
    stats: {
      packsOpened: int(statsIn.packsOpened),
      kills: int(statsIn.kills),
      legendsPulled: int(statsIn.legendsPulled),
      sold: int(statsIn.sold),
      bought: int(statsIn.bought),
    },
    settings: {
      sfxMuted: Boolean(settingsIn.sfxMuted),
      musicMuted: Boolean(settingsIn.musicMuted),
      motion: ["auto", "full", "reduced"].includes(settingsIn.motion) ? settingsIn.motion : "auto",
      skipPacks: Boolean(settingsIn.skipPacks),
    },
    lastSeen: Number.isFinite(Number(parsed.lastSeen)) && Number(parsed.lastSeen) > 0 ? Number(parsed.lastSeen) : Date.now(),
  };
}

export function loadSave(validCardIds, starterDeckIds, monsterIds = null) {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return { save: createDefaultSave(starterDeckIds), isNew: true };
    return { save: sanitizeSave(JSON.parse(raw), validCardIds, starterDeckIds, monsterIds), isNew: false };
  } catch {
    return { save: createDefaultSave(starterDeckIds), isNew: true };
  }
}

/** Save vindo de fora (nuvem): mesma sanitização do localStorage. */
export function sanitizeExternalSave(parsed, validCardIds, starterDeckIds, monsterIds = null) {
  return sanitizeSave(parsed, validCardIds, starterDeckIds, monsterIds);
}

export function persistSave(state) {
  try {
    state.lastSeen = Date.now();
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn("Não foi possível salvar no localStorage:", err);
  }
}

export function resetStoredSave(starterDeckIds) {
  localStorage.removeItem(SAVE_KEY);
  const fresh = createDefaultSave(starterDeckIds);
  persistSave(fresh);
  return fresh;
}

export function exportSaveToBase64(state) {
  const bytes = new TextEncoder().encode(JSON.stringify(state));
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

export function importSaveFromBase64(b64String, validCardIds, starterDeckIds, monsterIds = null) {
  const trimmed = (b64String || "").trim();
  if (!trimmed) throw new Error("Cole um código de save para importar.");
  let parsed;
  try {
    const bytes = Uint8Array.from(atob(trimmed), (c) => c.charCodeAt(0));
    parsed = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Error("O código não é um save válido. Confira se copiou o texto inteiro.");
  }
  if (!parsed || typeof parsed !== "object" || !parsed.collection) {
    throw new Error("O código não contém uma coleção de cartas.");
  }
  const clean = sanitizeSave(parsed, validCardIds, starterDeckIds, monsterIds);
  persistSave(clean);
  return clean;
}
