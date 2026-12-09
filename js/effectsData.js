/**
 * SISTEMA DE EFEITOS BASE (KEYWORDS)
 * ----------------------------------------------------------------------------
 * Edite o objeto CARD_EFFECTS abaixo para adicionar ou trocar efeitos em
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
 *   { type: "rescue" }                              // 🚑 Resgate: ao morrer, revive do Cemitério um monstro do mesmo Tipo (sem Resgate) com 1 HP
 *   { type: "direct_strike" }                     // 👻 Ataque Direto: tira 1 carta do deck rival (não dá dano no monstro, mas leva o ataque)
 *   { type: "aura", targetElement: "Fire", atk: 350, hp: 0 }   // 🌟 Aura por Elemento
 *   { type: "aura", targetType: "Dragon", atk: 300, hp: 200 }  // 🌟 Aura por Tipo
 *   { type: "negate_traps" }                        // 🚫 Anula Armadilhas inimigas enquanto vivo
 *   { type: "spellproof" }                          // ✨ Imune a efeitos negativos de Magias/Armadilhas inimigas
 *   { type: "grave_power", value: 200, filterType: "Spellcaster" } // ⚰️ +ATK por monstro (ou Tipo) no seu Cemitério
 *   { type: "dragon_slayer", value: 600 }           // 🐉 +ATK por Dragão inimigo (campo + GY)
 *   { type: "equip_master" }                        // ⚔️ Dobra bônus de Equipamentos acoplados
 */

const TYPE_LABELS_PT = {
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
    formatBadge: () => "🚑",
    formatTitle: () => "Resgate",
    formatDesc: () =>
      "Ao morrer, ressuscita do Cemitério o monstro mais forte do mesmo Tipo que não tenha Resgate. Ele volta no próximo turno com apenas 1 de HP.",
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
    formatBadge: () => "👻",
    formatTitle: () => "Ataque Direto",
    formatDesc: () => "Ataca o deck inimigo diretamente (-1 carta) sem causar dano ao monstro oposto, mas sofre o ataque inimigo.",
  },
  aura: {
    id: "aura",
    icon: "🌟",
    name: "Aura",
    css: "kw-aura",
    formatBadge: (eff) => `🌟+${eff.atk || eff.hp}`,
    formatTitle: (eff) => {
      const target = eff.targetElement
        ? EL_LABELS_PT[eff.targetElement] || eff.targetElement
        : TYPE_LABELS_PT[eff.targetType] || eff.targetType;
      return `Aura ${target}`;
    },
    formatDesc: (eff) => {
      const target = eff.targetElement
        ? `aliados de ${EL_LABELS_PT[eff.targetElement] || eff.targetElement}`
        : `aliados do tipo ${TYPE_LABELS_PT[eff.targetType] || eff.targetType}`;
      const parts = [];
      if (eff.atk) parts.push(`+${eff.atk} ATK`);
      if (eff.hp) parts.push(`+${eff.hp} HP`);
      return `Enquanto vivo em campo, concede ${parts.join(" e ")} para todos os ${target}.`;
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
        : `Ganha +${eff.value} ATK por cada monstro no seu Cemitério.`,
  },
  dragon_slayer: {
    id: "dragon_slayer",
    icon: "🐉",
    name: "Caça-Dragão",
    css: "kw-grave",
    formatBadge: (eff) => `🐉+${eff.value}`,
    formatTitle: (eff) => `Caça-Dragão (+${eff.value})`,
    formatDesc: (eff) => `Ganha +${eff.value} ATK por cada Dragão inimigo em campo ou no Cemitério.`,
  },
  equip_master: {
    id: "equip_master",
    icon: "⚔️",
    name: "Mestre Equip.",
    css: "kw-fury",
    formatBadge: () => "⚔️2x",
    formatTitle: () => "Mestre de Equipamentos",
    formatDesc: () => "Dobra o bônus de ATK e HP de qualquer carta de Equipamento acoplada.",
  },
};

// ============================================================================
// MAPA DE CARTAS COM EFEITOS (PARA TESTE — FÁCIL DE CUSTOMIZAR!)
// ============================================================================
export const CARD_EFFECTS = {
  // 🗡️ PERFURANTE X
  "877": [{ type: "piercing", value: 1 }], // Exarion Universe
  "871": [{ type: "piercing", value: 1 }], // Des Volstgalph
  "114": [{ type: "piercing", value: 1 }], // White Magical Hat
  "774": [{ type: "piercing", value: 1 }], // Drill Bug
  "562": [{ type: "piercing", value: 3 }], // Needle Worm
  "380": [{ type: "piercing", value: 2 }], // Blue-Eyes Ultimate Dragon
  "866": [{ type: "piercing", value: 2 }], // Blue-Eyes Ultimate Dragon (alt)
  "832": [{ type: "piercing", value: 2 }, { type: "spellproof" }], // Obelisk the Tormentor
  "890": [{ type: "piercing", value: 2 }, { type: "dragon_slayer", value: 400 }], // Dragon Master Knight

  // ☠️ TOQUE MORTÍFERO
  "501": [{ type: "deathtouch" }], // Man-Eater Bug
  "256": [{ type: "deathtouch" }], // D.D. Warrior
  "393": [{ type: "deathtouch" }], // Zone Eater
  "394": [{ type: "deathtouch" }], // Steel Scorpion
  "399": [{ type: "deathtouch" }], // Swordsman from a Distant Land
  "410": [{ type: "deathtouch" }], // Karakuri Spider
  "120": [{ type: "deathtouch" }], // Dream Clown
  "736": [{ type: "deathtouch" }], // Blast Sphere

  // 🛡️ SOBREVIDA (FIRMEZA — 1 HP)
  "058": [{ type: "sturdy" }], // Kuriboh
  "901": [{ type: "sturdy" }, { type: "recruit", monsterType: "Spellcaster" }], // Dogmatika Ecclesia (carta personalizada)
  // --- cartas adicionadas (#902+) ---
  "903": [{ type: "piercing", value: 2 }], // Black Luster Soldier - Envoy of the Beginning
  "904": [{ type: "deathtouch" }], // Chaos Emperor Dragon - Envoy of the End
  "905": [{ type: "piercing", value: 1 }], // Elemental HERO Flame Wingman
  "906": [{ type: "recruit", monsterType: "Machine" }], // Cyber Dragon
  "907": [{ type: "piercing", value: 2 }], // Cyber End Dragon
  "908": [{ type: "spellproof" }, { type: "sturdy" }], // Stardust Dragon
  "909": [{ type: "fury", value: 300, trigger: "kill" }], // Red Dragon Archfiend
  "910": [{ type: "sturdy" }], // Number 39: Utopia
  "911": [{ type: "dragon_slayer", value: 400 }], // Galaxy-Eyes Photon Dragon
  "913": [{ type: "negate_traps" }, { type: "spellproof" }], // Raidraptor - Ultimate Falcon
  "915": [{ type: "grave_power", value: 200, filterType: "Warrior" }], // Elemental HERO Divine Neos
  "916": [{ type: "piercing", value: 2 }], // Rainbow Neos
  "917": [{ type: "grave_power", value: 200 }], // Rainbow Dragon
  "918": [{ type: "recruit", monsterType: "Beast" }], // Crystal Beast Ruby Carbuncle
  "919": [{ type: "direct_strike" }], // Crystal Beast Amethyst Cat
  "920": [{ type: "sturdy" }], // Crystal Beast Emerald Tortoise
  "921": [{ type: "fury", value: 200, trigger: "turn" }], // Crystal Beast Topaz Tiger
  "922": [{ type: "reflect", value: 50 }], // Crystal Beast Amber Mammoth
  "923": [{ type: "aura", targetElement: "Wind", atk: 200, hp: 100 }], // Crystal Beast Cobalt Eagle
  "924": [{ type: "recruit", monsterType: "Beast" }, { type: "sturdy" }], // Crystal Beast Sapphire Pegasus
  "925": [{ type: "spellproof" }, { type: "grave_power", value: 150, filterType: "Beast" }], // Crystal Beast Rainbow Dragon
  "926": [{ type: "deathtouch" }], // Valkyrie Erste
  "927": [{ type: "piercing", value: 1 }], // Valkyrie Zweite
  "928": [{ type: "grave_power", value: 200, filterType: "Fairy" }], // Valkyrie Dritte
  "929": [{ type: "lifesteal", value: 50 }], // Valkyrie Vierte
  "930": [{ type: "aura", targetType: "Fairy", atk: 200, hp: 0 }], // Valkyrie Funfte
  "931": [{ type: "sturdy" }], // Valkyrie Sechste
  "932": [{ type: "sturdy" }, { type: "fury", value: 200, trigger: "kill" }], // Valkyrie Brunhilde
  "933": [{ type: "aura", targetType: "Fairy", atk: 300, hp: 200 }, { type: "recruit", monsterType: "Fairy" }], // Valkyrie Sigrun
  "934": [{ type: "reflect", value: 50 }], // Valkyrie Erda
  "838": [{ type: "sturdy" }], // Rocket Warrior
  "800": [{ type: "sturdy" }], // Talons of Shurilane
  "362": [{ type: "sturdy" }], // Millennium Shield
  "758": [{ type: "sturdy" }], // Big Shield Gardna
  "797": [{ type: "sturdy" }], // Total Defense Shogun
  "074": [{ type: "sturdy" }], // Giant Soldier of Stone
  "002": [{ type: "sturdy" }], // Mystical Elf
  "371": [{ type: "sturdy" }], // Sanga of the Thunder
  "372": [{ type: "sturdy" }], // Kazejin
  "373": [{ type: "sturdy" }], // Suijin

  // 🪞 REFLEXO X%
  "869": [{ type: "reflect", value: 100 }], // Amazoness Swords Woman
  "756": [{ type: "reflect", value: 100 }], // Reflect Bounder
  "748": [{ type: "reflect", value: 75 }],  // Stone Statue of the Aztecs
  "769": [{ type: "reflect", value: 50 }],  // Wall of Illusion
  "848": [{ type: "reflect", value: 50 }, { type: "lifesteal", value: 50 }], // Kiseitai

  // 🔥 FÚRIA +X
  "878": [{ type: "fury", value: 400, trigger: "turn" }], // Legendary Fiend
  "874": [{ type: "fury", value: 300, trigger: "kill" }], // Mystical Beast of Serket
  "773": [{ type: "fury", value: 250, trigger: "kill" }], // Sword Hunter
  "099": [{ type: "fury", value: 200, trigger: "turn" }], // Pumpking the King of Ghosts
  "864": [{ type: "fury", value: 700, trigger: "turn" }], // Injection Fairy Lily
  "819": [{ type: "fury", value: 350, trigger: "turn" }], // Karate Man

  // 🩸 DRENO X%
  "731": [{ type: "lifesteal", value: 100 }, { type: "deathtouch" }], // Relinquished
  "734": [{ type: "lifesteal", value: 100 }, { type: "deathtouch" }], // Thousand-Eyes Restrict
  "166": [{ type: "lifesteal", value: 50 }], // Mysterious Puppeteer
  "810": [{ type: "lifesteal", value: 50 }, { type: "sturdy" }], // Revival Jam
  "764": [{ type: "lifesteal", value: 75 }], // Skull-Mark Ladybug

  // 📣 RECRUTAR (busca o monstro mais forte do Tipo específico no deck pro próximo turno)
  "048": [{ type: "recruit", monsterType: "Fiend" }],       // Sangan -> Demônio
  "574": [{ type: "recruit", monsterType: "Spellcaster" }], // Witch of the Black Forest -> Mago
  "766": [{ type: "recruit", monsterType: "Insect" }],      // Pinch Hopper -> Inseto
  "815": [{ type: "recruit", monsterType: "Beast" }],       // Giant Rat -> Besta
  "817": [{ type: "recruit", monsterType: "Pyro" }],        // UFO Turtle -> Piro
  "824": [{ type: "recruit", monsterType: "Fairy" }],       // Shining Angel -> Fada
  "826": [{ type: "recruit", monsterType: "Aqua" }],        // Mother Grizzly -> Aqua
  "827": [{ type: "recruit", monsterType: "Winged Beast" }],// Flying Kamakiri #1 -> Besta Alada
  "830": [{ type: "recruit", monsterType: "Zombie" }],      // Mystic Tomato -> Zumbi
  "749": [{ type: "recruit", monsterType: "Beast" }],       // Berfomet -> Besta

  // 👻 ATAQUE DIRETO (bate no deck -1 carta, não dá dano no monstro oposto e leva o golpe)
  "387": [{ type: "direct_strike" }], // Mystic Lamp
  "397": [{ type: "direct_strike" }], // Leghul
  "398": [{ type: "direct_strike" }], // Ooguchi
  "422": [{ type: "direct_strike" }], // Jinzo #7
  "488": [{ type: "direct_strike" }], // Rainbow Flower
  "635": [{ type: "direct_strike" }], // Queen's Double
  "751": [{ type: "direct_strike" }], // Gear Golem the Moving Fortress
  "872": [{ type: "direct_strike" }], // Toon Dark Magician Girl

  // 🌟 AURA +X
  "598": [{ type: "aura", targetElement: "Fire", atk: 350, hp: 0 }],   // Little Chimera
  "524": [{ type: "aura", targetElement: "Water", atk: 350, hp: 0 }],  // Star Boy
  "527": [{ type: "aura", targetElement: "Earth", atk: 350, hp: 0 }],  // Milus Radiant
  "609": [{ type: "aura", targetElement: "Wind", atk: 350, hp: 0 }],   // Bladefly
  "492": [{ type: "aura", targetElement: "Light", atk: 300, hp: 0 }],// Hoshiningen
  "628": [{ type: "aura", targetElement: "Dark", atk: 300, hp: 0 }],// Witch's Apprentice
  "083": [{ type: "aura", targetType: "Zombie", atk: 300, hp: 300 }],  // Castle of Dark Illusions
  "407": [{ type: "aura", targetType: "Machine", atk: 300, hp: 0 }],   // Machine King
  "762": [{ type: "aura", targetType: "Insect", atk: 300, hp: 0 }],    // Insect Queen
  "386": [{ type: "aura", targetType: "Winged Beast", atk: 300, hp: 0 }], // Harpie's Pet Dragon
  "741": [{ type: "aura", targetType: "Dragon", atk: 0, hp: 350 }],    // Lord of D.

  // 🚫 ANULADOR / IMUNE
  "752": [{ type: "negate_traps" }], // Jinzo
  "775": [{ type: "spellproof" }],   // Deepsea Warrior
  "840": [{ type: "spellproof" }],   // The Legendary Fisherman
  "833": [{ type: "spellproof" }, { type: "fury", value: 300, trigger: "turn" }], // Slifer the Sky Dragon
  "834": [{ type: "spellproof" }, { type: "lifesteal", value: 50 }], // The Winged Dragon of Ra

  // ⚰️ PODER SOMBRIO / CAÇA-DRAGÃO / MESTRE EQUIP.
  "760": [{ type: "grave_power", value: 250, filterType: "Spellcaster" }], // Dark Magician Girl
  "368": [{ type: "grave_power", value: 100 }],                            // Shadow Ghoul
  "811": [{ type: "dragon_slayer", value: 600 }],                          // Buster Blader
  "493": [{ type: "equip_master" }],                                       // Maha Vailo
  // 🚒 RESGATE (Rescue-ACE)
  "962": [{ type: "rescue" }], // Rescue-ACE Air Lifter
  "963": [{ type: "rescue" }], // Rescue-ACE Arbitrator
  "964": [{ type: "rescue" }], // Rescue-ACE Fire Attacker
  "965": [{ type: "rescue" }], // Rescue-ACE Fire Engine
  "966": [{ type: "rescue" }], // Rescue-ACE Hydrant
  "967": [{ type: "rescue" }], // Rescue-ACE Impulse
  "968": [{ type: "rescue" }], // Rescue-ACE Monitor
  "969": [{ type: "rescue" }, { type: "sturdy" }], // Rescue-ACE Preventer
  "970": [{ type: "rescue" }, { type: "first_strike" }], // Rescue-ACE Quick Attacker

  // ⚡ PRIMEIRO GOLPE
  "299": [{ type: "first_strike" }], // Sonic Maid
  "829": [{ type: "first_strike" }], // Sonic Bird
  "066": [{ type: "first_strike" }], // Kojikocy
  "262": [{ type: "first_strike" }], // The Little Swordsman of Aile
  "293": [{ type: "first_strike" }], // Masaki the Legendary Swordsman
  "469": [{ type: "first_strike" }], // Armed Ninja
  "415": [{ type: "first_strike" }], // Mechanicalchaser
  "015": [{ type: "first_strike" }], // Flame Swordsman
  "971": [{ type: "rescue" }, { type: "sturdy" }], // Rescue-ACE Turbulence
};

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
