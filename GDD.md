# Game Design Document (GDD) — Yu-Gi-Oh! Sacred Cards Idle

## 1. Visão Geral

**Yu-Gi-Oh! Sacred Cards Idle** é um fan game web de gênero **Idle / Auto-Battler + Colecionador de Cartas (Card Dex)** inspirado em *Yu-Gi-Oh! The Sacred Cards* (Game Boy Advance) e *PokéIdle*, com foco em alto impacto visual (*juiciness*), estética retrô GBA autêntica e progressão contínua sem backend.

### Pilares de Design
1. **Arena Sempre Viva ("Segunda Tela"):** O duelo nunca para enquanto o jogador gerencia seu deck, consulta a Card Dex ou abre boosters.
2. **Estética GBA Perfect Pixel:** Todas as 900 cartas são representadas exclusivamente pelos sprites pixel art originais (`28 × 32` px) com escalonamento inteiro nítido (`1x–4x`), sem sprites separados de monstros.
3. **Leitura Imediata & Alto Feedback (*Juice*):** Cada compra, ativação de magia, cálculo elemental, golpe, quebra de escudo ou abertura de booster tem coreografia visual (Canvas 2D + GSAP) e áudio chiptune sintetizado (Web Audio API).
4. **Efeitos Base Reutilizáveis (Keywords):** Em vez de regras únicas e verborrágicas do TCG oficial, monstros usam um vocabulário enxuto de **Keywords** inspiradas nos seus efeitos reais, facilitando leitura rápida e criação de arquétipos de deck.

---

## 2. Banco de Cartas e Dados (`cards.json`)

- **Total de Cartas:** `900` (numeração oficial `#001`–`#900` de *Yu-Gi-Oh! The Sacred Cards*, extraída via [extract_cards.py](file:///E:/Projetos/Web/ygo-like/extract_cards.py)).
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
- **Condição de Vitória:** A partida termina apenas quando um dos lados fica com **0 cartas no deck**, **0 monstros em campo** e **0 recrutamentos pendentes**. Em caso de destruição mútua simultânea no último monstro, o desempate favorece o jogador.

### 3.2 Fluxo de Turno (Ritmo Passo-a-Passo)
1. **Início do Turno (`TURN_BEGIN`):** Dispara efeitos de início de turno (ex.: `🔥 Fúria` por turno).
2. **Fase de Compra (`DRAW_STEP`):** Preenche as zonas vazias **uma ação por batida** para preservar legibilidade:
   - Se a zona possuir um monstro agendado por **`📣 Recrutar`**, ele entra diretamente nessa zona.
   - Caso contrário, compra do topo do deck:
     - **Monstro:** entra na zona recebendo eventuais buffs/equipamentos pendentes naquela coluna.
     - **Magia / Ritual / Armadilha:** voa do deck ao centro, ativa seu efeito assinatura com cut-in + VFX e vai ao Cemitério (exceto Equipamentos acoplados, que acompanham o monstro até sua morte), continuando a compra até preencher a zona com um monstro ou acabar o deck.
3. **Fase de Combate (`COMBAT_CALC` → `COMBAT_STRIKE` por coluna `0 → 1 → 2`):**
   - **Tempo 1 (Cálculo Elemental):** Destaca a coluna ativa, ilumina os elementos e exibe o banner de vantagem (`VENCE ▶ INICIATIVA` ou `NEUTRO • SIMULTÂNEO`).
   - **Tempo 2 (Impacto):**
     - O `ATK` bate no `HP (DEF)` do oponente. **Todo dano persiste entre turnos.**
     - **Vantagem Elemental (Iniciativa / First Strike):**
       $$\text{Fogo} > \text{Vento} > \text{Terra} > \text{Trovão} > \text{Água} > \text{Fogo}$$
       Quem possui vantagem ataca primeiro; se abater o alvo, **não sofre contra-ataque**.
     - **Zona Oposta Vazia:** O monstro faz **Ataque Direto**, descartando **1 carta** do topo do deck adversário. Se o deck adversário já estiver vazio (`0`), o monstro **flanqueia** o primeiro monstro inimigo ainda vivo em outra coluna (regra anti-empate infinito).

### 3.3 Sinergia de Tipo
- Se **2 ou mais monstros** nas 3 zonas de um lado compartilharem o mesmo **Tipo** (ex.: Dragão, Mago, Guerreiro), todos os monstros ativos daquele lado ganham **`+200 ATK` e `+200 HP`** (**`+400`** com os 3 do mesmo Tipo) enquanto a sinergia estiver ativa.
- **Traço de Tribo:** com a sinergia ativa, os monstros **daquele Tipo** ganham também uma keyword do Tipo (`TRIBE_TRAITS` em `js/rulesData.js`), por exemplo Guerreiro = Disciplina (Fúria por abate), Demônio = Pacto (Dreno), Máquina = Blindagem (Reflexo), Inseto = Enxame (Toque Mortífero), Fada = Bênção (aura de HP). Nenhum traço dá Perfurante (em 3 monstros vira vitória por deck vazio).

### 3.4 Estrelas (fusão de cópias)
- Cada carta (todas as cópias do mesmo id) sobe de **★1 a ★7**; cada estrela dá **+5% do ATK e do HP base** (★7 = +30%).
- Subir para ★n consome cópias livres (fora do deck salvo) em progressão exponencial — ter a carta em ★n custa `2^(n−1)` cópias no total (★2 = 2, ★3 = 4 … ★7 = 64) — mais DP pela raridade (Comum 20 → Secreta 2.000, ×2 a cada nível).
- É progressão de endgame (cópias exponenciais), mas dá para fundir cartas fracas logo no começo; é o destino das cópias repetidas.

### 3.4b Equipamentos de inventário (`js/gearData.js`)
- As **Equip Spells não entram no deck**: no Inspetor de um monstro (🗡 Equipamentos) você equipa um Equipamento da coleção; vale para todas as cópias daquele monstro e ele já entra equipado no duelo (chip do equipamento na carta, brilho de aço e tinido na entrada).
- Bônus = ATK/HP da carta × 1,6, **×1,5 com afinidade** (Tipo/Atributo do jogo original: Legendary Sword → Guerreiro, Dragon Treasure → Dragão…); Mestre de Armas dobra. Bônus plano: ajuda mais monstros fracos com bons efeitos.
- Slots: **1 no ★1, 2 no ★3, 3 no ★5**. Cada cópia de Equipamento fica presa a 1 monstro (não pode ser vendida enquanto equipada). Botão **🗡 Equipar automático** no editor.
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
| **Campos** | `Forest`, `Wasteland`, `Mountain`, `Sogen`, `Umi`, `Yami` | **Não entram nos 30.** Cada deck tem um **slot de Campo** próprio; o campo já começa ativo e dá `+200 ATK / +200 HP` aos monstros do dono dos tipos do campo (Yami também tira `-200` das Fadas). Os duelistas temáticos (Weevil, Rex, Mako, Mai, Pegasus, Kaiba, Yugi, Marik) e o Torneio Infinito têm campo. Os 27 campos novos de Tipo/Atributo, níveis, pureza e efeitos estão na seção 3.5; novos campos são uma linha em `FIELD_DEFS` (`js/fieldsData.js`) + `python gen_field_art.py && python build_art.py`. |
| **Curas** | `Red Medicine`, `Dian Keto` | Colunas de luz esmeralda curam todos os aliados feridos. |
| **Bolas de Fogo** | `Sparks`, `Hinotama`, `Ookazi`, `Tremendous Fire` | Cometa flamejante atinge o inimigo mais forte (`-350` a `-850 HP`). |
| **Mill / Pot** | `Pot of Greed` (#789) | Descarta cartas do deck inimigo e buffa um aliado. |
| **Selos / Luz** | `Swords of Revealing Light`, `Crush Card Virus` | Reduz ATK de todos os inimigos em campo. |
| **Dano em Área** | `Harpie's Feather Duster`, `Acid Rain`, `Heavy Storm` | Rajada causa `-550 HP` em todos os inimigos. |
| **Rituais** | Rituais GBA (#665–#700, etc.) | Abençoa aliado (`+400 ATK/HP`) ou revive do Cemitério se vazio. |
| **Armadilhas** | `Acid Trap Hole`, `Widespread Ruin`, `Bear Trap` | Explode o inimigo mais forte (`-750 HP`) ou reduz ATK + dano. |

---

## 5. Sistema de Efeitos Base (Keywords de Monstros)

Definido declarativamente em [js/effectsData.js](file:///E:/Projetos/Web/ygo-like/js/effectsData.js). **Decisão fechada:** não existe keyword de `Entrada` (*Battlecry*).

| Ícone | Keyword | ID Técnico | Regra Exata |
|---|---|---|---|
| 🗡️ | **Perfurante `X`** | `piercing` | Ao derrotar um inimigo em combate, descarta `X` cartas do topo do deck adversário. |
| ☠️ | **Toque Mortífero** | `deathtouch` | Ao causar dano de combate a um monstro, destrói-o imediatamente (salvo por `Sobrevida`). |
| 🛡️ | **Sobrevida** | `sturdy` | Ao levar golpe letal estando com `HP > 1`, resiste com **1 HP**. Com `1 HP`, morre no próximo golpe. |
| 📣 | **Recrutar (`Tipo`)** | `recruit` | Ao morrer, busca o **monstro mais forte do Tipo específico** no deck e o coloca na mesma zona no **próximo turno**. |
| 👻 | **Ataque Direto** | `direct_strike` | Ataca o deck rival diretamente (`-1 carta`), **não causa dano ao monstro oposto**, mas **leva o ataque dele normalmente** *(se deck rival = 0, combate normalmente)*. |
| 🪞 | **Reflexo `X%`** | `reflect` | Devolve `X%` do dano de combate recebido ao atacante. |
| 🔥 | **Fúria `+X`** | `fury` | Ganha `+X ATK` permanente por turno (`trigger: "turn"`) ou por abate (`trigger: "kill"`). |
| 🩸 | **Dreno `X%`** | `lifesteal` | Cura o próprio HP em `X%` do dano causado em combate. |
| 🌟 | **Aura** | `aura` | Enquanto vivo, buffa aliados do mesmo Elemento ou Tipo (`+atk`/`+hp`). |
| 🚫 / ✨ | **Anula Armadilhas / Imune** | `negate_traps` / `spellproof` | `Jinzo` anula todas as Armadilhas inimigas; `Imune` ignora dano/debuff de Magias e Armadilhas rivais. |
| ⚰️ / 🐉 / ⚔️ | **Escala Especial** | `grave_power` / `dragon_slayer` / `equip_master` | Ganha ATK por Cemitério, por Dragões inimigos ou dobra bônus de Equipamentos. |

---

## 6. Progressão Idle, Economia e Telas

1. **Campanha de Duelistas (Ondas):** 13 duelistas clássicos (*Tristan Taylor* até *Marik Ishtar*, cada um com avatar, título, cor e deck temático determinístico de 30 cartas) + **Torneio Infinito** escalável após a Fase 13 (recompensa `650 + 140 × N`).
   - Vitórias dão **DP (Duel Points)**; as moedas saem do banner de vitória e voam até o HUD, e o contador sobe quando a última chega. Derrotas dão ~15% do DP (mín. 5).
   - **Avançar sozinho** após vencer (opcional) e clique em qualquer fase liberada para trocar de duelista na hora. Sequência de vitórias e recorde ficam nas estatísticas.
2. **Raridades (5):** N Comum (cinza), R Rara (azul), SR Super Rara (dourado/laranja), UR Ultra Rara (azul + roxo) e **SEC Secreta** (prisma arco-íris). Comum→UR vêm do poder (ATK+HP), com +1 degrau para quem tem keyword; magias “de tabuleiro” (Raigeki, Dark Hole, Monster Reborn, Change of Heart) são UR. **SEC = monstros com ATK 4000+**: Obelisk, Slifer, Ra, Five-Headed Dragon, Dragon Master Knight e as Blue-Eyes Ultimate Dragon (7 cartas). Ícones pixel art N / R / SR / UR / SEC (adaptados de `ui/raritys`; o SEC foi desenhado no mesmo estilo) aparecem na Dex, no deck, no inspetor, na loja e no teatro.
   - **Bordas e auras seguem as cores dos ícones**, com movimento crescente: N estática, R com aura pulsando, SR com faixa de luz correndo, UR com borda azul↔roxo girando, SEC com prisma girando e aura trocando de cor. Movimento reduzido deixa tudo estático (cores mantidas). Foil nas cartas fica para depois.
   - **SEC no duelo:** entrada com flash, anéis prismáticos, pilar de luz, tremor e fanfarra própria. No teatro: pausa dramática mais longa, raios arco-íris, confete prismático e acorde de duas oitavas.
   - **Cartas montadas pelo jogo:** a ilustração 22×22 recebe uma moldura pixel art pelo tipo **no jogo**: Normal (amarela, sem keyword) e Efeito (laranja, com keyword — mesmo que seja Normal no TCG), Magia (verde-água) e Armadilha (magenta). Fusão e Ritual do TCG **não** têm moldura própria enquanto o jogo não tiver essas mecânicas. A faixa inferior traz a gema do elemento e a da raridade; SR/UR/SEC ganham cantos coloridos na cor da raridade.
   - **Feedback de efeitos:** toda keyword que dispara mostra um cartão de ativação com a art de quem ativou, o nome do efeito e o que ele fez (“Sobrevida — resistiu com 1 HP”). Efeitos contínuos (Aura, Anula Armadilhas, Imune…) se anunciam ao entrar em campo. 📣 Recrutar vira uma sequência: cartão do efeito → fantasma do monstro aponta para o deck → a carta mais forte do tipo sai do deck e se revela → vira a ficha “entra no próximo turno” na zona → no turno seguinte entra com pilar de luz e fanfarra. Os cartões têm duração mínima em tempo real para serem legíveis a 4x.
3. **Loja de Boosters + Teatro Full-Screen:**
   - 3 pacotes de **5 cartas**: *Cidade das Batalhas* 60 DP (garante 1 Rara), *Duelista Veterano* 150 DP (garante 1 Super), *Cartas Sagradas* 360 DP (garante 1 Ultra Rara). SEC só sai no Veterano (~1 a cada 157 pacotes) e no Cartas Sagradas (~1 a cada 17). As chances por carta aparecem no pacote com os ícones.
   - **Garantia (pity) global:** Super Rara garantida a cada 8 pacotes sem uma; Ultra Rara (ou Secreta) a cada 25. Medidores na loja mostram quanto falta.
   - Teatro (a arena segue duelando atrás): pacote foil que inclina com o mouse e brilha na cor da melhor raridade dentro (SR/UR/SEC), três puxões antes de rasgar, cartas viradas para baixo com aura da raridade, pausa dramática antes de SR/UR/SEC (mais longa quanto mais rara), raios e tremor em UR/SEC, selo **NOVA**, “Virar todas” (vira tudo de uma vez; só a melhor carta mantém a pausa dramática), **Pular abertura** (cartas aparecem já viradas, com um único estouro da melhor raridade), opção **Sempre pular** e “Abrir outro”. Clicar numa carta revelada abre o Inspetor por cima do teatro.
4. **Mercado entre jogadores:** cópias extras ficam na coleção. Com uma conta (só nome de usuário + senha), o jogador anuncia cópias livres por DP e compra as dos outros; o DP das vendas chega sozinho, mesmo offline. Preço sugerido por raridade: 15/40/120/400/1500 DP (N→SEC). O save também fica na nuvem.
5. **Ganhos offline:** ao voltar (após ≥ 3 min e com ao menos 1 vitória), o jogo credita 20% do DP/min da maior fase vencida, limitado a 8 h, num modal “Bem-vindo de volta”.
6. **Gerenciador de Deck (estilo deck editor):** o deck aparece em **grid de 30 slots** (monstros → magias → armadilhas; slots vazios tracejados) com o **slot de Campo** ao lado; a coleção fica numa **lista de busca** à direita (busca por nome/número/tipo, filtros de categoria — inclusive Campo —, elemento e ordenação; mostra “no deck/disponíveis”). Um painel de prévia mostra a carta sob o mouse (art, tipo, ATK/HP, keywords, bônus do campo). Clique adiciona/tira, **botão direito ou do meio** abre o Inspetor, e dá para **arrastar** cartas entre a lista e o deck. **Montar automático** também escolhe o campo que mais combina. O deck só é salvo com 30 cartas; o campo salva na hora.
7. **Card Dex (`X/900`):** 60 por página, filtros em **botões** (todas/obtidas/faltando/novas e raridade por ícone), **ordenação** por Nº, ATK, HP, Poder, Tipo, Raridade ou Novas (com botão para inverter), silhuetas `???` para as não obtidas, selo NOVA e contador na aba. O Inspetor mostra keywords explicadas, atributos, contra quem o elemento vence e as ações de criar/pôr/tirar do deck.
8. **Persistência:** auto-save no `localStorage` (`sacred_cards_idle_save_v1`, `version: 2`, saves antigos migrados com defaults) + Exportar/Importar em Base64 + Apagar progresso.
9. **Controles:** 1x/2x/4x (teclas 1, 2, 4), pausa (Espaço), efeitos sonoros, música chiptune, filtro LCD e movimento reduzido nas Configurações.

---

## 7. Direção Audiovisual & Perfect Pixel

- **Paleta:** Marrom mogno escuro (`#0d0704` / `#28190f`), dourado antigo (`#e6b84c` / `#fff0a8`), feltro verde-esmeralda de duelo (`#162b21`) e bordas duplas estilo menu GBA.
- **Perfect Pixel:** `image-rendering: pixelated` (declarado por último), escalas exclusivamente inteiras (`1x=28×32`, `2x=56×64`, `3x=84×96`, `4x=112×128`) ajustadas em tempo real pelo `window.devicePixelRatio`, mais filtro opcional **📺 LCD** estilo GBA SP (AGS-101).
- **Áudio:** Sintetizador 100% Web Audio API ([js/sound.js](file:///E:/Projetos/Web/ygo-like/js/sound.js)), sem arquivos MP3 externos, com controle separado de efeitos e música (loop chiptune em Lá menor) na barra superior.
- **Filtro LCD em todas as cartas:** quando ligado, a grade de 1 texel vale na arena, no cut-in, no inspetor, no teatro de boosters, no deck editor e na Dex (o período da grade acompanha o tamanho de cada sprite).
- **Cliques padronizados:** clique esquerdo numa carta sempre abre os detalhes (arena, Dex, booster revelado, deck editor). No deck editor, o **botão direito** põe (lista) ou tira (deck/campo) a carta; arrastar também funciona.

---

## 8. Relíquias do Milênio (implementado)

Camada de meio para fim de jogo, no espírito dos *jokers* de Balatro e parecida com o slot de Campo: fica **fora do deck**, já começa ativa e **muda regras**, não só números. A decisão do jogador é *quais* relíquias combinar com *qual* deck. Aba própria **Relíquias** no console.

**Slots e obtenção** (`RELIC_REWARDS`, `relicSlotsFor` em `js/relicsData.js`)
- 1º slot ao vencer Pegasus (Fase 10), 2º ao vencer Marik (Fase 13), 3º no Torneio Infinito 10 (fase 23).
- 1ª vitória: Pegasus → 👁️ Olho, Kaiba (11) → ⚖️ Balança, Yugi (12) → 🔺 Enigma, Marik (13) → 🪄 Cetro. Infinito 3 → ⭕ Anel, Infinito 6 → 🗝️ Chave, Infinito 10 → 📿 Colar. Uma relíquia nova entra sozinha num slot livre.
- Níveis 1→3 com **Fragmentos do Milênio** (1 por vitória no Torneio Infinito, +1 a cada 5 fases) + DP: Nv 2 = 5 🧩 + 600 DP, Nv 3 = 12 🧩 + 1600 DP.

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
- Rivais do Torneio Infinito usam relíquias (1 a partir do Inf 2, 2 no Inf 8, 3 no Inf 15; nível sobe a cada 10 fases).
- Feedback: barra de ícones (rival no cabeçalho, sua ao lado do medidor), ícone pisca + número na unidade a cada disparo, cartão de ativação só no 1º disparo de cada relíquia no duelo, timbre próprio em `sound.playRelic`. Disparos frequentes vão só para o registro (não para o ticker).
- Balanço (simulação headless, deck espelho fases 11–13, 300–400 duelos): Nv 1 ≈ +4 a +20 pontos, Nv 3 ≈ +10 a +35; Chave e Colar ≈ 0 em decks temáticos mas +6/+11 (mill) e +20/+29 (elementos mistos) nos decks certos. Nenhum empate (máx. 226 batidas).
- Save: `save.relics = { owned: {id: nível}, equipped: [id…], fragments }`, sanitizado em `storage.js` (ids válidos, nível 1–3, equipadas ⊆ obtidas, ≤ 3).
