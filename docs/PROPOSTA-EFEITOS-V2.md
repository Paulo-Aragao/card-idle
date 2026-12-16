# Proposta de efeitos v2 — monstros (para revisão, NADA aplicado)

Gerado por `node sim/proposta_efeitos_v2.mjs` a partir dos dados reais. O mapa `id → efeitos` está em `sim/proposta_efeitos_v2.json` (é só mesclar em `data/effects.json` quando você aprovar).

## Resumo

- **Monstros sem efeito hoje:** 597. **Depois:** 469 (−128, −21%). 8 cartas já tinham efeito e só trocam/ganham.
- **Rituais:** continuam em standby (nenhuma mudança).
- **Dragon Master Knight (#890):** removido do jogo (ver §Remoções).
- **Mudanças de motor/ferramenta necessárias:** (1) `grave_power` com `filterElement`; (2) `rescue` sem `Any` (o motor continua aceitando, mas nenhuma carta usa); (3) `KEYWORD_META`/editor de cartas ganham `filterElement` e `hp` em `rescue`.

## Remoções e ajustes pontuais

| Carta | Mudança |
|---|---|
| #890 Dragon Master Knight | **Removida** (some de decks, drops, atlas; folha vai para `archive/removed_cards/`). Tira o Caçador de Dragão mais forte; sobram 4 R + Buster Blader. |
| #752 Jinzo | Já tem só `Anula Armadilhas` (nunca teve Ataque Direto). |
| #422 Jinzo #7 | Tem `Ataque Direto` hoje. Proposta: **trocar por `Anula Armadilhas`** (hoje só 1 carta no jogo tem). Ou deixar sem efeito — você decide. |

## 🚑 Resgate por Tipo (identidade tribal)

Resgate passa a ser SEMPRE de um Tipo (nunca `Any`): ao morrer, revive o mais forte do Tipo X no Cemitério (que não tenha Resgate). Os 8 de Fada deixam de ser `Any` e viram Fada (Fada = tribo da ressurreição). Todos os demais: 3 cartas fracas/médias por Tipo, de propósito sem ser as mais fortes (o Resgate precisa de um corpo forte do mesmo Tipo para reviver). Valor inicial `hp 50` (volta com 50% do HP), Fada `hp 60`.

| | # | Carta | Rar. | Tipo / Elem. | ATK / HP | Antes | Depois |
|---|---|---|---|---|---:|---|---|
| <img src="relatorio-cartas/img/170.png" width="40" height="40"> | 170 | Spirit of the Harp | SR | Fada / Light | 800 / 2000 | Resgate Qualquer | **Resgate Fada** |
| <img src="relatorio-cartas/img/208.png" width="40" height="40"> | 208 | Petit Angel | R | Fada / Light | 600 / 900 | Resgate Qualquer | **Resgate Fada** |
| <img src="relatorio-cartas/img/264.png" width="40" height="40"> | 264 | Wing Egg Elf | R | Fada / Light | 500 / 1300 | Resgate Qualquer | **Resgate Fada** |
| <img src="relatorio-cartas/img/540.png" width="40" height="40"> | 540 | Skelengel | R | Fada / Light | 900 / 400 | Resgate Qualquer | **Resgate Fada** |
| <img src="relatorio-cartas/img/582.png" width="40" height="40"> | 582 | Dark Witch | SR | Fada / Light | 1800 / 1700 | Resgate Qualquer | **Resgate Fada** |
| <img src="relatorio-cartas/img/592.png" width="40" height="40"> | 592 | Muse-A | R | Fada / Light | 850 / 900 | Resgate Qualquer | **Resgate Fada** |
| <img src="relatorio-cartas/img/795.png" width="40" height="40"> | 795 | Dunames Dark Witch | SR | Fada / Light | 1800 / 1050 | Resgate Qualquer | **Resgate Fada** |
| <img src="relatorio-cartas/img/874.png" width="40" height="40"> | 874 | Mystical Beast of Serket | UR | Fada / Earth | 2500 / 2000 | Resgate Qualquer | **Resgate Fada** |
| <img src="relatorio-cartas/img/556.png" width="40" height="40"> | 556 | The Wandering Doomed | N | Zumbi / Dark | 800 / 600 | — | **Resgate Zumbi** |
| <img src="relatorio-cartas/img/146.png" width="40" height="40"> | 146 | Temple of Skulls | N | Zumbi / Dark | 900 / 1300 | — | **Resgate Zumbi** |
| <img src="relatorio-cartas/img/470.png" width="40" height="40"> | 470 | Magical Ghost | R | Zumbi / Dark | 1300 / 1400 | — | **Resgate Zumbi** |
| <img src="relatorio-cartas/img/603.png" width="40" height="40"> | 603 | Fairy Dragon | N | Dragão / Light | 1100 / 1200 | — | **Resgate Dragão** |
| <img src="relatorio-cartas/img/296.png" width="40" height="40"> | 296 | One-Eyed Shield Dragon | N | Dragão / Wind | 700 / 1300 | — | **Resgate Dragão** |
| <img src="relatorio-cartas/img/357.png" width="40" height="40"> | 357 | Yamadron | R | Dragão / Light | 1600 / 1800 | — | **Resgate Dragão** |
| <img src="relatorio-cartas/img/753.png" width="40" height="40"> | 753 | Swordsman of Landstar | N | Guerreiro / Light | 500 / 1200 | — | **Resgate Guerreiro** |
| <img src="relatorio-cartas/img/641.png" width="40" height="40"> | 641 | Invader of the Throne | R | Guerreiro / Earth | 1350 / 1700 | — | **Resgate Guerreiro** |
| <img src="relatorio-cartas/img/765.png" width="40" height="40"> | 765 | Little-Winguard | R | Guerreiro / Light | 1400 / 1800 | — | **Resgate Guerreiro** |
| <img src="relatorio-cartas/img/612.png" width="40" height="40"> | 612 | Lady of Faith | N | Mago / Light | 1100 / 800 | — | **Resgate Mago** |
| <img src="relatorio-cartas/img/433.png" width="40" height="40"> | 433 | Ancient Elf | R | Mago / Light | 1450 / 1200 | — | **Resgate Mago** |
| <img src="relatorio-cartas/img/631.png" width="40" height="40"> | 631 | Maiden of the Moonlight | R | Mago / Light | 1500 / 1300 | — | **Resgate Mago** |
| <img src="relatorio-cartas/img/255.png" width="40" height="40"> | 255 | Prevent Rat | N | Besta / Earth | 500 / 2000 | — | **Resgate Besta** |
| <img src="relatorio-cartas/img/121.png" width="40" height="40"> | 121 | Sleeping Lion | N | Besta / Earth | 700 / 1700 | — | **Resgate Besta** |
| <img src="relatorio-cartas/img/091.png" width="40" height="40"> | 091 | Mystic Horseman | R | Besta / Earth | 1300 / 1550 | — | **Resgate Besta** |
| <img src="relatorio-cartas/img/807.png" width="40" height="40"> | 807 | Humanoid Slime | R | Aqua / Water | 800 / 2000 | — | **Resgate Aqua** |
| <img src="relatorio-cartas/img/497.png" width="40" height="40"> | 497 | Yado Karu | R | Aqua / Water | 900 / 1700 | — | **Resgate Aqua** |
| <img src="relatorio-cartas/img/625.png" width="40" height="40"> | 625 | Fairy of the Fountain | R | Aqua / Water | 1600 / 1100 | — | **Resgate Aqua** |
| <img src="relatorio-cartas/img/416.png" width="40" height="40"> | 416 | Blocker | R | Máquina / Dark | 850 / 1800 | — | **Resgate Máquina** |
| <img src="relatorio-cartas/img/724.png" width="40" height="40"> | 724 | Space Megatron | R | Máquina / Dark | 1400 / 2000 | — | **Resgate Máquina** |
| <img src="relatorio-cartas/img/355.png" width="40" height="40"> | 355 | Megasonic Eye | R | Máquina / Dark | 1500 / 1800 | — | **Resgate Máquina** |
| <img src="relatorio-cartas/img/805.png" width="40" height="40"> | 805 | Soldier Ari | N | Inseto / Earth | 500 / 1200 | — | **Resgate Inseto** |
| <img src="relatorio-cartas/img/072.png" width="40" height="40"> | 072 | Cocoon of Evolution | N | Inseto / Earth | 0 / 2000 | — | **Resgate Inseto** |
| <img src="relatorio-cartas/img/478.png" width="40" height="40"> | 478 | Insect Soldiers of the Sky | N | Inseto / Wind | 1000 / 800 | — | **Resgate Inseto** |
| <img src="relatorio-cartas/img/273.png" width="40" height="40"> | 273 | Ancient Tree of Enlightenment | N | Planta / Earth | 600 / 1500 | — | **Resgate Planta** |
| <img src="relatorio-cartas/img/274.png" width="40" height="40"> | 274 | Green Phantom King | N | Planta / Earth | 500 / 1600 | — | **Resgate Planta** |
| <img src="relatorio-cartas/img/637.png" width="40" height="40"> | 637 | Trent | R | Planta / Earth | 1500 / 1800 | — | **Resgate Planta** |
| <img src="relatorio-cartas/img/886.png" width="40" height="40"> | 886 | Spherous Lady | N | Rocha / Earth | 400 / 1400 | — | **Resgate Rocha** |
| <img src="relatorio-cartas/img/263.png" width="40" height="40"> | 263 | Rock Ogre Grotto #2 | N | Rocha / Earth | 700 / 1400 | — | **Resgate Rocha** |
| <img src="relatorio-cartas/img/517.png" width="40" height="40"> | 517 | Sand Stone | R | Rocha / Earth | 1300 / 1600 | — | **Resgate Rocha** |
| <img src="relatorio-cartas/img/626.png" width="40" height="40"> | 626 | Amazon of the Seas | R | Peixe / Water | 1300 / 1400 | — | **Resgate Peixe** |
| <img src="relatorio-cartas/img/494.png" width="40" height="40"> | 494 | Rainbow Marine Mermaid | R | Peixe / Water | 1550 / 1700 | — | **Resgate Peixe** |
| <img src="relatorio-cartas/img/251.png" width="40" height="40"> | 251 | Enchanting Mermaid | N | Peixe / Water | 1200 / 900 | — | **Resgate Peixe** |
| <img src="relatorio-cartas/img/468.png" width="40" height="40"> | 468 | Queen Bird | R | Besta Alada / Wind | 1200 / 2000 | — | **Resgate Besta Alada** |
| <img src="relatorio-cartas/img/117.png" width="40" height="40"> | 117 | Spirit of the Books | R | Besta Alada / Wind | 1400 / 1200 | — | **Resgate Besta Alada** |
| <img src="relatorio-cartas/img/125.png" width="40" height="40"> | 125 | Faith Bird | R | Besta Alada / Light | 1500 / 1100 | — | **Resgate Besta Alada** |
| <img src="relatorio-cartas/img/011.png" width="40" height="40"> | 011 | Sword Arm of Dragon | R | Dinossauro / Earth | 1750 / 2030 | — | **Resgate Dinossauro** |
| <img src="relatorio-cartas/img/573.png" width="40" height="40"> | 573 | Little D | N | Dinossauro / Earth | 1100 / 700 | — | **Resgate Dinossauro** |
| <img src="relatorio-cartas/img/105.png" width="40" height="40"> | 105 | Tomozaurus | N | Dinossauro / Earth | 500 / 400 | — | **Resgate Dinossauro** |
| <img src="relatorio-cartas/img/040.png" width="40" height="40"> | 040 | Dragon Piper | N | Piro / Fire | 200 / 1800 | — | **Resgate Piro** |
| <img src="relatorio-cartas/img/101.png" width="40" height="40"> | 101 | Wings of Wicked Flame | N | Piro / Fire | 700 / 600 | — | **Resgate Piro** |
| <img src="relatorio-cartas/img/845.png" width="40" height="40"> | 845 | Darkfire Soldier #1 | R | Piro / Fire | 1700 / 1150 | — | **Resgate Piro** |
| <img src="relatorio-cartas/img/463.png" width="40" height="40"> | 463 | Electric Snake | N | Trovão / Thunder | 800 / 900 | — | **Resgate Trovão** |
| <img src="relatorio-cartas/img/462.png" width="40" height="40"> | 462 | The Immortal of Thunder | R | Trovão / Thunder | 1500 / 1300 | — | **Resgate Trovão** |
| <img src="relatorio-cartas/img/460.png" width="40" height="40"> | 460 | Bolt Escargot | R | Trovão / Thunder | 1400 / 1500 | — | **Resgate Trovão** |
| <img src="relatorio-cartas/img/051.png" width="40" height="40"> | 051 | Armored Lizard | R | Réptil / Water | 1500 / 1200 | — | **Resgate Réptil** |
| <img src="relatorio-cartas/img/860.png" width="40" height="40"> | 860 | Embodiment of Apophis | R | Réptil / Earth | 1600 / 1800 | — | **Resgate Réptil** |
| <img src="relatorio-cartas/img/808.png" width="40" height="40"> | 808 | Worm Drake | R | Réptil / Earth | 1400 / 1500 | — | **Resgate Réptil** |
| <img src="relatorio-cartas/img/287.png" width="40" height="40"> | 287 | Ogre of the Black Shadow | R | Besta-Guerreira / Dark | 1200 / 1400 | — | **Resgate Besta-Guerreira** |
| <img src="relatorio-cartas/img/219.png" width="40" height="40"> | 219 | Solitude | N | Besta-Guerreira / Dark | 1050 / 1000 | — | **Resgate Besta-Guerreira** |
| <img src="relatorio-cartas/img/246.png" width="40" height="40"> | 246 | One Who Hunts Souls | N | Besta-Guerreira / Dark | 1100 / 1000 | — | **Resgate Besta-Guerreira** |
| <img src="relatorio-cartas/img/353.png" width="40" height="40"> | 353 | Takriminos | R | Serpente Marinha / Water | 1500 / 1200 | — | **Resgate Serpente Marinha** |
| <img src="relatorio-cartas/img/073.png" width="40" height="40"> | 073 | Kairyu-Shin | R | Serpente Marinha / Water | 1800 / 1500 | — | **Resgate Serpente Marinha** |
| <img src="relatorio-cartas/img/560.png" width="40" height="40"> | 560 | Invader from Another Dimension | N | Demônio / Dark | 950 / 1400 | — | **Resgate Demônio** |
| <img src="relatorio-cartas/img/288.png" width="40" height="40"> | 288 | Dark Artist | N | Demônio / Dark | 600 / 1400 | — | **Resgate Demônio** |
| <img src="relatorio-cartas/img/759.png" width="40" height="40"> | 759 | Doll of Demise | R | Demônio / Earth | 1600 / 1700 | — | **Resgate Demônio** |

## 🪞 Reflexo (counter da força bruta)

Corpos de muito HP e pouco ATK: devolvem parte do dano ao atacante. Hoje são 6; ficam 14.

| | # | Carta | Rar. | Tipo / Elem. | ATK / HP | Antes | Depois |
|---|---|---|---|---|---:|---|---|
| <img src="relatorio-cartas/img/366.png" width="40" height="40"> | 366 | Labyrinth Wall | R | Rocha / Earth | 0 / 3000 | — | **Reflexo 50%** |
| <img src="relatorio-cartas/img/089.png" width="40" height="40"> | 089 | Catapult Turtle | R | Aqua / Water | 1000 / 2000 | — | **Reflexo 75%** |
| <img src="relatorio-cartas/img/518.png" width="40" height="40"> | 518 | Boulder Tortoise | R | Aqua / Earth | 1450 / 2200 | — | **Reflexo 50%** |
| <img src="relatorio-cartas/img/449.png" width="40" height="40"> | 449 | 30,000-Year White Turtle | R | Aqua / Water | 1250 / 2100 | — | **Reflexo 75%** |
| <img src="relatorio-cartas/img/593.png" width="40" height="40"> | 593 | Giant Turtle Who Feeds on Flames | R | Aqua / Water | 1400 / 1800 | — | **Reflexo 50%** |
| <img src="relatorio-cartas/img/645.png" width="40" height="40"> | 645 | Royal Guard | SR | Máquina / Earth | 1900 / 2200 | — | **Reflexo 100%** |
| <img src="relatorio-cartas/img/735.png" width="40" height="40"> | 735 | Steel Ogre Grotto #2 | SR | Máquina / Earth | 1900 / 2200 | — | **Reflexo 100%** |
| <img src="relatorio-cartas/img/369.png" width="40" height="40"> | 369 | Wall Shadow | SR | Guerreiro / Dark | 1600 / 3000 | — | **Reflexo 100%** |

## 🔥 Fúria

Hoje são 5; ficam 16. `turn` = +X por turno em campo; `kill` = +X por abate. Inclui 1 SR e 1 UR.

| | # | Carta | Rar. | Tipo / Elem. | ATK / HP | Antes | Depois |
|---|---|---|---|---|---:|---|---|
| <img src="relatorio-cartas/img/014.png" width="40" height="40"> | 014 | Battle Steer | R | Besta-Guerreira / Dark | 1800 / 1300 | — | **Fúria +200** |
| <img src="relatorio-cartas/img/026.png" width="40" height="40"> | 026 | Battle Ox | R | Besta-Guerreira / Earth | 1700 / 1000 | — | **Fúria +200** |
| <img src="relatorio-cartas/img/825.png" width="40" height="40"> | 825 | Boar Soldier | N | Besta-Guerreira / Earth | 2000 / 500 | — | **Fúria +250** |
| <img src="relatorio-cartas/img/367.png" width="40" height="40"> | 367 | Jirai Gumo | N | Inseto / Earth | 2200 / 100 | — | **Fúria +300** |
| <img src="relatorio-cartas/img/080.png" width="40" height="40"> | 080 | Uraby | N | Dinossauro / Earth | 1500 / 800 | — | **Fúria +200** |
| <img src="relatorio-cartas/img/533.png" width="40" height="40"> | 533 | Kwagar Hercules | R | Inseto / Earth | 1900 / 1700 | — | **Fúria +200** |
| <img src="relatorio-cartas/img/846.png" width="40" height="40"> | 846 | Mr. Volcano | R | Piro / Fire | 2100 / 1300 | — | **Fúria +250** |
| <img src="relatorio-cartas/img/843.png" width="40" height="40"> | 843 | Flame Champion | R | Piro / Fire | 1900 / 1300 | — | **Fúria +250** |
| <img src="relatorio-cartas/img/521.png" width="40" height="40"> | 521 | Skullbird | R | Besta Alada / Wind | 1900 / 1700 | — | **Fúria +200** |
| <img src="relatorio-cartas/img/796.png" width="40" height="40"> | 796 | Garnecia Elefantis | SR | Besta-Guerreira / Earth | 2400 / 2000 | — | **Fúria +300** |
| <img src="relatorio-cartas/img/703.png" width="40" height="40"> | 703 | Sengenjin | UR | Besta-Guerreira / Light | 2750 / 2500 | — | **Fúria +400** |

## 🩸 Dreno

Hoje são 7 (4 deles combos); ficam 15. Predadores e carniceiros.

| | # | Carta | Rar. | Tipo / Elem. | ATK / HP | Antes | Depois |
|---|---|---|---|---|---:|---|---|
| <img src="relatorio-cartas/img/565.png" width="40" height="40"> | 565 | Man-Eating Black Shark | R | Peixe / Water | 2100 / 1300 | — | **Dreno 50%** |
| <img src="relatorio-cartas/img/437.png" width="40" height="40"> | 437 | Deepsea Shark | R | Peixe / Water | 1900 / 1600 | — | **Dreno 50%** |
| <img src="relatorio-cartas/img/060.png" width="40" height="40"> | 060 | Great White | N | Peixe / Water | 1600 / 800 | — | **Dreno 50%** |
| <img src="relatorio-cartas/img/596.png" width="40" height="40"> | 596 | Ghoul with an Appetite | R | Zumbi / Dark | 1600 / 1200 | — | **Dreno 50%** |
| <img src="relatorio-cartas/img/702.png" width="40" height="40"> | 702 | Hungry Burger | SR | Guerreiro / Dark | 2000 / 1850 | — | **Dreno 50%** |
| <img src="relatorio-cartas/img/523.png" width="40" height="40"> | 523 | The Bistro Butcher | R | Demônio / Dark | 1800 / 1000 | — | **Dreno 50%** |
| <img src="relatorio-cartas/img/471.png" width="40" height="40"> | 471 | Soul Hunter | SR | Demônio / Dark | 2200 / 1800 | — | **Dreno 50%** |
| <img src="relatorio-cartas/img/111.png" width="40" height="40"> | 111 | Doma The Angel of Silence | R | Fada / Dark | 1600 / 1400 | — | **Dreno 50%** |

## ⚰️ Poder Sombrio GENÉRICO (por Tipo ou Elemento)

Exige mudança de motor: `grave_power` passa a aceitar `filterElement` (hoje só `filterType`). Uma carta por Tipo/Elemento, cada uma conta os monstros do SEU Cemitério daquele Tipo/Elemento. Hoje são 3 (Zumbi, Mago, qualquer); ficam 18.

| | # | Carta | Rar. | Tipo / Elem. | ATK / HP | Antes | Depois |
|---|---|---|---|---|---:|---|---|
| <img src="relatorio-cartas/img/010.png" width="40" height="40"> | 010 | Blackland Fire Dragon | N | Dragão / Dark | 1500 / 800 | — | **Poder Sombrio (+80)** |
| <img src="relatorio-cartas/img/618.png" width="40" height="40"> | 618 | Warrior of Tradition | R | Guerreiro / Dark | 1900 / 1700 | — | **Poder Sombrio (+80)** |
| <img src="relatorio-cartas/img/802.png" width="40" height="40"> | 802 | Baron of the Fiend Sword | N | Demônio / Dark | 1550 / 800 | — | **Poder Sombrio (+80)** |
| <img src="relatorio-cartas/img/483.png" width="40" height="40"> | 483 | Garvas | R | Besta / Earth | 2000 / 1700 | — | **Poder Sombrio (+80)** |
| <img src="relatorio-cartas/img/388.png" width="40" height="40"> | 388 | Pendulum Machine | R | Máquina / Dark | 1750 / 2000 | — | **Poder Sombrio (+80)** |
| <img src="relatorio-cartas/img/614.png" width="40" height="40"> | 614 | Hunter Spider | R | Inseto / Earth | 1600 / 1400 | — | **Poder Sombrio (+80)** |
| <img src="relatorio-cartas/img/150.png" width="40" height="40"> | 150 | Akihiron | R | Aqua / Water | 1700 / 1400 | — | **Poder Sombrio (+80)** |
| <img src="relatorio-cartas/img/638.png" width="40" height="40"> | 638 | Queen of Autumn Leaves | R | Planta / Earth | 1800 / 1500 | — | **Poder Sombrio (+80)** |
| <img src="relatorio-cartas/img/426.png" width="40" height="40"> | 426 | Stone Dragon | SR | Rocha / Earth | 2000 / 2300 | — | **Poder Sombrio (+100)** |
| <img src="relatorio-cartas/img/458.png" width="40" height="40"> | 458 | Kaminari Attack | R | Trovão / Thunder | 1900 / 1400 | — | **Poder Sombrio (+80)** |
| <img src="relatorio-cartas/img/168.png" width="40" height="40"> | 168 | Darkfire Dragon | R | Dragão / Fire | 1500 / 1250 | — | **Poder Sombrio (+80)** |
| <img src="relatorio-cartas/img/720.png" width="40" height="40"> | 720 | Mask of Shine & Dark | SR | Mago / Light | 2000 / 1800 | — | **Poder Sombrio (+100)** |
| <img src="relatorio-cartas/img/636.png" width="40" height="40"> | 636 | Blue-Winged Crown | R | Besta Alada / Wind | 1600 / 1200 | — | **Poder Sombrio (+80)** |
| <img src="relatorio-cartas/img/457.png" width="40" height="40"> | 457 | Stone Ghost | N | Rocha / Earth | 1200 / 1000 | — | **Poder Sombrio (+80)** |
| <img src="relatorio-cartas/img/230.png" width="40" height="40"> | 230 | Rare Fish | R | Peixe / Water | 1500 / 1200 | — | **Poder Sombrio (+80)** |

## 🎯 Caçador GENÉRICO (por Tipo ou Elemento)

Sem mudança de motor (`slayer` já aceita `targetType` ou `targetElement`). Hoje 4 dos 8 caçam Dragão; os novos cobrem outros alvos (elementos seguem o ciclo Fogo>Vento>Terra>Trovão>Água>Fogo: o caçador é do elemento forte contra o alvo).

| | # | Carta | Rar. | Tipo / Elem. | ATK / HP | Antes | Depois |
|---|---|---|---|---|---:|---|---|
| <img src="relatorio-cartas/img/041.png" width="40" height="40"> | 041 | Celtic Guardian | R | Guerreiro / Light | 1400 / 1200 | — | **Caçador Zumbi (+500)** |
| <img src="relatorio-cartas/img/806.png" width="40" height="40"> | 806 | Gearfried the Iron Knight | R | Guerreiro / Earth | 1800 / 1600 | — | **Caçador Máquina (+400)** |
| <img src="relatorio-cartas/img/473.png" width="40" height="40"> | 473 | Vermillion Sparrow | R | Piro / Fire | 1900 / 1500 | — | **Caçador Inseto (+500)** |
| <img src="relatorio-cartas/img/378.png" width="40" height="40"> | 378 | Swordstalker | R | Guerreiro / Dark | 2000 / 1600 | — | **Caçador Besta (+400)** |
| <img src="relatorio-cartas/img/551.png" width="40" height="40"> | 551 | Dark Elf | R | Mago / Dark | 2000 / 800 | — | **Caçador Fada (+500)** |
| <img src="relatorio-cartas/img/425.png" width="40" height="40"> | 425 | Thunder Dragon | R | Trovão / Thunder | 1600 / 1500 | — | **Caçador Água (+500)** |
| <img src="relatorio-cartas/img/431.png" width="40" height="40"> | 431 | Ice Water | N | Aqua / Water | 1150 / 900 | — | **Caçador Fogo (+600)** |
| <img src="relatorio-cartas/img/291.png" width="40" height="40"> | 291 | Fireyarou | N | Piro / Fire | 1300 / 1000 | — | **Caçador Vento (+500)** |
| <img src="relatorio-cartas/img/464.png" width="40" height="40"> | 464 | Wing Eagle | R | Besta Alada / Wind | 1800 / 1500 | — | **Caçador Terra (+400)** |
| <img src="relatorio-cartas/img/531.png" width="40" height="40"> | 531 | Mystical Sand | SR | Rocha / Dark | 2100 / 1700 | — | **Caçador Luz (+300)** |

## 📉 Enfraquecer em SR/UR

Hoje 6 cartas (1 SR, 0 UR). Entram 9 cartas SR/UR: SR 15% (golpe), UR 20% (golpe) ou 25% (morte).

| | # | Carta | Rar. | Tipo / Elem. | ATK / HP | Antes | Depois |
|---|---|---|---|---|---:|---|---|
| <img src="relatorio-cartas/img/087.png" width="40" height="40"> | 087 | Dark Chimera | SR | Demônio / Dark | 2100 / 1900 | — | **Enfraquecer 15%** |
| <img src="relatorio-cartas/img/385.png" width="40" height="40"> | 385 | Bickuribox | SR | Demônio / Dark | 2300 / 2000 | — | **Enfraquecer 15%** |
| <img src="relatorio-cartas/img/778.png" width="40" height="40"> | 778 | Archfiend of Gilfer | SR | Demônio / Dark | 2200 / 2500 | — | **Enfraquecer 15%** |
| <img src="relatorio-cartas/img/084.png" width="40" height="40"> | 084 | Reaper of the Cards | SR | Demônio / Dark | 1800 / 2000 | — | **Enfraquecer 15%** |
| <img src="relatorio-cartas/img/709.png" width="40" height="40"> | 709 | Chakra | SR | Demônio / Dark | 2450 / 2000 | — | **Enfraquecer 30%** |
| <img src="relatorio-cartas/img/812.png" width="40" height="40"> | 812 | Dark Necrofear | UR | Demônio / Dark | 2200 / 2800 | — | **Enfraquecer 20%** |
| <img src="relatorio-cartas/img/085.png" width="40" height="40"> | 085 | King of Yamimakai | UR | Demônio / Dark | 2600 / 2300 | — | **Enfraquecer 20%** |
| <img src="relatorio-cartas/img/360.png" width="40" height="40"> | 360 | Zera the Mant | UR | Demônio / Dark | 2800 / 2300 | — | **Enfraquecer 25%** |
| <img src="relatorio-cartas/img/888.png" width="40" height="40"> | 888 | Dark Sage | UR | Mago / Dark | 2800 / 3200 | — | **Enfraquecer 20%** |

## 🕯️ Legado

Hoje são 8; ficam 16. Espíritos, mortos e cascas: ao morrer, dividem % do ATK/HP entre os sobreviventes.

| | # | Carta | Rar. | Tipo / Elem. | ATK / HP | Antes | Depois |
|---|---|---|---|---|---:|---|---|
| <img src="relatorio-cartas/img/545.png" width="40" height="40"> | 545 | Skelgon | R | Zumbi / Dark | 1700 / 1900 | — | **Legado 40%/40%** |
| <img src="relatorio-cartas/img/097.png" width="40" height="40"> | 097 | Dragon Zombie | N | Zumbi / Dark | 1600 / 800 | — | **Legado 40%/40%** |
| <img src="relatorio-cartas/img/564.png" width="40" height="40"> | 564 | Great Mammoth of Goldfine | SR | Zumbi / Dark | 2200 / 1800 | — | **Legado 50%/50%** |
| <img src="relatorio-cartas/img/780.png" width="40" height="40"> | 780 | The Gross Ghost of Fled Dreams | R | Demônio / Dark | 1300 / 1800 | — | **Legado 40%/40%** |
| <img src="relatorio-cartas/img/563.png" width="40" height="40"> | 563 | Wretched Ghost of the Attic | N | Demônio / Dark | 550 / 400 | — | **Legado 30%/30%** |
| <img src="relatorio-cartas/img/153.png" width="40" height="40"> | 153 | Dokuroizo the Grim Reaper | N | Zumbi / Dark | 900 / 1200 | — | **Legado 40%/40%** |
| <img src="relatorio-cartas/img/779.png" width="40" height="40"> | 779 | The Portrait's Secret | R | Demônio / Earth | 1200 / 1500 | — | **Legado 30%/30%** |
| <img src="relatorio-cartas/img/804.png" width="40" height="40"> | 804 | Headless Knight | R | Demônio / Earth | 1450 / 1700 | — | **Legado 40%/40%** |

## 🛡️ Sobrevida nos Guardiões do Portão

Kazejin (#372) já tem. Entram Sanga (#371), Suijin (#373) e o Gate Guardian (#374).

| | # | Carta | Rar. | Tipo / Elem. | ATK / HP | Antes | Depois |
|---|---|---|---|---|---:|---|---|
| <img src="relatorio-cartas/img/371.png" width="40" height="40"> | 371 | Sanga of the Thunder | UR | Trovão / Thunder | 2600 / 2200 | — | **Sobrevida** |
| <img src="relatorio-cartas/img/373.png" width="40" height="40"> | 373 | Suijin | UR | Aqua / Water | 2500 / 2400 | — | **Sobrevida** |
| <img src="relatorio-cartas/img/374.png" width="40" height="40"> | 374 | Gate Guardian | UR | Guerreiro / Dark | 3750 / 3400 | — | **Sobrevida** |

## Riscos e como medir

- **Resgate é o maior risco:** são ~56 cartas novas e agora é uma keyword de deck tribal. Precisa de decks tribais no roster do `meta_lab` (Zumbi, Fada, Dragão, Guerreiro, Mago…) com e sem Resgate, mais o confronto contra os brutos. Cada deck tribal precisa de corpos fortes do Tipo: o Resgate revive o *mais forte* do Tipo que não tenha Resgate, por isso as cartas com Resgate são de propósito as mais fracas.
- **Reflexo:** medir um deck de Reflexo (8–14 cartas) contra `brute_*`. Meta: virar counter claro da força bruta sem passar de ~60% no geral.
- **Fúria/Dreno:** são ofensivos; vigiar o `brute+6 Magias` (hoje 65–68% late/end) e o Controle.
- **Poder Sombrio/Caçador genéricos:** só rendem em deck monotemático; testar com os decks `tribe_*`.
- Depois de aplicar: `node sim/meta_lab.mjs --tier=early|mid|late|end`, `node sim/tune_ladder.mjs` (+ `--residual`), `node sim/ladder.mjs --quick`, e checks do AGENTS (`keywords_*`, `duelists_check`).

## Anotações

- [ ] 
