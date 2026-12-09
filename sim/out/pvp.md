## PvP assíncrono — vantagem de quem está no lado "player"

No motor, o lado "player" preenche as zonas e conjura magias antes, e vence a destruição mútua do último monstro. Num PvP assíncrono o atacante ocuparia esse lado. Abaixo, cada deck contra si mesmo (espelho) e contra decks parecidos, 300 duelos: win% do lado "player".

| Deck (espelho) | Win% do lado player |
| --- | --- |
| Força bruta 30 monstros | 53.0% |
| Força bruta 24M+6Mg | 34.7% |
| Força bruta 15M+15Mg | 16.3% |
| Força bruta 18M+12Arm | 49.7% |
| Tribal Dragão | 49.3% |
| Tribal Guerreiro | 53.0% |
| Sobrevida | 67.0% |
| Valquírias | 54.7% |
| Crystal Beasts | 48.7% |
| Deck inicial | 52.3% |
| Mill (Ataque Direto/Perfurante) | 61.3% |
| Arco-íris (7 elementos) | 49.3% |
| **Média dos espelhos** | **49.1%** |

Em confrontos equilibrados (35–65%) entre decks diferentes, trocar de lado muda o resultado em **5.1%** em média (5 confrontos).

## PvP — abismo entre fases da coleção

8 arquétipos montados com 4 limites de raridade (+ Valquírias, Crystal Beasts e o deck inicial), todos contra todos, 150 duelos por confronto. Win% da fase da linha contra a fase da coluna (média dos arquétipos).

| Fase | Deck inicial | Início (N+R) | Meio (até SR) | Fim (até UR) | Endgame (tudo) |
| --- | --- | --- | --- | --- | --- |
| Deck inicial | 50% | 1% | 0% | 0% | 0% |
| Início (N+R) | 100% | 50% | 16% | 9% | 9% |
| Meio (até SR) | 100% | 84% | 50% | 16% | 19% |
| Fim (até UR) | 100% | 91% | 84% | 50% | 32% |
| Endgame (tudo) | 100% | 91% | 81% | 68% | 50% |

**Melhor deck de cada fase contra a fase seguinte** (dá para "subir" com sinergia?)

| Fase | Melhor deck | Win% médio contra a fase seguinte | Melhor confronto |
| --- | --- | --- | --- |
| Início (N+R) | Sobrevida [Início] | 83.8% | 100% vs Força bruta 30 monstros [Meio] |
| Meio (até SR) | Sobrevida [Meio] | 62.1% | 100% vs Força bruta 30 monstros [Fim] |
| Fim (até UR) | Força bruta 24M+6Mg [Fim] | 39.1% | 100% vs Crystal Beasts |

## PvP — ladder Elo simulada

400 jogadores (10% deck inicial, 30% N+R, 30% até SR, 20% até UR, 10% endgame), 60.000 ataques assíncronos com matchmaking entre os 10 Elos mais próximos, K=24. Resultados sorteados da matriz real de confrontos acima.

| Fase da coleção | Jogadores | Elo médio | Elo mín. | Elo máx. |
| --- | --- | --- | --- | --- |
| Deck inicial | 30 | 605 | 496 | 687 |
| Início (N+R) | 121 | 888 | 698 | 1.249 |
| Meio (até SR) | 131 | 1.019 | 818 | 1.253 |
| Fim (até UR) | 70 | 1.168 | 903 | 1.322 |
| Endgame (tudo) | 48 | 1.234 | 795 | 1.581 |

**Top 40 da ladder:** Arco-íris (7 elementos) [Fim] ×8, Mill (Ataque Direto/Perfurante) [Endgame] ×7, Força bruta 24M+6Mg [Fim] ×6, Força bruta 24M+6Mg [Endgame] ×5, Arco-íris (7 elementos) [Endgame] ×5, Força bruta 30 monstros [Endgame] ×4, Tribal Dragão [Endgame] ×4, Tribal Guerreiro [Endgame] ×1.

| Fase | Arquétipo com maior Elo | Arquétipo com menor Elo |
| --- | --- | --- |
| Início (N+R) | Sobrevida [Início] (1.212) | Mill (Ataque Direto/Perfurante) [Início] (721) |
| Meio (até SR) | Sobrevida [Meio] (1.199) | Mill (Ataque Direto/Perfurante) [Meio] (860) |
| Fim (até UR) | Força bruta 24M+6Mg [Fim] (1.299) | Mill (Ataque Direto/Perfurante) [Fim] (940) |
| Endgame (tudo) | Força bruta 24M+6Mg [Endgame] (1.523) | Crystal Beasts (819) |

## PvP — meta estável do Endgame

Dinâmica do replicador sobre a matriz do torneio Endgame (47 decks): jogadores trocam para os decks que estão vencendo até o meta parar de mudar. Decks que sobrevivem com mais de 1% do meta:

| Deck | Fatia do meta |
| --- | --- |
| Força bruta 15M+15Mg | 100.0% |

⚠️ O meta converge para quase um deck só: não há ciclo pedra-papel-tesoura forte o bastante.

## PvP — relíquias

Deck Endgame 18M+12Mg contra 5 decks Endgame **sem** relíquias. Base sem relíquias: 72.0%.

| Trio (Nv3) | Win% | Ganho |
| --- | --- | --- |
| 👁️ Olho + ⭕ Anel + 🗝️ Chave | 90.8% | +18.8 pts |
| 🔺 Enigma + 👁️ Olho + ⭕ Anel | 89.6% | +17.6 pts |
| 👁️ Olho + ⭕ Anel + 🪄 Cetro | 89.6% | +17.6 pts |
| 👁️ Olho + ⭕ Anel + ⚖️ Balança | 89.3% | +17.3 pts |
| 👁️ Olho + ⚖️ Balança + 🗝️ Chave | 89.2% | +17.2 pts |
| 👁️ Olho + ⭕ Anel + 📿 Colar | 88.8% | +16.8 pts |
| ⭕ Anel + 🪄 Cetro + 📿 Colar | 75.5% | +3.5 pts |
| 🔺 Enigma + ⭕ Anel + 📿 Colar | 75.1% | +3.1 pts |
| 🔺 Enigma + 🪄 Cetro + 📿 Colar | 72.9% | +0.9 pts |

No espelho (mesmo deck), quem tem o melhor trio Nv3 vence **74.3%**.
