# Guia de testes e simulações

Tudo roda em Node (sem build) contra o **motor real** (`js/battleEngine.js`). Rodar a partir da raiz do repositório. Depois de qualquer rodada de sims: `git checkout sim/out` (saídas geradas poluem o diff). Visão geral dos scripts: [sim/README.md](../sim/README.md). Resumo do balanço: [BALANCE.md](BALANCE.md).

## 1. Checklist obrigatório (antes de concluir qualquer mudança)
```powershell
Get-ChildItem js\*.js | ForEach-Object { node --check $_.FullName }
node sim/keywords_check.mjs        # bordas: rescue, first_strike, sturdy, piercing
node sim/keywords_new_check.mjs    # keywords novas, Magias novas, standby, gear/afinidade, Resgate por Tipo, Poder Sombrio por elemento
node sim/instances_check.mjs       # cópias únicas / migração de save
node sim/achievements_check.mjs
node sim/offline_check.mjs
node sim/duelists_check.mjs        # decks de 30, cópias, drops (toda carta precisa de um drop)
node sim/ladder.mjs --quick        # escada: 0 erros, maxSteps < 3000
```
Também: todo `getElementById` de `js/*.js` existe em `index.html`.

## 2. Laboratório de balanceamento (`meta_lab`)
Mede cada arquétipo de deck contra os outros e contra os decks de força bruta, por **fase da coleção** (`--tier`): `early` (N+R), `mid` (até SR), `late` (até UR), `end` (tudo).
```powershell
node sim/meta_lab.mjs --v=base --tier=end --games=100
node sim/meta_lab.mjs --v=base --tier=late --games=50 --extra          # + tribais com/sem Resgate e um deck por keyword
node sim/meta_lab.mjs --v=base --tier=end --games=80 --extra --only=control,fury,reflect,brute_30m_0s_0t
```
- Saída: `méd` = win% médio contra o roster; "vs brutes" = contra cada deck de força bruta/tribal.
- **Variantes** (`sim/meta_variants.mjs`): overlay **em memória** (nada é gravado em `data/`) de efeitos (`effects`), Magias (`spells`), concessões de equipamento (`grants`) e campo Toon. Use `--v=NOME` (ex.: `NOGG`, `NOUR`, `K1`) para testar "e se" antes de editar o JSON; `null` num efeito remove a keyword.
- **Regras e Rituais em variantes:** `rules` (sobrescreve `data/rules.json`: ex.: `OLD` = standby + deck vazio perde, `HAND` = só a mão), `exodia` (`hold`, `naturalWin`, `naturalParts`, `contract`, `parts`, `bonus`: `EX0`, `EXS`, `EXS4`, `EXW`, `EXN`…), `ritualBonus`/`ritualBonusAll` (bônus de ATK/HP do monstro Ritual por Magia: `RZ1`, `RA5`…). Os decks de Ritual/Exodia (`rit_dragon`, `rit_gate`, `rit_warrior`, `rit_spell`, `rit_zombie`, `exodia`) estão em `ritualRoster` e entram com `--extra`. Compare com `--only=` mantendo a mesma lista de oponentes.
- **Cuidado:** os decks do laboratório vêm de `DeckLab.pool()`; monstro `ritualOnly` precisa ficar de fora (já filtrado em `sim/lib/decks.mjs`), senão os decks de força bruta ganham Gate Guardian/Five-Headed de graça.
- **Roster** (`sim/meta_effects.mjs`): `roster()` (11 decks base) e `extraRoster()` (`--extra`). Ao mudar uma keyword, confira se o arquétipo que a usa ainda monta um deck válido (Reanimar e Controle já quebraram por isso).
- Armadilha conhecida: a média de um deck depende dos outros decks do roster. Compare sempre **a mesma lista de decks** antes/depois e use ≥60 duelos por confronto (20 é só ruído).
- Isolar causa: crie uma variante que remove só a mudança suspeita (foi assim que achamos que a Sobrevida dos Guardiões inflava o bruto).

## 3. Escada de desafios e curva de dificuldade
Quando mudar cartas, decks ou efeitos dos rivais:
```powershell
node sim/tune_ladder.mjs              # imprime BONUS_CURVE -> data/ladder.json "bonusCurve"
node sim/tune_ladder.mjs --residual   # imprime CHALLENGE_TUNE -> data/ladder.json "challengeTune"
node sim/ladder.mjs --quick           # confere: inversões, faixa 60–80%, erros, maxSteps
```
Os JSON devem ser regravados com `indent=2` e quebra LF (como o arquivo atual). Métricas-alvo: 0 erros, poucas inversões, o máximo de desafios na faixa 60–80%.

## 4. Outras simulações
| Script | Para quê |
|---|---|
| `run-all.mjs [--quick]` | bateria completa → `sim/out/RESULTADOS.md` (15–20 min); `--quick` ≈ 1 min |
| `tournament.mjs --tier=…` | round-robin de ~47 arquétipos |
| `experiments.mjs`, `variants.mjs` | A/B de regras e de nº de Magias, valor da tribo |
| `fields.mjs`, `gear.mjs` | Campos (nível/pureza/efeito) e Equipamentos |
| `power_check.mjs` | o Poder do deck prevê o win%? |
| `campaign.mjs`, `pvp.mjs` | progressão e PvP (legado) |

## 5. Relatórios e documentos gerados
```powershell
python tools/report_images.py                        # amplia art/NNN.png 3x -> docs/relatorio-cartas/img/
node sim/report_cards.mjs --stats=<pasta>             # docs/RELATORIO-CARTAS.md (pasta com gd_early|mid|late|end.txt = saídas do meta_lab)
node sim/proposta_efeitos_v2.mjs                      # PROPOSTA-EFEITOS-V2 (só para regenerar uma proposta ANTES de aplicar; depois de aplicada, "antes" = "depois")
```

## 6. Editor de cartas (`dev-tools/cards.html`)
`python dev-tools/server.py 8091` e abra `/dev-tools/cards.html`. Cria/edita monstros, Magias, Armadilhas e Equipamentos (efeitos, atributos, raridade, drops, arte). O botão **Validar** roda `duelists_check`, `keywords_new_check` e `keywords_check`. Grava com backup em `data/backups/` (gitignored) mantendo o formato dos JSON.

## 7. Receita para um ciclo de rebalance
1. Escrever a proposta (ou uma variante em `meta_variants.mjs`) e medir com `meta_lab` em `late` e `end`.
2. Aplicar nos JSON de `data/` (ou pelo editor de cartas) e remover o que ficou órfão (decks, drops, conquistas).
3. Rodar o checklist do §1.
4. Re-medir (`meta_lab`) e comparar com o ORIGINAL (`48c0aac`) e com a rodada anterior.
5. Retunar a escada (§3).
6. Atualizar `docs/resultado-rebalance-efeitos.md`, `docs/BALANCE.md`, regenerar o relatório (§5), commitar.
