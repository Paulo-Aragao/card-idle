# Simulações de duelo e balanceamento

Bateria headless que usa o **motor real** do jogo (`js/battleEngine.js`, `js/cardData.js`, `js/relicsData.js`) em Node, sem DOM e sem alterar nenhuma regra. Cada duelo leva ~0,5 ms.

```powershell
node sim/run-all.mjs           # bateria completa (~15–20 min) → sim/out/RESULTADOS.md
node sim/run-all.mjs --quick   # amostras pequenas (~1 min), só para ver se nada quebrou
```

> Guia passo a passo (checklist, `meta_lab`, variantes, retune da escada, relatórios): [docs/GUIA-TESTES-SIMULACOES.md](../docs/GUIA-TESTES-SIMULACOES.md). Estado do balanceamento: [docs/BALANCE.md](../docs/BALANCE.md).

Scripts avulsos (todos aceitam `--games=N`):

| Script | O que mede |
|---|---|
| `tournament.mjs --tier=end\|late\|mid\|early` | Round-robin de ~47 arquétipos, **todos contra todos incluindo espelhos**, metade dos duelos com cada deck em cada lado da mesa. Ranking, pior confronto, % do tempo com sinergia ativa, matriz do top 10. |
| `experiments.mjs` | Experimentos de uma variável: nº de magias/armadilhas (0→18), tier list de cada magia/armadilha, **valor da tribo** contra decks de tipos variados com o mesmo poder médio (e quanto poder extra empata), valor do Campo, relíquias por deck e nível. |
| `campaign.mjs --players=N --hours=H` | Curva de dificuldade dos 13 duelistas + Torneio Infinito, DP/min de farm, e **jogadores virtuais do zero** (boosters com pity real, `autoBuildDeck`, relíquias) comparando estratégias de fase e de booster. |
| `pvp.mjs` | PvP assíncrono: vantagem do lado "player", abismo entre fases da coleção, ladder Elo com 400 jogadores, meta estável (dinâmica do replicador) e relíquias no PvP. |
| `ladder.mjs --games=N --players=N --hours=H [--quick]` | Escada de desafios (duelistas × níveis): dificuldade monotônica, decks válidos e progressão de jogadores virtuais do zero. |
| `tune_ladder.mjs --iters=N --players=N --eval=N --target=X` | Calibra `BONUS_CURVE` (bônus plano da IA por dificuldade); `--residual` imprime o `challengeTune` para colar em `data/ladder.json`. |
| `power_check.mjs [--games=N] [--quick]` | Calibração do Poder do deck: a razão de poder (rival ÷ você) prevê o win%? |
| `fields.mjs --games=N [--tiers=…] [--only=…]` | Campos novos (1 por Tipo + 1 por Atributo): níveis, pureza e efeito sorteado; eles tornam os tribais meta? |
| `gear.mjs --games=N [--tiers=…] [--only=…]` | Equipamentos de inventário: monstros fracos com bons efeitos ficam viáveis no Meio/Endgame? |
| `variants.mjs --games=N [--only=…]` | A/B de regras: torneio (Endgame e Meio) com cada conjunto de regras e diversidade do meta. |
| `experiments.mjs --games=N` | Experimentos de uma variável (nº de magias, tier list de magias, valor da tribo, Campo, relíquias) contra um gauntlet. |
| `capacity.mjs --games=N --budgets=…` | Experimento histórico de Capacidade de Deck (regra já removida do jogo); mantido para referência. |
| `meta_lab.mjs --v=… --tier=… [--extra] [--only=…]` | Laboratório do rebalance de efeitos: arquétipos × força bruta por fase, com variantes em memória (`meta_variants.mjs`). |
| `report_cards.mjs`, `proposta_efeitos_v2.mjs` | Geram `docs/RELATORIO-CARTAS.md` e `docs/PROPOSTA-EFEITOS-V2.md`. |
| `run-all.mjs [--quick]` | Roda toda a bateria acima e junta os resultados em `sim/out/RESULTADOS.md`. |
| `keywords_check.mjs` | Cenários de borda das keywords `rescue`, `first_strike`, `sturdy` (uma vez) e `piercing`. |
| `duelists_check.mjs` | Valida `data/duelists.json`: decks de 30 (máx. cópias), campos válidos, toda carta com drop, drops coerentes. |
| `achievements_check.mjs` | Valida `js/achievementsData.js` e `data/achievements.json`: ids de carta existentes, pacotes válidos, progresso e sanitização. |
| `offline_check.mjs` | Planilha rápida de DP/min offline por taxa de vitória (fase fácil × difícil). |

## Como funciona

- `lib/load.mjs` troca o `fetch("./cards.json")` do navegador por leitura de arquivo e chama o `loadCardDatabase()` real.
- `lib/duel.mjs` monta os dois lados com o próprio `startMatch` e troca o lado inimigo, para duelar dois decks quaisquer (o motor só conhece "jogador × fase"). Contra a campanha usa a fase real (`{ wave: N }`, com o bônus do Torneio Infinito).
- `lib/decks.mjs` monta os arquétipos respeitando as regras (30 cartas, máx. 3 cópias, Campo fora dos 30). O `tier` limita a raridade para simular a fase da coleção: `early` N+R, `mid` até SR, `late` até UR, `end` tudo.
- `lib/budget.mjs` monta decks com orçamento de custo (usado pelo `capacity.mjs`); `lib/ladderPlayer.mjs` é o jogador virtual da escada (boosters com pity, Montar, relíquias, derrota custa DP); `lib/meta.mjs` tem a dinâmica do replicador e a diversidade; `lib/util.mjs` tem utilitários de E/S (grava em `sim/out/`).
- Tudo é determinístico (sementes fixas): rodar de novo dá os mesmos números.

## Ao mudar regras ou cartas

Rode `node sim/run-all.mjs` e compare `sim/out/RESULTADOS.md` com a versão anterior. A análise com as conclusões fica em `sim/RELATORIO-SIMULACOES.md`.
