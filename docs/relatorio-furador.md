# Relatório — "Furador" (slots por item) segundo 10 agents Haiku

Base: `docs/briefing-furador.md`. Números dos agents são **estimativas** (premissa do economista: 100 DP/vitória e 1 vitória/min — não conferida no código).

## Placar
| Papel | Posição |
|---|---|
| Defensor | A favor do Furador **sem falha**, melhor que Estrelas e pacote C |
| Crítico | **Não aprova como está**; aprova com condições |
| Economista | Furador não drena DP como as estrelas (SEC 3 slots ≈ 10k DP vs 62k da ★5); drena **tempo de farm/oferta** |
| Balanceamento | Zera a variância (bom p/ escada), exige retune + fonte controlada de Furadores |
| Psicologia | Mais saudável que o sorteio, mas traz **arrependimento/paralisia**; pede desfurar 50% + prévia do ganho |
| Fontes | Tabela de drops por tier (abaixo) |
| Variações | Recomenda (b) furo com falha só do item + pity; MVP = (a) furo garantido |
| Mercado/foil | Furador negociável, furo preso à cópia; **servidor/ledger obrigatório** |
| Engenharia | **Mais simples que o pacote C** (sem RNG/pity/contagem por cópia) |
| Árbitro | Híbrido **31** > Pacote C 27 > Furador puro 26 > Estrelas 24 |

## Consenso
- **Furo sem falha** (ou com pity); falha só gastaria o item. MVP: garantido.
- O Furador **remove a variância** (σ do poder = 0) — resolve o maior problema do sorteio.
- **Agência** é a maior vantagem; o preço é perder a emoção do drop → compensar com drops de Furador e foil visível.
- **Prévia do ganho de poder** antes de confirmar; **desfurar** devolvendo ~50% (ou nunca, se quiser simples).
- Slot herda a cor/afinidade da carta, sem escolha do jogador. Furo **não depende de a carta estar no deck**.
- Mercado: slots visíveis no anúncio, piso de preço, **fonte da verdade no servidor**.

## Riscos concretos (críticos)
1. **Fim de jogo:** deck de 30 = 60 furos; coleção toda = 1.800; depois o DP perde destino → precisa de um sumidouro (ou controle pela fonte).
2. **Pay-to-win interno:** quem tem DP compra cópia já furada = certeza (no pacote C comprava só sorte).
3. **Furar só SEC** (×1,6 sobre ATK base dá mais poder absoluto) e deixar o meio do deck nu → preço por tier deve manter "custo por ganho de poder" parecido.
4. **Drop sem emoção** e **retune a cada mudança de preço**.
5. **Segurança:** `push_save` aceita `data` do cliente → DP/Furadores forjáveis. Precisa de ledger (`items`) e RPC `apply_furador` atômica.

## Números propostos
- **Custo:** 1º furo = 1 Furador do tier da carta; 2º furo = 3 do tier (SEC 3 slots = 4 Furadores SEC). Valor relativo N=1, R=3, SR=10, UR=30, SEC=100.
- **Preço em DP (economista, ilustrativo):** N 50, R 150, SR 500, UR 2.000, SEC 5.000 por Furador → deck misto realista ≈ 18k DP (~3 h); deck 30 todo SEC ≈ 300k DP (~50 h).
- **Fontes (agent de fontes):** duelistas Nv1–2 (N 6%, R 0,5%); Nv3 (N 3%, R 2%, SR 0,3%); Nv4–5 (R 2%, SR 1,5%, UR 0,3%); secretos Nv5 (UR 1%, SEC 0,5%); Infinito (SEC 3%, pity 1 SEC/60 vitórias); boosters (R/SR raros); loja DP só N e R; conquistas; desmanche.
- SEC com 3 slots ≈ 130 vitórias no Infinito (semanas).

## Recomendação consolidada (para decisão do dono)
**Híbrido, que o árbitro pontuou mais alto:** 1 slot base; **slot 2 por 10 vitórias com a cópia no deck** (sem RNG, progresso idle); **slot 3 só pelo Furador** (tier por raridade, furo sem falha, ~50% de volta ao desfurar). Foil só cosmético (ou +1 slot visual). Isso mantém progresso passivo (idle) + decisão de investimento no endgame + sumidouro, e mantém a escada previsível.
Alternativa mais simples (MVP): **Furador puro garantido** (2 furos), com fonte controlada e sumidouro por preço.
Pré-requisito para qualquer variante com Mercado: ledger no servidor (`items`, `apply_furador`, `listings.slots/kind`).
