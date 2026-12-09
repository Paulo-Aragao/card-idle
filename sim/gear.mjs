/**
 * Equipamentos de inventário: eles deixam monstros fracos com bons efeitos viáveis no Meio/Endgame?
 *   node sim/gear.mjs --games=40 [--tiers=end,mid] [--only=G0,G1]
 * G0 = equipamentos só somem do deck (sem inventário). Os outros dão a cada deck os Equipamentos do tier via autoGear.
 */
import { loadDb } from "./lib/load.mjs";
import { DeckLab, validateDeck } from "./lib/decks.mjs";
import { buildRoster, equipRoster, roundRobin } from "./tournament.mjs";
import { nash, effectiveN, nearTop } from "./lib/meta.mjs";
import { GEAR_RULES } from "../js/gearData.js";
import { pct, num, table, save, args, timer } from "./lib/util.mjs";

const DEF = { ...GEAR_RULES };
export const SCENARIOS = {
  G0: { label: "Sem equipamentos (só saem do deck)", gear: false },
  G1: { label: "Inventário ★1: 1 slot por monstro, ×1,6 (×1,5 afinidade)", gear: true, star: 1 },
  G3: { label: "2 slots por monstro (★3)", gear: true, star: 3 },
  G5: { label: "3 slots por monstro (★5)", gear: true, star: 5 },
  G1x: { label: "1 slot, ×2,5", gear: true, star: 1, mult: 2.5 },
  G5x: { label: "3 slots, ×2,5", gear: true, star: 5, mult: 2.5 },
};

const WATCH = ["Efeitos baratos (poder ≤ 2600)", "Efeitos baratos (poder ≤ 3400)", "Toque Mortífero", "Reflexo", "Fúria", "Recrutar (cadeia)", "Valquírias", "Força bruta 15M+15Mg"];

async function main() {
  const a = args();
  const games = a.games || 40;
  const tiers = a.tiers ? String(a.tiers).split(",") : ["end", "mid"];
  const only = a.only ? String(a.only).split(",") : Object.keys(SCENARIOS);
  const db = await loadDb();
  const lab = new DeckLab(db);
  const md = [`## Equipamentos de inventário — monstros fracos com efeito viram meta?\n`, `Cada cenário dá a todos os decks do torneio 3 cópias de cada Equipamento do tier, distribuídas por \`autoGear\` (maior ganho total), e roda todos contra todos com espelhos (${games} duelos por confronto). Decks da IA usam o equipamento da própria fase.\n`];
  const json = {};
  for (const tier of tiers) {
    const rows = [];
    const watchRows = [];
    for (const key of only) {
      const sc = SCENARIOS[key];
      Object.assign(GEAR_RULES, DEF, sc.mult ? { mult: sc.mult } : {});
      if (sc.star) GEAR_RULES.slotsByStar = () => (sc.star >= 5 ? 3 : sc.star >= 3 ? 2 : 1);
      const roster = equipRoster(lab, buildRoster(lab, tier), tier, { gear: sc.gear, star: sc.star || 1 });
      const bad = roster.map(validateDeck).filter(Boolean);
      if (bad.length) throw new Error(bad.join(", "));
      const leak = roster.find((d) => d.ids.some((id) => db.byId.get(id)?.isGear));
      if (leak) throw new Error(`${leak.key} tem Equipamento no deck`);
      const stop = timer(`${key} ${tier}`);
      const res = roundRobin(db, roster, games);
      stop();
      const x = nash(res.M);
      const alive = x.map((v, i) => ({ v, i })).filter((o) => o.v > 0.01).sort((p, q) => q.v - p.v);
      const rank = Object.fromEntries(res.rows.map((r, k) => [r.deck.name, { pos: k + 1, avg: r.avg }]));
      const own10 = res.rows.slice(0, 10).filter((r) => r.deck.group === "Estratégia própria" || r.deck.group === "Keyword").length;
      json[`${key}_${tier}`] = { effN: effectiveN(x), ranking: res.rows.map((r) => ({ name: r.deck.name, group: r.deck.group, avg: r.avg })), alive: alive.map((o) => ({ name: roster[o.i].name, share: o.v })) };
      rows.push([key, sc.label, num(effectiveN(x), 1), nearTop(res.rows), new Set(res.rows.slice(0, 10).map((r) => r.deck.group)).size, own10, `${res.rows[0].deck.name} ${pct(res.rows[0].avg)}`, alive.slice(0, 4).map((o) => `${roster[o.i].name} ${pct(o.v)}`).join("; "), res.forced]);
      watchRows.push([key, ...WATCH.map((n) => (rank[n] ? `#${rank[n].pos} ${pct(rank[n].avg)}` : "—"))]);
      console.log(`${key} ${tier}: effN ${effectiveN(x).toFixed(1)} | ${res.rows.slice(0, 4).map((r) => `${r.deck.name} ${pct(r.avg)}`).join(" | ")} || ${WATCH.slice(0, 4).map((n) => `${n.slice(0, 22)} ${rank[n] ? "#" + rank[n].pos + " " + pct(rank[n].avg) : "-"}`).join(" | ")}`);
    }
    md.push(`### ${tier === "end" ? "Endgame (tudo)" : tier === "mid" ? "Meio (até SR)" : tier}\n`);
    md.push(table(["", "Cenário", "Meta de Nash", "Decks a ≤5 pts do 1º", "Grupos no top 10", "Keyword/Estrat. própria no top 10", "1º colocado", "Meta estável", "Limite de turnos"], rows));
    md.push("\nPosição e win% médio dos decks de efeito:\n");
    md.push(table(["", ...WATCH], watchRows));
    md.push("");
  }
  Object.assign(GEAR_RULES, DEF);
  save(`gear${a.tag ? "_" + a.tag : ""}`, md.join("\n"), json);
}

if (process.argv[1]?.endsWith("gear.mjs")) main();
