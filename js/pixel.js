/**
 * Perfect Pixel: escala inteira por pixel FÍSICO para os sprites 28×32.
 * Atualiza --pp-w1..4 / --pp-h1..4, --pp-cell (1 texel no tier 3) e --pp-hair (1 px físico).
 */

let cellPx = 3;

export function syncPerfectPixelScale() {
  const dpr = window.devicePixelRatio || 1;
  const root = document.documentElement.style;
  const setTier = (tier, desired) => {
    const physPerTexel = Math.max(1, Math.round(desired * dpr));
    const css = physPerTexel / dpr;
    root.setProperty(`--pp-w${tier}`, `${(28 * css).toFixed(4)}px`);
    root.setProperty(`--pp-h${tier}`, `${(32 * css).toFixed(4)}px`);
    root.setProperty(`--pp-t${tier}`, `${css.toFixed(4)}px`);
    if (tier === 3) {
      root.setProperty("--pp-cell", `${css.toFixed(4)}px`);
      cellPx = css;
    }
  };
  setTier(1, 1);
  setTier(2, 2);
  setTier(3, 3);
  setTier(4, 4);
  root.setProperty("--pp-hair", `${(1 / dpr).toFixed(4)}px`);
}

/** Tamanho (CSS px) de 1 texel no tier 3 — usado pelo VFX para alinhar partículas à arte. */
export function getCell() {
  return cellPx;
}

/** O DPR pode mudar sem "resize" (janela arrastada para outro monitor). */
export function watchDevicePixelRatio(onChange) {
  if (!window.matchMedia) return;
  const mq = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
  const handler = () => {
    syncPerfectPixelScale();
    onChange?.();
    watchDevicePixelRatio(onChange);
  };
  if (mq.addEventListener) mq.addEventListener("change", handler, { once: true });
  else if (mq.addListener) mq.addListener(handler);
}

export function initPerfectPixel(onChange) {
  syncPerfectPixelScale();
  window.addEventListener("resize", () => {
    syncPerfectPixelScale();
    onChange?.();
  });
  watchDevicePixelRatio(onChange);
}
