# Síntese da rodada 1 (10 pareceres Haiku) — para a rodada 2

Placar: **8 a favor de slots (quase todos com condições), 1 contra (mantém estrelas simplificadas), 1 neutro com ressalvas fortes (balanceamento).**

## Fatos levantados (conferidos nos números do repo)
- Equipamento domina a estrela: ★5 = +25% do base (≈ +375 num 1500 ATK); 1 Equipamento base 400 vira 640 (×1,6) ou 960 (afinidade). 3 slots ≈ +128%. **Slot sorteado puro (0–3 uniforme) gera ±14% de poder por sorte num deck de 30 (σ≈6,1 slots)**: mais que as estrelas inteiras. Risco real para a escada de duelistas (que hoje não depende de estrelas do lado do rival).
- Economia: com pesos 50/30/15/5% a "perfeita" (3 slots) custa ~20 cópias ≈ 1.000 vitórias; pity de 40 é fraco, ~15 é relevante. Sem a escada de DP/fragmentos das estrelas, **o DP perde seu principal dreno**.
- Metade dos drops seria 0 slot (lixo) se não houver piso/destino → preço do Mercado de 0-slot vai a zero.
- Foil "rola 2x e fica com o melhor": P(≥k) passa de p para 1-(1-p)² (≈ dobra). Foil deixa de ser só cosmético (decisão explícita).
- Mercado: slots devem ser visíveis ao comprador, sorteados/validados no servidor.
- Engenharia: v10→v11; ordem segura em 7 commits (aditiva primeiro); RNG injetado (createRng) para sims; fragmentos acumulados precisam de conversão (DP fixo), não apagar em silêncio; ★ existentes → slots = 1/2/3 pela estrela.

## Opções em jogo
- **A** Slots 0–3 sorteados puros (proposta original).
- **B** Slots com **piso 1** (sorteio 1–3 ou 1+extras), pity por carta, cópia ruim desmancha em DP fixo.
- **C** B + **teto sorteado, slots destravados jogando** (ex.: 10 vitórias = +1 slot até o teto) — progresso determinístico dentro do sorteio.
- **D** B + **sumidouro de reroll**: lapidação/relançar com DP crescente (200/400/800) ou "Essência de Slot" do desmanche; **catraca** (só aceita se igual/melhor); pity por rerolls.
- **E** Manter estrelas, simplificadas (custo fixo por degrau, slot em degrau par, "lapidação" de slot com fragmentos).
- **F** Progressão determinística: maestria por XP de duelo por cópia (+5% a 10/30/60 XP) e/ou ascensão por 3 duplicatas.
- **G** Slot guarda **keyword** (sturdy/piercing/first_strike) em vez de só Equipamento; 1 slot garantido + 0–2 sorteados.
- **H** Afixos por cópia (estilo Diablo) com 1–2 afixos ponderados por raridade e reroll limitado (teto 3).
