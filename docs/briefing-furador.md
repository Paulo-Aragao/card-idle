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

---
# ADENDO — Rodada 3 (respostas do dono ao relatório; estas são decisões/premissas)

1. **Ganhos e preços de DP serão ajustados depois** (parâmetros livres; pense em tempo de farm, não em DP fixo). Referência técnica: 1 vitória ≈ 1,5–2 min a 1x (menos em 2x/4x); recompensa atual por vitória é da ordem de centenas de DP (curva `rewardFor`; Infinito = 650 + 140×(d−13)).
2. **Comprar cópia já furada no Mercado (certeza) é BOM**: o jogo é focado em Mercado. Não precisa ser contido.
3. **Equipamentos serão revistos**: quase nunca darão % de ATK/HP (talvez só um tipo "Megamorph"). A ideia é equipamento **fixo, ex.: +1000 ATK / +1000 HP**, para tornar **cartas fracas competitivas**; raridades e drops dos equipamentos serão revistos. **Equipamentos são o verdadeiro min-max do jogo.** Dados atuais: monstros — Comum ATK mediana 900 (máx 2200), Rara 1500 (máx 2500), Super 2000 (máx 2800), Lenda 2600 (máx 3750), Secreta 4500 (máx 5000; só 7 cartas); HP semelhante. Equipamentos hoje: 32 cartas (29 Raras, 3 Supers), +400/+200 típico, máx +800/+400, com ×1,6 e afinidade ×1,5. Com +1000/+1000 por slot: uma Comum 900/800 com 3 slots vira ~3900/3800 (acima de uma Secreta pura).
4. **A emoção do drop continua**: raridade da carta e foil (sem sorteio de slots).
5. **Save forjado não é preocupação**: no futuro tudo via backend/servidor; hoje só amigos testam. Ignorar o risco de `push_save`.
6. **Furadores TERÃO chance de falha** (decidido). Falha só gasta o item (a carta não se perde — confirmar).
7. **Escala de tempo desejada:** o número de 3 h para furar um deck todo era "uma loucura" (barato demais). Min-max pode levar **dezenas de horas**; um **deck full Secreto** pode levar **semanas** (com sorte nas falhas).

Perguntas desta rodada: (a) tabela de chance de falha e custo por tier/furo para atingir essas escalas; (b) como evitar que furar cartas baratas (Comuns) com equipamento forte seja sempre o ótimo, se o preço do Furador segue a raridade da carta; (c) o híbrido (slot 2 por 10 vitórias) ainda faz sentido ou o Furador puro com falha é melhor num jogo de Mercado?; (d) design dos equipamentos fixos (+1000/+1000), tiers, drops e variedade; (e) loop de endgame.
