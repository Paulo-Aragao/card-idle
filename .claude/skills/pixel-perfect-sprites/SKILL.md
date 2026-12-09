---
name: pixel-perfect-sprites
description: Regras e técnicas para os sprites 28×32 das cartas ficarem pixel art nítida em telas modernas (DPR 1, 1.25, 1.5, 2, 3, zoom do navegador). Use ao mexer em tamanho/posição/animação de `.card-sprite`, em `syncPerfectPixelScale()`, no filtro LCD, no Teatro de Boosters, ou quando sprites aparecerem borrados, com pixels de tamanhos diferentes ou "tremendo".
---

# Pixel Perfect Sprites — Sacred Cards Idle

Os 900 sprites (`cards/001.png`..`900.png`, 28×32) são a identidade do jogo. Pixel art só fica bonita quando **cada texel vira um bloco idêntico de pixels físicos**. Três coisas quebram isso: escala não inteira, posição fora da grade física e reamostragem por transform/filtro.

## Invariantes (de AGENTS.md — não violar)
- `image-rendering: pixelated;` é **sempre a última** declaração em `.card-sprite` e `.equip-mini-badge img`.
- Tamanhos de sprite só via `--pp-w1..4` / `--pp-h1..4` (nunca `70×80`, `98×112`, `22×25`).
- Nada de artes HD/cropped na `main`.

## 1. Escala: inteiro em pixels **físicos**, não CSS
`syncPerfectPixelScale()` (`js/ui.js`) calcula `physPerTexel = round(desired × DPR)` e converte de volta para CSS px. Em DPR 1.25/1.5 isso dá tamanhos CSS fracionados (ex.: `22.4px`) — **é o correto**: o que importa é o inteiro no dispositivo.
- Ao adicionar um tier novo, use o mesmo `setTier()`; nunca escreva px literal.
- **DPR muda sem `resize`** (arrastar a janela para outro monitor, alguns zooms). Escute também:
  ```js
  const watchDpr = () => {
    const mq = matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    mq.addEventListener("change", () => { this.syncPerfectPixelScale(); watchDpr(); }, { once: true });
  };
  ```

## 2. Posição: alinhar à grade física
Tamanho inteiro não basta: se o sprite começa em `x = 10.3` px físicos, o navegador reamostra e as colunas de pixel ficam desiguais.
- Evite centralizar sprites com `flex`/`translate(-50%)` dentro de contêineres de largura ímpar/fracionada; prefira que o contêiner tenha a largura do sprite + bordas inteiras.
- Para elementos posicionados em JS (voo de carta, cut-in), arredonde para o pixel físico: `const snap = v => Math.round(v * dpr) / dpr;`.
- `will-change: transform` e camadas GPU rasterizam na escala da camada: **remova** `will-change` quando o sprite estiver parado.

## 3. Animações GSAP sem borrar
- **Repouso sempre limpo:** toda tween que mexe em `scale`, `rotation`, `x/y` de um sprite deve terminar em valores neutros (`scale: 1`, `rotation: 0`, `x/y` inteiros) e com `clearProps: "transform"` no `onComplete`.
- **Escala durante animação:** use degraus inteiros (`1 → 2`) ou anime o contêiner/moldura e não a `<img>`. Para "punch" de impacto prefira deslocamento de poucos px (shake) a `scale: 1.08`.
- Rotação/flip 3D (booster) inevitavelmente reamostra: mantenha curtos (< 400 ms) e garanta que a carta pousa com transform zerado.
- `filter: blur()/drop-shadow()` sobre o sprite força reamostragem; coloque brilhos/auras num pseudo-elemento ou no Canvas (`js/vfx.js`), nunca na `<img>`.

## 4. Quando o inteiro não cabe: "sharp bilinear"
Em espaços grandes (Inspetor, Teatro) onde 4× fica pequeno e 5× não cabe, a técnica de emulador é: **upscale nearest-neighbor para o maior inteiro ≥ alvo** num `<canvas>` offscreen e deixar o navegador reduzir suavemente para o tamanho final. Resultado: pixels uniformes com borda de transição de no máximo 1 px físico — muito melhor que bilinear puro e sem pixels de tamanhos diferentes.
```js
function sharpBilinear(img, targetW, targetH, dpr) {
  const k = Math.ceil((targetW * dpr) / img.naturalWidth);
  const c = document.createElement("canvas");
  c.width = img.naturalWidth * k; c.height = img.naturalHeight * k;
  const ctx = c.getContext("2d"); ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c; // exibir com image-rendering: auto, width/height = target CSS px
}
```
Use **só** fora dos tiers 1–4 e documente onde.

## 5. Filtros que deixam a pixel art "bonita" (opcionais, sempre desligáveis)
- **LCD GBA SP (já existe, `body.lcd-filter`):** grade de subpixel desenhada como overlay com período igual a `--pp-cell` (1 texel). Nunca use período fixo em CSS px — em DPR fracionado gera moiré.
- **Correção de cor GBA:** os sprites originais foram pintados supersaturados para a tela escura do GBA. Um modo "Cor GBA" pode aplicar `filter` no contêiner da arena (não na img) — ou melhor, uma matriz de cor num canvas — com leve dessaturação + gama. Ofereça como toggle, padrão desligado.
- **Scanlines/CRT:** overlay em pseudo-elemento com `repeating-linear-gradient` cujo passo é `var(--pp-cell)`; opacidade ≤ 0.18.
- Overlays: `pointer-events: none`, `mix-blend-mode: multiply`, nada de `backdrop-filter` (borra o que está atrás).

## 6. Verificação obrigatória
1. Abrir `http://localhost:8080` no navegador embutido e testar zoom 100%, 125%, 150%, 200% (ou `resize_window` + DPR do sistema).
2. Fazer zoom de screenshot (`computer` → `zoom`) num sprite da arena, do deck e do Inspetor: todos os pixels do mesmo tamanho, sem borda borrada.
3. Conferir via JS: `getComputedStyle(el).width` × DPR é múltiplo inteiro de 28, e `el.getBoundingClientRect().left × DPR` é inteiro (±0.01).
4. Rodar a checklist de AGENTS.md §5.
