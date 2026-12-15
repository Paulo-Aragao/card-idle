# Proposta consolidada — redistribuição de efeitos (anti força bruta)

Fontes: 3 relatórios Haiku (`rebalance-spell-lightning.md`, `rebalance-reanimar.md`, `rebalance-direto-e-extras.md`; JSON completo por carta dentro de cada um). Conferi por script: todos os 57 ids existem e são monstros; só 3 ids têm propostas conflitantes (832, 866, 890, todas sobre o nerf dos grandões). Nada foi aplicado em `data/effects.json`; nenhuma simulação foi rodada (os win% dos relatórios são leitura de dados).

## 1. Nerfs à força bruta (consenso dos 3)
- `piercing 2 → 1` em #380 e #866 Blue-Eyes Ultimate, #890 Dragon Master Knight (mantém o `slayer`), #832 Obelisk. Conflito: o agente de mill queria **tirar** o piercing do #866; fico com 1.
- Tirar `spellproof` de #832, #833 Slifer, #834 Ra: Controle Mental/Troca de Coração passam a roubar Deuses (resposta natural ao deck de Magias).
- Tirar `sturdy` de #371 e #373 (não precisam; 12 cartas têm sturdy e isso protege demais o brute).
- Opcional (só um agente): `direct_strike` em #889, #883, #374: o grandão passa a descartar deck em vez de bater no monstro.

## 2. Spell lightning
- Motor de escala: `channel`. Novos carregadores: #220, #259, #578, #861 (40/40–60), #622 e #042 (50/50–60); nerf do #721 para 100/60. Mantêm: #035/#865, #016, #428.
- 12 Magias de suporte sem board wipe (ex.: #337 Raigeki, #781/#784 controle mental, #895 Monster Reborn, #789 Pot of Greed, #894/#660/#672/#653/#786 dano em área, #896/#790 mill). Falta pouca coisa: o gargalo é o payoff (`channel`), não a Magia.
- Contrajogo ao brute: `slayer Dragon 250` em #143 e #253; `weaken 10%` em #744.
- Risco: 4 carregadores empilhados somam ~1.900 ATK/HP por duelo → começar com o nerf do #721 e testar variantes em `sim/variants.mjs`.

## 3. Reanimar turbo
- Hoje só 2 monstros têm `rescue` e 1 tem `grave_power`; morrer não rende nada.
- Fadas com `rescue Zombie`: #540, #208, #592, #264, #795, #170 (além de #582 e #874, que troca o `fury` por Resgate).
- Zumbis de apoio: #096 e #030 `legacy`; #098 `recruit Zombie`; #132 `grave_power 60` filtrado a Zumbi; #719 `direct_strike`; #099 troca fury por `legacy 60/60`; #800 troca sturdy por `legacy 30/30`.
- Peças: #895 Monster Reborn, #699/#694 rituais. Sem mill no deck (mill enche o cemitério rival e alimenta o Resgate dele).
- Já checado no motor: Resgate não faz loop puro (exclui quem tem Resgate); Monster Reborn e rituais contornam, mas têm limite de 1 cópia. Riscos: Resgate falha com cemitério vazio no começo; Resgate+Recrutar no mesmo monstro se anulam.

## 4. Ataque direto (Toons) e mill
- **Todos os Toons com `direct_strike`:** #381 Toon Alligator, #728 Toon Mermaid, #729 Toon Summoned Skull, #767 Blue-Eyes Toon Dragon (novos); #872 já tinha. #901 é campo e fica fora.
- Mais 6 comuns de ATK baixo com `direct_strike`: #024, #009, #104, #135, #050, #102 (total 18 cartas).
- Mill por Magia: #789 (2 cartas), #788, #790, #896. `piercing` novo em #116, #053, #141 (Insetos) para fechar o mill-tribal sem depender de elite.
- Riscos: o poder exibido (`deckPower`) superestima #729 (2500) e #767 (3000), porque dano em monstro é 0; mill + `piercing 3` (#562) pode drenar rápido.

## 5. Estratégia extra: controle anti-brute (e caçador de Dragão)
- `deathtouch` em #107 e #118; `weaken 10%` em #005; `weaken 25% ao morrer` em #112; `reflect 100%` em #088; junto com o que já existe (#148, #233, #203, #748, #756, #769, #869, #848).
- Caçador: `slayer Dragon 200` em #029 e #100 (com #811 e #890 já existentes); Insetos com aura (#762) + piercing.

## 6. Pedra-papel-tesoura esperado (hipótese, não medida)
brute > mill (bate no monstro e o mill demora) · mill/direto > spell (encurta o duelo e corta as Magias) · spell (Controle Mental, Raigeki, channel) > brute · reanimar > controle e spell lento · controle (deathtouch/weaken) > brute que bate primeiro. O ciclo só existe se a simulação confirmar.

## 7. Correções aos relatórios
- O relatório de spell lightning disse que as 11 Magias de equip são legais no deck: **não são** (`offDeck`), então não entram nos 30.
- O agente de mill citou nomes de #790/#896 que não batem com o TCG; vale conferir antes de cravar o tema.
- `computeRarity` sobe 1 degrau de raridade para toda carta com efeito: transformar normais em efeito também muda raridade (e valor) delas.

## 8. Como validar antes de aplicar
Matriz de arquétipos em `sim/tournament.mjs` (brute, spell, reanimar, direto/mill, controle, caçador): nenhum acima de ~60% no conjunto, duelos < 3000 batidas, % de duelos batendo `TURN_HARD_CAP`, contagem de Magias e de `channel` por duelo; depois `keywords_check`, `power_check`, `ladder`, `duelists_check` e retune da escada.
