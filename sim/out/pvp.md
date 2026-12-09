## PvP assíncrono — vantagem de quem está no lado "player"

No motor, o lado "player" preenche as zonas e conjura magias antes, e vence a destruição mútua do último monstro. Num PvP assíncrono o atacante ocuparia esse lado. Abaixo, cada deck contra si mesmo (espelho) e contra decks parecidos, 300 duelos: win% do lado "player".

| Deck (espelho) | Win% do lado player |
| --- | --- |
| Força bruta 30 monstros | 53.0% |
| Força bruta 24M+6Mg | 47.7% |
| Força bruta 15M+15Mg | 40.3% |
| Força bruta 18M+12Arm | 51.3% |
| Tribal Dragão | 49.3% |
| Tribal Guerreiro | 47.7% |
| Sobrevida | 56.0% |
| Valquírias | 46.7% |
| Crystal Beasts | 49.3% |
| Deck inicial | 54.0% |
| Mill (Ataque Direto/Perfurante) | 52.3% |
| Arco-íris (7 elementos) | 46.3% |
| **Média dos espelhos** | **49.5%** |

Em confrontos equilibrados (35–65%) entre decks diferentes, trocar de lado muda o resultado em **8.3%** em média (4 confrontos).

## PvP — abismo entre fases da coleção

8 arquétipos montados com 4 limites de raridade (+ Valquírias, Crystal Beasts e o deck inicial), todos contra todos, 150 duelos por confronto. Win% da fase da linha contra a fase da coluna (média dos arquétipos).

| Fase | Deck inicial | Início (N+R) | Meio (até SR) | Fim (até UR) | Endgame (tudo) |
| --- | --- | --- | --- | --- | --- |
| Deck inicial | 50% | 0% | 0% | 0% | 0% |
| Início (N+R) | 100% | 50% | 19% | 4% | 6% |
| Meio (até SR) | 100% | 81% | 50% | 12% | 14% |
| Fim (até UR) | 100% | 96% | 88% | 50% | 31% |
| Endgame (tudo) | 100% | 94% | 86% | 69% | 50% |

**Melhor deck de cada fase contra a fase seguinte** (dá para "subir" com sinergia?)

| Fase | Melhor deck | Win% médio contra a fase seguinte | Melhor confronto |
| --- | --- | --- | --- |
| Início (N+R) | Tribal Guerreiro [Início] | 30.3% | 100% vs Sobrevida [Meio] |
| Meio (até SR) | Tribal Demônio [Meio] | 22.2% | 100% vs Mill (Ataque Direto/Perfurante) [Fim] |
| Fim (até UR) | Tribal Dragão [Fim] | 39.8% | 100% vs Sobrevida [Endgame] |

## PvP — ladder Elo simulada

400 jogadores (10% deck inicial, 30% N+R, 30% até SR, 20% até UR, 10% endgame), 60.000 ataques assíncronos com matchmaking entre os 10 Elos mais próximos, K=24. Resultados sorteados da matriz real de confrontos acima.

| Fase da coleção | Jogadores | Elo médio | Elo mín. | Elo máx. |
| --- | --- | --- | --- | --- |
| Deck inicial | 30 | 607 | 431 | 698 |
| Início (N+R) | 121 | 872 | 705 | 1.011 |
| Meio (até SR) | 131 | 1.016 | 722 | 1.177 |
| Fim (até UR) | 70 | 1.188 | 905 | 1.331 |
| Endgame (tudo) | 48 | 1.250 | 793 | 1.582 |

**Top 40 da ladder:** Mill (Ataque Direto/Perfurante) [Endgame] ×7, Tribal Dragão [Fim] ×7, Força bruta 24M+6Mg [Endgame] ×5, Arco-íris (7 elementos) [Endgame] ×5, Força bruta 30 monstros [Endgame] ×4, Tribal Dragão [Endgame] ×4, Tribal Guerreiro [Fim] ×2, Arco-íris (7 elementos) [Fim] ×2, Força bruta 24M+6Mg [Fim] ×2, Tribal Guerreiro [Endgame] ×1, Força bruta 30 monstros [Fim] ×1.

| Fase | Arquétipo com maior Elo | Arquétipo com menor Elo |
| --- | --- | --- |
| Início (N+R) | Tribal Guerreiro [Início] (967) | Mill (Ataque Direto/Perfurante) [Início] (748) |
| Meio (até SR) | Tribal Dragão [Meio] (1.130) | Sobrevida [Meio] (748) |
| Fim (até UR) | Tribal Dragão [Fim] (1.306) | Mill (Ataque Direto/Perfurante) [Fim] (921) |
| Endgame (tudo) | Força bruta 24M+6Mg [Endgame] (1.526) | Crystal Beasts (823) |

## PvP — meta estável do Endgame

Dinâmica do replicador sobre a matriz do torneio Endgame (47 decks): jogadores trocam para os decks que estão vencendo até o meta parar de mudar. Decks que sobrevivem com mais de 1% do meta:

| Deck | Fatia do meta |
| --- | --- |
| Força bruta 15M+15Mg | 100.0% |

⚠️ O meta converge para quase um deck só: não há ciclo pedra-papel-tesoura forte o bastante.

## PvP — relíquias

Deck Endgame 18M+12Mg contra 5 decks Endgame **sem** relíquias. Base sem relíquias: 68.3%.

| Trio (Nv3) | Win% | Ganho |
| --- | --- | --- |
| 👁️ Olho + ⭕ Anel + 🗝️ Chave | 89.1% | +20.8 pts |
| 👁️ Olho + ⚖️ Balança + 🗝️ Chave | 88.1% | +19.9 pts |
| 👁️ Olho + 🪄 Cetro + 🗝️ Chave | 87.3% | +19.1 pts |
| 🔺 Enigma + 👁️ Olho + 🗝️ Chave | 86.7% | +18.4 pts |
| 👁️ Olho + ⭕ Anel + ⚖️ Balança | 86.5% | +18.3 pts |
| 👁️ Olho + 🗝️ Chave + 📿 Colar | 85.9% | +17.6 pts |
| 🔺 Enigma + ⚖️ Balança + 📿 Colar | 71.9% | +3.6 pts |
| 🪄 Cetro + ⚖️ Balança + 📿 Colar | 71.5% | +3.2 pts |
| 🔺 Enigma + 🪄 Cetro + 📿 Colar | 70.8% | +2.5 pts |

No espelho (mesmo deck), quem tem o melhor trio Nv3 vence **75.8%**.
