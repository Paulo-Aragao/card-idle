# Simulações de duelo e balanceamento

Bateria headless que usa o **motor real** do jogo (`js/battleEngine.js`, `js/cardData.js`, `js/relicsData.js`) em Node, sem DOM e sem alterar nenhuma regra. Cada duelo leva ~0,5 ms.

```powershell
node sim/run-all.mjs           # bateria completa (~15–20 min) → sim/out/RESULTADOS.md
node sim/run-all.mjs --quick   # amostras pequenas (~1 min), só para ver se nada quebrou
```

Scripts avulsos (todos aceitam `--games=N`):

| Script | O que mede |
|---|---|
| `tournament.mjs --tier=end\|late\|mid\|early` | Round-robin de ~47 arquétipos, **todos contra todos incluindo espelhos**, metade dos duelos com cada deck em cada lado da mesa. Ranking, pior confronto, % do tempo com sinergia ativa, matriz do top 10. |
| `experiments.mjs` | Experimentos de uma variável: nº de magias/armadilhas (0→18), tier list de cada magia/armadilha, **valor da tribo** contra decks de tipos variados com o mesmo poder médio (e quanto poder extra empata), valor do Campo, relíquias por deck e nível. |
| `campaign.mjs --players=N --hours=H` | Curva de dificuldade dos 13 duelistas + Torneio Infinito, DP/min de farm, e **jogadores virtuais do zero** (boosters com pity real, `autoBuildDeck`, relíquias) comparando estratégias de fase e de booster. |
| `pvp.mjs` | PvP assíncrono: vantagem do lado "player", abismo entre fases da coleção, ladder Elo com 400 jogadores, meta estável (dinâmica do replicador) e relíquias no PvP. |

## Como funciona

- `lib/load.mjs` troca o `fetch("./cards.json")` do navegador por leitura de arquivo e chama o `loadCardDatabase()` real.
- `lib/duel.mjs` monta os dois lados com o próprio `startMatch` e troca o lado inimigo, para duelar dois decks quaisquer (o motor só conhece "jogador × fase"). Contra a campanha usa a fase real (`{ wave: N }`, com o bônus do Torneio Infinito).
- `lib/decks.mjs` monta os arquétipos respeitando as regras (30 cartas, máx. 3 cópias, Campo fora dos 30). O `tier` limita a raridade para simular a fase da coleção: `early` N+R, `mid` até SR, `late` até UR, `end` tudo.
- Tudo é determinístico (sementes fixas): rodar de novo dá os mesmos números.

## Ao mudar regras ou cartas

Rode `node sim/run-all.mjs` e compare `sim/out/RESULTADOS.md` com a versão anterior. A análise com as conclusões fica em `sim/RELATORIO-SIMULACOES.md`.
