/**
 * Carrega o banco de cartas do jogo em Node, sem DOM: substitui o fetch("./cards.json")
 * do navegador por uma leitura de arquivo e reaproveita a normalização real de js/cardData.js.
 */
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

export async function loadDb() {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).endsWith("cards.json")) {
      const txt = await readFile(path.join(ROOT, "cards.json"), "utf8");
      return { ok: true, status: 200, json: async () => JSON.parse(txt) };
    }
    return realFetch(url);
  };
  const { loadCardDatabase } = await import("../../js/cardData.js");
  const db = await loadCardDatabase();
  globalThis.fetch = realFetch;
  return db;
}
