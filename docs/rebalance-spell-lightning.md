# Rebalance: Spell Lightning (deck de Magias + Canalizar) e contrajogo à força bruta

Briefing: `docs/briefing-rebalance-efeitos.md`. Lido junto: `AGENTS.md` (§3.2–3.4), `GDD.md` (§4, §5), `js/effectsData.js`, `data/effects.json`, `data/cards.json`, `js/cardData.js` (`classifySpellOrTrap`, `computeRarity`), `js/battleEngine.js` (`castSpell`, `channelSpell`, `mind_control`, `stepDraw`), `js/rulesData.js` (`maxCopies`), `sim/RELATORIO-SIMULACOES.md` §2 e §2.7.

Nada foi simulado aqui. Os números de win% são do relatório antigo (regras anteriores). As estimativas de canalização são aritmética, não medição. Tudo que depende de sim está marcado como **a medir**.

---

## 1. Diagnóstico

1. **Força bruta vence por poder, não por efeito.** Os 45 monstros de maior poder (ATK+HP) são Dragões, Deuses, Legends e Secrets sem efeito relevante. Os 5 maiores (Five-Headed 5000/5000, Dragon Master Knight 5000/5000, Blue-Eyes Ultimate 4500/3800 ×2, Obelisk/Slifer/Ra 4000/4000) têm no máximo `piercing 2` ou `spellproof`. Nada no meta os desafia além de mais ATK.
2. **Magia é "tier D" hoje, por construção.** O relatório mediu que, no Início e no Meio, cada não-monstro piora o deck (0 Magias é o ótimo; 12 Magias dão 35,4% no Meio contra 54,7% com 0). Só no Endgame, com as UR (Raigeki, Change of Heart, Brain Control, Pot of Greed), o deck de Magias passa a valer. A Magia não tem payoff que cresça com o uso.
3. **O payoff de Magia já existe, mas está quase sem uso.** O keyword `channel` (cada Magia/Armadilha usada dá +X/+Y permanentes aos monstros vivos do lado) está em só 5 cartas (035, 865, 721, 428, 016), e as duas Dark Magician são as únicas de peso. Não existe nenhum Mago "comum" que escale com magias.
4. **Sem o motor de escala, Spell Lightning não existe.** O deck precisa de: (a) Magias que sejam boas por si (aoe_dmg, mind_control, Pot/mill), (b) carregadores de `channel` que sejam Spellcaster (75 monstros, 20 com efeito), (c) contrajogo que tire os grandões (`mind_control` rouba o mais forte, `weaken` corrói ATK, `slayer` Dragon, `spellproof` só em 5 cartas).
5. **Toons não têm direct_strike.** Só 872 tem. Briefing manda Toon sempre com a keyword; faltam 381, 728, 729, 767.

Consequência de design: o deck de Magias tem que valer **por cópia de Magia usada**, não por Magia na mão. Por isso o `channel` é o motor, e o resto é suporte.

---

## 2. Proposta: Spell Lightning (Mago de Magias)

### 2.1 Magias (12, todas já existem e são deck-legal)

Escolha: só **aoe_dmg que atinge somente monstros inimigos**, **mind_control**, **reborn**, **raigeki** e **mill**. Board wipes (Dark Hole 336, Final Destiny 893, Torrential Tribute 897) ficam **fora**: `allyDmg` 550/500 mata os próprios carregadores de `channel`.

| Id | Nome | Perfil | Raridade |
|---|---|---|---|
| 337 | Raigeki | raigeki (-1400 HP em todos os inimigos) | legend |
| 781 | Brain Control | mind_control (rouba o mais forte inimigo, não-spellproof) | legend |
| 784 | Change of Heart | mind_control | legend |
| 895 | Monster Reborn | reborn (mais forte do Cemitério) | legend |
| 789 | Pot of Greed | mill 2 + 250 ATK num aliado | rare |
| 896 | Gravedigger Ghoul | mill 1 + 250 ATK | rare |
| 790 | The Inexperienced Spy | mill 1 + 250 ATK | rare |
| 894 | Heavy Storm | aoe_dmg 550 (só inimigos) | super |
| 660 | Acid Rain | aoe_dmg 550 | super |
| 672 | Harpie's Feather Duster | aoe_dmg 550 | super |
| 653 | Warrior Elimination | aoe_dmg 550 | super |
| 786 | Exile of the Wicked | aoe_dmg 550 | super |

Reserva (trocar se faltar espaço): 662 Eradicating Aerosol, 663 Breath of Light, 664 Eternal Drought, 787 Last Day of Witch (todas aoe_dmg 550).

**Peça que falta:** nenhuma Magia de dano único forte entra no deck. Burn (343–347) é tier fraco (Sparks 350 a Tremendous Fire 850 no mais forte) e foi tier C/D. Se o deck precisar de remoção de alvo único, a melhor opção é usar `Brain Control`/`Change of Heart` (já são a remoção de alvo único).

Fora de propósito: as 11 Magias de tipo `equip` que **não** são Equipamento de inventário (318, 320, 329, 350, 652, 655, 656, 659, 785, 892, 898). O briefing diz que estão fora do deck; **não estão**: são deck-legal (`offDeck: false`, `kind: equip`) e o `autoBuildDeck` pode pegá-las. São tier D no relatório. Recomendo tirá-las do pool de deck (ver §6, risco 9).

### 2.2 Carregadores de Canalizar (Spellcaster, 10 cartas)

Já têm `channel`: 035 e 865 (Dark Magician, legend 2500/2100), 016 Time Wizard, 428 Magician of Faith. Novos (e 721 com nerf).

| Id | Nome | Atributo / ATK/DEF | Raridade base | Proposta |
|---|---|---|---|---|
| 035 | Dark Magician | Trevas 2500/2100 | legend | manter `channel 100/100` |
| 865 | Dark Magician | Trevas 2500/2100 | legend | manter `channel 100/100` |
| 721 | Magician of Black Chaos | Trevas 2800/2600 | legend | **nerf**: `channel 150/100` → `100/60` |
| 016 | Time Wizard | Luz 500/400 | rare | manter `channel 100/50` |
| 428 | Magician of Faith | Luz 300/400 | rare | manter `channel 50/100` |
| 220 | Masked Sorcerer | Trevas 900/1400 | common | **novo** `channel 40/60` |
| 259 | Ancient Sorcerer | Trevas 1000/1300 | common | **novo** `channel 40/50` |
| 578 | Leo Wizard | Trevas 1350/1200 | common | **novo** `channel 40/40` |
| 861 | Ancient Lamp | Vento 900/1400 | common | **novo** `channel 40/60` |
| 622 | Ill Witch | Luz 1600/1500 | rare | **novo** `channel 50/50` |
| 042 | Illusionist Faceless Mage | Trevas 1200/2200 | rare | **novo** `channel 50/60` |

Os 5 existentes mais os 6 novos = 11 carregadores. No deck de 30 entram 5 a 6 deles (ver §2.4).

**Por que esses valores:** cada Magia usada dá `X/Y` a **cada** carregador vivo do lado. Com 12 Magias no duelo inteiro, um comum com `40/50` acumula +480/+600, e um Dark Magician +1200/+1200. Isso é bem menor que o cenário de "carregador vivo + 4 carregadores" (ver risco 1), que é por isso que os novos são comuns/raros e não super.

### 2.3 Suporte (anti-grandão e tribo)

| Id | Nome | Efeito novo (JSON) | Função |
|---|---|---|---|
| 744 | Hannibal Necromancer (rare 1400/1800) | `"744": [{"type":"weaken","value":10,"trigger":"strike"}]` | corrói ATK do grandão a cada golpe |
| 143 | Necrolancer the Time-lord (common 800/900) | `"143": [{"type":"slayer","targetType":"Dragon","value":250}]` | +250 ATK por Dragão inimigo em campo/GY |
| 253 | Fairywitch (common 800/1000) | `"253": [{"type":"slayer","targetType":"Dragon","value":250}]` | idem |
| 760 | Dark Magician Girl (super 2000/1700) | sem mudança (`grave_power 250 Spellcaster`) | já é Mago, usa o GY |
| 284 | Tao the Chanter (common 1200/900) | sem efeito (só stats) | corpo de Mago |
| 115 | Kamionwizard (common 1300/1100) | sem efeito | corpo de Mago |
| 128 | LaMoon (rare 1200/1700) | sem efeito | corpo de Mago |

Opcional: 525 Spirit of the Mountain (super 1300/1800, `legacy 40/40`, já é Mago) entra no lugar de 284 para dar um "Mago que sobrevive" ao morrer.

### 2.4 Deck de exemplo (30 cartas, ids reais)

12 Magias: 337, 781, 784, 895, 789, 894, 660, 672, 653, 896, 790, 786.
10 carregadores: 035, 865, 016, 428, 220, 259, 578, 861, 622, 042.
8 de suporte: 721, 760, 143, 253, 284, 115, 128, 744.

Total = 30. Spellcaster = 18 de 30 (sinergia ×3 ativa). Nenhum Campo nem Equipamento no deck.

Nota: Dark Magician aparece em dois ids (035 e 865). O limite de cópia é por **grupo de nome** (`deckBlock` / `groupOf`), então as duas contam juntas para o máximo de 3.

---

## 3. JSON de efeitos (apenas o que muda em `data/effects.json`)

```json
"721": [{"type":"channel","atk":100,"hp":60}],
"220": [{"type":"channel","atk":40,"hp":60}],
"259": [{"type":"channel","atk":40,"hp":50}],
"578": [{"type":"channel","atk":40,"hp":40}],
"861": [{"type":"channel","atk":40,"hp":60}],
"622": [{"type":"channel","atk":50,"hp":50}],
"042": [{"type":"channel","atk":50,"hp":60}],
"143": [{"type":"slayer","targetType":"Dragon","value":250}],
"253": [{"type":"slayer","targetType":"Dragon","value":250}],
"744": [{"type":"weaken","value":10,"trigger":"strike"}],
"381": [{"type":"direct_strike"}],
"728": [{"type":"direct_strike"}],
"729": [{"type":"direct_strike"}],
"767": [{"type":"direct_strike"}],
"380": [{"type":"piercing","value":1}],
"866": [{"type":"piercing","value":1}],
"890": [{"type":"piercing","value":1},{"type":"slayer","targetType":"Dragon","value":250}],
"832": [{"type":"piercing","value":1},{"type":"spellproof"}],
"833": [{"type":"fury","value":300,"trigger":"turn"}],
"834": [{"type":"lifesteal","value":50}]
```

Remover as chaves (nerf de Sobrevida em Legends de ATK alto):
- `"371"` (Sanga of the Thunder, legend 2600/2200) — apagar a chave (hoje: `sturdy`).
- `"373"` (Suijin, legend 2500/2400) — apagar a chave (hoje: `sturdy`).

Mantidos sem mudança: `"035"`, `"865"` (channel 100/100), `"016"` (channel 100/50), `"428"` (channel 50/100), `"872"` (direct_strike), `"760"` (grave_power 250), `"741"` (aura Dragon), `"797"`/`"362"`/`"758"`/`"800"` (sturdy em muralhas, não mexer).

Um detalhe de raridade: `computeRarity` sobe 1 degrau para qualquer carta com efeito (tier + 1 se houver `effects`). Então 220, 259, 578, 861, 143, 253, 381 e 729 sobem de comum/raro para o próximo degrau. Isso muda a loja de boosters e a contagem do Fichário. Se não for o desejado, use `rarityOverride` em `data/taxonomy.json` para os novos.

---

## 4. Nerfs e contrajogo à força bruta

| Alvo (id, nome) | Hoje | Proposta | Por quê |
|---|---|---|---|
| 890 Dragon Master Knight 5000/5000 (secret) | piercing 2, slayer Dragon 400 | piercing 1, slayer Dragon 250 | o maior ATK do jogo hoje descarta 2 cartas por abate |
| 380 e 866 Blue-Eyes Ultimate 4500/3800 (secret) | piercing 2 | piercing 1 | idem, 2 ids com o mesmo nome |
| 832 Obelisk 4000/4000 (secret) | piercing 2, spellproof | piercing 1, spellproof | mantém a imunidade de um Deus, sem o mill |
| 833 Slifer 4000/4000 (secret) | spellproof, fury 300/turno | fury 300/turno (sem spellproof) | o Spell Lightning não pode ser anulado nos 3 Deuses |
| 834 Ra 4000/4000 (secret) | spellproof, lifesteal 50% | lifesteal 50% (sem spellproof) | idem |
| 371 Sanga 2600/2200 (legend) | sturdy | sem efeito | sturdy não em Legend de ATK alto |
| 373 Suijin 2500/2400 (legend) | sturdy | sem efeito | idem |
| 889 Five-Headed Dragon 5000/5000 (secret) | sem efeito | sem mudança de efeito | o contrajogo é externo: Brain Control/Change of Heart (roubo, 2 Magias) e weaken de 744 |
| 883 Valkyrion 3500/3850, 374 Gate Guardian 3750/3400, 067 Great Moth 3500/3000, 882 Des Gardius 3300/2500, 713 Meteor Black Dragon 3500/2000 (legends, sem efeito) | sem efeito | sem mudança | ver §5: falta keyword de **custo** (sugestão separada, exige código) |

**Dragões como alvo de contrajogo:** 143 e 253 (`slayer Dragon 250`), 811 Buster Blader (`slayer Dragon 600`, já existe), 890 DMK (`slayer Dragon 250`, após nerf). São 3 cartas de contador a Dragão no deck de Mago e 1 no grandão.

**Nota sobre mind_control:** `mind_control` ignora alvos com `spellproof` (`strongest(oppKey, s => !spellproof)`). Por isso o nerf de 833/834 é o que deixa Brain Control e Change of Heart **roubarem** os Deuses. Com 832 mantendo spellproof, o Obelisk continua imune; isso é intencional (um Deus imune, não três).

---

## 5. Keyword de custo (sugestão separada, exige código)

O motor não tem keyword que **puna** o próprio monstro. Os legends sem efeito (883, 374, 067, 882, 713) só podem ser freados por stats ou por contadores. Sugestão, fora desta proposta de dados:

- `frail X%`: o monstro recebe +X% de dano de combate (ou perde X% de HP máximo a cada turno). Exige código em `battleEngine.js`.

Não implemente sem pedido. Sem essa keyword, o nerf de 883/374/067/713 só existe via stats (`data/cards.json`), e isso muda `power` e o poder rival (`deckPower`); não recomendo agora.

---

## 6. Riscos

1. **Canalização empilhada.** `channelSpell` (battleEngine linha ~885) dá o bônus a **todo** carregador vivo do lado, a cada Magia. Com 4 carregadores vivos e 12 Magias, o total vai a ~4 × 12 × 40 = +1920 ATK/HP distribuídos. É o cenário que mais pode degenerar. Mitigação: valores baixos nos comuns (já proposto), ou teto por duelo (exige código).
2. **Canalização cai com a morte do carregador.** Se o Mago morre cedo, as Magias seguintes não dão nada a ele. Isso é bom (escala contra quem não mata cedo) e ruim (o Spell deck é fraco no começo). Medir no Início/Meio.
3. **Sim atual mostra Magias ruins no Início/Meio.** Com 12 Magias sem channel o Meio cai para 35%. A proposta depende do `channel` compensar essa perda. Se o sim mostrar Spell Lightning < 45% no Meio, o motor não basta e a proposta não resolve.
4. **Board wipe e Mago se anulam.** Dark Hole / Final Destiny / Torrential Tribute atingem seus próprios monstros (550/500). Por isso ficaram fora do deck.
5. **Jinzo (752, negate_traps)** anula Armadilhas, não Magias. O deck usa só Magias, então Jinzo não é contrajogo aqui. Vale para deck de Armadilha (que não está no plano).
6. **Empate infinito.** Nenhum combo novo de Sobrevida/Dreno foi criado. Mas `mind_control` + `reborn` + `direct_strike` (Toon) pode prolongar o duelo. Limite de turno: `TURN_HARD_CAP = 250` (battleEngine). Medir % de duelos batendo no teto.
7. **Mill vs Toon.** Pot/Gravedigger/Spy drenam o deck inimigo, e Toon com direct_strike drena o deck também. Ambos aceleram o fim por deck vazio, o que **reduz o número de Magias usadas** e portanto o channel. Efeito conflitante, medir.
8. **Efeito inútil por falta de gatilho.** Monster Reborn sem morto no Cemitério não faz nada. Mind control só age quando há monstro inimigo não-spellproof. Os dois são cartas de Endgame e dependem do jogo, não de um deck fixo.
9. **11 Magias `equip` deck-legal** (318, 320, 329, 350, 652, 655, 656, 659, 785, 892, 898). Não estão fora do deck, como diz o briefing. Se o `autoBuildDeck` escolher uma delas, o deck ganha uma Magia tier D. Sugestão: marcar como `offDeck` (`GEAR`) ou tirá-las do pool, decisão do dono.
10. **Poder na UI.** `deckPower` conta Magia como 0 (`TODO(poder-magias)`). O Spell deck vai aparecer como **mais fraco** do que é, e a faixa de compatibilidade da aba Duelo vai mentir. Antes de publicar, implementar a métrica de Magia ou esconder o poder de decks de Magia.
11. **Raridade.** Efeito sobe 1 degrau (ver §3). Pode mudar odds e pity de booster.
12. **IA.** A IA usa o mesmo deck de `data/duelists.json` e o mesmo motor. Quem tiver Magias e os novos carregadores ganha `channel` também. `tune_ladder` precisa rodar de novo.

---

## 7. Como testar (o que o `sim/` tem que medir)

Hipóteses a verificar (não são resultados):

- Spell Lightning (deck §2.4) ≥ 50% contra Força bruta (30 monstros de maior poder) no Meio e no Fim.
- Força bruta ≥ 50% contra Toon (4 Toons + Blue-Eyes Toon) no Meio.
- Toon ≥ 50% contra Spell Lightning no Início (Magias ainda não acumularam channel).
- Pedra-papel-tesoura: nenhum arquétipo acima de ~60% contra todos os outros (regra do briefing).

Métricas por duelo (sugestão de saída dos scripts):

- win% em matriz (round-robin, 200 duelos por confronto, metade para cada lado, como em `sim/tournament.mjs`).
- número de Magias usadas por duelo e total de ATK/HP ganho por `channel` (inspecionar `keyword: "channel"` do motor).
- % de duelos que batem `TURN_HARD_CAP` (250) e % que acabam por deck vazio.
- duração média em turnos.
- `sim/power_check.mjs` para ver o viés de poder do Spell deck (ver risco 10).

Variantes a comparar em `sim/variants.mjs`:

- channel dos comuns em 40/50 vs 30/30 vs 50/60 (sensibilidade).
- com e sem slayer em 143/253.
- com e sem spellproof em 833/834 (efeito na Força bruta).

Checagens obrigatórias antes do merge (AGENTS §5): `node sim/keywords_check.mjs`, `node sim/instances_check.mjs`, `node sim/duelists_check.mjs` (cada carta com drop), `node sim/ladder.mjs --quick` (escada sem deck inválido), e `node sim/tune_ladder.mjs --residual` se a curva mudar.

---

## 8. Resumo do que muda

- **Dados:** 20 entradas em `data/effects.json` (adição ou alteração de chave: 721, 220, 259, 578, 861, 622, 042, 143, 253, 744, 381, 728, 729, 767, 380, 866, 890, 832, 833, 834) e 2 remoções de chave (371 e 373). Nenhuma carta nova, nenhuma arte, nenhum Campo ou Equipamento tocado.
- **Código:** nenhum. Todas as keywords propostas já existem (channel, slayer, weaken, piercing, spellproof, fury, lifesteal, direct_strike).
- **Dependência de código** para ficar redondo: `TODO(poder-magias)` (poder das Magias) e, se quiser teto de canalização, uma flag em `channelSpell`. A keyword de custo (`frail`) é sugestão separada.
