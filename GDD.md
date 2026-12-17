# Game Design Document (GDD) — Yu-Gi-Oh! Sacred Cards Idle

## 1. Visão Geral

**Yu-Gi-Oh! Sacred Cards Idle** é um fan game web de gênero **Idle / Auto-Battler + Colecionador de Cartas (Fichário, antiga Card Dex)** inspirado em *Yu-Gi-Oh! The Sacred Cards* (Game Boy Advance) e *PokéIdle*, com foco em alto impacto visual (*juiciness*), estética retrô GBA autêntica e progressão contínua sem backend.

### Pilares de Design
1. **Arena Sempre Viva ("Segunda Tela"):** O duelo nunca para enquanto o jogador gerencia seu deck, consulta o Fichário ou abre boosters.
2. **Estética GBA Perfect Pixel:** Todas as 900 cartas são representadas exclusivamente pelos sprites pixel art originais (`28 × 32` px) com escalonamento inteiro nítido (`1x–4x`), sem sprites separados de monstros.
3. **Leitura Imediata & Alto Feedback (*Juice*):** Cada compra, ativação de magia, cálculo elemental, golpe, quebra de escudo ou abertura de booster tem coreografia visual (Canvas 2D + GSAP) e áudio chiptune sintetizado (Web Audio API).
4. **Efeitos Base Reutilizáveis (Keywords):** Em vez de regras únicas e verborrágicas do TCG oficial, monstros usam um vocabulário enxuto de **Keywords** inspiradas nos seus efeitos reais, facilitando leitura rápida e criação de arquétipos de deck.

---

## 2. Banco de Cartas e Dados (`data/`)

> Todo dado do jogo mora em **`data/*.json`** (cartas, efeitos, campos, equipamentos, relíquias, conquistas, boosters, regras, escada de duelistas, taxonomia). O esquema de cada arquivo está em [data/README.md](data/README.md); o passo a passo para criar uma carta (pixel art + cadastro) está na seção 6 do [AGENTS.md](AGENTS.md).

- **Total de Cartas:** `900` (numeração oficial `#001`–`#900` de *Yu-Gi-Oh! The Sacred Cards*, extraída via [tools/extract_cards.py](file:///E:/Projetos/Web/ygo-like/tools/extract_cards.py)).
  - **773 Monstros** | **83 Magias** | **25 Rituais** | **19 Armadilhas**.
  - **876 cartas** linkadas à **YGOProDeck API** (nome TCG atualizado, descrição oficial, URLs de imagem).
  - **24 cartas exclusivas de GBA** marcadas com `is_game_only: true`, utilizando os status oficiais do jogo.
- **Normalização de Atributos e HP ([js/cardData.js](file:///E:/Projetos/Web/ygo-like/js/cardData.js)):**
  - `ATK` = `sacred_cards.atk` (fallback `ygoprodeck.atk`).
  - `HP (Resistência)` = `sacred_cards.def`. Monstros com `DEF = 0` (ex.: *Armored Zombie*, *Relinquished*) recebem piso funcional `max(300, floor(ATK / 2))` para não morrerem ao entrar.
  - `Tipo` = raça do TCG (`ygoprodeck.race`) quando é uma raça de monstro conhecida; senão o tipo do GBA. O GBA trocou alguns tipos (Deuses viraram Guerreiro/Dragão/Máquina, Cyber Raider Guerreiro, Worm Drake Inseto…); agora Obelisk, Slifer e Ra são **Divino** (`Divine-Beast`).
  - O texto original das cartas (TCG) **não aparece** no jogo: só keywords, perfil de magia/armadilha e atributos importam.
  - `Elemento` = derivado de `sacred_cards.alignment`: `Fire` → 🔥 Fogo, `Wind` → 🌪️ Vento, `Earth`/`Forest` → 🪨 Terra, `Thunder` → ⚡ Trovão, `Water` → 💧 Água; `Light` → Luz, `Dark`/`Fiend` → Trevas; `Dreams`/`Divine` e monstros sem alinhamento → Luz ou Trevas pelo atributo do TCG. Luz e Trevas ficam fora do ciclo: no confronto entre as duas, o maior ATK ataca primeiro. Nenhum monstro é Neutro (só magias/armadilhas).

---

## 3. Regras do Auto-Battler (Loop de Combate)

### 3.1 Estrutura da Partida
- **Decks:** `30 cartas` para o jogador e `30 cartas` para o oponente (máximo de **3 cópias** da mesma carta; **toda Magia só 1 cópia**; as Armadilhas **Limitadas** — Mirror Force e Torrential Tribute — também só **1**).
- **Tabuleiro:** `3 zonas` para o jogador e `3 zonas` para o oponente, em confronto **1v1 por coluna**.
- **Iniciativa alternada:** em turnos ímpares o jogador compra/conjura primeiro; nos pares, o oponente (antes o jogador sempre ia primeiro, o que dava 16% a 67% de vantagem de mesa nos espelhos).
- **Velocidades:** `1x`, `2x`, `4x` + botão **Pausar/Retomar**.
- **Condição de Vitória (golpe sem defesa):** **zona vazia levando um ataque = 1 golpe e o duelo acaba** (quem atacou vence). Ficar sem cartas no deck **não perde sozinho**: com mão e mesa você ainda se defende por 1–2 turnos (estilo Digimon TCG). O duelo também acaba na hora se um lado fica sem monstros, sem deck, sem recrutas pendentes e sem carta na mão que preencha a vaga (Ritual pronto, Controle Mental, Reborn). Destruição mútua no último monstro favorece o jogador. (`RULES.directHitLoses`)
- **Mão:** cada lado tem uma **mão** (limite 6, `RULES.handMax`) com Magias, Rituais, Armadilhas e peças de Exodia guardadas; ver 3.2.

### 3.2 Fluxo de Turno (Ritmo Passo-a-Passo)
1. **Início do Turno (`TURN_BEGIN`):** Dispara efeitos de início de turno (ex.: `🔥 Fúria` por turno).
2. **Fase de Compra (`DRAW_STEP`):** Preenche as zonas vazias **uma ação por batida** para preservar legibilidade:
   - Se a zona possuir um monstro agendado por **`📣 Recrutar`**, ele entra diretamente nessa zona.
   - Caso contrário, compra do topo do deck:
     - **Monstro:** entra na zona recebendo eventuais buffs/equipamentos pendentes naquela coluna.
     - **Magia / Ritual / Armadilha / peça de Exodia:** vai para a **mão** (`spell_hold`; a vaga continua precisando de um corpo e a compra segue). Antes de comprar, uma vaga vazia aceita um **preenchedor** da mão: **Ritual com custo pago > Controle Mental > Monster Reborn**. Com as 3 zonas ocupadas (ou sem deck), o lado usa **uma carta de apoio por batida, só quando vale a pena** (`spellWorth`): Raigeki com ≥2 inimigos, cura com aliado ferido, queima/armadilha com inimigo em campo, buff de time com ≥2 aliados… As **Armadilhas também saem da mão** (antes do combate). A carta voa **da mão** ao centro, ativa o efeito com cut-in + VFX e vai ao Cemitério (Equipamentos de deck não existem mais: todo equipamento é de inventário). Mão acima de 6 descarta a mais antiga (nunca peça de Exodia).
3. **Fase de Combate (`COMBAT_CALC` → `COMBAT_STRIKE` por coluna `0 → 1 → 2`):**
   - **Tempo 1 (Cálculo Elemental):** Destaca a coluna ativa, ilumina os elementos e exibe o banner de vantagem (`VENCE ▶ INICIATIVA` ou `NEUTRO • SIMULTÂNEO`).
   - **Tempo 2 (Impacto):**
     - O `ATK` bate no `HP (DEF)` do oponente. **Todo dano persiste entre turnos.**
     - **Vantagem Elemental (Iniciativa / First Strike):**
       $$\text{Fogo} > \text{Vento} > \text{Terra} > \text{Trovão} > \text{Água} > \text{Fogo}$$
       Quem possui vantagem ataca primeiro; se abater o alvo, **não sofre contra-ataque**.
     - **Zona Oposta Vazia:** **golpe sem defesa: fim do duelo** (ver 3.1). A regra antiga (descartar 1 carta do deck / flanquear) segue no motor só para comparação (`RULES.directHitLoses = false`). A keyword `📉 Ataque Direto` continua descartando cartas do deck rival enquanto houver deck.

### 3.3 Sinergia de Tipo
- Se **2 ou mais monstros** nas 3 zonas de um lado compartilharem o mesmo **Tipo** (ex.: Dragão, Mago, Guerreiro), todos os monstros ativos daquele lado ganham **`+200 ATK` e `+200 HP`** (**`+400`** com os 3 do mesmo Tipo) enquanto a sinergia estiver ativa.

### 3.4 Cópias e foil (sem Estrelas)
- **Estrelas, Fragmentos e Forja foram removidos (save v11).** Cada cópia é única (`save.cards[uid] = { id, foil, gear }`) e igual às outras do mesmo id, exceto por **foil** e pelo **Equipamento** que carrega.
- **Foil é só estético por enquanto.** Toda carta de monstro tem **1 slot de Equipamento**, qualquer equipamento serve (sem limite de ATK/raridade, como no YGO). Foil continua sendo drop raro (1/2.000 por carta).
- Migração do save v10: as estrelas/fragmentos viram DP (10% do DP gasto em estrelas + 10 DP por fragmento, uma vez) e o Equipamento fica na cópia.
- O limite de 3 cópias por deck vale pelo **nome** (artes alternativas contam juntas).

### 3.4b Equipamentos de inventário (`js/gearData.js`)
- As **Equip Spells não entram no deck**: no Inspetor de um monstro (🗡 Equipamentos desta cópia) você equipa um Equipamento da coleção **numa cópia** (cada cópia é única: as outras não mudam) e ela já entra equipada no duelo (chip do equipamento na carta, brilho de aço e tinido na entrada).
- Bônus = ATK/HP da carta × 1,6, **×1,5 com afinidade** (Tipo/Atributo do jogo original: Legendary Sword → Guerreiro, Dragon Treasure → Dragão…). Bônus plano: ajuda mais monstros fracos com bons efeitos.
- Slot: **1 por carta** (`gear.json` `slots`). Cada cópia de Equipamento fica presa a 1 monstro (não pode ser vendida enquanto equipada). Botão **🗡 Equipar automático** no editor.
- A IA ganha equipamentos com o avanço (1 a cada 4 fases; no Infinito 2 + 1 a cada 3 fases, até 9).

### 3.5 Campos: nível, pureza e efeito sorteado (`js/fieldsData.js`) — em aberto, ver "Por quê"

**Como é hoje**
- **27 campos novos** (#935–#961, SR): 1 por **Tipo** (+300 ATK/HP só para o Tipo) e 1 por **Atributo** (+200 para todo monstro do elemento), além dos 6 clássicos (#330–#335, +200 para 2–4 Tipos). Lista completa em `FIELD_DEFS`.
- **Nível Nv1–Nv10:** +50% do bônus base por nível (Nv10 = 5,5×). Subir consome cópias livres do campo (1 até Nv4, 2 até Nv7, 3 até Nv10) + DP (150 × 1,6^(Nv−2)).
- **Pureza** (só Tipo/Atributo): o bônus vai de 0% (12 das 30 cartas no Tipo/Atributo) a 100% (24 das 30). Clássicos não têm pureza.
- **Efeito sorteado** em cada cópia que cai; fica o melhor, as outras cópias viram nível. 8 efeitos (Vigor, Ímpeto, Vampírico, Espinhos, Fúria, Ressonância, Maldição, Santuário só Épico+) em 4 qualidades (Comum 50% / Raro 30% / Épico 15% / Lendário 5%).
- A IA usa só os 6 clássicos; no Torneio Infinito o campo dela sobe 1 nível a cada 10 fases.

**Por quê (decisões e o que os testes mostraram — `sim/fields.mjs`, relatório seção 2.2)**
- **Objetivo:** dar aos decks tribais um caminho para competir com a "Força bruta" (as 30 cartas mais fortes) no Endgame, e fazer da *caça a um bom campo* um min-max de longo prazo, sem limitar o deck (o farm é o teto).
- **1 campo por Tipo:** os 6 clássicos cobriam poucos Tipos e davam o mesmo bônus a 2–4 deles; um campo próprio recompensa a tribo pura. **Por Atributo:** dá um caminho a decks mistos de um mesmo elemento (ex.: Luz).
- **Bônus plano (+300) e não %:** ajuda mais os Tipos com monstros mais fracos.
- **Pureza é obrigatória:** sem ela o campo novo *reforçou* a Força bruta — o deck dela já é quase todo de Dragões e pegava o Vale dos Dragões de graça (96% no 1º lugar). Com 12→24 cartas, só o deck realmente tribal recebe o bônus cheio.
- **Níveis fortes (+50%/nível):** com +25% nenhum tribal alcançava o topo; com +50% o Tribal Dragão +6Mg empata com a Força bruta no 1º lugar do Endgame (93% × 93%). Também dão destino às cópias repetidas do campo.
- **Efeito sorteado com "fica o melhor":** cria a caça (Lendário 5%) sem punir: cópia ruim não se perde, vira nível.
- **IA só com clássicos:** os campos novos são recompensa do jogador; a IA escala pelo nível do campo no Infinito.

**Problemas conhecidos / para trabalhar depois**
- **Tipos fracos não sobem só com campo:** Demônio, Máquina, Fada, Aqua, Besta Alada perdem ~100% para a Força bruta de Endgame mesmo com campo Nv10 Lendário. Falta carta (monstros fortes novos por Tipo), não bônus.
- **Taxa de drop:** são 27 dos ~150 SR; ~1 em cada 5 SR que cai é um campo. Pode inundar os boosters — considerar peso menor ou booster próprio de campos.
- **Equilíbrio dos efeitos:** os decks escolhem mais Espinhos, Vigor e Ímpeto; Santuário só vale contra decks de muitas magias; Ressonância quase não é escolhida.
- **Custo de subir nível** não foi medido na campanha (quanto tempo até Nv10).
- **PvP:** limitar nível de campo na ladder (ex.: contar até Nv5).
- **Traços por campo (ideia do dono):** os antigos Traços de Tribo (keyword do Tipo enquanto a sinergia está ativa — ex.: Guerreiro = Fúria por abate, Demônio = Dreno; removidos do jogo, a tabela está no relatório §2.3) podem voltar como efeito do campo de Tipo, em vez de regra global.
- Ideias não testadas: campo com 2 efeitos no Lendário; reroll de efeito pagando DP; campos que fortalecem keyword (ex.: todo monstro com Dreno); campo "anti-Tipo" (enfraquece um Tipo rival).

## 4. Sistema de Magias e Armadilhas Assinatura

Todas as 127 cartas não-monstro são mapeadas em [js/cardData.js](file:///E:/Projetos/Web/ygo-like/js/cardData.js) para 13 arquétipos automáticos com coreografia dedicada:

| Arquétipo | Exemplos Reais | Efeito no Jogo & Visual |
|---|---|---|
| **Raigeki** | `Raigeki` (#337) | Raios caem do céu em todos os inimigos (`-1400 HP`) + tremor forte. |
| **Board Wipe** | `Dark Hole`, `Torrential Tribute` | Vórtice negro / onda gigante atinge todo o campo. |
| **Ressurreição** | `Monster Reborn` (#895) | Feixe dourado puxa o **monstro mais forte morto no Cemitério** e o ressuscita na zona. |
| **Controle Mental** | `Change of Heart`, `Brain Control` | Rouba o monstro inimigo mais forte para sua zona vazia. |
| **Equipamentos** | `Legendary Sword`, `Axe of Despair`, `Megamorph`, `7 Completed` | A carta voa e **se acopla fisicamente no monstro aliado**, deixando mini-ícone preso na carta + bônus de ATK/HP. |
| **Campos** | `Forest`, `Wasteland`, `Mountain`, `Sogen`, `Umi`, `Yami` | **Não entram nos 30.** Cada deck tem um **slot de Campo** próprio; o campo já começa ativo e dá `+200 ATK / +200 HP` aos monstros do dono dos tipos do campo (Yami também tira `-200` das Fadas). Os duelistas temáticos (Weevil, Rex, Mako, Mai, Pegasus, Kaiba, Yugi, Marik) e o Torneio Infinito têm campo. Os 27 campos novos de Tipo/Atributo, níveis, pureza e efeitos estão na seção 3.5; novos campos são uma linha em `FIELD_DEFS` (`js/fieldsData.js`) + `python tools/gen_field_art.py && python tools/build_art.py`. |
| **Curas** | `Red Medicine`, `Dian Keto` | Colunas de luz esmeralda curam todos os aliados feridos. |
| **Bolas de Fogo** | `Sparks`, `Hinotama`, `Ookazi`, `Tremendous Fire` | Cometa flamejante atinge o inimigo mais forte (`-350` a `-850 HP`). |
| **Mill / Pot** | `Pot of Greed` (#789) | Descarta cartas do deck inimigo e buffa um aliado. |
| **Selos / Luz** | `Swords of Revealing Light`, `Crush Card Virus` | Reduz ATK de todos os inimigos em campo. |
| **Dano em Área** | `Harpie's Feather Duster`, `Acid Rain`, `Heavy Storm` | Rajada causa `-550 HP` em todos os inimigos. |
| **Rituais** | 27 Magias de Ritual (#665–#700, #722, #783, #981, #982) | **Invocam um monstro Ritual** (carta de borda azul que só existe no duelo) pagando o custo do **seu Cemitério**, que é **banido**. Ver 4.1. |
| **Armadilhas** | `Acid Trap Hole`, `Widespread Ruin`, `Bear Trap` | Explode o inimigo mais forte (`-750 HP`) ou reduz ATK + dano. |

### 4.1 Rituais jogáveis (`data/rituals.json`, `js/ritualsData.js`)
- Cada Magia de Ritual tem **condição** (`need`) e invoca **um** monstro Ritual (`monster`). O monstro é uma carta **de borda azul** (`ritualOnly`): **não dropa, não entra em coleção, booster, Mercado nem deck**. Os 24 monstros Ritual do GBA, o Blue-Eyes Ultimate Dragon (#380) e o Five-Headed Dragon (#889, ex-F.G.D.) são só-ritual.
- **Custo:** monstros do **seu Cemitério** (os mais fracos que servem): `type`+`n`, `types`, `element`, ou `ids` exatos (reimpressões contam como a mesma). As cartas pagas vão para `side.banished`, **limpando a comida** de Reborn, Resgate, Poder Sombrio e dos outros rituais.
- Exemplos: **Gate Guardian** = Sanga + Kazejin + Suijin no Cemitério; **Five-Headed Dragon** (5000/5000) = 5 Dragões (nova Magia #981); **Blue-Eyes Ultimate Dragon** = 3 Blue-Eyes White Dragon; **Black Luster Soldier** = 4 Guerreiros.
- A Magia espera na mão até a condição ser satisfeita e uma zona estar vazia. A raridade da Magia segue a do monstro invocado (`rarityOverride`).
- **Exodia:** as 5 peças (#017–#021) **não entram em campo**: ficam na mão. O **Contrato do Proibido** (#982, SEC) bane as peças (mão + Cemitério) e **invoca Exodia (#021) com +4000 ATK/HP e imune a Magia**. Alternativas de regra testadas (vitória direta, vitória natural com 5 peças na mão, 4 ou 3 peças) estão em `data/rituals.json` → `rules.exodia` e nos resultados de `docs/BALANCE.md`: vitória instantânea chega a 89–98% de vitórias, por isso o padrão é **invocar**.

---

## 5. Sistema de Efeitos Base (Keywords de Monstros)

Definido declarativamente em [js/effectsData.js](file:///E:/Projetos/Web/ygo-like/js/effectsData.js). **Decisão fechada:** não existe keyword de `Entrada` (*Battlecry*).

| Ícone | Keyword | ID Técnico | Regra Exata |
|---|---|---|---|
| 🗡️ | **Perfurante `X`** | `piercing` | Só vale se **vencer a batalha**: abateu o inimigo **e** sobreviveu à troca. Aí descarta `X` cartas do topo do deck adversário (resolvido ao fim da coluna). |
| ☠️ | **Toque Mortífero** | `deathtouch` | Ao causar dano de combate a um monstro, destrói-o imediatamente (salvo por `Sobrevida`). |
| 🛡️ | **Sobrevida** | `sturdy` | **Uma única vez por duelo**: ao levar golpe letal com `HP > 1`, resiste com **1 HP**. Depois de usada (ou com `1 HP`), morre normalmente. |
| ⚡ | **Primeiro Golpe** | `first_strike` | Golpeia antes de receber dano, mesmo sem vantagem elemental; se abater o alvo, não leva contra-ataque. Se o rival também tem prioridade (elemento ou keyword), o golpe é simultâneo. |
| 🚑 | **Resgate `X`** | `rescue` | `X` = Tipo (ex.: uma Fada que ressuscita um Zumbi). Ao morrer, ressuscita do Cemitério o **monstro mais forte do Tipo X sem Resgate**; ele volta no próximo turno com **1 HP**. **Regra v2: todo Resgate é de um Tipo específico** (keyword de deck tribal: ~64 cartas, 3 por tribo; `hp` = % do HP ao voltar, 50; Fada 60). `Any` segue aceito pelo motor, mas nenhuma carta o usa. Sem `X`, usa o próprio Tipo. |
| 📣 | **Recrutar (`Tipo`)** | `recruit` | Ao morrer, busca o **monstro mais forte do Tipo específico** no deck e o coloca na mesma zona **na hora**: o recrutado entra ainda neste turno e já golpeia, sem revide, quem abateu o recrutador |
| 👻 | **Ataque Direto** | `direct_strike` | Ataca o deck rival diretamente (`-1 carta`, ou `value` cartas: Toons = 2), **não causa dano ao monstro oposto**, mas **leva o ataque dele normalmente** *(se deck rival = 0, combate normalmente)*. |
| 🪞 | **Reflexo `X%`** | `reflect` | Devolve `X%` do dano de combate recebido ao atacante. |
| 🔥 | **Fúria `+X`** | `fury` | Ganha `+X ATK` permanente por turno (`trigger: "turn"`) ou por abate (`trigger: "kill"`). |
| 🩸 | **Dreno `X%`** | `lifesteal` | Cura o próprio HP em `X%` do dano causado em combate. |
| 🌟 | **Aura `X`** | `aura` | `X` = Tipo **ou** Elemento. Enquanto vivo, buffa aliados desse Tipo/Elemento (`+atk`/`+hp`). |
| 🚫 / ✨ | **Anula Armadilhas / Imune** | `negate_traps` / `spellproof` | `Jinzo` anula todas as Armadilhas inimigas; `Imune` ignora dano/debuff de Magias e Armadilhas rivais. |
| ⚰️ | **Poder Sombrio** | `grave_power` | Ganha ATK por monstro (ou por Tipo) no seu Cemitério. |
| 🎯 | **Caçador `X`** | `slayer` | `X` = Tipo **ou** Elemento. Ganha `+value` ATK por monstro inimigo de X em campo ou no Cemitério (substitui o antigo Caça-Dragão). |
| 📉 | **Enfraquecer `X`** | `weaken` | Ao golpear (`trigger: "strike"`) ou ao morrer (`trigger: "death"`), reduz **para sempre** `X%` do ATK atual do monstro oposto (acumula; piso de 100 ATK). |
| 🕯️ | **Legado `X/Y`** | `legacy` | Ao morrer, `X%` do seu ATK e `Y%` do seu HP são **divididos entre os aliados que sobreviverem ao turno** (pago no fim do turno; sem sobreviventes, perde-se). |
| 🔮 | **Canalizar `X/Y`** | `channel` | Sempre que você usa uma Magia ou Armadilha (não anulada), ganha `+X ATK` e `+Y HP` permanentes. **`Canalizar X%` (`pct`)**: ganha X% do ATK/HP **atuais** (acumula como juros; é o motor do arquétipo Spell Lightning, 15%). |

O Mestre de Armas (`equip_master`) foi removido do jogo.

---

## 6. Progressão Idle, Economia e Telas

1. **Campanha de Duelistas por níveis** (ver §10): 34 duelistas **só de Duel Monsters** (13 base + 21 secretos), cada um com **5 níveis**, retrato com expressões, título, cor e deck temático determinístico de 30 cartas por nível. Depois de todos os base no Nv 5 abre o **Torneio Infinito** (pós-jogo).
   - Vitórias dão **DP (Duel Points)**; as moedas saem do banner de vitória e voam até o HUD, e o contador sobe quando a última chega. Derrotas **custam DP**: 20% do prêmio de vitória do desafio (mín. 10, nunca abaixo de 0), com “−N DP” no banner e número vermelho no HUD (sem moedas). Cada desafio guarda o histórico (`save.challengeRecord[chave]`, últimos 10 duelos) e o cabeçalho do rival mostra os últimos 10 em pontinhos (⚠ abaixo de 50%). 3 derrotas seguidas no mesmo desafio só geram um aviso.
   - **Sem auto-avançar:** vencer nunca troca o desafio; o jogador escolhe rival e nível na aba Duelo (troca na hora, a arena nunca desmonta). Estatísticas globais ficam no **Perfil** (botão 👤): V/D e %, sequência e recorde, monstros destruídos, pacotes, UR/SEC tiradas, cartas vendidas/compradas, DP, duelistas desbloqueados, desafios vencidos, Infinito, título de Troféu ativo, poder do deck, Fichário e Relíquias; abaixo, conta/nuvem e atalho para Exportar/Importar.
2. **Raridades (5):** N Comum (cinza), R Rara (azul), SR Super Rara (dourado/laranja), UR Ultra Rara (azul + roxo) e **SEC Secreta** (prisma arco-íris). Comum→UR vêm do poder (ATK+HP), com +1 degrau para quem tem keyword; magias “de tabuleiro” (Raigeki, Dark Hole, Monster Reborn, Change of Heart) são UR. **SEC = monstros com ATK 4000+**: Obelisk, Slifer, Ra, Five-Headed Dragon, Dragon Master Knight e as Blue-Eyes Ultimate Dragon (7 cartas). Ícones pixel art N / R / SR / UR / SEC (adaptados de `ui/raritys`; o SEC foi desenhado no mesmo estilo) aparecem no Fichário, no deck, no inspetor, na loja e no teatro.
   - **Bordas e auras seguem as cores dos ícones**, com movimento crescente: N estática, R com aura pulsando, SR com faixa de luz correndo, UR com borda azul↔roxo girando, SEC com prisma girando e aura trocando de cor. Movimento reduzido deixa tudo estático (cores mantidas). Foil nas cartas fica para depois.
   - **SEC no duelo:** entrada com flash, anéis prismáticos, pilar de luz, tremor e fanfarra própria. No teatro: pausa dramática mais longa, raios arco-íris, confete prismático e acorde de duas oitavas.
   - **Cartas montadas pelo jogo:** a ilustração 22×22 recebe uma moldura pixel art pelo tipo **no jogo**: Normal (amarela, sem keyword) e Efeito (laranja, com keyword — mesmo que seja Normal no TCG), Magia (verde-água) e Armadilha (magenta). Fusão e Ritual do TCG **não** têm moldura própria enquanto o jogo não tiver essas mecânicas. A faixa inferior traz a gema do elemento e a da raridade; SR/UR/SEC ganham cantos coloridos na cor da raridade.
   - **Feedback de efeitos:** toda keyword que dispara mostra um cartão de ativação com a art de quem ativou, o nome do efeito e o que ele fez (“Sobrevida — resistiu com 1 HP”). Efeitos contínuos (Aura, Anula Armadilhas, Imune…) se anunciam ao entrar em campo. 📣 Recrutar vira uma sequência: cartão do efeito → fantasma do monstro aponta para o deck → a carta mais forte do tipo sai do deck e se revela → vira a ficha “entra no próximo turno” na zona → no turno seguinte entra com pilar de luz e fanfarra. Os cartões têm duração mínima em tempo real para serem legíveis a 4x.
3. **Loja de Boosters + Teatro Full-Screen:**
   - 3 pacotes de **5 cartas**: *Cidade das Batalhas* 60 DP (garante 1 Rara), *Duelista Veterano* 150 DP (garante 1 Super), *Cartas Sagradas* 360 DP (garante 1 Ultra Rara). SEC só sai no Veterano (~1 a cada 157 pacotes) e no Cartas Sagradas (~1 a cada 17). As chances por carta aparecem no pacote com os ícones.
   - **Garantia (pity) global:** Super Rara garantida a cada 8 pacotes sem uma; Ultra Rara (ou Secreta) a cada 25. Medidores na loja mostram quanto falta.
   - Teatro (a arena segue duelando atrás): pacote foil que inclina com o mouse e brilha na cor da melhor raridade dentro (SR/UR/SEC), três puxões antes de rasgar, cartas viradas para baixo com aura da raridade, pausa dramática antes de SR/UR/SEC (mais longa quanto mais rara), raios e tremor em UR/SEC, selo **NOVA**, “Virar todas” (vira tudo de uma vez; só a melhor carta mantém a pausa dramática), **Pular abertura** (cartas aparecem já viradas, com um único estouro da melhor raridade), opção **Sempre pular** e “Abrir outro”. Clicar numa carta revelada abre o Inspetor por cima do teatro.
4. **Mercado entre jogadores:** cópias extras ficam na coleção. Com uma conta (só nome de usuário + senha), o jogador anuncia cópias livres por DP e compra as dos outros; o DP das vendas chega sozinho, mesmo offline. Preço sugerido por raridade: 15/40/120/400/1500 DP (N→SEC). O save também fica na nuvem.
5. **Ganhos offline:** ao voltar (após ≥ 3 min e com ao menos 1 vitória), o jogo credita 20% do DP/min esperado do **desafio em que o jogador deixou o jogo** (`save.challenge`): taxa de vitória recente × prêmio − (1 − taxa) × penalidade de derrota (sem histórico: 100% se já vencido, 50% se não). Total nunca negativo, teto de 8 h; o modal “Bem-vindo de volta” mostra o retrato do rival (feliz se você perde muito, preocupado se não), a taxa e avisa em vermelho se for < 50%.
6. **Gerenciador de Deck (estilo deck editor):** o deck aparece em **grid de 30 slots** (monstros → magias → armadilhas; slots vazios tracejados) com o **slot de Campo** ao lado; a coleção fica numa **lista de busca** à direita (busca por nome/número/tipo, filtros de categoria — inclusive Campo —, elemento e ordenação; mostra “no deck/disponíveis”). Um painel de prévia mostra a carta sob o mouse (art, tipo, ATK/HP, keywords, bônus do campo). Clique adiciona/tira, **botão direito ou do meio** abre o Inspetor, e dá para **arrastar** cartas entre a lista e o deck. **Montar automático** também escolhe o campo que mais combina. O deck só é salvo com 30 cartas; o campo salva na hora.
7. **Fichário (antiga Card Dex) (`X/900`):** 60 por página, filtros em **botões** (todas/obtidas/faltando/novas e raridade por ícone), **ordenação** por Nº, ATK, HP, Poder, Tipo, Raridade ou Novas (com botão para inverter), silhuetas `???` para as não obtidas, selo NOVA e contador na aba. O Inspetor mostra keywords explicadas, atributos, contra quem o elemento vence e as ações de criar/pôr/tirar do deck.
8. **Persistência:** auto-save no `localStorage` (`sacred_cards_idle_save_v1`, `version: 4`, saves antigos migrados com defaults — v4 converte as fases antigas em desafios, ver §10) + Exportar/Importar em Base64 + Apagar progresso.
9. **Controles:** 1x/2x/4x (teclas 1, 2, 4), pausa (Espaço), efeitos sonoros, música chiptune, filtro LCD e movimento reduzido nas Configurações.

---

## 7. Direção Audiovisual & Perfect Pixel

- **Paleta (tema "Portátil", dez/2026):** o jogo dentro de um videogame de bolso escuro. Carcaça grafite (`#121318`), cada painel é uma tela com moldura (`#2c2e37`, canto inferior direito largo), LED vermelho e filetes magenta/azul; DP e coleção em visor LCD verde (`#9bbc0f` com texto `#0f380f`), aba ativa e destaques em verde-LCD, ação principal e pausa em magenta (`#a5265c`). As cartas continuam em pixel art com moldura reta. **Fonte:** Jost (geométrica; itálico nos títulos; 3/5/8 bem distintos). Substitui o tema índigo "Reino das Sombras" (que segue como base de tokens em `styles.css`) e o mogno/VT323 antigo.
- **Perfect Pixel:** `image-rendering: pixelated` (declarado por último), escalas exclusivamente inteiras (`1x=28×32`, `2x=56×64`, `3x=84×96`, `4x=112×128`) ajustadas em tempo real pelo `window.devicePixelRatio`, mais filtro opcional **📺 LCD** estilo GBA SP (AGS-101).
- **Áudio:** Sintetizador 100% Web Audio API ([js/sound.js](file:///E:/Projetos/Web/ygo-like/js/sound.js)), sem arquivos MP3 externos, com controle separado de efeitos e música (loop chiptune em Lá menor) na barra superior.
- **Filtro LCD em todas as cartas:** quando ligado, a grade de 1 texel vale na arena, no cut-in, no inspetor, no teatro de boosters, no deck editor e no Fichário (o período da grade acompanha o tamanho de cada sprite).
- **Cliques padronizados:** clique esquerdo numa carta sempre abre os detalhes (arena, Fichário, booster revelado, deck editor). No deck editor, o **botão direito** põe (lista) ou tira (deck/campo) a carta; arrastar também funciona.

---

## 8. Relíquias do Milênio (implementado)

Camada de meio para fim de jogo, no espírito dos *jokers* de Balatro e parecida com o slot de Campo: fica **fora do deck**, já começa ativa e **muda regras**, não só números. A decisão do jogador é *quais* relíquias combinar com *qual* deck. Aba própria **Relíquias** no console.

**Slots e obtenção** (`RELIC_REWARDS`, `relicSlotsFor` em `js/relicsData.js`)
- Slots (`RELIC_SLOT_KEYS`): 1º ao vencer Pegasus Nv 1, 2º Marik Nv 1, 3º Marik Nv 5.
- 1ª vitória: Pegasus Nv 1 → 👁️ Olho, Kaiba Nv 1 → ⚖️ Balança, Yami Yugi Nv 1 → 🔺 Enigma, Marik Nv 1 → 🪄 Cetro, Kaiba Nv 3 → ⭕ Anel, Yami Yugi Nv 4 → 🗝️ Chave, Marik Nv 5 → 📿 Colar (mesma dificuldade do Infinito 3/6/10 antigo). Uma relíquia nova entra sozinha num slot livre.
- Níveis 1→3 com **Fragmentos do Milênio** (`fragmentsForWin(d)`: 1 por vitória acima da dificuldade 13, +1 a cada 5 pontos; +1/+2/+3 na 1ª vitória dos Nv 3/4/5) + DP: Nv 2 = 5 🧩 + 600 DP, Nv 3 = 12 🧩 + 1600 DP.

**As 7 relíquias (valores Nv 1 / 2 / 3)**
| Relíquia | Regra | Combina com |
|---|---|---|
| 🔺 Enigma | Com 2+ elementos diferentes em campo, +60/80/100 ATK por elemento (máx. 3) para todos. | Decks arco-íris. |
| 👁️ Olho | Anula as 1/2/3 primeiras magias ou armadilhas do rival no duelo. | Decks frágeis, Jinzo. |
| ⭕ Anel | Golpes no monstro rival mais forte causam +7/11/15% de dano. | Perfurante, Toque Mortífero. |
| 🪄 Cetro | Cada inimigo destruído em combate dá +10/14/18 ATK acumulado a todos os seus monstros (os de agora e os que vierem). | Sobrevida, Fúria, HP alto. |
| ⚖️ Balança | Com deck menor que o do rival, monstros entram com +100/150/200 HP. | Recuperação em desvantagem. |
| 🗝️ Chave | Ao descartar cartas do deck rival, todos os seus monstros em campo ganham +100/150/200 ATK por carta. | Mill / Perfurante / Ataque Direto. |
| 📿 Colar | Se o topo é um monstro sem vantagem contra o rival da zona, olha 4/6/8 cartas e traz um de força parecida (≥75%) com vantagem elemental. | Elementos mistos. |

**Regras técnicas**
- Declarativo em `js/relicsData.js`; ganchos em `battleEngine.js` (`getStats`, `executeStrike`, `millDeck`, `stepDraw`, `castSpell`) leem só `relicValue(id, nível)`. O motor segue puro e emite `relics_ready` e `relic_proc`.
- Rivais usam relíquias pela dificuldade e pelo nível (`relicPlanFor`: no máx. nível − 2; 1 a partir de d 15, 2 de 21, 3 de 28; Nv 2 de relíquia a partir de d 23, Nv 3 de 33), as preferidas do duelista primeiro (Pegasus = Olho, Kaiba = Balança…).
- Feedback: barra de ícones (rival no cabeçalho, sua ao lado do medidor), ícone pisca + número na unidade a cada disparo, cartão de ativação só no 1º disparo de cada relíquia no duelo, timbre próprio em `sound.playRelic`. Disparos frequentes vão só para o registro (não para o ticker).
- Balanço (simulação headless, deck espelho fases 11–13, 300–400 duelos): Nv 1 ≈ +4 a +20 pontos, Nv 3 ≈ +10 a +35; Chave e Colar ≈ 0 em decks temáticos mas +6/+11 (mill) e +20/+29 (elementos mistos) nos decks certos. Nenhum empate (máx. 226 batidas).
- Save: `save.relics = { owned: {id: nível}, equipped: [id…], fragments }`, sanitizado em `storage.js` (ids válidos, nível 1–3, equipadas ⊆ obtidas, ≤ 3).

## 9. Conquistas e Coleções (implementado)

Metas de longo prazo para quem coleciona: aba própria **Troféus** no console (rótulo curto para caber na barra do celular; título do painel "Conquistas e Coleções"). Atende ao pedido "ter os 3 Blue-Eyes; ter os monstros dos protagonistas; assinaturas dos duelistas lendários".

**Tipos** (fonte única declarativa em `js/achievementsData.js`)
- **Coleções (26):** conjuntos de cartas. Exigência = id ou lista de reimpressões (ex.: Blue-Eyes `001`/`887`, Mago Negro `035`/`865`, cujas cópias somam). `copies` exige várias unidades da mesma carta: o **Trio de Olhos Azuis** pede 3 cópias do Dragão Branco de Olhos Azuis em `save.collection`.
  - Protagonistas: Trio de Olhos Azuis, Ases do Anime (Blue-Eyes + Mago Negro + Olhos Vermelhos), Legado dos Olhos Azuis, Mestres da Magia Negra, Olhos Vermelhos.
  - Lendários: Deuses Egípcios, Exodia, Guerreiros Magnéticos, Guardião do Portão, Soldados do Caos, Mil Olhos, Tábua do Destino, Bestas de Cristal, Valquírias.
  - Assinaturas: Yugi, Kaiba, Joey, Mai, Pegasus, Weevil, Rex, Mako, Bandit Keith, Espa Roba, Bakura, Marik (monstros e cartas marcantes de cada um que existem no acervo).
- **Conquistas (20):** usam só contadores que já estão no save: cartas diferentes no Fichário (100/300/600/900), 1 de cada raridade, ter uma SEC, 10 UR diferentes, vitórias (50/250), melhor sequência (10/25), monstros destruídos (1.000), vencer Pegasus (Fase 10) e Marik (Fase 13), as 7 Relíquias, boosters abertos (10/50/200), UR/SEC tiradas (10), primeira venda no Mercado.

**Recompensas**
- DP (300 a 8.000), às vezes um **booster grátis** (abre na hora no Teatro, conta para garantia e estatísticas, sem cobrar DP) e um **título** (🎖️). O primeiro título resgatado vira o ativo; o jogador troca no seletor "Título" da aba.
- Cada item é resgatado **uma vez**: o resgate grava `save.achievements.claimed[id] = timestamp` e salva **antes** de entregar a recompensa (clique duplo ou recarga não paga de novo).

**UI e feedback**
- Cartões de altura estável: ícone, descrição (2 linhas fixas), miniaturas das cartas do conjunto (uma por cópia exigida; as que faltam com a arte apagada, classe `silhouette` como no Inspetor; clique abre o Inspetor), barra X/Y, recompensas e botão **Resgatar**.
- Filtros: Todas · Coleções · Assinaturas · Conquistas · Prontas (N).
- Ponto na aba (`#ach-dot`) quando há algo para resgatar; toast especial quando um item fica pronto. Ao resgatar: fanfarra `sound.playAchievement` (maior com booster ou ≥ 1.500 DP), moedas voando até o HUD, brilho no cartão e toast.
- Desempenho: nada roda em tick de combate. `AchievementView.refresh()` só é chamado quando a coleção muda (Teatro fechado, mercado), ao fim de cada duelo e ao vender; a lista só é montada com a aba aberta.

**Regras técnicas**
- Save: `save.achievements = { claimed: {id: timestamp}, title: id|null }`, sanitizado em `storage.js` por `sanitizeAchievements` (só ids existentes, timestamps positivos, título só se resgatado). Saves antigos ganham o default vazio.
- Validação: `node sim/achievements_check.mjs` confere todo id de carta contra `data/cards.json`, reimpressões com o mesmo nome, packs válidos e `progressOf`/`isComplete` com coleções fictícias.

---

## 10. Duelistas, níveis e secretos (implementado)

Substitui a campanha linear de 13 fases. Fonte única declarativa: `js/duelistsData.js` (lido por `cardData.getDuelistInfo/getWaveConfig`, `main.js`, `ui.js`, `economy.js`, `relicsData.js`, `achievementsData.js`).

**Desafio = `slug:nível`** (ex. `seto-kaiba:3`), chave estável no save; Torneio Infinito = `inf:N`. Cada duelista tem **5 níveis**. Dificuldade `d = rank + 2,4 × (nível − 1)` (rank 1..13 dos base, secretos em ranks intermediários). Tudo do rival sai de `d`: janela de poder das cartas (a curva das 13 fases antigas até 13; depois piso 4500 sem teto), prêmio (`rewardFor`: fases antigas até 13, depois +140/ponto), equipamentos, relíquias, nível do campo e um **bônus plano de ATK/HP** (`BONUS_CURVE`, calibrado por simulação). Cada nível ainda põe **cartas-assinatura** (`aces`, ex. Kaiba Nv 2 = Blue-Eyes, Marik Nv 5 = Rá) e, a partir do Nv 2, o campo clássico que mais combina se o duelista não tem um próprio. Decks continuam 30 cartas, máx. 3 cópias, Magias 1, sem Campo/Equipamento no deck.

**Regra de desbloqueio:** **Nv 2–5 de um duelista abre ao vencer o nível anterior DELE** (a parede é o próprio duelista, sem exigir vencer outro). O **Nv 1** segue a corrente da escada: abre quando o duelista está revelado e a maior dificuldade já vencida é ≥ d − 1 (vencer o duelista k abre o k+1). A escada é monotônica por construção (mesma regra para todos). **Infinito:** abre com os 13 base no Nv 5; Torneio N tem d = 22,6 + N e os base se revezam como rival.

**1ª vitória por nível** (`LEVEL_FIRST_CLEAR`): Nv 2 +1× prêmio, Nv 3 +2× e +1 Fragmento, Nv 4 +3× e +2, Nv 5 +5× e +3. Relíquias e slots ficam em desafios fixos (§8).

**Elenco só Duel Monsters** (decisão do criador: GX/5D's — Jaden, Alexis, Jessie, Aster, Akiza, Shay, Vagabond — saíram). Arte de todos vem do pacote DM (rosto, poses de vitória/derrota e busto).

**Duelistas base (13, ordem antiga):** Mokuba, Téa, Joey, Weevil, Rex, Mako, Mai, Espa Roba, Bandit Keith, Pegasus, Kaiba, Yami Yugi, Marik.

**Secretos (21):** aparecem como “???” com silhueta escura do retrato e a condição com progresso. Ao cumprir: toast com o retrato saindo da silhueta (GSAP com fallback), som próprio (`playSecretReveal`). Condições (`unlock`): Tristan — vença Téa Nv 1; Serenity — vença Joey Nv 1; Bonz — destrua 150 monstros; Yugi Muto — abra 10 boosters; Para — vença Joey Nv 2; Solomon — 150 cartas no Fichário; Duke Devlin — vença Mai Nv 1; Umbra — sequência de 10 vitórias; Bakura — 100 vitórias; Arkana — tenha um Mago Negro; Rebecca — revele 5 secretos; Rare Hunter — tenha uma peça de Exodia; Odion — vença Kaiba Nv 1; Ishizu — vença Marik Nv 1; Noah — vença Kaiba Nv 2; Valon — vença Mai Nv 3; Yami Bakura — vença Bakura Nv 2; Alister — vença Kaiba Nv 3; Yami Marik — todos os base no Nv 2; Rafael — vença Yami Yugi Nv 2; Dartz — todos os base no Nv 3. Decks temáticos só com cartas existentes (Rare Hunter Nv 1 = as 5 peças de Exodia).

**Retratos** (`js/portraits.js`, `ui/duelists/faces.webp` + `atlas.json`, gerados por `tools/build_duelists.py`): substituem todos os emojis de duelista (cabeçalho da arena, VS, banner de fim, campanha, toasts, modal offline). Tamanho inteiro por contexto (`--pt`), borda na cor do duelista com canto suave, desenho suave (sem pixelated). O jogador não tem retrato. **Expressões ao vivo:** neutro; feliz quando o rival invoca SR+ ou vence; bravo quando um monstro dele morre ou leva ≥ 50% do HP num golpe; surpreso quando UR/SEC entra do seu lado; preocupado com o deck dele ≤ 8; envergonhado quando perde. Troca só a posição do fundo (zero layout) + pulinho GSAP e um blip baixo (`playPortraitMood`).

**Aba Duelo (UI):** sem título “Campanha”, sem registro longo e sem painel de estatísticas (o ticker curto da arena fica). (1) **Cabeçalho do rival** (altura fixa): sempre o **rosto** (expressão ao vivo; nunca a pose de corpo), grande, moldura dupla na cor dele; nome + título + “Nv N/5”; **PODER** grande com rótulo fácil/parelho/difícil/brutal, cor e ícone (tooltip com a fórmula); “Vitória +X DP” / “Derrota −Y DP”; histórico só contra ele (V/D somando os 5 níveis, % e os últimos 10 neste nível); **5 fichas de nível** (🔒 bloqueado com dica de como liberar, ★ liberado brilhando, ✓ vencido, ▶ atual; tooltip com poder e prêmio; clicar numa ficha só **pré-visualiza** o nível: o header e o painel de **Drops** mudam, mas a luta NÃO reinicia — a troca só acontece no botão **⚔ Desafiar Nv N** do header, que mostra “Duelando agora” quando já é a luta atual); Infinito usa ◀ Torneio N ▶. (2) **Roleta de retratos**: ◀ ▶, ←/→/Home/End, arrastar/swipe; o do centro fica maior, vizinhos menores; secretos bloqueados = silhueta “???” e a condição aparece na legenda quando focados; clicar/focar um duelista já mostra as infos dele no header (pré-visualização, sem trocar a luta; Enter confirma como o botão Desafiar). A pré-visualização e o foco da roleta **não se movem** ao vencer/perder: só seguem a luta quando você confirma um novo desafio. Abaixo da roleta, o painel **Drops** (atualiza ao trocar duelista/nível): hoje mostra DP e a recompensa da 1ª vitória; **TODO(drops): sistema de drops de cartas/equipamentos por duelista e nível**. (3) **“Todos os duelistas ▾”**: grade de retratos com busca por nome e filtros (Todos, Disponíveis, Novos níveis, Vencidos, Secretos). Contador “X/34 · Nv 5: Y”. No celular o cabeçalho empilha e a lista vira tela cheia.

**Save v5** (elenco DM-only): dados dos duelistas removidos (vencidos, revelados, histórico) são descartados sem tocar DP/cartas/relíquias/fragmentos; se `challenge` apontava para um removido, cai no desafio liberado mais difícil com d ≤ ao antigo (`REMOVED_DUELISTS` guarda a dificuldade antiga); `autoAdvance` fica sempre false. **Save v4:** `challenge`, `beaten {chave: ts}`, `revealed {slug: ts}`, `challengeRecord {chave: {w,l,recent}}`. Saves v1–v3 migram (`migrateLegacyProgress`): fases 1..13 vencidas → Nv 1 dos base; progresso no Infinito antigo (dificuldade 13+N) → todos os desafios base de d ≤ 13+N e os Infinitos novos equivalentes; histórico por fase vira histórico por desafio; relíquias, fragmentos e slots preservados. Secretos cujas condições já valem são revelados em silêncio no carregamento.

**Calibragem** (`sim/tune_ladder.mjs` → `BONUS_CURVE`; relatório `sim/ladder.mjs` → `sim/out/ladder.md`): jogadores virtuais do zero (boosters com pity, montar automático, equipamentos, estrelas, relíquias, derrota custa DP) guardam o deck no momento em que cada desafio abre; o bônus por dificuldade é o que deixa esse deck com ~70% de vitórias (regressão isotônica, não-decrescente em d). Depois, `CHALLENGE_TUNE` (±900 por desafio, `--residual`) corrige temas fortes/fracos. Resultado (6 jogadores, 24 duelos por ponto): win% do deck no momento em que o desafio abre — mediana 79%, quartis 67–88%; 72/155 desafios na faixa 60–80% e 108/155 em 60–90%; Infinito com bônus crescente; nenhuma partida acima de 257 batidas. Ponto de atenção: com a política automática (sempre o próximo desafio, boosters no automático) a escada inteira sai em ~1,1 h a 4x — a economia (1ª vitória por nível, boosters) é generosa.

### 10.1 Poses de fim de duelo e Poder do deck

- **Poses (estilo Duel Links):** no banner de fim de duelo aparece a pose do RIVAL (200×200; 100×100 no celular): `lose` quando você vence (desliza, treme, perde o brilho), `win` (ou `win2` sorteada) quando você perde (slam + tremor da mesa). Também: pose `win` na revelação de secreto (sai da silhueta). O cabeçalho da aba Duelo usa só o rosto. Duelista sem arquivo de pose ganha uma composta (rosto feliz/envergonhado sobre o corpo base do pacote); só o Torneio Infinito usa o emblema ∞. Movimento reduzido = estático; o duelo segue nos bastidores.
- **Fundo do campo e apresentação (`js/backdrop.js`, `ui/duelists/art/`):** a arena tem como fundo a arte grande do rival (opacidade ~0,4 com máscara radial, tinta da cor dele, vinheta, respiração lenta e parallax mínimo; cartas e números seguem legíveis). A arte reage ao humor: feliz = mais brilho, bravo = tinta vermelha + tremor curto, derrotado = apaga/dessatura; movimento reduzido = estática. Só a arte do rival atual é carregada (lazy, crossfade). **Intro** a cada duelo/troca de rival (e na 1ª abertura, ~1,4 s escalado pela velocidade): faixa diagonal "Nome / Título — Nv N", a arte atravessa o campo, raios e flash na cor dele, e some deixando o fundo suave. **Fim do duelo em tela cheia:** você vence = pose `lose` do rival cai ocupando a altura da arena, a tela dessatura, cacos; você perde = pose `win` em slam gigante com tremor e tinta vermelha; depois a pose recua atrás do banner de Vitória/Derrota (DP). Todos os 34 têm arte; sem retrato só o Infinito (emblema ∞). Arquivos: `art/<slug>.webp` (busto), `art/<slug>.win|lose.webp` (pose grande, só no fim), gerados por `tools/build_backdrops.py`.
- **Poder do deck** = (soma de ATK + soma de HP[DEF] dos monstros) ÷ 2. Rival: stats base + bônus fixo do desafio (`statBonus`, somado a ATK e HP de cada monstro) + Equipamentos da IA. Jogador: Equipamentos. Campo, Relíquias, Sinergia e Magias/Armadilhas ficam fora. Compatibilidade pela razão rival/você: ≤0,85 fácil, ≤1,15 parelho, ≤1,4 difícil, acima brutal. Aparece na faixa da arena, no cabeçalho/fichas/roleta da aba Duelo e no editor de Deck.
- **TODO(poder-magias):** somar o que cada Magia/Armadilha/Campo/Equipamento adiciona de poder ao deck (métrica por arquétipo em `spellProfile`).
- **Calibração medida** (`node sim/power_check.mjs`, 8 decks × 175 desafios × 40 duelos): a razão prevê o win% (Spearman -0,79 geral; curva: ≤0,85 → 95–100%, 0,85–1,15 → ~55–83%, 1,15–1,4 → 19%, >1,4 → ~0%). Parelho real (win ~50%) em razão ≈ 1,09.

## 11. Foil e Mercado

**Implementado (MVP do foil):** o foil vencedor é o **Holo arco-íris** (`data/rules.json` → `foil.type = "holo"`), com **centelhas coloridas quase brancas na moldura**. Cada carta de monstro que cai (duelista ou booster-prêmio) tem **1 em 2.000** (`foil.dropRate = 0.0005`) de vir foil: `save.foil[id]` = nº de cópias foil (contam na coleção; entre as cópias ★0). Foil é só visual: aparece como entrada própria no Fichário (selo FOIL), no deck (as ★ vêm primeiro, depois as foil), na arena (`mon.foil`), nos drops (chip FOIL + toast + som `playFoil`) e **animado no Inspetor** (canvas, inclina com o mouse). Cópias foil **não entram na fusão e não vão ao Mercado** (ele ainda não conhece variantes). Os outros foils testados (Prata, Dourado, Cromado, Glitter, Secret Rare, Galáxia, Prisma, Eclipse e 6 shaders WebGL) foram **removidos**: o jogo tem só o Holo (`js/foil.js`); a página `dev-tools/foil-lab.html` serve para ajustar esse efeito. Versões descartadas estão no histórico do git (commit `bcd0acf`).

**Removido (save v11):** fragmentos, Forja e Estrelas.

**Implementado (cópias únicas, save v10; sem estrelas desde a v11):** no lugar do "save por variante" planejado, cada cópia virou uma **instância** (`save.cards[uid] = { id, foil, gear }`, `js/inventory.js`). Estrela, foil e Equipamentos são da cópia; o deck guarda as cópias (uids); o Fichário agrupa cópias iguais e cada slot abre uma delas; o Inspetor tem o seletor "Suas cópias" e tudo nele (equipar, pôr/tirar do deck, Forja, anunciar) vale para a cópia aberta. A Forja sobe a cópia escolhida (sem escolha: a melhor daquele nível, a do deck primeiro). O **Mercado vende uma cópia** (estrela e foil vão no anúncio; os Equipamentos dela ficam com o vendedor; cópias em qualquer deck não podem ser anunciadas) — funções novas em `supabase/schema.sql`. Migração v9→v10: conserva o total, o equipamento por id vai para a melhor cópia, os decks apontam para as melhores cópias.

**Ainda TODO (decisões fechadas, NÃO implementado):** taxa de 5% do Mercado, demais tipos de foil como drop.

**Foil (estilo shiny)**
- Só cosmético (zero ATK/HP), atributo da **cópia**, raríssimo e caro (50–100× a normal). Chance base **1 em 2.000 por carta dropada**, igual para todas as raridades, sem garantia por azar (contador público de tentativas). Tipo sorteado depois (proposta: Prata 60%, Dourado 25%, Prisma 12%, Eclipse 3%).
- Tipos se distinguem por **forma/movimento + glifo + selo de texto**, não só cor (Prata: faixa diagonal; Dourado: faíscas em cruz; Prisma: dither branco/ciano; Eclipse: inversão de paleta em meia-lua). Sem arco-íris (confunde com SEC). A **borda continua sendo a raridade**; o foil é um brilho de pixel dentro da arte, animado só no Inspetor/Forja (estático em listas/deck); some com `motion-reduced`. Só monstros no início. Sem foil consumível.
- Revelação em tela cheia ao dropar; ao voltar do offline, banner fixo "foil encontrado" na bolsa de drops.

**Fragmentos/Forja/Estrelas:** removidos no save v11 (ver §3.4). Os documentos de estudo (furador, slots, equipamentos por raridade) estão em `docs/`.

**Mercado**
- Venda por **variante** (carta, foil), com snapshot do anúncio. **Taxa de venda de 5%** (sumidouro). **Sem limite diário e sem marca de "obtido por drop"**: posse é posse, comprado ou dropado.
- Feito: o Mercado vende por cópia (foil no anúncio). Falta a taxa.

**Dados / segurança**
- Save v10 (feito): cópias únicas em `save.cards`; migração idempotente com conferência de soma (`sim/instances_check.mjs`).
- No protótipo (amigos, offline) o save segue editável no navegador. **No futuro o jogo terá conta e o servidor será a fonte da verdade** (posse, foil; ledger de itens raros). Padrões de segurança serão definidos depois; foil negociável só com validação no servidor.

**Social/PVP (depois):** vitrine de 6 cartas (com opção de esconder), brilho do foil na arena, contador por tipo, medalhas nas Conquistas, cartão "achei um foil" sem preço.

**Ordem sugerida:** M1 save v9 + Mercado por variante + fragmentos/Forja → M2 foil solo (2 tipos) → M3 foil vendável + Prisma/Eclipse → M4 PVP. Simular antes de cada marco (chance de foil, oferta do Mercado, DP total).

---

## 12. Balanceamento (cartas, efeitos e Magias)

Resumo das decisões e do estado atual: **[docs/BALANCE.md](docs/BALANCE.md)**. Como medir e recalibrar (checklist, `meta_lab`, variantes, escada, relatórios): **[docs/GUIA-TESTES-SIMULACOES.md](docs/GUIA-TESTES-SIMULACOES.md)**. Catálogo com imagens de todas as cartas e as tabelas dos testes: [docs/RELATORIO-CARTAS.md](docs/RELATORIO-CARTAS.md). Histórico por rodada: [docs/resultado-rebalance-efeitos.md](docs/resultado-rebalance-efeitos.md).

**Decisões fechadas do rebalance de efeitos** (referência de comparação: commit `48c0aac`, o original):
- **Objetivo:** a força bruta (os maiores ATK) não pode ser sempre a melhor; decks de efeito precisam ser viáveis no **late/end** (prioridade do criador; no early/mid a força bruta ser boa é aceitável).
- **Primeiro Golpe + Toque Mortífero nunca na mesma carta**: o combo vem de Equipamento **com afinidade** (#301 Guerreiro → Primeiro Golpe; #302 Trevas → Toque Mortífero).
- **Magias de poder clássicas intactas**; 9 Magias/Armadilhas novas (#972–#980). **Mão persistente** (limite 6) no lugar do standby: preenchedores (Ritual pronto, Controle Mental, Reborn) ocupam vaga vazia; o resto espera o momento certo (`spellWorth`); Armadilhas saem da mão. **Perder = golpe sem defesa** (zona vazia levando ataque); deck vazio não perde sozinho. **Rituais viraram jogáveis** (4.1): invocam monstros Ritual azuis, só do duelo, pagando o Cemitério (banido).
- **Deuses Egípcios:** 1 cópia por deck e imunes a Magia (`spellproof`). **Removido:** Dragon Master Knight. **Só-ritual:** os 24 monstros Ritual do GBA, Blue-Eyes Ultimate Dragon e Five-Headed Dragon (F.G.D.). **Todo equipamento é de inventário** (as 11 Equip de deck entraram em `data/gear.json`); raridades: SEC Megamorph/Axe of Despair/7 Completed, UR Horn of the Unicorn/Metalmorph/Legendary Sword/Sword of Dark Destruction/Mundo Toon, resto SR. **Guardiões do Portão:** Sanga, Kazejin e Suijin têm Sobrevida; o Gate Guardian não (3 cópias).
- **Resgate por Tipo** (tribal), **Poder Sombrio** e **Caçador** genéricos por Tipo/Elemento, **Reflexo** como counter da força bruta, mais Fúria/Dreno/Legado e Enfraquecer em SR/UR. Mundo Toon: +1000/+1000 e Ataque Direto 1. Jinzo só anula Armadilhas.
- **Lições:** o deck bruto é "os mais fortes", então qualquer buff em UR/SEC infla a força bruta; decks de uma keyword só falham por falta de corpo (não por valor); mexer em keyword exige conferir se os arquétipos do roster ainda montam deck válido.

