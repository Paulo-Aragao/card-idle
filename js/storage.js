/**
 * Persistência no localStorage + Exportação e Importação de Save em Base64.
 */

const SAVE_KEY = "sacred_cards_idle_save_v1";

export function createDefaultSave(starterDeckIds) {
  const collection = {};
  for (const id of starterDeckIds) {
    collection[id] = (collection[id] || 0) + 1;
  }

  return {
    version: 1,
    dp: 80, // Começa com DP suficiente para testar a loja rapidamente
    currentWave: 1,
    maxUnlockedWave: 1,
    totalWins: 0,
    totalLosses: 0,
    speed: 1,
    autoAdvance: true,
    collection, // { "001": 2, ... }
    deck: [...starterDeckIds], // array de 30 ids
  };
}

function sanitizeSave(parsed, validCardIds, starterDeckIds) {
  const base = createDefaultSave(starterDeckIds);
  if (!parsed || typeof parsed !== "object") return base;

  const collection = {};
  if (parsed.collection && typeof parsed.collection === "object") {
    for (const [id, qty] of Object.entries(parsed.collection)) {
      if (validCardIds.has(id) && Number.isFinite(qty) && qty > 0) {
        collection[id] = Math.floor(qty);
      }
    }
  }

  // Garante pelo menos as cartas do deck inicial se a coleção estiver vazia
  if (Object.keys(collection).length === 0) {
    Object.assign(collection, base.collection);
  }

  const deck = [];
  const deckCounts = {};
  if (Array.isArray(parsed.deck)) {
    for (const id of parsed.deck) {
      if (
        validCardIds.has(id) &&
        (collection[id] || 0) > (deckCounts[id] || 0) &&
        (deckCounts[id] || 0) < 3 &&
        deck.length < 30
      ) {
        deck.push(id);
        deckCounts[id] = (deckCounts[id] || 0) + 1;
      }
    }
  }

  const finalDeck = deck.length === 30 ? deck : [...starterDeckIds];
  if (deck.length !== 30) {
    // Garante que todas as cartas do starter existam na coleção caso precise de fallback
    const needed = {};
    for (const id of starterDeckIds) needed[id] = (needed[id] || 0) + 1;
    for (const [id, qty] of Object.entries(needed)) {
      collection[id] = Math.max(collection[id] || 0, qty);
    }
  }

  const maxUnlockedWave = Math.max(1, Math.floor(Number(parsed.maxUnlockedWave) || 1));
  const currentWave = Math.min(maxUnlockedWave, Math.max(1, Math.floor(Number(parsed.currentWave) || 1)));
  const speed = [1, 2, 4].includes(Number(parsed.speed)) ? Number(parsed.speed) : 1;

  return {
    version: 1,
    dp: Math.max(0, Math.floor(Number(parsed.dp) || 0)),
    currentWave,
    maxUnlockedWave,
    totalWins: Math.max(0, Math.floor(Number(parsed.totalWins) || 0)),
    totalLosses: Math.max(0, Math.floor(Number(parsed.totalLosses) || 0)),
    speed,
    autoAdvance: parsed.autoAdvance !== false,
    collection,
    deck: finalDeck,
  };
}

export function loadSave(validCardIds, starterDeckIds) {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return createDefaultSave(starterDeckIds);
    const parsed = JSON.parse(raw);
    return sanitizeSave(parsed, validCardIds, starterDeckIds);
  } catch {
    return createDefaultSave(starterDeckIds);
  }
}

export function persistSave(state) {
  try {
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
  const json = JSON.stringify(state);
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

export function importSaveFromBase64(b64String, validCardIds, starterDeckIds) {
  const trimmed = (b64String || "").trim();
  if (!trimmed) throw new Error("Código Base64 vazio.");
  const binary = atob(trimmed);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  const json = new TextDecoder().decode(bytes);
  const parsed = JSON.parse(json);
  if (!parsed || typeof parsed !== "object" || !parsed.collection) {
    throw new Error("Save inválido ou corrompido.");
  }
  const clean = sanitizeSave(parsed, validCardIds, starterDeckIds);
  persistSave(clean);
  return clean;
}
