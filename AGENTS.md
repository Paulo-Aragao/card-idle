# AGENTS.md — Guia de Engenharia e Decisões do Projeto

Este documento orienta agentes de IA e desenvolvedores sobre a arquitetura, restrições técnicas e decisões de game design já fechadas no projeto **Yu-Gi-Oh! Sacred Cards Idle**. Leia este arquivo e o [GDD.md](file:///E:/Projetos/Web/ygo-like/GDD.md) antes de fazer alterações estruturais.

---

## 1. Stack e Como Rodar

- **Stack:** HTML5 + CSS3 + JavaScript ES6 Modules puro (**zero build step, zero bundler, zero `node_modules`**).
- **Dependência externa única (CDN):** `GSAP 3.12.5` via `<script defer>` em `index.html` (todo uso de `window.gsap` deve ter fallback seguro caso esteja offline).
- **Servidor local:** O jogo faz `fetch` de `data/*.json` (cartas, efeitos, campos, relíquias, escada…) e os módulos usam *top-level await* (`js/dataStore.js`), portanto precisa ser aberto via HTTP local:
  ```powershell
  python -m http.server 8080
  # Abrir: http://localhost:8080
  ```
- **Pipeline de dados (Python):** [tools/extract_cards.py](file:///E:/Projetos/Web/ygo-like/tools/extract_cards.py) recorta as 9 folhas `sources/gba-sheets/…Cards <início>-<fim>.png` em `cards/001.png`..`cards/900.png` (`28 × 32` px) e gera `data/cards.json` cruzando Yugipedia + YGOProDeck API.
- **Pipeline de arte (Python):** [tools/build_art.py](file:///E:/Projetos/Web/ygo-like/tools/build_art.py) recorta só a ilustração `22 × 22` (x=3..24, y=3..24) de cada `cards/NNN.png` para `art/NNN.png` + `art/atlas.png` (30 colunas, carregado pelo jogo numa requisição) e converte os ícones `ui/raritys/{N,R,SR,UR}.png` em pixel art `18 × 9` e desenha o SEC no mesmo estilo (`ui/raritys/px/{common,rare,super,legend,secret}.png`). Rode `python tools/build_art.py` sempre que mudar uma folha de `cards/`.

### Onde cada coisa mora (convenção para escalar)
- **Raiz:** só `index.html`, `styles.css`, `README.md`, `AGENTS.md`, `GDD.md`. Nada de script ou fonte solta.
- `js/` código do jogo (`*Data.js` = só lógica sobre `data/`) · `data/` números/ids/textos (JSON) · `art/`, `cards/`, `ui/` assets gerados ou finais.
- `tools/` pipelines Python (cartas, arte, duelistas) — ver [tools/README.md](tools/README.md). `sources/gba-sheets/` = folhas originais do GBA (entrada do `extract_cards.py`).
- `sim/` simulações/validações Node · `dev-tools/` editor visual e laboratório de foil (`dev-tools/foil-lab.html`) · `supabase/` SQL · `archive/` conteúdo fora do jogo.
- Arquivo novo? Código de jogo → `js/`; script de build/geração → `tools/`; ferramenta só para dev → `dev-tools/`; dado → `data/`.

---

## 2. Mapa de Arquivos

| Arquivo | Responsabilidade |
|---|---|
| `index.html` | Shell "segunda tela": HUD (DP, Fichário, velocidade, pausa, áudio, conta), Arena sempre viva, Console de abas (Duelo/Boosters/Deck/Fichário (antiga Card Dex)/Relíquias/Mercado), Teatro de Boosters e modais (Inspetor, Configurações/Save, Offline, Perfil/Conta, Anunciar). Aba Duelo: `#foe-card` (cabeçalho do rival), `#carousel`/`#car-track`/`#car-caption` (roleta) e `#all-panel` (lista rápida). |
| `styles.css` | Tema "Portátil" (videogame de bolso escuro: base "Reino das Sombras" + camada no fim do arquivo que redefine os tokens; carcaça grafite `--shell`, cada painel é uma tela com moldura `--bezel` e canto inferior direito largo, LED/filetes, DP e coleção em visor LCD `--lcd`, ação principal magenta `--a-btn`; tokens no `:root`: superfícies `--wood-*`/`--well`, linhas `--line*`, raios `--r-*`; fonte única Jost, itálico nos títulos), variáveis `--pp-w1..4` / `--pp-h1..4` / `--pp-cell` / `--pp-hair`, `body.lcd`, `body.motion-reduced|motion-full`, raridades (`.r-*`, `.rar-*`, `.aura-*`). |
| `js/main.js` | Bootstrap (`SacredCardsIdleApp`): liga `BattleEngine` + `BattleClock` + `ArenaView` + `GameUI` + `CollectionView` + `BoosterShop`; economia (DP — moeda única, desbloqueio de fases, ganhos offline), configurações e áudio no primeiro gesto. Com a aba oculta não enfileira coreografia (só `sync` ao voltar). |
| `js/cardData.js` | Carrega/normaliza as 900 cartas, `spellProfile` das 127 magias/armadilhas, raridade (`RARITY`), deck inicial, duelistas (`getDuelistInfo`, `getWaveConfig`), `BOOSTER_PACKS`, `PITY_RULES`, `openBoosterPack`, `autoBuildDeck`, `createRng`. |
| `js/rulesData.js` | **Fonte única das regras de balanceamento**: `RULES` (sinergia por quantidade, Sobrevida 1x, iniciativa alternada, `spellCopies` = toda Magia 1 cópia, `equipMult`), `LIMITED`/`maxCopies` (usa `registerSpellIds`, preenchido por `loadCardDatabase`), `TRIBE_TRAITS` e `FOIL` (+ `LEGACY_STARS`, só para migrar saves v10). O motor e a UI só leem daqui; `sim/variants.mjs` liga/desliga cada regra. |
| `js/gearData.js` | **Equipamentos de inventário**: `GEAR_DEFS` (Equip Spells do GBA + afinidade), `GEAR_RULES` (×1,6, afinidade ×1,5; 1 slot por carta — `slotsFor`, `data/gear.json` `slots`), `gearBonus`/`gearTotal`, `autoGear`. Cartas com `isGear` (e `isField`) têm `offDeck`: nunca entram no deck de 30. |
| `js/fieldsData.js` | **Fonte única das Magias de Campo**: `FIELD_DEFS` (clássicos #330–#335 + 1 por Tipo/Atributo #935–#961), `FIELD_RULES` (níveis, pureza, custo de subir), `AFFIXES`/`AFFIX_TIERS` (efeito sorteado) e o cálculo usado pelo motor (`fieldBonus`, `fieldKeywords`, `fieldCurse`). Arte dos campos novos: `python tools/gen_field_art.py && python tools/build_art.py`. |
| `sim/` | Simulador headless (Node, motor real): `run-all.mjs` roda tudo; `tournament`, `experiments`, `ladder` (escada duelistas × níveis: integridade, curva fixa, progressão do zero), `tune_ladder` (calibra `BONUS_CURVE`/`CHALLENGE_TUNE`), `campaign` (legado: campanha linear antiga), `pvp`, `capacity` (experimento histórico de orçamento, fora do jogo), `fields` (campos novos: níveis/pureza/efeitos), `variants` (A/B de regras). Relatório curado em `sim/RELATORIO-SIMULACOES.md`; `sim/baseline/` = números antes desta branch. |
| `js/ritualsData.js` + `data/rituals.json` | **Rituais jogáveis**: `RITUALS` (Magia → monstro Ritual + custo `need`), `RITUAL_ONLY`, `EXODIA_PARTS`, `ritualCost` (puro), `needText`, `RITUAL_RULES.exodia`. Monstros Ritual têm borda azul e só existem no duelo. |
| `js/relicsData.js` | **Fonte única das Relíquias do Milênio** (`RELICS` com valores por nível, `RELIC_REWARDS` por desafio `slug:nível`, `RELIC_SLOT_KEYS`/`relicSlotsFor(beaten)`, `RELIC_UPGRADE`, `fragmentsForWin(d)`). |
| `js/duelistsData.js` | **Fonte única dos duelistas, níveis e secretos** (sem imports): `DUELISTS` (13 base + 21 secretos, **só Duel Monsters**, tema, campo, `aces` por nível, `unlock`), chaves `slug:nível`/`inf:N`, `difficultyOf`, curva (`powerWindow`, `rewardFor`, `BONUS_CURVE`/`statBonusFor`, `CHALLENGE_TUNE`, gear/relíquias/campo da IA), `challengeConfig`/`challengeInfo`, progresso puro (`isOpen`, `frontier`, `nextChallenge`, `pendingReveals`, `conditionText`) migração das fases antigas (`legacyWaveToKey`, `migrateLegacyProgress`) e do elenco antigo (`REMOVED_DUELISTS` = dificuldade dos 7 GX/5D's removidos, `removedKeyDifficulty`, `nearestOpenChallenge`). |
| `js/portraits.js` | Retratos dos rivais: `loadPortraits()` (atlas + preload), `portraitHTML`, `setPortrait`, `setMood` (só troca `--pt-col/--pt-row`), poses de corpo inteiro (`poseHTML(who,'win'|'lose'|'win2',200|100)`, `hasPose`, `poseCell`; `poses.webp` pré-carregado com o atlas; sem pose → rosto grande na mesma caixa; `.pose-box` no CSS). Monograma quando não há retrato; silhueta para secreto bloqueado. |
| `tools/build_poses.py` | Gera `ui/duelists/poses.webp` (linhas = `atlas.order`, 3 colunas 200×200: vitória/derrota/vitória-2, fundo transparente) e grava `poseCell`, `poseCols` e `poses{win,lose,win2}` (índice da coluna ou null) por duelista no `atlas.json`. Fonte: `ui/duelists-src/DM` (via `tools/duelists_src.py`). Sem arquivo de pose → compõe o rosto (feliz/envergonhado) sobre `base_body.png` (`poseSrc` = arquivo/alt/composto); hoje todos os 34 têm vitória e derrota. |
| `js/backdrop.js` | `FoeBackdrop`: fundo da arena = arte grande do rival (`#foe-backdrop`, atrás das zonas: opacidade ~0,4, máscara radial, tinta da cor dele, vinheta, respiração lenta e parallax mínimo; humor = brilho/tinta vermelha+tremor/apagar) e palco `#foe-stage` (acima das cartas, abaixo do banner) com a intro do rival (faixa diagonal nome/título/nível, arte atravessando o campo, raios, ~1,4 s escalado por `t()`) e as poses grandes de fim de duelo (você vence: pose `lose` cai e a tela dessatura; você perde: pose `win` em slam com tinta vermelha; depois recua atrás do banner `.banner-end`). Só a arte do rival atual fica carregada (lazy, crossfade, descarta a anterior). Web Animations API (sem GSAP); movimento reduzido = fades estáticos. Desenho suave, não pixelated. |
| `tools/build_backdrops.py` | Gera `ui/duelists/art/<slug>.webp` (busto ≤512 px, WebP com alpha, alvo ≤60 KB; fonte: `extras/Cutin002` → `Chara002` → `win_pose`) e `art/<slug>.win|lose.webp` (poses grandes ≤420 px, carregadas só ao fim do duelo); grava `art`/`artPose{win,lose}` no `atlas.json` (último recurso do busto: rosto neutro composto sobre `base_body`; null = fallback rosto desfocado + tinta; só o Torneio Infinito não está no atlas e usa monograma ∞). Apaga `art/` de slugs fora do elenco. |
| `js/cardData.js` — poder | `deckPower(ids, db, opts)` / `deckPowerDetail` / `challengePower(key, db)` / `playerPower(save, db)` / `powerMatchup` / `formatPower`. Poder = (ΣATK + ΣHP dos monstros) ÷ 2; rival inclui `statBonus` do desafio (ATK e HP por monstro) + Equipamentos da IA; jogador inclui Estrelas e Equipamentos. `TODO(poder-magias)`: Magias/Armadilhas/Campo contam 0. UI: `GameUI.renderPowerStrip/powerChip`, `CollectionView.renderPower`, `app.refreshPower()` (só em evento, nunca por tick). Calibração: `sim/power_check.mjs`. |
| `tools/duelists_src.py` | Helper comum dos 3 builds: `ROSTER` (slug → pasta(s) do pacote DM), `import_from(<pacote DM>)` copia só o necessário para `ui/duelists-src/DM` (gitignored), `face_files`, `face_fit` (acha o rosto em `base_body.png` por `cv2.matchTemplate` com máscara), `composite`, `pose_image`, `trim`. Requer Pillow, numpy, opencv. |
| `tools/build_duelists.py` + `ui/duelists/` | Pipeline dos retratos: `python tools/build_duelists.py --import <pasta DM>` (só na 1ª vez) e depois `tools/build_duelists.py && tools/build_poses.py && tools/build_backdrops.py`; fontes em `ui/duelists-src/` (gitignored) → `ui/duelists/faces.webp` (linhas = duelistas, colunas = neutro/feliz/bravo/surpreso/preocupado/envergonhado/extras, 96×96) + `atlas.json` (`face`, `faceCols`, `order`, `duelists{slug:{row,faces}}`). |
| `js/relics.js` | `RelicView`: aba Relíquias (slots, equipar/tirar, melhorar com Fragmentos + DP). |
| `js/achievementsData.js` | **Fonte única das Conquistas e Coleções** (`COLLECTIONS` com ids de cartas e reimpressões, `ACHIEVEMENTS` por contador do save, `progressOf`, `isComplete`, `claimableItems`, `sanitizeAchievements`). Valide com `node sim/achievements_check.mjs`. |
| `js/achievements.js` | `AchievementView`: aba Troféus (progresso X/Y, miniaturas com `silhouette`, Resgatar único, título ativo, ponto `#ach-dot`; `refresh()` só em mudança de coleção/fim de duelo/venda). Booster grátis via `BoosterShop.grantFree`. |
| `data/spells.json` + `tools/gen_spell_art.py` | **Magias/Armadilhas novas (#972+)**: perfil (kind, valores, badge, vfx) em JSON, arte 22×22 gerada por código (degradê + ícone de `ui/icons/`) e cadastro em `data/cards.json`. Kinds novos no motor: `burn_pct` (% do HP máx.), `heal` com `healPct`, `team_buff` (`grants` temporários até `endTurn`, `temp: true`), `ward` (anula as próximas N Magias/Armadilhas inimigas). Toda carta nova precisa de drop em `data/duelists.json`. |
| `js/effectsData.js` | **Fonte única de verdade das Keywords (`KEYWORD_META` e `CARD_EFFECTS`).** Edite aqui para atribuir/remover efeitos em qualquer carta. **Primeiro Golpe + Toque Mortífero nunca na mesma carta naturalmente**: o combo vem de Equipamento (`data/gear.json` → `grants`: #301 dá Primeiro Golpe, #302 dá Toque Mortífero; `gearEffects()` em `gearData.js`, aplicado em `createMonster`). Campos podem ter `keywords` fixas (`fields.json`; Mundo Toon: +1000/+1000 e Ataque Direto 1). **Keyword de equipamento só com afinidade** (#301 = Guerreiro, #302 = Trevas; `gearEffects(ids, monCard)`). Percentuais: `channel.pct`, `rescue.hp` (+ `monsterType: "Any"`), `direct_strike.value`. |
| `js/battleEngine.js` | Motor puro (sem DOM): `BattleEngine.step()` avança uma batida e devolve o atraso sugerido; emite eventos (`match_start`, `summon`, `spell_cast`, `combat_calc`, `strike`, `keyword`, `destroyed`, `direct_attack`, `flank_attack`, `mill`, `synergy`, `match_end`…). `BattleClock` agenda as batidas (1x/2x/4x, pausa, `requestHold`). O timer roda num **Web Worker** (`TickTimer`, sem o estrangulamento de aba oculta) e há **compensação pelo relógio** (`debt`, teto 15 min): atraso real vira batidas extras em lote, então aba aberta sem foco farma igual à ativa; aba fechada não farma (offline é à parte, `economy.js`). |
| `js/arena.js` | `ArenaView`: traduz eventos do motor em coreografia (nós persistentes por `uid`, voo de cartas, cut-in de magia, hit-stop, números em degraus, shatter, banners) e `sync(state)` a cada batida. |
| `js/boosters.js` | `BoosterShop`: loja (medidores de garantia, chances) e Teatro (tilt, rasgo, auras, flip, pausa dramática, resumo, abrir outro). |
| `js/collection.js` | `CollectionView`: deck editor (grid de 30 + slot de Campo, lista de busca, prévia sob o mouse, arrastar/soltar, botão direito/meio = Inspetor; salva só com 30), Fichário (antiga Card Dex) paginado com filtros em botões e ordenação, Inspetor (sem texto original da carta; `inspect(id, {reveal})` mostra a art de cartas vistas no duelo/booster). |
| `js/ui.js` | `GameUI`: HUD com contadores animados e moedas, abas, aba Duelo (`renderFocus` = cabeçalho do rival com rosto, poder, ±DP, histórico só contra ele e `levelChips`; `renderCarousel`/`bindPicker` = roleta; `renderAllGrid` = lista rápida com busca/filtros), `renderProfile` (estatísticas globais no modal Perfil), ticker da arena, configurações/save e modal offline. |
| `js/foil.js` | Foil **Holo arco-íris** (único tipo no jogo, `data/rules.json` → `foil`): efeito pixel-a-pixel sobre o texel da carta 28×32 + centelhas na moldura; usado no Fichário, deck, arena e Inspetor (animado só no Inspetor). Ajuste visual em `dev-tools/foil-lab.html`. |
| `js/inventory.js` | Lógica **pura** das cópias únicas (save v11): `addInst`, `instList`, `rebuildDerived` (collection/foil derivados), `deckUidSet`/`freeInsts`/`canRelease` (trava de deck, Campo e Equipamento), `deckCopies` (formato do motor e do poder), `autoGearInsts`/`normalizeGearInsts`, `migrateToInstances` (v≤9 → v10), `gearSlotsOf` (foil ? 2 : 1). Validado por `node sim/instances_check.mjs`. |
| `js/modal.js` | `ModalManager`: pilha de modais (foco, Esc, clique fora, hooks de fechamento, movimento reduzido). |
| `js/economy.js` | Regras **puras** de economia: custo da derrota e ganho offline (`OFFLINE_CAP_MIN`, eficiência…); lidas por `main.js`, `ui.js` e `sim/offline_check.mjs`. |
| `js/fx.js` | Helpers de juice no DOM: tempo escalado pela velocidade, `shake` inteiro, `popText`, `countTo`, `flyCoins`, `toast`, `settle` (limpa transform do GSAP). |
| `js/pixel.js` | Perfect Pixel por DPR (`syncPerfectPixelScale`, `getCell`, watcher de `devicePixelRatio`). |
| `js/cloudConfig.js` | URL do Supabase + chave `anon`/`publishable` (pública por design; **nunca** a `service_role`) + domínio do e-mail interno das contas. |
| `js/cloud.js` | Nuvem sem dependência (fetch direto na API REST do Supabase): `SupabaseRest` (login só com usuário + senha via e-mail interno, refresh de sessão, RPC) e `CloudSync` (save com versão `rev`, fila serial, `claim_inbox` das vendas, mercado). |
| `js/market.js` | `MarketView` (aba Mercado: comprar, meus anúncios, modal Anunciar) e `AccountView` (modal Perfil: chama `GameUI.renderProfile` + conta/nuvem, escolha save nuvem × aparelho, atalho p/ Configurações e Exportar/Importar). |
| `supabase/schema.sql` | Tabelas (`profiles`, `saves`, `listings`, `inbox`), RLS e funções (`pull_save`, `push_save`, `create_listing`, `cancel_listing`, `buy_listing`, `claim_inbox`). Rodar no SQL Editor do Supabase a cada mudança. |
| `data/duelists.json` | **Decks e drops por desafio**: `decks["slug:nível"] = {deck[30], field}` (substitui o deck gerado; o `statBonus` do desafio segue em `duelistsData.js`) e `drops["slug:nível"|"inf"] = [{id, p}]` (`p` = % por vitória, cada linha rola sozinha; `cardData.getDropTable/rollDrops`, aplicado em `main.grantDrops`). Valide com `node sim/duelists_check.mjs`. |
| `dev-tools/` | `python dev-tools/server.py [porta]` serve o jogo + **editor visual de duelistas** (`/dev-tools/`: 34 duelistas × 5 níveis, deck, campo, drops e %, cobertura; salva em `POST /api/duelists` com backup) + **editor visual de cartas** (`/dev-tools/cards.html`, `cards.js` + `cards_api.py`): cria/edita monstros, Magias, Armadilhas e Equipamentos (nome, texto, ATK/DEF/Nível/Tipo/Elemento, raridade forçada, keywords com parâmetros, perfil de Magia em `data/spells.json`, afinidade e concessões de Equipamento, arte por upload ou gerada, drops). Grava `cards/effects/spells/gear/taxonomy/duelists.json` mantendo o formato de cada arquivo (diff mínimo), com backup em `data/backups/` (gitignored); botão Validar roda `duelists_check`, `keywords_new_check`, `keywords_check`. `node dev-tools/generate_duelists.mjs` regenera a proposta (sobrescreve edições). |
| `docs/BALANCE.md` + `docs/GUIA-TESTES-SIMULACOES.md` | Resumo das decisões/estado do balanceamento e guia de testes e simulações (checklist, `meta_lab`, variantes, escada, relatórios). **Leia antes de mexer em cartas/efeitos.** |
| `docs/RELATORIO-CARTAS.md` | Catálogo gerado (monstros por keyword, Magias, Equipamentos, Campos, testes): `python tools/report_images.py && node sim/report_cards.mjs --stats=<pasta com gd_early/mid/late/end.txt do meta_lab>`. |
| `archive/custom_cards/` | Cartas personalizadas #901–#934 e #962–#971 (Valquírias, Crystal Beasts, Rescue-ACE…) arquivadas fora do jogo (cards.json, artes, efeitos/raridades em `effects.snapshot.txt`). Os campos #935–#961 ficam; **#901 agora é o Mundo Toon** (campo com `ids`, arte oficial). Artes dos campos: oficiais pixelizadas via `tools/custom_art.py` (fontes em `archive/field_art_src/`). |
| `js/vfx.js` | Canvas 2D (`ArenaVFX`) com partículas alinhadas à grade física: raios, vórtice, pilar, runa, projétil, shatter do próprio sprite, confete. Descarta efeitos antigos após lacuna de frames e não cria nada com a aba oculta. |
| `js/sound.js` | Sintetizador Web Audio (`sound`): SFX por categoria/raridade/keyword e música chiptune, com `canPlay()` contra spam. |
| `js/storage.js` | `localStorage` (`sacred_cards_idle_save_v1`, `version: 10` (`SAVE_VERSION`); a v10 criou as **cópias únicas** (`js/inventory.js`); a v5 migrou o elenco DM-only: descarta dados dos duelistas removidos e move `challenge` para o desafio aberto mais próximo; `autoAdvance` sempre false), `loadSave()` → `{ save, isNew }`, sanitização com defaults, Exportar/Importar Base64. |
| `js/cardFrame.js` | Monta cada carta 28×32 no boot: art do atlas + moldura pixel art desenhada por tipo **no jogo** (`frameTypeOf`: efeito em `effectsData.js` ⇒ laranja; senão Normal; Magia; Armadilha — sem moldura de Fusão/Ritual por decisão do criador) + gemas de elemento e raridade. Gera `card.image` (carta montada) e `card.artImage` (só a ilustração). `rarityIcon()` devolve o ícone pixel art. |
| Cartas personalizadas (#901+) | Fora das 900 do GBA: arte original do YGOProDeck (`image_url_cropped`) → `python tools/custom_art.py <imagem> <NNN>` (quadrado central, 22×22, saturação/contraste, 32 cores, cor 15 bits do GBA; as 900 têm ~49 cores) gera a folha `cards/NNN.png`; cadastrar no `data/cards.json` (`match_method: "custom"`) e rodar `python tools/build_art.py`. Raridade escolhida à mão em `RARITY_OVERRIDE` (`cardData.js`), efeitos em `CARD_EFFECTS`. |
| `data/*.json` + `js/dataStore.js` | **Todo dado (número, id, cor, lista) mora em `data/`**; `dataStore.js` carrega os JSON uma vez (top-level await; no Node lê do disco) e os `js/*Data.js` re-exportam as mesmas constantes de sempre (`CARD_EFFECTS`, `FIELD_DEFS`, `RELICS`…), deixando no JS só o que é função. Esquema de cada arquivo: [data/README.md](data/README.md). **Nunca** coloque tabela de valores/ids nova direto em `.js`. |
| `data/cards.json` + `cards/*.png` | Banco com 900 cartas + 900 folhas originais `28 × 32` (fonte do pipeline e fallback se o atlas não carregar). |
| `ui/icons/` | Ícones pixel art 16×16 (fundo transparente): `attr-*` (elementos + magia/armadilha; `attr-thunder` desenhado no mesmo estilo), `type-*` (24 tipos), `st-*` (subtipos de magia), `deck-*`, `lv-*`. Use pelas funções `elementIcon`, `typeIcon`, `categoryIcon` (`cardData.js`) e a classe `.px-icon` (tamanho inteiro via `--pp-t1/--pp-t2`). |
| `art/` + `ui/raritys/px/` | Gerados por `tools/build_art.py`: ilustrações 22×22, atlas e ícones de raridade pixel art. |

---

## 3. Decisões Fechadas e Invariantes (NÃO VIOLAR)

### 3.1 Identidade Visual & Perfect Pixel (`main`)
- **Somente Pixel Art na `main`:** As ilustrações vêm exclusivamente das folhas `cards/001.png`..`cards/900.png` (recortadas por `tools/build_art.py`); a moldura é desenhada pelo jogo em `js/cardFrame.js` e a carta final continua `28 × 32`. Não introduza sprites separados de monstros nem troque para artes cropped/HD na `main` *(o experimento com `image_url_cropped` está isolado na branch `feat/cropped-art-test`)*.
- **Ordem obrigatória do CSS `image-rendering`:** Em `.card-sprite`, `.equip-chip img` e `.rar-icon`, **`image-rendering: pixelated;` DEVE sempre ser a última declaração** (depois de `-moz-crisp-edges`). Nunca coloque `image-rendering: crisp-edges` depois de `pixelated`, pois o Chromium sobrescreve e borra os sprites.
- **Múltiplos inteiros obrigatórios (0 mixels):** Nunca use tamanhos fracionados (ex.: `2.5x = 70×80`, `3.5x = 98×112` ou `22×25`) em sprites de carta. Use sempre as variáveis CSS `--pp-w1..4` / `--pp-h1..4` calculadas por `syncPerfectPixelScale()` em `js/pixel.js` com base em `window.devicePixelRatio`.

- **Raridade = cor do ícone:** N cinza, R azul, SR dourado/laranja, UR azul+roxo, SEC prisma. Use a classe `.rf rar-<raridade>` (borda/aura animada) e os tokens `--r-*` de `styles.css`; não invente cores novas por tela. SEC é `atk >= SECRET_ATK` (4000) em `computeRarity()`.

### 3.2 Layout "Segunda Tela"
- A Arena de Combate **nunca** deve ser desmontada ou pausada automaticamente ao trocar de aba (`Duelo`, `Boosters`, `Deck`, `Fichário`) ou ao abrir o Teatro Full-Screen de Boosters.
- Evite re-renderizar a lista inteira do Deck ou do Fichário em ticks de combate — ticks de combate devem atualizar apenas a Arena, o HUD superior e o log.

- **Cópias únicas (save v11, `js/inventory.js`):** cada cópia é uma instância `save.cards[uid] = { id, foil, gear }` (**sem estrelas**); `save.deck` e `save.decks[i].uids` guardam **uids**, nunca ids. `collection`/`foil` são **derivados** (`rebuildDerived`): leia à vontade, mas mude só as instâncias. Foil e Equipamentos são **da cópia** (equipar uma Moth nunca mexe na outra). **Toda carta de monstro tem 1 slot de Equipamento (qualquer equipamento em qualquer monstro); foil é só estético** (`GEAR_RULES.slotsFor`, valor em `data/gear.json` `slots`; `storage.js` limita o equipamento ao nº de slots).slotsFor`, valores em `data/gear.json` `slots`; `storage.js` limita o equipamento ao nº de slots). Cópia em qualquer deck (ativo ou salvo) não vai ao Mercado. Para ids do deck use `app.deckIds()`; o motor recebe `playerMods().copies` (`{ id: [{ foil, gear }] }`, embaralhado por carta). Valide com `node sim/instances_check.mjs`.
- **Equipamentos ficam fora dos 30:** ficam presos numa cópia (`inst.gear`); as cartas de Equipamento são iguais entre si (livres = cópias − presas, `app.gearFree`). O motor aplica em `createMonster` (`mon.gear`, `gearAtk/gearHp`). A IA recebe `waveCfg.gear` (formato antigo por id, que o motor ainda aceita). Use `card.offDeck` para filtrar o que não entra em deck.
- **Magias de Campo ficam fora dos 30:** `save.field` (slot próprio, ativo desde o início via `startMatch(wave, deck, {id, level, affix})` e evento `field_activate`). Nível e efeito ficam em `save.fields[id]`; o bônus vem de `FIELD_DEFS` (`fieldsData.js`) e é aplicado em `getStats()` por `fieldBonus()` (com pureza do deck), keywords do efeito entram em `ownEffects`. Nunca deixe `isField` entrar em deck de 30 (jogador, `autoBuildDeck` ou ondas).
- **Tipos:** a raça do TCG vence o tipo do GBA quando existe em `TYPE_PT` (Deuses = `Divine-Beast`/Divino).
- **Elementos:** Fogo > Vento > Terra > Trovão > Água > Fogo, mais **Luz** e **Trevas** (opostos, fora do ciclo: no confronto Luz × Trevas o maior ATK ataca primeiro). Nenhum monstro é Neutro: alinhamentos Light/Dark/Fiend/Dreams/Divine e monstros sem alinhamento viram Luz ou Trevas pelo atributo do TCG (`mapElement`). Neutro existe só para magias/armadilhas.
- **Celular em retrato (`@media (max-width: 620px)`, fim de `styles.css`):** arena no topo com pilhas numa fileira e 3 zonas na largura toda; abas viram barra fixa no rodapé (trocar aba rola até o painel); colunas de grid sempre `minmax(0, 1fr)` para nada alargar a página (meta: `scrollWidth === 375`). Toque longo = botão direito (`enableLongPress` em `fx.js`); o toque simples abre o Inspetor, que já tem os botões de pôr/tirar.
- **UI estável:** painéis de info com tamanho fixo (prévia do deck, cabeçalho com blocos e os 7 elementos sempre na mesma ordem); passar o mouse ou editar o deck nunca muda a altura de nada.

- **Economia: só DP.** O Pó estelar foi removido (saves antigos convertem Pó → DP 1:1 na v3 do save). Cópias extras ficam na coleção e só saem pelo Mercado; o deck usa no máximo 3 cópias. **Derrota custa DP** (20% do prêmio do desafio, mín. 10, piso 0; `main.js` `applyLossPenalty` sobrescreve `ev.earnedDp` antes da arena ler — o motor segue puro) e o **ganho offline depende do desafio atual** (`save.challenge` + `save.challengeRecord`, fórmulas puras em `js/economy.js`, validadas por `sim/offline_check.mjs`).
- **Mercado/nuvem:** toda regra de posse (carta livre, DP suficiente) é conferida nas funções do banco, em transação, nunca só no cliente. Cópias do deck salvo e do slot de Campo não podem ser anunciadas (`spareCopies` no cliente, `_locked` no SQL). Operações de nuvem passam pela fila `CloudSync.run` para não perder a versão do save.
- **Conquistas e Coleções:** declaradas em `js/achievementsData.js` (nenhum id de carta inventado: rode `sim/achievements_check.mjs`). Resgate único e idempotente em `save.achievements.claimed` (salvo antes de pagar). Só use contadores que já existem no save ou adicione com default em `storage.js`.
- **Campanha = duelistas × 5 níveis (`js/duelistsData.js`):** desafio é a chave estável `slug:nível` (Infinito `inf:N`) em `save.challenge/beaten/challengeRecord`; `startMatch(chave, …)` (número antigo ainda aceito via `legacyWaveToKey`). Desbloqueio: **Nv 2–5 = vencer o nível anterior do MESMO duelista** (sem exigir outro duelista); Nv 1 = corrente da escada (revelado + maior dificuldade vencida ≥ d − 1). Infinito só com os 13 base no Nv 5. **Sem auto-avançar**: o jogador escolhe o rival/nível na aba Duelo (roleta + fichas de nível); vencer não troca o desafio. **Pré-visualização ≠ luta:** `ui.viewKey` + foco da roleta só mudam por ação do jogador (clicar ficha/duelista); a luta só troca em `[data-go]` (botão Desafiar → `app.challenge` → `ui.followDuel()`); `renderCampaign()` nunca move a pré-visualização. Painel Drops = `ui.renderDrops(key)` (TODO(drops)). Força do rival vem só de `d = rank + 2,4 × (nível − 1)`; mudou deck/curva → rode `node sim/tune_ladder.mjs` (curva) e `--residual` (ajuste por desafio) e confira `node sim/ladder.mjs`. Nunca crie cartas para um duelista: decks temáticos usam cartas existentes.
- **Secretos:** `secret: true` + `unlock` declarativo (`beat`, `level_all`, `secrets`, `stat`, `dex`, `cards`); aparecem como “???” com silhueta e condição; revelação com toast de retrato + `sound.playSecretReveal`. **Elenco só Duel Monsters** (decisão do criador): nada de GX/5D's/Zexal; Mokuba segue base (posição antiga do Tristan) e Tristan voltou como secreto; todos têm rosto, poses e arte. Duelista novo = linha em `ROSTER` (`tools/duelists_src.py`) + entrada em `DUELISTS` + rodar os 3 builds + `tune_ladder`.
- **Aba Duelo enxuta:** sem título "Campanha", sem registro longo do duelo e sem painel de estatísticas (o ticker curto da arena fica). Cabeçalho do rival mostra **sempre o rosto** (nunca a pose de corpo, vencido ou não). Seletor = roleta horizontal (◀ ▶, ←/→, Home/End, Enter desafia, arrastar/swipe) + "Todos os duelistas ▾" (grade com busca e filtros). Alturas fixas (`.foe-card` 178/214 px, `.carousel` 96/88 px, `.car-caption` 46 px). Estatísticas globais vivem no modal **Perfil** (👤).
- **Retratos, não emojis:** nenhum duelista usa emoji; tudo via `js/portraits.js` (tamanho inteiro por contexto em `--pt`, desenho suave — o `pixelated` é só das cartas). Expressões trocam só a posição do fundo, sem re-render.
- **Relíquias do Milênio ficam fora do deck:** até 3 equipadas (`save.relics.equipped`), passadas em `startMatch(chave, deck, fieldId, relics)`. Regras declaradas em `js/relicsData.js`; o motor só lê `relicValue()` e emite `relics_ready`/`relic_proc`. Toda relíquia nova precisa de simulação (alvo +8–15 pontos num deck que combina) e feedback visual + sonoro.

### 3.3 Sistema de Efeitos Base (Keywords)
- **Sempre declarativo:** Efeitos de monstros devem ser configurados via `CARD_EFFECTS` em `js/effectsData.js` usando keywords base reutilizáveis, nunca hardcoded por nome/ID dentro de `battleEngine.js`.
- **Keywords proibidas / ajustadas por decisão do criador:**
  - ❌ **NÃO adicionar `Entrada` (*Battlecry*)** — foi explicitamente descartada.
  - ✅ **`Recrutar` (`recruit`)** — dispara **somente ao morrer**, busca o **monstro mais forte do `monsterType` específico** no deck e coloca em `side.pendingRecruit[lane]`; ao fim da batalha da zona (`resolveRecruits`) o recrutado **entra na hora e já golpeia, sem revide, quem abateu o recrutador** (Resgate segue entrando no próximo turno).
  - ✅ **`Ataque Direto` (`direct_strike`)** — enquanto o deck rival tiver cartas (`deck.length > 0`), tira 1 carta do deck inimigo, causa **0 de dano** ao monstro oposto e **sofre o ataque dele normalmente**. Quando o deck rival chegar a `0`, combate normalmente para evitar empate infinito.
  - ✅ **`Sobrevida` (`sturdy`)** — só protege se `hpBefore > 1` (deixando em exatamente `1 HP`); se `hpBefore === 1`, o monstro morre normalmente. **Dispara só 1 vez por monstro** (`RULES.sturdyOnce`): Sobrevida + Dreno (Revival Jam) criava empate infinito.
  - ✅ **`Perfurante` (`piercing`)** — só dispara se venceu a batalha (abateu e sobreviveu): marca `pendingPierce` no golpe e resolve em `resolvePierce()` no `stepResolve`.
  - ✅ **`Primeiro Golpe` (`first_strike`)** — dá prioridade de ataque; prioridade dos dois lados = simultâneo.
  - ✅ **`Resgate X` (`rescue`, `monsterType`)** — ao morrer revive do Cemitério o mais forte do Tipo X (padrão: o próprio Tipo) sem Resgate via `pendingRecruit` + `pendingRescue`, entrando com 1 HP.
  - ✅ **`Aura X` (`aura`)** e **`Caçador X` (`slayer`)** — X é `targetType` **ou** `targetElement`. `equip_master` e `dragon_slayer` foram removidos.
  - ✅ **`Enfraquecer X%` (`weaken`, `trigger` strike|death)** — `bonusAtk -= X%` do ATK atual do oposto, permanente no monstro oposto (piso 100 ATK em `getStats`). **`Legado X/Y` (`legacy`)** — ao morrer enfileira `side.pendingLegacy`; `payLegacies()` (em `endTurn`) divide X% do ATK e Y% do HP entre os sobreviventes. **`Canalizar X/Y` (`channel`)** — `channelSpell()` ao fim de cada `castSpell` não anulado. Valide com `node sim/keywords_new_check.mjs`.
- **Keywords efetivas de um monstro** = próprias (`CARD_EFFECTS`) + efeito sorteado do campo (se o campo beneficia o monstro). No motor use sempre `getEffects(mon)`/`hasEffect`, nunca `mon.card.effects`.
- **Estrelas, Fragmentos e Forja foram REMOVIDOS (save v11).** Não reintroduza multiplicador de ATK/HP por cópia. A migração (`storage.js`) devolve DP: `LEGACY_STARS.refundPct`% do DP gasto em estrelas + `shardDp` por fragmento (aviso único via `save.legacyRefund`). Propostas descartadas/em estudo estão em `docs/` (furador, slots, relatórios).

### 3.4 Invariantes de Estabilidade do Combate
- **Mão persistente + golpe sem defesa (`RULES.handLogic`, `handMax`, `directHitLoses`, `data/rules.json`):** `side.hand` guarda Magias/Rituais/Armadilhas e peças de Exodia (evento `spell_hold`; mão > 6 descarta a mais antiga, `hand_discard`). `stepDrawHand` (uma ação por batida): vaga vazia → `pickFiller` (Ritual com custo pago > Controle Mental > Reborn) → compra; zonas cheias/sem deck → `pickSupport` usa UMA carta de apoio com `spellWorth > 0` (Raigeki com ≥2 inimigos, cura com ferido…; Armadilhas saem da mão aqui). **Perder = zona vazia levando ataque** (`resolveOneSided` → `finish`), deck vazio não perde sozinho; `checkMatchOver` ainda encerra lado sem monstro/deck/recruta/preenchedor. `handLogic:false`/`directHitLoses:false` restauram a regra antiga (standby + flanco) só para A/B (`sim/meta_variants.mjs` `OLD`, `HAND`). **Deuses Egípcios (#832–#834)**: 1 cópia por deck e `spellproof`. **Removidos do jogo:** #866 (reimpressão) e #890; #380 (Blue-Eyes Ultimate Dragon) e #889 (Five-Headed Dragon) voltaram **só como Ritual**.
- **Rituais jogáveis (`js/ritualsData.js`, `data/rituals.json`):** `RITUALS[idDaMagia] = { monster, need | exodia }`; o monstro é `ritualOnly` (borda azul em `cardFrame.js`, `offDeck`, fora de drops/booster/Fichário/Mercado, e removido dos saves por `main.validIds`). Custo = monstros do **Cemitério** próprio, **banidos** (`side.banished`); `castSpell` caso `ritual` → `ritualPlan`/`ritualCost`. Exodia: `rules.exodia` (`hold`, `naturalWin`, `naturalParts`, `contract: "summon"|"win"|null`, `parts`, `bonus`). Decks de rivais e `autoBuildDeck` nunca usam monstro Ritual; o Montar automático não coloca Magia de Ritual. Valide com `node sim/keywords_new_check.mjs` e `sim/duelists_check.mjs` (monstros Ritual não precisam de drop).
- **Equipamentos: todos de inventário.** As 11 antigas "Equip de deck" (#318, #320, #329, #350, #652, #655, #656, #659, #785, #892, #898) entraram em `data/gear.json`; não existe mais Equip dentro dos 30. Raridades em `data/taxonomy.json`: SEC #657/#304/#900; UR #314/#658/#301/#302 e Mundo Toon (#901); o resto SR.
- **Saves não são preocupação (protótipo solo):** a cada atualização que quebrar o save, **não escreva migração**: sanitize para ignorar o que sumiu e entregue ao criador um SQL de reset (`supabase/reset_saves.sql`, ou um trecho específico) para ele rodar no Supabase e recomeçar do zero.
- **Zero empates infinitos (anti-stalemate):**
  - Mantenha o flanqueamento quando a zona oposta estiver vazia e o deck rival já tiver `0` cartas.
  - Mantenha `pendingRecruit` verificado em `checkMatchOver()` para não encerrar o duelo antes de um monstro recrutado entrar.
  - Mantenha o piso mínimo de HP para monstros com `DEF = 0` (`max(300, floor(ATK / 2))`).
- **`battleEngine.js` puro:** Mantenha toda manipulação de DOM, GSAP, Canvas e áudio fora de `js/battleEngine.js`; comunique tudo via eventos emitidos para `arena.js`.

### 3.5 Padrão de *Juiciness* e Feedback
- Toda nova mecânica, keyword ou magia **deve** ter feedback visual (badge/pop/VFX em `vfx.js` ou GSAP em `arena.js`) **e** feedback sonoro em `js/sound.js`.
- Save `version: 11` (`SAVE_VERSION` em `js/storage.js`; v9 = cofre `shards`; v10 = cópias únicas em `save.cards`; **v11 = sem estrelas/fragmentos/Forja**: `cards { uid: { id, foil, gear } }`, 1 slot de Equipamento por carta, foil só estético, devolve DP pelas estrelas antigas). Mantenha a compatibilidade de leitura/migração com `SAVE_KEY = "sacred_cards_idle_save_v1"` em `js/storage.js` ao adicionar novos campos no save (sempre sanitizando e aplicando valores default).

---

### 3.6 Dados em `data/` (fonte única)
- Editou número/id/cor/texto de balanceamento? Mude o **JSON**, não o `.js`. Os `.js` só guardam lógica (fórmulas, `desc()` com valor, sorteios).
- `js/dataStore.js` usa *top-level await*: qualquer módulo que importe dele só executa depois dos JSON. Por isso o boot (`main.js`) checa `document.readyState` antes de `init()`. Não crie `DOMContentLoaded` em módulo que dependa de `DATA`.
- Scripts em Node (`sim/`, `dev-tools/`) importam os mesmos módulos e funcionam sem mock (o `dataStore` lê do disco); só o `cards.json` é mockado em `sim/lib/load.mjs`.
- `node sim/tune_ladder.mjs --residual` **imprime** o novo `challengeTune`: cole em `data/ladder.json`.

### 3.7 Desempenho (celular)
- **Gráficos leves (`body.gfx-lite`, `juice.lite`):** Configurações → Gráficos (`save.settings.gfx = auto|high|lite`); o Automático liga no celular (toque + tela ≤ 820 px) ou com ≤ 2 núcleos/≤ 2 GB (`main.autoLite`). No leve: brilhos de raridade parados nas listas (giro UR/SEC só em arena/Inspetor/Teatro/prévia), sem `backdrop-filter`, fundo do rival sem respiração/parallax, VFX com metade das partículas, sem poeira ambiente e canvas até DPR 2. Animação nova infinita em lista (deck, Fichário, Troféus, Mercado) **precisa** de regra no bloco `gfx-lite` do fim de `styles.css`; prefira animar `transform`/`opacity`, nunca `box-shadow`/`@property` em muitas cartas.
- **Arena fora da tela (`juice.offstage`):** `main.watchArena` (IntersectionObserver, ≥ 15% visível) suspende o VFX e a coreografia como na aba oculta; o duelo segue e `refreshArena()` refaz o tabuleiro ao voltar. Toda entrada de UI do motor passa por `main.onClockStep`/`onEngineEvent` (`arenaQuiet()`), nunca chame `arena.sync` direto.
- **Recuperação em lote silenciosa:** `BattleClock.catchingUp` é true num lote de ≥ 3 batidas; a arena não anima essas batidas (evita a espiral de lag) e redesenha o estado final.
- **Imagens das cartas sob demanda:** `card.image`/`card.artImage` são getters com cache (`lazyProp` em `cardFrame.js`); o boot não gera PNG. Em `arena.sync` escreva no DOM só o que mudou (`setText`, caches `lastPct`/`_html`) e reinicie animações com `replayClass` (`fx.js`) em vez de `void el.offsetWidth`.

---

## 4. Fluxo de Branches e Commits

- **`main`:** Branch principal oficial (Pixel Art GBA + Perfect Pixel + Keywords + VFX/SFX).
- **`feat/*`:** Experimentos visuais ou grandes protótipos alternativos (ex.: `feat/cropped-art-test` guarda o teste de frame minimalista com `image_url_cropped`).

---

## 5. Checklist de Validação Obrigatório para Agents

Antes de concluir qualquer alteração em JS/HTML/CSS, execute:

1. **Verificação de sintaxe em todos os módulos ES6:**
   ```powershell
   Get-ChildItem js\*.js | ForEach-Object { node --check $_.FullName; if ($LASTEXITCODE -ne 0) { exit 1 } }
   ```
2. **Integridade de IDs do DOM:** Confirmar que todo `getElementById("...")` / `$("...")` em `js/*.js` existe em `index.html`.
3. **Simulação Headless do Motor:** Rodar partidas simuladas em Node.js (importando `js/cardData.js` e `js/battleEngine.js`) garantindo que:
   - Decks inicial e de ondas têm exatamente `30` cartas (máx. 3 cópias).
   - Partidas terminam sem loop infinito (`< 3000` ticks).
   - Escada de desafios: `node sim/ladder.mjs --quick` (todos os desafios com deck válido, sem erros) e `sim/keywords_check.mjs`, `sim/keywords_new_check.mjs`, `sim/instances_check.mjs`, `sim/achievements_check.mjs`, `sim/offline_check.mjs` e `sim/starter_check.mjs` (deck inicial ≥ 55% contra o 1º desafio; faixa em `data/rules.json` → `starter`).
   - Keywords críticas (`sturdy`, `deathtouch`, `piercing`, `direct_strike`, `recruit`, `negate_traps`) passam nos cenários de borda.

## Campos (Magias de Campo) — trabalho em aberto

O sistema de Campos (`js/fieldsData.js`) é a frente de design que o dono do projeto vai retrabalhar. Antes de mexer, leia **GDD.md §3.5** (como é hoje, os porquês e os problemas conhecidos) e o relatório `sim/RELATORIO-SIMULACOES.md` §2.2.
- **Invariantes:** campo nunca entra no deck de 30 (`offDeck`); clássicos (#330–#335) não têm pureza e são os únicos que a IA usa; um campo equipado no motor é `{ def, level, affix, purity }` (`makeSide`); bônus, keywords do efeito e Maldição saem só de `fieldBonus`/`fieldKeywords`/`fieldCurse`.
- **Porquês que os testes sustentam:** sem pureza o campo de Tipo reforça a Força bruta (deck de Dragões); com +25%/nível nenhum tribal chega ao topo; o bônus é plano para ajudar Tipos fracos.
- **Para mudar números:** edite `FIELD_RULES`/`AFFIXES` e rode `node sim/fields.mjs --only=C1,F10,F10A` (o cenário F10 é o adotado). Campo novo = linha em `FIELD_DEFS` + `python tools/gen_field_art.py && python tools/build_art.py`.
- **Saves:** `save.fields[id] = { level, affix }` é sanitizado em `storage.js` (id de campo conhecido, nível 1–10, efeito/qualidade válidos); mudar chaves de `AFFIXES` invalida efeitos salvos (vira `null`).



---

## TODOs abertos (índice — não implementar sem pedido)
1. **Taxa de 5% do Mercado** — ver abaixo e GDD §11. (Cópias únicas e Mercado por cópia: feitos; estrelas/Forja foram removidas na v11.)
2. **`TODO(poder-magias)`** — Magias/Armadilhas/Campo/Equipamento contam 0 no poder do deck (`cardData.js`, GDD §10.1).
3. **Campos** — frente de design em aberto (seção "Campos" acima, GDD §3.5).
4. **`TODO(drops)`** — painel Drops da aba Duelo (`ui.renderDrops`).

## TODO — Mercado por variante e foil (decisões fechadas, não implementado)

Ver **GDD §11**. Foil MVP (Holo, 1/2.000 por carta que cai, `inst.foil`; foil só estético), cópias únicas (v11) e Mercado por cópia (foil viaja no anúncio; a coluna `star` de `supabase/schema.sql` ficou sem uso) já estão no jogo; falta: taxa de 5% do Mercado. Não implementar sem pedido; no protótipo o save segue editável.

## 6. Como criar uma carta (pipeline completo: pixel art + dados)

Uma carta = **uma folha 28×32** (`cards/NNN.png`) + **uma entrada em `data/cards.json`** + (opcional) efeito, raridade e coleção. Ordem:

1. **Parse de pixel art (imagem → folha).**
   - Carta do GBA: `tools/extract_cards.py` recorta as 9 folhas `sources/gba-sheets/Game Boy Advance … Cards N-M.png` em `cards/001.png`..`900.png` (28×32, sem alterar pixel).
   - Carta/campo **personalizado**: `python tools/custom_art.py <imagem> <NNN>` (ex.: `image_url_cropped` do YGOProDeck). Recorta o quadrado central → 22×22 → saturação ×1.5, contraste ×1.2, nitidez, paleta de 32 cores sem dithering e cores de 15 bits do GBA → grava `cards/NNN.png` com a arte em x=3, y=3. Campos de Tipo/Atributo gerados por código: `python tools/gen_field_art.py` (lê `data/fields.json`, desenha a folha e já cadastra a carta).
   - **Sempre** rode depois `python tools/build_art.py`: recorta a ilustração 22×22 de cada folha em `art/NNN.png`, remonta `art/atlas.png` (30 colunas; linhas pelo maior id) e regenera os ícones de raridade `ui/raritys/px/*`. A moldura **não** está na folha: `js/cardFrame.js` a desenha no boot.
2. **Parse de dados (cadastro em `data/cards.json`).**
   - As 900 do GBA: `python tools/extract_cards.py` cruza a lista da Yugipedia com a API do YGOProDeck (por senha/nome) e grava `tsc_number`, `tsc_id` (3 dígitos), `tsc_name`, `tsc_password`, `pixelart_image`, `match_method`, `sacred_cards` (`card_type`, `monster_type`, `type` = raça, `alignment`, `level`, `atk`, `def`, `deck_cost`) e `ygoprodeck` (nome, texto, URLs). Roda sem recortar com `--json-only`.
   - Carta nova (#901+): adicione a entrada à mão com `"match_method": "custom"`, `"has_pixelart": true`, `"is_game_only": true` e os blocos `sacred_cards`/`ygoprodeck` (para Magia de Campo: `card_type: "Magic"`, `race: "Field"`; veja a #901 como molde) e atualize `metadata.total_entries`. `cardData.js` deriva sozinho `power`, HP (`max(300, ATK/2)` com DEF 0), elemento, tipo e perfil de magia.
3. **Comportamento (declarativo, tudo em `data/`).**
   - Efeito de monstro → `data/effects.json` (`"114": [{ "type": "piercing", "value": 1 }]`, keywords em `js/effectsData.js`).
   - Raridade: automática por poder (`computeRarity`); para forçar, `rarityOverride` em `data/taxonomy.json`.
   - Campo → `data/fields.json` (`defs`; `kind` classic/type/element ou `ids`+`label` por carta, como o Mundo Toon). Equipamento → `data/gear.json` (`defs`). Coleção/troféu → `data/achievements.json` (valide com `node sim/achievements_check.mjs`).
   - Quem **dropa** a carta → `data/duelists.json` (editor visual `python dev-tools/server.py`; toda carta precisa de ao menos um drop: `node sim/duelists_check.mjs`).
4. **Validar:** checklist da seção 5 + abrir o jogo (Fichário mostra a carta, o Inspetor tem a arte e a moldura certa).

Cartas arquivadas (#902–#944 antigas) ficam em `archive/custom_cards/` com o README de como devolvê-las.

## 7. Balanceamento e simulações

Antes de mexer em cartas, efeitos, Magias, equipamentos ou decks de rivais, leia **[docs/BALANCE.md](docs/BALANCE.md)** (decisões fechadas e estado atual) e **[docs/GUIA-TESTES-SIMULACOES.md](docs/GUIA-TESTES-SIMULACOES.md)** (checklist, `sim/meta_lab.mjs` com variantes, retune da escada, geração de relatórios). Resumo das regras que **não** se quebram sem falar com o criador:
- **Primeiro Golpe + Toque Mortífero nunca na mesma carta**; combo só por Equipamento com afinidade (`data/gear.json` `grants`).
- **Magias clássicas de poder não são nerfadas**; novas Magias entram em `data/spells.json`. **Standby** de Magia (`RULES.spellStandby`) com isentas `mind_control` e `reborn` (`spellStandbyExempt`).
- **Deuses Egípcios** (#832–#834): `limited` 1 cópia + `spellproof`. **Removidos do jogo:** #380/#866, #889, #890 (folhas em `archive/removed_cards/`). **Gate Guardian** sem Sobrevida, 3 cópias.
- **Resgate sempre com `monsterType` específico** (nunca `Any`); `grave_power` aceita `filterType`/`filterElement`; `slayer` aceita `targetType`/`targetElement`.
- **Toda mudança de carta/efeito:** medir com `meta_lab` (late e end, ≥60 duelos), retunar com `tune_ladder` (+`--residual`), rodar o checklist da seção 5, atualizar `docs/resultado-rebalance-efeitos.md` e regenerar `docs/RELATORIO-CARTAS.md`. Lembre: buff em UR/SEC infla a força bruta.
