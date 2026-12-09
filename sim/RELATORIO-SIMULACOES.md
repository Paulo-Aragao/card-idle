# Relatório de simulações — estratégias, campanha, farm e PvP

> **Branch `feat/meta-balance` — Parte 2 (meta, Estrelas, Campos novos).** A Parte 2 vem primeiro; a Parte 1 (diagnóstico com as regras originais) continua abaixo, sem mudanças. Números originais em [`baseline/`](baseline/), desta branch em [`out/`](out/).
>
> **Rodada 3:** as **Equip Spells saíram do deck** e viraram **Equipamentos de inventário** (equipa num monstro na coleção) — seção 2.2b.
>
> **Rodada 2 (depois da sua leitura):** a **Capacidade de Deck saiu** (o farm é o teto), as **Gravações saíram**, as **Estrelas ficaram**, e entrou o sistema de **Campos novos** (1 por Tipo + 1 por Atributo, níveis, pureza e efeito sorteado no drop) — seção 2.2.

## Parte 2 — o que mudou e o que os testes mostraram

### Resumo

1. **Só mexer nas regras não diversifica o Endgame** (12 variantes, seção 2.1): enquanto "pegar as 30 cartas mais fortes" for permitido, o 1º lugar é Força bruta + magias e o Nash tem 1 deck.
2. **Campos novos (seção 2.2)** — 27 cartas novas (#935–#961, SR, arte gerada): 20 de Tipo (+300/+300) e 7 de Atributo (+200/+200), **Nv1–Nv10** (+50% do bônus base por nível, Nv10 = 5,5×), **pureza** (campo de Tipo/Atributo só dá bônus cheio com 24 das 30 cartas no Tipo/Atributo; 0 abaixo de 12) e **efeito sorteado** em cada drop (Comum/Raro/Épico/Lendário).
   - **Endgame:** com campos Nv10, pela 1ª vez um tribal empata no topo: **Tribal Dragão +6Mg 93% = Força bruta 15M+15Mg 93%**, 3 tribais no top 10 (antes 1). Contra a Força bruta direto (os dois com campo Nv10), o Tribal Dragão +6Mg vai a **52%** sem efeito e **65–73%** com efeito Lendário; o Tribal Mago a 57% com Espinhos.
   - **Meio:** o campo vira o min-max de verdade: 8 dos 10 primeiros são tribais, e com efeito Lendário o 1º lugar muda de Tribal Dragão para **Tribal Besta Alada 97%**, seguido de Valquírias, Aqua e Guerreiro.
   - **Limite honesto:** Demônio, Máquina, Fada, Aqua, Besta Alada etc. continuam perdendo ~100% para a Força bruta de Endgame mesmo com campo Nv10 Lendário — o problema deles são as **cartas** (poder médio baixo), não o bônus. Para esses tipos o próximo passo é dar monstros fortes novos (cartas customizadas, como as #901+).
3. **Estrelas ★1–★7** ficam (+5%/estrela, cópias exponenciais): progressão de endgame que também serve para cartas fracas no começo.
4. Sinergia ×3 = +400, Sobrevida 1x, iniciativa alternada, Limitadas e equip ×1,6 continuam ligados. **Depois da revisão:** toda Magia passou a ter 1 cópia por deck (regra do jogo) a cura que dava ATK permanente saiu e os **Traços de Tribo saíram** (podem voltar como efeito de campo).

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

### 2.2 Campos novos — o min-max da caça aos campos (`sim/fields.mjs`, `out/fields*.md`)

**Desenho** (`js/fieldsData.js`, fonte única):
- **Clássicos** (#330–#335, Raros): como antes (+200/+200 para 2–4 Tipos), agora com nível; **não** sofrem pureza. A IA usa só esses, e no Torneio Infinito o campo dela sobe 1 nível a cada 10 fases.
- **De Tipo** (#935–#954, SR): 1 por Tipo (Vale dos Dragões, Cidadela Arcana, Coliseu, Pandemônio, Fábrica de Engrenagens, Picos Ventosos, Santuário Celeste…), **+300/+300** só para aquele Tipo.
- **De Atributo** (#955–#961, SR): Terra Flamejante, Corrente Ascendente, Coração da Terra, Campo Elétrico, Maré Alta, Clarão Celestial, Zona Sombria — **+200/+200** para todo monstro do elemento.
- **Nível** Nv1–Nv10: `bônus × (1 + 0,5 × (Nv−1))`. Subir consome cópias livres do campo (1 até Nv4, 2 até Nv7, 3 até Nv10) + DP (150 × 1,6^(Nv−2): 150 → ~6.400).
- **Pureza** (Tipo/Atributo): fatia das 30 cartas que o campo beneficia; **0% do bônus abaixo de 12 cartas, cheio com 24**. É o que impede o deck "30 mais fortes" de pegar o campo de Dragão de graça.
- **Efeito sorteado** a cada cópia que cai (fica o melhor entre o atual e o novo; as outras cópias viram nível). Qualidade Comum 50% / Raro 30% / Épico 15% / Lendário 5%:

| Efeito | Comum / Raro / Épico / Lendário | Quem recebe |
| --- | --- | --- |
| 💚 Vigor | +5/10/15/25% do HP base | monstros beneficiados |
| ⚔️ Ímpeto | +5/10/15/25% do ATK base | idem |
| 🩸 Vampírico | Dreno 20/35/50/75% | idem |
| 🌵 Espinhos | Reflexo 15/25/35/50% | idem |
| 🔥 Fúria | +150/250/350/500 ATK por abate | idem |
| ✨ Ressonância | +100/200/300/450 ATK/HP com sinergia ativa | idem |
| 💀 Maldição | −100/150/250/400 ATK | **todos** os monstros rivais |
| ✨ Santuário | Imune a Magias/Armadilhas (só Épico+) | monstros beneficiados |

**Como testei:** cada cenário dá a **todos** os 47 decks do torneio o melhor campo disponível para eles (o "min-max"), no nível indicado, e roda todos contra todos com espelhos (40 duelos por confronto). Nos cenários com efeito, cada deck testa os 8 efeitos contra um grupo fixo de rivais e fica com o melhor.

**Endgame (tudo):**

| Cenário | 1º colocado (campo) | 2º–4º | Tribais no top 10 |
| --- | --- | --- | --- |
| C1 hoje: só 6 clássicos Nv1 | Força bruta 15M+15Mg (Mountain) 95% | 3 Força bruta | 1 |
| N10 todos os campos Nv10, sem pureza | Força bruta 15M+15Mg (**Vale dos Dragões**) 96% | Força bruta, Tribal Dragão, Mill | 2 |
| P10 / D10 pureza 80% (monstros / deck) | Força bruta 15M+15Mg 94–96% | Tribal Dragão +6Mg 89% | 2 |
| D10A + efeito Lendário | Força bruta 94% | Mill (Clarão Celestial) 92%, Só Secretas 89% | 2 |
| **F10** pureza 40%→80% no deck + 50%/nível | **Tribal Dragão +6Mg (Vale dos Dragões) 93%** | Força bruta 15M+15Mg 93%, Mono-Luz 90%, Tribal Dragão 88% | **3** |
| F10A + efeito Lendário | Força bruta 92% | Mill 92%, Tribal Dragão +6Mg 91% | 2 |

**Meio (até SR):**

| Cenário | 1º | 2º–4º | Tribais no top 10 |
| --- | --- | --- | --- |
| C1 hoje | Inf. 10 (deck da IA) 98% | Tribal Mago, Tribal Dragão ×2 | 7 |
| F10 | Tribal Dragão 97% | Tribal Mago 94%, **Tribal Máquina 92%**, Tribal Dragão +6Mg | 8 |
| F10A + Lendário | **Tribal Besta Alada 97%** | **Valquírias 93%, Tribal Aqua 88%, Tribal Guerreiro 86%** | 8 |

**Duelo direto contra a Força bruta 15M+15Mg de Endgame (com Mountain Nv10), 60 duelos:**

| Deck tribal (campo Nv10) | Sem efeito | Espinhos L | Santuário L | Vigor L |
| --- | --- | --- | --- | --- |
| Tribal Dragão — campos a +25%/nível | 27% | 45% | 45% | 47% |
| Tribal Dragão — **+50%/nível + pureza 40→80% (adotado)** | 37% | 53% | 62% | 57% |
| Tribal Dragão +6Mg — adotado | 52% | 65% | 67% | **73%** |
| Tribal Mago — adotado | 33% | 57% | 55% | 33% |
| Tribal Guerreiro — adotado | 2% | 20% | 2% | 3% |
| Tribal Dragão — +78%/nível (Nv10 = 8×) | 72% | 73% | 83% | 65% |
| Tribal Mago — +78%/nível | 37% | **78%** | 53% | 37% |
| Tribal Guerreiro — +78%/nível | 5% | 33% | 8% | 10% |
| Demônio, Máquina, Fada, Besta Alada, Aqua | 0–2% em qualquer força de campo | | | |

**Leitura:**
- Sem pureza, o campo novo **reforça** a Força bruta (o deck dela já é de Dragões e pega o Vale dos Dragões). Pureza é obrigatória.
- Com pureza + níveis fortes (F10), o tribal mais forte do jogo (Dragão) passa a disputar o 1º lugar, e no Meio o campo muda quem é meta conforme o efeito que caiu — a caça por campo bom + efeito Lendário vira o min-max pedido.
- Os efeitos mais escolhidos pelos decks: **Espinhos** (Reflexo), Vigor e Ímpeto; Maldição para decks de controle. Santuário é situacional: forte contra decks de muitas magias (até +25 pts contra a Força bruta), inútil no resto.
- **Os tipos fracos não sobem só com campo.** O bônus é plano (+1.650 no Nv10), mas a diferença de ATK/HP médio para os Dragões de Endgame é maior que isso e eles não têm remoção. Próximo passo para cada tribo virar meta: cartas novas fortes por Tipo.
- **Escolha adotada (F10):** +50% por nível, pureza no deck de 12 → 24 cartas. Valores em `FIELD_RULES`; `node sim/fields.mjs --only=F10,F10A` repete o teste.

**No jogo:**
- As 27 cartas caem nos boosters como SR (arte em pixel art gerada por `gen_field_art.py`: cena na cor do campo + ícone do Tipo/Atributo).
- Cada drop sorteia o efeito; um aviso diz se ficou (✨ som) ou se a cópia vai para nível.
- Inspetor do campo: nível, bônus atual, **pureza do deck em edição** (ex.: `18/30 → 50%`), efeito com cor da qualidade e **Oficina → 🌍 Subir → Nv n** (brilho verde na moldura + som próprio).
- Lista da coleção: `Nv3` + bolinha da cor do efeito. Arena: o corte de ativação mostra `Seu Campo Nv4 · ✨ Ressonância…`, a pilha do campo mostra o nível e brilha na cor do efeito, e o tooltip traz o bônus real (com pureza).
- Save: `fields: { id: { level, affix } }`, sanitizado (ids de campo conhecidos, nível 1–10, efeito e qualidade válidos).

### 2.2b Equipamentos de inventário (`sim/gear.mjs`, `out/gear.md`)

**A teoria:** equipamento ruim no deck ocupava uma das 30 cartas e caía no monstro mais forte. Se ele virar item de inventário, preso a um monstro, o bônus **plano** deixa monstros fracos com bons efeitos viáveis no Meio/Endgame.

**Desenho** (`js/gearData.js`):
- As 32 Equip Spells do GBA (Legendary Sword, Axe of Despair, Megamorph, Dragon Treasure, Book of Secret Arts…) **não entram mais no deck**. Na coleção, Inspetor de um monstro → **🗡 Equipamentos**: põe/tira. Vale para todas as cópias daquele monstro (como as Estrelas). Cada cópia de Equipamento fica presa a 1 monstro.
- **Bônus:** ATK/HP do perfil × **1,6** (Megamorph +1.280 ATK / +480 HP); **×1,5** se o Tipo/Atributo bater com a **afinidade** do jogo original (Legendary Sword → Guerreiro, Dragon Treasure → Dragão, Book of Secret Arts → Mago, Elf's Light → Luz…). Os genéricos (Axe, Megamorph, Metalmorph, Horn of the Unicorn…) servem igual em qualquer um. Mestre de Armas dobra.
- **Slots por monstro:** 1 no ★1, **2 no ★3**, **3 no ★5** — as Estrelas viram também o caminho para empilhar equipamento (endgame).
- **🗡 Equipar automático** distribui tudo pelo deck salvo (maior ganho; monstros com keyword pesam mais). Saves antigos: Equip Spells saem do deck, o deck é completado e os equipamentos são distribuídos uma vez.
- **IA:** 1 equipamento a cada 4 fases da campanha; no Torneio Infinito 2 + 1 a cada 3 fases (até 9).

**Teste:** todos os decks do torneio (agora com 2 decks novos "Efeitos baratos": só monstros com keyword e poder ≤ 2.600 / ≤ 3.400) recebem 3 cópias de cada Equipamento do tier via autoGear; todos contra todos com espelhos, 30 duelos por confronto.

| Endgame | 1º colocado | Força bruta 15M+15Mg | Efeitos baratos ≤3.400 | Efeitos baratos ≤2.600 | Mill | Valquírias |
| --- | --- | --- | --- | --- | --- | --- |
| G0 sem equipamentos | Força bruta 94% | #1 94% | #39 23% | #46 7% | 86% | #35 31% |
| G1 1 slot (★1) | Força bruta 94% | #1 94% | #31 36% | #45 11% | 89% | #30 37% |
| G3 2 slots (★3) | **Mono-Luz 93%** | #3 92% | #28 41% | #44 15% | 92% | #29 40% |
| G5 3 slots (★5) | **Mill 94%** | #3 92% | **#23 48%** | #42 16% | 94% | #30 38% |
| G5x 3 slots ×2,5 | Mill 96% | #2 92% | #23 54% | #39 20% | 96% | #26 42% |

| Meio | Meta de Nash | 1º colocado | Efeitos baratos ≤3.400 | Reflexo | Sobrevida | Valquírias |
| --- | --- | --- | --- | --- | --- | --- |
| G0 | 1 deck | Inf. 10 (IA) 97% | #40 26% | #26 44% | #43 13% | #13 71% |
| G1 | **2,3** | Tribal Dragão 95% | #34 35% | #17 59% | #40 21% | #10 75% |
| G3 | **2,9** (Mill, Mago, Dragão) | Tribal Dragão 92% | **#24 50%** | #14 67% | #28 43% | #7 79% |
| G5 | 2,7 (Mill, Guerreiro, Sobrevida) | Tribal Dragão 90% | **#23 55%** | #13 68% | #36 30% | #8 81% |
| G5x ×2,5 | 2,2 | **Mill 96%, Sobrevida 95%** | #19 64% | #13 68% | #2 95% | #7 80% |

**Leitura:**
- **A teoria se confirma em parte.** O deck de efeitos baratos (≤ 3.400) sobe de ~25% para **~50%** (de #40 para #23) com 2–3 slots; Reflexo, Valquírias e Sobrevida também sobem. No Meio o meta de Nash passa de **1 deck para 2,3–2,9**, misturando tribo, Mill e Sobrevida.
- No Endgame, com 2+ slots, **a Força bruta perde o 1º lugar** (para Mono-Luz e Mill) — primeira vez que isso acontece sem limitar o deck.
- **Monstros muito fracos** (≤ 2.600) continuam ruins (7% → 16%): o bônus plano não compensa ATK 500–1.000. O efeito precisa ser forte (Sobrevida, Reflexo, Ataque Direto, Toque Mortífero).
- Com ×2,5 o Mill (Ataque Direto) e a Sobrevida passam de 95% no Meio: **fica em ×1,6**. Ponto de atenção: o Mill (Ataque Direto + equipamento) é o deck que mais ganha; se dominar, reduzir a afinidade ou o bônus em quem tem Ataque Direto.
- **Adotado:** ×1,6, afinidade ×1,5, slots 1/2/3 por ★1/★3/★5 (G1 → G3 → G5 conforme o jogador sobe Estrelas).

### 2.3 Traços de Tribo — ~~adotado~~ removido na revisão (registro do que foi testado)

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

Win% contra um grupo de decks do Meio, com o deck inteiro em ★n (medido na rodada anterior; o script `forge.mjs` saiu junto com as Gravações):

| Deck | ★1 | ★2 | ★3 | ★4 | ★5 | ★6 | ★7 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Tribal Guerreiro | 71% | 85% | 91% | 94% | 95% | 96% | 96% |
| Força bruta equilibrada | 29% | 41% | 51% | 63% | 78% | 85% | 93% |
| Valquírias | 72% | 79% | 85% | 88% | 91% | 92% | 93% |
| Tribal Demônio | 57% | 67% | 78% | 85% | 87% | 90% | 92% |

- A 10% por estrela (primeira versão), ★2 já dava +19 a +22 pontos; por isso ficou em 5%.
- **Na progressão:** jogadores que fundem estrelas antes de comprar pacotes chegaram ao Inf. 33 em 30 h, contra Inf. 29 sem estrelas.
- **Ponto de atenção para PvP:** um jogador com o deck inteiro em ★5 ganha ~90% de jogadores ★1 com o mesmo deck. Na ladder, normalizar estrelas (por exemplo, contar até ★3).

### 2.5 Outras regras novas (ligadas, valores em `RULES`)

- **Limitadas** (1 cópia): Raigeki, Dark Hole, Final Destiny, Monster Reborn, Change of Heart, Brain Control, Pot of Greed, Mirror Force, Torrential Tribute. O editor avisa "Carta Limitada", e saves com 3 cópias perdem o excesso e o deck é completado.
- **Equipamentos ×1,6**: estavam no tier D.
- ~~Curas dão ATK permanente~~: removido na revisão.
- **Toda Magia só 1 cópia** por deck (regra do jogo, decidida na revisão; os números das tabelas acima são de antes dela).

### 2.6 O que saiu na rodada 2

- **Capacidade de Deck** (orçamento por custo quadrático): removida do jogo. Ela diversificava o meta (Nash 2–3 decks), mas tirava o farm como teto de progressão. O código do experimento ficou só no simulador (`sim/lib/budget.mjs`, `sim/capacity.mjs`, `out/capacity.md`) como registro.
- **Gravações** (craft de keyword): removidas do jogo e do simulador.
- **Campanha** (`out/campaign.md`, sem Capacidade): o Marik cai em 21–32 min e quem avança sozinho chega a Inf. 16–33 em 30 h; com o deck livre, farmar DP volta a deixar o deck mais forte.

### 2.7 Recomendações finais (Parte 2)

1. **Manter:** toda Magia 1 cópia, Limitadas, Sobrevida 1x, iniciativa alternada, sinergia ×3 = +400, Estrelas a 5% e os Campos (F10). Valores em `js/rulesData.js` e `js/fieldsData.js`.
2. **Próximos passos para mais tribos no meta:** monstros novos fortes para Demônio, Máquina, Fada, Aqua, Besta Alada (o campo dá o bônus, faltam as cartas); depois rodar `sim/fields.mjs` de novo.
3. **Tunar com o simulador:** peso do efeito Lendário (5%) se a caça ficar longa demais.
4. **PvP assíncrono:** limitar estrelas e nível de campo na ladder (ex.: contar até ★3 / Nv5).
5. **Testado no navegador** (preview local, save de teste): drop de campo novo com efeito sorteado e aviso, Inspetor com nível/pureza/efeito, Subir Nv (DP e cópia consumidos, brilho, som sem erro), corte de ativação e pilha do campo na arena com nível e efeito. Sem erros no console. Não ouvi os sons (só que tocam sem erro) e não abri boosters até cair um campo pela UI (o drop foi simulado chamando `addCards`).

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
