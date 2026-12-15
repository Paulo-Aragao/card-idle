# Rebalance: Ataque Direto / Mill + duas estratégias extras

Base: `docs/briefing-rebalance-efeitos.md`, `js/effectsData.js`, `data/effects.json` (105 monstros com efeito), `data/cards.json` (773 monstros, 127 Magias/Armadilhas/Campo), `js/battleEngine.js`.
Este relatório só propõe. Nenhum arquivo do projeto foi editado. Todos os ids abaixo foram conferidos em `data/cards.json`.

---

## 1. Diagnóstico

- Hoje o motor premia o maior ATK/HP. Um monstro sem efeito de 2500+ ATK vence quase todo combate de lane, e a força bruta só perde para keyword de anti-brute (deathtouch, reflect, weaken). Poucos desses existem: deathtouch 10 cartas, reflect 5, weaken 3, e quase todos são comuns sem ATK de elite.
- Os grandões sem efeito (Five-Headed Dragon 889, F.G.D. 889, Blue-Eyes Ultimate 380/866, Obelisk 832, Slifer 833, Ra 834, Gate Guardian 374, Valkyrion 883) não têm contra. Os de 4000+ ainda têm spellproof, que nega Magias de Campo e Mind Control.
- Para Spell lightning, Reanimar e Ataque Direto existirem, o deck precisa de peças próprias. Hoje Ataque Direto tem só 8 cartas (387, 397, 398, 422, 488, 635, 751, 872), das quais 7 são comuns de ATK baixo. Mill tem 4 Magias (788, 789, 790, 896), uma delas (789) com 2 cartas de descarte. Não há um arquétipo montável só com elas.
- Toons: só 5 monstros existem por nome. Um deck temático com Toons não passa de 5 cartas. O arquétipo Toon precisa de preenchimento de Ataque Direto barato, e é isso que a proposta faz.

### 1.1 Mecânica verificada no motor (fatos que decidem a proposta)

Lidos em `js/battleEngine.js`:

- `executeStrike` (linha 1197): se o atacante tem `direct_strike` e o deck rival tem carta, o motor chama `millDeck(defender, 1)`, emite golpe com `dmg: 0` e retorna. O monstro oposto não recebe dano. Esse retorno acontece antes de `weaken` (linha 1254), de `deathtouch`, de `reflect` e de `piercing` (linha 1293). Ou seja, Ataque Direto ignora as keywords de anti-brute do monstro oposto no seu próprio golpe.
- O contra-ataque continua normal. `stepStrike` (linha 1302) e `stepCounter` (linha 1323) executam o golpe do lado oposto se o defensor sobreviveu. Um Toon leva o golpe completo do defensor, e `deathtouch` do defensor o mata.
- Em lane vazia, `resolveOneSided` (linha 1145) faz o mill de 1 carta sem depender de keyword, sem contra-ataque e sem dano. Toda lane sem oposto já é mill hoje. Ataque Direto só muda o jogo quando há monstro oposto.
- `checkMatchOver` (linha 1362): um lado perde quando deck = 0, campo vazio e sem `pendingRecruit`. O deck é também a reserva de invocação (`side.deck.shift()`, linha 1049). Mill é desgaste real: tira reforço do adversário.
- Deck vazio do rival: `executeStrike` cai no combate normal (linha 1206), então não há empate infinito. Dois Toons frente a frente se milam até um deck zerar e depois lutam. Cada mill consome uma carta, então o loop é finito.
- `resolvePierce` (linha 1332) e `piercing` valem só se o monstro abateu e sobreviveu. Um Toon com `piercing` é mill extra só em vitória.

Consequência: Ataque Direto é um "golpe fantasma". Dá mill e zero dano, mas o monstro continua sendo alvo de counter. Contra um monstro de ATK alto, o Toon morre no primeiro counter. Contra um monstro de ATK baixo sem deathtouch, o Toon sobrevive e mill se repete.

---

## 2. Toons: direct_strike obrigatório (todas as existentes)

Os cinco Toons existentes, por nome (o `archetype` nem sempre é "Toon": 381 é "Alligator"; o critério é o nome):

| id | Nome | Tipo / Atributo | ATK/DEF | Lv | Efeito hoje | Proposta |
|---|---|---|---|---|---|---|
| 381 | Toon Alligator | Reptile / Water | 800/1600 | 4 | nenhum | `direct_strike` |
| 728 | Toon Mermaid | Aqua / Dark | 1400/1500 | 4 | nenhum | `direct_strike` |
| 729 | Toon Summoned Skull | Fiend / Fiend | 2500/1200 | 6 | nenhum | `direct_strike` |
| 767 | Blue-Eyes Toon Dragon | Dragon / Light | 3000/2500 | 8 | nenhum | `direct_strike` |
| 872 | Toon Dark Magician Girl | Spellcaster / Dark | 2000/1700 | 6 | `direct_strike` | manter |
| 901 | Toon World (campo) | Magia de Campo | n/a | n/a | n/a | fora do escopo (campo) |

JSON para `data/effects.json`:

```json
"381": [{"type":"direct_strike"}],
"728": [{"type":"direct_strike"}],
"729": [{"type":"direct_strike"}],
"767": [{"type":"direct_strike"}],
"872": [{"type":"direct_strike"}]
```

Por que os Toons de ATK alto importam: 729 e 767 são dois dos monstros sem efeito mais fortes. Com `direct_strike` eles viram mill e não dano. Isso é exatamente o "tira o poder absoluto do brute" pedido. O custo: o poder do deck (`deckPower`, ATK+HP/2) ainda conta 2500 e 3000 para eles, então a UI vai superestimar esses dois até a fórmula ser ajustada (`TODO(poder-magias)`, `sim/power_check.mjs`).

Lembrete: 729 e 767 contra qualquer monstro com `deathtouch` morrem no primeiro counter. Isso é o contrajogo intencional (seção 6).

---

## 3. Ataque Direto: pool completo (18 cartas com `direct_strike`)

Hoje: 8 cartas. Com a proposta: 18 cartas, 3 cópias por nome permitidas, então o pool suporta um deck de 30 sem depender de um único id.

Já existentes (8): 387 Mystic Lamp (400/300, lv1), 397 Leghul (300/350, lv1), 398 Ooguchi (300/250, lv1), 422 Jinzo #7 (500/400, lv2), 488 Rainbow Flower (400/500, lv2), 635 Queen's Double (350/300, lv1), 751 Gear Golem the Moving Fortress (800/2200, lv5), 872 Toon Dark Magician Girl.

Toons novos (4): 381, 728, 729, 767 (seção 2).

Novos no pool (6), comuns, com identidade "sombra descartável" (Zumbi/Fiend/Mago Sombrio de ATK baixo e DEF alta ou custo baixo):

```json
"024": [{"type":"direct_strike"}],
"009": [{"type":"direct_strike"}],
"104": [{"type":"direct_strike"}],
"135": [{"type":"direct_strike"}],
"050": [{"type":"direct_strike"}],
"102": [{"type":"direct_strike"}]
```

| id | Nome | Tipo / Atributo | ATK/DEF | Lv | Custo (`deck_cost`) |
|---|---|---|---|---|---|
| 024 | Skull Servant | Zombie / Fiend | 300/200 | 1 | 16 |
| 009 | Shadow Specter | Zombie / Fiend | 500/200 | 1 | 29 |
| 104 | Curtain of the Dark Ones | Spellcaster / Dark | 600/500 | 2 | 37 |
| 135 | Fiend's Hand | Zombie / Fiend | 600/600 | 2 | 37 |
| 050 | Basic Insect | Insect / Forest | 500/700 | 2 | 47 |
| 102 | Mask of Darkness | Fiend / Dark | 900/400 | 2 | 72 |

Observação: os seis são de ATK baixo (até 900). Morrem barato no counter, então o arquétipo gira em torno de mill repetido e não de dano.

Identidade do pool de 18 (8 existentes + 4 Toons + 6 novos): Zumbi/Fiend/Mago Sombrio (024, 009, 104, 135, 102, 387, 872, 729) e a parte mecânica (Insect 397/050, Machine 422/751, Warrior 635, Aqua 398/728, Plant 488, Dragon 767, Reptile 381). Não há Warrior forte nem Dragon de direto além do Toon 767, então o arquétipo é de Dark/Zumbi e não de tribo única.

---

## 4. Mill: Magias e Piercing

### 4.1 Magias de mill (ids existentes)

| id | Nome | Custo | Efeito no motor (`spellProfile`) |
|---|---|---|---|
| 789 | Pot of Greed | 50 | mill 2 cartas + 250 ATK num aliado (mais forte) |
| 788 | Restructer Revolution | 15 | mill 1 + 250 ATK |
| 790 | The Inexperienced Spy | 2 | mill 1 + 250 ATK |
| 896 | Gravedigger Ghoul | 2 | mill 1 + 250 ATK |

Mill por fallback (não são mill declarados, mas descartam quando não há alvo): 337 Raigeki (sem inimigo: mill 1), 343 a 347 Sparks/Hinotama/Final Flame/Ookazi/Tremendous Fire (sem alvo: mill 1), 781 Brain Control (não é mill).

Falta peça: o arquétipo precisa de mill no meio do jogo, não só no começo. Hoje só 789 faz 2. Sugestão sem criar carta: colocar 789 e 896 como as duas "mill" únicas do arquétipo (1 cópia cada, pelo `spellCopies`) e deixar 337 como 1 "fallback" de Raigeki sem alvo.

Nota de nome: `788 Restructer Revolution`, `790 The Inexperienced Spy` e `896 Gravedigger Ghoul` não são de mill no jogo real. A função é a do motor, não a do nome. Isso confunde o jogador. Vale anotar no GDD e não no código.

### 4.2 Piercing (vencer = mill extra)

Piercing existentes (9): 114 White Magical Hat (1), 380 Blue-Eyes Ultimate Dragon (2), 562 Needle Worm (3), 774 Drill Bug (1), 832 Obelisk (2, + spellproof), 866 Blue-Eyes Ultimate Dragon (2), 871 Des Volstgalph (1), 877 Exarion Universe (1), 890 Master of Dragon Soldier (2, + slayer Dragon).

Proposta: piercing nos insetos e nos Fiends de ATK baixo, para fechar o arquétipo de mill sem depender de elite.

```json
"116": [{"type":"piercing","value":1}],
"053": [{"type":"piercing","value":2}],
"141": [{"type":"piercing","value":1}]
```

| id | Nome | Tipo / Atributo | ATK/DEF | Lv | Nota |
|---|---|---|---|---|---|
| 116 | Nightmare Scorpion | Insect / Earth | 900/800 | 3 | piercing 1 (mill-filler) |
| 053 | Killer Needle | Insect / Forest | 1200/1000 | 4 | piercing 2 (mill rápido) |
| 141 | Spiked Snail | Insect / Fiend | 700/1300 | 3 | piercing 1, DEF alto para sobreviver ao counter |

Atenção: o tribal de Insetos (seção 6) vira mill com piercing: aura Insect já existe em 762 Insect Queen (2200/2400, Forest). Piercing em Insetos só vale se o monstro abater e sobreviver, então DEF alto (141) ajuda.

---

## 5. Controle anti-brute (weaken / reflect / deathtouch / first_strike)

Tese: contra um monstro de 4000+ sem efeito, o contra real é deathtouch ou reflect (ou weaken acumulado). Hoje há 10 deathtouch e 5 reflect, sem um arquétipo que os junte. A proposta cria um arquétipo "Controle" de muralhas com esse efeito.

Já existentes:
- weaken: 148 The Shadow Who Controls the Dark (strike 10%, 800/700), 233 Dark Titan of Terror (strike 10%, 1300/1100), 203 Phantom Ghost (death 25%, 600/800).
- reflect: 748 Stone Statue of the Aztecs (75%, 300/2000), 756 Reflect Bounder (100%, 1700/1000), 769 Wall of Illusion (50%, 1000/1850), 869 Amazon Sword Woman (100%, 1500/1600), 848 Kiseitai (50%+lifesteal 50%, 300/800).
- deathtouch: 120, 256, 393, 394, 399, 410, 501, 731, 734, 736 (10 no total).
- first_strike: 262, 293, 299, 415, 469, 829, 066, 015 (8).

Proposta (Fiend/Dark + Warrior de muralha), 5 novos efeitos:

```json
"107": [{"type":"deathtouch"}],
"118": [{"type":"deathtouch"}],
"005": [{"type":"weaken","value":10,"trigger":"strike"}],
"112": [{"type":"weaken","value":25,"trigger":"death"}],
"088": [{"type":"reflect","value":100}]
```

| id | Nome | Tipo / Atributo | ATK/DEF | Lv | Papel |
|---|---|---|---|---|---|
| 107 | Kageningen | Warrior / Fiend | 800/600 | 2 | deathtouch barato: mata qualquer brute no counter |
| 118 | Supporter in the Shadows | Warrior / Forest | 1000/1000 | 3 | deathtouch: mata Toon e brute |
| 005 | Ryu-Kishin | Fiend / Wind | 1000/500 | 3 | weaken 10% no golpe, acumula contra grandão |
| 112 | That Which Feeds on Life | Fiend / Dark | 1200/1000 | 4 | weaken 25% ao morrer: penaliza o oposto que te abateu |
| 088 | Metal Guardian | Fiend / Fiend | 1500/2800 | 5 | reflect 100%: muralha que pune o brute (custo 449, caro) |

Por que 107 e 118 são deathtouch e não reflect: deathtouch é o único contra que não depende do ATK do brute. Reflect 100% também pune, mas escala com o dano causado e funciona melhor contra 4000+.

Pedra-papel-tesoura desta estratégia: deathtouch e reflect vencem brute. Contra Mill (Toon), deathtouch do defensor mata o Toon no counter, então Controle vence Mill quando a muralha tem deathtouch e ATK suficiente para sobreviver. Controle perde para Mill se a muralha for só weaken/reflect e não tiver deathtouch: o Toon não sofre reflect (nunca causa dano) e o weaken não dispara no golpe fantasma.

Sobre first_strike: não entra na proposta. Em `executeStrike` first_strike só troca quem começa. Contra mill não muda nada (o golpe fantasma tem zero dano). Contra brute, não resolve o problema de ATK.

---

## 6. Extra 2: tribal anti-Dragão (aura + slayer)

Dragões (tipo Dragon) são 44 monstros. Os de 2500+ ATK são 889, 890, 380, 866, 833, 713, 217, 001, 767, 887, 705, 037, 358 (13). Hoje slayer contra Dragão só tem 811 (600 por inimigo) e 890 (400 por inimigo). Os Red-Eyes Black Metal (742, 884) são tipo Machine e não entram no slayer por tipo.

Proposta de slayer Dragão em guerreiros comuns (não Dragão, por isso não vão contra a própria tribo):

```json
"029": [{"type":"slayer","targetType":"Dragon","value":200}],
"100": [{"type":"slayer","targetType":"Dragon","value":200}]
```

| id | Nome | Tipo / Atributo | ATK/DEF | Lv | Papel |
|---|---|---|---|---|---|
| 029 | Mountain Warrior | Beast-Warrior / Earth | 600/1000 | 3 | +200 ATK por Dragão inimigo em campo/GY |
| 100 | Battle Warrior | Warrior / Earth | 700/1000 | 3 | +200 ATK por Dragão inimigo |

Tribal Insetos (contra-ataque ao mill, aproveita 762): aura Insect já existe em 762 Insect Queen (+300 ATK aos Insetos). Acrescentar 1 aura em inseto comum com `targetType: "Insect"` cria o tribal de Insetos com piercing (seção 4.2) como mill.

Nota sobre o triângulo: Dragão (força bruta) perde para Caçador-Dragão e para Controle (deathtouch/reflect). Insetos (mill+piercing) perdem para Dragão puro (kill), e ganham contra Controle com weaken/reflect (o golpe do Inseto nunca dispara o reflect do defensor, e o piercing continua valendo no abate).

---

## 7. Nerfs e contrajogo à força bruta

Grandões sem efeito (ids reais, ATK/DEF):
- 889 F.G.D. Dragon (5000/5000, Divine, cost 169): sem efeito. Não recebe nerf aqui: é justamente o alvo do Controle da seção 5.
- 380 e 866 Blue-Eyes Ultimate (4500/3800): já têm piercing 2. Remover `piercing` do 866 e manter só no 380 reduz o pacote de vitória (menos mill no rival).
- 832 Obelisk (4000/4000): piercing 2 + spellproof. Remover spellproof (Obelisk ainda tem 4000/4000 e fica vulnerável a Mind Control 781).
- 833 Slifer (4000/4000): spellproof + fury 300/turn. Fury por turno é o que faz o brute escalar, mas não é recomendado mexer agora (ficar para depois da simulação).
- 834 Ra (4000/4000): spellproof + lifesteal 50%. Remover spellproof.
- 371 Sanga of the Thunder (2600/2200) e 373 Suijin (2500/2400): sturdy 1x. Ambos estão no topo de ATK sem contrapartida. Remover sturdy destes dois.

```json
"866": [],
"832": [{"type":"piercing","value":2}],
"834": [{"type":"lifesteal","value":50}],
"371": [],
"373": []
```

(Remoção = apagar a chave do JSON ou usar array vazio. Não mexer em 833 para não reduzir o peso dos Deuses de forma abrupta.)

Efeitos contra brute que já estão no jogo e são usados: `slayer Dragon` (811, 890), `weaken` (148, 233, 203), `reflect` (748, 756, 769, 869, 848), `deathtouch`. Proposta acima apenas reforça esses.

---

## 8. Triângulo pedra-papel-tesoura (resumo)

| Vence (linha) | Perde para (coluna) | Por quê (motor) |
|---|---|---|
| Controle com deathtouch | Força bruta, quando ela golpeia primeiro e abate a muralha sem levar counter | deathtouch só age no dano de combate do defensor; se ele morre antes de golpear, não age |
| Controle com reflect 100% | Força bruta de ATK alto que abate sem levar dano | reflect devolve o dano que o defensor sofreu, então é nulo se o brute mata sem tomar dano |
| Força bruta (grandão sem efeito) | nada no grupo de Toons (o Toon morre no primeiro golpe dele) | Toon nunca causa dano; morre no counter de 2500+ |
| Mill / Ataque Direto | Controle com deathtouch | counter do defensor com deathtouch mata o Toon |
| Mill / Ataque Direto | (vence) Controle sem deathtouch, se o Toon sobreviver ao counter | golpe fantasma não dispara weaken nem reflect do defensor |
| Caçador Dragão | Dragão (brute) | +200 ATK por Dragão inimigo em campo ou GY |
| Insetos (aura + piercing) | (vence) Controle sem deathtouch | piercing vale no abate; hipótese a validar no sim |

Leitura: o triângulo não é perfeito. Brute > Mill (sempre). Controle com deathtouch > Mill. Brute > Controle quando bate primeiro. Mill > Controle sem deathtouch só se o Toon sobreviver. Caçador > Dragão. O que fecha o ciclo é "Controle com deathtouch vence brute quando o brute não bate primeiro" (first_strike ou vantagem elemental do brute diminuem essa chance). Isso precisa ser medido, não assumido.

Leitura: Mill vence "controle fraco" e perde para "controle com deathtouch" e para o brute. Sem um Caçador ou um Controle com deathtouch, Mill não se sustenta. O desenho é honesto: o Mill é uma estratégia de desgaste, não de dano. Ela precisa de lanes vazias ou de muralha sem deathtouch para acumular mills.

---

## 9. Riscos

- Poder desalinhado: `deckPower` conta ATK/HP sem efeito. Toons 729 (2500) e 767 (3000) ficam sobre-avaliados. Antes de liberar, rodar `sim/power_check.mjs` e ajustar `TODO(poder-magias)` ou os valores de poder desses dois.
- Empate: Ataque Direto contra Ataque Direto em lanes opostas faz mill recíproco. Cada mill consome uma carta, então o loop é finito (deck 30). `TURN_HARD_CAP` (250) é rede de segurança. Não há empate infinito pelo código atual, mas vale confirmar com `sim/keywords_check.mjs`.
- Combo degenerado: Mill + Piercing (562 com piercing 3 em lane sem oposto vira dreno de 3 cartas por golpe). Limitar piercing de 3 a 562 (já existente) e não dar piercing 3 a novos.
- Deck de 30 com 3 cópias por nome: o pool de Ataque Direto tem 18 cartas. Um deck só de mill precisa de 30 cartas: 18 de direto + 4 mill + Controle/Insetos de preenchimento. Não se monta deck de Toons puro.
- Efeito inútil por falta de gatilho: `direct_strike` não dispara em lane sem monstro oposto (já é mill, via `resolveOneSided`), então Toon numa lane vazia tem o mesmo efeito de qualquer monstro. Não é bug, mas o incentivo do Toon vem de lanes cheias. Confirmar com simulação se o Toon de 3000 ATK sobrevive tempo suficiente para mill.
- `weaken` e `reflect` não disparam no golpe de Ataque Direto. Isso é intencional, mas o jogador pode achar que o Controle "não funciona". Texto em `KEYWORD_META.direct_strike.formatDesc` deve dizer isso.
- Nomes enganosos das Magias de mill (seção 4.1): 790 "The Inexperienced Spy" e 896 "Gravedigger Ghoul" não são de mill no TCG. Documentar.

---

## 10. Como testar (o que o `sim/` deveria medir)

Arquétipos a simular (decks de 30, 3 cópias por nome, `RULES.spellCopies` = 1 para Magias):
1. Força Bruta: 30 monstros sem efeito de ATK >= 2000 (pool: 889, 380, 866, 374, 883, 713, 217, 001, 887, 705).
2. Mill/Direto: pool da seção 3 + Toons + 789/788/790/896.
3. Controle: deathtouch 107, 118, 120, 256, 393 + weaken 005, 112, 148, 233 + reflect 088, 756, 869.
4. Caçador Dragão: 811, 890, 029, 100 + 20 monstros comuns.
5. Insetos: 762, 116, 053, 141, 050, 562 + 24 insetos.

Métricas:
- Win% de cada arquétipo contra os outros 4 (matriz 5x5). Esperado: pelo menos um ciclo (Brute > Mill > Controle > Brute, ou com Caçador entrando no ciclo).
- Nenhum arquétipo acima de ~60% contra todos os outros.
- Partidas terminam em < 3000 batidas (`TURN_HARD_CAP` nunca atingido em 300 duelos por par).
- Contagem de `direct_strike` que dispara com alvo vs. sem alvo (`resolveOneSided`).
- Número de mills por partida do Mill (espera-se >= 10 para deck montado).

Comandos sugeridos (já existentes): `node sim/tournament.mjs`, `node sim/variants.mjs`, `node sim/keywords_check.mjs`, `node sim/power_check.mjs`, `node sim/duelists_check.mjs` (drops das cartas novas: toda carta precisa de ao menos um drop). Para as cartas que mudam de efeito, `node sim/tune_ladder.mjs --residual` se a curva dos duelistas mudar.

---

## 11. Resumo do JSON proposto (para colar em `data/effects.json`)

```json
"381": [{"type":"direct_strike"}],
"728": [{"type":"direct_strike"}],
"729": [{"type":"direct_strike"}],
"767": [{"type":"direct_strike"}],
"024": [{"type":"direct_strike"}],
"009": [{"type":"direct_strike"}],
"104": [{"type":"direct_strike"}],
"135": [{"type":"direct_strike"}],
"050": [{"type":"direct_strike"}],
"102": [{"type":"direct_strike"}],
"116": [{"type":"piercing","value":1}],
"053": [{"type":"piercing","value":2}],
"141": [{"type":"piercing","value":1}],
"107": [{"type":"deathtouch"}],
"118": [{"type":"deathtouch"}],
"005": [{"type":"weaken","value":10,"trigger":"strike"}],
"112": [{"type":"weaken","value":25,"trigger":"death"}],
"088": [{"type":"reflect","value":100}],
"029": [{"type":"slayer","targetType":"Dragon","value":200}],
"100": [{"type":"slayer","targetType":"Dragon","value":200}]
```

Ids já com efeito e mantidos (não repetir no JSON): 872 `direct_strike`, 387, 397, 398, 422, 488, 635, 751 `direct_strike`, 762 `aura Insect`, 811 e 890 `slayer Dragon`, 148/233/203 `weaken`, 748/756/769/869/848 `reflect`.

Mudanças de nerf (seção 7): 866 remove `piercing`; 832 remove `spellproof`; 834 remove `spellproof`; 371 e 373 removem `sturdy`.

---

## 12. Sugestão separada (exige código)

Nenhuma keyword nova é necessária para este plano (tudo sai de `data/effects.json`). Ideia que exigiria código, marcada como "exige código" e não proposta aqui: Mill com contador de descarte acumulado que dá bônus ao monstro que mais milou (mudança em `millDeck`).
