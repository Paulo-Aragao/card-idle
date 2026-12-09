/**
 * Relíquias do Milênio — fonte única de verdade (declarativo, como effectsData.js).
 * Ficam FORA do deck (até 3 slots), já começam ativas e mudam regras do duelo.
 * O motor só consulta `relicLevel(side, id)` e `relicValue(id, level)` nos ganchos:
 *   statMods (puzzle) · beforeTrap (eye) · strike (ring, rod) · summon (scale) · mill (key) · beforeDraw (necklace)
 */

export const RELICS = {
  puzzle: {
    id: "puzzle",
    name: "Enigma do Milênio",
    icon: "🔺",
    color: "#ffcf4a",
    values: [60, 80, 100],
    desc: (v) => `Com 2 ou mais elementos diferentes em campo, seus monstros ganham +${v} ATK por elemento (máx. 3).`,
    short: (v) => `+${v} ATK por elemento`,
    combo: "Decks arco-íris (contrário da sinergia de tipo).",
    source: "Vença Yami Yugi (Fase 12) pela 1ª vez.",
  },
  eye: {
    id: "eye",
    name: "Olho do Milênio",
    icon: "👁️",
    color: "#e8c25a",
    values: [1, 2, 3],
    desc: (v) => `${v === 1 ? "A primeira magia ou armadilha" : `As ${v} primeiras magias ou armadilhas`} do rival em cada duelo ${v === 1 ? "é anulada" : "são anuladas"}.`,
    short: (v) => `anula ${v} magia(s)/armadilha(s)`,
    combo: "Decks frágeis e de poucos monstros.",
    source: "Vença Maximillion Pegasus (Fase 10) pela 1ª vez.",
  },
  ring: {
    id: "ring",
    name: "Anel do Milênio",
    icon: "⭕",
    color: "#c0a060",
    values: [7, 11, 15],
    desc: (v) => `Seus golpes contra o monstro rival mais forte em campo causam +${v}% de dano.`,
    short: (v) => `+${v}% no mais forte`,
    combo: "Perfurante, Toque Mortífero, caçadores de chefes.",
    source: "Vença o Torneio Infinito 3.",
  },
  rod: {
    id: "rod",
    name: "Cetro do Milênio",
    icon: "🪄",
    color: "#f0a03c",
    values: [10, 14, 18],
    desc: (v) => `Escala no duelo: cada inimigo destruído em combate dá +${v} ATK permanente a TODOS os seus monstros (os que estão e os que vierem).`,
    short: (v) => `+${v} ATK por abate (acumula)`,
    combo: "Sobrevida, Fúria e monstros de HP alto.",
    source: "Vença Marik Ishtar (Fase 13) pela 1ª vez.",
  },
  scale: {
    id: "scale",
    name: "Balança do Milênio",
    icon: "⚖️",
    color: "#7fd0ff",
    values: [100, 150, 200],
    desc: (v) => `Se o seu deck tem menos cartas que o do rival, cada monstro seu entra com +${v} HP.`,
    short: (v) => `+${v} HP em desvantagem`,
    combo: "Recuperar duelos difíceis (anti-snowball).",
    source: "Vença Seto Kaiba (Fase 11) pela 1ª vez.",
  },
  key: {
    id: "key",
    name: "Chave do Milênio",
    icon: "🗝️",
    color: "#d8b860",
    values: [100, 150, 200],
    desc: (v) => `Toda vez que você descarta cartas do deck rival (ataque direto, Perfurante, magias), todos os seus monstros em campo ganham +${v} ATK por carta.`,
    short: (v) => `+${v} ATK/carta descartada`,
    combo: "Perfurante, Ataque Direto, Pot of Greed.",
    source: "Vença o Torneio Infinito 6.",
  },
  necklace: {
    id: "necklace",
    name: "Colar do Milênio",
    icon: "📿",
    color: "#b0e0a0",
    values: [4, 6, 8],
    desc: (v) => `Ao comprar para uma zona com rival, se o topo é um monstro sem vantagem, olha as ${v} cartas do topo e traz um monstro de força parecida com vantagem elemental sobre o rival.`,
    short: (v) => `prevê ${v} cartas`,
    combo: "Decks de elementos mistos.",
    source: "Vença o Torneio Infinito 10.",
  },
};

export const RELIC_ORDER = ["puzzle", "eye", "ring", "rod", "scale", "key", "necklace"];
export const RELIC_MAX_LEVEL = 3;

/** Primeira vitória contra estes duelistas (fase) concede a relíquia. Torneio Infinito N = fase 13 + N. */
export const RELIC_REWARDS = { 10: "eye", 11: "scale", 12: "puzzle", 13: "rod", 16: "ring", 19: "key", 23: "necklace" };

/** Slots liberados pela maior fase vencida (Pegasus, Marik, Torneio Infinito 10). */
export function relicSlotsFor(maxWaveWon) {
  return maxWaveWon >= 23 ? 3 : maxWaveWon >= 13 ? 2 : maxWaveWon >= 10 ? 1 : 0;
}

/** Custo para subir para o próximo nível: Fragmentos do Milênio + Pó estelar. */
export const RELIC_UPGRADE = { 2: { fragments: 5, dust: 300 }, 3: { fragments: 12, dust: 800 } };

/** Fragmentos por vitória no Torneio Infinito N. */
export function fragmentsForWin(wave, campaignLength = 13) {
  const extra = wave - campaignLength;
  return extra > 0 ? 1 + Math.floor(extra / 5) : 0;
}

export function relicValue(id, level) {
  const r = RELICS[id];
  if (!r || level < 1) return 0;
  return r.values[Math.min(RELIC_MAX_LEVEL, level) - 1];
}
