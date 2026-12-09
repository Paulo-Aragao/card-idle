/**
 * Roda toda a bateria de simulações e junta os resultados em sim/out/RESULTADOS.md.
 *   node sim/run-all.mjs            (completo, ~15–20 min)
 *   node sim/run-all.mjs --quick    (amostras pequenas, ~1 min, para conferir se nada quebrou)
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const quick = process.argv.includes("--quick");
const steps = quick
  ? [["tournament.mjs", "--tier=end", "--games=20"], ["tournament.mjs", "--tier=mid", "--games=20"], ["experiments.mjs", "--games=16"], ["campaign.mjs", "--games=16", "--players=2", "--hours=4"], ["pvp.mjs", "--games=16"], ["capacity.mjs", "--games=12", "--budgets=3000,9000"], ["variants.mjs", "--games=12", "--only=V0,V5", "--tiers=end"], ["fields.mjs", "--games=8", "--only=C1,F10", "--tiers=mid"], ["gear.mjs", "--games=8", "--only=G0,G3", "--tiers=mid"]]
  : [["tournament.mjs", "--tier=end", "--games=200"], ["tournament.mjs", "--tier=mid", "--games=200"], ["tournament.mjs", "--tier=early", "--games=200"], ["experiments.mjs", "--games=150"], ["campaign.mjs", "--games=200", "--players=10", "--hours=24"], ["pvp.mjs", "--games=150"], ["capacity.mjs", "--games=80", "--budgets=2000,3500,5000,7000,9500,12000,14000"], ["variants.mjs", "--games=60"], ["fields.mjs", "--games=40"], ["gear.mjs", "--games=30"]];

const t0 = Date.now();
for (const [script, ...args] of steps) {
  console.log(`\n▶ ${script} ${args.join(" ")}`);
  execFileSync(process.execPath, [path.join(HERE, script), ...args], { stdio: "inherit" });
}
const parts = ["tournament_end", "tournament_mid", ...(quick ? [] : ["tournament_early"]), "experiments", "campaign", "pvp", "capacity", "variants", "fields", "gear"];
const md = [`# Resultados brutos das simulações${quick ? " (modo rápido)" : ""}\n`, `Gerado por \`node sim/run-all.mjs${quick ? " --quick" : ""}\` em ${new Date().toISOString().slice(0, 16).replace("T", " ")} (${((Date.now() - t0) / 60000).toFixed(1)} min).\n`];
for (const p of parts) md.push(readFileSync(path.join(HERE, "out", `${p}.md`), "utf8"), "\n---\n");
writeFileSync(path.join(HERE, "out", "RESULTADOS.md"), md.join("\n"), "utf8");
console.log(`\nPronto: sim/out/RESULTADOS.md (${((Date.now() - t0) / 60000).toFixed(1)} min)`);
