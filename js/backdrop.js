/**
 * FoeBackdrop — a arte grande do rival como fundo da arena + apresentação (intro) e fim de duelo em tela cheia.
 *
 * Camadas dentro de `#mat` (todas só `transform`/`opacity`/`filter`, sem layout):
 *   #foe-backdrop (atrás das zonas): arte (ou fallback com o rosto/emblema) + tinta da cor do duelista + vinheta.
 *   #foe-stage (acima das cartas, abaixo do banner): intro estilo Duel Links e poses de vitória/derrota.
 * Só a arte do rival atual fica na memória (a anterior é descartada após o crossfade). Animações usam a Web
 * Animations API (sem GSAP, então funcionam offline); movimento reduzido = estático/fades curtos.
 * O desenho é suave (anime): aqui NÃO vale o pixelated das cartas.
 */
import { artInfo, loadImage, setPortrait, poseHTML } from "./portraits.js";
import { juice, t, escapeHtml } from "./fx.js";

const MOOD_CLASS = ["happy", "angry", "surprised", "worried", "ashamed", "lost"];

export class FoeBackdrop {
  constructor(mat) {
    this.mat = mat;
    this.root = document.getElementById("foe-backdrop");
    this.stage = document.getElementById("foe-stage");
    this.layers = [...this.root.querySelectorAll(".bd-layer")];
    this.active = 0;
    this.token = 0;
    this.slug = null;
    this.imgs = { art: null, win: null, lose: null }; // só o rival atual
    this.anims = new Set();
    this.px = 0;
    this.py = 0;
    this.raf = 0;
    mat.addEventListener("pointermove", (e) => this.onPointer(e), { passive: true });
    mat.addEventListener("pointerleave", () => this.setParallax(0, 0));
  }

  // ==================== fundo ====================

  /** Troca o rival (crossfade). Resolve quando a arte (ou o fallback) já está na tela. */
  async setFoe(d) {
    const token = ++this.token;
    this.mood("neutral");
    this.root.style.setProperty("--foe", d.color || "#c9a45a");
    this.root.dataset.foe = d.portrait || "none";
    const slug = d.portrait || null;
    const same = slug && slug === this.slug;
    this.slug = slug;
    if (same && this.imgs.art) return;
    // descarta as imagens do rival anterior
    this.imgs = { art: null, win: null, lose: null };
    const info = slug ? artInfo(slug) : { art: null, win: null, lose: null };
    const art = await Promise.race([loadImage(info.art), new Promise((r) => setTimeout(() => r(null), 1500))]);
    if (token !== this.token) return;
    this.imgs.art = art;
    const next = (this.active + 1) % this.layers.length;
    const layer = this.layers[next];
    layer.classList.toggle("is-art", Boolean(art));
    layer.classList.toggle("is-face", !art);
    layer.style.backgroundImage = art ? `url("${info.art}")` : "none";
    const face = layer.querySelector(".bd-face");
    if (face) {
      if (art) face.textContent = "";
      else setPortrait(face, d, { mood: "neutral" });
    }
    layer.classList.add("on");
    const prev = this.layers[this.active];
    prev.classList.remove("on");
    this.active = next;
    // libera a arte antiga depois do fade
    setTimeout(() => {
      if (token === this.token && !prev.classList.contains("on")) prev.style.backgroundImage = "none";
    }, 900);
    // poses grandes do fim do duelo: carregam em segundo plano (ociosas), prontas antes do match_end
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 400));
    idle(() => {
      if (token !== this.token) return;
      loadImage(info.win).then((i) => token === this.token && (this.imgs.win = i));
      loadImage(info.lose).then((i) => token === this.token && (this.imgs.lose = i));
    });
  }

  /** Humor do rival: feliz = brilha, bravo = tinta vermelha + tremor curto, derrotado = apaga. */
  mood(mood) {
    const el = this.root;
    if (el.dataset.mood === mood) return;
    el.dataset.mood = mood;
    for (const c of MOOD_CLASS) el.classList.remove(`m-${c}`);
    if (mood !== "neutral") el.classList.add(`m-${mood}`);
    if (mood === "angry" && !juice.reduced) {
      this.animate(this.root.querySelector(".bd-shift"), [
        { transform: "translate(0,0)" },
        { transform: "translate(-3px,1px)" },
        { transform: "translate(3px,-1px)" },
        { transform: "translate(-2px,0)" },
        { transform: "translate(0,0)" },
      ], { duration: t(320), easing: "linear" });
    }
  }

  /** Fim do duelo: vitória sua = arte apaga; derrota = tinta vermelha forte. */
  setOutcome(won) {
    this.root.classList.toggle("m-lost", won);
    this.root.classList.toggle("m-won", !won);
  }

  resetOutcome() {
    this.root.classList.remove("m-lost", "m-won");
  }

  onPointer(e) {
    if (juice.reduced || juice.lite || e.pointerType === "touch") return;
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      const r = this.mat.getBoundingClientRect();
      this.setParallax(((e.clientX - r.left) / r.width - 0.5) * 2, ((e.clientY - r.top) / r.height - 0.5) * 2);
    });
  }

  setParallax(x, y) {
    this.root.style.setProperty("--px", x.toFixed(3));
    this.root.style.setProperty("--py", y.toFixed(3));
  }

  // ==================== palco (intro / fim) ====================

  animate(el, frames, opts) {
    if (!el || !el.animate) return null;
    const a = el.animate(frames, { fill: "both", ...opts });
    this.anims.add(a);
    a.onfinish = () => this.anims.delete(a);
    return a;
  }

  /** Remove tudo do palco (novo duelo, aba voltando, etc.). */
  clearStage() {
    for (const a of this.anims) a.cancel();
    this.anims.clear();
    clearTimeout(this.introTimer);
    this.stage.innerHTML = "";
    this.stage.className = "foe-stage";
    this.resetOutcome();
  }

  /**
   * Apresentação do rival (~1,4 s a 1x, escalada pela velocidade): faixa diagonal com nome/título/nível,
   * a arte atravessa o campo, raios na cor dele e um flash. Termina deixando só o fundo suave.
   */
  intro(d, total = 1400) {
    this.clearStage();
    const T = t(total);
    const reduced = juice.reduced;
    const art = this.imgs.art ? this.layers[this.active].style.backgroundImage : null;
    const level = d.label ? ` — ${d.label}` : "";
    this.stage.className = "foe-stage intro";
    this.stage.style.setProperty("--foe", d.color || "#c9a45a");
    this.stage.innerHTML = `
      <div class="st-flash"></div>
      <div class="st-rays"></div>
      ${art ? `<div class="st-art"></div>` : `<div class="st-art st-face"><span class="portrait"></span></div>`}
      <div class="st-band"><b>${escapeHtml(d.name)}</b><span>${escapeHtml(d.title || "")}${escapeHtml(level)}</span></div>`;
    if (art) this.stage.querySelector(".st-art").style.backgroundImage = art;
    else setPortrait(this.stage.querySelector(".st-face .portrait"), d, { mood: "neutral" });
    const q = (s) => this.stage.querySelector(s);
    const flash = q(".st-flash"), rays = q(".st-rays"), artEl = q(".st-art"), band = q(".st-band");
    const ease = "cubic-bezier(.2,.8,.2,1)";
    if (reduced) {
      // estático: só a faixa e a arte aparecem e somem com fade curto
      for (const el of [artEl, band]) this.animate(el, [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], { duration: Math.min(T, 900) });
      flash.remove();
      rays.remove();
    } else {
      this.animate(flash, [{ opacity: 0.85 }, { opacity: 0 }], { duration: T * 0.22, easing: "ease-out" });
      this.animate(rays, [
        { opacity: 0, transform: "rotate(0deg) scale(1.1)" },
        { opacity: 0.85, offset: 0.25 },
        { opacity: 0, transform: "rotate(14deg) scale(1.4)" },
      ], { duration: T * 0.9 });
      // arte: entra pela direita, atravessa o campo devagar e some para a esquerda
      this.animate(artEl, [
        { opacity: 0, transform: "translateX(70%) scale(1.04)" },
        { opacity: 1, transform: "translateX(8%) scale(1.04)", offset: 0.3, easing: ease },
        { opacity: 1, transform: "translateX(-6%) scale(1.07)", offset: 0.78 },
        { opacity: 0, transform: "translateX(-26%) scale(1.09)" },
      ], { duration: T });
      // faixa diagonal: entra pela esquerda, para, sai pela direita
      this.animate(band, [
        { opacity: 0, transform: "translateX(-115%) rotate(-7deg)" },
        { opacity: 1, transform: "translateX(0) rotate(-7deg)", offset: 0.26, easing: ease },
        { opacity: 1, transform: "translateX(2%) rotate(-7deg)", offset: 0.8 },
        { opacity: 0, transform: "translateX(115%) rotate(-7deg)" },
      ], { duration: T });
      // o fundo "pisca" quando o palco some
      this.animate(this.root, [{ filter: "brightness(1.9) saturate(1.3)" }, { filter: "brightness(1) saturate(1)" }], { duration: T * 0.5, delay: T * 0.62, easing: "ease-out", fill: "backwards" });
    }
    this.introTimer = setTimeout(() => {
      if (this.stage.classList.contains("intro")) this.clearStage();
    }, T + 80);
    return T;
  }

  /**
   * Pose grande do rival ocupando a altura da arena. `foeLost` (você venceu): pose derrotada cai, a tela
   * dessatura e vira cacos; senão: pose vitoriosa dá um slam gigante com tinta vermelha.
   * Devolve a duração até a pose ceder lugar ao banner (ms já escalados).
   */
  endPose(d, foeLost) {
    this.clearStage();
    const kind = foeLost ? "lose" : "win";
    const img = this.imgs[kind];
    this.setOutcome(foeLost);
    this.stage.className = `foe-stage end ${foeLost ? "foe-lost" : "foe-won"}`;
    this.stage.style.setProperty("--foe", d?.color || "#c9a45a");
    const H = this.mat.clientHeight || 400;
    let poseHtml;
    if (img) poseHtml = `<img class="st-pose" alt="" src="${img.src}" />`;
    else {
      // sem pose grande (offline / sem arquivo): pose do atlas ou rosto, ampliados pela altura da arena
      const scale = Math.max(1, H / 200);
      poseHtml = `<div class="st-pose st-pose-atlas" style="--k:${scale.toFixed(3)}">${d ? poseHTML(d, kind, 200, foeLost ? "ashamed" : "happy") : ""}</div>`;
    }
    this.stage.innerHTML = `<div class="st-tone"></div><div class="st-rays dim"></div>${poseHtml}`;
    const pose = this.stage.querySelector(".st-pose");
    const tone = this.stage.querySelector(".st-tone");
    if (juice.reduced) {
      this.animate(tone, [{ opacity: 0 }, { opacity: 1 }], { duration: t(300) });
      this.animate(pose, [{ opacity: 0 }, { opacity: 1 }], { duration: t(300) });
    } else if (foeLost) {
      this.animate(tone, [{ opacity: 0 }, { opacity: 1 }], { duration: t(700), easing: "ease-out" });
      this.animate(pose, [
        { opacity: 0, transform: "translate(40%,-35%) rotate(10deg) scale(1.1)", filter: "brightness(2)" },
        { opacity: 1, transform: "translate(0,0) rotate(-2deg) scale(1)", filter: "brightness(1)", offset: 0.4, easing: "cubic-bezier(.6,0,1,.7)" },
        { transform: "translate(-1.5%,1%) rotate(1.5deg) scale(1)", offset: 0.55 },
        { transform: "translate(1%,0) rotate(-1deg) scale(1)", offset: 0.7 },
        { opacity: 1, transform: "translate(0,2%) rotate(0deg) scale(.98)", filter: "grayscale(.8) brightness(.8)" },
      ], { duration: t(1100) });
    } else {
      this.animate(tone, [{ opacity: 0 }, { opacity: 1 }], { duration: t(260), easing: "ease-in" });
      this.animate(pose, [
        { opacity: 0, transform: "translateY(-60%) scale(1.7)", filter: "brightness(2.6)" },
        { opacity: 1, transform: "translateY(0) scale(1)", filter: "brightness(1)", offset: 0.34, easing: "cubic-bezier(.7,0,1,.6)" },
        { transform: "translateY(0) scale(1.07)", offset: 0.46, easing: "ease-out" },
        { transform: "translateY(0) scale(1)" },
      ], { duration: t(900) });
    }
    return pose;
  }

  /** A pose cede lugar ao banner: encolhe/apaga atrás do texto e depois dissolve. */
  settleEnd(ms) {
    const pose = this.stage.querySelector(".st-pose");
    if (!pose) return;
    this.animate(pose, [{ opacity: 1 }, { opacity: 0.32 }], { duration: t(ms), easing: "ease-in-out", composite: "replace" });
  }

  fadeStage(ms = 260) {
    const st = this.stage;
    if (!st.firstChild) return;
    const a = this.animate(st, [{ opacity: 1 }, { opacity: 0 }], { duration: t(ms) });
    if (a) a.onfinish = () => this.clearStage();
    else this.clearStage();
  }
}
