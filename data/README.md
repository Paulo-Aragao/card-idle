# `data/` — dados do jogo (fonte única)

Tudo que é **número, id, cor, nome ou lista** mora aqui, em JSON. O código (`js/*Data.js`) só guarda o que é função
(fórmulas, textos que usam o valor, sorteios). `js/dataStore.js` carrega estes arquivos uma vez (*top-level await*) e os
módulos re-exportam as mesmas constantes de antes — quem importa `CARD_EFFECTS`, `FIELD_DEFS`, `RELICS`… não muda.

Abra o jogo por HTTP (`python dev-tools/server.py` ou `python -m http.server 8080`); em Node (`sim/`) os arquivos são lidos do disco.
Depois de editar, recarregue com Ctrl+Shift+R (o servidor simples cacheia). Valide com `node sim/duelists_check.mjs`,
`node sim/achievements_check.mjs` e `node sim/keywords_check.mjs`.

| Arquivo | O que tem | Lido por | Como editar |
|---|---|---|---|
| `cards.json` | `metadata` + `cards[]`: as 900 cartas do GBA e as extras (#901 Mundo Toon, campos #935+). Por carta: `tsc_id` (3 dígitos), `tsc_name`, `pixelart_image`, `match_method` (`password`/`name`/`custom`), `sacred_cards` (`card_type`, `monster_type`, `type`=raça, `alignment`, `level`, `atk`, `def`, `deck_cost`), `ygoprodeck` (nome, texto, URLs). | `cardData.js` (`loadCardDatabase`) | `tools/extract_cards.py` (GBA) · `tools/gen_field_art.py` / à mão (custom). Ver AGENTS.md §6. |
| `effects.json` | `{ "id": [ { type, … } ] }` keywords por carta (`piercing`, `fury`, `aura`…). | `effectsData.js` (`CARD_EFFECTS`) | à mão; formatos no topo de `js/effectsData.js`. |
| `gear.json` | `rules` (`mult`, `affinityMult`, `slots` = slots de Equipamento por carta (1)) + `defs` `{ id: {type}\|{element}\|null }` (Equip Spells e sua afinidade). | `gearData.js` | à mão. |
| `fields.json` | `rules` (níveis, pureza, custo de subir), `affixTiers`, `affixes` (valores por qualidade) e `defs` (todos os campos: `kind` classic/type/element, `boost`, `elements`, `atk`/`hp`, `color`, `scene`; Mundo Toon usa `ids`+`label`). | `fieldsData.js`, `tools/gen_field_art.py` | à mão. Campo novo de Tipo/Atributo: adicionar a `defs` e rodar `python tools/gen_field_art.py` + `tools/build_art.py`. |
| `rules.json` | `rules` (sinergia, Sobrevida, prioridade, limite de cópias de Magia, `handLogic`, `handMax`, `directHitLoses`), `limited` (id → cópias máximas), `legacyStars` (só migra saves v10: DP devolvido pelas estrelas/fragmentos antigos), `foil` (`dropRate` por carta que cai, `type` do visual: id em `js/foil.js`). | `rulesData.js` | à mão; as sims em `sim/` medem o efeito. |
| `taxonomy.json` | `elements` (rótulo/ícone/css), `elementOpposed`, `elementBeats` (ciclo), `typesPt` (raça → português), `rarity`, `rarityOrder`, `secretAtk`, `rarityOverride` (id → raridade forçada). | `cardData.js` | à mão. |
| `boosters.json` | `packs` (peso por raridade, custo, garantia) e `pity`. Os boosters só saem hoje como prêmio (`BoosterShop.grantFree`). | `cardData.js` | à mão. |
| `achievements.json` | `collections` (listas de cartas; sub-lista = reimpressões equivalentes) e `achievements` (metas por contador do save) com recompensa. | `achievementsData.js` | à mão + `node sim/achievements_check.mjs`. |
| `rituals.json` | `rules.exodia` (`hold`, `naturalWin`, `naturalParts`, `contract`: `"summon"`/`"win"`/null, `parts`, `bonus`) e `defs`: `{ idDaMagia: { monster, need: {type,n} \| {types,n} \| {element,n} \| {ids}, bonus? } }` (`exodia: true` no Contrato). Os monstros de `defs` viram `ritualOnly`. | `ritualsData.js` | à mão; valide com `node sim/keywords_new_check.mjs` |
| `spells.json` | Magias/Armadilhas novas (#972+): `{ id: { name, rarity, kind, badge, vfx, summary, <valores do kind>, art:{icon,c1,c2} } }` (`burn_pct`, `aoe_dmg`, `burn`, `heal` com `healPct`, `team_buff` com `grants`, `ward`). | `cardData.js` (`classifySpellOrTrap`), `tools/gen_spell_art.py` | à mão; rode `python tools/gen_spell_art.py && python tools/build_art.py` e dê drop em `duelists.json` |
| `relics.json` | `order`, `maxLevel`, `rewards` (desafio → relíquia), `slotKeys`/`slotLabels`, `upgrade` (Fragmentos + DP) e `relics` (nome, ícone, cor, `values` por nível, combo, origem). Os textos `desc()`/`short()` ficam em `relicsData.js` porque usam o valor. | `relicsData.js` | à mão; relíquia nova exige sim (+8–15 pts) e feedback visual/sonoro. |
| `ladder.json` | A escada: `duelists` (slug, nome, tema, ases por nível, campo), `curve` (janela de poder e prêmio d=1..13), `bonusCurve`, `challengeTune` (ajuste fino por `slug:nível`), `levelFirstClear`, `removedDuelists`, `maxLevel`, `levelGap`, `moods`. | `duelistsData.js` | à mão; `challengeTune` vem de `node sim/tune_ladder.mjs --residual`. |
| `duelists.json` | Deck de 30 + campo e **tabela de drop** `[{id, p}]` de cada desafio `slug:nível` e do Torneio Infinito (`inf`). | `cardData.js` (`getDuelistData`, `rollDrops`) | **editor visual** `python dev-tools/server.py` → `/dev-tools/`; proposta inicial com `node dev-tools/generate_duelists.mjs` (sobrescreve edições). |

## Regras de ouro
- Id de carta é sempre **string de 3 dígitos** (`"001"`…`"961"`).
- JSON não aceita comentário nem função: texto com valor (`desc(v)`) fica no `.js`, a tabela de números aqui.
- Mudou um arquivo que o save depende (ids de carta, chaves de desafio)? Mantenha a migração em `js/storage.js` (`SAVE_VERSION`).
- Novo arquivo de dados: crie o JSON, liste o nome em `FILES` de `js/dataStore.js`, exporte pelo módulo `*Data.js` e documente-o nesta tabela.
