/**
 * Gera docs/RELATORIO-CARTAS.md: catálogo de monstros de efeito (por keyword), Magias, Armadilhas, Equipamentos e Campos,
 * com imagem, raridade e fontes de drop, mais as estatísticas dos testes (texto dos meta_lab colado de --stats=<pasta>).
 *   node sim/report_cards.mjs [--stats=<pasta com gd_early|mid|late|end.txt>]
 * Imagens: python tools/report_images.py (ampliação 3x em docs/relatorio-cartas/img/).
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { loadDb } from "./lib/load.mjs";
import { DATA } from "../js/dataStore.js";
import { KEYWORD_META, formatEffectDesc, formatEffectTitle } from "../js/effectsData.js";
import { FIELD_DEFS } from "../js/fieldsData.js";
import { GEAR_DEFS, gearAffinity } from "../js/gearData.js";
import { RARITY, RARITY_ORDER, TYPE_PT, getDuelistData } from "../js/cardData.js";
import { maxCopies } from "../js/rulesData.js";
import { args } from "./lib/util.mjs";

const a = args();
const db = await loadDb();
const L = [];
const w = (s = "") => L.push(s);
const rar = (c) => `${{ common: "⚪", rare: "🔵", super: "🟡", legend: "🟣", secret: "🌈" }[c.rarity] || ""} ${RARITY[c.rarity]?.label || c.rarity}`;
const EL = Object.fromEntries(Object.entries(DATA.taxonomy.elements).map(([k, v]) => [k, v.label]));
const img = (c, px = 48) => `<img src="relatorio-cartas/img/${c.id}.png" width="${px}" height="${px}" alt="${c.id}">`;
const esc = (s) => String(s ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");

// fontes de drop
const drops = new Map();
for (const [key, list] of Object.entries(getDuelistData().drops || {})) for (const r of list) {
  if (!drops.has(r.id)) drops.set(r.id, []);
  drops.get(r.id).push({ key, p: r.p });
}
const dropTxt = (id) => {
  const d = (drops.get(id) || []).sort((x, y) => y.p - x.p);
  if (!d.length) return "—";
  const top = d.slice(0, 2).map((x) => `${x.key} ${x.p}%`).join(", ");
  return d.length > 2 ? `${top} (+${d.length - 2})` : top;
};
const fxTxt = (c) => c.effects.map((e) => `**${formatEffectTitle(e)}**`).join(" + ");

const monsters = db.list.filter((c) => c.isMonster);
const withFx = monsters.filter((c) => c.effects.length);
const noFx = monsters.filter((c) => !c.effects.length);
const spells = db.list.filter((c) => !c.isMonster && !c.isGear && !c.isField);
const gears = db.list.filter((c) => c.isGear);
const fields = db.list.filter((c) => c.isField);
const byRar = (list) => Object.fromEntries(RARITY_ORDER.map((r) => [r, list.filter((c) => c.rarity === r).length]));
const rarRow = (list) => { const b = byRar(list); return RARITY_ORDER.map((r) => b[r]).join(" | "); };
const hdrRar = RARITY_ORDER.map((r) => RARITY[r]?.label || r).join(" | ");

w("# Relatório de cartas e testes — Sacred Cards Idle");
w();
w(`> Gerado em ${new Date().toISOString().slice(0, 10)} por \`node sim/report_cards.mjs\` a partir dos dados reais do jogo (\`data/*.json\`). Imagens são a ilustração 22×22 ampliada 3× (\`python tools/report_images.py\`).`);
w();
w("## Sumário");
w("1. [Visão geral](#1-visão-geral)");
w("2. [Regras vigentes](#2-regras-vigentes)");
w("3. [Monstros de efeito por keyword](#3-monstros-de-efeito-por-keyword)");
w("4. [Combos: monstros com 2+ keywords](#4-combos-monstros-com-2-keywords)");
w("5. [Monstros sem efeito (resumo)](#5-monstros-sem-efeito-resumo)");
w("6. [Magias e Armadilhas](#6-magias-e-armadilhas)");
w("7. [Equipamentos](#7-equipamentos)");
w("8. [Campos](#8-campos)");
w("9. [Estatísticas dos testes](#9-estatísticas-dos-testes)");
w("10. [Pontos para atacar (observações do dado)](#10-pontos-para-atacar-observações-do-dado)");
w();

// ---------- 1
w("## 1. Visão geral");
w();
w(`| Categoria | Total | ${hdrRar} |`);
w(`|---|---:|${RARITY_ORDER.map(() => "---:").join("|")}|`);
w(`| Monstros com efeito | ${withFx.length} | ${rarRow(withFx)} |`);
w(`| Monstros sem efeito | ${noFx.length} | ${rarRow(noFx)} |`);
w(`| Magias/Armadilhas | ${spells.length} | ${rarRow(spells)} |`);
w(`| Equipamentos | ${gears.length} | ${rarRow(gears)} |`);
w(`| Campos | ${fields.length} | ${rarRow(fields)} |`);
w(`| **Total** | **${db.list.length}** | ${rarRow(db.list)} |`);
w();
w("**Keywords e quantas cartas as têm** (monstros; combos contam em cada keyword):");
w();
w("| Keyword | Cartas | Efeito |");
w("|---|---:|---|");
const kwCount = {};
for (const c of withFx) for (const e of c.effects) kwCount[e.type] = (kwCount[e.type] || 0) + 1;
const sample = (k) => { const c = withFx.find((x) => x.effects.some((e) => e.type === k)); return c ? formatEffectDesc(c.effects.find((e) => e.type === k)) : m0(k); };
const m0 = (k) => KEYWORD_META[k].formatDesc({});
for (const [k, m] of Object.entries(KEYWORD_META)) w(`| ${m.icon} ${m.name} | ${kwCount[k] || 0} | ${esc(sample(k))} |`);
w();

// ---------- 2
w("## 2. Regras vigentes");
w();
w("- **Elenco do duelo:** 3 zonas por lado, deck de 30, iniciativa alternada; sem estrelas/Forja (save v11), foil só estético.");
w("- **Magia/Armadilha em standby:** comprada com alguma zona vazia vai para a mão e só é usada com as 3 zonas cheias (ou deck vazio). **Isentas:** Controle Mental e Monster Reborn (precisam de zona vazia).");
w("- **Cópias:** toda Magia = 1 cópia por deck; monstros até 3; **Deuses Egípcios (#832–#834) = 1 cópia** e `spellproof`.");
w("- **Primeiro Golpe + Toque Mortífero nunca na mesma carta**; o combo vem de Equipamento com afinidade (#301 Guerreiro = Primeiro Golpe, #302 Trevas = Toque Mortífero).");
w("- **Removidos do jogo:** Blue-Eyes Ultimate Dragon (#380/#866) e F.G.D. (#889).");
w(`- **Elementos:** Fogo > Vento > Terra > Trovão > Água > Fogo; Luz × Trevas opostos (maior ATK ataca primeiro).`);
w();

// ---------- 3
const sortFx = (x, y) => (RARITY_ORDER.indexOf(y.rarity) - RARITY_ORDER.indexOf(x.rarity)) || (y.atk - x.atk);
const monTable = (list) => {
  w("| | # | Carta | Raridade | Tipo / Elem. | ATK / HP | Efeitos | Drop |");
  w("|---|---|---|---|---|---:|---|---|");
  for (const c of list.sort(sortFx)) w(`| ${img(c)} | ${c.id} | **${esc(c.name)}** | ${rar(c)} | ${esc(c.monsterTypePt)} / ${EL[c.element] || c.element} | ${c.atk} / ${c.hp} | ${fxTxt(c)} | ${esc(dropTxt(c.id))} |`);
  w();
};
w("## 3. Monstros de efeito por keyword");
w();
w("Cada carta aparece em todas as keywords que possui (a coluna *Efeitos* mostra o conjunto completo). Ordem: raridade, depois ATK.");
w();
let n3 = 0;
for (const [k, m] of Object.entries(KEYWORD_META)) {
  const list = withFx.filter((c) => c.effects.some((e) => e.type === k));
  if (!list.length) continue;
  w(`### ${m.icon} ${m.name} (${list.length})`);
  w();
  w(`> ${sample(k)} _(exemplo: ${esc(list[0].name)})_`);
  w();
  const b = byRar(list);
  w(`Raridades: ${RARITY_ORDER.map((r) => `${RARITY[r]?.label || r} ${b[r]}`).join(" · ")} · ATK médio ${Math.round(list.reduce((s, c) => s + c.atk, 0) / list.length)}`);
  w();
  monTable([...list]);
  n3 += list.length;
}

// ---------- 4
w("## 4. Combos: monstros com 2+ keywords");
w();
const combos = withFx.filter((c) => c.effects.length >= 2);
if (combos.length) monTable([...combos]); else w("_Nenhum._\n");

// ---------- 5
w("## 5. Monstros sem efeito (resumo)");
w();
w(`${noFx.length} monstros sem keyword. Por Tipo:`);
w();
w("| Tipo | Qtde | ATK médio | Maior ATK |");
w("|---|---:|---:|---:|");
const byT = {};
for (const c of noFx) (byT[c.monsterTypePt] ||= []).push(c);
for (const [t, l] of Object.entries(byT).sort((x, y) => y[1].length - x[1].length)) w(`| ${t} | ${l.length} | ${Math.round(l.reduce((s, c) => s + c.atk, 0) / l.length)} | ${Math.max(...l.map((c) => c.atk))} |`);
w();
w("Os 15 mais fortes sem efeito:");
w();
w("| | # | Carta | Raridade | ATK / HP | Tipo |");
w("|---|---|---|---|---:|---|");
for (const c of [...noFx].sort((x, y) => y.atk - x.atk).slice(0, 15)) w(`| ${img(c, 40)} | ${c.id} | ${esc(c.name)} | ${rar(c)} | ${c.atk} / ${c.hp} | ${esc(c.monsterTypePt)} |`);
w();

// ---------- 6
w("## 6. Magias e Armadilhas");
w();
const kindName = { raigeki: "Raigeki (varre inimigos)", board_wipe: "Varre campo", reborn: "Reviver", mind_control: "Controle Mental", heal: "Cura", burn: "Dano direto", burn_pct: "Dano em % do HP", aoe_dmg: "Dano em área", debuff_all: "Enfraquece todos", mill: "Descartar deck", ward: "Anular Magias", team_buff: "Buff de time", ritual: "Ritual", trap_weaken: "Armadilha: enfraquecer", trap_snipe: "Armadilha: atirador", equip: "Equip" };
const kinds = {};
for (const c of spells) (kinds[c.spellProfile?.kind || "?"] ||= []).push(c);
w("| Efeito | Cartas |");
w("|---|---:|");
for (const [k, l] of Object.entries(kinds).sort((x, y) => y[1].length - x[1].length)) w(`| ${kindName[k] || k} | ${l.length} |`);
w();
for (const [k, l] of Object.entries(kinds).sort((x, y) => y[1].length - x[1].length)) {
  w(`### ${kindName[k] || k} (${l.length})`);
  w();
  w("| | # | Carta | Tipo | Raridade | Perfil | Resumo | Drop |");
  w("|---|---|---|---|---|---|---|---|");
  for (const c of l.sort((x, y) => RARITY_ORDER.indexOf(y.rarity) - RARITY_ORDER.indexOf(x.rarity))) {
    const p = c.spellProfile || {};
    const vals = ["power", "enemyDmg", "allyDmg", "heal", "healPct", "dmg", "pct", "debuff", "millCount", "count", "atkBonus", "hpBonus"].filter((f) => p[f] != null).map((f) => `${f}=${p[f]}`).join(" ");
    w(`| ${img(c, 40)} | ${c.id} | **${esc(c.name)}** | ${c.category === "Trap" ? "Armadilha" : "Magia"} | ${rar(c)} | ${esc(vals)} | ${esc(p.summary)} | ${esc(dropTxt(c.id))} |`);
  }
  w();
}

// ---------- 7
w("## 7. Equipamentos");
w();
w("Equipam numa cópia de monstro (1 slot por carta), não entram no deck. Bônus ×1,6 (×1,5 extra com afinidade). A keyword concedida só vale em monstro com afinidade.");
w();
w("| | # | Carta | Raridade | Afinidade | +ATK / +HP | Concede | Drop |");
w("|---|---|---|---|---|---:|---|---|");
for (const c of gears.sort((x, y) => (y.spellProfile?.atkBonus || 0) - (x.spellProfile?.atkBonus || 0))) {
  const d = GEAR_DEFS[c.id];
  const aff = d ? (d.type ? `Tipo ${TYPE_PT[d.type] || d.type}` : d.element ? `Elem. ${EL[d.element] || d.element}` : "—") : "—";
  const g = (DATA.gear.grants || {})[c.id] || [];
  w(`| ${img(c, 40)} | ${c.id} | ${esc(c.name)} | ${rar(c)} | ${aff} | ${c.spellProfile?.atkBonus ?? 0} / ${c.spellProfile?.hpBonus ?? 0} | ${g.map((e) => formatEffectTitle(e)).join(", ") || "—"} | ${esc(dropTxt(c.id))} |`);
}
w();

// ---------- 8
w("## 8. Campos");
w();
w("| | # | Campo | Raridade | Alvo | +ATK / +HP | Keywords fixas |");
w("|---|---|---|---|---|---:|---|");
for (const c of fields) {
  const f = FIELD_DEFS[c.id] || {};
  const alvo = f.label || [...(f.boost || []).map((t) => TYPE_PT[t] || t), ...(f.elements || []).map((e) => EL[e] || e)].join(", ") || "—";
  w(`| ${img(c, 40)} | ${c.id} | ${esc(c.name)} | ${rar(c)} | ${esc(alvo)} | ${f.atk ?? c.spellProfile?.atkBonus ?? "?"} / ${f.hp ?? c.spellProfile?.hpBonus ?? "?"} | ${(f.keywords || []).map((e) => formatEffectTitle(e)).join(", ") || "—"} |`);
}
w();

// ---------- 9
w("## 9. Estatísticas dos testes");
w();
w("Medições do laboratório (`sim/meta_lab.mjs`): cada arquétipo de deck (colunas = brutos de cada fase; \"méd\" = % médio de vitórias contra todos os outros decks do roster), 100 duelos por confronto, motor real, 0 duelos decididos por limite de turnos. Fases: *early* (começo), *mid*, *late*, *end*.");
w();
const dir = a.stats;
for (const t of ["early", "mid", "late", "end"]) {
  const f = dir && `${dir}/gd_${t}.txt`;
  if (f && existsSync(f)) {
    w(`### Fase ${t}`);
    w();
    w("```");
    w(readFileSync(f, "utf8").trim());
    w("```");
    w();
  }
}
w("### Comparação com o original (commit `48c0aac`)");
w();
w("Resultados por rodada (original → rebalance) estão em [`docs/resultado-rebalance-efeitos.md`](resultado-rebalance-efeitos.md). Resumo late/end do que foi pedido:");
w();
w("| Arquétipo | Original (late/end) | Agora (late/end) |");
w("|---|---|---|");
w("| Controle | ~10% | 62% / 61% |");
w("| Duelista (`assassin_b`, Primeiro Golpe) | 37–40% | 26% / 15% |");
w("| Ataque Direto | 22–25% | 46% / 40% |");
w("| Força bruta + 6 Magias | 89–90% | 68% / 65% |");
w();
w("### Escada de desafios");
w();
w("`node sim/ladder.mjs --quick` (170 desafios): 20 inversões de dificuldade, 54/170 na faixa 60–80% de vitória, 0 erros, maxSteps 292 (limite 3000). Curva calibrada por `node sim/tune_ladder.mjs` (`data/ladder.json`).");
w();

// ---------- 10
w("## 10. Pontos para atacar (observações do dado)");
w();
w("Observações objetivas tiradas das tabelas acima, sem decisão de design:");
w();
const few = Object.entries(KEYWORD_META).filter(([k]) => (kwCount[k] || 0) <= 3).map(([k, m]) => `${m.icon} ${m.name} (${kwCount[k] || 0})`);
w(`- **Keywords com poucas cartas (≤3):** ${few.join(", ") || "nenhuma"}.`);
const hiNoFx = noFx.filter((c) => c.atk >= 3000).length;
w(`- **Monstros sem efeito com ATK ≥ 3000:** ${hiNoFx}. Força bruta pura depende deles.`);
const secrets = withFx.filter((c) => c.rarity === "secret").length;
w(`- **Efeito em cartas Secretas:** ${secrets} de ${monsters.filter((c) => c.rarity === "secret").length} monstros Secret têm keyword.`);
const noDrop = db.list.filter((c) => !drops.has(c.id) && !c.isField).length;
w(`- **Cartas sem nenhuma fonte de drop** (fora Campos): ${noDrop}.`);
const strongFx = withFx.filter((c) => c.atk >= 3000).length;
w(`- **Monstros de efeito com ATK ≥ 3000:** ${strongFx}.`);
w(`- **Magias por efeito:** ${Object.entries(kinds).map(([k, l]) => `${kindName[k] || k} ${l.length}`).join(" · ")}.`);
w();
w("_Espaço para suas anotações:_");
w();
w("- [ ] ");
w("- [ ] ");
w("- [ ] ");

writeFileSync("docs/RELATORIO-CARTAS.md", L.join("\n") + "\n");
console.log("ok", L.length, "linhas;", n3, "linhas de monstro/keyword");
