/**
 * Proposta de efeitos v2 (NÃO aplicada ao jogo): gera docs/PROPOSTA-EFEITOS-V2.md e sim/proposta_efeitos_v2.json
 * (id -> lista de efeitos que a carta passaria a ter). Aplicar = mesclar o JSON em data/effects.json (+ mudanças de motor listadas no .md).
 *   node sim/proposta_efeitos_v2.mjs
 */
import { writeFileSync } from "node:fs";
import { loadDb } from "./lib/load.mjs";
import { formatEffectTitle } from "../js/effectsData.js";
import { RARITY } from "../js/cardData.js";

const db = await loadDb();
const R = (t, hp = 50) => ({ type: "rescue", monsterType: t, hp });
const spec = []; // {group, note, items:[[id, effects[]]]}
const add = (group, note, items) => spec.push({ group, note, items });

add("🚑 Resgate por Tipo (identidade tribal)",
  "Resgate passa a ser SEMPRE de um Tipo (nunca `Any`): ao morrer, revive o mais forte do Tipo X no Cemitério (que não tenha Resgate). Os 8 de Fada deixam de ser `Any` e viram Fada (Fada = tribo da ressurreição). Todos os demais: 3 cartas fracas/médias por Tipo, de propósito sem ser as mais fortes (o Resgate precisa de um corpo forte do mesmo Tipo para reviver). Valor inicial `hp 50` (volta com 50% do HP), Fada `hp 60`.",
  [
    ...[170, 208, 264, 540, 582, 592, 795, 874].map((n) => [String(n).padStart(3, "0"), [R("Fairy", 60)]]),
    ...[["Zombie", [556, 146, 470]], ["Dragon", [603, 296, 357]], ["Warrior", [753, 641, 765]], ["Spellcaster", [612, 433, 631]], ["Beast", [255, 121, 91]],
      ["Aqua", [807, 497, 625]], ["Machine", [416, 724, 355]], ["Insect", [805, 72, 478]], ["Plant", [273, 274, 637]], ["Rock", [886, 263, 517]],
      ["Fish", [626, 494, 251]], ["Winged Beast", [468, 117, 125]], ["Dinosaur", [11, 573, 105]], ["Pyro", [40, 101, 845]], ["Thunder", [463, 462, 460]],
      ["Reptile", [51, 860, 808]], ["Beast-Warrior", [287, 219, 246]], ["Sea Serpent", [353, 73]], ["Fiend", [560, 288, 759]]]
      .flatMap(([t, ids]) => ids.map((n) => [String(n).padStart(3, "0"), [R(t)]])),
  ]);
add("🪞 Reflexo (counter da força bruta)", "Corpos de muito HP e pouco ATK: devolvem parte do dano ao atacante. Hoje são 6; ficam 14.",
  [[366, 50], [89, 75], [518, 50], [449, 75], [593, 50], [645, 100], [735, 100], [369, 100]].map(([n, v]) => [String(n).padStart(3, "0"), [{ type: "reflect", value: v }]]));
add("🔥 Fúria", "Hoje são 5; ficam 16. `turn` = +X por turno em campo; `kill` = +X por abate. Inclui 1 SR e 1 UR.",
  [[14, "kill", 200], [26, "kill", 200], [825 - 0, "turn", 250], [367, "kill", 300], [80, "turn", 200], [533, "kill", 200], [846, "turn", 250], [843, "kill", 250], [521, "kill", 200], [796, "turn", 300], [703, "kill", 400]]
    .map(([n, tr, v]) => [String(n).padStart(3, "0"), [{ type: "fury", value: v, trigger: tr }]]));
add("🩸 Dreno", "Hoje são 7 (4 deles combos); ficam 15. Predadores e carniceiros.",
  [[565, 50], [437, 50], [60, 50], [596, 50], [702, 50], [523, 50], [471, 50], [111, 50]].map(([n, v]) => [String(n).padStart(3, "0"), [{ type: "lifesteal", value: v }]]));
add("⚰️ Poder Sombrio GENÉRICO (por Tipo ou Elemento)", "Exige mudança de motor: `grave_power` passa a aceitar `filterElement` (hoje só `filterType`). Uma carta por Tipo/Elemento, cada uma conta os monstros do SEU Cemitério daquele Tipo/Elemento. Hoje são 3 (Zumbi, Mago, qualquer); ficam 18.",
  [[10, { filterType: "Dragon" }, 80], [618, { filterType: "Warrior" }, 80], [802, { filterType: "Fiend" }, 80], [483, { filterType: "Beast" }, 80], [388, { filterType: "Machine" }, 80],
    [614, { filterType: "Insect" }, 80], [150, { filterType: "Aqua" }, 80], [638, { filterType: "Plant" }, 80], [426, { filterType: "Rock" }, 100], [458, { filterType: "Thunder" }, 80],
    [168, { filterElement: "Fire" }, 80], [720, { filterElement: "Light" }, 100], [636, { filterElement: "Wind" }, 80], [457, { filterElement: "Earth" }, 80], [230, { filterElement: "Water" }, 80]]
    .map(([n, f, v]) => [String(n).padStart(3, "0"), [{ type: "grave_power", value: v, ...f }]]));
add("🎯 Caçador GENÉRICO (por Tipo ou Elemento)", "Sem mudança de motor (`slayer` já aceita `targetType` ou `targetElement`). Hoje 4 dos 8 caçam Dragão; os novos cobrem outros alvos (elementos seguem o ciclo Fogo>Vento>Terra>Trovão>Água>Fogo: o caçador é do elemento forte contra o alvo).",
  [[41, { targetType: "Zombie" }, 500], [806, { targetType: "Machine" }, 400], [473, { targetType: "Insect" }, 500], [378, { targetType: "Beast" }, 400], [551, { targetType: "Fairy" }, 500],
    [425, { targetElement: "Water" }, 500], [431, { targetElement: "Fire" }, 600], [291, { targetElement: "Wind" }, 500], [464, { targetElement: "Earth" }, 400], [531, { targetElement: "Light" }, 300]]
    .map(([n, f, v]) => [String(n).padStart(3, "0"), [{ type: "slayer", ...f, value: v }]]));
add("📉 Enfraquecer em SR/UR", "Hoje 6 cartas (1 SR, 0 UR). Entram 9 cartas SR/UR: SR 15% (golpe), UR 20% (golpe) ou 25% (morte).",
  [[87, "strike", 15], [385, "strike", 15], [778, "strike", 15], [84, "strike", 15], [709, "death", 30], [812, "strike", 20], [85, "strike", 20], [360, "death", 25], [888, "strike", 20]]
    .map(([n, tr, v]) => [String(n).padStart(3, "0"), [{ type: "weaken", value: v, trigger: tr }]]));
add("🕯️ Legado", "Hoje são 8; ficam 16. Espíritos, mortos e cascas: ao morrer, dividem % do ATK/HP entre os sobreviventes.",
  [[545, 40], [97, 40], [564, 50], [780, 40], [563, 30], [153, 40], [779, 30], [804, 40]].map(([n, v]) => [String(n).padStart(3, "0"), [{ type: "legacy", atk: v, hp: v }]]));
add("🛡️ Sobrevida nos Guardiões do Portão", "Kazejin (#372) já tem. Entram Sanga (#371), Suijin (#373) e o Gate Guardian (#374).",
  [371, 373, 374].map((n) => [String(n), [{ type: "sturdy" }]]));

const json = {};
for (const g of spec) for (const [id, fx] of g.items) json[id] = fx;
writeFileSync("sim/proposta_efeitos_v2.json", JSON.stringify(json, null, 1) + "\n");

const rar = (c) => ({ common: "N", rare: "R", super: "SR", legend: "UR", secret: "SEC" }[c.rarity]);
const L = [];
const w = (s = "") => L.push(s);
const vanillaBefore = db.list.filter((c) => c.isMonster && !c.effects.length).length;
const touched = Object.keys(json).filter((id) => !db.byId.get(id).effects.length).length;
w("# Proposta de efeitos v2 — monstros (para revisão, NADA aplicado)");
w();
w("Gerado por `node sim/proposta_efeitos_v2.mjs` a partir dos dados reais. O mapa `id → efeitos` está em `sim/proposta_efeitos_v2.json` (é só mesclar em `data/effects.json` quando você aprovar).");
w();
w("## Resumo");
w();
w(`- **Monstros sem efeito hoje:** ${vanillaBefore}. **Depois:** ${vanillaBefore - touched} (−${touched}, −${Math.round((touched / vanillaBefore) * 100)}%). ${Object.keys(json).length - touched} cartas já tinham efeito e só trocam/ganham.`);
w("- **Rituais:** continuam em standby (nenhuma mudança).");
w("- **Dragon Master Knight (#890):** removido do jogo (ver §Remoções).");
w("- **Mudanças de motor/ferramenta necessárias:** (1) `grave_power` com `filterElement`; (2) `rescue` sem `Any` (o motor continua aceitando, mas nenhuma carta usa); (3) `KEYWORD_META`/editor de cartas ganham `filterElement` e `hp` em `rescue`.");
w();
w("## Remoções e ajustes pontuais");
w();
w("| Carta | Mudança |");
w("|---|---|");
w("| #890 Dragon Master Knight | **Removida** (some de decks, drops, atlas; folha vai para `archive/removed_cards/`). Tira o Caçador de Dragão mais forte; sobram 4 R + Buster Blader. |");
w("| #752 Jinzo | Já tem só `Anula Armadilhas` (nunca teve Ataque Direto). |");
w("| #422 Jinzo #7 | Tem `Ataque Direto` hoje. Proposta: **trocar por `Anula Armadilhas`** (hoje só 1 carta no jogo tem). Ou deixar sem efeito — você decide. |");
w();
for (const g of spec) {
  w(`## ${g.group}`);
  w();
  w(g.note);
  w();
  w("| | # | Carta | Rar. | Tipo / Elem. | ATK / HP | Antes | Depois |");
  w("|---|---|---|---|---|---:|---|---|");
  for (const [id, fx] of g.items) {
    const c = db.byId.get(id);
    if (!c) throw new Error("id inexistente " + id);
    const before = c.effects.length ? c.effects.map((e) => formatEffectTitle(e)).join(" + ") : "—";
    w(`| <img src="relatorio-cartas/img/${id}.png" width="40" height="40"> | ${id} | ${c.name} | ${rar(c)} | ${c.monsterTypePt} / ${c.element} | ${c.atk} / ${c.hp} | ${before} | **${fx.map((e) => formatEffectTitle(e)).join(" + ")}** |`);
  }
  w();
}
w("## Riscos e como medir");
w();
w("- **Resgate é o maior risco:** são ~56 cartas novas e agora é uma keyword de deck tribal. Precisa de decks tribais no roster do `meta_lab` (Zumbi, Fada, Dragão, Guerreiro, Mago…) com e sem Resgate, mais o confronto contra os brutos. Cada deck tribal precisa de corpos fortes do Tipo: o Resgate revive o *mais forte* do Tipo que não tenha Resgate, por isso as cartas com Resgate são de propósito as mais fracas.");
w("- **Reflexo:** medir um deck de Reflexo (8–14 cartas) contra `brute_*`. Meta: virar counter claro da força bruta sem passar de ~60% no geral.");
w("- **Fúria/Dreno:** são ofensivos; vigiar o `brute+6 Magias` (hoje 65–68% late/end) e o Controle.");
w("- **Poder Sombrio/Caçador genéricos:** só rendem em deck monotemático; testar com os decks `tribe_*`.");
w("- Depois de aplicar: `node sim/meta_lab.mjs --tier=early|mid|late|end`, `node sim/tune_ladder.mjs` (+ `--residual`), `node sim/ladder.mjs --quick`, e checks do AGENTS (`keywords_*`, `duelists_check`).");
w();
w("## Anotações");
w();
w("- [ ] ");
writeFileSync("docs/PROPOSTA-EFEITOS-V2.md", L.join("\n") + "\n");
console.log("cartas na proposta:", Object.keys(json).length, "| vanilla antes", vanillaBefore, "-> depois", vanillaBefore - touched);
