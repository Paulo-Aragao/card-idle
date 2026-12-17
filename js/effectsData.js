/**
 * SISTEMA DE EFEITOS BASE (KEYWORDS)
 * ----------------------------------------------------------------------------
 * Edite `data/effects.json` ({ "114": [{ "type": "piercing", "value": 1 }] }) para adicionar ou trocar efeitos em
 * qualquer uma das 900 cartas (usando o tsc_id de 3 dígitos, ex.: "001".."900").
 *
 * FORMATOS DISPONÍVEIS:
 *   { type: "piercing", value: 1 }                  // 🗡️ Perfurante X: ao abater inimigo, descarta X cartas do deck rival
 *   { type: "deathtouch" }                          // ☠️ Toque Mortífero: ao causar dano em combate, destrói o alvo
 *   { type: "sturdy" }                              // 🛡️ Sobrevida: sobrevive a golpe letal com 1 HP (se HP > 1)
 *   { type: "reflect", value: 100 }                 // 🪞 Reflexo X%: devolve X% do dano sofrido ao atacante
 *   { type: "fury", value: 300, trigger: "turn" }   // 🔥 Fúria +X: ganha +X ATK por turno ("turn") ou por abate ("kill")
 *   { type: "lifesteal", value: 50 }                // 🩸 Dreno X%: cura X% do dano causado no próprio HP
 *   { type: "recruit", monsterType: "Fiend" }       // 📣 Recrutar: ao morrer, puxa o monstro mais forte desse Tipo do deck pro próximo turno
 *   { type: "first_strike" }                        // ⚡ Primeiro Golpe: sempre golpeia antes de receber dano
 *   { type: "rescue", monsterType: "Any", hp: 100 }  // 🚑 Resgate Qualquer: o mais forte de QUALQUER Tipo (Cemitério próprio ou inimigo); hp = % do HP ao voltar
 *   { type: "rescue", monsterType: "Zombie" }       // 🚑 Resgate X: ao morrer, revive do Cemitério o mais forte do Tipo X (sem Resgate) com 1 HP
 *   { type: "direct_strike", value: 2 }             // 👻 Ataque Direto N: tira N cartas (padrão 1)
 *   { type: "direct_strike" }                       // 👻 Ataque Direto: tira 1 carta do deck rival (não dá dano no monstro, mas leva o ataque)
 *   { type: "aura", targetElement: "Fire", atk: 350, hp: 0 }   // 🌟 Aura X (elemento)
 *   { type: "aura", targetType: "Dragon", atk: 300, hp: 200 }  // 🌟 Aura X (tipo)
 *   { type: "negate_traps" }                        // 🚫 Anula Armadilhas inimigas enquanto vivo
 *   { type: "spellproof" }                          // ✨ Imune a efeitos negativos de Magias/Armadilhas inimigas
 *   { type: "grave_power", value: 200, filterElement: "Fire" }      // ⚰️ idem por Elemento
 *   { type: "grave_power", value: 200, filterType: "Spellcaster" } // ⚰️ +ATK por monstro (ou Tipo) no seu Cemitério
 *   { type: "slayer", targetType: "Dragon", value: 600 }     // 🎯 Caçador X (tipo): +ATK por inimigo desse Tipo (campo + GY)
 *   { type: "slayer", targetElement: "Fire", value: 400 }    // 🎯 Caçador X (elemento)
 *   { type: "weaken", value: 10, trigger: "strike" }         // 📉 Enfraquecer X%: ao golpear ("strike") ou ao morrer ("death"), -X% do ATK atual do monstro oposto, para sempre
 *   { type: "legacy", atk: 50, hp: 50 }                      // 🕯️ Legado X/Y: ao morrer, X% do ATK e Y% do HP são divididos entre os sobreviventes do turno
 *   { type: "channel", pct: 15 }                             // 🔮 Canalizar X%: cada Magia/Armadilha dá +X% do ATK/HP atuais (juros)
 *   { type: "channel", atk: 100, hp: 100 }                   // 🔮 Canalizar X/Y: cada Magia/Armadilha que você usa dá +X ATK / +Y HP permanentes
 */

import { DATA } from "./dataStore.js";

const TYPE_LABELS_PT = {
  Any: "Qualquer",
  Dragon: "Dragão",
  Spellcaster: "Mago",
  Warrior: "Guerreiro",
  Fiend: "Demônio",
  Zombie: "Zumbi",
  Machine: "Máquina",
  Aqua: "Aqua",
  Pyro: "Piro",
  Rock: "Rocha",
  "Winged Beast": "Besta Alada",
  Plant: "Planta",
  Insect: "Inseto",
  Thunder: "Trovão",
  Dinosaur: "Dinossauro",
  Beast: "Besta",
  "Beast-Warrior": "Besta-Guerreira",
  Fairy: "Fada",
  Fish: "Peixe",
  "Sea Serpent": "Serpente Marinha",
  Reptile: "Réptil",
};

const EL_LABELS_PT = {
  Fire: "Fogo",
  Wind: "Vento",
  Earth: "Terra",
  Thunder: "Trovão",
  Water: "Água",
  Light: "Luz",
  Dark: "Trevas",
  Neutral: "Neutro",
};

/** Nome curto do alvo de um efeito (tipo ou elemento): usado por Aura, Caçador e Resgate. */
function targetShort(eff) {
  if (eff.targetElement) return EL_LABELS_PT[eff.targetElement] || eff.targetElement;
  const ty = eff.targetType || eff.monsterType;
  return ty ? TYPE_LABELS_PT[ty] || ty : "";
}
const typeShort = targetShort;

export const KEYWORD_META = {
  piercing: {
    id: "piercing",
    icon: "🗡️",
    name: "Perfurante",
    css: "kw-piercing",
    formatBadge: (eff) => `🗡️${eff.value || 1}`,
    formatTitle: (eff) => `Perfurante ${eff.value || 1}`,
    formatDesc: (eff) => `Ao derrotar um inimigo, descarta ${eff.value || 1} carta(s) do topo do deck adversário.`,
  },
  deathtouch: {
    id: "deathtouch",
    icon: "☠️",
    name: "Toque Mortífero",
    css: "kw-deathtouch",
    formatBadge: () => "☠️",
    formatTitle: () => "Toque Mortífero",
    formatDesc: () => "Ao causar dano de combate a um monstro, destrói-o imediatamente.",
  },
  sturdy: {
    id: "sturdy",
    icon: "🛡️",
    name: "Sobrevida",
    css: "kw-sturdy",
    formatBadge: () => "🛡️",
    formatTitle: () => "Sobrevida",
    formatDesc: () => "Uma única vez por duelo: ao levar dano letal com HP > 1, resiste com 1 de HP. Depois de usada (ou com 1 de HP), morre normalmente.",
  },
  first_strike: {
    id: "first_strike",
    icon: "⚡",
    name: "Primeiro Golpe",
    css: "kw-first",
    formatBadge: () => "⚡",
    formatTitle: () => "Primeiro Golpe",
    formatDesc: () => "Sempre golpeia antes de receber dano, mesmo sem vantagem elemental. Se abater o alvo, não sofre contra-ataque.",
  },
  rescue: {
    id: "rescue",
    icon: "🚑",
    name: "Resgate",
    css: "kw-rescue",
    formatBadge: (eff) => `🚑${typeShort(eff)}`,
    formatTitle: (eff) => `Resgate ${typeShort(eff) || "(mesmo Tipo)"}`,
    formatDesc: (eff) =>
      `Ao morrer, ressuscita ${eff.monsterType === "Any" ? "o monstro mais forte de qualquer Tipo, do seu Cemitério ou do inimigo," : `do Cemitério o monstro mais forte do tipo ${eff.monsterType ? TYPE_LABELS_PT[eff.monsterType] || eff.monsterType : "igual ao seu"}`} que não tenha Resgate. Ele volta no próximo turno ${eff.hp > 0 ? `com ${eff.hp}% do HP` : "com apenas 1 de HP"}.`,
  },
  reflect: {
    id: "reflect",
    icon: "🪞",
    name: "Reflexo",
    css: "kw-reflect",
    formatBadge: (eff) => `🪞${eff.value}%`,
    formatTitle: (eff) => `Reflexo ${eff.value}%`,
    formatDesc: (eff) => `Devolve ${eff.value}% do dano de combate sofrido diretamente ao atacante.`,
  },
  fury: {
    id: "fury",
    icon: "🔥",
    name: "Fúria",
    css: "kw-fury",
    formatBadge: (eff) => `🔥+${eff.value}`,
    formatTitle: (eff) => `Fúria +${eff.value}`,
    formatDesc: (eff) =>
      eff.trigger === "kill"
        ? `Ganha +${eff.value} ATK permanente sempre que derrota um inimigo.`
        : `Ganha +${eff.value} ATK permanente no início de cada turno em campo.`,
  },
  lifesteal: {
    id: "lifesteal",
    icon: "🩸",
    name: "Dreno",
    css: "kw-lifesteal",
    formatBadge: (eff) => `🩸${eff.value}%`,
    formatTitle: (eff) => `Dreno ${eff.value}%`,
    formatDesc: (eff) => `Cura o próprio HP em ${eff.value}% do dano causado em combate.`,
  },
  recruit: {
    id: "recruit",
    icon: "📣",
    name: "Recrutar",
    css: "kw-recruit",
    formatBadge: () => "📣",
    formatTitle: (eff) => `Recrutar (${TYPE_LABELS_PT[eff.monsterType] || eff.monsterType || "Monstro"})`,
    formatDesc: (eff) =>
      `Ao morrer, busca o monstro mais forte do tipo ${TYPE_LABELS_PT[eff.monsterType] || eff.monsterType || "qualquer"} do deck e o coloca no seu lugar no próximo turno.`,
  },
  direct_strike: {
    id: "direct_strike",
    icon: "👻",
    name: "Ataque Direto",
    css: "kw-direct",
    formatBadge: (eff) => (eff.value > 1 ? `👻${eff.value}` : "👻"),
    formatTitle: (eff) => (eff.value > 1 ? `Ataque Direto ${eff.value}` : "Ataque Direto"),
    formatDesc: (eff) => `Ataca o deck inimigo diretamente (-${eff.value > 1 ? eff.value : 1} carta${eff.value > 1 ? "s" : ""}) sem causar dano ao monstro oposto, mas sofre o ataque inimigo.`,
  },
  aura: {
    id: "aura",
    icon: "🌟",
    name: "Aura",
    css: "kw-aura",
    formatBadge: (eff) => `🌟${targetShort(eff)}`,
    formatTitle: (eff) => `Aura ${targetShort(eff)}`,
    formatDesc: (eff) => {
      const parts = [];
      if (eff.atk) parts.push(`+${eff.atk} ATK`);
      if (eff.hp) parts.push(`+${eff.hp} HP`);
      return `Enquanto vivo em campo, concede ${parts.join(" e ")} a todos os aliados ${eff.targetElement ? "do elemento" : "do tipo"} ${targetShort(eff)}.`;
    },
  },
  negate_traps: {
    id: "negate_traps",
    icon: "🚫",
    name: "Anula Armadilhas",
    css: "kw-immune",
    formatBadge: () => "🚫",
    formatTitle: () => "Anula Armadilhas",
    formatDesc: () => "Enquanto vivo em campo, todas as Armadilhas inimigas são anuladas.",
  },
  spellproof: {
    id: "spellproof",
    icon: "✨",
    name: "Imune",
    css: "kw-immune",
    formatBadge: () => "✨",
    formatTitle: () => "Imune a Efeitos",
    formatDesc: () => "Imune a dano e enfraquecimento de Magias e Armadilhas inimigas.",
  },
  grave_power: {
    id: "grave_power",
    icon: "⚰️",
    name: "Poder Sombrio",
    css: "kw-grave",
    formatBadge: (eff) => `⚰️+${eff.value}`,
    formatTitle: (eff) => `Poder Sombrio (+${eff.value})`,
    formatDesc: (eff) =>
      eff.filterType
        ? `Ganha +${eff.value} ATK por cada ${TYPE_LABELS_PT[eff.filterType] || eff.filterType} no seu Cemitério.`
        : eff.filterElement
          ? `Ganha +${eff.value} ATK por cada monstro do elemento ${EL_LABELS_PT[eff.filterElement] || eff.filterElement} no seu Cemitério.`
          : `Ganha +${eff.value} ATK por cada monstro no seu Cemitério.`,
  },
  slayer: {
    id: "slayer",
    icon: "🎯",
    name: "Caçador",
    css: "kw-grave",
    formatBadge: (eff) => `🎯${targetShort(eff)}`,
    formatTitle: (eff) => `Caçador ${targetShort(eff)} (+${eff.value})`,
    formatDesc: (eff) => `Ganha +${eff.value} ATK por cada monstro ${eff.targetElement ? "do elemento" : "do tipo"} ${targetShort(eff)} inimigo em campo ou no Cemitério.`,
  },
  weaken: {
    id: "weaken",
    icon: "📉",
    name: "Enfraquecer",
    css: "kw-weaken",
    formatBadge: (eff) => `📉${eff.value}%`,
    formatTitle: (eff) => `Enfraquecer ${eff.value}%`,
    formatDesc: (eff) => `${eff.trigger === "death" ? "Ao morrer" : "Ao golpear"}, reduz permanentemente em ${eff.value}% o ATK atual do monstro oposto (acumula a cada vez).`,
  },
  legacy: {
    id: "legacy",
    icon: "🕯️",
    name: "Legado",
    css: "kw-legacy",
    formatBadge: (eff) => `🕯️${eff.atk}/${eff.hp}`,
    formatTitle: (eff) => `Legado ${eff.atk}%/${eff.hp}%`,
    formatDesc: (eff) => `Ao morrer, ${eff.atk}% do seu ATK e ${eff.hp}% do seu HP são divididos entre os aliados que sobreviverem ao turno.`,
  },
  channel: {
    id: "channel",
    icon: "🔮",
    name: "Canalizar",
    css: "kw-channel",
    formatBadge: (eff) => (eff.pct ? `🔮${eff.pct}%` : `🔮${eff.atk}/${eff.hp}`),
    formatTitle: (eff) => (eff.pct ? `Canalizar ${eff.pct}%` : `Canalizar ${eff.atk}/${eff.hp}`),
    formatDesc: (eff) =>
      eff.pct
        ? `Sempre que você usa uma Magia ou Armadilha, ganha +${eff.pct}% do ATK e do HP atuais, permanentemente (cresce como juros).`
        : `Sempre que você usa uma Magia ou Armadilha, ganha +${eff.atk} ATK e +${eff.hp} HP permanentes.`,
  },
};

// ============================================================================
// MAPA DE CARTAS COM EFEITOS: editar `data/effects.json`
// ============================================================================
/** carta (tsc_id) → lista de efeitos. Os dados vivem em `data/effects.json` (formatos: ver o topo deste arquivo). */
export const CARD_EFFECTS = DATA.effects;

export function getCardEffects(cardId) {
  return CARD_EFFECTS[cardId] || [];
}

export function formatEffectBadge(eff) {
  const meta = KEYWORD_META[eff.type];
  return meta ? meta.formatBadge(eff) : eff.type;
}

export function formatEffectTitle(eff) {
  const meta = KEYWORD_META[eff.type];
  return meta ? meta.formatTitle(eff) : eff.type;
}

export function formatEffectDesc(eff) {
  const meta = KEYWORD_META[eff.type];
  return meta ? meta.formatDesc(eff) : "";
}
