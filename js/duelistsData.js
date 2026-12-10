/**
 * Duelistas e NÍVEIS — fonte única declarativa (sem DOM; os números vêm de data/ladder.json).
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

import { DATA } from "./dataStore.js";

/** Tudo que é número/lista da escada vive em `data/ladder.json` (duelistas, curva, bônus, ajuste fino por desafio). */
export const MAX_LEVEL = DATA.ladder.maxLevel;
export const LEVEL_GAP = DATA.ladder.levelGap;

/** Expressões do atlas de retratos (coluna do faces.webp). */
export const MOODS = DATA.ladder.moods;

/** Bônus da 1ª vitória em cada nível (além do prêmio normal). */
export const LEVEL_FIRST_CLEAR = DATA.ladder.levelFirstClear;

/**
 * `theme.types`/`theme.el` = tribo/elemento preferidos; `field` = campo clássico próprio;
 * `aces[nível]` = cartas-assinatura que entram a partir daquele nível (acumulam; id repetido = mais cópias);
 * `relics` = relíquias preferidas quando o nível dá relíquias à IA.
 * Secretos: `secret: true` + `unlock` (condição declarada; ver `conditionMet`).
 */
export const DUELISTS = DATA.ladder.duelists;

/**
 * Duelistas que SAÍRAM do jogo (elenco só Duel Monsters; antes eram de GX/5Ds/etc.) → rank antigo.
 * Só a migração usa: desafio atual apontando para um deles cai no desafio aberto de dificuldade mais próxima;
 * vitórias/registros/revelações deles são descartados (DP, cartas, relíquias e fragmentos ficam).
 */
export const REMOVED_DUELISTS = DATA.ladder.removedDuelists;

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
const CURVE = DATA.ladder.curve;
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
export const BONUS_CURVE = DATA.ladder.bonusCurve;
/**
 * Ajuste fino por desafio (somado ao bônus da curva): corrige a força desigual dos temas
 * (ex. Harpias × Dragões). Gerado por `node sim/tune_ladder.mjs --residual`, limitado a ±900.
 */
export const CHALLENGE_TUNE = DATA.ladder.challengeTune;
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

/** Nível do campo da IA: sobe a cada 2 níveis do duelista e +1 a cada 10 pontos acima do topo da escada (máx. Nv5). */
export function fieldLevelFor(d, level) {
  return Math.min(5, 1 + Math.floor((level - 1) / 2) + (d > INF_D0 ? Math.floor((d - INF_D0) / 10) : 0));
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
  // Nível 2+ de um duelista: basta vencer o nível anterior DELE (a parede é o próprio duelista).
  if (p.level > 1) return isBeaten(save, challengeKey(p.slug, p.level - 1));
  // Nível 1: a corrente da escada (vencer algo de dificuldade parecida).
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

/** Dificuldade que uma chave de duelista REMOVIDO tinha (migração), ou null. */
export function removedKeyDifficulty(key) {
  const m = typeof key === "string" ? /^([a-z0-9-]+):(\d+)$/.exec(key) : null;
  if (!m || REMOVED_DUELISTS[m[1]] == null) return null;
  const lv = Math.max(1, Math.min(MAX_LEVEL, Number(m[2])));
  return round2(REMOVED_DUELISTS[m[1]] + LEVEL_GAP * (lv - 1));
}

/**
 * Desafio aberto de dificuldade mais próxima de `d` (prefere o mais difícil que ainda seja ≤ d, depois o mais perto).
 * Usado quando o desafio salvo deixou de existir. Sem nada aberto: o 1º da escada.
 */
export function nearestOpenChallenge(save, d) {
  const open = LADDER.filter((c) => isOpen(save, c.key));
  if (!open.length) return challengeKey(BASE_DUELISTS[0].slug, 1);
  const below = open.filter((c) => c.d <= d + EPS);
  if (below.length) return below[below.length - 1].key;
  return open.reduce((best, c) => (Math.abs(c.d - d) < Math.abs(best.d - d) ? c : best)).key;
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
