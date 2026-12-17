/**
 * Carrega os JSON de `data/` UMA vez (top-level await) e entrega como `DATA`.
 *
 * Os módulos `*Data.js` importam daqui e exportam as mesmas constantes de sempre (CARD_EFFECTS, FIELD_DEFS…),
 * então o resto do jogo não muda. Número, id, cor e texto vivem em `data/*.json`; no JS fica só o que é função.
 * No navegador usa `fetch` (precisa de servidor HTTP); no Node (sim/, dev-tools/) lê do disco.
 * Cada arquivo está descrito em `data/README.md`.
 */
const FILES = ["effects", "gear", "fields", "rules", "taxonomy", "boosters", "achievements", "relics", "ladder", "spells", "rituals"];

async function readJson(name) {
  const url = new URL(`../data/${name}.json`, import.meta.url);
  if (typeof window === "undefined" && typeof process !== "undefined" && process.versions?.node) {
    const [{ readFile }, { fileURLToPath }] = await Promise.all([import("node:fs/promises"), import("node:url")]);
    return JSON.parse(await readFile(fileURLToPath(url), "utf8"));
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Falha ao carregar data/${name}.json (HTTP ${res.status})`);
  return res.json();
}

export const DATA = Object.fromEntries(await Promise.all(FILES.map(async (n) => [n, await readJson(n)])));
