/**
 * Valida Fragmentos de carta (v9): migração v8→v9, sanitização, desmanchar, subir estrela e total 62 até ★5.
 * Uso: node sim/shards_check.mjs
 */
import { loadDb } from "./lib/load.mjs";
import { buildStarterDeck } from "../js/cardData.js";
import { STARS, starCost, shardsForStar, assignDeckStars, levelCounts } from "../js/rulesData.js";
import { SAVE_VERSION, createDefaultSave, sanitizeExternalSave } from "../js/storage.js";
import { disenchantApply, starUpApply, disenchantableCopies, shardOptionsOf } from "../js/shards.js";

const db = await loadDb();
const errors = [];
const ok = (c, m) => { if (!c) errors.push(m); };
const valid = new Set(db.byId.keys());
const monsterIds = new Set(db.list.filter((c) => c.isMonster).map((c) => c.id));
const starter = buildStarterDeck(db.list);
const load = (raw) => sanitizeExternalSave(raw, valid, starter, monsterIds);

const mon = db.list.filter((c) => c.isMonster && !c.isGear && !c.isField);
const A = mon[0], B = mon[1];
const spell = db.list.find((c) => !c.isMonster && !c.isGear && !c.isField);

// ---- versão, defaults e migração v8 → v9
ok(SAVE_VERSION === 9, "SAVE_VERSION deve ser 9");
const fresh = createDefaultSave(starter);
ok(fresh.version === 9 && JSON.stringify(fresh.shards) === "{}", "save novo: version 9 e shards {}");
const v8 = { ...createDefaultSave(starter), version: 8 };
delete v8.shards;
v8.collection = { ...v8.collection, [A.id]: 3 };
v8.stars = { [A.id]: [3, 2] };
const m = load(v8);
ok(m.version === 9 && JSON.stringify(m.shards) === "{}", "v8→v9 só adiciona shards {}");
ok(JSON.stringify(m.stars[A.id]) === "[3,2]" && m.collection[A.id] === 3, "v8→v9 mantém estrelas e coleção");

// ---- sanitização
const bad = load({ ...v8, shards: { [A.id]: 7.9, [B.id]: -3, "999999": 5, [spell.id]: 4, "301": 2, [mon[2].id]: "abc", [mon[3].id]: 1e9 } });
ok(bad.shards[A.id] === 7, "shards: inteiro (7.9 → 7)");
ok(!(B.id in bad.shards) && !("999999" in bad.shards) && !(spell.id in bad.shards) && !("301" in bad.shards) && !(mon[2].id in bad.shards), "shards: descarta negativo, id desconhecido, magia, equipamento e lixo");
ok(bad.shards[mon[3].id] === 99999, "shards: teto 99999");
ok(JSON.stringify(load({ ...v8, shards: [1, 2] }).shards) === "{}" && JSON.stringify(load({ ...v8, shards: "x" }).shards) === "{}", "shards inválido vira {}");
const rt = load(JSON.parse(JSON.stringify({ ...bad })));
ok(JSON.stringify(rt.shards) === JSON.stringify(bad.shards), "ida e volta (export/import) preserva shards");

// ---- saves de teste
const mk = (over = {}) => {
  const s = load({ ...createDefaultSave(starter), collection: { [A.id]: 5, [B.id]: 1 }, deck: [], seen: {}, ...over });
  s.collection = { [A.id]: 5, [B.id]: 1, ...(over.collection || {}) };
  s.deck = over.deck ?? [];
  s.dp = over.dp ?? 1e9;
  s.shards = over.shards ?? {};
  return s;
};

// desmanchar: livre simples
let s = mk();
ok(disenchantableCopies(s, A.id) === 4, "5 cópias ★0, nada reservado: 4 desmancháveis (a última fica)");
let r = disenchantApply(s, A, 2);
ok(r.ok && r.gained === 2 && s.collection[A.id] === 3 && s.shards[A.id] === 2, "desmanchar 2: coleção 3, fragmentos 2");
r = disenchantApply(s, A, 99);
ok(r.ok && r.gained === 2 && s.collection[A.id] === 1 && s.shards[A.id] === 4, "pedir demais corta no máximo e mantém a última cópia");
ok(!disenchantApply(s, A, 1).ok && s.collection[A.id] === 1, "nunca consome a última cópia");
ok(!disenchantApply(s, B, 1).ok && !disenchantApply(mk(), spell, 1).ok, "1 cópia só / magia: não desmancha");

// deck e Campo
s = mk({ deck: [A.id, A.id, A.id] });
ok(disenchantableCopies(s, A.id) === 2, "3 no deck de 5: só 2 livres");
disenchantApply(s, A, 9);
ok(s.collection[A.id] === 3, "deck intacto depois de desmanchar");

// estreladas e foil
s = mk({ stars: { [A.id]: [3, 2] }, foil: { [A.id]: 1 } });
s.stars = { [A.id]: [3, 2] };
s.foil = { [A.id]: 1 };
// 5 cópias = 2 estreladas + 1 foil + 2 ★0 comuns → só as 2 comuns são desmancháveis
ok(disenchantableCopies(s, A.id) === 2, `com 2 estreladas + 1 foil + 2 ★0: 2 desmancháveis (deu ${disenchantableCopies(s, A.id)})`);
r = disenchantApply(s, A, 5);
ok(r.ok && r.gained === 2 && s.collection[A.id] === 3, "desmanchou só as 2 comuns");
ok(JSON.stringify(s.stars[A.id]) === "[3,2]" && s.foil[A.id] === 1, "estreladas e foil intactas");
s = mk();
s.collection[A.id] = 3;
s.stars = { [A.id]: [2, 2, 2] };
ok(disenchantableCopies(s, A.id) === 0, "todas estreladas: nada a desmanchar");
s = mk();
s.collection[A.id] = 3;
s.foil = { [A.id]: 3 };
ok(disenchantableCopies(s, A.id) === 0, "todas foil: nada a desmanchar");

// ---- subir estrela
s = mk({ dp: 1e6 });
const c2 = starCost(A, 2);
ok(c2.shards === 2 && c2.dp > 0, "custo do degrau 2: 2 fragmentos + DP");
r = starUpApply(s, A, 1);
ok(!r.ok && s.collection[A.id] === 5 && !s.stars[A.id], "sem fragmentos: falha e nada muda");
s.shards[A.id] = 2;
const dp0 = s.dp;
r = starUpApply(s, A, 1);
ok(r.ok && r.next === 2 && JSON.stringify(s.stars[A.id]) === "[2]", "★0 → nível 2 com 2 fragmentos");
ok(s.collection[A.id] === 5, "subir estrela não consome a cópia");
ok(!(A.id in s.shards) && s.dp === dp0 - c2.dp, "cobrou fragmentos e DP");
s.shards[A.id] = 100;
s.dp = 0;
r = starUpApply(s, A, 2);
ok(!r.ok && s.shards[A.id] === 100 && JSON.stringify(s.stars[A.id]) === "[2]", "sem DP: falha sem cobrar fragmentos");
s.dp = 1e6;
r = starUpApply(s, A, 2);
ok(r.ok && JSON.stringify(s.stars[A.id]) === "[3]" && s.shards[A.id] === 96, "nível 2 → 3 custa 4 fragmentos");
ok(!starUpApply(s, A, 4).ok, "sem cópia no nível 4: falha");
ok(!starUpApply(s, A, STARS.max).ok, "nível máximo não sobe");
ok(!starUpApply(s, spell, 1).ok, "magia não tem estrelas");

// cópia no deck sobe e o deck usa a melhor
s = mk({ deck: [A.id, A.id], shards: { [A.id]: 10 }, dp: 1e6 });
r = starUpApply(s, A, 1);
ok(r.ok, "cópia que está no deck pode subir");
ok(JSON.stringify(assignDeckStars(s.deck, s.stars)[A.id]) === "[2,1]", "deck usa a melhor cópia: [2,1]");
ok(s.collection[A.id] === 5 && s.deck.length === 2, "coleção e deck intactos");
const opts = shardOptionsOf(s, db.byId).find((o) => o.id === A.id);
ok(opts && opts.shards === 8 && opts.steps.some((x) => x.level === 2) && opts.steps.some((x) => x.level === 1), "shardOptions lista degraus por nível existente");

// foil não sobe
s = mk({ shards: { [A.id]: 50 } });
s.collection[A.id] = 2;
s.foil = { [A.id]: 2 };
ok(levelCounts(s.collection, s.stars, A.id, s.foil)[1] === 0 && !starUpApply(s, A, 1).ok, "cópias foil não sobem (TODO(foil-stars))");

// ---- total 62 até ★5 (nível interno 6) e subida completa
ok(shardsForStar(6) === 62 && shardsForStar(STARS.max) === 62, `62 fragmentos até ★5 (deu ${shardsForStar(6)})`);
ok([2, 3, 4, 5, 6].map((l) => STARS.shards[l]).join() === "2,4,8,16,32", "degraus 2/4/8/16/32");
s = mk({ shards: { [A.id]: 62 }, dp: 1e9 });
for (let l = 1; l < STARS.max; l++) ok(starUpApply(s, A, l).ok, `degrau ${l}→${l + 1}`);
ok(JSON.stringify(s.stars[A.id]) === "[6]" && !(A.id in s.shards), "62 fragmentos levam uma cópia a ★5 e zeram o cofre");
ok(!starUpApply(s, A, 6).ok, "★5 é o teto");
s = mk({ shards: { [A.id]: 61 }, dp: 1e9 });
let ups = 0;
for (let l = 1; l < STARS.max; l++) if (starUpApply(s, A, l).ok) ups++;
ok(ups === 4, "com 61 fragmentos não chega a ★5");

if (errors.length) {
  console.error("FALHA:\n- " + errors.join("\n- "));
  process.exit(1);
}
console.log("OK: fragmentos (migração v9, sanitização, desmanche, estrelas, 62 até ★5)");
