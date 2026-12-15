# Resultado do rebalance de efeitos (rodada 2: efeitos mais fortes + Magias)

Ferramentas: `sim/meta_lab.mjs` (aplica uma variante em memória, sem tocar em `data/`) + `sim/meta_variants.mjs` (todas as variantes testadas) + `sim/meta_effects.mjs` (os 10 decks de arquétipo, ids fixos). `node sim/meta_lab.mjs --v=<nome> --games=200`.

## O que a medição ensinou
1. **Efeitos de valor fixo não competem com stats.** Canalizar 250, 500 e até 800 fixo: Spell lightning seguia em ~20–26%. Os grandões têm 4000+ de ATK/HP; só efeito **percentual** escala junto (Canalizar 25% → 29%, **40% → 47%**, 40% + Primeiro Golpe → 82%).
2. **Ataque Enfraquecer ao golpear não funciona em monstro fraco:** ele morre antes de golpear (o grandão bate primeiro). Só o gatilho "ao morrer" é garantido, e mesmo a 60% o Controle seguiu em 0%.
3. **Primeiro Golpe + Toque Mortífero é a resposta real ao brute:** 1 carta = 26%, 3 cartas = 63%, 11 cartas = 100%. Por isso só 3 cartas (#107, #118, #120) têm o combo.
4. **Ataque Direto precisa de volume:** mill 1 → Toons 16%; mill 2 → 42%; mill 3 → 53% (mas o deck Mill, que também usa esses monstros, sobe para 79%).
5. **Reanimar só presta se reviver algo forte:** Resgate "do mesmo Tipo" (Zumbis de 1200–2200 ATK) fica em ~1–12% mesmo com HP cheio; **Resgate Qualquer (qualquer Tipo, inclusive o Cemitério inimigo) com HP cheio** → 47% (60% de HP → 38%).
6. **As 6 Magias clássicas são o que faz o brute+Magias vencer o brute puro (90%).** Anular uma por vez quase não muda; só nerfar todas junto (Raigeki, Dark Hole, Controle Mental ×2, Crush Card; Reborn mantida) leva brute+6 de 89% para ~63%.

## Mudanças aplicadas
- **Motor:** `rescue.hp` (% do HP ao voltar) e `monsterType: "Any"` (ambos os Cemitérios); `channel.pct` (juros); `direct_strike.value` (cartas por golpe); `mind_control` com `maxAtk`.
- **Efeitos (`data/effects.json`):** Primeiro Golpe + Toque Mortífero em #107/#118/#120; Toons com `direct_strike` 2; 8 Fadas/Dark Witch com `rescue Any 100%`; 11 carregadores com `channel 45%`; Caçador de Dragão 800 em #029/#100/#143/#253.
- **Magias (`js/cardData.js`):** Raigeki 1400 → 500, Dark Hole 1200/550 → 400/400, Controle Mental/Troca de Coração só tomam monstro com até 1800 ATK, Crush Card -550 → -200 ATK. A Magia deixa de ser a vitória do brute e passa a ser combustível do Canalizar.

## Matriz final (200 duelos por confronto; antes → depois, win% médio)
| Deck | Antes | Depois |
|---|---|---|
| Tribal Dragão +6 Magias | 91% | 67% |
| Força bruta 24 + 6 Magias | 90% | 62% |
| Mill | 65% | 62% |
| Tribal Dragão | 68% | 56% |
| Controle (Primeiro Golpe + Toque Mortífero) | 21% | 55% |
| Força bruta 30 monstros | 68% | 50% |
| Spell lightning | 20% | 46% |
| Caçador de Dragão | 49% | 35% |
| Ataque Direto (Toons) | 16% | 33% |
| Reanimar | 12% | 33% |

Faixa: 12–91% → 33–67%. Nenhum duelo chegou ao limite de turnos (0 / 11.000).

## Em aberto
- **Tribal Dragão +6 Magias (67%) e Força bruta +6 (62%) ainda lideram.** O que sobra é stat bruto (Blue-Eyes, Dragon Master Knight…); resolver exige mexer em stats/teto de deck ou mais contrajogo. O Caçador de Dragão (35%) pode subir (800 → ~1000 ou sturdy: com sturdy dá 77%).
- Só o carregador do Canalizar a 45% foi interpolado entre 40% (testado) e 50% (testado): reconferir se mexer.
- Retune da escada: ver `data/ladder.json` (bonusCurve).
