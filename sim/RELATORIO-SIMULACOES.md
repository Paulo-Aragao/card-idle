# Relatório de simulações — estratégias, campanha, farm e PvP

> Bateria headless com o **motor real** do jogo (`js/battleEngine.js`), sem nenhuma regra alterada. Cerca de **900 mil duelos**: 3 torneios round-robin (~47 decks cada, todos contra todos **incluindo espelhos**, 200 duelos por confronto, metade em cada lado da mesa), experimentos controlados, 80 jogadores virtuais jogando a campanha do zero e uma ladder de PvP com 400 jogadores.
> Como reproduzir: `node sim/run-all.mjs` (~12 min). Tabelas completas em [`out/RESULTADOS.md`](out/RESULTADOS.md). Detalhes dos scripts em [`README.md`](README.md).

**Tiers de coleção usados:** *Início* = só N+R · *Meio* = até SR · *Fim* = até UR · *Endgame* = tudo (inclui SEC).

---

## Resumo em 10 linhas

1. **Com o mesmo poder, a tribo ganha quase sempre.** Um deck tribal vence de 92% a 100% contra um deck de tipos variados com o mesmo ATK+HP médio, porque passa ~90% dos combates com a sinergia ligada (o deck variado, ~15%).
2. **O poder bruto ainda decide entre tiers.** A sinergia vale de +100 a +1.600 pontos de poder por carta (o mais comum fica entre +300 e +800). Mas um tier de raridade acima vence 68–91% dos confrontos.
3. **O melhor deck é "os monstros mais fortes que dividem um tipo".** No Endgame isso já acontece sozinho: os monstros mais fortes do jogo são Dragões, então a "força bruta" passa 55–80% dos combates com a sinergia Dragão.
4. **Magias e armadilhas só valem se forem de elite.** Do Início ao Meio, cada não-monstro **piora** o deck (0 é o ideal). No Endgame, com as UR, quanto mais magias, melhor, até 15–18.
5. **O meta do Endgame degenera para um deck só:** *15 monstros + 15 magias UR* (96,6% de vitórias no torneio). Na dinâmica de meta, ele fica com 100% dos jogadores.
6. **Valquírias são ótimas cedo e somem no fim:** 3º lugar no Início (90–93%), 34º–38º no Endgame. **Crystal Beasts são fracos:** os tipos deles são misturados, então a sinergia só fica ligada ~50% do tempo.
7. **Só Secretas** ficou em 6º no Endgame (85%). É forte, mas perde para a força bruta com magias.
8. **A campanha está curta demais:** com boosters, o Marik (fase 13) cai em 15–36 min a 4x, e a Dex completa sai em 3–10 h.
9. **Bug de empate infinito:** Revival Jam (Sobrevida + Dreno) faz o espelho Sobrevida bater no limite de 250 turnos em 55–89% dos duelos.
10. **Para o PvP assíncrono:** o lado da mesa pesa muito em decks de magia (16% para quem joga no lado "player" no espelho). O abismo entre coleções também é enorme, e as relíquias dão +17–19 pontos.

---

## 1. Números ou tribo? (a pergunta principal)

### Experimento controlado: mesmo poder médio, com e sem tribo

| Tier | Tribo | Tribal vence (sem campo) | Com campo | Poder extra que o deck variado precisa para empatar |
|---|---|---|---|---|
| Meio | Dragão / Guerreiro / Demônio | 97–100% | 100% | mais de +1.600 |
| Meio | Besta / Zumbi / Aqua | 100% | 100% | +585 a +760 |
| Meio | Mago / Máquina / Fada | 99–100% | 100% | +300 a +310 |
| Meio | Inseto / Rocha | 96–100% | 100% | +120 a +180 |
| Endgame | Dragão | 99% | 100% | mais de +1.600 |
| Endgame | Máquina / Guerreiro / Fada / Aqua / Mago | 100% | 100% | +775 a +1.340 |
| Endgame | Inseto / Rocha | 62–92% | 94–100% | +90 a +190 |

**Leitura:** a sinergia (+200 ATK/+200 HP para todo o lado) fica ligada em ~90% dos combates de um deck tribal. Num deck variado fica em 12–20%. Somando o **Campo** (+200/+200 nos tipos dele), um tribal vira um deck "um tier acima" do que as cartas sugerem.

**Valor do Campo** (tribais do Meio contra o gauntlet): Demônio + Yami **+33 pts**, Guerreiro + Sogen **+31**, Dragão + Mountain **+28**, Besta + Forest **+19**, Aqua + Umi **+12**, Zumbi e Inseto ~0 (o deck é fraco demais para o bônus mudar o resultado).

### Mas no torneio aberto, poder ainda manda

| Tier | 1º não-campanha | Força bruta 30M | Tribal mais forte | Tribais pequenas |
|---|---|---|---|---|
| Início | Valquírias +3Mg 92,8% | 56,7% | Guerreiro 84,4% | Fada 17%, Dinossauro 14% |
| Meio | Tribal Guerreiro 89,0% | 71,5% | Guerreiro / Dragão / Demônio 84–89% | Inseto 7%, Dinossauro 13% |
| Endgame | Força bruta 15M+15Mg 96,6% | 79,5% | Dragão +6Mg 84,8% | Dinossauro 7%, Zumbi 12% |

- **No Início e no Meio, tribo vence força bruta**: Guerreiro, Dragão e Demônio ficam no top 7, e a força bruta só aparece em 10º–18º.
- **No Endgame, "força bruta" e "tribal Dragão" quase se fundem.** As melhores cartas do jogo são Dragões (Five-Headed, Dragon Master Knight, Blue-Eyes Ultimate…), então o deck mais forte já tem 12 Dragões e sinergia em 55–80% dos combates. A tribo pura de Dragão perde só porque troca 4 monstros SEC de outros tipos (Deuses, Rainbow Neos…) por Dragões mais fracos.
- **Tribos com cartas fracas (Inseto, Rocha, Zumbi, Dinossauro, Fada genérica) não se salvam com sinergia.** Os 10 melhores do tipo têm poder médio de ~2.900–3.900, contra 5.000–7.000 dos Dragões.

**Resposta:** sinergia é o multiplicador mais barato do jogo e deve ser a primeira escolha em qualquer coleção. Mas ela não compensa um tier inteiro de raridade. O ideal é **juntar os monstros mais fortes que você tem do mesmo tipo + o Campo desse tipo**.

---

## 2. Quantas magias e armadilhas?

Win% contra um gauntlet de 12 decks, trocando os monstros mais fracos por não-monstros:

| Não-monstros | Início (só magias) | Meio (só magias) | Endgame (só magias) | Endgame (só armadilhas) |
|---|---|---|---|---|
| 0 | **40,8%** | **54,7%** | 78,6% | 78,2% |
| 6 | 33,1% | 49,5% | 90,2% | 84,9% |
| 12 | 23,8% | 35,4% | 92,9% | 84,1% |
| 18 | 16,1% | 26,2% | **96,0%** | 79,7% |

**Por quê:** a partida acaba quando o deck **e** o campo esvaziam. Cada não-monstro é um corpo a menos para lutar no desgaste, e o Ataque Direto rival continua tirando cartas do topo. Uma magia só compensa se fizer mais que um monstro faria.

### Tier list de cada magia/armadilha (3 cópias no lugar de 3 monstros, deck do Meio)

| Nota | Cartas | Ganho |
|---|---|---|
| **S** | Brain Control / Change of Heart (+13,4), **Pot of Greed** (+11,8 — e é só Rara!), Raigeki (+9,2) | muito acima de um monstro |
| **A** | Mirror Force (+6,3) | |
| **B** | Monster Reborn (+2,6), Acid Rain / Heavy Storm e família aoe_dmg (+2,2) | |
| **C** | Mill de 1 carta, Crush Card Virus, Dark Hole, Torrential Tribute, Tremendous Fire | ≈ 0 |
| **D** | **todos os Equipamentos** (−3 a −7), **todas as Curas** (−7 a −9), Rituais (−3,4), armadilhas de emboscada/abate (−3,5 a −4,6), Bolas de Fogo fracas, Selos de −350 ATK | pior que um monstro |

**Conclusão:** "deck com 6+ magias" só é bom no Endgame e só com as UR (Raigeki, Change of Heart, Brain Control) + Pot of Greed + Mirror Force. Fora isso, **30 monstros é o melhor**. Armadilhas rendem menos que magias em todas as contagens. "Deck de armadilhas" nunca foi o melhor deck em nenhum tier.

---

## 3. Estratégias próprias

| Deck | Início | Meio | Endgame | Por quê |
|---|---|---|---|---|
| **Valquírias** | 90,2% (4º) · +3Mg 92,8% (3º) | 59,8% · +3Mg 69,3% | 23,0% · +3Mg 27,5% | 9 cartas da mesma tribo + Auras de Fada (Funfte, Sigrun) + Recrutar Fada. Excelente para quem tem pouca coleção; o poder médio (~3.100) não acompanha o fim do jogo. |
| **Crystal Beasts** | 62,0% · +6Mg 80,6% | 37,9% · +6Mg 65,9% | 20,0% · +6Mg 32,8% | Os tipos são misturados (Besta, Fada, Aqua, Besta Alada, Dragão): a sinergia só liga ~50% do tempo, e as cartas são fracas (Ruby 300/300, Rainbow Dragon com HP 0 → piso). As +6 magias ajudam muito porque os corpos são fracos. |
| **Heróis/Guerreiros de efeito** | — | — | 64,3% | Bom tribal, mas perde para os Dragões. |
| **Só Secretas (SEC)** | — | — | 85,1% (6º) | 30 monstros enormes, mas sem magias e com sinergia em só 60% do tempo. Perde 91% para o 15M+15Mg. |
| **Sobrevida (muralha)** | 86,5% (5º) | 83,5% (8º) | 50,1% | **O anti-tribal**: é o pior confronto de quase todos os tribais no Início e no Meio (Guerreiro/Dragão vencem 0–3% contra ele). |
| **Reflexo** | 50,8% | 61,0% | 71,7% | Sólido em todos os tiers. |
| **Mill (Ataque Direto/Perfurante)** | 21,3% | 42,4% | 88,5% | Só é bom no Endgame porque lá ele usa Blue-Eyes Ultimate, Obelisk e Dragon Master Knight (Perfurante). Mill puro é fraco. |
| **Toque Mortífero / Recrutar / Fúria** | 36% / 7% / 39% | 43% / 13% / 42% | 20% / 14% / 24% | Os monstros com essas keywords são fracos demais; a keyword não compensa o corpo. |
| **Arco-íris (7 elementos)** | 52,1% | 54,3% | 69,3% | Mediano; com Enigma ganha pouco (+0,2 a +0,9). |

---

## 4. Relíquias do Milênio

Ganho em pontos de win% contra o gauntlet do Endgame (margem ±2,3):

- **Decks fortes quase não ganham nada:** a força bruta e o Mill ganham de 0 a +3,8 por relíquia. A mais útil em geral é o **Olho Nv3** (+2 a +4).
- **Decks frágeis ganham mais:** Sobrevida + **Cetro Nv3 +9,1**, + **Enigma Nv3 +8,8**, + Anel Nv3 +4,8.
- **Colar, Balança e Enigma ficam em ~0** fora do deck certo.
- **Trio Cetro + Anel + Olho Nv3:** de +4 a +12 pontos.
- **No PvP** (Endgame contra Endgame sem relíquias), o melhor trio (**Olho + Anel + Chave Nv3**) dá **+18,8 pts**. No espelho, quem tem o trio vence **74%**.

---

## 5. Campanha, farm e progressão

### Curva de dificuldade (win% no lado "player", como no jogo)

| Deck | Paredes |
|---|---|
| Deck inicial | vence Tristan (95%), perde para **Téa (25%) e Joey (1%)** |
| Coleção N+R | limpa até Bandit (92%); **Maximillion 28%**, Seto 0% |
| Tribal Guerreiro N+R | Maximillion 82%; para no **Seto** |
| Coleção até SR | Maximillion 99%; **Seto 0%**, Marik 5% |
| Tribal Dragão até SR | Seto 35%, Yami 23%, Marik 51% |
| Coleção até UR + 6Mg | limpa a campanha; para no **Torneio Infinito 1 (7%)** |
| Endgame 18M+12Mg | até o Inf 15 (71%); teto no **Inf 20 (9%)** |
| Valquírias / Crystal Beasts | param no Maximillion (62% / 40%) e no Seto (9% / 0%) |

- **As paredes reais são Téa/Joey (logo no começo, com o deck inicial), Maximillion (10) e Seto (11).** Yami e Marik são *mais fáceis* que o Seto para quase todos os decks: o Seto tem Mountain + Dragões/Máquinas de Trovão.
- O Torneio Infinito dá +150 ATK/HP por nível a **cada** monstro rival: no Inf 20 isso já é +3.000. O deck mais forte possível para por volta do Inf 15–20.

### Progressão do zero (10 jogadores por estratégia, a 4x, sem offline e sem Mercado)

| Fase / Booster | Marik (13) | Inf 10 | Fase em 24 h | Dex completa (934) |
|---|---|---|---|---|
| auto / só Cidade (60) | 36 min | — | Inf 7 | **nunca** (920: o pacote não tem SEC) |
| auto / só Veterano (150) | 27 min | 2,7 h | Inf 28 | ~7–11 h |
| auto / só Sagradas (360) | 25 min | 55 min | Inf 28 | ~7–11 h |
| auto / misto | 23 min | 1,7 h | Inf 28 | ~7–14 h |
| esperto / misto | **15 min** | **50 min** | Inf 24 | **~2,5–4 h** |

*auto* = sempre a maior fase liberada ("Avançar sozinho"); *esperto* = se a parede está abaixo de 15%, farma a fase de melhor DP esperado e volta a cada 15 duelos; *misto* = Cidade até a fase 5, Veterano até a 10, depois Sagradas.

- **O pacote barato é armadilha:** quem só compra Cidade das Batalhas fica preso no Inf 2–7 e nunca completa a Dex.
- **A campanha inteira cabe em 15–36 minutos a 4x.** A economia infla rápido demais: em 24 h os jogadores abrem de 10 mil a 80 mil pacotes.
- **Farm:** a melhor fase é sempre a mais alta que o deck vence com folga (ex.: Endgame no Inf 10 rende **10.570 DP/min**, ~29 pacotes Sagradas por minuto). Perder na parede rende bem menos (o consolo de 15% não é explorável).
- **Duração real de um duelo:** 1,12 min a 1x e 0,28 min a 4x. O ganho offline (`AVG_MATCH_MIN = 1.5`, 20% de eficiência) fica bem abaixo do jogo ativo. Está seguro.

---

## 6. PvP assíncrono (futuro)

### Lado da mesa
No motor, o lado "player" enche as zonas e conjura magias **antes**. A média geral fica em 49% (parece justo), mas por tipo de deck muda muito:

| Espelho | Lado "player" vence |
|---|---|
| Força bruta 15M+15Mg | **16%** (Raigeki e Change of Heart saem no campo vazio do rival) |
| Força bruta 24M+6Mg | 35% |
| Sobrevida | **67%** |
| Mill | 61% |
| 30 monstros / tribais | 49–54% |

→ Se o atacante sempre for o "player", **decks de magia vão preferir defender e decks de muralha vão preferir atacar**. Sugestões: jogar melhor de 2 trocando os lados, sortear o lado, ou fazer a compra simultânea (as magias resolvem depois que os dois lados invocaram).

### Abismo de coleção (win% médio da linha contra a coluna)

| | Inicial | N+R | até SR | até UR | Endgame |
|---|---|---|---|---|---|
| N+R | 100% | 50% | 16% | 9% | 9% |
| até SR | 100% | 84% | 50% | 16% | 19% |
| até UR | 100% | 91% | 84% | 50% | 32% |
| Endgame | 100% | 91% | 81% | 68% | 50% |

- O melhor deck de cada tier contra o tier de cima: **Sobrevida N+R 84%** (bate tudo que é tribal do Meio), Sobrevida até SR 62%, força bruta até UR 39%. Ou seja, **dá para subir um degrau com a estratégia certa, mas não dois.**
- **Ladder Elo (400 jogadores, 60 mil ataques):** o Elo médio separa sozinho as coleções (inicial 605 → N+R 888 → SR 1.019 → UR 1.168 → Endgame 1.234). O top 40 é todo de decks até UR / Endgame, com Arco-íris [Fim] e Mill [Endgame] na frente.
- **Meta estável:** a dinâmica do replicador converge para **100% Força bruta 15M+15Mg**. Não há ciclo pedra-papel-tesoura. Nenhum deck vence o 15M+15Mg em mais de 40%.

---

## 7. Problemas encontrados e recomendações

| # | Problema | Evidência | Sugestão |
|---|---|---|---|
| 1 | **Empate infinito: Revival Jam** (Sobrevida + Dreno 50%) | No espelho Sobrevida, 110/200 duelos no Meio e 178/200 no Início chegaram ao limite de 250 turnos. Com 2 HP: golpe letal → Sobrevida deixa 1 HP → o golpe dela drena 1 HP de volta, para sempre. | Sobrevida 1 vez por monstro, ou Dreno sem curar no turno em que a Sobrevida disparou, ou tirar o Dreno do Revival Jam. |
| 2 | **Meta de um deck só** (15M+15Mg UR) | 96,6% no torneio, 100% no replicador, nenhum contra acima de 40% | **Cartas limitadas** a 1 cópia: Raigeki, Change of Heart, Brain Control, Dark Hole, Monster Reborn e Mirror Force (como o TCG faz). |
| 3 | **Pot of Greed é S com raridade R** | +11,8 pts, empatado com Raigeki | Subir para UR, limitar a 1 cópia ou baixar para 1 carta de mill. |
| 4 | **Equipamentos e curas pioram o deck** | todos com nota D (−3 a −9) | Equipamento: +700/+400 no mínimo, ou "equipa e invoca o próximo monstro na hora". Cura: dar também +ATK, ou curar e manter o excesso como HP máximo. |
| 5 | **Crystal Beasts sem identidade** | sinergia só ~50%, último terço em todos os tiers | Tag de "família" que conta como o mesmo tipo para a sinergia, ou Aura "Crystal Beast" na Rainbow Dragon e na Pegasus. |
| 6 | **Keywords fracas por carta fraca** | Recrutar 7–14%, Toque Mortífero 20–43%, Fúria 24–42% | Pôr essas keywords em monstros de poder médio (3.000–4.000), não só nos de 1.000–2.000. |
| 7 | **Campanha curta e economia inflada** | Marik em 15–36 min a 4x, Dex completa em 2,5–11 h | Reduzir as recompensas das fases 10–13 e do Infinito (crescer devagar, ex.: 650 + 60×N), encarecer os pacotes, ou dar mais vida à parede (o Seto está mais difícil que o Yami e o Marik). |
| 8 | **Primeiras paredes** | deck inicial: Téa 25%, Joey 1% | Ok se a intenção é forçar o primeiro booster; senão, aliviar a Téa. |
| 9 | **Pacote barato sem SEC** | quem só compra Cidade nunca completa a Dex | Ok, mas deixar claro na loja. |
| 10 | **PvP: lado da mesa** | 16–67% no espelho dependendo do deck | Melhor de 2 trocando os lados, ou compra simultânea. |
| 11 | **PvP: relíquias** | +18,8 pts com o trio Nv3 | No PvP, nivelar as relíquias (todas Nv1) ou deixá-las de fora. |
| 12 | **PvP: abismo de coleção** | 81–91% do Endgame contra N+R | Matchmaking por faixa de poder do deck (soma ATK+HP ou raridade), não só por Elo. |
