import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

export const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "out");
mkdirSync(OUT, { recursive: true });

export const pct = (x, d = 0) => `${(x * 100).toFixed(d)}%`;
export const num = (x, d = 0) => Number(x).toLocaleString("pt-BR", { maximumFractionDigits: d, minimumFractionDigits: d });
/** Margem de erro ~95% para uma proporção. */
export const moe = (p, n) => 1.96 * Math.sqrt((p * (1 - p)) / Math.max(1, n));

export function table(headers, rows) {
  const line = (cells) => `| ${cells.join(" | ")} |`;
  return [line(headers), line(headers.map(() => "---")), ...rows.map(line)].join("\n");
}

export function save(name, md, json) {
  writeFileSync(path.join(OUT, `${name}.md`), md, "utf8");
  if (json !== undefined) writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify(json, null, 1), "utf8");
}

export function args() {
  const a = {};
  for (const s of process.argv.slice(2)) {
    const [k, v] = s.replace(/^--/, "").split("=");
    a[k] = v === undefined ? true : isNaN(+v) ? v : +v;
  }
  return a;
}

export function timer(label) {
  const t = Date.now();
  return () => console.log(`  ${label}: ${((Date.now() - t) / 1000).toFixed(1)}s`);
}
