# Resultado do rebalance de efeitos — comparação com o ORIGINAL

Original = commit `48c0aac` (antes de qualquer efeito novo da proposta). Mesmo roster de 11 decks nos dois lados (ids fixos; Magias/equipamentos novos simplesmente não existem no original), 200 duelos por confronto, 13.200 duelos cada, 0 decididos pelo limite de turnos.
Ferramentas: `sim/meta_lab.mjs` (aplica variantes em memória), `sim/meta_variants.mjs` (todas as variantes testadas), `sim/meta_effects.mjs` (roster). `node sim/meta_lab.mjs --v=base --games=200`.

## Decisões do criador aplicadas
- **Primeiro Golpe + Toque Mortífero não existem juntos em carta nenhuma.** O combo vem de **Equipamento**: `#301 Legendary Sword` dá Primeiro Golpe, `#302 Sword of Dark Destruction` dá Toque Mortífero (`data/gear.json` → `grants`). Os 10 monstros com Toque Mortífero natural e os 8 com Primeiro Golpe natural ficam como estavam.
- **Magias de poder voltaram ao original** (Raigeki, Dark Hole, Controle Mental, Crush Card: nenhuma mudança).
- **Cartas novas (#972–#980, `data/spells.json`, arte gerada por `tools/gen_spell_art.py`, drops em `duelists.json`):** Chama Purificadora (-40% do HP máx. do mais forte), Tempestade Ígnea (-900 em todos), Inferno Final (-1800), Elixir do Milênio (cura 1500), Bênção da Vida (cura 50% do HP máx.), **Lâmina Vorpal** (time inteiro com Toque Mortífero no turno), **Vento Cortante** (time com Primeiro Golpe), Escudo Sagrado (time com Sobrevida) e **Selo Anti-Magia** (Armadilha: anula as próximas 2 Magias/Armadilhas inimigas).
- **Mundo Toon (#901):** ver "Rodada 4" abaixo (valores finais calibrados).

## O que mais mudou desde o original (da proposta/rodada 2, mantido)
Canalizar em % (15% nos 11 carregadores, recalibrado após o standby), Resgate Qualquer (8 Fadas, HP cheio), Ataque Direto N (valor), Caçador de Dragão 800, nerf de Perfurante 2→1 nos grandões, Deuses sem `spellproof`, Sobrevida tirada de #371/#373, efeitos novos distribuídos (Enfraquecer, Legado, Canalizar, Aura) etc. (ver `docs/proposta-rebalance-efeitos.md`).

## Regra nova do motor: Magia em standby
Magia/Armadilha comprada com alguma zona vazia **fica na mão** (`side.hand`, evento `spell_hold`); a vaga continua precisando de monstro. Com as 3 zonas ocupadas o motor usa uma Magia da mão por batida (`RULES.spellStandby` em `data/rules.json`). Efeito colateral medido: as Magias deixam de ser desperdiçadas no começo e disparam em rajada com o campo cheio, então **Canalizar explodiu** (60% → Spell lightning 87%) e foi recalibrado para **15%** (20% = 64%, 30% = 80%, 15% = 43%).

## Rodada 4 (esta): standby liberado sem deck, Toque Mortífero/Primeiro Golpe em monstros fracos, calibração por fase
- **Standby liberado quando o deck acaba:** sem cartas para comprar, as Magias da mão entram mesmo com zona vazia.
- **24 monstros fracos (comuns, ATK 700–1300) ganharam keyword, nunca as duas na mesma carta:** Toque Mortífero em #003 #028 #054 #070 #076 #095 #133 #144 #154 #155 #158 #163; Primeiro Golpe em #004 #027 #046 #047 #049 #061 #062 #064 #065 #077 #110 #128.
- **Equipamentos que dão keyword:** só dois (#301 Primeiro Golpe, #302 Toque Mortífero); os outros quatro foram retirados porque 3 cópias de cada deixavam o Controle em 75–80%.
- **Mundo Toon:** +1000/+1000 e Ataque Direto 1 (antes de calibrar: Ataque Direto 2 + 600 → 82% no Mid).
- **Canalizar 15%** (o standby faz as Magias dispararem em rajada; a 60% o Spell lightning ia a 87%).
- **Lab por fase:** `node sim/meta_lab.mjs --v=base --tier=early|mid|late|end`; os decks de keyword usam o pool da fase (antes o fallback do `DeckLab` pegava as cartas mais fortes de qualquer raridade e inflava os decks de early/mid). `NGEAR` (env) = quantos monstros distintos (3 cópias cada) recebem o equipamento do combo; 1 é o realista.

## Matriz por fase da coleção: ORIGINAL (48c0aac) → AGORA (win% médio, 100 duelos por confronto)

Mesmo roster nos dois lados (decks de keyword montados pelo pool da fase; combo de equipamento em 3 cópias de 1 monstro). Early = só N+R · Mid = até SR · Late = até UR · End = tudo.

| Deck | Early | Mid | Late | End |
|---|---|---|---|---|
| Força bruta 30 monstros | 76% → **77%** | 77% → **40%** | 89% → **63%** | 72% → **53%** |
| Força bruta 24 + 6 Magias | 74% → **56%** | 69% → **34%** | 90% → **43%** | 89% → **63%** |
| Tribal Dragão | 94% → **94%** | 97% → **72%** | 76% → **47%** | 73% → **50%** |
| Tribal Dragão + 6 Magias | 96% → **78%** | 93% → **64%** | 84% → **34%** | 91% → **61%** |
| Mill | 18% → **39%** | 36% → **45%** | 30% → **38%** | 72% → **57%** |
| Caçador de Dragão | 60% → **68%** | 62% → **45%** | 58% → **44%** | 51% → **38%** |
| Duelista (Primeiro Golpe natural + Toque Mortífero de equip.) | 34% → **25%** | 48% → **74%** | 40% → **63%** | 37% → **43%** |
| Controle (Toque Mortífero natural + Primeiro Golpe de equip.) | 1% → **4%** | 0% → **69%** | 10% → **66%** | 10% → **63%** |
| Ataque Direto (Toons + Mundo Toon) | 25% → **16%** | 21% → **58%** | 25% → **49%** | 22% → **35%** |
| Spell lightning | 47% → **40%** | 18% → **25%** | 32% → **65%** | 22% → **49%** |
| Reanimar | 26% → **54%** | 29% → **24%** | 16% → **38%** | 10% → **38%** |
| *Faixa (pior – melhor)* | 1–96% → **4–94%** | 0–97% → **24–74%** | 10–90% → **34–66%** | 10–91% → **35–63%** |

### Leitura
- **Original:** quase tudo dependia de Dragão e força bruta; Controle e Ataque Direto não existiam (0–25%). Faixa de win% 0–97%.
- **Agora:** faixa de 24–74% (Mid), 34–66% (Late), 35–63% (End). Early continua ruim: com só N+R não há monstro fraco que valha o combo (Controle 4%) e o Tribal Dragão domina (94%).
- **Pontos abertos:** Controle (63–69% do Mid ao End) e Duelista no Mid (74%) ainda passam da meta (~60%): o combo de equipamento + keyword é muito forte contra decks de poder bruto; o próximo passo natural é afinidade (Primeiro Golpe só no tipo Guerreiro, Toque Mortífero só em Trevas). Mid/Late: Dragão sem Magias e bruto 30 ainda lideram o Early.

## O que os testes ensinaram desta vez
- Sem nerfar as Magias de poder, **brute + 6 Magias** e **Dragão + 6 Magias** continuam no topo (74–79%): quem usa Raigeki/Controle Mental com monstro de 4000 ATK é o deck a bater. O que caiu foi a força bruta **pura** (71% → 47%).
- **O equipamento é a alavanca mais forte:** 1 Legendary Sword em um monstro de Toque Mortífero natural já leva o Controle de 29% a ~60–70%. Com 3 equipamentos de Primeiro Golpe o Controle passa de 75% (por isso só 1 + 1).
- **Campo Toon:** o que o viabiliza é Ataque Direto 2 (sem ele 22–44%); Sobrevida no campo faz o deck passar de 80% (forte demais); 600/600 de stat quase não muda.
- **Um deck só de burn + cura não funciona (0–2%)**: as Magias são puxadas junto com os monstros, e Magia sem alvo (início do duelo) é desperdiçada; a cura não mata e o burn (500–1800) não alcança monstros de 4000 HP. As Magias novas de burn/cura valem como complemento do deck de Magias (Spell lightning subiu de 48% para 57% com elas) e não como deck próprio.
- Selo Anti-Magia e as Magias de time mexem pouco no resultado (+5 pontos no Controle); servem mais de variedade.

## Em aberto
- Brute + Magias e Dragão + Magias (74–79%): sem nerfar as Magias, só um teto de stat/orçamento de deck ou mais contrajogo (ex.: equipamento que dá `spellproof`) resolve.
- Controle (68%) está alto e o Duelista (20%) baixo: dá para ajustar quais monstros e quantos equipamentos de keyword existem.

## Rodada 5: afinidade no equipamento que concede keyword
`gearEffects(equipIds, monCard)` (`js/gearData.js`): a keyword do equipamento só vale em monstro com **afinidade** (Tipo/Atributo do equipamento): #301 Legendary Sword = Guerreiro, #302 Sword of Dark Destruction = Trevas. Para o combo existir, 5 Guerreiros fracos ganharam Toque Mortífero (#043 #078 #093 #138 #151) e 5 Demônios de Trevas ganharam Primeiro Golpe (#006 #025 #119 #136 #149). O resumo da carta no Inspetor diz "com afinidade".

### Original → sem afinidade → COM afinidade (win% médio, 100 duelos por confronto)

| Deck | Early | Mid | Late | End |
|---|---|---|---|---|
| Força bruta 30 monstros | 76 → 77 → **69** | 77 → 40 → **44** | 89 → 63 → **72** | 72 → 53 → **59** |
| Força bruta 24 + 6 Magias | 74 → 56 → **75** | 69 → 34 → **37** | 90 → 43 → **51** | 89 → 63 → **68** |
| Tribal Dragão | 94 → 94 → **47** | 97 → 72 → **85** | 76 → 47 → **60** | 73 → 50 → **57** |
| Tribal Dragão + 6 Magias | 96 → 78 → **51** | 93 → 64 → **72** | 84 → 34 → **43** | 91 → 61 → **65** |
| Mill | 18 → 39 → **22** | 36 → 45 → **45** | 30 → 38 → **38** | 72 → 57 → **59** |
| Caçador de Dragão | 60 → 68 → **68** | 62 → 45 → **46** | 58 → 44 → **49** | 51 → 38 → **46** |
| Duelista (Primeiro Golpe natural + Toque Mortífero de equip.) | 34 → 25 → **74** | 48 → 74 → **51** | 40 → 63 → **23** | 37 → 43 → **13** |
| Controle (Toque Mortífero natural + Primeiro Golpe de equip.) | 1 → 4 → **61** | 0 → 69 → **66** | 10 → 66 → **64** | 10 → 63 → **63** |
| Ataque Direto (Toons + Mundo Toon) | 25 → 16 → **23** | 21 → 58 → **57** | 25 → 49 → **47** | 22 → 35 → **32** |
| Spell lightning | 47 → 40 → **24** | 18 → 25 → **27** | 32 → 65 → **66** | 22 → 49 → **49** |
| Reanimar | 26 → 54 → **36** | 29 → 24 → **21** | 16 → 38 → **38** | 10 → 38 → **38** |
| *Faixa* | 1–96 → 4–94 → **22–75** | 0–97 → 24–74 → **21–85** | 10–90 → 34–66 → **23–72** | 10–91 → 35–63 → **13–68** |

### Leitura da afinidade
- **Não derrubou o Controle:** 63% no End com e sem afinidade. O que o mantém é o combo em 3 corpos (1 monstro × 3 cópias com a espada) somado ao pool de Toque Mortífero natural, não a liberdade de pôr o equipamento em qualquer monstro. Com só os 3 Guerreiros de Toque Mortífero originais (antes dos 5 novos) o Controle caía para 9–14% do Mid ao End; com 8 fica em 61–66%: a curva é íngreme.
- **O Duelista (Primeiro Golpe + equip. Toque Mortífero) piorou** (13–23% no Late/End): o pool de Primeiro Golpe de Trevas é pequeno e o filler de Primeiro Golpe é fraco. Se quiser que ele exista, falta um corpo de Trevas com Primeiro Golpe de peso (hoje só o #415).
- Alavancas restantes para baixar o Controle: reduzir os Guerreiros com Toque Mortífero (cada um conta), subir a raridade/queda da Legendary Sword, ou limitar o Toque Mortífero natural a menos cartas.

## Rodada 6 — proposta v2 de monstros (aplicada)

Aplicada `docs/PROPOSTA-EFEITOS-V2.md` (128 monstros ganham efeito, 9 trocam; #890 removido; Jinzo #7 passa a Anula Armadilhas). Motor: `grave_power` aceita `filterElement`. Roster do `meta_lab` ganhou `--extra` (tribais com/sem Resgate e um deck por keyword nova) e `--only=<chaves>`.

**Achado principal:** a Sobrevida nos Guardiões do Portão (3× Gate Guardian 3750/3400 no deck bruto) inflou a força bruta de ~65% para 79–88% (late/end). Isolado por variantes (`NOGG`, `NOUR`): o Enfraquecer nas UR não pesou; os Guardiões sim. Correção: Gate Guardian (#374) limitado a 1 cópia por deck (`data/rules.json` → `limited`), o que devolveu o bruto a 61–72%.

Médias após o ajuste (60–80 duelos): late — bruto 24+6 69%, Controle 67%, Dragão+6 64%, bruto 30 61%, Spell lightning 57%, Caçador 53%, Ataque Direto 44%, Duelista 29%, Reanimar 19%; end — bruto 24+6 72%, bruto 30 68%, Caçador 67%, Controle 66%, Dragão+6 56%.

**Resgate tribal (com − sem Resgate, mesmo Tipo, late/end):** Guerreiro 75→85 / 71→83, Zumbi 27→47 / 24→42, Fera 41→53 / 39→52, Máquina 68→72 / 61→62, Mago ≈ (já ~90), Fada 22→28 / 19→26. Funciona como reforço de deck tribal (+0 a +20), sem quebrar.

**Decks de uma keyword só (late/end):** Reflexo 48/48 (vence o 2º bruto por 64%: counter parcial), Fúria 22–33/25–37, Enfraquecer 27–29, Legado 21–28, Poder Sombrio 8–12, Dreno 1–9. Escalar os valores (variantes `K1`/`K2`: dreno 100, fúria ×2,2, legado ×2, poder sombrio ×2,5) **não mudou** o resultado: o gargalo é o corpo (1600–2800 de ATK contra 3500+ dos brutos), não o valor da keyword. Alavanca real: colocar a keyword em corpos SR/UR mais fortes, ou combinar com Magias/Equipamentos.

Escada (`ladder --quick`): 18 inversões, 60/170 na faixa 60–80%, 0 erros, maxSteps 274.

**Revisão (decisão do criador):** Gate Guardian (#374) volta a 3 cópias e **sem** Sobrevida (Sanga #371 e Suijin #373 mantêm). Medido: late bruto 24+6 71% / 30 62%; end 71% / 71%, Controle 70/69%, Caçador 52/62% — na mesma faixa da versão com limite de 1 cópia.

## Rodada 7 — Rituais jogáveis, mão persistente, golpe sem defesa, equipamentos de inventário
- **Regras:** mão persistente (limite 6, preenchedores + `spellWorth`, Armadilhas da mão), perder = golpe sem defesa, Rituais invocam monstros Ritual azuis (custo banido do Cemitério), Exodia por contrato (invoca +4000), todo equipamento de inventário, raridades SEC/UR/SR dos equipamentos.
- **Medido (late/end, 60 duelos):** força bruta 24+6 69/73, 30 monstros 53/63 (perdeu GG/BLS/Tri-Horned…), Controle 68/70, Dragão+6 74/60, Caçador 41/64. Decks de Ritual: Guardiões 75/59, Magos 73/63, Guerreiros 68/38, Dragões 60/59. Exodia (invoca) 65 no end; vitória direta 89–98% (descartada).
- Escada retunada: 0 erros, 18 inversões, 73/170 desafios na faixa 60–80%.
- Detalhes e variantes em [BALANCE.md](BALANCE.md).
