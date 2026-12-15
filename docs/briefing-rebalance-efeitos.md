# Briefing — redistribuir efeitos entre os monstros (anti "força bruta")

Projeto: **Yu-Gi-Oh! Sacred Cards Idle** (auto-battler idle 3 zonas, deck de 30, 900 cartas do GBA). Leia antes: `AGENTS.md` (§3.3 keywords, §3.4), `GDD.md` (§3 keywords, tabela das keywords), `js/effectsData.js` (formatos), `data/effects.json` (carta → efeitos), `js/battleEngine.js` (motor), `data/cards.json` (cartas), `sim/RELATORIO-SIMULACOES.md`.

## Objetivo do dono (designer)
Tirar o **poder absoluto das builds de força bruta** (maior ATK/HP vence) no meta e abrir espaço para:
1. **Spell lightning** (deck de Magias/Armadilhas),
2. **Reanimar turbo** (cemitério → campo),
3. **Ataque direto** (descartar o deck rival; **Toons terão SEMPRE a keyword `direct_strike`**),
4. **outras estratégias que você enxergar** (ex.: controle/enfraquecer, tribais, mill, ...).
Pode **transformar monstros normais em monstros de efeito** (hoje só 105 de 773 monstros têm efeito). Não crie cartas novas (decisão fechada): use as existentes. Não mexa em arte nem em Magia de Campo/Equipamento.

## Estado atual
- 773 monstros: 105 com efeito. Keywords em uso: sturdy 12, first_strike 8, channel 5, recruit 10, aura 11, fury 7, legacy 4, piercing 9, deathtouch 10, weaken 3, lifesteal 7, rescue 2, grave_power 2, direct_strike 8, slayer 4, reflect 5, negate_traps 1, spellproof 5.
- Raridade dos monstros: common 358, rare 265, super 93, legend 50, secret 7. Os mais fortes são todos Dragões/Deuses sem efeito relevante (Five-Headed 5000/5000, Dragon Master Knight, Blue-Eyes Ultimate 4500/3800, Egípcios 4000/4000, Valkyrion, Gate Guardian...).
- Tipos: Fiend 97, Warrior 92, Spellcaster 75, Aqua 68, Machine 58, Beast 46, Insect 44, Dragon 43...
- Toons existentes: #381 Toon Alligator, #728 Toon Mermaid, #729 Toon Summoned Skull, #767 Blue-Eyes Toon Dragon, #872 Toon Dark Magician Girl (já tem direct_strike), #901 Mundo Toon (campo).
- Magias/Armadilhas jogáveis: 89 (equip 11 fora do deck; board_wipe 3, raigeki 1, heal 5, burn 5, debuff_all 7, trap_weaken 12, aoe_dmg 9, ritual 25, trap_snipe 4, mind_control 2, mill 4, reborn 1). Cada Magia = 1 cópia por deck (`RULES.spellCopies`). Ver `spellProfile` em `js/cardData.js` e `castSpell` no motor.

## Keywords disponíveis (todas declarativas em `data/effects.json`)
- `piercing X` (vence a batalha → descarta X do deck rival) · `deathtouch` · `sturdy` (1x/duelo) · `first_strike` · `reflect X%` · `fury +X` (por turno ou por abate) · `lifesteal X%`
- `recruit` (monsterType: ao morrer, puxa o mais forte desse Tipo do DECK; entra na hora e já golpeia)
- `rescue` (monsterType X: ao morrer, revive do CEMITÉRIO o mais forte do Tipo X sem Resgate, volta com 1 HP no próximo turno)
- `direct_strike` (descarta 1 carta do deck rival, 0 de dano no oposto, mas leva o golpe; deck rival vazio → combate normal)
- `aura` (targetType OU targetElement, +atk/+hp para aliados) · `slayer` (targetType OU targetElement, +ATK por inimigo desse tipo em campo/GY)
- `grave_power` (+ATK por monstro no seu cemitério, filtro de Tipo opcional) · `negate_traps` · `spellproof`
- `weaken X%` (trigger strike|death: -X% do ATK atual do oposto, permanente, piso 100) · `legacy X/Y` (ao morrer, X% ATK e Y% HP divididos entre os sobreviventes do turno) · `channel X/Y` (cada Magia/Armadilha que você usa dá +X ATK/+Y HP permanentes)
Regras fixas: sem `Entrada` (battlecry); `sturdy` 1x; anti-empate (flanqueio com deck vazio; `pendingRecruit`). Um efeito novo de verdade (keyword inexistente) só pode ser proposto como **sugestão separada**, marcada como "exige código".

## O que entregar
Um arquivo em `docs/` (nome dado no seu prompt) em português, com:
1. Diagnóstico curto (por que hoje força bruta vence e o que sua estratégia precisa para existir).
2. **Proposta concreta**: lista de cartas por **id e nome** com o efeito exato em JSON de `data/effects.json` (ex.: `"170": [{"type":"rescue","monsterType":"Zombie"}]`). Use só ids que existem em `data/cards.json`. Normais viram efeito aqui. Priorize cartas **comuns/raras** de uma mesma identidade (tipo/atributo/tema do anime) para criar decks coerentes; deixe as mais fortes (legend/secret) com efeitos que as tornem arriscadas, não só mais fortes.
3. Quais Magias/Armadilhas sustentam a estratégia (ids existentes) e se falta alguma peça.
4. **Nerfs/contrajogo** à força bruta (efeitos nos grandões, ex.: sturdy tirado de quem não precisa, `weaken`/`slayer` em decks anti-Dragão) com ids.
5. Riscos: combos degenerados, empates infinitos, deck de 30 (máx. 3 cópias por nome), efeito inútil por falta de gatilho.
6. Como testar: o que o simulador (`sim/`) teria de medir (win% entre arquétipos, deve haver pedra-papel-tesoura, nenhum arquétipo > ~60% contra todos).
Cite números concretos (quantas cartas, quais ids). Não reescreva código; só proponha. Não toque em nenhum arquivo fora do seu relatório.
