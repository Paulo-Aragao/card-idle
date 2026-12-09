/**
 * Experimentos controlados (uma variável por vez) contra um "gauntlet" de oponentes variados.
 *   node sim/experiments.mjs --games=200
 *
 *  1. Quantas magias / armadilhas colocar (varredura 0→15)
 *  2. Tier list individual de magias e armadilhas (troca 3 monstros por 3 cópias da carta)
 *  3. Quanto vale a TRIBO: tribal × tipos variados com o MESMO poder médio, e ponto de equilíbrio em poder
 *  4. Quanto vale o Campo
 *  5. Relíquias do Milênio: ganho por relíquia, por nível e por deck
 */
import { loadDb } from "./lib/load.mjs";
import { duelPair } from "./lib/duel.mjs";
import { DeckLab, deckProfile, S, TIER_PT } from "./lib/decks.mjs";
import { RELICS, RELIC_ORDER } from "../js/relicsData.js";
import { pct, num, table, save, args, timer, moe } from "./lib/util.mjs";

function gauntlet(lab, tier) {
  return [
    lab.brute(tier, 6, 0),
    lab.brute(tier, 0, 0),
    lab.tribal(tier, "Dragon", 0, "Dragão"),
    lab.tribal(tier, "Warrior", 0, "Guerreiro"),
    lab.tribal(tier, "Fiend", 0, "Demônio"),
    lab.keyword(tier, "sturdy", "Sobrevida"),
    lab.rainbow(tier),
    lab.element(tier, "Earth", "Terra"),
    lab.valkyries(0),
    lab.crystalBeasts(0),
    lab.random(tier, 3),
    lab.millDeck(tier),
  ];
}

function vsGauntlet(db, deck, G, games, seed = 1) {
  let w = 0;
  let n = 0;
  G.forEach((opp, k) => {
    const r = duelPair(db, deck, opp, games, seed * 97 + k);
    w += r.aWins;
    n += r.games;
  });
  return w / n;
}

const withIds = (deck, ids, key, name, extra = {}) => ({ ...deck, ...extra, key, name, ids });

async function main() {
  const a = args();
  const games = a.games || 120;
  const db = await loadDb();
  const lab = new DeckLab(db);
  const md = [];
  const json = {};

  // ---------------------------------------------------------------- 1. contagem de magias/armadilhas
  md.push(`## Experimento 1 — Quantas magias e armadilhas?\n`);
  md.push(`Base: os monstros mais fortes do tier; troca os mais fracos por magias (ordem de prioridade: Raigeki, Change of Heart, Dark Hole, Brain Control, Megamorph, Monster Reborn, Crush Card, Axe…) ou armadilhas (Mirror Force, Torrential, Acid Trap Hole…). Win% contra um gauntlet de 12 decks variados, ${games} duelos por confronto.\n`);
  json.counts = {};
  for (const tier of ["early", "mid", "end"]) {
    const stop = timer(`contagem ${tier}`);
    const G = gauntlet(lab, tier);
    const rows = [];
    for (const n of [0, 3, 6, 9, 12, 15, 18]) {
      const sp = vsGauntlet(db, lab.brute(tier, n, 0, "_x"), G, games, 11);
      const tr = vsGauntlet(db, lab.brute(tier, 0, n, "_x"), G, games, 12);
      const mix = vsGauntlet(db, lab.brute(tier, Math.ceil(n / 2), Math.floor(n / 2), "_x"), G, games, 13);
      rows.push([n, pct(sp, 1), pct(tr, 1), pct(mix, 1)]);
      json.counts[`${tier}_${n}`] = { sp, tr, mix };
    }
    stop();
    md.push(`**${TIER_PT[tier]}**\n`);
    md.push(table(["Não-monstros", "Só magias", "Só armadilhas", "Metade/metade"], rows));
    md.push("");
  }

  // ---------------------------------------------------------------- 2. tier list de cartas
  md.push(`## Experimento 2 — Tier list de magias e armadilhas\n`);
  md.push(`Base: deck "Meio (até SR)" de 30 monstros. Troca os 3 monstros mais fracos por 3 cópias da carta testada (raridade ignorada para comparar todas). Ganho = win% com a carta − win% da base, contra o gauntlet do Meio.\n`);
  {
    const stop = timer("tier list");
    const G = gauntlet(lab, "mid");
    const base = lab.brute("mid", 0, 0);
    const baseRate = vsGauntlet(db, base, G, games, 21);
    const nonMon = db.list.filter((c) => !c.isMonster && !c.isField);
    // um representante por perfil (mesmo kind + mesmos números) para não repetir 12 armadilhas iguais
    const reps = new Map();
    for (const c of nonMon) {
      const p = c.spellProfile;
      const sig = `${c.category}|${p.kind}|${p.power || ""}|${p.dmg || ""}|${p.atkBonus || ""}|${p.hpBonus || ""}|${p.heal || ""}|${p.debuff || ""}|${p.millCount || ""}|${p.enemyDmg || ""}`;
      if (!reps.has(sig)) reps.set(sig, { card: c, same: [] });
      reps.get(sig).same.push(c.name);
    }
    const rows = [];
    for (const { card, same } of reps.values()) {
      const ids = [card.id, card.id, card.id, ...base.ids.slice(0, 27)];
      const r = vsGauntlet(db, withIds(base, ids, `t_${card.id}`, card.name), G, games, 21);
      rows.push({ card, same, r, gain: r - baseRate });
    }
    rows.sort((x, y) => y.gain - x.gain);
    json.cardTier = rows.map((x) => ({ id: x.card.id, name: x.card.name, kind: x.card.spellProfile.kind, gain: x.gain, rarity: x.card.rarity }));
    const grade = (g) => (g >= 0.08 ? "S" : g >= 0.04 ? "A" : g >= 0.015 ? "B" : g >= -0.015 ? "C" : "D");
    md.push(`Base sem não-monstros: **${pct(baseRate, 1)}** (margem ±${pct(moe(baseRate, games * G.length), 1)}).\n`);
    md.push(table(["Nota", "Carta (representante)", "Tipo/efeito", "Raridade", "Ganho", "Cartas com o mesmo perfil"],
      rows.map((x) => [grade(x.gain), x.card.name, `${x.card.category === "Trap" ? "Armadilha" : "Magia"} · ${x.card.spellProfile.kind}`, x.card.rarity, `${x.gain >= 0 ? "+" : ""}${(x.gain * 100).toFixed(1)} pts`, x.same.length > 1 ? `${x.same.length} cartas (${x.same.slice(0, 3).join(", ")}${x.same.length > 3 ? "…" : ""})` : "-"])));
    md.push("");
    stop();
  }

  // ---------------------------------------------------------------- 3. valor da tribo
  md.push(`## Experimento 3 — Tribo/sinergia vale mais que números?\n`);
  md.push(`Para cada Tipo: deck tribal (10 melhores do tipo × 3, sem magias) contra um deck de **tipos variados com o mesmo poder médio** (ATK+HP), com e sem o Campo do tipo. Depois o deck variado ganha poder até empatar: esse "ponto de equilíbrio" diz quantos pontos de poder por carta a tribo vale.\n`);
  json.tribe = [];
  {
    const stop = timer("tribo");
    const rows = [];
    for (const tier of ["mid", "end"]) {
      for (const [t, pt] of [["Dragon", "Dragão"], ["Warrior", "Guerreiro"], ["Spellcaster", "Mago"], ["Fiend", "Demônio"], ["Machine", "Máquina"], ["Fairy", "Fada"], ["Insect", "Inseto"], ["Aqua", "Aqua"], ["Beast", "Besta"], ["Zombie", "Zumbi"], ["Rock", "Rocha"]]) {
        if (lab.pool(tier, (c) => c.monsterType === t).length < 8) continue;
        const tribal = lab.tribal(tier, t, 0, pt);
        const noField = { ...tribal, field: null };
        const prof = deckProfile(db, tribal);
        const ctl = lab.matchedPower(tier, prof.avgPower, t);
        const ctlProf = deckProfile(db, ctl);
        const r0 = duelPair(db, noField, ctl, games * 2, 31).aRate;
        const rF = tribal.field ? duelPair(db, tribal, ctl, games * 2, 32).aRate : null;
        // ponto de equilíbrio: aumenta o poder do controle até o tribal (sem campo) cair a ~50%
        let breakEven = null;
        for (const d of [100, 200, 300, 400, 600, 800, 1000, 1300, 1600]) {
          const c2 = lab.matchedPower(tier, prof.avgPower + d, t);
          const r = duelPair(db, noField, c2, games, 33 + d).aRate;
          if (r <= 0.5) { breakEven = deckProfile(db, c2).avgPower - prof.avgPower; break; }
        }
        const syn = duelPair(db, noField, ctl, 40, 34);
        rows.push([TIER_PT[tier], pt, num(prof.avgPower), num(ctlProf.avgPower), pct(syn.synA), pct(syn.synB), `**${pct(r0)}**`, rF === null ? "sem campo" : pct(rF), breakEven === null ? ">1600" : `+${num(breakEven)}`]);
        json.tribe.push({ tier, type: t, avgPower: prof.avgPower, ctlPower: ctlProf.avgPower, noField: r0, withField: rF, breakEven, synTribal: syn.synA, synCtl: syn.synB });
      }
    }
    md.push(table(["Tier", "Tribo", "Poder médio tribal", "Poder médio controle", "Sinergia ativa (tribal)", "Sinergia ativa (controle)", "Tribal vence (sem campo)", "Tribal vence (com campo)", "Equilíbrio (poder extra que o controle precisa)"], rows));
    md.push("");
    stop();
  }

  // ---------------------------------------------------------------- 4. campo
  md.push(`## Experimento 4 — Quanto vale a Magia de Campo\n`);
  {
    const rows = [];
    const G = gauntlet(lab, "mid");
    for (const [t, pt] of [["Dragon", "Dragão"], ["Warrior", "Guerreiro"], ["Fiend", "Demônio"], ["Insect", "Inseto"], ["Aqua", "Aqua"], ["Beast", "Besta"], ["Zombie", "Zumbi"]]) {
      const d = lab.tribal("mid", t, 0, pt);
      if (!d.field) continue;
      const w = vsGauntlet(db, d, G, games, 41);
      const wo = vsGauntlet(db, { ...d, field: null }, G, games, 41);
      rows.push([pt, db.byId.get(d.field).name, pct(wo, 1), pct(w, 1), `${w - wo >= 0 ? "+" : ""}${((w - wo) * 100).toFixed(1)} pts`]);
    }
    md.push(table(["Tribal (Meio)", "Campo", "Sem campo", "Com campo", "Ganho"], rows));
    md.push("");
  }

  // ---------------------------------------------------------------- 5. relíquias
  md.push(`## Experimento 5 — Relíquias do Milênio\n`);
  md.push(`Ganho de win% de cada relíquia (Nv 1 e Nv 3) em decks diferentes, contra o gauntlet do Endgame sem relíquias.\n`);
  json.relics = {};
  {
    const stop = timer("relíquias");
    const G = gauntlet(lab, "end");
    const decks = [
      lab.brute("end", 6, 0),
      lab.tribal("end", "Dragon", 0, "Dragão"),
      lab.rainbow("end"),
      lab.millDeck("end"),
      lab.keyword("end", "sturdy", "Sobrevida"),
      lab.valkyries(0),
      lab.crystalBeasts(0),
    ];
    const header = ["Relíquia", ...decks.map((d) => d.name)];
    const base = decks.map((d, k) => vsGauntlet(db, d, G, games, 51 + k));
    const rows = [["(sem relíquia)", ...base.map((b) => pct(b, 1))]];
    for (const id of RELIC_ORDER) {
      for (const lv of [1, 3]) {
        const cells = decks.map((d, k) => {
          const r = vsGauntlet(db, { ...d, relics: [{ id, level: lv }] }, G, games, 51 + k);
          json.relics[`${id}_${lv}_${d.key}`] = r - base[k];
          const g = (r - base[k]) * 100;
          return `${g >= 0 ? "+" : ""}${g.toFixed(1)}`;
        });
        rows.push([`${RELICS[id].icon} ${RELICS[id].name} Nv${lv}`, ...cells]);
      }
    }
    // 3 relíquias Nv3 (melhor combinação simples por deck)
    const trio = [{ id: "rod", level: 3 }, { id: "ring", level: 3 }, { id: "eye", level: 3 }];
    rows.push(["Cetro+Anel+Olho Nv3", ...decks.map((d, k) => {
      const r = vsGauntlet(db, { ...d, relics: trio }, G, games, 51 + k);
      return `${r - base[k] >= 0 ? "+" : ""}${((r - base[k]) * 100).toFixed(1)}`;
    })]);
    md.push(table(header, rows));
    md.push(`\nValores em pontos percentuais de win% sobre a linha "(sem relíquia)". Margem de erro ≈ ±${pct(moe(0.5, games * G.length), 1)}.\n`);
    stop();
  }

  save("experiments", md.join("\n"), json);
}

main();
