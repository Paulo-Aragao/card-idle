# Rebalance — Reanimar turbo (cemitério → campo)

Escopo: proposta só de dados (`data/effects.json`) + uma lista de Magias de apoio. Nenhum arquivo do jogo foi editado. Todas as keywords usadas já existem (`rescue`, `recruit`, `legacy`, `grave_power`, `direct_strike`). Os ids e stats vêm de `data/cards.json` (carregado pelo `sim/lib/load.mjs`, 773 monstros).

---

## 1. Diagnóstico

- **Por que força bruta vence hoje:** dos 773 monstros, só 105 têm efeito. Os maiores (Five-Headed Dragon 5000/5000, Dragon Master Knight 5000/5000, Blue-Eyes Ultimate 4500/3800, Gate Guardian 3750/3400, Valkyrion 3500/3850, Meteor Black Dragon 3500/2000) são Dragões/Deuses/Máquinas sem efeito que os limite. Nada no deck "perde" para ter ATK alto.
- **Por que reanimar não existe hoje:** há só **2 monstros com `rescue`** (#359 Three-Legged Zombies, #582 Dark Witch), **1 com `grave_power`** (#368 Shadow Ghoul), e a única Magia de reanimar é **#895 Monster Reborn** (1 cópia, `limited`). Sem cartas que transformem a morte em recurso, o cemitério é só lixo: o jogador não tem por que querer morrer.
- **O que a estratégia precisa para existir:** (a) pelo menos ~8 "rescuers" que revivem um tipo, (b) um tipo-corpo com muitos monstros comuns para servir de fodder/payoff, (c) um teto no `grave_power` (ele é linear e sem cap, ver §4), (d) 2–3 Magias de reanimar.

---

## 2. Mecânica real do motor (o que a proposta assume)

Lido em `js/battleEngine.js`:

| Ponto | Onde | Consequência |
|---|---|---|
| Resgate só escolhe do **próprio** cemitério, o mais forte (`power`) do Tipo X, **e ignora quem tem `rescue`** | `destroyMonster` linhas 388–413, filtro na linha 396 | Dois rescuers nunca revivem um ao outro: não há loop de Resgate puro. |
| Resgate só dispara se a vaga **não** tem `pendingRecruit` | linha 389 | Um monstro com Resgate **e** Recrutar: Resgate vence; Recrutar não dispara naquela morte (linha 424 checa `!pendingRecruit`). |
| Recrutado/Resgatado entra no **próximo** turno (`spawnPending`); resgatado volta com **1 HP** | linhas 984–987, 1011 | `sturdy` fica inerte no resgatado (1 HP nunca é `> 1`). O resgate é "corpo grátis" e não golpeia na hora. |
| `Monster Reborn` (#895) e Rituais usam `popStrongestDead`: **ignoram o filtro de Tipo e o bloqueio de Resgate** | linhas 525–533, usados em 692 (reborn) e 832 (ritual) | Reborn/Ritual podem reviver um Rescuer (ex.: Dark Witch), que então revive um Zumbi. Limitado por cópias (1 cada) e pelo tamanho do deck. |
| `Monster Reborn` cai no **cemitério inimigo** se o próprio estiver vazio | linha 692: `popStrongestDead(sideKey) \|\| popStrongestDead(oppKey)` | Reanimar pode usar corpos do rival. |
| Ritual com aliado vivo **não revive**: dá +400 ATK ao mais forte | linhas 824–829 | Rituais são revive só com a zona de Ritual vazia (ou não há aliado). |
| `mill` manda as cartas para o cemitério **do rival** (`millDeck(oppKey)`) | linhas 346–356, 662–664 | Pot of Greed / Gravedigger Ghoul **enchem o cemitério inimigo** e isso alimenta o Resgate e o Poder Sombrio dele. Ver §5. |
| `grave_power`: `cnt * value` com `value` default 100, sem teto | linhas 301–306 | Com o cemitério cheio, Shadow Ghoul (#368) chega a +1500 ATK. Ver §4. |
| `legacy`: pago no fim do turno aos sobreviventes; sem sobreviventes, perde-se | linhas 494–523 | Legado combina bem com corpos que morrem cedo (o herdeiro precisa estar vivo no fim do turno). |
| Sinergia de Tipo: 2 do mesmo tipo na zona = +200, 3 = +400 (`data/rules.json`) | `recalcSynergy` | Zumbis em fileira ganham bônus gratuito, o que ajuda a reanimar sem ter mais ATK base. |

---

## 3. Proposta concreta (ids reais, JSON de `data/effects.json`)

### 3.1 Rescuers — Fadas com `rescue` Zumbi (identidade: Fada que revive Zumbi)

Hoje só #582 tem. Propomos **6 novos** (todos Fada, comuns e raras, sem tocar no tema visual):

```json
"540": [{"type":"rescue","monsterType":"Zombie"}],
"208": [{"type":"rescue","monsterType":"Zombie"}],
"592": [{"type":"rescue","monsterType":"Zombie"}],
"264": [{"type":"rescue","monsterType":"Zombie"}],
"795": [{"type":"rescue","monsterType":"Zombie"}],
"170": [{"type":"rescue","monsterType":"Zombie"}]
```

| id | Nome | Raridade | ATK/HP | Nota |
|---|---|---|---|---|
| 540 | Skelengel | common | 900/400 | frágil: morre cedo, dispara o resgate cedo |
| 208 | Petit Angel | common | 600/900 | |
| 592 | Muse-A | common | 850/900 | |
| 264 | Wing Egg Elf | common | 500/1300 | tanque barato |
| 795 | Dunames Dark Witch | rare | 1800/1050 | ataque alto, morre fácil: é o "arriscado" |
| 170 | Spirit of the Harp | rare | 800/2000 | muito HP: resgata pouco (opcional) |

Já existentes: **#582 Dark Witch** (super, 1800/1700, `rescue Zombie`) e **#874 Mystical Beast of Serket** (ver §3.3).

### 3.2 Zumbis — corpos e payoffs

```json
"096": [{"type":"legacy","atk":40,"hp":40}],
"098": [{"type":"recruit","monsterType":"Zombie"}],
"030": [{"type":"legacy","atk":30,"hp":30}],
"132": [{"type":"grave_power","value":60,"filterType":"Zombie"}]
```

- **#096 Armored Zombie** (1500/0 common): DEF 0 → HP de piso 750; ao morrer, passa 40% ATK / 40% HP (≈300 HP) aos sobreviventes. É o "sacrifício que dá corpo".
- **#098 Clown Zombie** (1350/0 common): ao morrer, recruta o Zumbi mais forte do deck (redundância do corpo).
- **#030 Zombie Warrior** (1200/900 common): legado leve.
- **#132 The 13th Grave** (1200/900 common): `grave_power` 60 **só Zumbis**. Com 10 zumbis no cemitério, +600 ATK; não explode.

Já existentes que entram no deck: **#359 Three-Legged Zombies** (rare, `rescue Zombie`), **#368 Shadow Ghoul** (ver §3.3), **#203 Phantom Ghost** (rare, `weaken 25 death`), **#099 Pumpking** (ver §3.3).

### 3.3 Grandes: payoff com risco (e nerfs do brute)

Mudanças em entradas existentes (substituir o valor atual):

```json
"874": [{"type":"rescue","monsterType":"Zombie"}],
"368": [{"type":"grave_power","value":60,"filterType":"Zombie"}],
"099": [{"type":"legacy","atk":60,"hp":60}],
"719": [{"type":"direct_strike"}],
"380": [{"type":"piercing","value":1}],
"866": [{"type":"piercing","value":1}],
"890": [{"type":"piercing","value":1},{"type":"slayer","targetType":"Dragon","value":400}],
"889": [{"type":"direct_strike"}],
"883": [{"type":"direct_strike"}],
"374": [{"type":"direct_strike"}],
"800": [{"type":"legacy","atk":30,"hp":30}]
```

Justificativa:
- **#874 Mystical Beast of Serket** (legend Fada 2500/2000): troca `fury 300 kill` por `rescue Zombie`. Não cresce sozinha; passa a ser o rescuer de topo. (Tira o snowball, dá a função de reanimar.)
- **#368 Shadow Ghoul** (super Zumbi 1600/1300): `grave_power 100` → `60` filtrado a Zumbi. Mesmo papel, sem explodir.
- **#099 Pumpking** (legend Zumbi 1800/2000): `fury 200 turn` → `legacy 60/60`. Ele vale mais morto (herança) do que vivo sozinho.
- **#719 Dokurorider** (rare Zumbi 1900/1850): `direct_strike` = o corpo mais forte de Zumbi não causa dano em monstro: arriscado, só vale pelo deck rival.
- **#380 / #866 Blue-Eyes Ultimate** (secret 4500/3800, `piercing 2`) → `piercing 1`. Nerf direto do brute.
- **#890 Dragon Master Knight** (secret 5000/5000, `piercing 2` + `slayer Dragon 400`) → `piercing 1`; `slayer` mantido (é o contra-Dragão).
- **#889 Five-Headed Dragon** (secret 5000/5000, sem efeito) e **#883 Valkyrion** (legend 3500/3850) e **#374 Gate Guardian** (legend 3750/3400): viram `direct_strike`. Continuam pesados, mas ATK 5000 não causa dano em monstro: o golpe vai ao deck e eles levam o ataque. É o contrajogo ao "grandão que só bate".
- **#800 Talons of Shurilane** (legend Fiend 2100/2050, hoje `sturdy`): troca `sturdy` por `legacy 30/30`. Sobrevida (1x) é a maior muleta de grandão; a herança dá valor ao time.

Não tocar: #001 Blue-Eyes White Dragon e #887 (sem efeito, 3000/2500). Se quiserem nerf, o mesmo padrão de `direct_strike` serve; deixo a decisão para você.

### 3.4 Magias de apoio

| id | Nome | Kind | Raridade | Uso |
|---|---|---|---|---|
| 895 | Monster Reborn | reborn | legend | 1 cópia (já `limited`). Puxa o mais forte do cemitério próprio (ou o do rival, ver §5). |
| 699 | Revival of Dokurorider | ritual | rare | revive do cemitério só com a zona de Ritual vazia; com aliado vivo dá +400 |
| 694 | Resurrection of Chakra | ritual | rare | idem; segundo revive |
| 789 | Pot of Greed | mill | rare | **não recomendo** no reanimar (manda cartas ao cemitério rival; ver §5) |
| 896 | Gravedigger Ghoul | mill | rare | idem |

Peças que faltam: **não existe** Magia "cemitério → deck" nem "descarte próprio". O cemitério só enche com mortes em combate. Isso é aceitável (o próprio deck já morre muito), mas a taxa de "resgate com alvo" vai depender disso (ver §6).

### 3.5 Deck exemplo (30 cartas, todas com ids distintos, ≤3 cópias)

**Fadas (11):** 582 Dark Witch · 540 Skelengel · 208 Petit Angel · 592 Muse-A · 264 Wing Egg Elf · 795 Dunames Dark Witch · 170 Spirit of the Harp · 874 Mystical Beast of Serket · 109 Goddess with the Third Eye · 198 Happy Lover · 616 Hourglass of Courage

**Zumbis (16):** 359 Three-Legged Zombies · 368 Shadow Ghoul · 203 Phantom Ghost · 099 Pumpking · 719 Dokurorider · 096 Armored Zombie · 098 Clown Zombie · 030 Zombie Warrior · 132 The 13th Grave · 153 Dokuroizo · 108 Graveyard and the Hand of Invitation · 135 Fiend's Hand · 139 Blue-Eyed Silver Zombie · 241 Dark Assailant · 351 Yaranzo · 596 Ghoul with an Appetite

**Magias (3):** 895 Monster Reborn · 699 Revival of Dokurorider · 694 Resurrection of Chakra

Total: 11 + 16 + 3 = 30. Rescuers no deck: 7 (582, 540, 208, 592, 264, 795, 874) + 359 = 8. Zumbis com legado/grave: 096, 030, 099, 368, 132.

---

## 4. Contrajogo e nerfs do brute (resumo)

- Brute principal (Dragões 4500+ ATK): `piercing` cai de 2 para 1 em #380, #866, #890; `direct_strike` em #889, #883, #374 (não bate em monstro).
- Anti-Dragão já existente: `slayer Dragon` em #811 Buster Blader (600/aura) e #890. Sem novo `slayer` (não preciso criar nada).
- Teto de `grave_power`: hoje é `cnt * value` sem cap (linhas 301–306). Com 20 monstros no cemitério, #368 com 100 vira +2000. A proposta reduz para 60 filtrado; **um teto real (ex.: `min(cnt, 6) * value`) exige código**: sugestão separada, marcada como "exige código".

---

## 5. Riscos e combos degenerados

1. **Loop de Resgate:** não existe, por construção (linha 396 exclui quem tem `rescue`). Mas Reborn/Ritual **contornam** isso (linhas 692, 832): um Rescuer revivido por Reborn revive um Zumbi. Limitado por 1 cópia de Reborn e pelo número de rituais no deck. Não é infinito: cada revive consome uma carta do cemitério.
2. **Mill enche o cemitério rival (linha 662):** Pot/Gravedigger podem pôr **Zumbis rivais** no cemitério dele, e o Resgate dele os revive. Mill aqui é *arma de duas faces*. Recomendação: no deck reanimar, não usar mill; se usar, só com 1 cópia (Gravedigger Ghoul 896).
3. **Reborn pega do cemitério rival (linha 692):** se o próprio estiver vazio, o rival cede o corpo. Isso já é o comportamento atual; em reanimar favorece quem morre mais. Decisão de design: manter, ou restringir a Reborn ao próprio cemitério (exige código, sugestão separada).
4. **Ritual com aliado vivo não revive** (linha 824): Rituais viram buff de +400 ATK no meio do turno. Quem tem 2 rituais na mão e um aliado vivo perde o revive. Por isso deixei só 2 rituais no deck exemplo.
5. **Empate:** nenhum loop de revive ciclo-infinito porque cada revive gasta uma carta de cemitério e a partida acaba quando o deck esvazia (`checkMatchOver`). Mas a partida pode ficar longa: medir `ticks` (<3000).
6. **Resgate sem alvo no início:** cemitério vazio no começo = Resgate falha (linha 411: "não há ... no Cemitério"). Risco de **efeito inútil** nas primeiras 2–3 batidas. Medir o % de partidas com ≥1 resgate efetivo antes do turno 5.
7. **`sturdy` no resgatado é inerte:** volta com 1 HP. Não pôr `sturdy` em rescuers. (Já não está na proposta.)
8. **Resgate e Recrutar no mesmo monstro:** Resgate ganha e Recrutar não dispara (linha 424). Não combinar as duas keywords no mesmo id.
9. **Legado sem sobrevivente:** o ATK/HP herdado se perde. Em reanimar o time tende a morrer junto, então `legacy` em Pumpking (#099) pode não render. Por isso é `legacy` 60 e não mais.
10. **Cópia:** todos os ids no deck exemplo são distintos, então o limite de 3 cópias não é pressão.

---

## 6. Como testar (o que o `sim/` tem que medir)

Usar `sim/tournament.mjs` (torneio entre arquétipos) e `sim/variants.mjs` (A/B de regra). Antes de qualquer número, rodar `node sim/keywords_check.mjs` e `node sim/instances_check.mjs`.

Arquétipos mínimos para o pedra-papel-tesoura:
- Fada-Zumbi (este deck).
- Dragão força bruta (com #889/#890/#380 nerfados e sem nerf, para comparar).
- Magias/Armadilhas (Raigeki #337, Dark Hole #336, Torrential Tribute #897, rituais).
- Toon/direct (#872 Toon Dark Magician Girl, direct_strike).
- Tribo de Inseto ou Máquina (controle de tamanho).

Métricas e critérios:
- **Win% matrizes:** nenhum arquétipo acima de ~60% contra o campo inteiro. Esperado: Fada-Zumbi perde mais para o Dragão sem nerf do que para o Dragão nerfado; a diferença entre as duas rodadas mostra se o nerf funcionou.
- **Taxa de resgate efetivo** (`rescue` com `found: true` / total de mortes de rescuer): alvo 30–60%. Abaixo de 20% = resgate inútil; acima de 80% = resgate sem custo.
- **Tamanho médio do cemitério no turno 10:** esperado 4–8. Acima de 12 = `grave_power` e Legado ficam fortes demais.
- **Pico de ATK do `grave_power`** (#368, #132): ≤ 1600 + 600.
- **Ticks por partida:** p95 < 3000; zero partidas no teto (empate).
- **Quantidade de Reborn/Ritual por partida:** ≤ 1 revive por Magia (limitação por cópia).
- Rodar com e sem mill (comparar o efeito de Pot/Gravedigger no reanimar, §5.2).

---

## 7. Resumo do que mudar em `data/effects.json`

Novas chaves (adicionar): `"540"`, `"208"`, `"592"`, `"264"`, `"795"`, `"170"`, `"096"`, `"098"`, `"030"`, `"132"`, `"719"`, `"883"`, `"374"`, `"889"`.
Chaves existentes a alterar: `"874"` (fury → rescue), `"368"` (grave 100 → 60 Zumbi), `"099"` (fury → legacy), `"380"`, `"866"`, `"890"` (piercing 2 → 1), `"800"` (sturdy → legacy).
Nenhuma keyword nova. Nenhuma carta nova. Nenhuma arte tocada.

Validar depois com `node sim/duelists_check.mjs` (toda carta precisa de drop) e `node sim/keywords_check.mjs`.
