/**
 * (Experimento histórico — a regra foi tirada do jogo.) Capacidade de Deck: torneio de arquétipos montados DENTRO de um orçamento de custo.
 *   node sim/capacity.mjs --games=60 --budgets=2000,4000,7000,12000
 * Mede, para cada orçamento, o ranking e a diversidade do meta (replicador).
 */
import { loadDb } from "./lib/load.mjs";
import { DeckLab, S } from "./lib/decks.mjs";
import { buildBudget } from "./lib/budget.mjs";
import { roundRobin } from "./tournament.mjs";
import { nash as replicator, effectiveN, nearTop } from "./lib/meta.mjs";
import { cardCost } from "./lib/budget.mjs";
import { pct, num, table, save, args, timer } from "./lib/util.mjs";

const TRIBES = [["Dragon", "Dragão"], ["Warrior", "Guerreiro"], ["Spellcaster", "Mago"], ["Fiend", "Demônio"], ["Machine", "Máquina"], ["Fairy", "Fada"], ["Insect", "Inseto"], ["Aqua", "Aqua"], ["Beast", "Besta"], ["Zombie", "Zumbi"], ["Rock", "Rocha"], ["Winged Beast", "Besta Alada"], ["Beast-Warrior", "Besta-Guerreira"], ["Plant", "Planta"], ["Dinosaur", "Dinossauro"]];

export function budgetRoster(lab, budget) {
  const db = lab.db;
  const all = lab.monsters;
  const R = [];
  const mk = (key, name, group, pool, filler, spells, mode, field = "auto") => {
    const b = buildBudget(pool, filler, budget, spells, mode, db.byId);
    if (!b) return;
    const ids = b.ids;
    R.push({ key, name, group, ids, field: field === "auto" ? lab.bestField(ids) : field, relics: [], cost: b.cost });
  };
  const sp = (n) => lab.spellsFor("end", n);
  mk("brute_bal", "Força bruta equilibrada", "Força bruta", all, [], [], "balanced", null);
  mk("brute_bomb", "Bombas + enchimento", "Força bruta", all, [], [], "bombs", null);
  mk("brute_bal_6", "Força bruta eq. +6Mg", "Força bruta", all, [], sp(6), "balanced", null);
  mk("brute_bal_12", "Força bruta eq. +12Mg", "Força bruta", all, [], sp(12), "balanced", null);
  mk("brute_bomb_6", "Bombas +6Mg", "Força bruta", all, [], sp(6), "bombs", null);
  mk("brute_traps", "Força bruta eq. +6Arm", "Força bruta", all, [], lab.spellsFor("end", 6, undefined).length ? [S.mirrorForce, S.torrential, S.acidTrapHole, S.acidTrapHole, S.widespread, S.widespread] : [], "balanced", null);
  for (const [t, pt] of TRIBES) {
    const pool = all.filter((c) => c.monsterType === t);
    if (pool.length < 10) continue;
    mk(`tribe_${t}`, `Tribal ${pt}`, "Tribal", pool, [], [], "balanced");
    mk(`tribe_${t}_bomb`, `Tribal ${pt} (bombas)`, "Tribal", pool, [], [], "bombs");
  }
  const valk = ["933", "934", "932", "926", "927", "929", "928", "930", "931", "824", "874"].map((id) => db.byId.get(id));
  mk("valk", "Valquírias", "Estratégia própria", valk, all.filter((c) => c.monsterType === "Fairy"), [], "balanced", null);
  const cb = ["925", "924", "922", "921", "923", "919", "920", "918", "815", "749"].map((id) => db.byId.get(id));
  mk("cb", "Crystal Beasts", "Estratégia própria", cb, all.filter((c) => c.monsterType === "Beast"), [], "balanced");
  for (const [kw, name] of [["sturdy", "Sobrevida"], ["deathtouch", "Toque Mortífero"], ["reflect", "Reflexo"], ["fury", "Fúria"], ["lifesteal", "Dreno"]]) {
    const pool = all.filter((c) => c.effects.some((e) => e.type === kw));
    mk(`kw_${kw}`, `Keyword ${name}`, "Keyword", pool, all, [], "balanced", null);
  }
  const mill = all.filter((c) => c.effects.some((e) => e.type === "direct_strike" || e.type === "piercing"));
  mk("mill", "Mill", "Keyword", mill, all, [S.pot, S.spy, S.spy, S.spy, "788", "788"], "balanced", null);
  for (const [el, pt] of [["Dark", "Trevas"], ["Light", "Luz"], ["Earth", "Terra"], ["Water", "Água"], ["Fire", "Fogo"], ["Wind", "Vento"]]) {
    mk(`el_${el}`, `Mono ${pt}`, "Elemento", all.filter((c) => c.element === el), [], [], "balanced");
  }
  return R;
}

async function main() {
  const a = args();
  const games = a.games || 60;
  const budgets = String(a.budgets || "2000,4000,7000,12000").split(",").map(Number);
  const db = await loadDb();
  const lab = new DeckLab(db);
  const md = [`## Capacidade de Deck — meta por orçamento\n`, `Cada arquétipo é montado para caber no orçamento (soma do Custo das 30 cartas), nos estilos *equilibrado* e *bombas*. Torneio todos contra todos com espelhos, ${games} duelos por confronto. Regras atuais de \`RULES\`.\n`];
  const json = {};
  for (const budget of budgets) {
    const roster = budgetRoster(lab, budget);
    const stop = timer(`orçamento ${budget}: ${roster.length} decks`);
    const res = roundRobin(db, roster, games);
    stop();
    const x = replicator(res.M);
    const alive = x.map((v, i) => ({ v, i })).filter((o) => o.v > 0.01).sort((p, q) => q.v - p.v);
    const effN = effectiveN(x);
    json[budget] = { effN, alive: alive.map((o) => ({ name: roster[o.i].name, share: o.v })), ranking: res.rows.map((r) => ({ name: r.deck.name, group: r.deck.group, avg: r.avg })) };
    md.push(`### Orçamento ${num(budget)} — meta efetivo (Nash) **${num(effN, 1)}**\n`);
    md.push(`Meta estável: ${alive.map((o) => `${roster[o.i].name} ${pct(o.v)}`).join(", ")}.\n`);
    md.push(table(["#", "Deck", "Grupo", "Win%", "Pior confronto", "Custo", "Poder médio"], res.rows.slice(0, 15).map((r, k) => {
      const mons = r.deck.ids.map((id) => db.byId.get(id)).filter((c) => c.isMonster);
      return [k + 1, r.deck.name + (r.deck.field ? " 🌍" : ""), r.deck.group, pct(r.avg, 1), `${pct(r.worst)} vs ${r.worstVs}`, num(r.deck.cost), num(mons.reduce((s, c) => s + c.power, 0) / mons.length)];
    })));
    md.push("");
    const near = nearTop(res.rows);
    const groups10 = new Set(res.rows.slice(0, 10).map((r) => r.deck.group)).size;
    json[budget].near = near;
    json[budget].groups10 = groups10;
    md.push(`Decks a até 5 pontos do 1º: **${near}** · grupos de estratégia no top 10: **${groups10}**.
`);
    console.log(`budget ${budget}: effN ${effN.toFixed(1)} near ${near} groups10 ${groups10} | ${alive.map((o) => `${roster[o.i].name} ${pct(o.v)}`).join(", ")}`);
    console.log("   top5: " + res.rows.slice(0, 5).map((r) => `${r.deck.name} ${pct(r.avg)}`).join(" | "));
  }
  save(`capacity${a.tag ? "_" + a.tag : ""}`, md.join("\n"), json);
}

if (process.argv[1]?.endsWith("capacity.mjs")) main();
