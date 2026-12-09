/**
 * Estrelas e Gravações: quanto valem e se quebram o meta.
 *   node sim/forge.mjs --games=40 --budget=5000
 *  1. Estrelas: o mesmo deck em ★1..★7 contra o campo de decks do orçamento (win% médio)
 *     e "orçamento equivalente": quantos pontos de Capacidade uma estrela vale.
 *  2. Gravações: cada receita gravada em TODOS os monstros de 3 decks de referência
 *     (Tribal, Força bruta equilibrada, Valquírias) → ganho de win% contra o campo.
 *  3. Meta com Gravação livre: cada deck do campo escolhe a melhor gravação; ranking/Nash.
 */
import { loadDb } from "./lib/load.mjs";
import { DeckLab } from "./lib/decks.mjs";
import { duelPair } from "./lib/duel.mjs";
import { budgetRoster } from "./capacity.mjs";
import { roundRobin } from "./tournament.mjs";
import { nash, effectiveN, nearTop } from "./lib/meta.mjs";
import { CRAFT, craftEffect, STARS, copiesForStar, starCost, activeEngravings } from "../js/rulesData.js";
import { pct, num, table, save, args, timer } from "./lib/util.mjs";

function fieldRate(db, deck, field, games) {
  let s = 0;
  let n = 0;
  field.forEach((opp, k) => {
    if (opp.key === deck.key) return;
    s += duelPair(db, deck, opp, games, 7000 + k).aRate;
    n++;
  });
  return s / n;
}

function withMods(deck, db, { star = 1, recipe = null } = {}) {
  const stars = {};
  const crafted = {};
  for (const id of new Set(deck.ids)) {
    const c = db.byId.get(id);
    if (!c?.isMonster) continue;
    if (star > 1) stars[id] = star;
  }
  if (recipe) {
    // grava as cartas mais fortes do deck; o motor do jogo só ativa CRAFT.maxPerDeck delas
    const all = {};
    for (const id of new Set(deck.ids)) {
      const c = db.byId.get(id);
      const e = c?.isMonster ? craftEffect(recipe, c) : null;
      if (e && !c.effects.some((x) => x.type === e.type)) all[id] = recipe;
    }
    Object.assign(crafted, activeEngravings(deck.ids, all, db.byId));
  }
  return { ...deck, key: `${deck.key}_s${star}_${recipe || ""}`, mods: { stars, crafted } };
}

async function main() {
  const a = args();
  const games = a.games || 40;
  const budget = a.budget || 5000;
  const db = await loadDb();
  const lab = new DeckLab(db);
  const field = budgetRoster(lab, budget);
  const pick = (k) => field.find((d) => d.key === k);
  const refs = ["tribe_Warrior", "brute_bal", "valk", "tribe_Fiend"].map(pick).filter(Boolean);
  const md = [`## Estrelas e Gravações (orçamento ${num(budget)})\n`, `Campo: ${field.length} decks montados dentro da Capacidade ${num(budget)}; ${games} duelos por confronto, alternando o lado.\n`];
  const json = {};

  // 1. Estrelas
  const t1 = timer("estrelas");
  const starRows = [];
  json.stars = {};
  for (const d of refs) {
    const rates = [];
    for (let s = 1; s <= STARS.max; s++) rates.push(fieldRate(db, withMods(d, db, { star: s }), field, games));
    json.stars[d.name] = rates;
    starRows.push([d.name, ...rates.map((r) => pct(r))]);
  }
  t1();
  // orçamento equivalente: o mesmo arquétipo montado com mais Capacidade
  const eqRows = [];
  for (const k of ["tribe_Warrior", "brute_bal"]) {
    const rates = [];
    for (const b of [budget, budget * 1.25, budget * 1.5, budget * 2]) {
      const d = budgetRoster(lab, Math.round(b)).find((x) => x.key === k);
      rates.push(d ? fieldRate(db, d, field, games) : null);
    }
    eqRows.push([pick(k).name, ...rates.map((r) => (r == null ? "—" : pct(r)))]);
  }
  md.push(`### 1. Estrelas — win% médio contra o campo\n`);
  md.push(table(["Deck", ...Array.from({ length: STARS.max }, (_, i) => `★${i + 1}`)], starRows));
  md.push(`\nCusto de uma carta em ★n: ${Array.from({ length: STARS.max - 1 }, (_, i) => `★${i + 2} = ${copiesForStar(i + 2)} cópias`).join(", ")}. DP (Rara): ${Array.from({ length: STARS.max - 1 }, (_, i) => num(starCost({ rarity: "rare" }, i + 2).dp)).join(" / ")}.\n`);
  md.push(`Para comparar — o mesmo arquétipo montado com MAIS Capacidade (sem estrelas):\n`);
  md.push(table(["Deck", `${num(budget)}`, `${num(budget * 1.25)}`, `${num(budget * 1.5)}`, `${num(budget * 2)}`], eqRows));
  md.push("");

  // 2. Gravações
  const t2 = timer("gravações");
  const recipes = Object.keys(CRAFT.recipes);
  const base = refs.map((d) => fieldRate(db, d, field, games));
  const craftRows = recipes.map((r) => {
    const deltas = refs.map((d, i) => fieldRate(db, withMods(d, db, { recipe: r }), field, games) - base[i]);
    const avg = deltas.reduce((s, x) => s + x, 0) / deltas.length;
    json[`craft_${r}`] = deltas;
    return { r, deltas, avg };
  });
  craftRows.sort((x, y) => y.avg - x.avg);
  t2();
  md.push(`### 2. Gravações — ganho de win% ao gravar a receita nas ${CRAFT.maxPerDeck} cartas mais fortes do deck (o limite do jogo)\n`);
  md.push(`Sem gravação: ${refs.map((d, i) => `${d.name} ${pct(base[i])}`).join(", ")}.\n`);
  md.push(table(["Receita", "DP base", ...refs.map((d) => d.name), "Média"], craftRows.map((o) => [`${o.r}`, num(CRAFT.recipes[o.r].dp), ...o.deltas.map((x) => `${x >= 0 ? "+" : ""}${(x * 100).toFixed(1)}`), `**${o.avg >= 0 ? "+" : ""}${(o.avg * 100).toFixed(1)}**`])));
  md.push("");

  // 3. meta com gravação livre (cada deck pega a melhor receita geral)
  const t3 = timer("meta com gravação");
  const best = craftRows[0].r;
  const second = craftRows[1].r;
  const roster = [...field, ...field.map((d) => withMods(d, db, { recipe: best })).map((d) => ({ ...d, name: `${d.name} +⚒${best}` })), ...field.map((d) => withMods(d, db, { recipe: second })).map((d) => ({ ...d, name: `${d.name} +⚒${second}` }))];
  const res = roundRobin(db, roster, Math.max(16, games >> 1));
  const x = nash(res.M);
  const alive = x.map((v, i) => ({ v, i })).filter((o) => o.v > 0.01).sort((p, q) => q.v - p.v);
  t3();
  md.push(`### 3. Meta quando todos podem gravar (${best} ou ${second})\n`);
  md.push(`Nash: ${alive.map((o) => `${roster[o.i].name} ${pct(o.v)}`).join(", ")} — meta efetivo ${num(effectiveN(x), 1)}, decks a ≤5 pts do 1º: ${nearTop(res.rows)}.\n`);
  md.push(table(["#", "Deck", "Win%"], res.rows.slice(0, 12).map((r, k) => [k + 1, r.deck.name, pct(r.avg, 1)])));
  json.craftMeta = { alive: alive.map((o) => ({ name: roster[o.i].name, share: o.v })) };
  save(`forge${a.tag ? "_" + a.tag : ""}`, md.join("\n"), json);
  console.log(md.join("\n"));
}

main();
