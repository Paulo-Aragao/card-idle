# Plano: remover Estrelas/Fragmentos/Forja e criar Slots sorteados

Status: **PLANO — nada implementado.** Base: `docs/briefing-slots-vs-estrelas.md`, `docs/debate-rodada1.md` e 2 rodadas com 10 agents Haiku (pareceres em 10 papéis).

## 1. Resultado da discussão
- **Rodada 1:** 8 a favor de slots (com condições), 1 pelas estrelas simplificadas, 1 neutro. Achado central: slot sorteado **puro 0–3** dá ±14% de poder por sorte num deck de 30 (σ≈6,1 slots) — mais que as estrelas inteiras valem — e metade dos drops viraria lixo.
- **Rodada 2 (votos):** **C em 9 de 10** (primária ou complemento): *piso 1 slot + sorteio define o TETO (1–3) + slots destravam jogando*. D (reroll/lapidação com catraca) como sumidouro de DP: 4 votos como complemento, 1 primária; Engenharia quer D só numa 2ª fase. O defensor das estrelas votou E mas concede que C é a melhor alternativa. Votos: B+C, E, D+C, C+D, C+D, F+C, D+C, C, B, C+D.
- **Consenso:** (a) não existe slot 0 (piso 1); (b) sorteio uma vez, gravado na cópia, imutável; (c) +1 slot a cada N vitórias com a cópia no deck até o teto (barra "próximo slot em X vitórias"); (d) cópia ruim desmancha em DP fixo (nunca vale zero); (e) slots visíveis ao comprador no Mercado, sorteio nunca confiado ao cliente na nuvem; (f) pips no Fichário/Inspetor/drop, desmanche em lote.
- **Divergências a decidir (ver §3):** foil (rola 2× e fica com o melhor × sorteio único com piso 2), pesos do sorteio, N vitórias por slot, reroll agora ou depois, compensação dos −25% de poder.

## 2. Design proposto (resumo, "pacote C")
1. `inst.slotCap` (1–3), sorteado **uma vez** na criação da cópia (drop/booster) com RNG injetado (`createRng`); pesos por raridade (§3). Pity por carta (ex.: 15 cópias sem teto 3 → próxima garante ≥2).
2. `inst.slots` (atuais, 1..slotCap) e `inst.wins`: a cada **N vitórias** com a cópia no deck, +1 slot até o teto. Nasce com 1 slot.
3. Slots = lugares de Equipamento (substitui `slotsByStar`). Estrelas somem: **sem ATK/HP por estrela**.
4. Foil: regra do §3; continua cosmético + vantagem só no sorteio inicial.
5. Cópia sem uso → **desmanche em DP fixo** (em lote, favoritas travadas).
6. (Fase 2, só se a telemetria pedir) **Lapidação/reroll** com DP crescente e catraca (só aceita igual/melhor).

## 3. Decisões que dependem do dono (preciso de resposta antes de implementar)
1. **Reroll/lapidação (D)**: entra já ou numa 2ª fase? Sem ele o DP perde o dreno das estrelas (62.000 DP numa Secreta ★5); sugestão: 2ª fase, mas **definir já o dreno de DP** (ex.: desmanche em lote + custo de reroll).
2. **Pesos do sorteio** (propostas dos agents): Comum 70/25/5 … Secreta 15/45/40 (por raridade, slots 1/2/3) **ou** global 60/30/10 / 50/35/15. Meta: σ de poder do deck ≤ 6%.
3. **N vitórias por slot:** 10 (≈30 vitórias até o teto 3) — confirmar.
4. **Foil:** (a) rola 2× e fica com o melhor (≈dobra P(teto 3)) ou (b) sorteio único com piso 2 (menos poder, mais previsível; recomendação de Mercado/Psicologia).
5. **Perda dos −25% de poder:** compensar abatendo `statBonus`/`challengeTune` do rival (via `tune_ladder --residual`) — recomendado — ou dar +X% base ao jogador.
6. **Migração do save:** ★ existentes → slots/teto `1 + (★≥2) + (★≥4)` (1/2/3) **sem perder poder de equipamento**; fragmentos → DP em taxa fixa (proposta: valor do degrau mais barato por fragmento, ou 1 fragmento = X DP) e **registrar no save**; DP gasto em estrelas não é estornado.
7. **Mercado:** taxa de 5% e piso de preço entram juntos ou depois (já era TODO).

## 3a. Decisões já tomadas pelo dono
- **Reroll/lapidação (D): 2ª fase.** 1ª fase = pacote C + desmanche em DP fixo.
- **Foil: sorteio único com piso 2** (sem rolar 2×).
- **Poder:** compensar **abatendo `statBonus`/`challengeTune` do rival** (retune), sem bônus novo ao jogador.
- **Destravar +1 slot a cada 10 vitórias** com a cópia no deck.
- **Ainda em aberto:** pesos do sorteio (propor 1–3 por raridade e validar por σ ≤ 6%), taxa de conversão dos fragmentos em DP, taxa/piso de preço do Mercado.

## 4. Superfície do refactor (conferida por grep)
- **Dados:** `data/rules.json` (`stars` → remover; adicionar `slots`: pesos, pity, N vitórias), `data/gear.json` (`slotStars` → `slots`), `data/cards.json` (menções).
- **Lógica pura:** `js/rulesData.js` (STARS, starMultiplier, starCost, starCount…), `js/inventory.js` (`star`, `instScore`, `bestFirst`, `gearSlotsOf`, `rebuildDerived.stars`, `deckCopies`), `js/shards.js` (**remover inteiro**), `js/gearData.js` (`slotsByStar`, `autoGear`), `js/storage.js` (SAVE_VERSION 11, `sanitizeStars/Shards`, migração).
- **Motor/poder:** `js/battleEngine.js` (`starMultiplier` no `createMonster`, fila de estrelas), `js/cardData.js` (`deckPower` com estrelas, `starCount` na imagem), `js/arena.js` (estrelas no sprite).
- **UI:** `js/collection.js` (Forja inteira, fichas ★, filtros, Inspetor), `js/ui.js`, `js/cardFrame.js` (estrelinhas na carta), `js/foil.js`, `js/main.js` (`app.disenchant/starUp/shardOptions`, `cardImg(level)`), `index.html` (botão Forja), `styles.css` (~35 regras `.fz-*`/`.star`).
- **Nuvem/Mercado:** `js/market.js`, `js/cloud.js` (clamp de estrela 1..6), **`supabase/schema.sql`** (`listings.star`, `_give_inst`, `create_listing`/`buy_listing`) → o SQL precisa de migração aditiva (coluna de slots) **rodada por você no Supabase antes do cliente**.
- **Sims/testes:** `sim/shards_check.mjs` (remover), `sim/instances_check.mjs`, `sim/campaign.mjs`, `sim/lib/ladderPlayer.mjs`, `sim/lib/decks.mjs`, `sim/fields.mjs`, `sim/gear.mjs`, `sim/ladder.mjs`, `sim/power_check.mjs`, `sim/achievements_check.mjs`; novo `sim/slots_check.mjs`.
- **Docs:** AGENTS.md §3.3 (Estrelas/Fragmentos), tabela de arquivos (`shards.js`), GDD §3.4/§11, README de sim.

## 5. Ordem de execução (commits pequenos, cada um verde)
0. Branch `refactor/slots-sem-estrelas` a partir da main; **backup do save** (Exportar) antes de testar.
1. **v11 aditiva:** campos `slotCap/slots/wins` na cópia; migração idempotente (★→teto/slots); estrelas ainda funcionam (somente leitura). `sim/slots_check.mjs`: migração, sanitização, idempotência.
2. `gearSlotsOf` passa a ler `inst.slots` (sem mudar comportamento pós-migração, pois slots = f(★)).
3. **Rolagem** em drops/boosters com RNG injetado + pity por carta; foil conforme decisão 4. Testes de distribuição (σ de poder do deck).
4. **Contagem de vitórias** por cópia no fim do duelo (`main.js`/`onMatchResult`) e desbloqueio de slots; evento + feedback visual/sonoro.
5. **Motor/poder sem estrelas** (`starMultiplier` → 1), retune: `node sim/tune_ladder.mjs` e `--residual` (colar em `data/ladder.json`), `sim/power_check.mjs`, `sim/ladder.mjs`. **Critério de aceite:** 0 decks inválidos, 0 partidas > 3000 ticks, taxa de vitória por desafio ±5 pp da curva atual, σ de poder do deck ≤ 6%.
6. **UI:** pips de slot (Fichário/Inspetor/drop/booster), barra "próximo slot em X vitórias", desmanche em lote com favoritas, filtro "slots ≥ N"; remover Forja e estrelinhas.
7. **Mercado/SQL:** migração aditiva do schema (coluna de slots/teto), anúncio mostra slots, validação no servidor; só depois o cliente (ordem: schema → cliente).
8. **Remoção do código morto** (shards.js, STARS, `.fz-*`, `sim/shards_check`), `SAVE_VERSION` 11 definitivo, docs.
9. Fase 2 (opcional): lapidação com catraca; taxa 5% do Mercado.

## 6. Riscos e mitigação
- **Escada quebra** (poder do jogador −25% e variância): retune do rival + piso 1 + teto/destravamento determinístico; aceite numérico do passo 5.
- **Save/Mercado fora de ordem:** schema primeiro; migração idempotente com backup e conferência de soma; `cloud.js` e `inventory.js` alinhados (clamp de ★ diverge hoje).
- **Cópias ruins/Mercado:** piso de preço = desmanche fixo; slots visíveis; sorteio só no servidor para a nuvem.
- **Idle ritmo:** catch-up em segundo plano deve contar vitórias por cópia igual à aba ativa (ver correção pendente do farm).
- **Escopo:** proibido neste refactor: afixos, keywords em slot, XP/maestria, taxa 5%, foil que sobe de estrela.
