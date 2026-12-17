# Rituais jogáveis + mão persistente — IMPLEMENTADO (decisões do criador no fim)

> **Status:** implementado e medido. Este arquivo guarda a proposta original; o que foi decidido e os resultados estão em [BALANCE.md](BALANCE.md) §2–3 e no GDD 3.1/3.2/4.1. Diferenças em relação à proposta: perder = **golpe sem defesa** (deck vazio não perde sozinho, ideia do criador, estilo Digimon); **Armadilhas saem da mão**; todo equipamento é de inventário; saves antigos são ignorados (SQL de reset em `supabase/reset_saves.sql`); Exodia **invoca** (Contrato do Proibido, +4000) porque vitória direta dava 89–98%; a Magia nova do Dragão de Cinco Cabeças é a #981 e o Contrato do Proibido a #982; as raridades dos Rituais seguem a do monstro invocado.

Ideia do criador: as Magias de Ritual deixam de ser "+400/+400" e passam a **invocar versões Ritual de monstros**, cartas azuis que **só existem durante o duelo**. Junto, o jogo passa a entender que o jogador tem uma **mão**: compra até ter monstros jogáveis e guarda Magias que ainda não podem resolver. Este documento organiza a ideia, propõe regras fechadas o bastante para implementar e lista as decisões que dependem de você.

## 1. Como fica o ritual

**Carta de Ritual (monstro azul):** categoria nova `ritual_monster`. Moldura **azul** (nova em `js/cardFrame.js`), não dropa, não entra na coleção/Fichário/Mercado, não entra em deck, não aparece em booster. Só nasce quando uma Magia de Ritual resolve. Dados em `data/rituals.json` (um por Magia).

**Magia de Ritual:** continua sendo carta de deck (1 cópia, vai à mão). Cada uma tem **condição** e **custo**:

| Tipo de condição | Exemplo |
|---|---|
| `gy_type` — N monstros de um Tipo no **seu** Cemitério | Five-Headed Dragon: 5 Dragões |
| `gy_ids` — cartas específicas no Cemitério | Gate Guardian: Sanga + Kazejin + Suijin |
| `gy_element` — N de um Elemento | (a definir por carta) |
| `parts` — peças em mão/Cemitério/campo | Exodia: as 5 partes |
| `field_tribute` — sacrificar monstros do campo (opcional) | rituais "baratos" |

**Custo:** as cartas usadas são **banidas** (saem do Cemitério para uma zona de banidos, `side.banished`) — isso "limpa a comida" de Reborn, Resgate, Poder Sombrio e dos outros rituais, como você pediu. **Resultado:** o monstro Ritual entra numa **zona vazia** com stats próprios (podem ser maiores que o do monstro original, porque custou 2–5 cartas).

**Efeito colateral bom:** o ritual vira o motivo de **encher o Cemitério** (decks de Reanimar/Resgate/Zumbi/Mill ganham uma saída ofensiva), sem depender de Controle Mental/Reborn.

## 2. Mapa: Magia de Ritual → monstro Ritual (dados reais)

O jogo já tem **24 monstros Ritual** (`monster_type: Ritual`) e **25 Magias de Ritual**, quase 1:1. Pareamento proposto (nomes do GBA) e condição inicial (a calibrar na simulação; `N` cresce com o ATK):

| Magia | Ritual que invoca | ATK/HP atual | Condição proposta |
|---|---|---|---|
| #667 Gate Guardian Ritual | Gate Guardian (#374) | 3750/3400 | Sanga #371 + Kazejin #372 + Suijin #373 no Cemitério |
| #670 Black Luster Ritual | Black Luster Soldier (#364) | 3000/2500 | 4 Guerreiros no Cemitério |
| #671 Zera Ritual | Zera the Mant (#360) | 2800/2300 | 4 Demônios |
| #722 Dark Magic Ritual | Magician of Black Chaos (#721) | 2800/2600 | 4 Magos |
| #680 Curse of Tri-Horned Dragon | Tri-Horned Dragon (#705) | 2850/2350 | 4 Dragões |
| #698 Cosmo Queen's Prayer | Cosmo Queen (#708) | 2900/2450 | 4 Magos |
| #678 Revival of Sennen Genjin | Sengenjin (#703) | 2750/2500 | 3 Bestas-Guerreiras/Bestas |
| #692 Turtle Oath | Crab Turtle (#710) | 2550/2500 | 3 Aqua |
| #697 Garma Sword Oath | Garma Sword (#716) | 2550/2150 | 3 Guerreiros |
| #694 Resurrection of Chakra | Chakra (#709) | 2450/2000 | 3 Demônios |
| #696 Javelin Beetle Pact | Javelin Beetle (#717) | 2450/2550 | 3 Insetos |
| #691 Revived Serpent Night Dragon | Serpent Night Dragon (#706) | 2350/2400 | 3 Dragões |
| #700 Fortress Whale's Oath | Fortress Whale (#718) | 2350/2150 | 3 Peixes |
| #673 War-Lion Ritual | Super War-Lion (#356) | 2300/2100 | 3 Bestas |
| #679 Novox's Prayer | Skull Guardian (#704) | 2050/2500 | 3 Guerreiros |
| #674 Beastly Mirror Ritual | Fiend's Mirror (#365) | 2100/1800 | 2 Demônios |
| #677 Hamburger Recipe | Hungry Burger (#702) | 2000/1850 | 2 Guerreiros |
| #695 Puppet Ritual | Psycho-Puppet (#715) | 2000/2350 | 2 Demônios |
| #693 Contract of Mask | Mask of Shine & Dark (#720) | 2000/1800 | 2 Magos |
| #676 Commencement Dance | Performance of Sword (#701) | 1950/1850 | 2 Guerreiros |
| #699 Revival of Dokurorider | Dokurorider (#719) | 1900/1850 | 2 Zumbis |
| #666 Yamadron Ritual | Yamadron (#357) | 1600/1800 | 2 Dragões |
| #665 Curse of Millennium Shield | Millennium Shield (#362) | 0/3000 | 2 Guerreiros |
| #783 Black Illusion Ritual | Relinquished (#731) | 0/0 | 2 Magos (mantém Dreno 100%) |
| #675 Ultimate Dragon | **Blue-Eyes Ultimate Dragon** (volta, só como Ritual) | 4500/3800 | 3 Blue-Eyes White Dragon (#001/#887) no Cemitério |
| **NOVA** Five-Headed Dragon Ritual | **Five-Headed Dragon** (ex-F.G.D., só como Ritual) | 5000/5000 | 5 Dragões no Cemitério (banidos) |
| **NOVA** Contract with Exodia | **Exodia** (vitória) | — | 5 partes (#017–#021) entre mão + Cemitério + campo → banir e **ganhar o duelo** |

Consequências a decidir (§5): os 24 monstros Ritual **saem do pool normal** (viram só-ritual). São corpos fortes (GG, BLS, Tri-Horned, Zera…), então a **força bruta perde cartas** (bom para o balance) e os decks de rivais/drops que os usam precisam de troca.

## 3. Mão persistente (nova regra de compra)

Hoje: 1 compra por batida; Magia sem zona vazia vai para `side.hand` (standby). Proposta — **mão de verdade**:

1. **Compra de reposição:** no início de cada turno, enquanto (`zonas vazias` > `cartas jogáveis na mão`) e o deck não acabou e a mão < **limite 6**, compra 1. Cartas jogáveis = monstros **ou** Magias que podem **ocupar zona agora** (`reborn` com alvo no Cemitério, `mind_control` com alvo inimigo, **ritual com condição satisfeita**).
2. **Colocar:** preenche as zonas vazias com a melhor opção (maior valor primeiro); um ritual que preenche zona vence monstro comum se sua condição estiver pronta.
3. **Magias de apoio ficam retidas** na mão até o momento certo (`shouldCast`): `raigeki`/`board_wipe` quando o inimigo tem ≥2 monstros e há vantagem; `burn` quando mata ou o inimigo lidera; `heal` quando há aliado ferido; `team_buff`/`equip` quando há ≥2 aliados; `ward` quando o inimigo tem Magia/Armadilha na mão (ou por padrão ao começar combate); Armadilhas ficam "armadas" e disparam no gatilho. Isso **substitui o standby atual** (as isentas Controle Mental/Reborn passam a ser "preenchedoras" naturalmente).
4. **Limite da mão:** estourou → descarta a carta de menor valor (Magia descartada vai ao Cemitério de Magias e **não** conta para Poder Sombrio/rituais).
5. **Exodia:** as partes **não são jogáveis** (ficam retidas na mão, não ocupam zona). Com as 5 na mão (ou 4 + o ritual, ou mão+Cemitério pelo ritual "Contract with Exodia") ganha o duelo. Cria um deck "dedicado" (Pot of Greed, compra extra) sem virar combo infinito: se descartar por limite da mão, vira Cemitério (ainda conta pelo ritual).
6. **IA do rival** usa exatamente a mesma lógica (decks dos duelistas incluem as Magias de Ritual dos seus monstros).

**Riscos:** deck acabar mais cedo (compra de reposição), Exodia viável demais com mill/compra, mão retida inflar Magias de poder. Medir com `meta_lab`: duração do duelo, `deck_out`, win% de Mill/Exodia/Reanimar.

## 4. Raridades das Magias/Campo (já aplicado nesta rodada)

- **SEC:** Megamorph (#657), Axe of Despair (#304), 7 Completed (#900).
- **UR:** Horn of the Unicorn (#314), Metalmorph (#658), Legendary Sword (#301), Sword of Dark Destruction (#302), Mundo Toon (#901).
- **Super Rara:** todas as demais Equip (36 cartas, incluindo as 11 de deck).

## 5. Decisões que dependem de você
1. **Quais Rituais viram "só-ritual"?** Proposta: os 24 monstros Ritual do GBA (lista acima) + Blue-Eyes Ultimate Dragon + F.G.D. Se preferir manter alguns na coleção, é só tirar da lista.
2. **Saves existentes:** quem já tem cópia de um desses monstros: (a) trocar por uma cópia da Magia de Ritual correspondente, (b) devolver DP, ou (c) ambos. Recomendo (a) com (b) se já tiver a Magia.
3. **Exodia:** vitória instantânea reduz o jogo a "montar 5 cartas". Alternativa: o ritual invoca o *Exodia, o Proibido* (ex.: 5000/5000, imune a Magia) em vez de ganhar direto. Qual?
4. **Mão retida:** limite 6 e compra de reposição como acima? Quer que a Armadilha fique "armada" (reativa) ou que também espere na mão?
5. **Condições** da tabela são um primeiro chute (N por faixa de ATK); calibramos na simulação.

## 6. Trabalho técnico (quando aprovado)
`data/rituals.json`; categoria `ritual_monster` + moldura azul (`cardFrame.js`) + `offDeck`/sem drop/sem coleção; migração de save; `side.banished`; novo ciclo de compra/mão em `battleEngine.js` (`stepDraw`/`refill`/`shouldCast`) e eventos `ritual_summon`, `hand_hold`, `exodia_win`; VFX/SFX do ritual em `arena.js`/`vfx.js`/`sound.js`; decks e drops dos rivais; editor de cartas (aba de ritual); testes em `keywords_new_check` + novo `ritual_check`; roster do `meta_lab` (decks de ritual, Exodia, Reanimar novo) e retune da escada.
