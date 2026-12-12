# Briefing — Proposta "Furador" (slots por item, sem sorteio)

Leia primeiro `docs/briefing-slots-vs-estrelas.md` (o jogo e o sistema atual) e `docs/plano-remover-estrelas.md` (conclusão da discussão anterior: "pacote C").

## Contexto
Idle auto-battler de cartas (Yu-Gi-Oh! GBA, pixel art). Economia só em DP (moeda), boosters com pity, duelistas × 5 níveis que dropam cartas, Mercado entre jogadores (taxa 5% planejada), Relíquias, Campos, cópias únicas (cada cópia é uma instância), foil Holo (1/2.000, cosmético). O dono quer **remover as Estrelas/Fragmentos/Forja**.
Slots = lugares onde se encaixa um **Equipamento** (Equip Spells; bônus ×1,6, ×1,5 mais com afinidade). Equipamento domina em poder: 3 slots ≈ +128% num monstro; ±14% de poder por sorte no deck se o slot for sorteado 0–3.

## Conclusão anterior (pacote C)
Piso de 1 slot + sorteio do TETO (1–3) na criação da cópia + slots destravam jogando (+1 a cada 10 vitórias com a cópia no deck). Foil com piso 2. Reroll só numa 2ª fase.

## NOVA IDEIA do dono: "FURADOR" (inspirada em Grand Fantasia: furar equipamento para abrir encaixes)
- **Toda carta vem com 1 slot, sem sorteio nenhum.**
- Existe um **item consumível "Furador"** que fura a carta e dá **+1 slot, até o máximo de 3** (2 furos por carta).
- O Furador é **mais caro/raro conforme a raridade da carta**: furar uma SEC custa muito mais que furar uma R (ex.: Furador N, R, SR, UR, SEC — tiers).
- Progressão = juntar Furadores (drops, boosters, loja, Mercado) e escolher **em qual carta gastar**.
- Mantêm-se: cópias únicas, foil (cosmético), Mercado, deck de 30.
- Perguntas em aberto do dono: fonte dos Furadores, preço por raridade, se o furo pode falhar (em Grand Fantasia furar tinha chance de falha), se dá para "desfurar", se a cópia furada vale mais no Mercado, o que acontece com cópias ruins/duplicatas.

## O que se quer
Avalie a ideia **no cenário de progressão de um idle**: loop de longo prazo, economia de DP, escolhas do jogador, endgame min-max, Mercado, frustração, balanceamento da escada (o poder do jogador cresce com os furos e a escada de duelistas é calibrada). Compare com o pacote C e com as Estrelas. Seja concreto (números, exemplos), português, direto. Responda no formato pedido no seu papel.
