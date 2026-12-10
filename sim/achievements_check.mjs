/**
 * Valida js/achievementsData.js: todo id de carta existe em data/cards.json, ids únicos, packs válidos,
 * isComplete/progressOf com coleções fictícias e sanitização do save. node sim/achievements_check.mjs
 */
import { loadDb } from "./lib/load.mjs";
import { BOOSTER_PACKS } from "../js/cardData.js";
import { BASE_DUELISTS, SECRET_DUELISTS, DUELISTS, challengeKey, infiniteKey, isValidKey, MAX_LEVEL } from "../js/duelistsData.js";
import { COLLECTIONS, ACHIEVEMENTS, ALL_ACHIEVEMENTS, reqIds, progressOf, isComplete, claimableItems, sanitizeAchievements } from "../js/achievementsData.js";

const db = await loadDb();
const errors = [];
const ok = (cond, msg) => { if (!cond) errors.push(msg); };

// ids de item únicos, ids de carta válidos, packs existentes
const seen = new Set();
for (const a of ALL_ACHIEVEMENTS) {
  ok(!seen.has(a.id), `id repetido: ${a.id}`);
  seen.add(a.id);
  ok(a.name && a.desc && a.icon && a.group, `campos faltando: ${a.id}`);
  if (a.reward?.pack) ok(BOOSTER_PACKS.some((p) => p.id === a.reward.pack), `pack inválido em ${a.id}: ${a.reward.pack}`);
  ok(a.reward && (a.reward.dp || a.reward.pack || a.reward.title), `sem recompensa: ${a.id}`);
}
for (const c of COLLECTIONS) {
  for (const req of c.cards) for (const id of reqIds(req)) ok(db.byId.has(id), `${c.id}: carta inexistente ${id}`);
  const names = c.cards.map((req) => reqIds(req).map((id) => db.byId.get(id)?.name).join(" | "));
  console.log(`${c.id.padEnd(22)} ${String(c.cards.length * (c.copies || 1)).padStart(2)}  ${names.join(", ")}`);
}
// reimpressões agrupadas têm mesmo nome
for (const c of COLLECTIONS) for (const req of c.cards) if (Array.isArray(req)) {
  const n = new Set(req.map((id) => db.byId.get(id)?.name));
  ok(n.size === 1, `${c.id}: grupo de reimpressão com nomes diferentes ${req}`);
}

// coleção fictícia
const base = { collection: {}, stats: {}, relics: { owned: {} }, beaten: {}, revealed: {}, achievements: { claimed: {} } };
const trio = COLLECTIONS.find((c) => c.id === "col_trio_blue_eyes");
const s1 = structuredClone(base);
s1.collection["001"] = 2;
ok(!isComplete(trio, s1, db.byId) && progressOf(trio, s1, db.byId).have === 2, "trio com 2 cópias não deveria completar");
s1.collection["887"] = 1; // reimpressão soma
ok(isComplete(trio, s1, db.byId), "trio com 2 + 1 reimpressão deveria completar");
const s2 = structuredClone(base);
s2.collection = { "001": 1, "035": 1, "082": 1 };
const aces = COLLECTIONS.find((c) => c.id === "col_anime_aces");
ok(isComplete(aces, s2, db.byId), "Ases do Anime deveria completar");
ok(!isComplete(trio, s2, db.byId), "trio com 1 cópia não deveria completar");
const gods = COLLECTIONS.find((c) => c.id === "col_gods");
s2.collection["832"] = 1;
ok(progressOf(gods, s2, db.byId).have === 1 && !isComplete(gods, s2, db.byId), "deuses 1/3");

// conquistas por contador
const s3 = structuredClone(base);
s3.stats.packsOpened = 10; s3.bestStreak = 25; s3.beaten = { "marik-ishtar:1": 1 }; s3.totalWins = 49;
s3.relics.owned = { puzzle: 1, eye: 1, ring: 1, rod: 1, scale: 1, key: 1, necklace: 1 };
const byId = (id) => ACHIEVEMENTS.find((a) => a.id === id);
ok(isComplete(byId("ach_packs_10"), s3), "packs_10");
ok(!isComplete(byId("ach_packs_50"), s3), "packs_50 não");
ok(isComplete(byId("ach_streak_25"), s3), "streak_25");
ok(isComplete(byId("ach_wave_13"), s3), "wave_13 (Marik Nv1 vencido)");
ok(!isComplete(byId("ach_wave_10"), s3), "wave_10 sem Pegasus Nv1");
// campanha por níveis: chaves válidas, todos no Nv N, secretos, Infinito
for (const a of ACHIEVEMENTS) if (a.goal.kind === "challenge") ok(isValidKey(a.goal.key), `${a.id}: desafio inválido ${a.goal.key}`);
const s5 = structuredClone(base);
for (const d of BASE_DUELISTS) for (let n = 1; n <= 3; n++) s5.beaten[challengeKey(d.slug, n)] = 1;
ok(isComplete(byId("ach_level1_all"), s5) && isComplete(byId("ach_level3_all"), s5) && !isComplete(byId("ach_level5_all"), s5), "level_all 1/3 sim, 5 não");
delete s5.beaten[challengeKey(BASE_DUELISTS[4].slug, 3)];
ok(!isComplete(byId("ach_level3_all"), s5) && progressOf(byId("ach_level3_all"), s5).have === BASE_DUELISTS.length - 1, "level_all 3 com um faltando");
for (const d of SECRET_DUELISTS.slice(0, 6)) s5.revealed[d.slug] = 1;
ok(isComplete(byId("ach_secret_6"), s5) && !isComplete(byId("ach_secret_all"), s5), "secrets 6");
for (let n = 1; n <= 10; n++) s5.beaten[infiniteKey(n)] = 1;
ok(isComplete(byId("ach_infinite_10"), s5), "infinite 10");
for (const d of DUELISTS) for (let n = 1; n <= MAX_LEVEL; n++) s5.beaten[challengeKey(d.slug, n)] = 1;
ok(isComplete(byId("ach_all_max"), s5), "all_max");
ok(!isComplete(byId("ach_wins_50"), s3), "wins_50 com 49 não");
ok(isComplete(byId("ach_relics"), s3), "relics 7");
const rar = {};
for (const c of db.list) if (!rar[c.rarity]) rar[c.rarity] = c.id;
const s4 = structuredClone(base);
for (const id of Object.values(rar)) s4.collection[id] = 1;
ok(isComplete(byId("ach_rarities"), s4, db.byId), "1 de cada raridade");
ok(isComplete(byId("ach_secret"), s4, db.byId), "tem SEC");
const all = structuredClone(base);
for (const c of db.list) all.collection[c.id] = 3;
ok(isComplete(byId("ach_dex_900"), all, db.byId), "dex 900 com tudo");
ok(COLLECTIONS.every((c) => isComplete(c, all, db.byId)), "todas as coleções com tudo ×3");

// idempotência via claimed + sanitização
all.achievements.claimed = { col_gods: 123 };
ok(!claimableItems(all, db.byId).some((a) => a.id === "col_gods"), "resgatado não volta a ficar disponível");
const clean = sanitizeAchievements({ claimed: { col_gods: 5, fake: 9, ach_dex_100: 0, sig_yugi: "x" }, title: "col_gods" });
ok(clean.claimed.col_gods === 5 && !clean.claimed.fake && !clean.claimed.ach_dex_100 && clean.claimed.sig_yugi === 1 && clean.title === "col_gods", "sanitize");
ok(sanitizeAchievements({ claimed: {}, title: "col_gods" }).title === null, "título não resgatado vira null");
ok(JSON.stringify(sanitizeAchievements(undefined)) === JSON.stringify({ claimed: {}, title: null }), "default");

console.log(`\n${COLLECTIONS.length} coleções · ${ACHIEVEMENTS.length} conquistas · ${ALL_ACHIEVEMENTS.length} itens`);
if (errors.length) {
  console.error("FALHAS:\n- " + errors.join("\n- "));
  process.exit(1);
}
console.log("OK: ids válidos, progresso, resgate único e sanitização.");
