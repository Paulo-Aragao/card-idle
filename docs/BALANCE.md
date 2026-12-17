# Balanceamento — resumo das decisões e do estado atual

Documento de referência do balanceamento de **cartas, efeitos e Magias** (rebalance de efeitos, rodadas 1–6). Como rodar os testes: [GUIA-TESTES-SIMULACOES.md](GUIA-TESTES-SIMULACOES.md). Catálogo completo de cartas (com imagens): [RELATORIO-CARTAS.md](RELATORIO-CARTAS.md). Histórico detalhado por rodada: [resultado-rebalance-efeitos.md](resultado-rebalance-efeitos.md). Proposta mais recente de monstros: [PROPOSTA-EFEITOS-V2.md](PROPOSTA-EFEITOS-V2.md).

Referência de comparação: commit `48c0aac` = jogo ORIGINAL, antes de qualquer rebalance de efeitos.

## 1. Objetivo
Evitar que a **força bruta** (os monstros de maior ATK) seja sempre a melhor estratégia, dando espaço a decks de efeito (Controle, Ataque Direto, Caçador, tribais com Resgate, Reflexo…) **sem** criar combo quebrado. Ordem de importância dada pelo criador: **late/end game primeiro**; no early/mid a rotação de decks é rápida e a força bruta ser a melhor é aceitável.

## 2. Decisões fechadas (não reverter sem conversar)
| Tema | Decisão |
|---|---|
| Primeiro Golpe + Toque Mortífero | **Nunca na mesma carta** naturalmente. O combo vem de **Equipamento com afinidade**: #301 Legendary Sword (Guerreiro) dá Primeiro Golpe; #302 Sword of Dark Destruction (Trevas) dá Toque Mortífero (`data/gear.json` → `grants`). Sem afinidade, o equipamento não concede a keyword. |
| Magias de poder clássicas | **Inalteradas** (Raigeki, Dark Hole, Controle Mental…). Foram criadas 9 Magias/Armadilhas novas (#972–#980: burn, cura, `team_buff`, `ward`…) em vez de nerfar as antigas. |
| Standby de Magia | Magia/Armadilha/Ritual comprada com zona vazia vai para a **mão** e só é usada com as **3 zonas ocupadas** (ou deck vazio). **Isentas:** Controle Mental e Monster Reborn (precisam de zona vazia). Rituais continuam em standby. |
| Canalizar | `pct: 15` (juros de 15% do ATK/HP atuais por Magia). Valores maiores explodiam com o standby. |
| Mundo Toon (#901) | +1000/+1000 aos Toons e Ataque Direto 1 (Toons não têm mais Ataque Direto 2). |
| Deuses Egípcios (#832–#834) | **1 cópia por deck** e `spellproof` (Controle Mental não os rouba). |
| Removidos do jogo | Blue-Eyes Ultimate Dragon (#380/#866), F.G.D. (#889), Dragon Master Knight (#890). Folhas em `archive/removed_cards/`. |
| Guardiões do Portão | Sanga (#371), Kazejin (#372) e Suijin (#373) têm Sobrevida. **Gate Guardian (#374) não tem** e pode ter 3 cópias (com Sobrevida + 3 cópias a força bruta passava de 79%). |
| Resgate | Sempre de um **Tipo** (nunca `Any`): keyword de deck tribal. ~64 cartas, `hp` 50 (Fada 60). |
| Poder Sombrio / Caçador | Genéricos por **Tipo ou Elemento** (`grave_power.filterType|filterElement`, `slayer.targetType|targetElement`). |
| Enfraquecer | Presente em SR/UR (SR 15%, UR 20% golpe ou 25–30% morte). |
| Raridade dos Equipamentos/Campo | **SEC:** Megamorph #657, Axe of Despair #304, 7 Completed #900. **UR:** Horn of the Unicorn #314, Metalmorph #658, Legendary Sword #301, Sword of Dark Destruction #302, Mundo Toon #901. **Super Rara:** todas as outras Equip (`rarityOverride` em `data/taxonomy.json`). Efeito: no tier `mid` os equipamentos de combo (#301/#302) deixam de existir (Controle/Duelista ~21% no mid); late/end não mudam. |
| Jinzo | Só Anula Armadilhas (também o Jinzo #7); nenhum Ataque Direto. |

## 3. Estado atual (win% médio no `meta_lab`, 60–80 duelos por confronto)
| Deck | Original late/end | Agora late | Agora end |
|---|---|---:|---:|
| Força bruta 24 + 6 Magias | 89–90 | 71 | 71 |
| Força bruta 30 monstros | — | 62 | 71 |
| Controle (Toque Mortífero + equip.) | ~10 | 70 | 69 |
| Caçador | — | 52 | 62 |
| Dragão tribal + 6 Magias | — | 62 | 55 |
| Ataque Direto (Toons) | 22–25 | 46 | 44 |
| Duelista (Primeiro Golpe + equip.) | 37–40 | 29 | 22 |
| Reanimar | — | 18 | 13 |

Escada de desafios (`ladder --quick`): 0 erros, ~26 inversões, 58/170 desafios na faixa 60–80% de vitória. A curva (`data/ladder.json`) é recalibrada a cada mudança de cartas.

## 4. Achados que guiam o design
- **Resgate tribal** funciona como reforço (+0 a +20 pontos no deck tribal que o usa), sem quebrar o meta.
- **Reflexo** é um counter parcial da força bruta (um deck de Reflexo vence o 2º bruto por ~64%).
- **Decks de uma keyword só** (Fúria, Legado, Poder Sombrio, Dreno, Enfraquecer) ficam em 1–37%: o gargalo é o **corpo** (1600–2800 de ATK contra 3500+ dos brutos), **não o valor** da keyword (dobrar os números não mudou nada). Alavancas reais: keyword em corpos SR/UR mais fortes, ou combinar com Magias/Equipamentos.
- **Duelista** e **Reanimar** seguem fracos no late/end (o pool de Primeiro Golpe de Trevas é fraco; o Resgate agora só revive o mesmo Tipo).
- Toda mudança em UR/SEC (os corpos fortes) mexe direto na força bruta, porque o deck bruto é "os mais fortes".

## 5. Em aberto (ver GDD §12)
Conversar sobre **Magias** — proposta de Rituais jogáveis + mão persistente em [PROPOSTA-RITUAIS-E-MAO.md](PROPOSTA-RITUAIS-E-MAO.md) (hoje os 25 Rituais são uma única carta repetida: +400/+400); Duelista e Reanimar fracos; corpos fortes para Fúria/Dreno/Legado/Poder Sombrio.
