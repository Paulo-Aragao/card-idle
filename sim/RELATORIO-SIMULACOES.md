# Relatório de simulações — estratégias, campanha, farm e PvP

> **Branch `feat/meta-balance` — Parte 2 (diversificar o meta, Estrelas, Gravações).** A Parte 2 vem primeiro. A Parte 1 (o diagnóstico com as regras originais) continua abaixo, sem mudanças. Os números originais estão em [`baseline/`](baseline/), e os desta branch em [`out/`](out/) (`node sim/run-all.mjs`, 25 min).

## Parte 2 — o que mudou e o que os testes mostraram

### Resumo

1. **Ajustar regras sem limitar o deck NÃO diversifica o Endgame.** Testei 12 combinações de regras (`sim/variants.mjs`):
   - Testadas: Limitadas, sinergia ×3, Traços de Tribo, buff de equip/cura, sinergia em %, teto de 8–10 magias.
   - Em todas, o 1º lugar do Endgame continua sendo Força bruta + magias (91–97%), e o equilíbrio de Nash fica com 1 deck só.
   - Enquanto "pegar as 30 cartas mais fortes" for permitido, nenhum bônus de sinergia compensa a distância de poder.
2. **O que diversifica é a Capacidade de Deck**, a regra principal desta branch.
   - Cada carta tem um Custo que cresce como o **quadrado** do poder, e as 30 precisam caber num orçamento que sobe com a campanha.
   - Com isso o 1º lugar varia por orçamento: Tribal Mago, Tribal Dragão, Valquírias, Toque Mortífero, Mill, Reflexo.
   - O meta de Nash tem 2–3 decks em 5 de 7 orçamentos, contra 1 deck antes.
   - **Força bruta + magias sai do topo** (magias UR custam caro).
3. **Bugs corrigidos:**
   - *Sobrevida 1x por monstro* acaba com o empate infinito do Revival Jam: no Meio, os duelos que batiam no limite de turnos caíram de 34 para 0.
   - *Iniciativa alternada* tira a vantagem do lado da mesa: média dos espelhos 49,5%, contra 16–67% antes.
   - O "Montar automático" travava (chamava `sound.playCraft()`, que não existia).
4. **Traços de Tribo** dão keywords a muitos mais monstros (o pedido "dá efeitos para outros monstros"): enquanto a sinergia de um Tipo está ativa, todos os monstros desse Tipo ganham uma keyword.
5. **Estrelas ★1–★7** (fundir cópias, custo exponencial `2^(n−1)` cópias): **+5% de ATK/HP base por estrela**.
   - Com +10%, ★2 já valia +19 pontos de win%. Com 5%, ★4 ≈ ter 25% a mais de Capacidade.
   - Estrelas não aumentam o Custo, então são a progressão de longo prazo e o destino das cópias repetidas.
6. **Gravações** (craft de keyword em qualquer monstro): no máximo **3 cartas gravadas ativas por deck**.
   - Sobrevida e Perfurante saíram das receitas: gravadas valiam +19 e +36 pontos.
   - As receitas restantes ficam entre −0 e +7 pontos.

### 2.1 Por que só mexer nas regras não basta (A/B de 12 variantes)

Torneio completo (47 decks, todos contra todos, com espelhos, 60 duelos por confronto) para cada conjunto de regras. As tabelas completas estão em `out/variants.md`.

| Variante | Endgame: 1º colocado | Endgame: meta de Nash | Meio: meta de Nash | Duelos no limite de turnos (Meio) |
| --- | --- | --- | --- | --- |
| V0 regras originais | Força bruta 15M+15Mg 96% | 1 deck | 1 deck | 34 |
| V1 Sobrevida 1x + iniciativa alternada | Força bruta 15M+15Mg 97% | 1 | 1 | **0** |
| V2 + Limitadas (1 cópia de Raigeki, Pot of Greed, Change of Heart, Brain Control, Mirror Force…) | 15M+15Mg 93% | 1 | 1 | 0 |
| V4 + sinergia ×3 = +400 + Traços de Tribo | 15M+15Mg 94% | 1 | 1 (3 decks a ≤5 pts) | 0 |
| V7 + sinergia em % (10%/20% do base) | 15M+15Mg 95% | 1 | **2,7** (Inf.10, Tribal Mago, Tribal Dragão) | 0 |
| V9 + no máximo 8 magias/armadilhas | Força bruta 24M+6Mg 91% | 1 (6 decks a ≤5 pts) | 1 | 0 |

**Leitura:**
- As correções (V1) são boas e entram no jogo.
- As Limitadas, a sinergia ×3 e os Traços aproximam os tribais do topo: Tribal Dragão chega a 2º–3º no Endgame. Ainda assim, não tiram a Força bruta do 1º lugar.
- O teto de magias só troca "15 magias" por "6–10 magias".
- O motivo é estrutural: no Endgame, o deck "força bruta" **já é** um deck de Dragões (os monstros mais fortes do jogo dividem esse Tipo), então ganha a sinergia de graça.

### 2.2 Capacidade de Deck (a mudança que funciona)

- **Custo de um monstro:** `10 × (poder/1000)²`, +15% por keyword. Exemplos:
  - Kuriboh: 3
  - Valkyrie Erste (3.400 de poder): 133
  - Blue-Eyes (5.500 de poder): 303
  - Five-Headed Dragon (10.000 de poder): 1.000
- **Custo das magias** por perfil: Raigeki 400, Change of Heart 350, Mirror Force 300, equips 25 por 100 de ATK, curas 40.
- **Capacidade:**
  - `1.500` no início.
  - **+500** por duelista vencido, o que dá 8.000 depois do Marik.
  - **+300** por fase do Torneio Infinito, até o teto de 16.000.
  - O deck inicial custa 904.
- **No editor:** barra `🎴 custo/capacidade` ao lado de "30/30". O deck não salva acima do limite, e o "Montar automático" monta dentro dele.
- **Saves antigos** acima do limite são remontados automaticamente, com um aviso.
- **A IA da campanha não tem limite.**

Meta por orçamento (`out/capacity.md`, 42 arquétipos montados dentro do orçamento nos estilos *equilibrado* e *bombas*, 80 duelos por confronto):

| Orçamento | ≈ quando no jogo | Meta de Nash (fatia de cada deck) | Decks a ≤5 pts do 1º | Grupos no top 10 |
| --- | --- | --- | --- | --- |
| 2.000 | 1ª vitória | Tribal Mago 45%, Tribal Dragão 43%, Tribal Inseto 12% | 3 | 2 |
| 3.500 | fase 5 | Tribal Dragão 66%, **Valquírias 32%** | 2 | 3 |
| 5.000 | fase 8 | Tribal Mago 60%, **Toque Mortífero 21%**, Tribal Dragão 10%, **Mill 10%** | 4 | 3 |
| 7.000 | fase 12 | Tribal Mago 100% | 3 | 2 |
| 9.500 | Inf. 5 | Tribal Mago (bombas) 62%, Toque Mortífero 26%, Mill 12% | 4 | 2 |
| 12.000 | Inf. 13 | **Reflexo 51%, Mill 44%**, Tribal Mago 5% | 3 | 4 |
| 14.000 | Inf. 20 | Reflexo 100% (Força bruta +12Mg em 7º, 86%) | 4 | 4 |

- Antes: um único deck (Força bruta 15M+15Mg) em todos os tiers do fim do jogo.
- Agora: o meta **muda ao longo da progressão** e mistura tribo, keyword e estratégia própria.
- O deck "Bombas + enchimento" (poucas cartas enormes e o resto barato) não entra no topo em nenhum orçamento. O custo quadrático funciona como pensado.

**Pontos de atenção para tunar depois:**
- O Traço Arcano do Mago (Poder do Cemitério +150 por Mago morto) deixa o Tribal Mago presente em quase todo orçamento. Candidato a nerf: +100.
- No topo (14.000), o deck de Reflexo domina.

### 2.3 Traços de Tribo — efeitos para muito mais monstros

Enquanto a sinergia de um Tipo está ativa (2+ em campo), os monstros desse Tipo ganham uma keyword (`TRIBE_TRAITS` em `js/rulesData.js`). Com 3 do mesmo Tipo, a sinergia passa de +200 para **+400**.

| Tipo | Traço | Keyword |
| --- | --- | --- |
| Dragão | Escamas de Dragão | Reflexo 20% |
| Guerreiro | Disciplina | Fúria +250 por abate |
| Mago | Arcano | Poder do Cemitério +150 por Mago |
| Demônio | Pacto | Dreno 50% |
| Zumbi | Horda | Recrutar Zumbi |
| Máquina | Blindagem | Reflexo 35% |
| Fada | Bênção | Aura +250 HP para Fadas |
| Inseto / Réptil | Enxame / Veneno | Toque Mortífero |
| Besta / Piro / Trovão | Instinto / Brasa / Sobrecarga | Fúria por turno |
| Besta-Guerreira / Dinossauro | Caçada / Predador | Fúria por abate |
| Aqua / Peixe / Planta / Serpente Marinha | Maré / Cardume / Raízes / Abissal | Dreno 40–75% |
| Rocha | Rochedo | Reflexo 30% |
| Besta Alada | Voo | Ataque Direto |

**O que foi descartado nos testes:**
- *Perfurante como traço:* o Dragão com Perfurante ia a 99% no orçamento baixo, ganhando por deck vazio.
- *Sobrevida como traço* (Rocha, Aqua): Rocha e Aqua dominavam o orçamento baixo, com 100% do meta.

**Na arena:**
- A etiqueta mostra `Sinergia Guerreiro ×3 +400 · Disciplina`.
- Os monstros com traço ganham contorno violeta, partículas e o som da keyword.
- O tooltip explica o traço.

### 2.4 Estrelas (fusão exponencial de cópias)

- Fundir sobe a carta (todas as cópias do id) de ★1 a ★7, e cada estrela dá **+5% de ATK/HP base**.
- Ter a carta em ★n custa `2^(n−1)` cópias (★2 = 2, ★3 = 4, ★4 = 8, ★5 = 16, ★6 = 32, ★7 = 64), mais DP: Rara 50 → 1.600, ×2 por nível; Secreta 2.000 → 64.000.
- Usa só cópias **livres** (fora do deck salvo).

Win% contra o campo do orçamento 5.000, com o deck inteiro em ★n (`out/forge.md`):

| Deck | ★1 | ★2 | ★3 | ★4 | ★5 | ★6 | ★7 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Tribal Guerreiro | 71% | 85% | 91% | 94% | 95% | 96% | 96% |
| Força bruta equilibrada | 29% | 41% | 51% | 63% | 78% | 85% | 93% |
| Valquírias | 72% | 79% | 85% | 88% | 91% | 92% | 93% |
| Tribal Demônio | 57% | 67% | 78% | 85% | 87% | 90% | 92% |

- Como referência, montar a Força bruta com 50% mais Capacidade (7.500) dá 70%, mais ou menos o mesmo que ★5. A 10% por estrela (primeira versão), ★2 já dava +19 a +22 pontos.
- **Na progressão:** jogadores que fundem estrelas antes de comprar pacotes chegaram ao Inf. 33 em 30 h, contra Inf. 29 sem estrelas.
- **Ponto de atenção para PvP:** um jogador com o deck inteiro em ★5 ganha ~90% de jogadores ★1 com o mesmo deck. Na ladder, normalizar estrelas (por exemplo, contar até ★3) ou parear por Capacidade + estrelas.

### 2.5 Gravações (craft de keywords em qualquer monstro)

- No Inspetor → **Oficina**, escolha uma keyword e pague DP (base × raridade: Comum ×1 → Secreta ×8) + 2 cópias livres. A keyword é gravada na carta, com o selo ⚒ no Inspetor e na arena.
- Regravar troca a anterior.
- **Só as 3 cartas gravadas mais fortes do deck valem no duelo.** O editor mostra `⚒ 2/3`.

Ganho de win% ao gravar a receita nas 3 cartas mais fortes do deck (média de 4 decks de referência, orçamento 5.000):

| Receita | DP base | Ganho médio |
| --- | --- | --- |
| Aura do próprio Tipo (+200 ATK) | 450 | +7,3 |
| Reflexo 30% | 250 | +7,2 |
| Toque Mortífero | 800 | +6,9 |
| Dreno 60% | 250 | +4,0 |
| Fúria +350 por abate | 250 | +2,2 |
| Fúria +250 por turno | 350 | +1,7 |
| Recrutar (próprio Tipo) | 400 | +1,3 |
| Ataque Direto | 200 | +0,5 |
| Imune a Magias | 200 | −0,2 (só vale contra decks de magia, como no PvP) |
| ~~Sobrevida~~ | — | removida: +18,7 com limite de 3; +39,8 gravando o deck todo |
| ~~Perfurante~~ | — | removida: +35,8 gravando o deck todo (vitória por deck vazio) |

- **Sem o limite de 3 cartas,** gravar o deck inteiro dava +30 a +40 pontos e todo mundo usaria a mesma receita.
- **Com o limite:**
  - As 3 melhores receitas ficam empatadas em ~+7.
  - Quando todos podem gravar, 12 decks ficam a ≤5 pontos do 1º.
  - O Nash pende para Mill + Reflexo.

### 2.6 Outras regras novas (ligadas, valores em `RULES`)

- **Limitadas** (1 cópia): Raigeki, Dark Hole, Final Destiny, Monster Reborn, Change of Heart, Brain Control, Pot of Greed, Mirror Force, Torrential Tribute. O editor avisa "Carta Limitada", e saves com 3 cópias perdem o excesso e o deck é completado.
- **Equipamentos ×1,6**: estavam no tier D.
- **Curas dão ATK permanente** igual a 50% da cura.

### 2.7 Campanha com Capacidade (`out/campaign.md`, 6 jogadores por estratégia, 30 h)

- **A campanha não ficou mais lenta:** o Marik cai em 21–32 min, como antes. A Capacidade nunca segura o jogador na campanha, porque a IA é mais fraca que o limite em todas as fases.
- **No Torneio Infinito,** quem usa "Avançar sozinho" (sempre a maior fase liberada) chega a **Inf. 16–33 em 30 h** (antes: Inf. 7–28 em 24 h).
- **Problema novo:** quem *farma* (política "esperto") **trava no Marik/Inf. 1–2**. Com o deck no teto da Capacidade, farmar DP não deixa o deck mais forte: só estrelas e fases novas aumentam o poder.
- **Recomendação:**
  - Reduzir o bônus do Infinito de +150 para +100 por fase, ou dar Capacidade também por vitórias repetidas (por exemplo, +50 a cada 10 vitórias na fase mais alta).
  - O pedido antigo de alongar a campanha (Parte 1, item 8) continua valendo.

### 2.8 Recomendações finais (Parte 2)

1. **Manter** a Capacidade de Deck, as Limitadas, a Sobrevida 1x, a iniciativa alternada, os Traços de Tribo, a sinergia ×3 = +400, as Estrelas a 5% e as Gravações com limite de 3. Tudo está ligado nesta branch, e cada valor fica em `js/rulesData.js`.
2. **Tunar com o simulador:**
   - Traço Arcano do Mago (+150 → +100).
   - Capacidade no Infinito.
   - Custo das cartas de Reflexo no topo (multiplicador de keyword de 15% para 25%).
3. **Para o PvP assíncrono:**
   - Parear por faixa de Capacidade.
   - Limitar estrelas na ladder (contar até ★3).
   - A iniciativa alternada já resolve o lado da mesa.
4. **Testado no navegador** (preview local, save de teste): barra de Capacidade, Montar automático (que travava antes) dentro do limite, Fundir ★2 (ATK 300→315, toast, cópia consumida), Gravar Dreno 60% (selo ⚒ no Inspetor e na arena), contador ⚒ 1/3, etiqueta `Sinergia Mago ×2 +200 · Arcano` com contorno de traço, e Sobrevida 1x no duelo. Sem erros no console. Não conferi o caso de deck acima da Capacidade pela UI, nem os sons (só que tocam sem erro).

---

# Parte 1 — diagnóstico com as regras originais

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
