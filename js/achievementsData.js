/**
 * Fonte única das Conquistas e Coleções (declarativo, sem DOM; só lê o progresso de duelistsData.js).
 *
 * COLEÇÃO: `cards` é a lista de exigências; cada exigência é um id (`"035"`) ou uma lista de ids
 * equivalentes (reimpressões: `["001", "887"]` somam as cópias). `copies` = quantas unidades de cada
 * exigência são precisas (padrão 1; "Trio Blue-Eyes" usa 3 = possuir 3 Blue-Eyes em `save.collection`).
 *
 * CONQUISTA: `goal` lê contadores que já existem no save:
 *   { kind: "dex", target }              cartas diferentes no Fichário
 *   { kind: "stat", path, target }       número do save ("totalWins", "bestStreak", "stats.packsOpened"…)
 *   { kind: "challenge", key }           desafio vencido (`slug:nível`, duelistsData.js)
 *   { kind: "level_all", level }         todos os duelistas base no nível ≥ N
 *   { kind: "all_max" }                  todos os duelistas (base + secretos) no nível máximo
 *   { kind: "secrets", target }          duelistas secretos revelados
 *   { kind: "infinite", target }         Torneio Infinito N vencido
 *   { kind: "rarities" }                 1 carta de cada raridade
 *   { kind: "rarity", rarity, target }   N cartas diferentes daquela raridade
 *   { kind: "relics", target }           Relíquias do Milênio obtidas
 *
 * Recompensa: `reward = { dp?, pack?, title? }` (pack = id de BOOSTER_PACKS, aberto de graça no Teatro).
 * Cada item é resgatado UMA vez: `save.achievements.claimed[id] = timestamp`.
 * Todo id de carta aqui é validado contra cards.json (ver sim/achievements_check.mjs).
 */

import { BASE_DUELISTS, DUELISTS, SECRET_DUELISTS, MAX_LEVEL, baseAtLevel, levelOf, revealedSecrets, infiniteBest, isBeaten } from "./duelistsData.js";

const BEWD = ["001", "887"];
const DARK_MAGICIAN = ["035", "865"];
const RED_EYES = ["082", "885"];
const BEUD = ["380", "866"];
const RE_METAL = ["742", "884"];

export const COLLECTIONS = [
  // ---------- protagonistas ----------
  { id: "col_trio_blue_eyes", group: "Protagonistas", icon: "🐉", name: "Trio de Olhos Azuis", desc: "Tenha 3 cópias do Dragão Branco de Olhos Azuis.", cards: [BEWD], copies: 3, reward: { dp: 1500, pack: "legend_pack", title: "Mestre dos Olhos Azuis" } },
  { id: "col_anime_aces", group: "Protagonistas", icon: "⭐", name: "Ases do Anime", desc: "Os monstros dos protagonistas: Blue-Eyes, Mago Negro e Olhos Vermelhos.", cards: [BEWD, DARK_MAGICIAN, RED_EYES], reward: { dp: 800, pack: "duelist_pack", title: "Rival Eterno" } },
  { id: "col_blue_eyes", group: "Protagonistas", icon: "💠", name: "Legado dos Olhos Azuis", desc: "Blue-Eyes, o Dragão Supremo e a versão Toon.", cards: [BEWD, BEUD, "767"], reward: { dp: 1200, title: "Herdeiro da Kaiba Corp" } },
  { id: "col_dark_magician", group: "Protagonistas", icon: "🪄", name: "Mestres da Magia Negra", desc: "Mago Negro, Maga Negra, Mago do Caos Negro e a Maga Negra Toon.", cards: [DARK_MAGICIAN, "760", "721", "872"], reward: { dp: 1200, title: "Aprendiz de Mahad" } },
  { id: "col_red_eyes", group: "Protagonistas", icon: "🔥", name: "Olhos Vermelhos", desc: "Dragão Negro de Olhos Vermelhos, sua forma de Metal e o Dragão Caveira Negra.", cards: [RED_EYES, RE_METAL, "217"], reward: { dp: 1000, title: "Potencial Puro" } },

  // ---------- conjuntos lendários ----------
  { id: "col_gods", group: "Lendários", icon: "☀️", name: "Deuses Egípcios", desc: "Obelisco, Slifer e o Dragão Alado de Rá.", cards: ["832", "833", "834"], reward: { dp: 3000, pack: "legend_pack", title: "Faraó" } },
  { id: "col_exodia", group: "Lendários", icon: "🗿", name: "O Proibido", desc: "As cinco peças de Exodia.", cards: ["021", "017", "018", "019", "020"], reward: { dp: 1500, title: "Senhor do Proibido" } },
  { id: "col_magnet", group: "Lendários", icon: "🧲", name: "Guerreiros Magnéticos", desc: "Alfa, Beta, Gama e Valkyrion.", cards: ["738", "757", "850", "883"], reward: { dp: 1000, title: "Polo Magnético" } },
  { id: "col_gate_guardian", group: "Lendários", icon: "🚪", name: "Guardião do Portão", desc: "Sanga, Kazejin, Suijin e o Guardião do Portão.", cards: ["371", "372", "373", "374"], reward: { dp: 1000, title: "Guardião dos Três Irmãos" } },
  { id: "col_chaos", group: "Lendários", icon: "⚔️", name: "Soldados do Caos", desc: "Soldado do Brilho Negro, seu Ritual e os Enviados do Começo e do Fim.", cards: ["364", "670", "903", "904"], reward: { dp: 1500, title: "Enviado do Caos" } },
  { id: "col_thousand_eyes", group: "Lendários", icon: "👁️", name: "Mil Olhos", desc: "Ídolo dos Mil Olhos, Restrição dos Mil Olhos e Renunciado.", cards: ["733", "734", "731"], reward: { dp: 800 } },
  { id: "col_destiny_board", group: "Lendários", icon: "🔮", name: "Tábua do Destino", desc: "A Tábua do Destino e as quatro Mensagens Espirituais.", cards: ["583", "584", "585", "586", "587"], reward: { dp: 800 } },
  { id: "col_crystal_beasts", group: "Lendários", icon: "💎", name: "Bestas de Cristal", desc: "As sete Bestas de Cristal e o Dragão Arco-Íris de Cristal.", cards: ["918", "919", "920", "921", "922", "923", "924", "925"], reward: { dp: 1500, title: "Guardião das Gemas" } },
  { id: "col_valkyries", group: "Lendários", icon: "🪽", name: "Valquírias", desc: "As nove Valquírias.", cards: ["926", "927", "928", "929", "930", "931", "932", "933", "934"], reward: { dp: 1500 } },

  // ---------- assinaturas dos duelistas ----------
  { id: "sig_yugi", group: "Assinaturas", icon: "🔺", name: "Deck de Yugi Muto", desc: "Mago Negro, Maga Negra, Kuriboh, Guardião Celta, Gaia, Caveira Invocada, Buster Blader e Grande Escudo Gardna.", cards: [DARK_MAGICIAN, "760", "058", "041", "038", "022", "811", "758"], reward: { dp: 1500, pack: "duelist_pack", title: "Rei dos Jogos" } },
  { id: "sig_kaiba", group: "Assinaturas", icon: "🐉", name: "Deck de Seto Kaiba", desc: "Blue-Eyes, Dragão Supremo, Saggi, Boi de Batalha, La Jinn, Rude Kaiser, Ryu-Kishin Turbinado e Vorse Raider.", cards: [BEWD, BEUD, "034", "026", "379", "382", "377", "842"], reward: { dp: 1500, pack: "duelist_pack", title: "Presidente da Kaiba Corp" } },
  { id: "sig_joey", group: "Assinaturas", icon: "🎲", name: "Deck de Joey Wheeler", desc: "Olhos Vermelhos, Espadachim das Chamas, Mago do Tempo, Bebê Dragão, Dragão Milenar, Guerreiro Pantera, Gearfried e Guerreiro Foguete.", cards: [RED_EYES, "015", "016", "004", "069", "745", "806", "838"], reward: { dp: 1200, title: "Duelista de Coração" } },
  { id: "sig_mai", group: "Assinaturas", icon: "🦅", name: "Deck de Mai Valentine", desc: "Harpia, Irmãs Harpia, Dragão de Estimação, Cyber Harpia e Espanador de Penas.", cards: ["062", "063", "386", "875", "672"], reward: { dp: 900, title: "Rainha das Harpias" } },
  { id: "sig_pegasus", group: "Assinaturas", icon: "🎨", name: "Deck de Pegasus", desc: "O Mundo Toon e os Mil Olhos: Crocodilo, Sereia, Caveira, Blue-Eyes Toon, Ryu-Ran Mangá, Renunciado, Restrição e Coelho Negro.", cards: ["381", "728", "729", "767", "727", "731", "734", "384"], reward: { dp: 1500, title: "Criador do Jogo" } },
  { id: "sig_weevil", group: "Assinaturas", icon: "🐛", name: "Deck de Weevil Underwood", desc: "Inseto Básico, Agulha Assassina, Larva de Mariposa, Casulo, Grande Mariposa, a forma Perfeita, Mariposa Petit e Rainha Inseto.", cards: ["050", "053", "056", "072", "057", "067", "278", "762"], reward: { dp: 900, title: "Campeão Regional" } },
  { id: "sig_rex", group: "Assinaturas", icon: "🦖", name: "Deck de Rex Raptor", desc: "Rei Rex de Duas Cabeças, Megazowler, Uraby, Braço-Espada de Dragão e Dragão Serpente da Noite.", cards: ["032", "079", "080", "011", "706"], reward: { dp: 800, title: "Domador de Dinos" } },
  { id: "sig_mako", group: "Assinaturas", icon: "🌊", name: "Deck de Mako Tsunami", desc: "Kraken Demônio, Kairyu-Shin, Água-viva, Grande Branco, Pescador Lendário, Amazona dos Mares, Baleia Fortaleza e Tubarão Negro.", cards: ["070", "073", "071", "060", "840", "626", "718", "565"], reward: { dp: 900, title: "Lobo do Mar" } },
  { id: "sig_keith", group: "Assinaturas", icon: "🇺🇸", name: "Deck de Bandit Keith", desc: "Dragão Barril, Caça-Níquel, Aranha Lançadora, Metalzoa e Rei Máquina.", cards: ["743", "723", "390", "392", "407"], reward: { dp: 900, title: "Trapaceiro" } },
  { id: "sig_espa", group: "Assinaturas", icon: "📡", name: "Deck de Espa Roba", desc: "Jinzo, Jinzo #7 e Cyber Raider.", cards: ["752", "422", "754"], reward: { dp: 700, title: "Vidente" } },
  { id: "sig_bakura", group: "Assinaturas", icon: "💍", name: "Deck de Bakura", desc: "Necrofear Sombrio, Inseto Devorador, Cavaleiro sem Cabeça, Tábua do Destino e Mudança de Coração.", cards: ["812", "501", "804", "583", "784"], reward: { dp: 900, title: "Espírito do Anel" } },
  { id: "sig_marik", group: "Assinaturas", icon: "☥", name: "Deck de Marik Ishtar", desc: "Dragão Alado de Rá, Geleia da Revivência, Tomate Místico, Makyura e Viser Des.", cards: ["834", "810", "830", "867", "868"], reward: { dp: 1500, title: "Mestre das Sombras" } },
];

export const ACHIEVEMENTS = [
  // ---------- Fichário ----------
  { id: "ach_dex_100", group: "Fichário", icon: "📗", name: "Colecionador", desc: "Tenha 100 cartas diferentes no Fichário.", goal: { kind: "dex", target: 100 }, reward: { dp: 400 } },
  { id: "ach_dex_300", group: "Fichário", icon: "📘", name: "Arquivista", desc: "Tenha 300 cartas diferentes no Fichário.", goal: { kind: "dex", target: 300 }, reward: { dp: 1200, pack: "duelist_pack", title: "Arquivista" } },
  { id: "ach_dex_600", group: "Fichário", icon: "📙", name: "Enciclopédia de Duelo", desc: "Tenha 600 cartas diferentes no Fichário.", goal: { kind: "dex", target: 600 }, reward: { dp: 3000, pack: "legend_pack", title: "Enciclopédia Viva" } },
  { id: "ach_dex_900", group: "Fichário", icon: "📚", name: "Cartas Sagradas", desc: "Tenha 900 cartas diferentes no Fichário.", goal: { kind: "dex", target: 900 }, reward: { dp: 8000, pack: "legend_pack", title: "Guardião das Cartas Sagradas" } },
  { id: "ach_rarities", group: "Fichário", icon: "🌈", name: "Arco-Íris de Raridades", desc: "Tenha ao menos 1 carta de cada raridade (N, R, SR, UR e SEC).", goal: { kind: "rarities" }, reward: { dp: 1000, title: "Prisma" } },
  { id: "ach_secret", group: "Fichário", icon: "💫", name: "Segredo Revelado", desc: "Tenha uma carta Secreta.", goal: { kind: "rarity", rarity: "secret", target: 1 }, reward: { dp: 800 } },
  { id: "ach_legend_10", group: "Fichário", icon: "👑", name: "Coroa Ultra", desc: "Tenha 10 Ultra Raras diferentes.", goal: { kind: "rarity", rarity: "legend", target: 10 }, reward: { dp: 1500, title: "Caçador de Ultras" } },

  // ---------- duelos ----------
  { id: "ach_wins_50", group: "Duelos", icon: "🥉", name: "Veterano", desc: "Vença 50 duelos.", goal: { kind: "stat", path: "totalWins", target: 50 }, reward: { dp: 500 } },
  { id: "ach_wins_250", group: "Duelos", icon: "🥈", name: "Duelista de Elite", desc: "Vença 250 duelos.", goal: { kind: "stat", path: "totalWins", target: 250 }, reward: { dp: 2000, pack: "duelist_pack", title: "Elite" } },
  { id: "ach_streak_10", group: "Duelos", icon: "🔥", name: "Em Chamas", desc: "Alcance uma sequência de 10 vitórias.", goal: { kind: "stat", path: "bestStreak", target: 10 }, reward: { dp: 600 } },
  { id: "ach_streak_25", group: "Duelos", icon: "☄️", name: "Imparável", desc: "Alcance uma sequência de 25 vitórias.", goal: { kind: "stat", path: "bestStreak", target: 25 }, reward: { dp: 2000, pack: "duelist_pack", title: "Imparável" } },
  { id: "ach_kills_1000", group: "Duelos", icon: "💀", name: "Cemitério Cheio", desc: "Destrua 1.000 monstros.", goal: { kind: "stat", path: "stats.kills", target: 1000 }, reward: { dp: 1000 } },
  { id: "ach_wave_10", group: "Duelos", icon: "👁️", name: "Reino dos Duelistas", desc: "Vença Maximillion Pegasus (Nv 1).", goal: { kind: "challenge", key: "maximillion-pegasus:1" }, reward: { dp: 1000, title: "Campeão do Reino" } },
  { id: "ach_wave_13", group: "Duelos", icon: "☥", name: "Cidade das Batalhas", desc: "Vença Marik Ishtar (Nv 1).", goal: { kind: "challenge", key: "marik-ishtar:1" }, reward: { dp: 2500, pack: "legend_pack", title: "Campeão da Cidade das Batalhas" } },
  { id: "ach_relics", group: "Duelos", icon: "🔆", name: "Sete Relíquias", desc: "Obtenha as 7 Relíquias do Milênio.", goal: { kind: "relics", target: 7 }, reward: { dp: 3000, title: "Portador do Milênio" } },

  // ---------- campanha por níveis ----------
  { id: "ach_level1_all", group: "Campanha", icon: "🎴", name: "Volta ao Mundo", desc: "Vença os 13 duelistas base no Nv 1.", goal: { kind: "level_all", level: 1 }, reward: { dp: 1500 } },
  { id: "ach_level3_all", group: "Campanha", icon: "🥇", name: "Rei do Torneio", desc: "Leve os 13 duelistas base ao Nv 3.", goal: { kind: "level_all", level: 3 }, reward: { dp: 4000, pack: "duelist_pack", title: "Rei do Torneio" } },
  { id: "ach_level5_all", group: "Campanha", icon: "🏆", name: "Lenda Viva", desc: "Leve os 13 duelistas base ao Nv 5 (abre o Torneio Infinito).", goal: { kind: "level_all", level: 5 }, reward: { dp: 10000, pack: "legend_pack", title: "Lenda Viva" } },
  { id: "ach_secret_1", group: "Campanha", icon: "❔", name: "Quem é Você?", desc: "Revele um duelista secreto.", goal: { kind: "secrets", target: 1 }, reward: { dp: 500 } },
  { id: "ach_secret_6", group: "Campanha", icon: "🕵️", name: "Caçador de Segredos", desc: "Revele 6 duelistas secretos.", goal: { kind: "secrets", target: 6 }, reward: { dp: 2000, title: "Caçador de Segredos" } },
  { id: "ach_secret_all", group: "Campanha", icon: "🌌", name: "Nenhum Segredo", desc: "Revele todos os duelistas secretos.", goal: { kind: "secrets", target: SECRET_DUELISTS.length }, reward: { dp: 6000, pack: "legend_pack", title: "Onisciente" } },
  { id: "ach_all_max", group: "Campanha", icon: "👑", name: "Rei dos Duelistas", desc: "Leve todos os duelistas, secretos inclusos, ao Nv 5.", goal: { kind: "all_max" }, reward: { dp: 15000, pack: "legend_pack", title: "Rei dos Duelistas" } },
  { id: "ach_infinite_10", group: "Campanha", icon: "♾️", name: "Sem Fim", desc: "Vença o Torneio Infinito 10.", goal: { kind: "infinite", target: 10 }, reward: { dp: 5000, title: "Desafiante Infinito" } },

  // ---------- boosters e mercado ----------
  { id: "ach_packs_10", group: "Boosters", icon: "📦", name: "Primeiros Pacotes", desc: "Abra 10 boosters.", goal: { kind: "stat", path: "stats.packsOpened", target: 10 }, reward: { dp: 300 } },
  { id: "ach_packs_50", group: "Boosters", icon: "🎁", name: "Viciado em Boosters", desc: "Abra 50 boosters.", goal: { kind: "stat", path: "stats.packsOpened", target: 50 }, reward: { dp: 1000, pack: "duelist_pack" } },
  { id: "ach_packs_200", group: "Boosters", icon: "🏬", name: "Dono da Loja", desc: "Abra 200 boosters.", goal: { kind: "stat", path: "stats.packsOpened", target: 200 }, reward: { dp: 3000, pack: "legend_pack", title: "Dono da Loja" } },
  { id: "ach_pulls_10", group: "Boosters", icon: "✨", name: "Mão de Ouro", desc: "Tire 10 cartas UR ou SEC em boosters.", goal: { kind: "stat", path: "stats.legendsPulled", target: 10 }, reward: { dp: 1200, title: "Mão de Ouro" } },
  { id: "ach_sold_1", group: "Boosters", icon: "💰", name: "Primeira Venda", desc: "Venda uma carta no Mercado.", goal: { kind: "stat", path: "stats.sold", target: 1 }, reward: { dp: 300 } },
];

export const ALL_ACHIEVEMENTS = [...COLLECTIONS, ...ACHIEVEMENTS];
export const ACHIEVEMENT_BY_ID = new Map(ALL_ACHIEVEMENTS.map((a) => [a.id, a]));
export const ACHIEVEMENT_IDS = new Set(ACHIEVEMENT_BY_ID.keys());
/** Ids que concedem título (o storage só aceita como título ativo um destes, já resgatado). */
export const TITLE_IDS = new Set(ALL_ACHIEVEMENTS.filter((a) => a.reward?.title).map((a) => a.id));

const RARITY_KEYS = ["common", "rare", "super", "legend", "secret"];

export function isCollection(item) {
  return Array.isArray(item.cards);
}

/** Ids de carta de uma exigência (string ou lista de reimpressões). */
export function reqIds(req) {
  return Array.isArray(req) ? req : [req];
}

/** Cópias possuídas de uma exigência (reimpressões somam). */
export function ownedOf(req, collection) {
  return reqIds(req).reduce((n, id) => n + (collection[id] || 0), 0);
}

function readPath(save, path) {
  const v = path.split(".").reduce((o, k) => (o && typeof o === "object" ? o[k] : undefined), save);
  return Number.isFinite(Number(v)) ? Number(v) : 0;
}

/**
 * Progresso de um item: `{ have, need }` (have já limitado a need).
 * @param {object} save  save sanitizado
 * @param {Map} [byId]   cartas carregadas (só as metas de raridade precisam)
 */
export function progressOf(item, save, byId) {
  const col = save.collection || {};
  if (isCollection(item)) {
    const copies = item.copies || 1;
    const need = item.cards.length * copies;
    const have = item.cards.reduce((n, req) => n + Math.min(copies, ownedOf(req, col)), 0);
    return { have, need };
  }
  const g = item.goal;
  let have = 0;
  let need = g.target || 1;
  if (g.kind === "dex") have = Object.keys(col).filter((id) => col[id] > 0).length;
  else if (g.kind === "stat") have = readPath(save, g.path);
  else if (g.kind === "challenge") have = isBeaten(save, g.key) ? 1 : 0;
  else if (g.kind === "level_all") {
    need = BASE_DUELISTS.length;
    have = baseAtLevel(save, g.level);
  } else if (g.kind === "all_max") {
    need = DUELISTS.length;
    have = DUELISTS.filter((d) => levelOf(save, d.slug) >= MAX_LEVEL).length;
  } else if (g.kind === "secrets") have = revealedSecrets(save);
  else if (g.kind === "infinite") have = infiniteBest(save);
  else if (g.kind === "relics") have = Object.keys(save.relics?.owned || {}).length;
  else if (g.kind === "rarities" || g.kind === "rarity") {
    const found = new Set();
    let count = 0;
    for (const id of Object.keys(col)) {
      const r = col[id] > 0 ? byId?.get(id)?.rarity : null;
      if (!r) continue;
      found.add(r);
      if (r === g.rarity) count++;
    }
    if (g.kind === "rarities") {
      need = RARITY_KEYS.length;
      have = RARITY_KEYS.filter((r) => found.has(r)).length;
    } else have = count;
  }
  return { have: Math.min(have, need), need };
}

export function isComplete(item, save, byId) {
  const p = progressOf(item, save, byId);
  return p.have >= p.need;
}

export function isClaimed(item, save) {
  return Boolean(save.achievements?.claimed?.[item.id]);
}

/** Itens completos e ainda não resgatados (alimenta o ponto na aba). */
export function claimableItems(save, byId) {
  return ALL_ACHIEVEMENTS.filter((a) => !isClaimed(a, save) && isComplete(a, save, byId));
}

/** Sanitiza `save.achievements` (ids válidos, timestamps positivos, título só se resgatado). */
export function sanitizeAchievements(raw) {
  const out = { claimed: {}, title: null };
  if (!raw || typeof raw !== "object") return out;
  if (raw.claimed && typeof raw.claimed === "object") {
    for (const [id, ts] of Object.entries(raw.claimed)) {
      if (!ACHIEVEMENT_IDS.has(id) || !ts) continue;
      const n = Number(ts);
      out.claimed[id] = Number.isFinite(n) && n > 0 ? Math.floor(n) : 1;
    }
  }
  if (typeof raw.title === "string" && TITLE_IDS.has(raw.title) && out.claimed[raw.title]) out.title = raw.title;
  return out;
}
