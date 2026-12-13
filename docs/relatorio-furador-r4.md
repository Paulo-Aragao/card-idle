# Relatório — Furador, rodada 4 (dentro das decisões FECHADAS do dono)

Decisões fechadas (briefing, adendo 2): sem tetos de uso; sem pity; sem desfurar/reembolso; sem "deck full Secreto"; Furador só na loja por DP (sem drop); equipamentos refeitos por raridade; Mercado 100% dos players.
Todos os números são **propostas dos agents, não simuladas**.

## Consenso
- **Slots:** 1 por padrão, cada furo +1, **teto global 3 slots (2 furos)**; nunca 4 (balanceamento: a curva da IA chega a ~+3.490/monstro no Nv5; 3 slots de +1000 = +3.000, quase isso).
- **O risco real não é furar Comum**, é slots × valor fixo × gear de tier alto em carta fraca; freio = escassez do gear SEC, não regra de uso.
- **Risco do furo:** ~50% (proposta: 1º furo 50%, 2º 45%; ou 55→45% N→SEC); **falha gasta só o Furador; a carta nunca se perde** (pendente de confirmação do dono). Sem pity.
- **UI:** mostrar chance, custo em horas, ΔATK/HP, tentativas na cópia; revelação ~1,2 s; estatística pessoal por tier; cooldown 2–3 s; conquistas de esforço.
- **Sai:** Estrelas, Fragmentos, Forja, `js/shards.js`.

## Equipamentos por raridade (duas propostas)
| Tier | Designer (ATK=HP/furo) | Balanceamento |
|---|---|---|
| N | +300 | +300 |
| R | +500 | +600 |
| SR | +700 | +1.000 |
| UR | +900 | +1.500 |
| SEC | +1.500 | +2.000 |
Designer: ~40 itens (as 29 Raras atuais viram R/SR, 3 Supers viram UR, +8 novos), Megamorph ×1,2 único em SEC. Engenharia: `GEAR_RULES.mult` (×1,6) vai a 1 e a afinidade ×1,5 vira bônus; `slotsByStar` sai. Trade-off: Comum + 3 equip SEC passa de uma Secreta base — aceito, o freio é a escassez.

## Preço do Furador (agente que leu `rewardFor`/`ladder.json`)
Renda real: ~10k DP/h no meio (d≈10) e ~25k DP/h no fim (d13–16). Chance 55/52/50/48/45%; 1º furo = 1 Furador, 2º = 2.
| Tier | Furador (DP) | DP esperado/carta | Horas/carta (meio) |
|---|---|---|---|
| N | 350 | ~1.900 | 0,2 |
| R | 1.000 | ~5.800 | 0,6 |
| SR | 3.300 | ~19.800 | 2,0 |
| UR | 9.500 | ~59.400 | 5,9 |
| SEC | 22.000 | ~146.700 | 14,7 |
Deck misto ≈ 95 h (meio) / 38 h (fim); deck forte (21 SEC+9 SR) ≈ 325 h / 130 h. (Outra estimativa, com premissa não verificada de 300 DP/vitória, deu números ~2–5× maiores: preço depende de recalibrar após o retune.)

## Loja e DP
Preço fixo por tier; N/R ilimitado; SR/UR/SEC com cota diária sugerida (5/2/1) [proposta, pode ferir "sem limites": decisão do dono]; escalonamento só pelo furo da própria carta; o Furador é sempre queimado (dreno principal); opcional "Cera" (+10 pp) como sumidouro [conflita com sem-rede? é opcional].

## Mercado (sem interferência)
O jogo só fornece: anúncio mostrando `slots`/foil/equipamento, histórico de preço, filtros, custo esperado do furo. **Agente recomenda Furador negociável entre players** (senão a loja vira teto fixo e o Mercado perde sinal) — isso **amplia a decisão 5; pendente do dono**. Schema: `listings.slots`, `kind`, `tier`; ledger `items`.

## Migração v10→v11
Estrela→slots na cópia (não vira Furador): ★0–1 = 1, ★2–3 = 2, ★4–5 = 3 (nunca reduz); fragmentos→DP (10 cada, proposta); devolução única de 10% do DP gasto em estrelas (`save.migration.v11`); ★5 perde ×1,25 → compensar no retune do rival; cancelar anúncios com estrela antes.

## Engenharia (8 commits verdes)
dados → `furador.js` + `sim/furador_check.mjs` → migração + `sim/slots_check.mjs` → `gearSlotsOf` lê slots → motor sem estrela + `tune_ladder` → UI (Furar no Inspetor, loja, remover Forja) → SQL antes do cliente → limpeza. Riscos: escada, perda de poder da ★5, versão cliente/servidor, calibragem fragmento→DP, frustração.

## Endgame
Afinidade ×1,5 por Tipo/Elemento, Campos/Relíquias, torneio semanal com modificador, troféu "furos X/90", índice público de preço, pedestal. Risco: build barato dominante; inflação da escada exige retune.

## Para o dono decidir
1. A falha nunca destrói a carta? (assumido sim)
2. Cota diária na loja para SR+ (fere "sem limites"?) ou estoque ilimitado.
3. Furador também negociável no Mercado?
4. Tabela de valores de equipamento (designer × balanceamento) e quais cartas novas.
5. Conversão fragmento→DP e devolução de estrelas.
6. Chance exata (50/45 fixo ou 55→45%).
