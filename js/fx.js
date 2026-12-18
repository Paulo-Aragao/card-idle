/**
 * Helpers de "juice" no DOM: tempo escalado pela velocidade, tremor em px inteiros,
 * números flutuantes em degraus, moedas voando para o HUD e contadores animados.
 * Tudo funciona sem GSAP (fallback aplica o estado final direto).
 */

export const juice = {
  speed: 1,
  reduced: false,
  lite: false, // gráficos leves (celular/aparelho fraco): menos partículas, sem brilho contínuo
  offstage: false, // arena fora da tela (celular rolado para o console): nada de coreografia
};

const gsap = () => window.gsap || null;

/**
 * Reinicia a animação CSS de uma classe sem forçar layout (`void el.offsetWidth`) quando possível:
 * a classe sai sozinha no `animationend`; se ainda estiver rodando, só volta o relógio da animação.
 * Use em animações que vivem no PRÓPRIO elemento (não em filhos).
 */
export function replayClass(el, cls) {
  if (!el) return;
  if (!el._replay) {
    el._replay = new Set();
    el.addEventListener("animationend", (e) => {
      if (e.target === el) for (const c of el._replay) el.classList.remove(c);
    });
  }
  el._replay.add(cls);
  if (el.classList.contains(cls)) {
    const running = el.getAnimations ? el.getAnimations().filter((a) => a.animationName) : [];
    if (running.length) {
      for (const a of running) a.currentTime = 0;
      return;
    }
    el.classList.remove(cls);
    void el.offsetWidth;
  }
  el.classList.add(cls);
}

/** ms escalado pela velocidade do duelo. */
export function t(ms) {
  return ms / juice.speed;
}

export function wait(ms) {
  return new Promise((r) => setTimeout(r, t(ms)));
}

export function setSpeed(speed) {
  juice.speed = speed;
  document.documentElement.style.setProperty("--speed", String(speed));
}

/** Remove transform/filter inline deixado pelo GSAP: o sprite repousa sem reamostragem. */
export function settle(el, props = "transform") {
  if (!el) return;
  if (gsap()) gsap().set(el, { clearProps: props });
  else el.style.removeProperty(props === "transform" ? "transform" : props);
}

/** Tremor do contêiner (nunca do sprite) com amplitude inteira. */
export function shake(el, intensity = 4) {
  if (!el || juice.reduced || intensity <= 0) return;
  const g = gsap();
  if (!g) return;
  const amp = Math.max(1, Math.round(intensity));
  g.killTweensOf(el, "x,y");
  const tl = g.timeline({ onComplete: () => settle(el) });
  const steps = 5;
  for (let i = 0; i < steps; i++) {
    const k = 1 - i / steps;
    tl.to(el, {
      x: Math.round((i % 2 ? -1 : 1) * amp * k),
      y: Math.round((Math.random() - 0.5) * amp * k),
      duration: 0.035,
      ease: "none",
    });
  }
  tl.to(el, { x: 0, y: 0, duration: 0.04 });
}

/** Tier 0/1/2 a partir do valor (dano, cura, buff). */
export function tierOf(amount) {
  const a = Math.abs(amount || 0);
  return a >= 1500 ? 2 : a >= 600 ? 1 : 0;
}

/**
 * Número/etiqueta flutuante.
 * @param {HTMLElement} layer camada .fx-layer
 * @param {{x:number,y:number}} at posição relativa à camada
 * @param {string} text
 * @param {"dmg"|"heal"|"buff"|"debuff"|"info"|"kw"|"crit"} kind
 */
export function popText(layer, at, text, kind = "dmg", tier = 0, { delay = 0, rise = 46 } = {}) {
  if (!layer) return;
  const el = document.createElement("div");
  el.className = `pop ${kind} t${tier}`;
  el.textContent = text;
  el.style.left = `${Math.round(at.x)}px`;
  el.style.top = `${Math.round(at.y)}px`;
  layer.appendChild(el);
  const g = gsap();
  const life = juice.reduced ? 700 : 900;
  if (!g) {
    setTimeout(() => el.remove(), t(life));
    return;
  }
  const jitter = Math.round((Math.random() - 0.5) * 24);
  g.timeline({ delay: t(delay) / 1000, onComplete: () => el.remove() })
    .fromTo(el, { scale: tier === 2 ? 2.2 : 1.6, opacity: 0, x: 0, y: 0 }, { scale: 1, opacity: 1, duration: t(120) / 1000, ease: "back.out(3)" })
    .to(el, { x: jitter, y: -rise - tier * 10, duration: t(life - 300) / 1000, ease: "power2.out" })
    .to(el, { opacity: 0, duration: t(180) / 1000 }, "-=0.18");
}

/** Contador animado (DP, Pó) com bump no contêiner. */
export function countTo(el, from, to, { duration = 600, pill = null } = {}) {
  if (!el) return;
  if (pill) {
    pill.classList.remove("bump");
    void pill.offsetWidth;
    pill.classList.add("bump");
  }
  const g = gsap();
  if (!g || from === to) {
    el.textContent = formatNum(to);
    return;
  }
  const obj = { v: from };
  g.to(obj, {
    v: to,
    duration: duration / 1000,
    ease: "power1.out",
    onUpdate: () => (el.textContent = formatNum(Math.round(obj.v))),
    onComplete: () => (el.textContent = formatNum(to)),
  });
}

export function formatNum(n) {
  return Number(n).toLocaleString("pt-BR");
}

/** Moedas saem de um ponto da tela e voam até o alvo (HUD). `onArrive` a cada moeda. */
export function flyCoins(layer, fromRect, toEl, count = 10, onArrive = null) {
  const g = gsap();
  if (!layer || !toEl || !g || juice.reduced) {
    onArrive?.(true);
    return;
  }
  const to = toEl.getBoundingClientRect();
  const tx = to.left + 14;
  const ty = to.top + to.height / 2;
  for (let i = 0; i < count; i++) {
    const c = document.createElement("div");
    c.className = "coin";
    const sx = fromRect.left + fromRect.width / 2;
    const sy = fromRect.top + fromRect.height / 2;
    c.style.left = `${sx}px`;
    c.style.top = `${sy}px`;
    layer.appendChild(c);
    const ang = Math.random() * Math.PI * 2;
    const r = 30 + Math.random() * 60;
    g.timeline({ delay: i * 0.035, onComplete: () => { c.remove(); onArrive?.(i === count - 1); } })
      .to(c, { x: Math.cos(ang) * r, y: Math.sin(ang) * r - 20, duration: 0.25, ease: "power2.out" })
      .to(c, { x: tx - sx, y: ty - sy, duration: 0.45, ease: "power2.in" });
  }
}

export function toast(container, text, kind = "") {
  if (!container) return;
  const el = document.createElement("div");
  el.className = `toast ${kind}`;
  el.textContent = text;
  container.appendChild(el);
  setTimeout(() => {
    el.style.transition = "opacity 0.3s";
    el.style.opacity = "0";
    setTimeout(() => el.remove(), 320);
  }, 2600);
}

export function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

/**
 * Toque longo (celular) = botão direito. Dispara um `contextmenu` no elemento tocado,
 * então os mesmos handlers de PC funcionam (iOS não gera contextmenu sozinho).
 * O clique que vem logo depois e o contextmenu nativo do Android são engolidos.
 */
export function enableLongPress(root, { ms = 450 } = {}) {
  let timer = null;
  let start = null;
  let swallowUntil = 0;
  const clear = () => {
    clearTimeout(timer);
    timer = null;
  };
  root.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch") return;
    start = { x: e.clientX, y: e.clientY, target: e.target };
    clear();
    timer = setTimeout(() => {
      timer = null;
      swallowUntil = performance.now() + 700;
      navigator.vibrate?.(12);
      start.target.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: start.x, clientY: start.y }));
    }, ms);
  });
  root.addEventListener("pointermove", (e) => {
    if (timer && start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) clear();
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach((t) => root.addEventListener(t, clear));
  const swallow = (e) => {
    // Android pode gerar o contextmenu nativo antes do nosso timer: aí vale o nativo
    if (e.type === "contextmenu" && e.isTrusted && timer) return clear();
    if (performance.now() < swallowUntil && e.isTrusted) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  };
  root.addEventListener("click", swallow, true);
  root.addEventListener("contextmenu", swallow, true);
}
