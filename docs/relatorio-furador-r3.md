# Relatório — Furador, rodada 3 (após respostas do dono)

Premissas do dono: preços/ganhos de DP ajustáveis depois; comprar cópia furada no Mercado é bom; equipamentos viram valores fixos (+1000/+1000 etc.) e são o min-max; emoção do drop = raridade + foil; save forjado ignorado (backend no futuro); **furo com chance de falha**; ritmo: dezenas de horas (deck misto), semanas (deck full Secreto).
Todos os números abaixo são **propostas dos agents**, não validadas em simulação.

## Consenso
- **Furador puro com falha + pity** vence o híbrido (o slot 2 grátis dá +1000 a todos sem decisão e tira valor das cópias furadas no Mercado).
- **Falha gasta só o Furador; a carta nunca se perde** (a confirmar).
- **Pity**: 3 falhas seguidas na mesma cópia garantem o próximo (contador visível). Alternativa suave: +5% por falha.
- **UI honesta**: chance em %, ΔATK/HP antes de confirmar, histórico por carta; resultado revelado com pausa curta.
- **Sem desfurar** (ou só 50% de volta — em aberto). Item opcional "Cera" (+10 pp) como sumidouro.
- **Piso de anúncio** de cópia furada ≈ custo esperado de reposição; loja vende Furador N/R a preço fixo e recompra a 50%.

## Problema central (3 agents concordam): furar Comum é o ótimo
Bônus plano +1000 numa Comum 900 = +111%, numa Secreta 4500 = +22%. Duas soluções propostas:
1. **Equipamento com tier e host mínimo** (designer): N +300 / R +600 / SR +1000 (Rara+) / UR +1500 (Super+) / SEC +2000 (Lenda+); Megamorph único com %, só SEC.
2. **Teto de furos por raridade** (balanceamento): N 1, R 1, SR 2, UR 2, SEC 2 furos (3 slots só SR+); ATK final máx. N 1900 / R 2500 / SR 4000 / UR 4600 / SEC 6500; custo do 1º furo 1/2/4/8/16 Furadores (2º = dobro).
3. Alternativa: custo do furo indexado ao poder-base da carta, ou bônus por slot decrescente com o ATK base.
Correção de contas: Comum 3 slots de +1000 = 3900/3800, ainda 600 abaixo da Secreta base (4500), mas acima de qualquer Rara/SR base.

## Chance de sucesso (designer da falha) / ritmo (economista)
| Tier | Sucesso furo 1 / 2 | Furadores esperados por carta (c/ pity) |
|---|---|---|
| N | 90% / 80% | 2,4 |
| R | 80% / 65% | 2,8 |
| SR | 70% / 50% | 3,3 |
| UR | 55% / 35% | 4,1 |
| SEC | 40% / 25% | 4,9 |
Economista (chances de falha diferentes, chutes): deck misto ≈ 80 h; deck 30 SEC ≈ 394 h (±50 h); mas **só há 7 cartas SEC e o limite é 3 cópias → máximo 21 SEC no deck**. Designer da falha: 21 SEC + 9 outras ≈ 130 Furadores ≈ 2.000 vitórias ≈ 60 h. As duas estimativas divergem (60–400 h): **depende de taxa de drop e chance de falha, ainda a calibrar**.

## Mercado
Custo esperado do furo = preço do Furador ÷ p. Taxa de 5% só drena se o spread passar de 5%. Riscos: açambarcar Furador SEC/UR; inversão de tier. Campos de anúncio: `kind` (card/furador/gear), `tier`, `slots`, `gearAtk/gearHp/gearAffinity`, `qty`, `foil`, `priceDp`.

## Engenharia
`inst.slots` (1..3), `save.items.furador{N..SEC}`, `js/furador.js` com RNG injetado, equipamento plano em `data/gear.json`, migração v10→v11 idempotente (`slots = 1 + (★≥3) + (★≥5)`, items zerado). Ordem: dados → migração → slots → furador+sim → UI → valores+`tune_ladder` → remover estrelas → SQL → Mercado → remover Forja. Riscos: inflação da escada (retune), preço do Furador mudando com a raridade (congelar pelo base), schema antes do cliente, auto-equip ao ganhar slot, **`duelists.json` só dropa cartas — falta drop de item**.

## Endgame
Metas: "furos X/90", pedestal de afinidade, torneio semanal com modificador, foil com 2 furos como topo estético. Risco: meta resolvida (um build ótimo) → diversidade por afinidade Tipo/Elemento, Campos, Relíquias.

## Decisões que só o dono toma
1. Teto de furos por raridade (opção 2) **ou** host mínimo do equipamento (opção 1) **ou** os dois.
2. Tabela de chance de sucesso e se há pity (e o limiar: 3 falhas?).
3. Desfurar: não / 50%.
4. Regra para "deck full Secreto" (só 7 SEC): mais SEC distintas, mais cópias, ou aceitar 21 SEC.
5. Taxa de drop de Furador (e drop de item em `duelists.json`).
6. Equipamentos: tiers, valores, host mínimo, Megamorph.
7. Piso/taxa do Mercado.
