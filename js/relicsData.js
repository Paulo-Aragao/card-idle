/**
 * Relíquias do Milênio — fonte única de verdade (declarativo, como effectsData.js).
 * Ficam FORA do deck (até 3 slots), já começam ativas e mudam regras do duelo.
 * O motor só consulta `relicLevel(side, id)` e `relicValue(id, level)` nos ganchos:
 *   statMods (puzzle) · beforeTrap (eye) · strike (ring, rod) · summon (scale) · mill (key) · beforeDraw (necklace)
 */

import { DATA } from "./dataStore.js";

const RELIC_TEXT = {
  puzzle: {
    desc: (v) => `Com 2 ou mais elementos diferentes em campo, seus monstros ganham +${v} ATK por elemento (máx. 3).`,
    short: (v) => `+${v} ATK por elemento`,
  },
  eye: {
    desc: (v) => `${v === 1 ? "A primeira magia ou armadilha" : `As ${v} primeiras magias ou armadilhas`} do rival em cada duelo ${v === 1 ? "é anulada" : "são anuladas"}.`,
    short: (v) => `anula ${v} magia(s)/armadilha(s)`,
  },
  ring: {
    desc: (v) => `Seus golpes contra o monstro rival mais forte em campo causam +${v}% de dano.`,
    short: (v) => `+${v}% no mais forte`,
  },
  rod: {
    desc: (v) => `Escala no duelo: cada inimigo destruído em combate dá +${v} ATK permanente a TODOS os seus monstros (os que estão e os que vierem).`,
    short: (v) => `+${v} ATK por abate (acumula)`,
  },
  scale: {
    desc: (v) => `Se o seu deck tem menos cartas que o do rival, cada monstro seu entra com +${v} HP.`,
    short: (v) => `+${v} HP em desvantagem`,
  },
  key: {
    desc: (v) => `Toda vez que você descarta cartas do deck rival (ataque direto, Perfurante, magias), todos os seus monstros em campo ganham +${v} ATK por carta.`,
    short: (v) => `+${v} ATK/carta descartada`,
  },
  necklace: {
    desc: (v) => `Ao comprar para uma zona com rival, se o topo é um monstro sem vantagem, olha as ${v} cartas do topo e traz um monstro de força parecida com vantagem elemental sobre o rival.`,
    short: (v) => `prevê ${v} cartas`,
  },
};

/** Nome, ícone, cor, valores por nível, combo e origem: `data/relics.json` → relics (os textos com valor ficam aqui). */
export const RELICS = Object.fromEntries(Object.entries(DATA.relics.relics).map(([k, r]) => [k, { ...r, ...RELIC_TEXT[k] }]));

export const RELIC_ORDER = DATA.relics.order;
export const RELIC_MAX_LEVEL = DATA.relics.maxLevel;

/**
 * 1ª vitória nestes desafios (`slug:nível`, ver duelistsData.js) concede a relíquia.
 * Os 4 primeiros são os mesmos duelistas de antes (Nv1); Anel/Chave/Colar, que vinham do Torneio Infinito
 * 3/6/10 (dificuldade 16/19/23), agora vêm de níveis altos com a mesma dificuldade.
 */
export const RELIC_REWARDS = DATA.relics.rewards;

/** Cada slot abre ao vencer um desafio: Pegasus Nv1, Marik Nv1, Marik Nv5. */
export const RELIC_SLOT_KEYS = DATA.relics.slotKeys;
export const RELIC_SLOT_LABELS = DATA.relics.slotLabels;

/** Slots liberados pelos desafios vencidos (`beaten` = { chave: timestamp }). */
export function relicSlotsFor(beaten = {}) {
  return RELIC_SLOT_KEYS.filter((k) => beaten?.[k]).length;
}

/** Custo para subir para o próximo nível: Fragmentos do Milênio + DP. */
export const RELIC_UPGRADE = DATA.relics.upgrade;

/**
 * Fragmentos por vitória num desafio de dificuldade `d` (duelistsData.difficultyOf): 1 acima de 13
 * (onde começava o Torneio Infinito antigo) e +1 a cada 5 pontos. A 1ª vitória dos Nv3–5 dá um bônus extra
 * (LEVEL_FIRST_CLEAR em duelistsData.js).
 */
export function fragmentsForWin(d) {
  return d > 13 + 1e-6 ? 1 + Math.floor((d - 13) / 5) : 0;
}

export function relicValue(id, level) {
  const r = RELICS[id];
  if (!r || level < 1) return 0;
  return r.values[Math.min(RELIC_MAX_LEVEL, level) - 1];
}
