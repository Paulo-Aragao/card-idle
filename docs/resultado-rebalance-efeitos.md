# Resultado do rebalance de efeitos — comparação com o ORIGINAL

Original = commit `48c0aac` (antes de qualquer efeito novo da proposta). Mesmo roster de 11 decks nos dois lados (ids fixos; Magias/equipamentos novos simplesmente não existem no original), 200 duelos por confronto, 13.200 duelos cada, 0 decididos pelo limite de turnos.
Ferramentas: `sim/meta_lab.mjs` (aplica variantes em memória), `sim/meta_variants.mjs` (todas as variantes testadas), `sim/meta_effects.mjs` (roster). `node sim/meta_lab.mjs --v=base --games=200`.

## Decisões do criador aplicadas
- **Primeiro Golpe + Toque Mortífero não existem juntos em carta nenhuma.** O combo vem de **Equipamento**: `#301 Legendary Sword` dá Primeiro Golpe, `#302 Sword of Dark Destruction` dá Toque Mortífero (`data/gear.json` → `grants`). Os 10 monstros com Toque Mortífero natural e os 8 com Primeiro Golpe natural ficam como estavam.
- **Magias de poder voltaram ao original** (Raigeki, Dark Hole, Controle Mental, Crush Card: nenhuma mudança).
- **Cartas novas (#972–#980, `data/spells.json`, arte gerada por `tools/gen_spell_art.py`, drops em `duelists.json`):** Chama Purificadora (-40% do HP máx. do mais forte), Tempestade Ígnea (-900 em todos), Inferno Final (-1800), Elixir do Milênio (cura 1500), Bênção da Vida (cura 50% do HP máx.), **Lâmina Vorpal** (time inteiro com Toque Mortífero no turno), **Vento Cortante** (time com Primeiro Golpe), Escudo Sagrado (time com Sobrevida) e **Selo Anti-Magia** (Armadilha: anula as próximas 2 Magias/Armadilhas inimigas).
- **Mundo Toon (#901):** Ataque Direto 2 para os Toons + 600/600 (era 300/300). Os Toons em si voltam a ter só Ataque Direto 1.

## O que mais mudou desde o original (da proposta/rodada 2, mantido)
Canalizar em % (60% nos 11 carregadores), Resgate Qualquer (8 Fadas, HP cheio), Ataque Direto N (valor), Caçador de Dragão 800, nerf de Perfurante 2→1 nos grandões, Deuses sem `spellproof`, Sobrevida tirada de #371/#373, efeitos novos distribuídos (Enfraquecer, Legado, Canalizar, Aura) etc. (ver `docs/proposta-rebalance-efeitos.md`).

## Matriz: original → agora (win% médio)
| Deck | Original | Agora |
|---|---|---|
| Força bruta 24 + 6 Magias | 89% | 79% |
| Tribal Dragão + 6 Magias | 89% | 74% |
| Tribal Dragão | 72% | 44% |
| Força bruta 30 monstros | 71% | 47% |
| Mill | 70% | 47% |
| Caçador de Dragão | 49% | 43% |
| Duelista (Primeiro Golpe natural + equip. Toque Mortífero) | 39% | 20% |
| Controle (Toque Mortífero natural + equip. Primeiro Golpe) | 29% | 68% |
| Ataque Direto (Toons + Mundo Toon) | 18% | 45% |
| Spell lightning | 17% | 57% |
| Reanimar | 6% | 26% |

Faixa: 6–89% → 20–79%.

## O que os testes ensinaram desta vez
- Sem nerfar as Magias de poder, **brute + 6 Magias** e **Dragão + 6 Magias** continuam no topo (74–79%): quem usa Raigeki/Controle Mental com monstro de 4000 ATK é o deck a bater. O que caiu foi a força bruta **pura** (71% → 47%).
- **O equipamento é a alavanca mais forte:** 1 Legendary Sword em um monstro de Toque Mortífero natural já leva o Controle de 29% a ~60–70%. Com 3 equipamentos de Primeiro Golpe o Controle passa de 75% (por isso só 1 + 1).
- **Campo Toon:** o que o viabiliza é Ataque Direto 2 (sem ele 22–44%); Sobrevida no campo faz o deck passar de 80% (forte demais); 600/600 de stat quase não muda.
- **Um deck só de burn + cura não funciona (0–2%)**: as Magias são puxadas junto com os monstros, e Magia sem alvo (início do duelo) é desperdiçada; a cura não mata e o burn (500–1800) não alcança monstros de 4000 HP. As Magias novas de burn/cura valem como complemento do deck de Magias (Spell lightning subiu de 48% para 57% com elas) e não como deck próprio.
- Selo Anti-Magia e as Magias de time mexem pouco no resultado (+5 pontos no Controle); servem mais de variedade.

## Em aberto
- Brute + Magias e Dragão + Magias (74–79%): sem nerfar as Magias, só um teto de stat/orçamento de deck ou mais contrajogo (ex.: equipamento que dá `spellproof`) resolve.
- Controle (68%) está alto e o Duelista (20%) baixo: dá para ajustar quais monstros e quantos equipamentos de keyword existem.
