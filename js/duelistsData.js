/**
 * Duelistas e NÍVEIS — fonte única declarativa (sem DOM e sem imports).
 *
 * Cada duelista tem 5 níveis. Um desafio é a chave estável `slug:nível` (ex.: "joey-wheeler:2");
 * o Torneio Infinito usa `inf:N`. Toda a dificuldade sai de UM número por desafio:
 *
 *   d(duelista, nível) = rank + LEVEL_GAP × (nível − 1)
 *
 * `rank` = posição do duelista na escada (base 1..13 = as fases antigas; secretos entre eles).
 * A curva por `d` (CURVE + funções abaixo) dá a janela de poder do deck, o bônus plano da IA,
 * equipamentos, nível do campo, relíquias e o prêmio. Assim a escada é monotônica por construção;
 * `CHALLENGE_TUNE[chave]` (bônus plano extra) corrige diferenças de tema medidas em `sim/tune_ladder.mjs`.
 *
 * Regra de desbloqueio (uma só, para base e secretos):
 *   o desafio (k, N) abre quando o duelista está revelado, o nível N−1 dele foi vencido
 *   e o jogador já venceu algum desafio com d ≥ d(k, N) − 1.
 * Com LEVEL_GAP = 2,4 isso dá: Nv N+1 do duelista k abre ao vencer o Nv N do duelista k+2
 * (e fica entre os desafios k+2 e k+3 do nível N). O Torneio Infinito abre com todos os
 * duelistas BASE no nível máximo.
 */

export const MAX_LEVEL = 5;
export const LEVEL_GAP = 2.4;

/** Expressões do atlas de retratos (coluna do faces.webp). */
export const MOODS = { neutral: 0, happy: 1, angry: 2, surprised: 3, worried: 4, ashamed: 5 };

/** Bônus da 1ª vitória em cada nível (além do prêmio normal). */
export const LEVEL_FIRST_CLEAR = {
  1: { dpMult: 0, fragments: 0 },
  2: { dpMult: 1, fragments: 0 },
  3: { dpMult: 2, fragments: 1 },
  4: { dpMult: 3, fragments: 2 },
  5: { dpMult: 5, fragments: 3 },
};

/**
 * `theme.types`/`theme.el` = tribo/elemento preferidos; `field` = campo clássico próprio;
 * `aces[nível]` = cartas-assinatura que entram a partir daquele nível (acumulam; id repetido = mais cópias);
 * `relics` = relíquias preferidas quando o nível dá relíquias à IA.
 * Secretos: `secret: true` + `unlock` (condição declarada; ver `conditionMet`).
 */
export const DUELISTS = [
  // ---------------- base (as 13 fases antigas, na mesma ordem) ----------------
  { slug: "mokuba-kaiba", name: "Mokuba Kaiba", title: "Irmão do presidente", color: "#5aa0d8", rank: 1, theme: { types: ["Beast", "Machine"], el: null }, aces: { 5: ["001"] } },
  { slug: "tea-gardner", name: "Téa Gardner", title: "Amiga fiel", color: "#f08fb6", rank: 2, theme: { types: ["Fairy", "Spellcaster"], el: null }, aces: { 4: ["090"], 5: ["002"] } },
  { slug: "joey-wheeler", name: "Joey Wheeler", title: "Duelista da sorte", color: "#e7a33c", rank: 3, theme: { types: ["Warrior", "Beast-Warrior", "Dragon"], el: "Fire" }, aces: { 2: ["015"], 3: ["806"], 4: ["082"], 5: ["742"] } },
  { slug: "weevil-underwood", name: "Weevil Underwood", title: "Campeão regional", color: "#7fbf4a", rank: 4, theme: { types: ["Insect", "Plant"], el: "Earth" }, field: "330", aces: { 3: ["762"], 4: ["057"], 5: ["067"] } },
  { slug: "rex-raptor", name: "Rex Raptor", title: "Domador de dinos", color: "#a8743c", rank: 5, theme: { types: ["Dinosaur", "Dragon"], el: "Earth" }, field: "331", aces: { 2: ["032"], 3: ["079"], 4: ["509"], 5: ["706"] } },
  { slug: "mako-tsunami", name: "Mako Tsunami", title: "Lobo do mar", color: "#3f9fe0", rank: 6, portrait: null, monogram: "M", theme: { types: ["Fish", "Aqua", "Sea Serpent"], el: "Water" }, field: "334", aces: { 3: ["565"], 4: ["718"], 5: ["710"] } },
  { slug: "mai-valentine", name: "Mai Valentine", title: "Rainha das harpias", color: "#c86bd8", rank: 7, theme: { types: ["Winged Beast"], el: "Wind" }, field: "332", aces: { 2: ["062"], 3: ["063"], 4: ["875"], 5: ["386"] } },
  { slug: "espa-roba", name: "Espa Roba", title: "Vidente", color: "#e0d04a", rank: 8, theme: { types: ["Machine", "Thunder"], el: "Thunder" }, aces: { 3: ["754"], 4: ["752"], 5: ["613"] } },
  { slug: "bandit-keith", name: "Bandit Keith", title: "Trapaceiro", color: "#d0473f", rank: 9, theme: { types: ["Machine", "Fiend"], el: "Fire" }, aces: { 3: ["390"], 4: ["743"], 5: ["392"] } },
  { slug: "maximillion-pegasus", name: "Maximillion Pegasus", title: "Criador do jogo", color: "#e8c25a", rank: 10, theme: { types: ["Spellcaster", "Fairy", "Fiend"], el: null }, field: "335", aces: { 2: ["729"], 3: ["727"], 4: ["767"] }, relics: ["eye"] },
  { slug: "seto-kaiba", name: "Seto Kaiba", title: "Mestre dos dragões", color: "#7fd0ff", rank: 11, theme: { types: ["Dragon", "Machine"], el: "Thunder" }, field: "332", aces: { 2: ["001"], 3: ["001"], 4: ["887"], 5: ["380"] }, relics: ["scale"] },
  { slug: "yami-yugi", name: "Yami Yugi", title: "Rei dos jogos", color: "#b06cf0", rank: 12, theme: { types: ["Spellcaster", "Warrior", "Fiend"], el: null }, field: "333", aces: { 2: ["760"], 3: ["811"], 4: ["721"], 5: ["364"] }, relics: ["puzzle"] },
  { slug: "marik-ishtar", name: "Marik Ishtar", title: "Mestre das sombras", color: "#f0a03c", rank: 13, theme: { types: ["Fiend", "Pyro", "Dragon"], el: "Fire" }, field: "335", aces: { 2: ["810"], 3: ["830"], 4: ["867"], 5: ["834"] }, relics: ["rod"] },

  // ---------------- secretos (aparecem como "???" até cumprir `unlock`) ----------------
  { slug: "bonz", name: "Bonz", title: "Guardião do cemitério", color: "#9a8fb0", rank: 3.5, secret: true, theme: { types: ["Zombie"], el: "Dark" }, field: "331", aces: { 2: ["036"], 3: ["368"], 4: ["099"], 5: ["564"] }, unlock: { kind: "stat", path: "stats.kills", target: 150 } },
  { slug: "yugi-muto", name: "Yugi Muto", title: "O garoto do Enigma", color: "#c9a0ff", rank: 4.5, secret: true, theme: { types: ["Warrior", "Beast-Warrior", "Spellcaster"], el: null }, aces: { 1: ["041", "058"], 2: ["038"], 3: ["022"], 4: ["035"], 5: ["811"] }, unlock: { kind: "stat", path: "stats.packsOpened", target: 10 } },
  { slug: "para", name: "Para", title: "Irmão Paradox", color: "#8fd0a0", rank: 5.5, secret: true, theme: { types: ["Rock", "Thunder", "Warrior"], el: "Earth" }, field: "331", aces: { 1: ["366"], 2: ["371"], 3: ["372"], 4: ["373"], 5: ["374"] }, unlock: { kind: "beat", key: "joey-wheeler:2" } },
  { slug: "solomon-muto", name: "Solomon Muto", title: "Avô de Yugi", color: "#c8a060", rank: 6.5, secret: true, theme: { types: ["Spellcaster", "Beast", "Warrior"], el: null }, aces: { 1: ["021"], 2: ["016"], 3: ["041"], 4: ["035"], 5: ["001"] }, unlock: { kind: "dex", target: 150 } },
  { slug: "umbra", name: "Umbra", title: "Duelista mascarado", color: "#7a6aa8", rank: 7.5, secret: true, theme: { types: ["Fiend"], el: "Dark" }, field: "335", aces: { 1: ["220"], 3: ["854"], 5: ["882"] }, unlock: { kind: "stat", path: "bestStreak", target: 10 } },
  { slug: "bakura", name: "Bakura", title: "Garoto do Anel", color: "#a8c0d8", rank: 8.5, secret: true, theme: { types: ["Fiend", "Zombie"], el: "Dark" }, field: "335", aces: { 2: ["804"], 3: ["501"], 4: ["583"], 5: ["812"] }, relics: ["ring"], unlock: { kind: "stat", path: "totalWins", target: 100 } },
  { slug: "arkana", name: "Arkana", title: "Mágico das trevas", color: "#9050c8", rank: 9.5, secret: true, theme: { types: ["Spellcaster"], el: "Dark" }, field: "335", aces: { 1: ["035"], 3: ["865"], 4: ["760"], 5: ["721"] }, unlock: { kind: "cards", ids: ["035", "865"], count: 1, label: "Tenha um Mago Negro" } },
  { slug: "jaden-yuki", name: "Jaden Yuki", title: "Herói da Academia", color: "#e05a3a", rank: 10.5, secret: true, theme: { types: ["Warrior"], el: null }, field: "333", aces: { 1: ["905"], 3: ["915"], 4: ["910"], 5: ["916"] }, unlock: { kind: "beat", key: "maximillion-pegasus:1" } },
  { slug: "alexis-rhodes", name: "Alexis Rhodes", title: "Rainha de Obelisk Blue", color: "#6ab0e8", rank: 11, secret: true, theme: { types: ["Fairy", "Winged Beast"], el: "Light" }, aces: { 1: ["926"], 2: ["062"], 3: ["875"], 4: ["932"], 5: ["933"] }, unlock: { kind: "beat", key: "jaden-yuki:1" } },
  { slug: "odion", name: "Odion", title: "Servo leal", color: "#b08a50", rank: 11.5, secret: true, theme: { types: ["Reptile", "Fairy", "Rock"], el: "Earth" }, spells: 2, traps: 6, aces: { 1: ["860"], 3: ["874"], 5: ["874"] }, unlock: { kind: "beat", key: "seto-kaiba:1" } },
  { slug: "jessie-anderson", name: "Jessie Anderson", title: "Guardião das gemas", color: "#3fc0b0", rank: 12, secret: true, theme: { types: ["Beast"], el: null }, field: "330", aces: { 1: ["918", "919", "923"], 2: ["920", "921"], 3: ["922", "924"], 5: ["925"] }, unlock: { kind: "cards", ids: ["918", "919", "920", "921", "922", "923", "924", "925"], count: 3, label: "Tenha 3 Bestas de Cristal diferentes" } },
  { slug: "ishizu-ishtar", name: "Ishizu Ishtar", title: "Guardiã do Colar", color: "#e0d0a0", rank: 12.5, secret: true, theme: { types: ["Fairy", "Spellcaster"], el: "Light" }, aces: { 1: ["002"], 2: ["824"], 4: ["090"], 5: ["934"] }, relics: ["necklace"], unlock: { kind: "beat", key: "marik-ishtar:1" } },
  { slug: "aster-phoenix", name: "Aster Phoenix", title: "Herói do Destino", color: "#c0c8e0", rank: 13.5, secret: true, theme: { types: ["Warrior"], el: "Dark" }, field: "333", aces: { 1: ["038"], 2: ["794"], 3: ["716"], 4: ["374"], 5: ["903"] }, unlock: { kind: "beat", key: "jaden-yuki:2" } },
  { slug: "akiza-izinski", name: "Akiza Izinski", title: "Rosa Negra", color: "#d0405a", rank: 14, secret: true, theme: { types: ["Plant", "Spellcaster"], el: null }, field: "330", aces: { 1: ["594"], 2: ["638"], 3: ["637"], 4: ["888"], 5: ["708"] }, unlock: { kind: "secrets", target: 5 } },
  { slug: "yami-bakura", name: "Yami Bakura", title: "Espírito do Anel", color: "#6a5a8a", rank: 14.5, secret: true, theme: { types: ["Fiend", "Zombie"], el: "Dark" }, field: "335", aces: { 1: ["812"], 3: ["583"], 4: ["882"], 5: ["360"] }, relics: ["ring"], unlock: { kind: "beat", key: "bakura:2" } },
  { slug: "shay-obsidian", name: "Shay Obsidian", title: "Falcão das sombras", color: "#50607a", rank: 15, secret: true, theme: { types: ["Winged Beast", "Machine"], el: "Dark" }, field: "332", aces: { 1: ["849"], 3: ["742"], 4: ["913"], 5: ["913"] }, relics: ["key"], unlock: { kind: "beat", key: "aster-phoenix:1" } },
  { slug: "yami-marik", name: "Yami Marik", title: "Lado sombrio de Marik", color: "#c04060", rank: 15.5, secret: true, theme: { types: ["Fiend", "Plant", "Aqua"], el: "Dark" }, field: "335", aces: { 1: ["810", "830"], 2: ["867", "868"], 4: ["834"], 5: ["834"] }, relics: ["rod"], unlock: { kind: "level_all", level: 2 } },
  { slug: "vagabond", name: "Vagabond", title: "Andarilho sem nome", color: "#a09070", rank: 16.5, secret: true, theme: { types: [], el: null }, aces: { 3: ["903"], 5: ["904"] }, unlock: { kind: "level_all", level: 3 } },
];

export const DUELIST_BY_SLUG = new Map(DUELISTS.map((d) => [d.slug, d]));
export const BASE_DUELISTS = DUELISTS.filter((d) => !d.secret).sort((a, b) => a.rank - b.rank);
export const SECRET_DUELISTS = DUELISTS.filter((d) => d.secret);
/** Ordem de exibição na campanha (escada). */
export const ROSTER = DUELISTS.slice().sort((a, b) => a.rank - b.rank || (a.secret ? 1 : 0) - (b.secret ? 1 : 0));

const round2 = (x) => Math.round(x * 100) / 100;
const EPS = 1e-6;

export const challengeKey = (slug, level) => `${slug}:${level}`;
export const infiniteKey = (n) => `inf:${n}`;

/** "slug:N" → { slug, level } | "inf:N" → { infinite: N } | null */
export function parseKey(key) {
  if (typeof key !== "string") return null;
  const m = /^([a-z0-9-]+):(\d+)$/.exec(key);
  if (!m) return null;
  const n = Number(m[2]);
  if (m[1] === "inf") return n >= 1 && n <= 100000 ? { infinite: n } : null;
  if (!DUELIST_BY_SLUG.has(m[1]) || n < 1 || n > MAX_LEVEL) return null;
  return { slug: m[1], level: n };
}

export const isValidKey = (key) => parseKey(key) !== null;

/** Topo da escada base (Marik Nv5); o Torneio Infinito N fica em INF_D0 + N. */
export const INF_D0 = round2(Math.max(...BASE_DUELISTS.map((d) => d.rank)) + LEVEL_GAP * (MAX_LEVEL - 1));

export function difficultyOf(key) {
  const p = typeof key === "string" ? parseKey(key) : key;
  if (!p) return 0;
  if (p.infinite) return round2(INF_D0 + p.infinite);
  return round2(DUELIST_BY_SLUG.get(p.slug).rank + LEVEL_GAP * (p.level - 1));
}

/** Rival do Torneio Infinito N: os duelistas base se revezam (nível máximo + bônus da curva). */
export function infiniteDuelist(n) {
  return BASE_DUELISTS[(n - 1) % BASE_DUELISTS.length];
}

/** Todos os desafios de duelistas (sem o Infinito), em ordem de dificuldade. */
export const LADDER = DUELISTS.flatMap((d) => Array.from({ length: MAX_LEVEL }, (_, i) => challengeKey(d.slug, i + 1)))
  .map((key) => ({ key, d: difficultyOf(key), secret: DUELIST_BY_SLUG.get(parseKey(key).slug).secret === true }))
  .sort((a, b) => a.d - b.d || (a.secret ? 1 : 0) - (b.secret ? 1 : 0));
export const BASE_LADDER = LADDER.filter((c) => !c.secret);

// ==================== curva de dificuldade ====================

/** Pontos d = 1..13: janela de poder (ATK+HP) e prêmio das 13 fases antigas. */
const CURVE = [
  { minP: 450, maxP: 1100, reward: 45 },
  { minP: 850, maxP: 1550, reward: 65 },
  { minP: 1200, maxP: 2100, reward: 85 },
  { minP: 1500, maxP: 2500, reward: 110 },
  { minP: 1600, maxP: 2850, reward: 130 },
  { minP: 1900, maxP: 3150, reward: 160 },
  { minP: 2200, maxP: 3500, reward: 195 },
  { minP: 2500, maxP: 3850, reward: 235 },
  { minP: 2800, maxP: 4200, reward: 280 },
  { minP: 3100, maxP: 4700, reward: 340 },
  { minP: 3500, maxP: 5600, reward: 420 },
  { minP: 3800, maxP: 6200, reward: 520 },
  { minP: 4200, maxP: 9999, reward: 650 },
];
const lerp = (a, b, t) => a + (b - a) * t;
function curveAt(d, field) {
  const x = Math.max(1, Math.min(CURVE.length, d)) - 1;
  const i = Math.floor(x);
  const t = x - i;
  const a = CURVE[i][field];
  const b = CURVE[Math.min(CURVE.length - 1, i + 1)][field];
  return lerp(a, b, t);
}

/** Janela de poder dos monstros do deck rival. Acima de 13 o teto some e o piso para em 4500. */
export function powerWindow(d) {
  if (d <= 13) return { minP: Math.round(curveAt(d, "minP")), maxP: Math.round(curveAt(d, "maxP")) };
  return { minP: Math.round(4200 + 300 * Math.min(1, d - 13)), maxP: 99999 };
}

/** Prêmio de vitória (DP): as fases antigas até 13; depois +140 por ponto de dificuldade (como o Infinito antigo). */
export function rewardFor(d) {
  const r = d <= 13 ? curveAt(d, "reward") : 650 + 140 * (d - 13);
  return Math.round(r / 5) * 5;
}

/**
 * Bônus plano de ATK/HP em todo monstro da IA, por dificuldade: pontos [d, bônus] interpolados
 * (depois do último ponto segue a última inclinação). Calibrado por `node sim/tune_ladder.mjs`:
 * o deck do jogador virtual no momento em que o desafio abre deve vencer ~70%.
 */
export const BONUS_CURVE = [[1, 0], [1.5, 70], [3.2, 70], [4.1, 110], [5.4, 290], [6.5, 490], [7.8, 520], [8.8, 890], [10, 970], [11.1, 1080], [12.3, 1120], [13.5, 1570], [14.7, 1980], [15.9, 2420], [17.1, 2730], [18.4, 2890], [19.5, 3160], [20.8, 3280], [21.8, 3400], [23.1, 3790], [24.4, 4090], [25.6, 4250], [42.6, 7660]];
/**
 * Ajuste fino por desafio (somado ao bônus da curva): corrige a força desigual dos temas
 * (ex. Harpias × Dragões). Gerado por `node sim/tune_ladder.mjs --residual`, limitado a ±900.
 */
export const CHALLENGE_TUNE = {
  "mokuba-kaiba:1": 100, "mokuba-kaiba:2": -100, "weevil-underwood:1": -100, "joey-wheeler:2": -250, "para:1": 350, "bonz:2": 150,
  "mako-tsunami:1": -100, "weevil-underwood:2": 200, "solomon-muto:1": 200, "tea-gardner:3": 100, "mai-valentine:1": 100, "rex-raptor:2": 300,
  "umbra:1": 200, "para:2": 100, "espa-roba:1": -450, "bakura:1": 900, "weevil-underwood:3": -100, "solomon-muto:2": -250,
  "bandit-keith:1": -100, "tea-gardner:4": -100, "yugi-muto:3": -200, "mai-valentine:2": -100, "rex-raptor:3": 100, "umbra:2": -150,
  "joey-wheeler:4": -350, "para:3": -100, "jaden-yuki:1": 100, "mokuba-kaiba:5": -150, "mako-tsunami:3": -100, "bakura:2": 900,
  "seto-kaiba:1": -200, "solomon-muto:3": -350, "bandit-keith:2": -100, "odion:1": 350, "tea-gardner:5": -200, "mai-valentine:3": -150,
  "rex-raptor:4": -200, "maximillion-pegasus:2": -300, "ishizu-ishtar:1": 200, "joey-wheeler:5": -250, "para:4": -750, "espa-roba:3": -250,
  "jaden-yuki:2": -400, "marik-ishtar:1": -150, "bakura:3": 900, "seto-kaiba:2": -650, "alexis-rhodes:2": -550, "weevil-underwood:5": 150,
  "solomon-muto:4": -150, "bandit-keith:3": -450, "odion:2": 550, "akiza-izinski:1": 300, "yugi-muto:5": 200, "arkana:3": 350,
  "yami-yugi:2": 150, "jessie-anderson:2": 400, "yami-bakura:1": 900, "rex-raptor:5": 100, "umbra:4": 900, "maximillion-pegasus:3": 350,
  "ishizu-ishtar:2": -200, "shay-obsidian:1": 450, "para:5": -450, "espa-roba:4": -900, "jaden-yuki:3": -250, "marik-ishtar:2": -450,
  "yami-marik:1": 250, "mako-tsunami:5": -200, "bakura:4": 700, "seto-kaiba:3": 300, "alexis-rhodes:3": -250, "aster-phoenix:2": 350,
  "solomon-muto:5": 200, "bandit-keith:4": 100, "odion:3": 200, "akiza-izinski:2": 100, "vagabond:1": 300, "mai-valentine:5": -450,
  "arkana:4": 650, "yami-bakura:2": 550, "umbra:5": 100, "ishizu-ishtar:3": -150, "shay-obsidian:2": 200, "espa-roba:5": 250,
  "jaden-yuki:4": -300, "marik-ishtar:3": -350, "yami-marik:2": 600, "bakura:5": 100, "seto-kaiba:4": -650, "alexis-rhodes:4": -300,
  "aster-phoenix:3": 350, "bandit-keith:5": 400, "odion:4": 250, "vagabond:2": -200, "arkana:5": -100, "yami-yugi:4": 150,
  "jessie-anderson:4": -100, "yami-bakura:3": 200, "maximillion-pegasus:5": -200, "ishizu-ishtar:4": 300, "shay-obsidian:3": 150, "jaden-yuki:5": -550,
  "yami-marik:3": 300, "seto-kaiba:5": -350, "alexis-rhodes:5": -200, "aster-phoenix:4": 250, "akiza-izinski:4": 300, "vagabond:3": -800,
  "yami-yugi:5": 350, "yami-bakura:4": 800, "ishizu-ishtar:5": -800, "marik-ishtar:5": -400, "yami-marik:4": 550, "aster-phoenix:5": 850,
  "akiza-izinski:5": 150, "vagabond:4": -750, "yami-bakura:5": 300, "shay-obsidian:5": -100, "vagabond:5": -300,
};
export function statBonusFor(d) {
  const c = BONUS_CURVE;
  if (d <= c[0][0]) return c[0][1];
  for (let i = 1; i < c.length; i++) {
    if (d <= c[i][0]) return Math.round(lerp(c[i - 1][1], c[i][1], (d - c[i - 1][0]) / (c[i][0] - c[i - 1][0])) / 5) * 5;
  }
  const [a, b] = [c[c.length - 2], c[c.length - 1]];
  return Math.round((b[1] + ((b[1] - a[1]) / (b[0] - a[0])) * (d - b[0])) / 5) * 5;
}

/** Equipamentos da IA: 1 a cada 4 pontos até 13; depois 2 + 1 a cada 3 pontos (até 9). */
export function gearCountFor(d) {
  return d <= 13 ? Math.floor(d / 4) : Math.min(9, 2 + Math.floor((d - 13) / 3));
}

/** Relíquias da IA: no máximo nível − 2 (Nv3 = 1, Nv5 = 3) e pela dificuldade (1 a partir de 15, 2 de 21, 3 de 28). */
export function relicPlanFor(d, level) {
  const byD = d >= 28 ? 3 : d >= 21 ? 2 : d >= 15 ? 1 : 0;
  return { count: Math.max(0, Math.min(level - 2, byD)), level: Math.min(3, d >= 33 ? 3 : d >= 23 ? 2 : 1) };
}

/** Nível do campo da IA: sobe a cada 2 níveis do duelista e +1 a cada 10 pontos acima do topo da escada. */
export function fieldLevelFor(d, level) {
  return Math.min(10, 1 + Math.floor((level - 1) / 2) + (d > INF_D0 ? Math.floor((d - INF_D0) / 10) : 0));
}

/** Fragmentos do Milênio por vitória: 1 a partir de d > 13, +1 a cada 5 pontos (o plano antigo do Infinito). */
export function fragmentsForD(d) {
  return d > 13 + EPS ? 1 + Math.floor((d - 13) / 5) : 0;
}

/**
 * Tudo que o motor/cardData precisam para montar o rival de um desafio (sem cartas: só regras).
 * Aceita a chave ou um número antigo de fase (compatível com saves e simulações antigas).
 */
export function challengeConfig(input) {
  const key = typeof input === "number" ? legacyWaveToKey(input) : input;
  const p = parseKey(key) || parseKey(challengeKey(BASE_DUELISTS[0].slug, 1));
  const realKey = p.infinite ? infiniteKey(p.infinite) : challengeKey(p.slug, p.level);
  const d = difficultyOf(p);
  const duelist = p.infinite ? infiniteDuelist(p.infinite) : DUELIST_BY_SLUG.get(p.slug);
  const level = p.infinite ? MAX_LEVEL : p.level;
  const aces = [];
  for (const [lv, ids] of Object.entries(duelist.aces || {})) if (Number(lv) <= level) aces.push(...ids);
  const tune = p.infinite ? 0 : CHALLENGE_TUNE[realKey] || 0;
  return {
    key: realKey,
    d,
    level,
    infinite: p.infinite || 0,
    duelist,
    ...powerWindow(d),
    prefTypes: duelist.theme?.types || [],
    prefEl: duelist.theme?.el || null,
    spells: duelist.spells ?? 3,
    traps: duelist.traps ?? 2,
    aces,
    field: duelist.field || null,
    fieldLevel: fieldLevelFor(d, level),
    autoField: level >= 2, // sem campo próprio: a partir do Nv2 usa o clássico que mais combina
    relicPlan: relicPlanFor(d, level),
    relicPrefs: duelist.relics || [],
    gearCount: gearCountFor(d),
    statBonus: Math.max(0, statBonusFor(d) + tune),
    reward: rewardFor(d),
    seed: hashKey(realKey),
  };
}

function hashKey(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Nome/rótulo de um desafio para a UI e o registro. */
export function challengeInfo(key) {
  const p = parseKey(key) || { slug: BASE_DUELISTS[0].slug, level: 1 };
  const d = p.infinite ? infiniteDuelist(p.infinite) : DUELIST_BY_SLUG.get(p.slug);
  const realKey = p.infinite ? infiniteKey(p.infinite) : challengeKey(p.slug, p.level);
  const diff = difficultyOf(p);
  return {
    key: realKey,
    slug: d.slug,
    portrait: d.portrait === null ? null : d.portrait || d.slug,
    monogram: d.monogram || d.name[0],
    name: d.name,
    title: p.infinite ? `Torneio Infinito ${p.infinite}` : d.title,
    color: p.infinite ? "#ffcf4a" : d.color,
    level: p.infinite ? MAX_LEVEL : p.level,
    infinite: p.infinite || 0,
    secret: d.secret === true,
    label: p.infinite ? `Torneio ${p.infinite}` : `Nv ${p.level}`,
    d: diff,
    reward: rewardFor(diff),
  };
}

// ==================== progresso (puro: lê o save) ====================

const beatenOf = (save) => save?.beaten || {};

export function isBeaten(save, key) {
  return Boolean(beatenOf(save)[key]);
}

/** Maior nível vencido de um duelista (0 = nenhum). */
export function levelOf(save, slug) {
  let lv = 0;
  for (let n = 1; n <= MAX_LEVEL; n++) if (isBeaten(save, challengeKey(slug, n))) lv = n;
  return lv;
}

/** Maior dificuldade já vencida (0 = nenhuma). */
export function maxBeatenD(save) {
  let best = 0;
  for (const key of Object.keys(beatenOf(save))) best = Math.max(best, difficultyOf(key));
  return best;
}

export function isRevealed(save, slug) {
  const d = DUELIST_BY_SLUG.get(slug);
  return Boolean(d && (!d.secret || save?.revealed?.[slug]));
}

/** Duelistas base no nível ≥ N. */
export function baseAtLevel(save, level) {
  return BASE_DUELISTS.filter((d) => levelOf(save, d.slug) >= level).length;
}

export function revealedSecrets(save) {
  return SECRET_DUELISTS.filter((d) => save?.revealed?.[d.slug]).length;
}

export function infiniteUnlocked(save) {
  return baseAtLevel(save, MAX_LEVEL) === BASE_DUELISTS.length;
}

/** Maior Torneio Infinito vencido. */
export function infiniteBest(save) {
  let n = 0;
  for (const key of Object.keys(beatenOf(save))) {
    const p = parseKey(key);
    if (p?.infinite) n = Math.max(n, p.infinite);
  }
  return n;
}

/** O desafio está aberto para o jogador? */
export function isOpen(save, key) {
  const p = parseKey(key);
  if (!p) return false;
  if (p.infinite) return infiniteUnlocked(save) && (p.infinite === 1 || isBeaten(save, infiniteKey(p.infinite - 1)));
  if (!isRevealed(save, p.slug)) return false;
  if (p.level > 1 && !isBeaten(save, challengeKey(p.slug, p.level - 1))) return false;
  return maxBeatenD(save) + EPS >= difficultyOf(p) - 1;
}

/** Desafios abertos e ainda não vencidos, do mais fácil ao mais difícil. */
export function frontier(save) {
  const out = LADDER.filter((c) => !isBeaten(save, c.key) && isOpen(save, c.key)).map((c) => c.key);
  if (infiniteUnlocked(save)) out.push(infiniteKey(infiniteBest(save) + 1));
  return out;
}

/** Próximo desafio "da escada" (o mais fácil aberto ainda não vencido) ou null. */
export function nextChallenge(save) {
  return frontier(save)[0] || null;
}

/** Exemplo de desafio que libera `key` pela regra de dificuldade (para a dica da UI). */
export function gateExample(key) {
  const need = difficultyOf(key) - 1;
  return BASE_LADDER.find((c) => c.d + EPS >= need)?.key || null;
}

/**
 * Condições de desbloqueio dos secretos (declarativas):
 *   { kind: "beat", key }               vencer um desafio
 *   { kind: "level_all", level }        todos os duelistas base no nível ≥ N
 *   { kind: "secrets", target }         N secretos revelados
 *   { kind: "stat", path, target }      contador do save (totalWins, bestStreak, stats.kills…)
 *   { kind: "dex", target }             cartas diferentes no Fichário
 *   { kind: "cards", ids, count }       possuir `count` cartas diferentes da lista
 */
export function conditionProgress(cond, save) {
  if (!cond) return { have: 1, need: 1 };
  switch (cond.kind) {
    case "beat":
      return { have: isBeaten(save, cond.key) ? 1 : 0, need: 1 };
    case "level_all":
      return { have: baseAtLevel(save, cond.level), need: BASE_DUELISTS.length };
    case "secrets":
      return { have: revealedSecrets(save), need: cond.target };
    case "stat": {
      const v = cond.path.split(".").reduce((o, k) => (o && typeof o === "object" ? o[k] : undefined), save);
      return { have: Number.isFinite(Number(v)) ? Number(v) : 0, need: cond.target };
    }
    case "dex":
      return { have: Object.keys(save?.collection || {}).filter((id) => save.collection[id] > 0).length, need: cond.target };
    case "cards":
      return { have: cond.ids.filter((id) => (save?.collection?.[id] || 0) > 0).length, need: cond.count || cond.ids.length };
    default:
      return { have: 0, need: 1 };
  }
}

export function conditionMet(cond, save) {
  const p = conditionProgress(cond, save);
  return p.have >= p.need;
}

const STAT_LABEL = { "stats.kills": "Destrua {n} monstros", totalWins: "Vença {n} duelos", bestStreak: "Faça uma sequência de {n} vitórias", "stats.packsOpened": "Abra {n} boosters" };

/** Texto da condição (dica do "???"), com progresso. */
export function conditionText(cond, save) {
  const p = conditionProgress(cond, save);
  const prog = p.need > 1 ? ` (${Math.min(p.have, p.need)}/${p.need})` : "";
  switch (cond?.kind) {
    case "beat": {
      const i = challengeInfo(cond.key);
      const who = isRevealed(save, i.slug) ? i.name : "um duelista secreto";
      return `Vença ${who} no ${i.label}`;
    }
    case "level_all":
      return `Todos os duelistas base no Nv ${cond.level}${prog}`;
    case "secrets":
      return `Revele ${cond.target} duelistas secretos${prog}`;
    case "stat":
      return `${(STAT_LABEL[cond.path] || "Alcance {n}").replace("{n}", cond.target.toLocaleString("pt-BR"))}${prog}`;
    case "dex":
      return `Tenha ${cond.target} cartas no Fichário${prog}`;
    case "cards":
      return `${cond.label || "Tenha as cartas certas"}${prog}`;
    default:
      return "Condição secreta";
  }
}

/** Secretos cuja condição já foi cumprida mas ainda não revelados. */
export function pendingReveals(save) {
  return SECRET_DUELISTS.filter((d) => !save?.revealed?.[d.slug] && conditionMet(d.unlock, save)).map((d) => d.slug);
}

// ==================== migração das fases antigas ====================

/**
 * Fase antiga (1..13 = duelistas base, 14+ = Torneio Infinito N−13) → desafio equivalente.
 * Infinito antigo N tinha a dificuldade 13 + N: vira o desafio base de maior d ≤ 13 + N, ou o Infinito novo.
 */
export function legacyWaveToKey(wave) {
  const w = Math.max(1, Math.floor(Number(wave)) || 1);
  if (w <= BASE_DUELISTS.length) return challengeKey(BASE_DUELISTS[w - 1].slug, 1);
  const n = Math.floor(w - INF_D0 + EPS);
  if (n >= 1) return infiniteKey(n);
  const cands = BASE_LADDER.filter((c) => c.d <= w + EPS);
  return cands[cands.length - 1].key;
}

/**
 * Save antigo (maxUnlockedWave/currentWave/waveRecord) → { beaten, current, record }.
 * Fases 1..13 vencidas viram o Nv1 dos duelistas base; progresso no Infinito antigo (dificuldade 13+N)
 * marca vencidos todos os desafios base de d ≤ 13+N (mesma dificuldade) e os Infinitos novos equivalentes,
 * para não perder slots de relíquia.
 */
export function migrateLegacyProgress(parsed) {
  const maxUnlocked = Math.max(1, Math.floor(Number(parsed?.maxUnlockedWave)) || 1);
  const won = maxUnlocked - 1; // dificuldade antiga já vencida
  const beaten = {};
  const stamp = 1;
  if (won <= BASE_DUELISTS.length) {
    for (let k = 0; k < won; k++) beaten[challengeKey(BASE_DUELISTS[k].slug, 1)] = stamp;
  } else {
    for (const c of BASE_LADDER) if (c.d <= won + EPS) beaten[c.key] = stamp;
    const inf = Math.floor(won - INF_D0 + EPS);
    for (let n = 1; n <= inf; n++) beaten[infiniteKey(n)] = stamp;
  }
  const record = {};
  const rawRec = parsed?.waveRecord && typeof parsed.waveRecord === "object" ? parsed.waveRecord : {};
  for (const [w, v] of Object.entries(rawRec)) {
    const key = legacyWaveToKey(Number(w));
    if (!v || typeof v !== "object") continue;
    const cur = (record[key] ||= { w: 0, l: 0, recent: [] });
    cur.w += Math.max(0, Math.floor(Number(v.w)) || 0);
    cur.l += Math.max(0, Math.floor(Number(v.l)) || 0);
    cur.recent = [...cur.recent, ...(Array.isArray(v.recent) ? v.recent : [])].filter((x) => x === 0 || x === 1).slice(-10);
  }
  const current = legacyWaveToKey(Math.min(maxUnlocked, Math.max(1, Math.floor(Number(parsed?.currentWave)) || 1)));
  return { beaten, current, record };
}
