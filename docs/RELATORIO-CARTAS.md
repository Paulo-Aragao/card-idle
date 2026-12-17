# Relatório de cartas e testes — Sacred Cards Idle

> Gerado em 2026-12-17 por `node sim/report_cards.mjs` a partir dos dados reais do jogo (`data/*.json`). Imagens são a ilustração 22×22 ampliada 3× (`python tools/report_images.py`).

## Sumário
1. [Visão geral](#1-visão-geral)
2. [Regras vigentes](#2-regras-vigentes)
3. [Monstros de efeito por keyword](#3-monstros-de-efeito-por-keyword)
4. [Combos: monstros com 2+ keywords](#4-combos-monstros-com-2-keywords)
5. [Monstros sem efeito (resumo)](#5-monstros-sem-efeito-resumo)
6. [Magias e Armadilhas](#6-magias-e-armadilhas)
7. [Equipamentos](#7-equipamentos)
8. [Campos](#8-campos)
9. [Estatísticas dos testes](#9-estatísticas-dos-testes)
10. [Pontos para atacar (observações do dado)](#10-pontos-para-atacar-observações-do-dado)

## 1. Visão geral

| Categoria | Total | Comum | Rara | Super Rara | Ultra Rara | Secreta |
|---|---:|---:|---:|---:|---:|---:|
| Monstros com efeito | 299 | 0 | 136 | 120 | 40 | 3 |
| Monstros sem efeito | 472 | 274 | 122 | 48 | 26 | 2 |
| Magias/Armadilhas | 89 | 17 | 12 | 36 | 21 | 3 |
| Equipamentos | 43 | 0 | 0 | 36 | 4 | 3 |
| Campos | 34 | 0 | 6 | 27 | 1 | 0 |
| **Total** | **937** | 291 | 276 | 267 | 92 | 11 |

**Keywords e quantas cartas as têm** (monstros; combos contam em cada keyword):

| Keyword | Cartas | Efeito |
|---|---:|---|
| 🗡️ Perfurante | 9 | Ao derrotar um inimigo, descarta 2 carta(s) do topo do deck adversário. |
| ☠️ Toque Mortífero | 27 | Ao causar dano de combate a um monstro, destrói-o imediatamente. |
| 🛡️ Sobrevida | 11 | Uma única vez por duelo: ao levar dano letal com HP > 1, resiste com 1 de HP. Depois de usada (ou com 1 de HP), morre normalmente. |
| ⚡ Primeiro Golpe | 25 | Sempre golpeia antes de receber dano, mesmo sem vantagem elemental. Se abater o alvo, não sofre contra-ataque. |
| 🚑 Resgate | 65 | Ao morrer, ressuscita do Cemitério o monstro mais forte do tipo Dinossauro que não tenha Resgate. Ele volta no próximo turno com 50% do HP. |
| 🪞 Reflexo | 14 | Devolve 100% do dano de combate sofrido diretamente ao atacante. |
| 🔥 Fúria | 16 | Ganha +200 ATK permanente sempre que derrota um inimigo. |
| 🩸 Dreno | 15 | Cura o próprio HP em 50% do dano causado em combate. |
| 📣 Recrutar | 11 | Ao morrer, busca o monstro mais forte do tipo Demônio do deck e o coloca no seu lugar no próximo turno. |
| 👻 Ataque Direto | 18 | Ataca o deck inimigo diretamente (-1 carta) sem causar dano ao monstro oposto, mas sofre o ataque inimigo. |
| 🌟 Aura | 11 | Enquanto vivo em campo, concede +300 ATK e +300 HP a todos os aliados do tipo Zumbi. |
| 🚫 Anula Armadilhas | 2 | Enquanto vivo em campo, todas as Armadilhas inimigas são anuladas. |
| ✨ Imune | 5 | Imune a dano e enfraquecimento de Magias e Armadilhas inimigas. |
| ⚰️ Poder Sombrio | 18 | Ganha +80 ATK por cada Dragão no seu Cemitério. |
| 🎯 Caçador | 17 | Ganha +800 ATK por cada monstro do tipo Dragão inimigo em campo ou no Cemitério. |
| 📉 Enfraquecer | 15 | Ao golpear, reduz permanentemente em 10% o ATK atual do monstro oposto (acumula a cada vez). |
| 🕯️ Legado | 16 | Ao morrer, 30% do seu ATK e 30% do seu HP são divididos entre os aliados que sobreviverem ao turno. |
| 🔮 Canalizar | 11 | Sempre que você usa uma Magia ou Armadilha, ganha +15% do ATK e do HP atuais, permanentemente (cresce como juros). |

## 2. Regras vigentes

- **Elenco do duelo:** 3 zonas por lado, deck de 30, iniciativa alternada; sem estrelas/Forja (save v11), foil só estético.
- **Magia/Armadilha em standby:** comprada com alguma zona vazia vai para a mão e só é usada com as 3 zonas cheias (ou deck vazio). **Isentas:** Controle Mental e Monster Reborn (precisam de zona vazia).
- **Cópias:** toda Magia = 1 cópia por deck; monstros até 3; **Deuses Egípcios (#832–#834) = 1 cópia** e `spellproof`.
- **Primeiro Golpe + Toque Mortífero nunca na mesma carta**; o combo vem de Equipamento com afinidade (#301 Guerreiro = Primeiro Golpe, #302 Trevas = Toque Mortífero).
- **Removidos do jogo:** Blue-Eyes Ultimate Dragon (#380/#866) e F.G.D. (#889).
- **Elementos:** Fogo > Vento > Terra > Trovão > Água > Fogo; Luz × Trevas opostos (maior ATK ataca primeiro).

## 3. Monstros de efeito por keyword

Cada carta aparece em todas as keywords que possui (a coluna *Efeitos* mostra o conjunto completo). Ordem: raridade, depois ATK.

### 🗡️ Perfurante (9)

> Ao derrotar um inimigo, descarta 2 carta(s) do topo do deck adversário. _(exemplo: Killer Needle)_

Raridades: Comum 0 · Rara 6 · Super Rara 1 · Ultra Rara 1 · Secreta 1 · ATK médio 1517

| | # | Carta | Raridade | Tipo / Elem. | ATK / HP | Efeitos | Drop |
|---|---|---|---|---|---:|---|---|
| <img src="relatorio-cartas/img/832.png" width="48" height="48" alt="832"> | 832 | **Obelisk the Tormentor** | 🌈 Secreta | Divino / Luz | 4000 / 4000 | **Perfurante 1** + **Imune a Efeitos** | ishizu-ishtar:5 0.4%, inf 0.32% |
| <img src="relatorio-cartas/img/871.png" width="48" height="48" alt="871"> | 871 | **Des Volstgalph** | 🟣 Ultra Rara | Dragão / Terra | 2200 / 1700 | **Perfurante 1** | seto-kaiba:5 1.6% |
| <img src="relatorio-cartas/img/877.png" width="48" height="48" alt="877"> | 877 | **Exarion Universe** | 🟡 Super Rara | Besta-Guerreira / Trevas | 1800 / 1900 | **Perfurante 1** | yami-bakura:3 4.5% |
| <img src="relatorio-cartas/img/053.png" width="48" height="48" alt="053"> | 053 | **Killer Needle** | 🔵 Rara | Inseto / Terra | 1200 / 1000 | **Perfurante 2** | weevil-underwood:1 4.29% |
| <img src="relatorio-cartas/img/774.png" width="48" height="48" alt="774"> | 774 | **Drill Bug** | 🔵 Rara | Inseto / Terra | 1100 / 200 | **Perfurante 1** | tristan-taylor:4 8.7% |
| <img src="relatorio-cartas/img/114.png" width="48" height="48" alt="114"> | 114 | **White Magical Hat** | 🔵 Rara | Mago / Luz | 1000 / 700 | **Perfurante 1** | maximillion-pegasus:2 6.11% |
| <img src="relatorio-cartas/img/116.png" width="48" height="48" alt="116"> | 116 | **Nightmare Scorpion** | 🔵 Rara | Inseto / Terra | 900 / 800 | **Perfurante 1** | weevil-underwood:3 9.21%, weevil-underwood:2 5.5% (+1) |
| <img src="relatorio-cartas/img/562.png" width="48" height="48" alt="562"> | 562 | **Needle Worm** | 🔵 Rara | Inseto / Terra | 750 / 600 | **Perfurante 3** | tea-gardner:3 6.5% |
| <img src="relatorio-cartas/img/141.png" width="48" height="48" alt="141"> | 141 | **Spiked Snail** | 🔵 Rara | Inseto / Trevas | 700 / 1300 | **Perfurante 1** | weevil-underwood:2 5.5%, weevil-underwood:1 4.29% |

### ☠️ Toque Mortífero (27)

> Ao causar dano de combate a um monstro, destrói-o imediatamente. _(exemplo: Hitotsu-Me Giant)_

Raridades: Comum 0 · Rara 19 · Super Rara 8 · Ultra Rara 0 · Secreta 0 · ATK médio 913

| | # | Carta | Raridade | Tipo / Elem. | ATK / HP | Efeitos | Drop |
|---|---|---|---|---|---:|---|---|
| <img src="relatorio-cartas/img/078.png" width="48" height="48" alt="078"> | 078 | **Axe Raider** | 🟡 Super Rara | Guerreiro / Terra | 1700 / 1150 | **Toque Mortífero** | valon:2 8.09% |
| <img src="relatorio-cartas/img/043.png" width="48" height="48" alt="043"> | 043 | **Karbonala Warrior** | 🟡 Super Rara | Guerreiro / Terra | 1500 / 1200 | **Toque Mortífero** | yugi-muto:2 6.55% |
| <img src="relatorio-cartas/img/093.png" width="48" height="48" alt="093"> | 093 | **Zanki** | 🟡 Super Rara | Guerreiro / Terra | 1500 / 1700 | **Toque Mortífero** | para:4 9.09% |
| <img src="relatorio-cartas/img/736.png" width="48" height="48" alt="736"> | 736 | **Blast Sphere** | 🟡 Super Rara | Máquina / Fogo | 1400 / 1400 | **Toque Mortífero** | bandit-keith:4 4.5%, bandit-keith:5 4.5% |
| <img src="relatorio-cartas/img/095.png" width="48" height="48" alt="095"> | 095 | **Crass Clown** | 🟡 Super Rara | Demônio / Trevas | 1350 / 1400 | **Toque Mortífero** | umbra:2 4.58% |
| <img src="relatorio-cartas/img/163.png" width="48" height="48" alt="163"> | 163 | **Lisark** | 🟡 Super Rara | Besta / Vento | 1300 / 1300 | **Toque Mortífero** | alister:1 5.63% |
| <img src="relatorio-cartas/img/054.png" width="48" height="48" alt="054"> | 054 | **Gokibore** | 🟡 Super Rara | Inseto / Terra | 1200 / 1400 | **Toque Mortífero** | weevil-underwood:3 4.6%, weevil-underwood:2 2.75% (+1) |
| <img src="relatorio-cartas/img/070.png" width="48" height="48" alt="070"> | 070 | **Fiend Kraken** | 🟡 Super Rara | Aqua / Água | 1200 / 1400 | **Toque Mortífero** | mako-tsunami:5 10.19%, mako-tsunami:4 7.84% (+2) |
| <img src="relatorio-cartas/img/003.png" width="48" height="48" alt="003"> | 003 | **Hitotsu-Me Giant** | 🔵 Rara | Besta-Guerreira / Trevas | 1200 / 1000 | **Toque Mortífero** | joey-wheeler:1 8.18% |
| <img src="relatorio-cartas/img/120.png" width="48" height="48" alt="120"> | 120 | **Dream Clown** | 🔵 Rara | Guerreiro / Trevas | 1200 / 900 | **Toque Mortífero** | yami-yugi:1 3.46% |
| <img src="relatorio-cartas/img/151.png" width="48" height="48" alt="151"> | 151 | **Rhaimundos of the Red Sword** | 🔵 Rara | Guerreiro / Água | 1200 / 1300 | **Toque Mortífero** | valon:1 7.89% |
| <img src="relatorio-cartas/img/256.png" width="48" height="48" alt="256"> | 256 | **D.D. Warrior** | 🔵 Rara | Guerreiro / Trevas | 1200 / 1000 | **Toque Mortífero** | duke-devlin:3 5.91% |
| <img src="relatorio-cartas/img/076.png" width="48" height="48" alt="076"> | 076 | **Krokodilus** | 🔵 Rara | Réptil / Água | 1100 / 1200 | **Toque Mortífero** | mokuba-kaiba:4 14.04%, mokuba-kaiba:5 13.19% (+2) |
| <img src="relatorio-cartas/img/133.png" width="48" height="48" alt="133"> | 133 | **Charubin the Fire Knight** | 🔵 Rara | Piro / Fogo | 1100 / 800 | **Toque Mortífero** | marik-ishtar:1 6% |
| <img src="relatorio-cartas/img/138.png" width="48" height="48" alt="138"> | 138 | **Dragon Statue** | 🔵 Rara | Guerreiro / Terra | 1100 / 900 | **Toque Mortífero** | para:2 7.14% |
| <img src="relatorio-cartas/img/028.png" width="48" height="48" alt="028"> | 028 | **Rock Ogre Grotto #1** | 🔵 Rara | Rocha / Terra | 800 / 1200 | **Toque Mortífero** | odion:1 6.25% |
| <img src="relatorio-cartas/img/155.png" width="48" height="48" alt="155"> | 155 | **Larvas** | 🔵 Rara | Besta / Terra | 800 / 1000 | **Toque Mortífero** | solomon-muto:1 6.43% |
| <img src="relatorio-cartas/img/158.png" width="48" height="48" alt="158"> | 158 | **Man Eater** | 🔵 Rara | Planta / Terra | 800 / 600 | **Toque Mortífero** | tristan-taylor:2 9.17% |
| <img src="relatorio-cartas/img/144.png" width="48" height="48" alt="144"> | 144 | **Djinn the Watcher of the Wind** | 🔵 Rara | Mago / Vento | 700 / 900 | **Toque Mortífero** | yugi-muto:1 8.18% |
| <img src="relatorio-cartas/img/154.png" width="48" height="48" alt="154"> | 154 | **Fire Reaper** | 🔵 Rara | Zumbi / Fogo | 700 / 500 | **Toque Mortífero** | bakura:2 7.86% |
| <img src="relatorio-cartas/img/501.png" width="48" height="48" alt="501"> | 501 | **Man-Eater Bug** | 🔵 Rara | Inseto / Terra | 450 / 600 | **Toque Mortífero** | bakura:3 11% |
| <img src="relatorio-cartas/img/410.png" width="48" height="48" alt="410"> | 410 | **Karakuri Spider** | 🔵 Rara | Máquina / Terra | 400 / 500 | **Toque Mortífero** | tristan-taylor:2 4.58% |
| <img src="relatorio-cartas/img/393.png" width="48" height="48" alt="393"> | 393 | **Zone Eater** | 🔵 Rara | Aqua / Água | 250 / 200 | **Toque Mortífero** | serenity-wheeler:1 2.81% |
| <img src="relatorio-cartas/img/394.png" width="48" height="48" alt="394"> | 394 | **Steel Scorpion** | 🔵 Rara | Máquina / Terra | 250 / 300 | **Toque Mortífero** | tristan-taylor:1 3.75% |
| <img src="relatorio-cartas/img/399.png" width="48" height="48" alt="399"> | 399 | **Swordsman from a Distant Land** | 🔵 Rara | Guerreiro / Terra | 250 / 250 | **Toque Mortífero** | tristan-taylor:1 3.75% |
| <img src="relatorio-cartas/img/731.png" width="48" height="48" alt="731"> | 731 | **Relinquished** | 🔵 Rara | Mago / Trevas | 0 / 300 | **Dreno 100%** + **Toque Mortífero** | — |
| <img src="relatorio-cartas/img/734.png" width="48" height="48" alt="734"> | 734 | **Thousand-Eyes Restrict** | 🔵 Rara | Mago / Trevas | 0 / 300 | **Dreno 100%** + **Toque Mortífero** | yugi-muto:2 6.55% |

### 🛡️ Sobrevida (11)

> Uma única vez por duelo: ao levar dano letal com HP > 1, resiste com 1 de HP. Depois de usada (ou com 1 de HP), morre normalmente. _(exemplo: Mystical Elf)_

Raridades: Comum 0 · Rara 2 · Super Rara 5 · Ultra Rara 4 · Secreta 0 · ATK médio 1323

| | # | Carta | Raridade | Tipo / Elem. | ATK / HP | Efeitos | Drop |
|---|---|---|---|---|---:|---|---|
| <img src="relatorio-cartas/img/371.png" width="48" height="48" alt="371"> | 371 | **Sanga of the Thunder** | 🟣 Ultra Rara | Trovão / Trovão | 2600 / 2200 | **Sobrevida** | para:1 0.44% |
| <img src="relatorio-cartas/img/373.png" width="48" height="48" alt="373"> | 373 | **Suijin** | 🟣 Ultra Rara | Aqua / Água | 2500 / 2400 | **Sobrevida** | para:1 0.44% |
| <img src="relatorio-cartas/img/372.png" width="48" height="48" alt="372"> | 372 | **Kazejin** | 🟣 Ultra Rara | Mago / Vento | 2400 / 2200 | **Sobrevida** | para:1 0.44% |
| <img src="relatorio-cartas/img/797.png" width="48" height="48" alt="797"> | 797 | **Total Defense Shogun** | 🟣 Ultra Rara | Guerreiro / Trevas | 1550 / 2500 | **Sobrevida** | rafael:5 1.6% |
| <img src="relatorio-cartas/img/838.png" width="48" height="48" alt="838"> | 838 | **Rocket Warrior** | 🟡 Super Rara | Guerreiro / Terra | 1500 / 1300 | **Sobrevida** | valon:2 3.24% |
| <img src="relatorio-cartas/img/074.png" width="48" height="48" alt="074"> | 074 | **Giant Soldier of Stone** | 🟡 Super Rara | Rocha / Terra | 1300 / 2000 | **Sobrevida** | para:5 4.5%, para:3 2.24% (+1) |
| <img src="relatorio-cartas/img/002.png" width="48" height="48" alt="002"> | 002 | **Mystical Elf** | 🟡 Super Rara | Mago / Luz | 800 / 2000 | **Sobrevida** | ishizu-ishtar:1 1.91% |
| <img src="relatorio-cartas/img/758.png" width="48" height="48" alt="758"> | 758 | **Big Shield Gardna** | 🟡 Super Rara | Guerreiro / Terra | 100 / 2600 | **Sobrevida** | yami-yugi:2 3.24% |
| <img src="relatorio-cartas/img/362.png" width="48" height="48" alt="362"> | 362 | **Millennium Shield** | 🟡 Super Rara | Guerreiro / Luz | 0 / 3000 | **Sobrevida** | — |
| <img src="relatorio-cartas/img/810.png" width="48" height="48" alt="810"> | 810 | **Revival Jam** | 🔵 Rara | Aqua / Água | 1500 / 500 | **Dreno 50%** + **Sobrevida** | yami-marik:1 3% |
| <img src="relatorio-cartas/img/058.png" width="48" height="48" alt="058"> | 058 | **Kuriboh** | 🔵 Rara | Demônio / Trevas | 300 / 200 | **Sobrevida** | yugi-muto:1 4.09% |

### ⚡ Primeiro Golpe (25)

> Sempre golpeia antes de receber dano, mesmo sem vantagem elemental. Se abater o alvo, não sofre contra-ataque. _(exemplo: Baby Dragon)_

Raridades: Comum 0 · Rara 14 · Super Rara 11 · Ultra Rara 0 · Secreta 0 · ATK médio 1250

| | # | Carta | Raridade | Tipo / Elem. | ATK / HP | Efeitos | Drop |
|---|---|---|---|---|---:|---|---|
| <img src="relatorio-cartas/img/415.png" width="48" height="48" alt="415"> | 415 | **Mechanicalchaser** | 🟡 Super Rara | Máquina / Trevas | 1850 / 800 | **Primeiro Golpe** | valon:1 1.58% |
| <img src="relatorio-cartas/img/015.png" width="48" height="48" alt="015"> | 015 | **Flame Swordsman** | 🟡 Super Rara | Guerreiro / Fogo | 1800 / 1600 | **Primeiro Golpe** | joey-wheeler:3 4.5%, joey-wheeler:4 4.5% (+2) |
| <img src="relatorio-cartas/img/066.png" width="48" height="48" alt="066"> | 066 | **Kojikocy** | 🟡 Super Rara | Guerreiro / Terra | 1500 / 1200 | **Primeiro Golpe** | joey-wheeler:3 4.5%, joey-wheeler:4 4.5% (+2) |
| <img src="relatorio-cartas/img/136.png" width="48" height="48" alt="136"> | 136 | **Witty Phantom** | 🟡 Super Rara | Demônio / Trevas | 1400 / 1300 | **Primeiro Golpe** | umbra:3 8.64%, umbra:2 4.58% |
| <img src="relatorio-cartas/img/149.png" width="48" height="48" alt="149"> | 149 | **Lord of the Lamp** | 🟡 Super Rara | Demônio / Trevas | 1400 / 1200 | **Primeiro Golpe** | bakura:3 11%, bakura:4 11% |
| <img src="relatorio-cartas/img/006.png" width="48" height="48" alt="006"> | 006 | **Feral Imp** | 🟡 Super Rara | Demônio / Trevas | 1300 / 1400 | **Primeiro Golpe** | umbra:3 8.64%, umbra:2 4.58% |
| <img src="relatorio-cartas/img/062.png" width="48" height="48" alt="062"> | 062 | **Harpie Lady** | 🟡 Super Rara | Besta Alada / Vento | 1300 / 1400 | **Primeiro Golpe** | mai-valentine:4 11%, mai-valentine:5 11% (+2) |
| <img src="relatorio-cartas/img/027.png" width="48" height="48" alt="027"> | 027 | **Beaver Warrior** | 🟡 Super Rara | Besta-Guerreira / Terra | 1200 / 1500 | **Primeiro Golpe** | joey-wheeler:1 4.09% |
| <img src="relatorio-cartas/img/046.png" width="48" height="48" alt="046"> | 046 | **Griffore** | 🟡 Super Rara | Besta / Terra | 1200 / 1500 | **Primeiro Golpe** | solomon-muto:4 8.16% |
| <img src="relatorio-cartas/img/049.png" width="48" height="48" alt="049"> | 049 | **Big Insect** | 🟡 Super Rara | Inseto / Terra | 1200 / 1500 | **Primeiro Golpe** | weevil-underwood:5 8.36%, weevil-underwood:4 7.52% (+1) |
| <img src="relatorio-cartas/img/128.png" width="48" height="48" alt="128"> | 128 | **LaMoon** | 🟡 Super Rara | Mago / Luz | 1200 / 1700 | **Primeiro Golpe** | rebecca-hawkins:4 11% |
| <img src="relatorio-cartas/img/829.png" width="48" height="48" alt="829"> | 829 | **Sonic Bird** | 🔵 Rara | Besta Alada / Vento | 1400 / 1000 | **Primeiro Golpe** | mai-valentine:3 7.07%, mai-valentine:2 3.93% (+1) |
| <img src="relatorio-cartas/img/025.png" width="48" height="48" alt="025"> | 025 | **Horn Imp** | 🔵 Rara | Demônio / Trevas | 1300 / 1000 | **Primeiro Golpe** | umbra:1 5% |
| <img src="relatorio-cartas/img/064.png" width="48" height="48" alt="064"> | 064 | **Tiger Axe** | 🔵 Rara | Besta-Guerreira / Terra | 1300 / 1100 | **Primeiro Golpe** | yugi-muto:1 8.18% |
| <img src="relatorio-cartas/img/077.png" width="48" height="48" alt="077"> | 077 | **Grappler** | 🔵 Rara | Réptil / Água | 1300 / 1200 | **Primeiro Golpe** | odion:4 18.78%, odion:1 6.25% |
| <img src="relatorio-cartas/img/119.png" width="48" height="48" alt="119"> | 119 | **Trial of Nightmare** | 🔵 Rara | Demônio / Trevas | 1300 / 900 | **Primeiro Golpe** | umbra:4 22% |
| <img src="relatorio-cartas/img/004.png" width="48" height="48" alt="004"> | 004 | **Baby Dragon** | 🔵 Rara | Dragão / Terra | 1200 / 700 | **Primeiro Golpe** | rex-raptor:1 4.5% |
| <img src="relatorio-cartas/img/047.png" width="48" height="48" alt="047"> | 047 | **Torike** | 🔵 Rara | Besta / Terra | 1200 / 600 | **Primeiro Golpe** | solomon-muto:1 6.43% |
| <img src="relatorio-cartas/img/061.png" width="48" height="48" alt="061"> | 061 | **Wolf** | 🔵 Rara | Besta / Terra | 1200 / 800 | **Primeiro Golpe** | solomon-muto:3 9.29% |
| <img src="relatorio-cartas/img/065.png" width="48" height="48" alt="065"> | 065 | **Silver Fang** | 🔵 Rara | Besta / Terra | 1200 / 800 | **Primeiro Golpe** | yugi-muto:4 22% |
| <img src="relatorio-cartas/img/299.png" width="48" height="48" alt="299"> | 299 | **Sonic Maid** | 🔵 Rara | Guerreiro / Luz | 1200 / 900 | **Primeiro Golpe** | rafael:2 6.25% |
| <img src="relatorio-cartas/img/110.png" width="48" height="48" alt="110"> | 110 | **Hero of the East** | 🔵 Rara | Guerreiro / Terra | 1100 / 1000 | **Primeiro Golpe** | para:1 7.28% |
| <img src="relatorio-cartas/img/293.png" width="48" height="48" alt="293"> | 293 | **Masaki the Legendary Swordsman** | 🔵 Rara | Guerreiro / Luz | 1100 / 1100 | **Primeiro Golpe** | rafael:2 6.25% |
| <img src="relatorio-cartas/img/262.png" width="48" height="48" alt="262"> | 262 | **The Little Swordsman of Aile** | 🔵 Rara | Guerreiro / Água | 800 / 1300 | **Primeiro Golpe** | valon:2 8.09% |
| <img src="relatorio-cartas/img/469.png" width="48" height="48" alt="469"> | 469 | **Armed Ninja** | 🔵 Rara | Guerreiro / Água | 300 / 300 | **Primeiro Golpe** | yugi-muto:1 4.09% |

### 🚑 Resgate (65)

> Ao morrer, ressuscita do Cemitério o monstro mais forte do tipo Dinossauro que não tenha Resgate. Ele volta no próximo turno com 50% do HP. _(exemplo: Sword Arm of Dragon)_

Raridades: Comum 0 · Rara 30 · Super Rara 34 · Ultra Rara 1 · Secreta 0 · ATK médio 1118

| | # | Carta | Raridade | Tipo / Elem. | ATK / HP | Efeitos | Drop |
|---|---|---|---|---|---:|---|---|
| <img src="relatorio-cartas/img/874.png" width="48" height="48" alt="874"> | 874 | **Mystical Beast of Serket** | 🟣 Ultra Rara | Fada / Terra | 2500 / 2000 | **Resgate Fada** | odion:5 1.6%, odion:3 1.47% (+1) |
| <img src="relatorio-cartas/img/073.png" width="48" height="48" alt="073"> | 073 | **Kairyu-Shin** | 🟡 Super Rara | Serpente Marinha / Água | 1800 / 1500 | **Resgate Serpente Marinha** | dartz:4 11%, dartz:2 5% |
| <img src="relatorio-cartas/img/582.png" width="48" height="48" alt="582"> | 582 | **Dark Witch** | 🟡 Super Rara | Fada / Luz | 1800 / 1700 | **Resgate Fada** | ishizu-ishtar:4 11%, ishizu-ishtar:5 11% |
| <img src="relatorio-cartas/img/795.png" width="48" height="48" alt="795"> | 795 | **Dunames Dark Witch** | 🟡 Super Rara | Fada / Luz | 1800 / 1050 | **Resgate Fada** | serenity-wheeler:5 6.33% |
| <img src="relatorio-cartas/img/011.png" width="48" height="48" alt="011"> | 011 | **Sword Arm of Dragon** | 🟡 Super Rara | Dinossauro / Terra | 1750 / 2030 | **Resgate Dinossauro** | rex-raptor:5 11%, rex-raptor:4 7.55% (+2) |
| <img src="relatorio-cartas/img/845.png" width="48" height="48" alt="845"> | 845 | **Darkfire Soldier #1** | 🟡 Super Rara | Piro / Fogo | 1700 / 1150 | **Resgate Piro** | marik-ishtar:2 6.88% |
| <img src="relatorio-cartas/img/357.png" width="48" height="48" alt="357"> | 357 | **Yamadron** | 🟡 Super Rara | Dragão / Luz | 1600 / 1800 | **Resgate Dragão** | — |
| <img src="relatorio-cartas/img/625.png" width="48" height="48" alt="625"> | 625 | **Fairy of the Fountain** | 🟡 Super Rara | Aqua / Água | 1600 / 1100 | **Resgate Aqua** | serenity-wheeler:4 5.8%, serenity-wheeler:3 4.06% |
| <img src="relatorio-cartas/img/759.png" width="48" height="48" alt="759"> | 759 | **Doll of Demise** | 🟡 Super Rara | Demônio / Terra | 1600 / 1700 | **Resgate Demônio** | bandit-keith:5 11% |
| <img src="relatorio-cartas/img/860.png" width="48" height="48" alt="860"> | 860 | **Embodiment of Apophis** | 🟡 Super Rara | Réptil / Terra | 1600 / 1800 | **Resgate Réptil** | odion:3 11%, odion:5 11% (+2) |
| <img src="relatorio-cartas/img/494.png" width="48" height="48" alt="494"> | 494 | **Rainbow Marine Mermaid** | 🟡 Super Rara | Peixe / Água | 1550 / 1700 | **Resgate Peixe** | serenity-wheeler:5 6.33% |
| <img src="relatorio-cartas/img/051.png" width="48" height="48" alt="051"> | 051 | **Armored Lizard** | 🟡 Super Rara | Réptil / Água | 1500 / 1200 | **Resgate Réptil** | odion:1 3.13% |
| <img src="relatorio-cartas/img/125.png" width="48" height="48" alt="125"> | 125 | **Faith Bird** | 🟡 Super Rara | Besta Alada / Luz | 1500 / 1100 | **Resgate Besta Alada** | yugi-muto:4 11%, yugi-muto:5 11% |
| <img src="relatorio-cartas/img/353.png" width="48" height="48" alt="353"> | 353 | **Takriminos** | 🟡 Super Rara | Serpente Marinha / Água | 1500 / 1200 | **Resgate Serpente Marinha** | dartz:1 3.46% |
| <img src="relatorio-cartas/img/355.png" width="48" height="48" alt="355"> | 355 | **Megasonic Eye** | 🟡 Super Rara | Máquina / Trevas | 1500 / 1800 | **Resgate Máquina** | valon:4 11% |
| <img src="relatorio-cartas/img/462.png" width="48" height="48" alt="462"> | 462 | **The Immortal of Thunder** | 🟡 Super Rara | Trovão / Trovão | 1500 / 1300 | **Resgate Trovão** | espa-roba:3 7.74% |
| <img src="relatorio-cartas/img/631.png" width="48" height="48" alt="631"> | 631 | **Maiden of the Moonlight** | 🟡 Super Rara | Mago / Luz | 1500 / 1300 | **Resgate Mago** | tea-gardner:3 6.5% |
| <img src="relatorio-cartas/img/637.png" width="48" height="48" alt="637"> | 637 | **Trent** | 🟡 Super Rara | Planta / Terra | 1500 / 1800 | **Resgate Planta** | yami-marik:3 11%, yami-marik:4 11% |
| <img src="relatorio-cartas/img/433.png" width="48" height="48" alt="433"> | 433 | **Ancient Elf** | 🟡 Super Rara | Mago / Luz | 1450 / 1200 | **Resgate Mago** | serenity-wheeler:5 6.33%, serenity-wheeler:4 5.8% |
| <img src="relatorio-cartas/img/117.png" width="48" height="48" alt="117"> | 117 | **Spirit of the Books** | 🟡 Super Rara | Besta Alada / Vento | 1400 / 1200 | **Resgate Besta Alada** | noah-kaiba:3 11%, noah-kaiba:2 7.86% |
| <img src="relatorio-cartas/img/460.png" width="48" height="48" alt="460"> | 460 | **Bolt Escargot** | 🟡 Super Rara | Trovão / Trovão | 1400 / 1500 | **Resgate Trovão** | espa-roba:3 7.74% |
| <img src="relatorio-cartas/img/724.png" width="48" height="48" alt="724"> | 724 | **Space Megatron** | 🟡 Super Rara | Máquina / Trevas | 1400 / 2000 | **Resgate Máquina** | bandit-keith:3 9.56% |
| <img src="relatorio-cartas/img/765.png" width="48" height="48" alt="765"> | 765 | **Little-Winguard** | 🟡 Super Rara | Guerreiro / Luz | 1400 / 1800 | **Resgate Guerreiro** | rafael:1 3.46% |
| <img src="relatorio-cartas/img/808.png" width="48" height="48" alt="808"> | 808 | **Worm Drake** | 🟡 Super Rara | Réptil / Terra | 1400 / 1500 | **Resgate Réptil** | odion:3 11%, odion:5 11% (+2) |
| <img src="relatorio-cartas/img/641.png" width="48" height="48" alt="641"> | 641 | **Invader of the Throne** | 🟡 Super Rara | Guerreiro / Terra | 1350 / 1700 | **Resgate Guerreiro** | valon:3 11% |
| <img src="relatorio-cartas/img/091.png" width="48" height="48" alt="091"> | 091 | **Mystic Horseman** | 🟡 Super Rara | Besta / Terra | 1300 / 1550 | **Resgate Besta** | solomon-muto:5 11% |
| <img src="relatorio-cartas/img/470.png" width="48" height="48" alt="470"> | 470 | **Magical Ghost** | 🟡 Super Rara | Zumbi / Trevas | 1300 / 1400 | **Resgate Zumbi** | bonz:4 8.06%, bonz:2 5.5% |
| <img src="relatorio-cartas/img/517.png" width="48" height="48" alt="517"> | 517 | **Sand Stone** | 🟡 Super Rara | Rocha / Terra | 1300 / 1600 | **Resgate Rocha** | para:3 5.6% |
| <img src="relatorio-cartas/img/626.png" width="48" height="48" alt="626"> | 626 | **Amazon of the Seas** | 🟡 Super Rara | Peixe / Água | 1300 / 1400 | **Resgate Peixe** | dartz:3 11% |
| <img src="relatorio-cartas/img/287.png" width="48" height="48" alt="287"> | 287 | **Ogre of the Black Shadow** | 🟡 Super Rara | Besta-Guerreira / Trevas | 1200 / 1400 | **Resgate Besta-Guerreira** | rare-hunter:3 8.78% |
| <img src="relatorio-cartas/img/468.png" width="48" height="48" alt="468"> | 468 | **Queen Bird** | 🟡 Super Rara | Besta Alada / Vento | 1200 / 2000 | **Resgate Besta Alada** | mai-valentine:4 11%, mai-valentine:3 7.07% |
| <img src="relatorio-cartas/img/497.png" width="48" height="48" alt="497"> | 497 | **Yado Karu** | 🟡 Super Rara | Aqua / Água | 900 / 1700 | **Resgate Aqua** | yami-marik:2 4.58% |
| <img src="relatorio-cartas/img/416.png" width="48" height="48" alt="416"> | 416 | **Blocker** | 🟡 Super Rara | Máquina / Trevas | 850 / 1800 | **Resgate Máquina** | bandit-keith:2 6.55% |
| <img src="relatorio-cartas/img/170.png" width="48" height="48" alt="170"> | 170 | **Spirit of the Harp** | 🟡 Super Rara | Fada / Luz | 800 / 2000 | **Resgate Fada** | rebecca-hawkins:4 11%, rebecca-hawkins:5 11% (+1) |
| <img src="relatorio-cartas/img/807.png" width="48" height="48" alt="807"> | 807 | **Humanoid Slime** | 🟡 Super Rara | Aqua / Água | 800 / 2000 | **Resgate Aqua** | yami-marik:1 3% |
| <img src="relatorio-cartas/img/251.png" width="48" height="48" alt="251"> | 251 | **Enchanting Mermaid** | 🔵 Rara | Peixe / Água | 1200 / 900 | **Resgate Peixe** | mako-tsunami:2 7.86%, mako-tsunami:1 4.5% |
| <img src="relatorio-cartas/img/246.png" width="48" height="48" alt="246"> | 246 | **One Who Hunts Souls** | 🔵 Rara | Besta-Guerreira / Trevas | 1100 / 1000 | **Resgate Besta-Guerreira** | rare-hunter:2 10% |
| <img src="relatorio-cartas/img/359.png" width="48" height="48" alt="359"> | 359 | **Three-Legged Zombies** | 🔵 Rara | Zumbi / Trevas | 1100 / 800 | **Resgate Zumbi** | duke-devlin:3 11.82% |
| <img src="relatorio-cartas/img/573.png" width="48" height="48" alt="573"> | 573 | **Little D** | 🔵 Rara | Dinossauro / Terra | 1100 / 700 | **Resgate Dinossauro** | rex-raptor:4 15.09%, rex-raptor:1 4.5% |
| <img src="relatorio-cartas/img/603.png" width="48" height="48" alt="603"> | 603 | **Fairy Dragon** | 🔵 Rara | Dragão / Luz | 1100 / 1200 | **Resgate Dragão** | rebecca-hawkins:5 22%, rebecca-hawkins:3 13% (+2) |
| <img src="relatorio-cartas/img/612.png" width="48" height="48" alt="612"> | 612 | **Lady of Faith** | 🔵 Rara | Mago / Luz | 1100 / 800 | **Resgate Mago** | rebecca-hawkins:3 13%, rebecca-hawkins:2 9.17% |
| <img src="relatorio-cartas/img/219.png" width="48" height="48" alt="219"> | 219 | **Solitude** | 🔵 Rara | Besta-Guerreira / Trevas | 1050 / 1000 | **Resgate Besta-Guerreira** | yugi-muto:3 16.67% |
| <img src="relatorio-cartas/img/478.png" width="48" height="48" alt="478"> | 478 | **Insect Soldiers of the Sky** | 🔵 Rara | Inseto / Vento | 1000 / 800 | **Resgate Inseto** | tea-gardner:4 14.55% |
| <img src="relatorio-cartas/img/560.png" width="48" height="48" alt="560"> | 560 | **Invader from Another Dimension** | 🔵 Rara | Demônio / Trevas | 950 / 1400 | **Resgate Demônio** | yami-bakura:1 6% |
| <img src="relatorio-cartas/img/146.png" width="48" height="48" alt="146"> | 146 | **Temple of Skulls** | 🔵 Rara | Zumbi / Trevas | 900 / 1300 | **Resgate Zumbi** | yami-bakura:1 6% |
| <img src="relatorio-cartas/img/540.png" width="48" height="48" alt="540"> | 540 | **Skelengel** | 🔵 Rara | Fada / Luz | 900 / 400 | **Resgate Fada** | rebecca-hawkins:2 9.17%, rebecca-hawkins:1 6% |
| <img src="relatorio-cartas/img/592.png" width="48" height="48" alt="592"> | 592 | **Muse-A** | 🔵 Rara | Fada / Luz | 850 / 900 | **Resgate Fada** | noah-kaiba:2 15.71% |
| <img src="relatorio-cartas/img/463.png" width="48" height="48" alt="463"> | 463 | **Electric Snake** | 🔵 Rara | Trovão / Trovão | 800 / 900 | **Resgate Trovão** | espa-roba:2 8.46% |
| <img src="relatorio-cartas/img/556.png" width="48" height="48" alt="556"> | 556 | **The Wandering Doomed** | 🔵 Rara | Zumbi / Trevas | 800 / 600 | **Resgate Zumbi** | bakura:1 5% |
| <img src="relatorio-cartas/img/101.png" width="48" height="48" alt="101"> | 101 | **Wings of Wicked Flame** | 🔵 Rara | Piro / Fogo | 700 / 600 | **Resgate Piro** | marik-ishtar:1 6% |
| <img src="relatorio-cartas/img/121.png" width="48" height="48" alt="121"> | 121 | **Sleeping Lion** | 🔵 Rara | Besta / Terra | 700 / 1700 | **Resgate Besta** | noah-kaiba:1 8.18% |
| <img src="relatorio-cartas/img/263.png" width="48" height="48" alt="263"> | 263 | **Rock Ogre Grotto #2** | 🔵 Rara | Rocha / Terra | 700 / 1400 | **Resgate Rocha** | odion:1 6.25% |
| <img src="relatorio-cartas/img/296.png" width="48" height="48" alt="296"> | 296 | **One-Eyed Shield Dragon** | 🔵 Rara | Dragão / Vento | 700 / 1300 | **Resgate Dragão** | seto-kaiba:1 7.5% |
| <img src="relatorio-cartas/img/208.png" width="48" height="48" alt="208"> | 208 | **Petit Angel** | 🔵 Rara | Fada / Luz | 600 / 900 | **Resgate Fada** | serenity-wheeler:2 6.88%, serenity-wheeler:1 5.63% |
| <img src="relatorio-cartas/img/273.png" width="48" height="48" alt="273"> | 273 | **Ancient Tree of Enlightenment** | 🔵 Rara | Planta / Terra | 600 / 1500 | **Resgate Planta** | rebecca-hawkins:2 9.17% |
| <img src="relatorio-cartas/img/288.png" width="48" height="48" alt="288"> | 288 | **Dark Artist** | 🔵 Rara | Demônio / Trevas | 600 / 1400 | **Resgate Demônio** | duke-devlin:3 11.82% |
| <img src="relatorio-cartas/img/105.png" width="48" height="48" alt="105"> | 105 | **Tomozaurus** | 🔵 Rara | Dinossauro / Terra | 500 / 400 | **Resgate Dinossauro** | rex-raptor:3 10.16%, rex-raptor:2 7.33% (+1) |
| <img src="relatorio-cartas/img/255.png" width="48" height="48" alt="255"> | 255 | **Prevent Rat** | 🔵 Rara | Besta / Terra | 500 / 2000 | **Resgate Besta** | solomon-muto:4 16.33% |
| <img src="relatorio-cartas/img/264.png" width="48" height="48" alt="264"> | 264 | **Wing Egg Elf** | 🔵 Rara | Fada / Luz | 500 / 1300 | **Resgate Fada** | rafael:2 12.5%, rafael:1 6.92% |
| <img src="relatorio-cartas/img/274.png" width="48" height="48" alt="274"> | 274 | **Green Phantom King** | 🔵 Rara | Planta / Terra | 500 / 1600 | **Resgate Planta** | seto-kaiba:1 7.5% |
| <img src="relatorio-cartas/img/753.png" width="48" height="48" alt="753"> | 753 | **Swordsman of Landstar** | 🔵 Rara | Guerreiro / Luz | 500 / 1200 | **Resgate Guerreiro** | rafael:1 6.92% |
| <img src="relatorio-cartas/img/805.png" width="48" height="48" alt="805"> | 805 | **Soldier Ari** | 🔵 Rara | Inseto / Terra | 500 / 1200 | **Resgate Inseto** | weevil-underwood:3 9.21% |
| <img src="relatorio-cartas/img/886.png" width="48" height="48" alt="886"> | 886 | **Spherous Lady** | 🔵 Rara | Rocha / Terra | 400 / 1400 | **Resgate Rocha** | para:3 11.21% |
| <img src="relatorio-cartas/img/040.png" width="48" height="48" alt="040"> | 040 | **Dragon Piper** | 🔵 Rara | Piro / Fogo | 200 / 1800 | **Resgate Piro** | joey-wheeler:1 8.18% |
| <img src="relatorio-cartas/img/072.png" width="48" height="48" alt="072"> | 072 | **Cocoon of Evolution** | 🔵 Rara | Inseto / Terra | 0 / 2000 | **Resgate Inseto** | weevil-underwood:3 9.21%, weevil-underwood:2 5.5% (+1) |

### 🪞 Reflexo (14)

> Devolve 100% do dano de combate sofrido diretamente ao atacante. _(exemplo: Metal Guardian)_

Raridades: Comum 0 · Rara 2 · Super Rara 8 · Ultra Rara 4 · Secreta 0 · ATK médio 1200

| | # | Carta | Raridade | Tipo / Elem. | ATK / HP | Efeitos | Drop |
|---|---|---|---|---|---:|---|---|
| <img src="relatorio-cartas/img/645.png" width="48" height="48" alt="645"> | 645 | **Royal Guard** | 🟣 Ultra Rara | Máquina / Terra | 1900 / 2200 | **Reflexo 100%** | tristan-taylor:5 3.52%, tristan-taylor:4 3.48% (+1) |
| <img src="relatorio-cartas/img/735.png" width="48" height="48" alt="735"> | 735 | **Steel Ogre Grotto #2** | 🟣 Ultra Rara | Máquina / Terra | 1900 / 2200 | **Reflexo 100%** | tristan-taylor:5 3.52%, tristan-taylor:4 3.48% |
| <img src="relatorio-cartas/img/369.png" width="48" height="48" alt="369"> | 369 | **Wall Shadow** | 🟣 Ultra Rara | Guerreiro / Trevas | 1600 / 3000 | **Reflexo 100%** | duke-devlin:5 4.5% |
| <img src="relatorio-cartas/img/088.png" width="48" height="48" alt="088"> | 088 | **Metal Guardian** | 🟣 Ultra Rara | Demônio / Trevas | 1500 / 2800 | **Reflexo 100%** | bakura:3 4.5%, bakura:4 4.5% (+1) |
| <img src="relatorio-cartas/img/756.png" width="48" height="48" alt="756"> | 756 | **Reflect Bounder** | 🟡 Super Rara | Máquina / Trevas | 1700 / 1000 | **Reflexo 100%** | valon:3 4.5%, valon:4 4.5% (+1) |
| <img src="relatorio-cartas/img/869.png" width="48" height="48" alt="869"> | 869 | **Amazoness Swords Woman** | 🟡 Super Rara | Guerreiro / Terra | 1500 / 1600 | **Reflexo 100%** | rafael:2 2.5% |
| <img src="relatorio-cartas/img/518.png" width="48" height="48" alt="518"> | 518 | **Boulder Tortoise** | 🟡 Super Rara | Aqua / Terra | 1450 / 2200 | **Reflexo 50%** | yami-marik:5 11% |
| <img src="relatorio-cartas/img/593.png" width="48" height="48" alt="593"> | 593 | **Giant Turtle Who Feeds on Flames** | 🟡 Super Rara | Aqua / Água | 1400 / 1800 | **Reflexo 50%** | yami-marik:2 4.58% |
| <img src="relatorio-cartas/img/449.png" width="48" height="48" alt="449"> | 449 | **30,000-Year White Turtle** | 🟡 Super Rara | Aqua / Água | 1250 / 2100 | **Reflexo 75%** | yami-marik:5 11% |
| <img src="relatorio-cartas/img/089.png" width="48" height="48" alt="089"> | 089 | **Catapult Turtle** | 🟡 Super Rara | Aqua / Água | 1000 / 2000 | **Reflexo 75%** | mako-tsunami:5 10.19%, mako-tsunami:4 7.84% (+2) |
| <img src="relatorio-cartas/img/769.png" width="48" height="48" alt="769"> | 769 | **Wall of Illusion** | 🟡 Super Rara | Demônio / Trevas | 1000 / 1850 | **Reflexo 50%** | yami-marik:3 4.5%, yami-marik:4 4.5% |
| <img src="relatorio-cartas/img/366.png" width="48" height="48" alt="366"> | 366 | **Labyrinth Wall** | 🟡 Super Rara | Rocha / Terra | 0 / 3000 | **Reflexo 50%** | para:2 3.57% |
| <img src="relatorio-cartas/img/748.png" width="48" height="48" alt="748"> | 748 | **Stone Statue of the Aztecs** | 🔵 Rara | Rocha / Terra | 300 / 2000 | **Reflexo 75%** | para:4 9.09% |
| <img src="relatorio-cartas/img/848.png" width="48" height="48" alt="848"> | 848 | **Kiseitai** | 🔵 Rara | Demônio / Trevas | 300 / 800 | **Reflexo 50%** + **Dreno 50%** | marik-ishtar:2 6.88% |

### 🔥 Fúria (16)

> Ganha +200 ATK permanente sempre que derrota um inimigo. _(exemplo: Battle Steer)_

Raridades: Comum 0 · Rara 5 · Super Rara 7 · Ultra Rara 3 · Secreta 1 · ATK médio 1969

| | # | Carta | Raridade | Tipo / Elem. | ATK / HP | Efeitos | Drop |
|---|---|---|---|---|---:|---|---|
| <img src="relatorio-cartas/img/833.png" width="48" height="48" alt="833"> | 833 | **Slifer the Sky Dragon** | 🌈 Secreta | Divino / Luz | 4000 / 4000 | **Fúria +300** + **Imune a Efeitos** | inf 0.32% |
| <img src="relatorio-cartas/img/703.png" width="48" height="48" alt="703"> | 703 | **Sengenjin** | 🟣 Ultra Rara | Besta-Guerreira / Luz | 2750 / 2500 | **Fúria +400** | — |
| <img src="relatorio-cartas/img/773.png" width="48" height="48" alt="773"> | 773 | **Sword Hunter** | 🟣 Ultra Rara | Guerreiro / Terra | 2450 / 1700 | **Fúria +250** | yami-yugi:5 1.6% |
| <img src="relatorio-cartas/img/796.png" width="48" height="48" alt="796"> | 796 | **Garnecia Elefantis** | 🟣 Ultra Rara | Besta-Guerreira / Terra | 2400 / 2000 | **Fúria +300** | ishizu-ishtar:5 4.5% |
| <img src="relatorio-cartas/img/846.png" width="48" height="48" alt="846"> | 846 | **Mr. Volcano** | 🟡 Super Rara | Piro / Fogo | 2100 / 1300 | **Fúria +250** | marik-ishtar:4 11%, marik-ishtar:5 11% (+1) |
| <img src="relatorio-cartas/img/521.png" width="48" height="48" alt="521"> | 521 | **Skullbird** | 🟡 Super Rara | Besta Alada / Vento | 1900 / 1700 | **Fúria +200** | mai-valentine:4 11%, mai-valentine:5 11% (+1) |
| <img src="relatorio-cartas/img/533.png" width="48" height="48" alt="533"> | 533 | **Kwagar Hercules** | 🟡 Super Rara | Inseto / Terra | 1900 / 1700 | **Fúria +200** | yami-yugi:4 11% |
| <img src="relatorio-cartas/img/843.png" width="48" height="48" alt="843"> | 843 | **Flame Champion** | 🟡 Super Rara | Piro / Fogo | 1900 / 1300 | **Fúria +250** | marik-ishtar:3 10.48%, marik-ishtar:2 6.88% |
| <img src="relatorio-cartas/img/014.png" width="48" height="48" alt="014"> | 014 | **Battle Steer** | 🟡 Super Rara | Besta-Guerreira / Trevas | 1800 / 1300 | **Fúria +200** | yami-bakura:2 6.55% |
| <img src="relatorio-cartas/img/026.png" width="48" height="48" alt="026"> | 026 | **Battle Ox** | 🟡 Super Rara | Besta-Guerreira / Terra | 1700 / 1000 | **Fúria +200** | joey-wheeler:1 4.09% |
| <img src="relatorio-cartas/img/878.png" width="48" height="48" alt="878"> | 878 | **Legendary Fiend** | 🟡 Super Rara | Demônio / Trevas | 1500 / 1800 | **Fúria +400** | marik-ishtar:4 4.5%, marik-ishtar:5 4.5% (+1) |
| <img src="relatorio-cartas/img/367.png" width="48" height="48" alt="367"> | 367 | **Jirai Gumo** | 🔵 Rara | Inseto / Terra | 2200 / 100 | **Fúria +300** | para:4 18.18% |
| <img src="relatorio-cartas/img/825.png" width="48" height="48" alt="825"> | 825 | **Boar Soldier** | 🔵 Rara | Besta-Guerreira / Terra | 2000 / 500 | **Fúria +250** | yugi-muto:5 22% |
| <img src="relatorio-cartas/img/080.png" width="48" height="48" alt="080"> | 080 | **Uraby** | 🔵 Rara | Dinossauro / Terra | 1500 / 800 | **Fúria +200** | rex-raptor:2 7.33%, rex-raptor:1 4.5% |
| <img src="relatorio-cartas/img/819.png" width="48" height="48" alt="819"> | 819 | **Karate Man** | 🔵 Rara | Guerreiro / Terra | 1000 / 1000 | **Fúria +350** | tristan-taylor:5 8.8% |
| <img src="relatorio-cartas/img/864.png" width="48" height="48" alt="864"> | 864 | **Injection Fairy Lily** | 🔵 Rara | Mago / Terra | 400 / 1500 | **Fúria +700** | yugi-muto:3 8.33% |

### 🩸 Dreno (15)

> Cura o próprio HP em 50% do dano causado em combate. _(exemplo: Great White)_

Raridades: Comum 0 · Rara 7 · Super Rara 5 · Ultra Rara 2 · Secreta 1 · ATK médio 1473

| | # | Carta | Raridade | Tipo / Elem. | ATK / HP | Efeitos | Drop |
|---|---|---|---|---|---:|---|---|
| <img src="relatorio-cartas/img/834.png" width="48" height="48" alt="834"> | 834 | **The Winged Dragon of Ra** | 🌈 Secreta | Divino / Luz | 4000 / 4000 | **Dreno 50%** + **Imune a Efeitos** | marik-ishtar:5 0.4%, inf 0.32% |
| <img src="relatorio-cartas/img/471.png" width="48" height="48" alt="471"> | 471 | **Soul Hunter** | 🟣 Ultra Rara | Demônio / Trevas | 2200 / 1800 | **Dreno 50%** | bakura:3 4.5%, bakura:4 4.5% (+1) |
| <img src="relatorio-cartas/img/702.png" width="48" height="48" alt="702"> | 702 | **Hungry Burger** | 🟣 Ultra Rara | Guerreiro / Trevas | 2000 / 1850 | **Dreno 50%** | — |
| <img src="relatorio-cartas/img/565.png" width="48" height="48" alt="565"> | 565 | **Man-Eating Black Shark** | 🟡 Super Rara | Peixe / Água | 2100 / 1300 | **Dreno 50%** | mako-tsunami:5 10.19%, mako-tsunami:4 7.84% (+1) |
| <img src="relatorio-cartas/img/437.png" width="48" height="48" alt="437"> | 437 | **Deepsea Shark** | 🟡 Super Rara | Peixe / Água | 1900 / 1600 | **Dreno 50%** | mako-tsunami:3 7.39%, mako-tsunami:2 3.93% |
| <img src="relatorio-cartas/img/523.png" width="48" height="48" alt="523"> | 523 | **The Bistro Butcher** | 🟡 Super Rara | Demônio / Trevas | 1800 / 1000 | **Dreno 50%** | bakura:5 11% |
| <img src="relatorio-cartas/img/111.png" width="48" height="48" alt="111"> | 111 | **Doma The Angel of Silence** | 🟡 Super Rara | Fada / Trevas | 1600 / 1400 | **Dreno 50%** | noah-kaiba:1 4.09% |
| <img src="relatorio-cartas/img/596.png" width="48" height="48" alt="596"> | 596 | **Ghoul with an Appetite** | 🟡 Super Rara | Zumbi / Trevas | 1600 / 1200 | **Dreno 50%** | bonz:5 9.58%, bonz:4 8.06% (+1) |
| <img src="relatorio-cartas/img/060.png" width="48" height="48" alt="060"> | 060 | **Great White** | 🔵 Rara | Peixe / Água | 1600 / 800 | **Dreno 50%** | mako-tsunami:1 4.5% |
| <img src="relatorio-cartas/img/810.png" width="48" height="48" alt="810"> | 810 | **Revival Jam** | 🔵 Rara | Aqua / Água | 1500 / 500 | **Dreno 50%** + **Sobrevida** | yami-marik:1 3% |
| <img src="relatorio-cartas/img/166.png" width="48" height="48" alt="166"> | 166 | **Mysterious Puppeteer** | 🔵 Rara | Guerreiro / Terra | 1000 / 1500 | **Dreno 50%** | para:5 11% |
| <img src="relatorio-cartas/img/764.png" width="48" height="48" alt="764"> | 764 | **Skull-Mark Ladybug** | 🔵 Rara | Inseto / Trevas | 500 / 1500 | **Dreno 75%** | bakura:2 3.93% |
| <img src="relatorio-cartas/img/848.png" width="48" height="48" alt="848"> | 848 | **Kiseitai** | 🔵 Rara | Demônio / Trevas | 300 / 800 | **Reflexo 50%** + **Dreno 50%** | marik-ishtar:2 6.88% |
| <img src="relatorio-cartas/img/731.png" width="48" height="48" alt="731"> | 731 | **Relinquished** | 🔵 Rara | Mago / Trevas | 0 / 300 | **Dreno 100%** + **Toque Mortífero** | — |
| <img src="relatorio-cartas/img/734.png" width="48" height="48" alt="734"> | 734 | **Thousand-Eyes Restrict** | 🔵 Rara | Mago / Trevas | 0 / 300 | **Dreno 100%** + **Toque Mortífero** | yugi-muto:2 6.55% |

### 📣 Recrutar (11)

> Ao morrer, busca o monstro mais forte do tipo Demônio do deck e o coloca no seu lugar no próximo turno. _(exemplo: Sangan)_

Raridades: Comum 0 · Rara 8 · Super Rara 3 · Ultra Rara 0 · Secreta 0 · ATK médio 1295

| | # | Carta | Raridade | Tipo / Elem. | ATK / HP | Efeitos | Drop |
|---|---|---|---|---|---:|---|---|
| <img src="relatorio-cartas/img/749.png" width="48" height="48" alt="749"> | 749 | **Berfomet** | 🟡 Super Rara | Demônio / Trevas | 1400 / 1800 | **Recrutar (Besta)** | umbra:4 4.5% |
| <img src="relatorio-cartas/img/815.png" width="48" height="48" alt="815"> | 815 | **Giant Rat** | 🟡 Super Rara | Besta / Terra | 1400 / 1450 | **Recrutar (Besta)** | solomon-muto:5 4.5% |
| <img src="relatorio-cartas/img/817.png" width="48" height="48" alt="817"> | 817 | **UFO Turtle** | 🟡 Super Rara | Máquina / Fogo | 1400 / 1200 | **Recrutar (Piro)** | bandit-keith:4 4.5%, bandit-keith:5 4.5% |
| <img src="relatorio-cartas/img/824.png" width="48" height="48" alt="824"> | 824 | **Shining Angel** | 🔵 Rara | Fada / Luz | 1400 / 800 | **Recrutar (Fada)** | ishizu-ishtar:3 11%, ishizu-ishtar:2 5.85% |
| <img src="relatorio-cartas/img/826.png" width="48" height="48" alt="826"> | 826 | **Mother Grizzly** | 🔵 Rara | Besta-Guerreira / Água | 1400 / 1000 | **Recrutar (Aqua)** | joey-wheeler:5 11% |
| <img src="relatorio-cartas/img/827.png" width="48" height="48" alt="827"> | 827 | **Flying Kamakiri #1** | 🔵 Rara | Inseto / Fogo | 1400 / 900 | **Recrutar (Besta Alada)** | marik-ishtar:1 3% |
| <img src="relatorio-cartas/img/830.png" width="48" height="48" alt="830"> | 830 | **Mystic Tomato** | 🔵 Rara | Planta / Terra | 1400 / 1100 | **Recrutar (Zumbi)** | yami-marik:1 3% |
| <img src="relatorio-cartas/img/098.png" width="48" height="48" alt="098"> | 098 | **Clown Zombie** | 🔵 Rara | Zumbi / Trevas | 1350 / 675 | **Recrutar (Zumbi)** | duke-devlin:2 7.33% |
| <img src="relatorio-cartas/img/574.png" width="48" height="48" alt="574"> | 574 | **Witch of the Black Forest** | 🔵 Rara | Mago / Trevas | 1100 / 1200 | **Recrutar (Mago)** | arkana:3 8.33%, arkana:2 5.29% |
| <img src="relatorio-cartas/img/048.png" width="48" height="48" alt="048"> | 048 | **Sangan** | 🔵 Rara | Demônio / Trevas | 1000 / 600 | **Recrutar (Demônio)** | umbra:2 4.58% |
| <img src="relatorio-cartas/img/766.png" width="48" height="48" alt="766"> | 766 | **Pinch Hopper** | 🔵 Rara | Inseto / Terra | 1000 / 1200 | **Recrutar (Inseto)** | weevil-underwood:5 8.36% |

### 👻 Ataque Direto (18)

> Ataca o deck inimigo diretamente (-1 carta) sem causar dano ao monstro oposto, mas sofre o ataque inimigo. _(exemplo: Shadow Specter)_

Raridades: Comum 0 · Rara 12 · Super Rara 5 · Ultra Rara 1 · Secreta 0 · ATK médio 975

| | # | Carta | Raridade | Tipo / Elem. | ATK / HP | Efeitos | Drop |
|---|---|---|---|---|---:|---|---|
| <img src="relatorio-cartas/img/767.png" width="48" height="48" alt="767"> | 767 | **Blue-Eyes Toon Dragon** | 🟣 Ultra Rara | Dragão / Luz | 3000 / 2500 | **Ataque Direto** | maximillion-pegasus:4 1.6%, maximillion-pegasus:5 1.6% |
| <img src="relatorio-cartas/img/729.png" width="48" height="48" alt="729"> | 729 | **Toon Summoned Skull** | 🟡 Super Rara | Demônio / Trevas | 2500 / 1200 | **Ataque Direto** | maximillion-pegasus:5 11%, maximillion-pegasus:2 6.11% |
| <img src="relatorio-cartas/img/872.png" width="48" height="48" alt="872"> | 872 | **Toon Dark Magician Girl** | 🟡 Super Rara | Mago / Trevas | 2000 / 1700 | **Ataque Direto 2** | arkana:4 4.5%, arkana:5 4.5% |
| <img src="relatorio-cartas/img/719.png" width="48" height="48" alt="719"> | 719 | **Dokurorider** | 🟡 Super Rara | Zumbi / Trevas | 1900 / 1850 | **Ataque Direto** | — |
| <img src="relatorio-cartas/img/728.png" width="48" height="48" alt="728"> | 728 | **Toon Mermaid** | 🟡 Super Rara | Aqua / Trevas | 1400 / 1500 | **Ataque Direto** | maximillion-pegasus:2 6.11% |
| <img src="relatorio-cartas/img/751.png" width="48" height="48" alt="751"> | 751 | **Gear Golem the Moving Fortress** | 🟡 Super Rara | Máquina / Terra | 800 / 2200 | **Ataque Direto** | tristan-taylor:4 3.48%, tristan-taylor:3 3.17% |
| <img src="relatorio-cartas/img/102.png" width="48" height="48" alt="102"> | 102 | **Mask of Darkness** | 🔵 Rara | Demônio / Trevas | 900 / 400 | **Ataque Direto** | duke-devlin:2 7.33%, duke-devlin:1 5% |
| <img src="relatorio-cartas/img/381.png" width="48" height="48" alt="381"> | 381 | **Toon Alligator** | 🔵 Rara | Réptil / Água | 800 / 1600 | **Ataque Direto** | maximillion-pegasus:1 6.43% |
| <img src="relatorio-cartas/img/104.png" width="48" height="48" alt="104"> | 104 | **Curtain of the Dark Ones** | 🔵 Rara | Mago / Trevas | 600 / 500 | **Ataque Direto** | arkana:2 10.58%, arkana:1 7.89% |
| <img src="relatorio-cartas/img/135.png" width="48" height="48" alt="135"> | 135 | **Fiend's Hand** | 🔵 Rara | Zumbi / Trevas | 600 / 600 | **Ataque Direto** | bakura:1 5% |
| <img src="relatorio-cartas/img/009.png" width="48" height="48" alt="009"> | 009 | **Shadow Specter** | 🔵 Rara | Zumbi / Trevas | 500 / 200 | **Ataque Direto** | bakura:2 7.86%, bakura:1 5% |
| <img src="relatorio-cartas/img/050.png" width="48" height="48" alt="050"> | 050 | **Basic Insect** | 🔵 Rara | Inseto / Terra | 500 / 700 | **Ataque Direto** | weevil-underwood:2 5.5%, weevil-underwood:1 4.29% |
| <img src="relatorio-cartas/img/387.png" width="48" height="48" alt="387"> | 387 | **Mystic Lamp** | 🔵 Rara | Mago / Trevas | 400 / 300 | **Ataque Direto** | yugi-muto:1 4.09% |
| <img src="relatorio-cartas/img/488.png" width="48" height="48" alt="488"> | 488 | **Rainbow Flower** | 🔵 Rara | Planta / Terra | 400 / 500 | **Ataque Direto** | tristan-taylor:3 7.93% |
| <img src="relatorio-cartas/img/635.png" width="48" height="48" alt="635"> | 635 | **Queen's Double** | 🔵 Rara | Guerreiro / Terra | 350 / 300 | **Ataque Direto** | tristan-taylor:2 4.58% |
| <img src="relatorio-cartas/img/024.png" width="48" height="48" alt="024"> | 024 | **Skull Servant** | 🔵 Rara | Zumbi / Trevas | 300 / 200 | **Ataque Direto** | bonz:1 6.92% |
| <img src="relatorio-cartas/img/397.png" width="48" height="48" alt="397"> | 397 | **Leghul** | 🔵 Rara | Inseto / Terra | 300 / 350 | **Ataque Direto** | tristan-taylor:2 4.58% |
| <img src="relatorio-cartas/img/398.png" width="48" height="48" alt="398"> | 398 | **Ooguchi** | 🔵 Rara | Aqua / Água | 300 / 250 | **Ataque Direto** | serenity-wheeler:2 3.44% |

### 🌟 Aura (11)

> Enquanto vivo em campo, concede +300 ATK e +300 HP a todos os aliados do tipo Zumbi. _(exemplo: Castle of Dark Illusions)_

Raridades: Comum 0 · Rara 7 · Super Rara 1 · Ultra Rara 3 · Secreta 0 · ATK médio 1082

| | # | Carta | Raridade | Tipo / Elem. | ATK / HP | Efeitos | Drop |
|---|---|---|---|---|---:|---|---|
| <img src="relatorio-cartas/img/407.png" width="48" height="48" alt="407"> | 407 | **Machine King** | 🟣 Ultra Rara | Máquina / Fogo | 2200 / 2000 | **Aura Máquina** | valon:4 1.6% |
| <img src="relatorio-cartas/img/762.png" width="48" height="48" alt="762"> | 762 | **Insect Queen** | 🟣 Ultra Rara | Inseto / Terra | 2200 / 2400 | **Aura Inseto** | weevil-underwood:5 1%, weevil-underwood:4 0.9% (+1) |
| <img src="relatorio-cartas/img/386.png" width="48" height="48" alt="386"> | 386 | **Harpie's Pet Dragon** | 🟣 Ultra Rara | Dragão / Vento | 2000 / 2500 | **Aura Besta Alada** | mai-valentine:5 1.6% |
| <img src="relatorio-cartas/img/083.png" width="48" height="48" alt="083"> | 083 | **Castle of Dark Illusions** | 🟡 Super Rara | Demônio / Trevas | 1200 / 2500 | **Aura Zumbi** | yami-bakura:4 4.5%, yami-bakura:5 4.5% (+1) |
| <img src="relatorio-cartas/img/741.png" width="48" height="48" alt="741"> | 741 | **Lord of D.** | 🔵 Rara | Mago / Trevas | 1200 / 1100 | **Aura Dragão** | rare-hunter:2 5% |
| <img src="relatorio-cartas/img/598.png" width="48" height="48" alt="598"> | 598 | **Little Chimera** | 🔵 Rara | Besta / Vento | 600 / 550 | **Aura Fogo** | mokuba-kaiba:4 7.02% |
| <img src="relatorio-cartas/img/609.png" width="48" height="48" alt="609"> | 609 | **Bladefly** | 🔵 Rara | Inseto / Terra | 600 / 700 | **Aura Vento** | weevil-underwood:2 2.75% |
| <img src="relatorio-cartas/img/524.png" width="48" height="48" alt="524"> | 524 | **Star Boy** | 🔵 Rara | Aqua / Água | 550 / 500 | **Aura Água** | serenity-wheeler:2 3.44% |
| <img src="relatorio-cartas/img/628.png" width="48" height="48" alt="628"> | 628 | **Witch's Apprentice** | 🔵 Rara | Mago / Trevas | 550 / 500 | **Aura Trevas** | arkana:1 3.95% |
| <img src="relatorio-cartas/img/492.png" width="48" height="48" alt="492"> | 492 | **Hoshiningen** | 🔵 Rara | Fada / Luz | 500 / 700 | **Aura Luz** | ishizu-ishtar:2 5.85% |
| <img src="relatorio-cartas/img/527.png" width="48" height="48" alt="527"> | 527 | **Milus Radiant** | 🔵 Rara | Besta / Terra | 300 / 250 | **Aura Terra** | mokuba-kaiba:2 4.82% |

### 🚫 Anula Armadilhas (2)

> Enquanto vivo em campo, todas as Armadilhas inimigas são anuladas. _(exemplo: Jinzo #7)_

Raridades: Comum 0 · Rara 1 · Super Rara 0 · Ultra Rara 1 · Secreta 0 · ATK médio 1450

| | # | Carta | Raridade | Tipo / Elem. | ATK / HP | Efeitos | Drop |
|---|---|---|---|---|---:|---|---|
| <img src="relatorio-cartas/img/752.png" width="48" height="48" alt="752"> | 752 | **Jinzo** | 🟣 Ultra Rara | Máquina / Trovão | 2400 / 1500 | **Anula Armadilhas** | espa-roba:5 1.6%, espa-roba:4 1.35% |
| <img src="relatorio-cartas/img/422.png" width="48" height="48" alt="422"> | 422 | **Jinzo #7** | 🔵 Rara | Máquina / Trevas | 500 / 400 | **Anula Armadilhas** | tristan-taylor:3 7.93% |

### ✨ Imune (5)

> Imune a dano e enfraquecimento de Magias e Armadilhas inimigas. _(exemplo: Deepsea Warrior)_

Raridades: Comum 0 · Rara 0 · Super Rara 2 · Ultra Rara 0 · Secreta 3 · ATK médio 3090

| | # | Carta | Raridade | Tipo / Elem. | ATK / HP | Efeitos | Drop |
|---|---|---|---|---|---:|---|---|
| <img src="relatorio-cartas/img/832.png" width="48" height="48" alt="832"> | 832 | **Obelisk the Tormentor** | 🌈 Secreta | Divino / Luz | 4000 / 4000 | **Perfurante 1** + **Imune a Efeitos** | ishizu-ishtar:5 0.4%, inf 0.32% |
| <img src="relatorio-cartas/img/833.png" width="48" height="48" alt="833"> | 833 | **Slifer the Sky Dragon** | 🌈 Secreta | Divino / Luz | 4000 / 4000 | **Fúria +300** + **Imune a Efeitos** | inf 0.32% |
| <img src="relatorio-cartas/img/834.png" width="48" height="48" alt="834"> | 834 | **The Winged Dragon of Ra** | 🌈 Secreta | Divino / Luz | 4000 / 4000 | **Dreno 50%** + **Imune a Efeitos** | marik-ishtar:5 0.4%, inf 0.32% |
| <img src="relatorio-cartas/img/840.png" width="48" height="48" alt="840"> | 840 | **The Legendary Fisherman** | 🟡 Super Rara | Guerreiro / Água | 1850 / 1600 | **Imune a Efeitos** | valon:3 4.5% |
| <img src="relatorio-cartas/img/775.png" width="48" height="48" alt="775"> | 775 | **Deepsea Warrior** | 🟡 Super Rara | Guerreiro / Água | 1600 / 1800 | **Imune a Efeitos** | dartz:3 4.5% |

### ⚰️ Poder Sombrio (18)

> Ganha +80 ATK por cada Dragão no seu Cemitério. _(exemplo: Blackland Fire Dragon)_

Raridades: Comum 0 · Rara 4 · Super Rara 12 · Ultra Rara 2 · Secreta 0 · ATK médio 1683

| | # | Carta | Raridade | Tipo / Elem. | ATK / HP | Efeitos | Drop |
|---|---|---|---|---|---:|---|---|
| <img src="relatorio-cartas/img/426.png" width="48" height="48" alt="426"> | 426 | **Stone Dragon** | 🟣 Ultra Rara | Rocha / Terra | 2000 / 2300 | **Poder Sombrio (+100)** | para:5 4.5%, para:4 3.64% (+1) |
| <img src="relatorio-cartas/img/720.png" width="48" height="48" alt="720"> | 720 | **Mask of Shine & Dark** | 🟣 Ultra Rara | Mago / Luz | 2000 / 1800 | **Poder Sombrio (+100)** | — |
| <img src="relatorio-cartas/img/483.png" width="48" height="48" alt="483"> | 483 | **Garvas** | 🟡 Super Rara | Besta / Terra | 2000 / 1700 | **Poder Sombrio (+80)** | alister:5 11% |
| <img src="relatorio-cartas/img/760.png" width="48" height="48" alt="760"> | 760 | **Dark Magician Girl** | 🟡 Super Rara | Mago / Trevas | 2000 / 1700 | **Poder Sombrio (+250)** | arkana:4 4.5%, arkana:5 4.5% (+1) |
| <img src="relatorio-cartas/img/458.png" width="48" height="48" alt="458"> | 458 | **Kaminari Attack** | 🟡 Super Rara | Trovão / Trovão | 1900 / 1400 | **Poder Sombrio (+80)** | espa-roba:4 11% |
| <img src="relatorio-cartas/img/618.png" width="48" height="48" alt="618"> | 618 | **Warrior of Tradition** | 🟡 Super Rara | Guerreiro / Trevas | 1900 / 1700 | **Poder Sombrio (+80)** | yami-yugi:4 11% |
| <img src="relatorio-cartas/img/638.png" width="48" height="48" alt="638"> | 638 | **Queen of Autumn Leaves** | 🟡 Super Rara | Planta / Terra | 1800 / 1500 | **Poder Sombrio (+80)** | yami-marik:3 11% |
| <img src="relatorio-cartas/img/388.png" width="48" height="48" alt="388"> | 388 | **Pendulum Machine** | 🟡 Super Rara | Máquina / Trevas | 1750 / 2000 | **Poder Sombrio (+80)** | valon:4 11%, valon:5 11% |
| <img src="relatorio-cartas/img/150.png" width="48" height="48" alt="150"> | 150 | **Akihiron** | 🟡 Super Rara | Aqua / Água | 1700 / 1400 | **Poder Sombrio (+80)** | serenity-wheeler:1 2.81% |
| <img src="relatorio-cartas/img/368.png" width="48" height="48" alt="368"> | 368 | **Shadow Ghoul** | 🟡 Super Rara | Zumbi / Trevas | 1600 / 1300 | **Poder Sombrio (+100)** | bonz:5 3.83%, bonz:4 3.23% (+1) |
| <img src="relatorio-cartas/img/614.png" width="48" height="48" alt="614"> | 614 | **Hunter Spider** | 🟡 Super Rara | Inseto / Terra | 1600 / 1400 | **Poder Sombrio (+80)** | weevil-underwood:5 8.36%, weevil-underwood:4 7.52% (+1) |
| <img src="relatorio-cartas/img/636.png" width="48" height="48" alt="636"> | 636 | **Blue-Winged Crown** | 🟡 Super Rara | Besta Alada / Vento | 1600 / 1200 | **Poder Sombrio (+80)** | mai-valentine:4 11%, mai-valentine:5 11% (+1) |
| <img src="relatorio-cartas/img/168.png" width="48" height="48" alt="168"> | 168 | **Darkfire Dragon** | 🟡 Super Rara | Dragão / Fogo | 1500 / 1250 | **Poder Sombrio (+80)** | marik-ishtar:4 11% |
| <img src="relatorio-cartas/img/230.png" width="48" height="48" alt="230"> | 230 | **Rare Fish** | 🟡 Super Rara | Peixe / Água | 1500 / 1200 | **Poder Sombrio (+80)** | noah-kaiba:2 7.86% |
| <img src="relatorio-cartas/img/802.png" width="48" height="48" alt="802"> | 802 | **Baron of the Fiend Sword** | 🔵 Rara | Demônio / Trevas | 1550 / 800 | **Poder Sombrio (+80)** | duke-devlin:4 15.38% |
| <img src="relatorio-cartas/img/010.png" width="48" height="48" alt="010"> | 010 | **Blackland Fire Dragon** | 🔵 Rara | Dragão / Trevas | 1500 / 800 | **Poder Sombrio (+80)** | solomon-muto:1 6.43% |
| <img src="relatorio-cartas/img/132.png" width="48" height="48" alt="132"> | 132 | **The 13th Grave** | 🔵 Rara | Zumbi / Trevas | 1200 / 900 | **Poder Sombrio (+60)** | yami-bakura:1 6% |
| <img src="relatorio-cartas/img/457.png" width="48" height="48" alt="457"> | 457 | **Stone Ghost** | 🔵 Rara | Rocha / Terra | 1200 / 1000 | **Poder Sombrio (+80)** | para:1 7.28% |

### 🎯 Caçador (17)

> Ganha +800 ATK por cada monstro do tipo Dragão inimigo em campo ou no Cemitério. _(exemplo: Mountain Warrior)_

Raridades: Comum 0 · Rara 6 · Super Rara 8 · Ultra Rara 3 · Secreta 0 · ATK médio 1556

| | # | Carta | Raridade | Tipo / Elem. | ATK / HP | Efeitos | Drop |
|---|---|---|---|---|---:|---|---|
| <img src="relatorio-cartas/img/811.png" width="48" height="48" alt="811"> | 811 | **Buster Blader** | 🟣 Ultra Rara | Guerreiro / Terra | 2600 / 2300 | **Caçador Dragão (+600)** | yami-yugi:4 1.6%, yami-yugi:3 0.92% |
| <img src="relatorio-cartas/img/531.png" width="48" height="48" alt="531"> | 531 | **Mystical Sand** | 🟣 Ultra Rara | Rocha / Trevas | 2100 / 1700 | **Caçador Luz (+300)** | rare-hunter:5 4.5% |
| <img src="relatorio-cartas/img/704.png" width="48" height="48" alt="704"> | 704 | **Skull Guardian** | 🟣 Ultra Rara | Guerreiro / Luz | 2050 / 2500 | **Caçador Demônio (+300)** | — |
| <img src="relatorio-cartas/img/378.png" width="48" height="48" alt="378"> | 378 | **Swordstalker** | 🟡 Super Rara | Guerreiro / Trevas | 2000 / 1600 | **Caçador Besta (+400)** | yami-yugi:5 11% |
| <img src="relatorio-cartas/img/551.png" width="48" height="48" alt="551"> | 551 | **Dark Elf** | 🟡 Super Rara | Mago / Trevas | 2000 / 800 | **Caçador Fada (+500)** | rare-hunter:4 11%, rare-hunter:3 8.78% |
| <img src="relatorio-cartas/img/473.png" width="48" height="48" alt="473"> | 473 | **Vermillion Sparrow** | 🟡 Super Rara | Piro / Fogo | 1900 / 1500 | **Caçador Inseto (+500)** | marik-ishtar:4 11% |
| <img src="relatorio-cartas/img/389.png" width="48" height="48" alt="389"> | 389 | **Giltia the D. Knight** | 🟡 Super Rara | Guerreiro / Luz | 1850 / 1500 | **Caçador Trevas (+250)** | valon:5 11% |
| <img src="relatorio-cartas/img/464.png" width="48" height="48" alt="464"> | 464 | **Wing Eagle** | 🟡 Super Rara | Besta Alada / Vento | 1800 / 1500 | **Caçador Terra (+400)** | mai-valentine:4 11%, mai-valentine:3 7.07% (+2) |
| <img src="relatorio-cartas/img/806.png" width="48" height="48" alt="806"> | 806 | **Gearfried the Iron Knight** | 🟡 Super Rara | Guerreiro / Terra | 1800 / 1600 | **Caçador Máquina (+400)** | tristan-taylor:5 8.8%, tristan-taylor:4 8.7% |
| <img src="relatorio-cartas/img/425.png" width="48" height="48" alt="425"> | 425 | **Thunder Dragon** | 🟡 Super Rara | Trovão / Trovão | 1600 / 1500 | **Caçador Água (+500)** | espa-roba:2 4.23% |
| <img src="relatorio-cartas/img/041.png" width="48" height="48" alt="041"> | 041 | **Celtic Guardian** | 🟡 Super Rara | Guerreiro / Luz | 1400 / 1200 | **Caçador Zumbi (+500)** | solomon-muto:5 11%, solomon-muto:4 8.16% (+1) |
| <img src="relatorio-cartas/img/291.png" width="48" height="48" alt="291"> | 291 | **Fireyarou** | 🔵 Rara | Piro / Fogo | 1300 / 1000 | **Caçador Vento (+500)** | marik-ishtar:3 20.97% |
| <img src="relatorio-cartas/img/431.png" width="48" height="48" alt="431"> | 431 | **Ice Water** | 🔵 Rara | Aqua / Água | 1150 / 900 | **Caçador Fogo (+600)** | serenity-wheeler:5 12.67% |
| <img src="relatorio-cartas/img/143.png" width="48" height="48" alt="143"> | 143 | **Necrolancer the Time-lord** | 🔵 Rara | Mago / Trevas | 800 / 900 | **Caçador Dragão (+800)** | arkana:1 7.89% |
| <img src="relatorio-cartas/img/253.png" width="48" height="48" alt="253"> | 253 | **Fairywitch** | 🔵 Rara | Mago / Trevas | 800 / 1000 | **Caçador Dragão (+800)** | arkana:2 10.58% |
| <img src="relatorio-cartas/img/100.png" width="48" height="48" alt="100"> | 100 | **Battle Warrior** | 🔵 Rara | Guerreiro / Terra | 700 / 1000 | **Caçador Dragão (+800)** | para:1 7.28% |
| <img src="relatorio-cartas/img/029.png" width="48" height="48" alt="029"> | 029 | **Mountain Warrior** | 🔵 Rara | Besta-Guerreira / Terra | 600 / 1000 | **Caçador Dragão (+800)** | solomon-muto:1 6.43% |

### 📉 Enfraquecer (15)

> Ao golpear, reduz permanentemente em 10% o ATK atual do monstro oposto (acumula a cada vez). _(exemplo: Ryu-Kishin)_

Raridades: Comum 0 · Rara 5 · Super Rara 1 · Ultra Rara 9 · Secreta 0 · ATK médio 1837

| | # | Carta | Raridade | Tipo / Elem. | ATK / HP | Efeitos | Drop |
|---|---|---|---|---|---:|---|---|
| <img src="relatorio-cartas/img/360.png" width="48" height="48" alt="360"> | 360 | **Zera the Mant** | 🟣 Ultra Rara | Demônio / Trevas | 2800 / 2300 | **Enfraquecer 25%** | — |
| <img src="relatorio-cartas/img/888.png" width="48" height="48" alt="888"> | 888 | **Dark Sage** | 🟣 Ultra Rara | Mago / Trevas | 2800 / 3200 | **Enfraquecer 20%** | rare-hunter:5 1.6%, rare-hunter:4 1.54% |
| <img src="relatorio-cartas/img/085.png" width="48" height="48" alt="085"> | 085 | **King of Yamimakai** | 🟣 Ultra Rara | Demônio / Trevas | 2600 / 2300 | **Enfraquecer 20%** | yami-bakura:3 1.6%, yami-bakura:4 1.6% |
| <img src="relatorio-cartas/img/709.png" width="48" height="48" alt="709"> | 709 | **Chakra** | 🟣 Ultra Rara | Demônio / Trevas | 2450 / 2000 | **Enfraquecer 30%** | — |
| <img src="relatorio-cartas/img/385.png" width="48" height="48" alt="385"> | 385 | **Bickuribox** | 🟣 Ultra Rara | Demônio / Trevas | 2300 / 2000 | **Enfraquecer 15%** | yami-bakura:4 4.5% |
| <img src="relatorio-cartas/img/778.png" width="48" height="48" alt="778"> | 778 | **Archfiend of Gilfer** | 🟣 Ultra Rara | Demônio / Trevas | 2200 / 2500 | **Enfraquecer 15%** | duke-devlin:5 4.5%, duke-devlin:4 3.08% |
| <img src="relatorio-cartas/img/812.png" width="48" height="48" alt="812"> | 812 | **Dark Necrofear** | 🟣 Ultra Rara | Demônio / Trevas | 2200 / 2800 | **Enfraquecer 20%** | bakura:4 1.6%, bakura:5 1.6% (+1) |
| <img src="relatorio-cartas/img/087.png" width="48" height="48" alt="087"> | 087 | **Dark Chimera** | 🟣 Ultra Rara | Demônio / Trevas | 2100 / 1900 | **Enfraquecer 15%** | bakura:3 4.5%, bakura:5 4.5% |
| <img src="relatorio-cartas/img/084.png" width="48" height="48" alt="084"> | 084 | **Reaper of the Cards** | 🟣 Ultra Rara | Demônio / Trevas | 1800 / 2000 | **Enfraquecer 15%** | umbra:5 4.5% |
| <img src="relatorio-cartas/img/744.png" width="48" height="48" alt="744"> | 744 | **Hannibal Necromancer** | 🟡 Super Rara | Mago / Trevas | 1400 / 1800 | **Enfraquecer 10%** | umbra:3 8.64% |
| <img src="relatorio-cartas/img/233.png" width="48" height="48" alt="233"> | 233 | **Dark Titan of Terror** | 🔵 Rara | Demônio / Trevas | 1300 / 1100 | **Enfraquecer 10%** | yami-bakura:1 6% |
| <img src="relatorio-cartas/img/112.png" width="48" height="48" alt="112"> | 112 | **That Which Feeds on Life** | 🔵 Rara | Demônio / Trevas | 1200 / 1000 | **Enfraquecer 25%** | bakura:1 5% |
| <img src="relatorio-cartas/img/005.png" width="48" height="48" alt="005"> | 005 | **Ryu-Kishin** | 🔵 Rara | Demônio / Vento | 1000 / 500 | **Enfraquecer 10%** | duke-devlin:1 5% |
| <img src="relatorio-cartas/img/148.png" width="48" height="48" alt="148"> | 148 | **The Shadow Who Controls the Dark** | 🔵 Rara | Demônio / Trevas | 800 / 700 | **Enfraquecer 10%** | bakura:1 5% |
| <img src="relatorio-cartas/img/203.png" width="48" height="48" alt="203"> | 203 | **Phantom Ghost** | 🔵 Rara | Zumbi / Trevas | 600 / 800 | **Enfraquecer 25%** | bakura:1 5% |

### 🕯️ Legado (16)

> Ao morrer, 30% do seu ATK e 30% do seu HP são divididos entre os aliados que sobreviverem ao turno. _(exemplo: Zombie Warrior)_

Raridades: Comum 0 · Rara 6 · Super Rara 7 · Ultra Rara 3 · Secreta 0 · ATK médio 1416

| | # | Carta | Raridade | Tipo / Elem. | ATK / HP | Efeitos | Drop |
|---|---|---|---|---|---:|---|---|
| <img src="relatorio-cartas/img/564.png" width="48" height="48" alt="564"> | 564 | **Great Mammoth of Goldfine** | 🟣 Ultra Rara | Zumbi / Trevas | 2200 / 1800 | **Legado 50%/50%** | bonz:5 3.83%, bonz:4 3.23% (+1) |
| <img src="relatorio-cartas/img/800.png" width="48" height="48" alt="800"> | 800 | **Talons of Shurilane** | 🟣 Ultra Rara | Demônio / Luz | 2100 / 2050 | **Legado 30%/30%** | umbra:5 1.6%, umbra:4 1.59% |
| <img src="relatorio-cartas/img/099.png" width="48" height="48" alt="099"> | 099 | **Pumpking the King of Ghosts** | 🟣 Ultra Rara | Zumbi / Terra | 1800 / 2000 | **Legado 60%/60%** | bonz:5 1.15%, bonz:4 0.97% (+1) |
| <img src="relatorio-cartas/img/106.png" width="48" height="48" alt="106"> | 106 | **Spirit of the Winds** | 🟡 Super Rara | Mago / Vento | 1700 / 1400 | **Legado 30%/30%** | rebecca-hawkins:4 11% |
| <img src="relatorio-cartas/img/545.png" width="48" height="48" alt="545"> | 545 | **Skelgon** | 🟡 Super Rara | Zumbi / Trevas | 1700 / 1900 | **Legado 40%/40%** | bonz:5 9.58%, bonz:4 8.06% (+1) |
| <img src="relatorio-cartas/img/619.png" width="48" height="48" alt="619"> | 619 | **Rock Spirit** | 🟡 Super Rara | Mago / Terra | 1650 / 1900 | **Legado 40%/40%** | rebecca-hawkins:5 11% |
| <img src="relatorio-cartas/img/804.png" width="48" height="48" alt="804"> | 804 | **Headless Knight** | 🟡 Super Rara | Demônio / Terra | 1450 / 1700 | **Legado 40%/40%** | bakura:3 11%, bakura:2 3.93% |
| <img src="relatorio-cartas/img/525.png" width="48" height="48" alt="525"> | 525 | **Spirit of the Mountain** | 🟡 Super Rara | Mago / Terra | 1300 / 1800 | **Legado 40%/40%** | arkana:4 11% |
| <img src="relatorio-cartas/img/780.png" width="48" height="48" alt="780"> | 780 | **The Gross Ghost of Fled Dreams** | 🟡 Super Rara | Demônio / Trevas | 1300 / 1800 | **Legado 40%/40%** | umbra:5 11% |
| <img src="relatorio-cartas/img/779.png" width="48" height="48" alt="779"> | 779 | **The Portrait's Secret** | 🟡 Super Rara | Demônio / Terra | 1200 / 1500 | **Legado 30%/30%** | marik-ishtar:2 6.88% |
| <img src="relatorio-cartas/img/097.png" width="48" height="48" alt="097"> | 097 | **Dragon Zombie** | 🔵 Rara | Zumbi / Trevas | 1600 / 800 | **Legado 40%/40%** | bonz:2 11% |
| <img src="relatorio-cartas/img/096.png" width="48" height="48" alt="096"> | 096 | **Armored Zombie** | 🔵 Rara | Zumbi / Trevas | 1500 / 750 | **Legado 40%/40%** | bonz:1 6.92% |
| <img src="relatorio-cartas/img/030.png" width="48" height="48" alt="030"> | 030 | **Zombie Warrior** | 🔵 Rara | Zumbi / Trevas | 1200 / 900 | **Legado 30%/30%** | bonz:1 6.92% |
| <img src="relatorio-cartas/img/153.png" width="48" height="48" alt="153"> | 153 | **Dokuroizo the Grim Reaper** | 🔵 Rara | Zumbi / Trevas | 900 / 1200 | **Legado 40%/40%** | bonz:2 11%, bonz:1 6.92% |
| <img src="relatorio-cartas/img/563.png" width="48" height="48" alt="563"> | 563 | **Wretched Ghost of the Attic** | 🔵 Rara | Demônio / Trevas | 550 / 400 | **Legado 30%/30%** | duke-devlin:1 5% |
| <img src="relatorio-cartas/img/859.png" width="48" height="48" alt="859"> | 859 | **Earthbound Spirit** | 🔵 Rara | Demônio / Terra | 500 / 2000 | **Legado 50%/50%** | maximillion-pegasus:3 22% |

### 🔮 Canalizar (11)

> Sempre que você usa uma Magia ou Armadilha, ganha +15% do ATK e do HP atuais, permanentemente (cresce como juros). _(exemplo: Time Wizard)_

Raridades: Comum 0 · Rara 6 · Super Rara 2 · Ultra Rara 3 · Secreta 0 · ATK médio 1414

| | # | Carta | Raridade | Tipo / Elem. | ATK / HP | Efeitos | Drop |
|---|---|---|---|---|---:|---|---|
| <img src="relatorio-cartas/img/721.png" width="48" height="48" alt="721"> | 721 | **Magician of Black Chaos** | 🟣 Ultra Rara | Mago / Trevas | 2800 / 2600 | **Canalizar 15%** | — |
| <img src="relatorio-cartas/img/035.png" width="48" height="48" alt="035"> | 035 | **Dark Magician** | 🟣 Ultra Rara | Mago / Trevas | 2500 / 2100 | **Canalizar 15%** | arkana:5 4.5%, arkana:2 2.12% (+1) |
| <img src="relatorio-cartas/img/865.png" width="48" height="48" alt="865"> | 865 | **Dark Magician** | 🟣 Ultra Rara | Mago / Trevas | 2500 / 2100 | **Canalizar 15%** | arkana:5 4.5%, arkana:3 3.33% |
| <img src="relatorio-cartas/img/622.png" width="48" height="48" alt="622"> | 622 | **Ill Witch** | 🟡 Super Rara | Mago / Luz | 1600 / 1500 | **Canalizar 15%** | tea-gardner:4 7.27%, tea-gardner:3 6.5% |
| <img src="relatorio-cartas/img/042.png" width="48" height="48" alt="042"> | 042 | **Illusionist Faceless Mage** | 🟡 Super Rara | Mago / Trevas | 1200 / 2200 | **Canalizar 15%** | rare-hunter:4 11%, rare-hunter:2 5% |
| <img src="relatorio-cartas/img/578.png" width="48" height="48" alt="578"> | 578 | **Leo Wizard** | 🔵 Rara | Mago / Trevas | 1350 / 1200 | **Canalizar 15%** | arkana:3 16.67% |
| <img src="relatorio-cartas/img/259.png" width="48" height="48" alt="259"> | 259 | **Ancient Sorcerer** | 🔵 Rara | Mago / Trevas | 1000 / 1300 | **Canalizar 15%** | arkana:3 16.67% |
| <img src="relatorio-cartas/img/220.png" width="48" height="48" alt="220"> | 220 | **Masked Sorcerer** | 🔵 Rara | Mago / Trevas | 900 / 1400 | **Canalizar 15%** | umbra:2 9.17%, umbra:1 5% |
| <img src="relatorio-cartas/img/861.png" width="48" height="48" alt="861"> | 861 | **Ancient Lamp** | 🔵 Rara | Mago / Vento | 900 / 1400 | **Canalizar 15%** | ishizu-ishtar:2 11.7% |
| <img src="relatorio-cartas/img/016.png" width="48" height="48" alt="016"> | 016 | **Time Wizard** | 🔵 Rara | Mago / Luz | 500 / 400 | **Canalizar 15%** | solomon-muto:3 9.29%, solomon-muto:2 7.33% |
| <img src="relatorio-cartas/img/428.png" width="48" height="48" alt="428"> | 428 | **Magician of Faith** | 🔵 Rara | Mago / Luz | 300 / 400 | **Canalizar 15%** | tea-gardner:4 14.55%, tea-gardner:3 13% |

## 4. Combos: monstros com 2+ keywords

| | # | Carta | Raridade | Tipo / Elem. | ATK / HP | Efeitos | Drop |
|---|---|---|---|---|---:|---|---|
| <img src="relatorio-cartas/img/832.png" width="48" height="48" alt="832"> | 832 | **Obelisk the Tormentor** | 🌈 Secreta | Divino / Luz | 4000 / 4000 | **Perfurante 1** + **Imune a Efeitos** | ishizu-ishtar:5 0.4%, inf 0.32% |
| <img src="relatorio-cartas/img/833.png" width="48" height="48" alt="833"> | 833 | **Slifer the Sky Dragon** | 🌈 Secreta | Divino / Luz | 4000 / 4000 | **Fúria +300** + **Imune a Efeitos** | inf 0.32% |
| <img src="relatorio-cartas/img/834.png" width="48" height="48" alt="834"> | 834 | **The Winged Dragon of Ra** | 🌈 Secreta | Divino / Luz | 4000 / 4000 | **Dreno 50%** + **Imune a Efeitos** | marik-ishtar:5 0.4%, inf 0.32% |
| <img src="relatorio-cartas/img/810.png" width="48" height="48" alt="810"> | 810 | **Revival Jam** | 🔵 Rara | Aqua / Água | 1500 / 500 | **Dreno 50%** + **Sobrevida** | yami-marik:1 3% |
| <img src="relatorio-cartas/img/848.png" width="48" height="48" alt="848"> | 848 | **Kiseitai** | 🔵 Rara | Demônio / Trevas | 300 / 800 | **Reflexo 50%** + **Dreno 50%** | marik-ishtar:2 6.88% |
| <img src="relatorio-cartas/img/731.png" width="48" height="48" alt="731"> | 731 | **Relinquished** | 🔵 Rara | Mago / Trevas | 0 / 300 | **Dreno 100%** + **Toque Mortífero** | — |
| <img src="relatorio-cartas/img/734.png" width="48" height="48" alt="734"> | 734 | **Thousand-Eyes Restrict** | 🔵 Rara | Mago / Trevas | 0 / 300 | **Dreno 100%** + **Toque Mortífero** | yugi-muto:2 6.55% |

## 5. Monstros sem efeito (resumo)

472 monstros sem keyword. Por Tipo:

| Tipo | Qtde | ATK médio | Maior ATK |
|---|---:|---:|---:|
| Demônio | 57 | 1311 | 3300 |
| Guerreiro | 53 | 1423 | 3750 |
| Aqua | 52 | 1134 | 2550 |
| Máquina | 42 | 1577 | 3000 |
| Mago | 37 | 1000 | 2900 |
| Besta | 33 | 1220 | 2300 |
| Dragão | 32 | 2250 | 5000 |
| Inseto | 23 | 1157 | 3500 |
| Fada | 21 | 960 | 1800 |
| Rocha | 21 | 1171 | 3500 |
| Besta Alada | 18 | 1494 | 2300 |
| Planta | 16 | 894 | 2000 |
| Peixe | 12 | 1475 | 2400 |
| Zumbi | 10 | 960 | 1500 |
| Trovão | 10 | 1125 | 2800 |
| Dinossauro | 9 | 1500 | 2200 |
| Piro | 8 | 1069 | 2200 |
| Réptil | 8 | 988 | 1800 |
| Besta-Guerreira | 7 | 1907 | 2000 |
| Serpente Marinha | 3 | 1950 | 2250 |

Os 15 mais fortes sem efeito:

| | # | Carta | Raridade | ATK / HP | Tipo |
|---|---|---|---|---:|---|
| <img src="relatorio-cartas/img/889.png" width="40" height="40" alt="889"> | 889 | Five-Headed Dragon | 🌈 Secreta | 5000 / 5000 | Dragão |
| <img src="relatorio-cartas/img/380.png" width="40" height="40" alt="380"> | 380 | Blue-Eyes Ultimate Dragon | 🌈 Secreta | 4500 / 3800 | Dragão |
| <img src="relatorio-cartas/img/374.png" width="40" height="40" alt="374"> | 374 | Gate Guardian | 🟣 Ultra Rara | 3750 / 3400 | Guerreiro |
| <img src="relatorio-cartas/img/067.png" width="40" height="40" alt="067"> | 067 | Perfectly Ultimate Great Moth | 🟣 Ultra Rara | 3500 / 3000 | Inseto |
| <img src="relatorio-cartas/img/713.png" width="40" height="40" alt="713"> | 713 | Meteor Black Dragon | 🟣 Ultra Rara | 3500 / 2000 | Dragão |
| <img src="relatorio-cartas/img/883.png" width="40" height="40" alt="883"> | 883 | Valkyrion the Magna Warrior | 🟣 Ultra Rara | 3500 / 3850 | Rocha |
| <img src="relatorio-cartas/img/882.png" width="40" height="40" alt="882"> | 882 | Masked Beast Des Gardius | 🟣 Ultra Rara | 3300 / 2500 | Demônio |
| <img src="relatorio-cartas/img/217.png" width="40" height="40" alt="217"> | 217 | Black Skull Dragon | 🟣 Ultra Rara | 3200 / 2500 | Dragão |
| <img src="relatorio-cartas/img/854.png" width="40" height="40" alt="854"> | 854 | The Masked Beast | 🟣 Ultra Rara | 3200 / 1800 | Demônio |
| <img src="relatorio-cartas/img/001.png" width="40" height="40" alt="001"> | 001 | Blue-Eyes White Dragon | 🟣 Ultra Rara | 3000 / 2500 | Dragão |
| <img src="relatorio-cartas/img/364.png" width="40" height="40" alt="364"> | 364 | Black Luster Soldier | 🟣 Ultra Rara | 3000 / 2500 | Guerreiro |
| <img src="relatorio-cartas/img/392.png" width="40" height="40" alt="392"> | 392 | Metalzoa | 🟣 Ultra Rara | 3000 / 2300 | Máquina |
| <img src="relatorio-cartas/img/887.png" width="40" height="40" alt="887"> | 887 | Blue-Eyes White Dragon | 🟣 Ultra Rara | 3000 / 2500 | Dragão |
| <img src="relatorio-cartas/img/708.png" width="40" height="40" alt="708"> | 708 | Cosmo Queen | 🟣 Ultra Rara | 2900 / 2450 | Mago |
| <img src="relatorio-cartas/img/705.png" width="40" height="40" alt="705"> | 705 | Tri-Horned Dragon | 🟣 Ultra Rara | 2850 / 2350 | Dragão |

## 6. Magias e Armadilhas

| Efeito | Cartas |
|---|---:|
| Ritual | 27 |
| Armadilha: enfraquecer | 12 |
| Dano em área | 10 |
| Cura | 7 |
| Enfraquece todos | 7 |
| Dano direto | 6 |
| Armadilha: atirador | 4 |
| Descartar deck | 4 |
| Varre campo | 3 |
| Buff de time | 3 |
| Controle Mental | 2 |
| Raigeki (varre inimigos) | 1 |
| Reviver | 1 |
| Dano em % do HP | 1 |
| Anular Magias | 1 |

### Ritual (27)

| | # | Carta | Tipo | Raridade | Perfil | Resumo | Drop |
|---|---|---|---|---|---|---|---|
| <img src="relatorio-cartas/img/675.png" width="40" height="40" alt="675"> | 675 | **Ultimate Dragon** | Magia | 🌈 Secreta | atkBonus=400 hpBonus=400 | Ritual: bane Blue-Eyes White Dragon + Blue-Eyes White Dragon + Blue-Eyes White Dragon do seu Cemitério e invoca Blue-Eyes Ultimate Dragon (4500/3800) numa zona vazia. Espera na mão até poder pagar. | arkana:2 5.29% |
| <img src="relatorio-cartas/img/981.png" width="40" height="40" alt="981"> | 981 | **Ritual do Dragão de Cinco Cabeças** | Magia | 🌈 Secreta |  | Ritual: bane 5 Dragão do seu Cemitério e invoca Five-Headed Dragon (5000/5000) numa zona vazia. Espera na mão até poder pagar. | seto-kaiba:5 3% |
| <img src="relatorio-cartas/img/982.png" width="40" height="40" alt="982"> | 982 | **Contrato do Proibido** | Magia | 🌈 Secreta |  | Com as 5 partes de Exodia (mão ou Cemitério), bane-as e invoca Exodia, o Proibido! | solomon-muto:5 2%, rare-hunter:5 1.5% |
| <img src="relatorio-cartas/img/667.png" width="40" height="40" alt="667"> | 667 | **Gate Guardian Ritual** | Magia | 🟣 Ultra Rara | atkBonus=400 hpBonus=400 | Ritual: bane Sanga of the Thunder + Kazejin + Suijin do seu Cemitério e invoca Gate Guardian (3750/3400) numa zona vazia. Espera na mão até poder pagar. | ishizu-ishtar:1 4.79% |
| <img src="relatorio-cartas/img/670.png" width="40" height="40" alt="670"> | 670 | **Black Luster Ritual** | Magia | 🟣 Ultra Rara | atkBonus=400 hpBonus=400 | Ritual: bane 4 Guerreiro do seu Cemitério e invoca Black Luster Soldier (3000/2500) numa zona vazia. Espera na mão até poder pagar. | seto-kaiba:3 11% |
| <img src="relatorio-cartas/img/671.png" width="40" height="40" alt="671"> | 671 | **Zera Ritual** | Magia | 🟣 Ultra Rara | atkBonus=400 hpBonus=400 | Ritual: bane 4 Demônio do seu Cemitério e invoca Zera the Mant (2800/2300) numa zona vazia. Espera na mão até poder pagar. | seto-kaiba:2 6.88% |
| <img src="relatorio-cartas/img/677.png" width="40" height="40" alt="677"> | 677 | **Hamburger Recipe** | Magia | 🟣 Ultra Rara | atkBonus=400 hpBonus=400 | Ritual: bane 2 Guerreiro do seu Cemitério e invoca Hungry Burger (2000/1850) numa zona vazia. Espera na mão até poder pagar. | yugi-muto:4 11% |
| <img src="relatorio-cartas/img/678.png" width="40" height="40" alt="678"> | 678 | **Revival of Sennen Genjin** | Magia | 🟣 Ultra Rara | atkBonus=400 hpBonus=400 | Ritual: bane 3 Besta-Guerreira ou Besta do seu Cemitério e invoca Sengenjin (2750/2500) numa zona vazia. Espera na mão até poder pagar. | bonz:5 9.58%, bonz:4 8.06% (+1) |
| <img src="relatorio-cartas/img/679.png" width="40" height="40" alt="679"> | 679 | **Novox's Prayer** | Magia | 🟣 Ultra Rara | atkBonus=400 hpBonus=400 | Ritual: bane 3 Guerreiro do seu Cemitério e invoca Skull Guardian (2050/2500) numa zona vazia. Espera na mão até poder pagar. | tea-gardner:5 7.92% |
| <img src="relatorio-cartas/img/680.png" width="40" height="40" alt="680"> | 680 | **Curse of Tri-Horned Dragon** | Magia | 🟣 Ultra Rara | atkBonus=400 hpBonus=400 | Ritual: bane 4 Dragão do seu Cemitério e invoca Tri-Horned Dragon (2850/2350) numa zona vazia. Espera na mão até poder pagar. | valon:1 3.95% |
| <img src="relatorio-cartas/img/692.png" width="40" height="40" alt="692"> | 692 | **Turtle Oath** | Magia | 🟣 Ultra Rara | atkBonus=400 hpBonus=400 | Ritual: bane 3 Aqua do seu Cemitério e invoca Crab Turtle (2550/2500) numa zona vazia. Espera na mão até poder pagar. | duke-devlin:4 7.69% |
| <img src="relatorio-cartas/img/693.png" width="40" height="40" alt="693"> | 693 | **Contract of Mask** | Magia | 🟣 Ultra Rara | atkBonus=400 hpBonus=400 | Ritual: bane 2 Mago do seu Cemitério e invoca Mask of Shine & Dark (2000/1800) numa zona vazia. Espera na mão até poder pagar. | duke-devlin:5 11% |
| <img src="relatorio-cartas/img/694.png" width="40" height="40" alt="694"> | 694 | **Resurrection of Chakra** | Magia | 🟣 Ultra Rara | atkBonus=400 hpBonus=400 | Ritual: bane 3 Demônio do seu Cemitério e invoca Chakra (2450/2000) numa zona vazia. Espera na mão até poder pagar. | bonz:5 9.58%, bonz:4 8.06% (+1) |
| <img src="relatorio-cartas/img/696.png" width="40" height="40" alt="696"> | 696 | **Javelin Beetle Pact** | Magia | 🟣 Ultra Rara | atkBonus=400 hpBonus=400 | Ritual: bane 3 Inseto do seu Cemitério e invoca Javelin Beetle (2450/2550) numa zona vazia. Espera na mão até poder pagar. | yami-bakura:2 6.55% |
| <img src="relatorio-cartas/img/698.png" width="40" height="40" alt="698"> | 698 | **Cosmo Queen's Prayer** | Magia | 🟣 Ultra Rara | atkBonus=400 hpBonus=400 | Ritual: bane 4 Mago do seu Cemitério e invoca Cosmo Queen (2900/2450) numa zona vazia. Espera na mão até poder pagar. | rebecca-hawkins:4 11% |
| <img src="relatorio-cartas/img/722.png" width="40" height="40" alt="722"> | 722 | **Black Magic Ritual** | Magia | 🟣 Ultra Rara | atkBonus=400 hpBonus=400 | Ritual: bane 4 Mago do seu Cemitério e invoca Magician of Black Chaos (2800/2600) numa zona vazia. Espera na mão até poder pagar. | arkana:3 8.33% |
| <img src="relatorio-cartas/img/665.png" width="40" height="40" alt="665"> | 665 | **Curse of Millennium Shield** | Magia | 🟡 Super Rara | atkBonus=400 hpBonus=400 | Ritual: bane 2 Guerreiro do seu Cemitério e invoca Millennium Shield (0/3000) numa zona vazia. Espera na mão até poder pagar. | espa-roba:3 7.74% |
| <img src="relatorio-cartas/img/666.png" width="40" height="40" alt="666"> | 666 | **Yamadron Ritual** | Magia | 🟡 Super Rara | atkBonus=400 hpBonus=400 | Ritual: bane 2 Dragão do seu Cemitério e invoca Yamadron (1600/1800) numa zona vazia. Espera na mão até poder pagar. | rare-hunter:2 5% |
| <img src="relatorio-cartas/img/673.png" width="40" height="40" alt="673"> | 673 | **War-Lion Ritual** | Magia | 🟡 Super Rara | atkBonus=400 hpBonus=400 | Ritual: bane 3 Besta do seu Cemitério e invoca Super War-Lion (2300/2100) numa zona vazia. Espera na mão até poder pagar. | noah-kaiba:1 4.09% |
| <img src="relatorio-cartas/img/674.png" width="40" height="40" alt="674"> | 674 | **Beastly Mirror Ritual** | Magia | 🟡 Super Rara | atkBonus=400 hpBonus=400 | Ritual: bane 2 Demônio do seu Cemitério e invoca Fiend's Mirror (2100/1800) numa zona vazia. Espera na mão até poder pagar. | bandit-keith:4 11% |
| <img src="relatorio-cartas/img/676.png" width="40" height="40" alt="676"> | 676 | **Commencement Dance** | Magia | 🟡 Super Rara | atkBonus=400 hpBonus=400 | Ritual: bane 2 Guerreiro do seu Cemitério e invoca Performance of Sword (1950/1850) numa zona vazia. Espera na mão até poder pagar. | bandit-keith:3 9.56% |
| <img src="relatorio-cartas/img/691.png" width="40" height="40" alt="691"> | 691 | **Revived Serpent Night Dragon** | Magia | 🟡 Super Rara | atkBonus=400 hpBonus=400 | Ritual: bane 3 Dragão do seu Cemitério e invoca Serpent Night Dragon (2350/2400) numa zona vazia. Espera na mão até poder pagar. | yugi-muto:5 11% |
| <img src="relatorio-cartas/img/695.png" width="40" height="40" alt="695"> | 695 | **Puppet Ritual** | Magia | 🟡 Super Rara | atkBonus=400 hpBonus=400 | Ritual: bane 2 Demônio do seu Cemitério e invoca Psycho-Puppet (2000/2350) numa zona vazia. Espera na mão até poder pagar. | bandit-keith:2 6.55% |
| <img src="relatorio-cartas/img/697.png" width="40" height="40" alt="697"> | 697 | **Garma Sword Oath** | Magia | 🟡 Super Rara | atkBonus=400 hpBonus=400 | Ritual: bane 3 Guerreiro do seu Cemitério e invoca Garma Sword (2550/2150) numa zona vazia. Espera na mão até poder pagar. | arkana:3 8.33% |
| <img src="relatorio-cartas/img/699.png" width="40" height="40" alt="699"> | 699 | **Revival of Dokurorider** | Magia | 🟡 Super Rara | atkBonus=400 hpBonus=400 | Ritual: bane 2 Zumbi do seu Cemitério e invoca Dokurorider (1900/1850) numa zona vazia. Espera na mão até poder pagar. | bonz:5 9.58%, bonz:3 7.29% (+1) |
| <img src="relatorio-cartas/img/700.png" width="40" height="40" alt="700"> | 700 | **Fortress Whale's Oath** | Magia | 🟡 Super Rara | atkBonus=400 hpBonus=400 | Ritual: bane 3 Peixe do seu Cemitério e invoca Fortress Whale (2350/2150) numa zona vazia. Espera na mão até poder pagar. | ishizu-ishtar:5 11% |
| <img src="relatorio-cartas/img/783.png" width="40" height="40" alt="783"> | 783 | **Black Illusion Ritual** | Magia | 🔵 Rara | atkBonus=400 hpBonus=400 | Ritual: bane 2 Mago do seu Cemitério e invoca Relinquished (0/300) numa zona vazia. Espera na mão até poder pagar. | arkana:4 11%, arkana:5 11% |

### Armadilha: enfraquecer (12)

| | # | Carta | Tipo | Raridade | Perfil | Resumo | Drop |
|---|---|---|---|---|---|---|---|
| <img src="relatorio-cartas/img/583.png" width="40" height="40" alt="583"> | 583 | **Destiny Board** | Armadilha | ⚪ Comum | dmg=250 debuff=400 | Armadilha reduz -400 ATK e causa 250 de dano! | bakura:4 22% |
| <img src="relatorio-cartas/img/584.png" width="40" height="40" alt="584"> | 584 | **Spirit Message "I"** | Armadilha | ⚪ Comum | dmg=250 debuff=400 | Armadilha reduz -400 ATK e causa 250 de dano! | yami-yugi:1 6.92% |
| <img src="relatorio-cartas/img/585.png" width="40" height="40" alt="585"> | 585 | **Spirit Message "N"** | Armadilha | ⚪ Comum | dmg=250 debuff=400 | Armadilha reduz -400 ATK e causa 250 de dano! | yami-yugi:2 16.18% |
| <img src="relatorio-cartas/img/586.png" width="40" height="40" alt="586"> | 586 | **Spirit Message "A"** | Armadilha | ⚪ Comum | dmg=250 debuff=400 | Armadilha reduz -400 ATK e causa 250 de dano! | yami-yugi:1 6.92% |
| <img src="relatorio-cartas/img/587.png" width="40" height="40" alt="587"> | 587 | **Spirit Message "L"** | Armadilha | ⚪ Comum | dmg=250 debuff=400 | Armadilha reduz -400 ATK e causa 250 de dano! | yami-yugi:3 15.26% |
| <img src="relatorio-cartas/img/681.png" width="40" height="40" alt="681"> | 681 | **House of Adhesive Tape** | Armadilha | ⚪ Comum | dmg=250 debuff=400 | Armadilha reduz -400 ATK e causa 250 de dano! | mokuba-kaiba:5 13.19%, mokuba-kaiba:3 10.48% |
| <img src="relatorio-cartas/img/682.png" width="40" height="40" alt="682"> | 682 | **Eatgaboon** | Armadilha | ⚪ Comum | dmg=250 debuff=400 | Armadilha reduz -400 ATK e causa 250 de dano! | odion:4 18.78%, odion:2 10.19% |
| <img src="relatorio-cartas/img/687.png" width="40" height="40" alt="687"> | 687 | **Goblin Fan** | Armadilha | ⚪ Comum | dmg=250 debuff=400 | Armadilha reduz -400 ATK e causa 250 de dano! | mokuba-kaiba:4 14.04%, mokuba-kaiba:2 9.65% |
| <img src="relatorio-cartas/img/688.png" width="40" height="40" alt="688"> | 688 | **Bad Reaction to Simochi** | Armadilha | ⚪ Comum | dmg=250 debuff=400 | Armadilha reduz -400 ATK e causa 250 de dano! | yami-bakura:1 6% |
| <img src="relatorio-cartas/img/689.png" width="40" height="40" alt="689"> | 689 | **Reverse Trap** | Armadilha | ⚪ Comum | dmg=250 debuff=400 | Armadilha reduz -400 ATK e causa 250 de dano! | bandit-keith:2 13.1%, bandit-keith:1 6.43% |
| <img src="relatorio-cartas/img/690.png" width="40" height="40" alt="690"> | 690 | **Fake Trap** | Armadilha | ⚪ Comum | dmg=250 debuff=400 | Armadilha reduz -400 ATK e causa 250 de dano! | mokuba-kaiba:4 14.04%, mokuba-kaiba:5 13.19% (+1) |
| <img src="relatorio-cartas/img/782.png" width="40" height="40" alt="782"> | 782 | **Anti Raigeki** | Armadilha | ⚪ Comum | dmg=250 debuff=400 | Armadilha reduz -400 ATK e causa 250 de dano! | bandit-keith:1 6.43% |

### Dano em área (10)

| | # | Carta | Tipo | Raridade | Perfil | Resumo | Drop |
|---|---|---|---|---|---|---|---|
| <img src="relatorio-cartas/img/653.png" width="40" height="40" alt="653"> | 653 | **Warrior Elimination** | Magia | 🟡 Super Rara | dmg=550 | Rajada atinge TODOS os monstros inimigos (-550 HP)! | espa-roba:5 4.5% |
| <img src="relatorio-cartas/img/660.png" width="40" height="40" alt="660"> | 660 | **Acid Rain** | Magia | 🟡 Super Rara | dmg=550 | Rajada atinge TODOS os monstros inimigos (-550 HP)! | seto-kaiba:3 4.5%, seto-kaiba:4 4.5% |
| <img src="relatorio-cartas/img/662.png" width="40" height="40" alt="662"> | 662 | **Eradicating Aerosol** | Magia | 🟡 Super Rara | dmg=550 | Rajada atinge TODOS os monstros inimigos (-550 HP)! | yami-bakura:3 4.5%, yami-bakura:5 4.5% |
| <img src="relatorio-cartas/img/663.png" width="40" height="40" alt="663"> | 663 | **Breath of Light** | Magia | 🟡 Super Rara | dmg=550 | Rajada atinge TODOS os monstros inimigos (-550 HP)! | maximillion-pegasus:3 4.5%, maximillion-pegasus:4 4.5% (+1) |
| <img src="relatorio-cartas/img/664.png" width="40" height="40" alt="664"> | 664 | **Eternal Drought** | Magia | 🟡 Super Rara | dmg=550 | Rajada atinge TODOS os monstros inimigos (-550 HP)! | maximillion-pegasus:3 4.5%, maximillion-pegasus:4 4.5% (+1) |
| <img src="relatorio-cartas/img/672.png" width="40" height="40" alt="672"> | 672 | **Harpie's Feather Duster** | Magia | 🟡 Super Rara | dmg=550 | Rajada atinge TODOS os monstros inimigos (-550 HP)! | ishizu-ishtar:3 4.5%, ishizu-ishtar:4 4.5% (+2) |
| <img src="relatorio-cartas/img/786.png" width="40" height="40" alt="786"> | 786 | **Exile of the Wicked** | Magia | 🟡 Super Rara | dmg=550 | Rajada atinge TODOS os monstros inimigos (-550 HP)! | ishizu-ishtar:3 4.5% |
| <img src="relatorio-cartas/img/787.png" width="40" height="40" alt="787"> | 787 | **Last Day of Witch** | Magia | 🟡 Super Rara | dmg=550 | Rajada atinge TODOS os monstros inimigos (-550 HP)! | espa-roba:5 4.5% |
| <img src="relatorio-cartas/img/894.png" width="40" height="40" alt="894"> | 894 | **Heavy Storm** | Magia | 🟡 Super Rara | dmg=550 | Rajada atinge TODOS os monstros inimigos (-550 HP)! | dartz:5 4.5% |
| <img src="relatorio-cartas/img/973.png" width="40" height="40" alt="973"> | 973 | **Tempestade Ígnea** | Magia | 🟡 Super Rara | dmg=900 | Chuva de fogo atinge TODOS os monstros inimigos (-900 HP)! | dartz:5 4.5% |

### Cura (7)

| | # | Carta | Tipo | Raridade | Perfil | Resumo | Drop |
|---|---|---|---|---|---|---|---|
| <img src="relatorio-cartas/img/976.png" width="40" height="40" alt="976"> | 976 | **Bênção da Vida** | Magia | 🟡 Super Rara | healPct=50 | Restaura 50% do HP máximo de todos os monstros aliados (o excesso vira HP máximo)! | tea-gardner:2 9.17%, tea-gardner:1 6.43% |
| <img src="relatorio-cartas/img/975.png" width="40" height="40" alt="975"> | 975 | **Elixir do Milênio** | Magia | 🔵 Rara | heal=1500 | Restaura +1500 HP de todos os monstros aliados (o excesso vira HP máximo)! | serenity-wheeler:3 8.13%, serenity-wheeler:2 6.88% |
| <img src="relatorio-cartas/img/338.png" width="40" height="40" alt="338"> | 338 | **Mooyan Curry** | Magia | ⚪ Comum | heal=350 | Restaura +350 HP de todos os monstros aliados! | espa-roba:1 5.63% |
| <img src="relatorio-cartas/img/339.png" width="40" height="40" alt="339"> | 339 | **Red Medicine** | Magia | ⚪ Comum | heal=500 | Restaura +500 HP de todos os monstros aliados! | mokuba-kaiba:3 10.48%, mokuba-kaiba:2 9.65% |
| <img src="relatorio-cartas/img/340.png" width="40" height="40" alt="340"> | 340 | **Goblin's Secret Remedy** | Magia | ⚪ Comum | heal=600 | Restaura +600 HP de todos os monstros aliados! | tea-gardner:5 15.83%, tea-gardner:2 9.17% (+1) |
| <img src="relatorio-cartas/img/341.png" width="40" height="40" alt="341"> | 341 | **Soul of the Pure** | Magia | ⚪ Comum | heal=750 | Restaura +750 HP de todos os monstros aliados! | tea-gardner:2 9.17%, tea-gardner:1 6.43% |
| <img src="relatorio-cartas/img/342.png" width="40" height="40" alt="342"> | 342 | **Dian Keto the Cure Master** | Magia | ⚪ Comum | heal=950 | Restaura +950 HP de todos os monstros aliados! | serenity-wheeler:3 8.13%, serenity-wheeler:2 6.88% |

### Enfraquece todos (7)

| | # | Carta | Tipo | Raridade | Perfil | Resumo | Drop |
|---|---|---|---|---|---|---|---|
| <img src="relatorio-cartas/img/348.png" width="40" height="40" alt="348"> | 348 | **Swords of Revealing Light** | Magia | 🟡 Super Rara | debuff=350 | Reduz -350 ATK de TODOS os monstros inimigos! | yami-yugi:2 3.24% |
| <img src="relatorio-cartas/img/349.png" width="40" height="40" alt="349"> | 349 | **Spellbinding Circle** | Magia | 🟡 Super Rara | debuff=350 | Reduz -350 ATK de TODOS os monstros inimigos! | yami-yugi:3 3.05% |
| <img src="relatorio-cartas/img/661.png" width="40" height="40" alt="661"> | 661 | **Crush Card Virus** | Magia | 🟡 Super Rara | debuff=550 | Reduz -550 ATK de TODOS os monstros inimigos! | yami-marik:3 4.5%, yami-marik:5 4.5% |
| <img src="relatorio-cartas/img/669.png" width="40" height="40" alt="669"> | 669 | **Shadow Spell** | Magia | 🟡 Super Rara | debuff=350 | Reduz -350 ATK de TODOS os monstros inimigos! | yami-marik:3 4.5%, yami-marik:4 4.5% |
| <img src="relatorio-cartas/img/870.png" width="40" height="40" alt="870"> | 870 | **Amazoness Archers** | Armadilha | 🟡 Super Rara | debuff=350 | Reduz -350 ATK de TODOS os monstros inimigos! | noah-kaiba:3 4.5% |
| <img src="relatorio-cartas/img/891.png" width="40" height="40" alt="891"> | 891 | **Messenger of Peace** | Magia | 🟡 Super Rara | debuff=350 | Reduz -350 ATK de TODOS os monstros inimigos! | rafael:5 4.5% |
| <img src="relatorio-cartas/img/899.png" width="40" height="40" alt="899"> | 899 | **Infinite Dismissal** | Armadilha | 🟡 Super Rara | debuff=350 | Reduz -350 ATK de TODOS os monstros inimigos! | rafael:5 4.5% |

### Dano direto (6)

| | # | Carta | Tipo | Raridade | Perfil | Resumo | Drop |
|---|---|---|---|---|---|---|---|
| <img src="relatorio-cartas/img/974.png" width="40" height="40" alt="974"> | 974 | **Inferno Final** | Magia | 🟡 Super Rara | dmg=1800 | Lança um inferno no inimigo mais forte (-1800 HP)! | joey-wheeler:3 11%, joey-wheeler:2 10.58% |
| <img src="relatorio-cartas/img/343.png" width="40" height="40" alt="343"> | 343 | **Sparks** | Magia | 🔵 Rara | dmg=350 | Lança bola de fogo (-350 HP no inimigo mais forte)! | joey-wheeler:3 11%, joey-wheeler:2 10.58% |
| <img src="relatorio-cartas/img/344.png" width="40" height="40" alt="344"> | 344 | **Hinotama** | Magia | 🔵 Rara | dmg=500 | Lança bola de fogo (-500 HP no inimigo mais forte)! | joey-wheeler:3 11%, joey-wheeler:4 11% (+2) |
| <img src="relatorio-cartas/img/345.png" width="40" height="40" alt="345"> | 345 | **Final Flame** | Magia | 🔵 Rara | dmg=600 | Lança bola de fogo (-600 HP no inimigo mais forte)! | joey-wheeler:3 11%, joey-wheeler:2 10.58% |
| <img src="relatorio-cartas/img/346.png" width="40" height="40" alt="346"> | 346 | **Ookazi** | Magia | 🔵 Rara | dmg=700 | Lança bola de fogo (-700 HP no inimigo mais forte)! | seto-kaiba:2 6.88% |
| <img src="relatorio-cartas/img/347.png" width="40" height="40" alt="347"> | 347 | **Tremendous Fire** | Magia | 🔵 Rara | dmg=850 | Lança bola de fogo (-850 HP no inimigo mais forte)! | yami-yugi:4 11% |

### Armadilha: atirador (4)

| | # | Carta | Tipo | Raridade | Perfil | Resumo | Drop |
|---|---|---|---|---|---|---|---|
| <img src="relatorio-cartas/img/683.png" width="40" height="40" alt="683"> | 683 | **Bear Trap** | Armadilha | 🟡 Super Rara | dmg=750 debuff=0 | Armadilha explode sob o inimigo mais forte (-750 HP)! | bandit-keith:3 3.82%, bandit-keith:2 2.62% |
| <img src="relatorio-cartas/img/684.png" width="40" height="40" alt="684"> | 684 | **Invisible Wire** | Armadilha | 🟡 Super Rara | dmg=750 debuff=0 | Armadilha explode sob o inimigo mais forte (-750 HP)! | yami-bakura:4 4.5% |
| <img src="relatorio-cartas/img/685.png" width="40" height="40" alt="685"> | 685 | **Acid Trap Hole** | Armadilha | 🟡 Super Rara | dmg=750 debuff=0 | Armadilha explode sob o inimigo mais forte (-750 HP)! | odion:3 4.5%, odion:5 4.5% (+2) |
| <img src="relatorio-cartas/img/686.png" width="40" height="40" alt="686"> | 686 | **Widespread Ruin** | Armadilha | 🟡 Super Rara | dmg=750 debuff=0 | Armadilha explode sob o inimigo mais forte (-750 HP)! | odion:3 4.5%, odion:5 4.5% (+2) |

### Descartar deck (4)

| | # | Carta | Tipo | Raridade | Perfil | Resumo | Drop |
|---|---|---|---|---|---|---|---|
| <img src="relatorio-cartas/img/788.png" width="40" height="40" alt="788"> | 788 | **Restructer Revolution** | Magia | 🔵 Rara | millCount=1 | Drena 1 carta do deck inimigo e dá +250 ATK a um aliado! | seto-kaiba:1 3.75% |
| <img src="relatorio-cartas/img/789.png" width="40" height="40" alt="789"> | 789 | **Pot of Greed** | Magia | 🔵 Rara | millCount=2 | Descarta 2 cartas do deck inimigo e dá +250 ATK a um aliado! | duke-devlin:5 11%, duke-devlin:4 7.69% |
| <img src="relatorio-cartas/img/790.png" width="40" height="40" alt="790"> | 790 | **The Inexperienced Spy** | Magia | 🔵 Rara | millCount=1 | Drena 1 carta do deck inimigo e dá +250 ATK a um aliado! | rebecca-hawkins:3 6.5% |
| <img src="relatorio-cartas/img/896.png" width="40" height="40" alt="896"> | 896 | **Gravedigger Ghoul** | Magia | 🔵 Rara | millCount=1 | Drena 1 carta do deck inimigo e dá +250 ATK a um aliado! | bonz:5 9.58%, bonz:2 5.5% (+1) |

### Varre campo (3)

| | # | Carta | Tipo | Raridade | Perfil | Resumo | Drop |
|---|---|---|---|---|---|---|---|
| <img src="relatorio-cartas/img/336.png" width="40" height="40" alt="336"> | 336 | **Dark Hole** | Magia | 🟣 Ultra Rara | enemyDmg=1200 allyDmg=550 | Vórtice negro suga o campo (-1200 HP inimigos / -550 aliados)! | yugi-muto:4 1.47% |
| <img src="relatorio-cartas/img/893.png" width="40" height="40" alt="893"> | 893 | **Final Destiny** | Magia | 🟣 Ultra Rara | enemyDmg=1200 allyDmg=550 | Vórtice negro suga o campo (-1200 HP inimigos / -550 aliados)! | marik-ishtar:4 1.6% |
| <img src="relatorio-cartas/img/897.png" width="40" height="40" alt="897"> | 897 | **Torrential Tribute** | Armadilha | 🟣 Ultra Rara | enemyDmg=1100 allyDmg=500 | Onda gigante devasta o campo (-1100 HP inimigos / -500 aliados)! | dartz:4 1.6%, dartz:5 1.6% |

### Buff de time (3)

| | # | Carta | Tipo | Raridade | Perfil | Resumo | Drop |
|---|---|---|---|---|---|---|---|
| <img src="relatorio-cartas/img/977.png" width="40" height="40" alt="977"> | 977 | **Lâmina Vorpal** | Magia | 🟣 Ultra Rara |  | Todo o seu time ganha Toque Mortífero neste turno! | marik-ishtar:5 1.6% |
| <img src="relatorio-cartas/img/978.png" width="40" height="40" alt="978"> | 978 | **Vento Cortante** | Magia | 🟡 Super Rara |  | Todo o seu time ganha Primeiro Golpe neste turno! | yami-yugi:2 3.24% |
| <img src="relatorio-cartas/img/979.png" width="40" height="40" alt="979"> | 979 | **Escudo Sagrado** | Magia | 🔵 Rara |  | Todo o seu time ganha Sobrevida neste turno! | tea-gardner:5 15.83%, tea-gardner:2 9.17% (+1) |

### Controle Mental (2)

| | # | Carta | Tipo | Raridade | Perfil | Resumo | Drop |
|---|---|---|---|---|---|---|---|
| <img src="relatorio-cartas/img/781.png" width="40" height="40" alt="781"> | 781 | **Brain Control** | Magia | 🟣 Ultra Rara |  | Toma o controle do monstro inimigo mais forte! | alister:5 1.6% |
| <img src="relatorio-cartas/img/784.png" width="40" height="40" alt="784"> | 784 | **Change of Heart** | Magia | 🟣 Ultra Rara |  | Toma o controle do monstro inimigo mais forte! | marik-ishtar:5 1.6% |

### Raigeki (varre inimigos) (1)

| | # | Carta | Tipo | Raridade | Perfil | Resumo | Drop |
|---|---|---|---|---|---|---|---|
| <img src="relatorio-cartas/img/337.png" width="40" height="40" alt="337"> | 337 | **Raigeki** | Magia | 🟣 Ultra Rara | power=1400 | Raios atingem TODOS os inimigos (-1400 HP)! | seto-kaiba:5 1.6% |

### Reviver (1)

| | # | Carta | Tipo | Raridade | Perfil | Resumo | Drop |
|---|---|---|---|---|---|---|---|
| <img src="relatorio-cartas/img/895.png" width="40" height="40" alt="895"> | 895 | **Monster Reborn** | Magia | 🟣 Ultra Rara |  | Ressuscita o monstro mais forte do Cemitério! | maximillion-pegasus:4 1.6%, maximillion-pegasus:5 1.6% |

### Dano em % do HP (1)

| | # | Carta | Tipo | Raridade | Perfil | Resumo | Drop |
|---|---|---|---|---|---|---|---|
| <img src="relatorio-cartas/img/972.png" width="40" height="40" alt="972"> | 972 | **Chama Purificadora** | Magia | 🟡 Super Rara | pct=40 | Queima o inimigo mais forte: -40% do HP máximo dele! | yami-yugi:4 11% |

### Anular Magias (1)

| | # | Carta | Tipo | Raridade | Perfil | Resumo | Drop |
|---|---|---|---|---|---|---|---|
| <img src="relatorio-cartas/img/980.png" width="40" height="40" alt="980"> | 980 | **Selo Anti-Magia** | Armadilha | 🟡 Super Rara | count=2 | Anula as próximas 2 Magias/Armadilhas do inimigo! | bandit-keith:1 6.43% |

## 7. Equipamentos

Equipam numa cópia de monstro (1 slot por carta), não entram no deck. Bônus ×1,6 (×1,5 extra com afinidade). A keyword concedida só vale em monstro com afinidade.

| | # | Carta | Raridade | Afinidade | +ATK / +HP | Concede | Drop |
|---|---|---|---|---|---:|---|---|
| <img src="relatorio-cartas/img/657.png" width="40" height="40" alt="657"> | 657 | Megamorph | 🌈 Secreta | — | 800 / 300 | — | arkana:4 4.5% |
| <img src="relatorio-cartas/img/304.png" width="40" height="40" alt="304"> | 304 | Axe of Despair | 🌈 Secreta | — | 700 / 200 | — | noah-kaiba:4 4.5% |
| <img src="relatorio-cartas/img/900.png" width="40" height="40" alt="900"> | 900 | 7 Completed | 🌈 Secreta | Tipo Máquina | 700 / 200 | — | ishizu-ishtar:4 4.5% |
| <img src="relatorio-cartas/img/314.png" width="40" height="40" alt="314"> | 314 | Horn of the Unicorn | 🟣 Ultra Rara | — | 500 / 400 | — | rebecca-hawkins:3 6.5% |
| <img src="relatorio-cartas/img/658.png" width="40" height="40" alt="658"> | 658 | Metalmorph | 🟣 Ultra Rara | — | 500 / 400 | — | rare-hunter:3 8.78% |
| <img src="relatorio-cartas/img/301.png" width="40" height="40" alt="301"> | 301 | Legendary Sword | 🟣 Ultra Rara | Tipo Guerreiro | 400 / 200 | Primeiro Golpe | ishizu-ishtar:1 4.79% |
| <img src="relatorio-cartas/img/302.png" width="40" height="40" alt="302"> | 302 | Sword of Dark Destruction | 🟣 Ultra Rara | Elem. Trevas | 400 / 200 | Toque Mortífero | rebecca-hawkins:3 6.5% |
| <img src="relatorio-cartas/img/303.png" width="40" height="40" alt="303"> | 303 | Dark Energy | 🟡 Super Rara | Tipo Demônio | 400 / 200 | — | alister:1 5.63% |
| <img src="relatorio-cartas/img/305.png" width="40" height="40" alt="305"> | 305 | Laser Cannon Armor | 🟡 Super Rara | Tipo Inseto | 400 / 200 | — | rare-hunter:2 5% |
| <img src="relatorio-cartas/img/306.png" width="40" height="40" alt="306"> | 306 | Insect Armor with Laser Cannon | 🟡 Super Rara | Tipo Inseto | 400 / 200 | — | ishizu-ishtar:1 4.79% |
| <img src="relatorio-cartas/img/307.png" width="40" height="40" alt="307"> | 307 | Elf's Light | 🟡 Super Rara | Elem. Luz | 400 / 200 | — | noah-kaiba:2 7.86% |
| <img src="relatorio-cartas/img/308.png" width="40" height="40" alt="308"> | 308 | Beast Fangs | 🟡 Super Rara | Tipo Besta | 400 / 200 | — | rebecca-hawkins:2 4.58% |
| <img src="relatorio-cartas/img/309.png" width="40" height="40" alt="309"> | 309 | Steel Shell | 🟡 Super Rara | Elem. Água | 400 / 200 | — | seto-kaiba:2 6.88% |
| <img src="relatorio-cartas/img/310.png" width="40" height="40" alt="310"> | 310 | Vile Germs | 🟡 Super Rara | Tipo Planta | 400 / 200 | — | tea-gardner:4 7.27% |
| <img src="relatorio-cartas/img/311.png" width="40" height="40" alt="311"> | 311 | Black Pendant | 🟡 Super Rara | — | 400 / 200 | — | noah-kaiba:1 4.09% |
| <img src="relatorio-cartas/img/312.png" width="40" height="40" alt="312"> | 312 | Silver Bow and Arrow | 🟡 Super Rara | Tipo Fada | 400 / 200 | — | tea-gardner:5 7.92% |
| <img src="relatorio-cartas/img/313.png" width="40" height="40" alt="313"> | 313 | Horn of Light | 🟡 Super Rara | — | 400 / 200 | — | yami-yugi:2 8.09% |
| <img src="relatorio-cartas/img/315.png" width="40" height="40" alt="315"> | 315 | Dragon Treasure | 🟡 Super Rara | Tipo Dragão | 400 / 200 | — | ishizu-ishtar:2 5.85% |
| <img src="relatorio-cartas/img/316.png" width="40" height="40" alt="316"> | 316 | Electro-Whip | 🟡 Super Rara | Tipo Trovão | 400 / 200 | — | alister:1 5.63% |
| <img src="relatorio-cartas/img/317.png" width="40" height="40" alt="317"> | 317 | Cyber Shield | 🟡 Super Rara | Tipo Besta Alada | 400 / 200 | — | rare-hunter:3 8.78% |
| <img src="relatorio-cartas/img/319.png" width="40" height="40" alt="319"> | 319 | Mystical Moon | 🟡 Super Rara | Tipo Besta-Guerreira | 400 / 200 | — | noah-kaiba:5 11% |
| <img src="relatorio-cartas/img/321.png" width="40" height="40" alt="321"> | 321 | Malevolent Nuzzler | 🟡 Super Rara | — | 400 / 200 | — | noah-kaiba:3 11% |
| <img src="relatorio-cartas/img/322.png" width="40" height="40" alt="322"> | 322 | Violet Crystal | 🟡 Super Rara | Tipo Zumbi | 400 / 200 | — | espa-roba:3 7.74% |
| <img src="relatorio-cartas/img/323.png" width="40" height="40" alt="323"> | 323 | Book of Secret Arts | 🟡 Super Rara | Tipo Mago | 400 / 200 | — | rare-hunter:2 5% |
| <img src="relatorio-cartas/img/324.png" width="40" height="40" alt="324"> | 324 | Invigoration | 🟡 Super Rara | Elem. Terra | 400 / 200 | — | ishizu-ishtar:1 4.79% |
| <img src="relatorio-cartas/img/325.png" width="40" height="40" alt="325"> | 325 | Machine Conversion Factory | 🟡 Super Rara | Tipo Máquina | 400 / 200 | — | rebecca-hawkins:1 3% |
| <img src="relatorio-cartas/img/326.png" width="40" height="40" alt="326"> | 326 | Raise Body Heat | 🟡 Super Rara | Tipo Dinossauro | 400 / 200 | — | maximillion-pegasus:2 6.11% |
| <img src="relatorio-cartas/img/327.png" width="40" height="40" alt="327"> | 327 | Follow Wind | 🟡 Super Rara | Tipo Besta Alada | 400 / 200 | — | noah-kaiba:2 7.86% |
| <img src="relatorio-cartas/img/328.png" width="40" height="40" alt="328"> | 328 | Power of Kaishin | 🟡 Super Rara | Tipo Aqua | 400 / 200 | — | rebecca-hawkins:2 4.58% |
| <img src="relatorio-cartas/img/651.png" width="40" height="40" alt="651"> | 651 | Kunai with Chain | 🟡 Super Rara | — | 400 / 200 | — | maximillion-pegasus:3 11% |
| <img src="relatorio-cartas/img/654.png" width="40" height="40" alt="654"> | 654 | Salamandra | 🟡 Super Rara | Elem. Fogo | 400 / 200 | — | alister:1 5.63% |
| <img src="relatorio-cartas/img/668.png" width="40" height="40" alt="668"> | 668 | Shine Palace | 🟡 Super Rara | Elem. Luz | 400 / 200 | — | maximillion-pegasus:2 6.11% |
| <img src="relatorio-cartas/img/318.png" width="40" height="40" alt="318"> | 318 | Elegant Egotist | 🟡 Super Rara | Tipo Fada | 350 / 150 | — | yugi-muto:2 6.55% |
| <img src="relatorio-cartas/img/320.png" width="40" height="40" alt="320"> | 320 | Stop Defense | 🟡 Super Rara | — | 350 / 150 | — | yugi-muto:2 6.55% |
| <img src="relatorio-cartas/img/329.png" width="40" height="40" alt="329"> | 329 | Dragon Capture Jar | 🟡 Super Rara | Tipo Dragão | 350 / 150 | — | serenity-wheeler:5 6.33%, serenity-wheeler:4 5.8% (+1) |
| <img src="relatorio-cartas/img/350.png" width="40" height="40" alt="350"> | 350 | Dark-Piercing Light | 🟡 Super Rara | Elem. Luz | 350 / 150 | — | rafael:3 8.55% |
| <img src="relatorio-cartas/img/652.png" width="40" height="40" alt="652"> | 652 | Magical Labyrinth | 🟡 Super Rara | — | 350 / 150 | — | yami-yugi:4 11% |
| <img src="relatorio-cartas/img/655.png" width="40" height="40" alt="655"> | 655 | Cursebreaker | 🟡 Super Rara | — | 350 / 150 | — | espa-roba:4 11% |
| <img src="relatorio-cartas/img/656.png" width="40" height="40" alt="656"> | 656 | Eternal Rest | 🟡 Super Rara | Tipo Zumbi | 350 / 150 | — | bonz:5 9.58%, bonz:4 8.06% (+1) |
| <img src="relatorio-cartas/img/659.png" width="40" height="40" alt="659"> | 659 | Winged Trumpeter | 🟡 Super Rara | Tipo Besta Alada | 350 / 150 | — | yami-marik:3 11%, yami-marik:5 11% |
| <img src="relatorio-cartas/img/785.png" width="40" height="40" alt="785"> | 785 | Multiply | 🟡 Super Rara | — | 350 / 150 | — | rebecca-hawkins:4 11%, rebecca-hawkins:5 11% |
| <img src="relatorio-cartas/img/892.png" width="40" height="40" alt="892"> | 892 | Darkness Approaches | 🟡 Super Rara | Elem. Trevas | 350 / 150 | — | espa-roba:3 7.74% |
| <img src="relatorio-cartas/img/898.png" width="40" height="40" alt="898"> | 898 | Beckon to Darkness | 🟡 Super Rara | Elem. Trevas | 350 / 150 | — | ishizu-ishtar:1 4.79% |

## 8. Campos

| | # | Campo | Raridade | Alvo | +ATK / +HP | Keywords fixas |
|---|---|---|---|---|---:|---|
| <img src="relatorio-cartas/img/330.png" width="40" height="40" alt="330"> | 330 | Forest | 🔵 Rara | Inseto, Besta, Planta, Besta-Guerreira | 200 / 200 | — |
| <img src="relatorio-cartas/img/331.png" width="40" height="40" alt="331"> | 331 | Wasteland | 🔵 Rara | Dinossauro, Zumbi, Rocha | 200 / 200 | — |
| <img src="relatorio-cartas/img/332.png" width="40" height="40" alt="332"> | 332 | Mountain | 🔵 Rara | Dragão, Besta Alada, Trovão | 200 / 200 | — |
| <img src="relatorio-cartas/img/333.png" width="40" height="40" alt="333"> | 333 | Sogen | 🔵 Rara | Guerreiro, Besta-Guerreira | 200 / 200 | — |
| <img src="relatorio-cartas/img/334.png" width="40" height="40" alt="334"> | 334 | Umi | 🔵 Rara | Peixe, Serpente Marinha, Trovão, Aqua | 200 / 200 | — |
| <img src="relatorio-cartas/img/335.png" width="40" height="40" alt="335"> | 335 | Yami | 🔵 Rara | Demônio, Mago | 200 / 200 | — |
| <img src="relatorio-cartas/img/901.png" width="40" height="40" alt="901"> | 901 | Toon World | 🟣 Ultra Rara | Toons | 1000 / 1000 | Ataque Direto |
| <img src="relatorio-cartas/img/935.png" width="40" height="40" alt="935"> | 935 | Vale dos Dragões | 🟡 Super Rara | Dragão | 300 / 300 | — |
| <img src="relatorio-cartas/img/936.png" width="40" height="40" alt="936"> | 936 | Cidadela Arcana | 🟡 Super Rara | Mago | 300 / 300 | — |
| <img src="relatorio-cartas/img/937.png" width="40" height="40" alt="937"> | 937 | Coliseu | 🟡 Super Rara | Guerreiro | 300 / 300 | — |
| <img src="relatorio-cartas/img/938.png" width="40" height="40" alt="938"> | 938 | Pandemônio | 🟡 Super Rara | Demônio | 300 / 300 | — |
| <img src="relatorio-cartas/img/939.png" width="40" height="40" alt="939"> | 939 | Cemitério Profano | 🟡 Super Rara | Zumbi | 300 / 300 | — |
| <img src="relatorio-cartas/img/940.png" width="40" height="40" alt="940"> | 940 | Fábrica de Engrenagens | 🟡 Super Rara | Máquina | 300 / 300 | — |
| <img src="relatorio-cartas/img/941.png" width="40" height="40" alt="941"> | 941 | Recife de Coral | 🟡 Super Rara | Aqua | 300 / 300 | — |
| <img src="relatorio-cartas/img/942.png" width="40" height="40" alt="942"> | 942 | Caldeira Vulcânica | 🟡 Super Rara | Piro | 300 / 300 | — |
| <img src="relatorio-cartas/img/943.png" width="40" height="40" alt="943"> | 943 | Pedreira Ancestral | 🟡 Super Rara | Rocha | 300 / 300 | — |
| <img src="relatorio-cartas/img/944.png" width="40" height="40" alt="944"> | 944 | Picos Ventosos | 🟡 Super Rara | Besta Alada | 300 / 300 | — |
| <img src="relatorio-cartas/img/945.png" width="40" height="40" alt="945"> | 945 | Jardim Selvagem | 🟡 Super Rara | Planta | 300 / 300 | — |
| <img src="relatorio-cartas/img/946.png" width="40" height="40" alt="946"> | 946 | Colmeia | 🟡 Super Rara | Inseto | 300 / 300 | — |
| <img src="relatorio-cartas/img/947.png" width="40" height="40" alt="947"> | 947 | Planalto da Tempestade | 🟡 Super Rara | Trovão | 300 / 300 | — |
| <img src="relatorio-cartas/img/948.png" width="40" height="40" alt="948"> | 948 | Vale Jurássico | 🟡 Super Rara | Dinossauro | 300 / 300 | — |
| <img src="relatorio-cartas/img/949.png" width="40" height="40" alt="949"> | 949 | Savana | 🟡 Super Rara | Besta | 300 / 300 | — |
| <img src="relatorio-cartas/img/950.png" width="40" height="40" alt="950"> | 950 | Dojo da Selva | 🟡 Super Rara | Besta-Guerreira | 300 / 300 | — |
| <img src="relatorio-cartas/img/951.png" width="40" height="40" alt="951"> | 951 | Santuário Celeste | 🟡 Super Rara | Fada | 300 / 300 | — |
| <img src="relatorio-cartas/img/952.png" width="40" height="40" alt="952"> | 952 | Mar Aberto | 🟡 Super Rara | Peixe | 300 / 300 | — |
| <img src="relatorio-cartas/img/953.png" width="40" height="40" alt="953"> | 953 | Abismo Marinho | 🟡 Super Rara | Serpente Marinha | 300 / 300 | — |
| <img src="relatorio-cartas/img/954.png" width="40" height="40" alt="954"> | 954 | Pântano | 🟡 Super Rara | Réptil | 300 / 300 | — |
| <img src="relatorio-cartas/img/955.png" width="40" height="40" alt="955"> | 955 | Terra Flamejante | 🟡 Super Rara | Fogo | 200 / 200 | — |
| <img src="relatorio-cartas/img/956.png" width="40" height="40" alt="956"> | 956 | Corrente Ascendente | 🟡 Super Rara | Vento | 200 / 200 | — |
| <img src="relatorio-cartas/img/957.png" width="40" height="40" alt="957"> | 957 | Coração da Terra | 🟡 Super Rara | Terra | 200 / 200 | — |
| <img src="relatorio-cartas/img/958.png" width="40" height="40" alt="958"> | 958 | Campo Elétrico | 🟡 Super Rara | Trovão | 200 / 200 | — |
| <img src="relatorio-cartas/img/959.png" width="40" height="40" alt="959"> | 959 | Maré Alta | 🟡 Super Rara | Água | 200 / 200 | — |
| <img src="relatorio-cartas/img/960.png" width="40" height="40" alt="960"> | 960 | Clarão Celestial | 🟡 Super Rara | Luz | 200 / 200 | — |
| <img src="relatorio-cartas/img/961.png" width="40" height="40" alt="961"> | 961 | Zona Sombria | 🟡 Super Rara | Trevas | 200 / 200 | — |

## 9. Estatísticas dos testes

Medições do laboratório (`sim/meta_lab.mjs`): cada arquétipo de deck (colunas = brutos de cada fase; "méd" = % médio de vitórias contra todos os outros decks do roster), 100 duelos por confronto, motor real, 0 duelos decididos por limite de turnos. Fases: *early* (começo), *mid*, *late*, *end*.

### Fase early

```
== base [early] estado do jogo | brutes: brute_30m_0s_0t, brute_24m_6s_0t, tribe_Dragon_0s, tribe_Dragon_6s
tribe_Dragon_0s    méd  99% | vs brutes 100% 100%  90%
tribe_Dragon_6s    méd  89% | vs brutes 100% 100%  10%
brute_30m_0s_0t    méd  73% | vs brutes  87%   0%   0%
assassin_b         méd  68% | vs brutes   2%  87%   0%   5%
brute_24m_6s_0t    méd  49% | vs brutes  13%   0%   0%
reanimar           méd  39% | vs brutes   0%   2%   0%   0%
slayer             méd  38% | vs brutes  27%  63%   0%   0%
control            méd  36% | vs brutes   0%  33%   0%   7%
spell_lightning    méd  27% | vs brutes   0%   0%   0%   0%
direct             méd  20% | vs brutes  25%  38%   2%   7%
mill_early         méd  13% | vs brutes   0%   0%   0%   0%
forçados 0 / 3960
```

### Fase mid

```
== base [mid] estado do jogo | brutes: brute_30m_0s_0t, brute_24m_6s_0t, tribe_Dragon_0s, tribe_Dragon_6s
tribe_Dragon_0s    méd  91% | vs brutes  88%  98%  83%
tribe_Dragon_6s    méd  76% | vs brutes  67%  92%  17%
brute_30m_0s_0t    méd  73% | vs brutes 100%  12%  33%
direct             méd  69% | vs brutes  80%  77%  40%  28%
slayer             méd  52% | vs brutes  33%  83%  22%  60%
brute_24m_6s_0t    méd  48% | vs brutes   0%   2%   8%
mill_mid           méd  45% | vs brutes   2%  15%   0%   2%
reanimar           méd  40% | vs brutes   0%   0%   0%   2%
control            méd  25% | vs brutes   0%  53%   0%  22%
assassin_b         méd  20% | vs brutes   0%   0%   0%   0%
spell_lightning    méd  12% | vs brutes   0%   0%   0%   0%
forçados 0 / 3960
```

### Fase late

```
== base [late] estado do jogo | brutes: brute_30m_0s_0t, brute_24m_6s_0t, tribe_Dragon_0s, tribe_Dragon_6s
tribe_Dragon_6s    méd  74% | vs brutes  78%  37%  85%
brute_24m_6s_0t    méd  69% | vs brutes  80%  73%  63%
control            méd  68% | vs brutes  90%  77%  70%  47%
tribe_Dragon_0s    méd  55% | vs brutes  43%  27%  15%
brute_30m_0s_0t    méd  53% | vs brutes  20%  57%  22%
direct             méd  52% | vs brutes  50%  53%  32%  12%
spell_lightning    méd  52% | vs brutes  48%  13%  73%  43%
slayer             méd  41% | vs brutes  68%  42%  50%  48%
mill_late          méd  38% | vs brutes  12%  18%   7%   8%
assassin_b         méd  34% | vs brutes   3%  25%   0%   0%
reanimar           méd  15% | vs brutes   0%   0%   0%   0%
forçados 0 / 3960
```

### Fase end

```
== base [end] estado do jogo | brutes: brute_30m_0s_0t, brute_24m_6s_0t, tribe_Dragon_0s, tribe_Dragon_6s
brute_24m_6s_0t    méd  73% | vs brutes  65% 100%  92%
control            méd  70% | vs brutes  97%  78%  70%  53%
slayer             méd  64% | vs brutes  90%  68%  90%  85%
brute_30m_0s_0t    méd  63% | vs brutes  35%  93%  77%
tribe_Dragon_6s    méd  60% | vs brutes  23%   8%  80%
tribe_Dragon_0s    méd  47% | vs brutes   7%   0%  20%
mill_end           méd  47% | vs brutes  13%  30%  15%  22%
spell_lightning    méd  46% | vs brutes  42%   5%  58%  37%
direct             méd  45% | vs brutes  30%  43%  20%  15%
assassin_b         méd  24% | vs brutes   0%   2%   0%   0%
reanimar           méd  11% | vs brutes   0%   0%   0%   0%
forçados 0 / 3960
```

### Comparação com o original (commit `48c0aac`)

Resultados por rodada (original → rebalance) estão em [`docs/resultado-rebalance-efeitos.md`](resultado-rebalance-efeitos.md). Resumo late/end do que foi pedido:

| Arquétipo | Original (late/end) | Agora (late/end) |
|---|---|---|
| Controle | ~10% | 62% / 61% |
| Duelista (`assassin_b`, Primeiro Golpe) | 37–40% | 26% / 15% |
| Ataque Direto | 22–25% | 46% / 40% |
| Força bruta + 6 Magias | 89–90% | 68% / 65% |

### Escada de desafios

`node sim/ladder.mjs --quick` (170 desafios): 20 inversões de dificuldade, 54/170 na faixa 60–80% de vitória, 0 erros, maxSteps 292 (limite 3000). Curva calibrada por `node sim/tune_ladder.mjs` (`data/ladder.json`).

## 10. Pontos para atacar (observações do dado)

Observações objetivas tiradas das tabelas acima, sem decisão de design:

- **Keywords com poucas cartas (≤3):** 🚫 Anula Armadilhas (2).
- **Monstros sem efeito com ATK ≥ 3000:** 13. Força bruta pura depende deles.
- **Efeito em cartas Secretas:** 3 de 5 monstros Secret têm keyword.
- **Cartas sem nenhuma fonte de drop** (fora Campos): 26.
- **Monstros de efeito com ATK ≥ 3000:** 4.
- **Magias por efeito:** Varre campo 3 · Raigeki (varre inimigos) 1 · Cura 7 · Dano direto 6 · Enfraquece todos 7 · Armadilha: enfraquecer 12 · Dano em área 10 · Ritual 27 · Armadilha: atirador 4 · Controle Mental 2 · Descartar deck 4 · Reviver 1 · Dano em % do HP 1 · Buff de time 3 · Anular Magias 1.

_Espaço para suas anotações:_

- [ ] 
- [ ] 
- [ ] 
