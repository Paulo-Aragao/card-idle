---
name: idle-autobattler-design
description: Lente de game design e balanceamento para o Sacred Cards Idle (auto-battler 3v3 + coleção de 900 cartas). Use ao propor/criar keywords, ajustar números (ATK/HP, DP, preços de booster, ondas), desenhar progressão/economia/metas, ou avaliar se uma mudança mantém o jogo divertido e sem empates. Inclui o fluxo de simulação headless para validar mudanças com dados.
---

# Idle Auto-Battler Design — Sacred Cards Idle

Leia `GDD.md` e `AGENTS.md` antes. Decisões fechadas lá vencem qualquer sugestão daqui.

## Restrições de design fechadas
- **Sem keyword `Entrada` (Battlecry).**
- Efeitos sempre declarativos em `js/effectsData.js` (`CARD_EFFECTS`) usando keywords reutilizáveis; nada hardcoded por ID no motor.
- Regras de `recruit`, `direct_strike`, `sturdy` e anti-stalemate conforme AGENTS.md §3.3–3.4.
- Decks de 30, máximo 3 cópias.

## Perguntas para qualquer proposta
1. **Decisão do jogador:** onde o jogador faz uma escolha interessante? Num idle as decisões estão *fora* do combate (montar deck, qual booster, qual fase farmar). Toda mecânica nova deve criar ou enriquecer uma decisão de deckbuilding.
2. **Legibilidade em 1 s:** dá pra entender o que aconteceu olhando a arena de canto de olho? Se não, simplifique ou ajuste o feedback (skill `game-juice-feedback`).
3. **Sinergia, não só número:** keyword nova deve combinar com Tipo/Elemento/outra keyword (arquétipos), não ser só "+ATK".
4. **Anti-stalemate:** existe combinação que impede o fim da partida (cura infinita, sobrevida em loop, reflexo mútuo)? Simule.
5. **Fantasia da carta:** o efeito lembra o card real? (Jinzo anula armadilhas; Dragon Slayer etc.)

## Ganchos de progressão que costumam funcionar em idle colecionável
- Metas de curto (próxima fase), médio (completar arquétipo/conjunto) e longo prazo (Dex 900, Torneio Infinito).
- **Pity/garantia** em boosters (ex.: Super Rara garantida a cada N pacotes) evita frustração com 900 cartas.
- **Duplicatas com valor** (converter extra além de 3 cópias em DP ou "pó" para criar carta específica) — dá destino a sorte ruim.
- **Ganho offline** limitado (ex.: até 8 h, calculado por simulação rápida ou taxa média de DP/min da fase atual) — encaixa no gênero idle e no save local.
- **Desafios por duelista** (vencer usando só Dragões, sem magias…) com recompensa única: reaproveita conteúdo existente.
- Toda nova chave de save: default + sanitização em `js/storage.js`, mantendo `sacred_cards_idle_save_v1`.

## Balanceamento com dados (obrigatório antes de concluir)
Rode simulações headless em Node importando `js/cardData.js` e `js/battleEngine.js` (sem DOM). Script no scratchpad, não no repo, salvo se o usuário pedir:
- Decks inicial e de ondas: exatamente 30 cartas, ≤ 3 cópias.
- Toda partida termina em < 3000 ticks (rodar ≥ 200 partidas por onda com seeds diferentes).
- Win rate do deck inicial vs. ondas 1–3 aceitável (meta inicial: 55–75% na onda 1, caindo gradualmente); reporte a tabela.
- Cenários de borda das keywords críticas: `sturdy` (hp 1 vs >1), `deathtouch` vs `sturdy`, `piercing` com deck rival 0, `direct_strike` com deck rival 0, `recruit` com `pendingRecruit` no último monstro, `negate_traps`.
- Para keyword nova: compare win rate de um deck com/sem ela; delta > ~15 pontos indica que está forte demais para o custo.

Reporte números, não impressões: "onda 3: 61% → 54% em 400 partidas, ticks médios 410, máx 1220".
