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
| Mão e derrota | **Mão persistente** (limite 6): preenchedores (Ritual pronto > Controle Mental > Reborn) ocupam vaga vazia; o resto espera o momento certo (`spellWorth`); Armadilhas saem da mão. **Perder = zona vazia levando ataque**; deck vazio não perde sozinho (decisão do criador, estilo Digimon TCG). |
| Rituais | Magias de Ritual invocam **monstros Ritual** (borda azul, só do duelo, fora de deck/coleção/drops/booster), pagando o **Cemitério** (banido). Os 24 do GBA + Blue-Eyes Ultimate Dragon + Five-Headed Dragon são só-ritual. Detalhes: `docs/PROPOSTA-RITUAIS-E-MAO.md` e GDD 4.1. |
| Exodia | Peças presas na mão; Contrato do Proibido (#982, SEC) bane as 5 e invoca Exodia 5000/5000 imune a Magia. Vitória direta descartada por dados. |
| Equipamentos | Todos de inventário (as 11 Equip de deck entraram em `data/gear.json`). |
| Jinzo | Só Anula Armadilhas (também o Jinzo #7); nenhum Ataque Direto. |

## 3. Estado atual (win% médio no `meta_lab`, 60 duelos por confronto, roster base de 11 decks)
Depois de Rituais jogáveis, mão persistente, golpe sem defesa e equipamentos 100% de inventário (monstros Ritual saíram do pool dos decks de força bruta):

| Deck | Late | End |
|---|---:|---:|
| Força bruta 24 + 6 Magias | 69 | 73 |
| Força bruta 30 monstros | 53 | 63 |
| Controle (Toque Mortífero + equip.) | 68 | 70 |
| Caçador | 41 | 64 |
| Dragão tribal + 6 Magias | 74 | 60 |
| Ataque Direto (Toons) | 52 | 45 |
| Spell lightning (Canalizar) | 52 | 46 |
| Mill | 38 | 47 |
| Duelista (Primeiro Golpe + equip.) | 34 | 24 |
| Reanimar | 15 | 11 |

Escada de desafios (`ladder --quick`): 0 erros, **18 inversões**, 73/170 desafios na faixa 60–80% (curva recalibrada em `data/ladder.json`).

### Decks de Ritual e Exodia (`--extra`, roster de 17 decks; ver `ritualRoster` em `sim/meta_effects.mjs`)
| Deck | Late | End |
|---|---:|---:|
| Ritual Guardiões do Portão (Sanga/Kazejin/Suijin + #667) | 75 | 59 |
| Ritual Magos | 73 | 63 |
| Ritual Guerreiros | 68 | 38 |
| Ritual Dragões (#981 Cinco Cabeças, #675, #680…) | 60 | 59 |
| Exodia (contrato: invoca +4000) | 30 (sem o contrato SEC) | 65 |
| Ritual Zumbis / Reanimar | 14 / 9 | 12 / 8 |

**Exodia — variantes testadas** (end, média contra o roster; `--v=`): peças normais (EX0) **52** · contrato invoca +4000 com 5 peças (EXS, **padrão**) **65** · com 4 peças (EXS4) 67 · contrato vence com 5 peças (EXW) **89** · com 4 (EXW4) 93 · 5 peças na mão vencem (EXN) **90** · 4 peças (EXN4) 96. Vitória instantânea é inviável: o deck vira o duelo inteiro e a peça presa na mão faz comprar mais (cavar). Padrão: **invocar** Exodia (5000/5000, imune a Magia).

**A/B das regras novas** (roster `--extra`, 40 duelos): mão persistente e golpe sem defesa mudam pouco (±3 pontos) em quase tudo; o único deck afetado é o de Magias (spell lightning 50→38 no end), porque as Magias esperam o momento certo em vez de saírem na hora. Reanimar não melhora com ritual de Zumbi (+1500 ou +2500 de bônus não mudou nada: o corpo Zumbi é fraco demais).

## 4. Achados que guiam o design
- **Resgate tribal** funciona como reforço (+0 a +20 pontos no deck tribal que o usa), sem quebrar o meta.
- **Reflexo** é um counter parcial da força bruta (um deck de Reflexo vence o 2º bruto por ~64%).
- **Decks de uma keyword só** (Fúria, Legado, Poder Sombrio, Dreno, Enfraquecer) ficam em 1–37%: o gargalo é o **corpo** (1600–2800 de ATK contra 3500+ dos brutos), **não o valor** da keyword (dobrar os números não mudou nada). Alavancas reais: keyword em corpos SR/UR mais fortes, ou combinar com Magias/Equipamentos.
- **Duelista** e **Reanimar** seguem fracos no late/end (o pool de Primeiro Golpe de Trevas é fraco; o Resgate agora só revive o mesmo Tipo).
- Toda mudança em UR/SEC (os corpos fortes) mexe direto na força bruta, porque o deck bruto é "os mais fortes".

## 5. Em aberto (ver GDD §12)
Rituais jogáveis e mão persistente já estão implementados (§2/§3, [PROPOSTA-RITUAIS-E-MAO.md](PROPOSTA-RITUAIS-E-MAO.md)). Em aberto: calibrar as condições/bônus de cada Ritual (late: Guardiões 75, Magos 73, Guerreiros 68 estão no topo; end: Guerreiros 38), outras Magias a conversar; Duelista e Reanimar fracos; corpos fortes para Fúria/Dreno/Legado/Poder Sombrio.
