---
name: game-juice-feedback
description: Como adicionar ou melhorar feedback visual (GSAP, Canvas VFX) e sonoro (Web Audio) no Sacred Cards Idle seguindo o fluxo evento do motor → ui.js → vfx.js → sound.js. Use ao criar keyword, magia, evento de combate, recompensa, booster ou qualquer interação que precise de "juice", e ao revisar se algo está legível em 1x/2x/4x.
---

# Game Juice & Feedback — Sacred Cards Idle

Pilar 3 do GDD: **leitura imediata + alto feedback**. Num idle o jogador muitas vezes olha a arena de canto de olho (Segunda Tela), então o feedback precisa comunicar *o que aconteceu* em menos de 1 segundo, mesmo a 4x.

## Arquitetura (não quebrar)
1. `js/battleEngine.js` **só emite eventos** (`onEvent(event, state)`): `turn_start`, `summon`, `combat_calc`, `combat`, `direct_attack`, `flank_attack`, `spell_cast`, `equip`, `synergy`, `keyword_proc`, `match_start`… Nada de DOM, GSAP, Canvas ou áudio lá.
2. `js/ui.js` traduz o evento numa coreografia (GSAP + chamadas a `this.vfx.*` + `sound.play*`).
3. `js/vfx.js` (`ArenaVFX`) desenha partículas/raios no canvas da arena a 60 FPS.
4. `js/sound.js` (`RetroSoundEngine`) sintetiza o som com `tone()` / `noise()` — sem arquivos de áudio.

Nova mecânica = novo evento (ou novo `kind` em `keyword_proc`) + handler em `ui.js` + método `spawnX` em `vfx.js` + método `playX` em `sound.js`. AGENTS.md §3.5 exige **visual E sonoro**.

## Receita de um bom feedback (camadas, da mais barata à mais cara)
| Camada | Exemplo | Duração @1x |
|---|---|---|
| Antecipação | carta pisca/levanta, círculo mágico | 100–200 ms |
| Impacto | flash, hit-stop, shake curto, número de dano | 50–150 ms |
| Consequência | shatter, partículas, badge de keyword | 300–600 ms |
| Resíduo | ícone persistente (equip badge), barra/contador atualiza | permanente |

- **Hit-stop:** congele a tween por 40–80 ms no contato em golpes letais/críticos — vende peso mais que qualquer partícula.
- **Screenshake:** amplitude em px **inteiros** e ≤ 4 px para golpes comuns; ≤ 8 px para Raigeki/Dark Hole. Aplicar no contêiner da arena, nunca no sprite (ver skill `pixel-perfect-sprites`).
- **Números flutuantes:** dano vermelho, cura verde, buff dourado; tamanho proporcional ao valor (3 degraus, não contínuo). Fonte pixel, contorno escuro de 1 texel.
- **Cor = elemento:** reutilize a cor do elemento (🔥💧🌪️🪨⚡✨) em partículas e flashes para o jogador aprender a leitura elemental.
- **Hierarquia:** só *um* evento "grande" por batida. Se dois efeitos grandes coincidem, enfileire; não sobreponha flashes de tela cheia.

## Velocidade e legibilidade
- Todas as durações devem escalar com a velocidade do jogo (`1x/2x/4x`). A 4x, corte antecipação e resíduo, mantenha impacto.
- Teste cada novo efeito nas três velocidades e com a aba Deck/Dex aberta (a arena continua rodando).
- **Nunca** re-renderize Deck/Dex num tick de combate (AGENTS.md §3.2).

## Som (chiptune GBA)
- Onda quadrada/triangular para tons, `noise()` filtrado para impactos e explosões.
- Família sonora por categoria: Magias = arpejo ascendente; Armadilhas = intervalo dissonante descendente; Keywords = "blip" curto de 2 notas com timbre próprio por keyword.
- Volume: impacto comum ≤ 0.6, eventos raros (Lendária, vitória) podem chegar a 1. Limite polifonia: não toque o mesmo `playX` mais de 1× a cada ~60 ms (a 4x isso vira ruído).
- Sempre respeite `canPlay()` / mudo.

## Acessibilidade de movimento
- Respeite `prefers-reduced-motion: reduce`: desligue shake e flashes de tela cheia, reduza partículas a ~30%, mantenha números e badges.
- Flashes: nunca mais de 3 por segundo em tela cheia.
- GSAP pode estar offline (CDN): todo uso de `window.gsap` precisa de fallback que aplique o estado final direto.

## Checklist ao entregar
- [ ] Evento emitido pelo motor, sem dependência de DOM.
- [ ] Coreografia em `ui.js` com fallback sem GSAP.
- [ ] VFX em `vfx.js` (partículas limpas ao final; nada vazando no array).
- [ ] SFX em `sound.js`.
- [ ] Legível a 1x, 2x, 4x; não trava com aba Deck/Dex aberta.
- [ ] Reduced motion respeitado.
- [ ] Checklist de AGENTS.md §5 executada.
