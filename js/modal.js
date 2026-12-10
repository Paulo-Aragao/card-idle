/**
 * ModalManager: única fonte de abrir/fechar popups (`.modal`).
 *  - pilha: o popup aberto por último fica por cima (z-index crescente) e é o único que o Esc / clique fora fecham;
 *  - fechar por clique no fundo, por qualquer `[data-close]` ou Esc, sem cada tela precisar ligar isso;
 *  - `modal.dataset.locked = "1"` impede fechar (ex.: escolha obrigatória);
 *  - `confirm()` / `alert()` são os diálogos do jogo (no lugar de window.confirm), devolvem Promise.
 */
import { sound } from "./sound.js";
import { settle } from "./fx.js";

const BASE_Z = 60;

export class ModalManager {
  /** @param {{reducedMotion?: () => boolean}} opts */
  constructor({ reducedMotion = () => false } = {}) {
    this.reducedMotion = reducedMotion;
    this.stack = [];
    this.hooks = new Map(); // modal → onClose
    document.addEventListener("click", (e) => {
      const modal = e.target.closest?.(".modal");
      if (!modal || modal.classList.contains("hidden")) return;
      if (e.target === modal || e.target.closest("[data-close]")) this.close(modal);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || !this.stack.length) return;
      e.stopPropagation();
      this.close(this.top());
    });
  }

  top() {
    return this.stack[this.stack.length - 1] || null;
  }

  isOpen(modal) {
    return this.stack.includes(modal);
  }

  /** Abre (ou só reposiciona por cima se já aberto). `silent` não toca som nem anima. */
  open(modal, { onClose, silent = false, focus = true } = {}) {
    if (!modal) return;
    if (!this.isOpen(modal)) this.stack.push(modal);
    if (onClose) this.hooks.set(modal, onClose);
    this.stack.forEach((m, i) => (m.style.zIndex = String(BASE_Z + i * 2)));
    const wasHidden = modal.classList.contains("hidden");
    modal.classList.remove("hidden");
    if (silent || !wasHidden) return;
    sound.playUiClick();
    const box = modal.querySelector(".modal-box");
    const g = window.gsap;
    if (box && g && !this.reducedMotion()) g.fromTo(box, { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.22, ease: "power2.out", onComplete: () => settle(box, "transform,opacity") });
    if (focus) (modal.querySelector("[data-autofocus]") || modal.querySelector(".modal-close") || modal.querySelector("button"))?.focus({ preventScroll: true });
  }

  close(modal, { silent = false } = {}) {
    if (!modal || !this.isOpen(modal) && modal.classList.contains("hidden")) return;
    if (modal.dataset.locked === "1") return;
    modal.classList.add("hidden");
    modal.style.zIndex = "";
    this.stack = this.stack.filter((m) => m !== modal);
    if (!silent) sound.playUiBack();
    const hook = this.hooks.get(modal);
    this.hooks.delete(modal);
    hook?.();
  }

  // ---------- diálogos do jogo ----------

  /** Confirmação no estilo do jogo. Resolve true/false (Esc, ✕ e clicar fora = false). */
  confirm({ title = "Confirmar", message = "", okLabel = "Confirmar", cancelLabel = "Cancelar", danger = false } = {}) {
    return this.dialog({ title, message, buttons: [{ label: cancelLabel, value: false }, { label: okLabel, value: true, primary: !danger, danger }] }, false);
  }

  alert({ title = "Aviso", message = "", okLabel = "Ok" } = {}) {
    return this.dialog({ title, message, buttons: [{ label: okLabel, value: true, primary: true }] }, true);
  }

  /** Pede um texto no estilo do jogo. Resolve a string (ou null se cancelar). */
  async prompt({ title = "Nome", label = "", value = "", okLabel = "Salvar", maxLength = 20 } = {}) {
    const modal = document.getElementById("dialog-modal");
    const input = modal.querySelector("#dialog-input");
    input.classList.remove("hidden");
    input.maxLength = maxLength;
    input.value = value;
    input.setAttribute("aria-label", label || title);
    const onKey = (e) => {
      if (e.key === "Enter") modal.querySelector("#dialog-actions .btn.primary")?.click();
    };
    input.addEventListener("keydown", onKey);
    const ok = await this.dialog({ title, message: label, buttons: [{ label: "Cancelar", value: false }, { label: okLabel, value: true, primary: true }] }, false, () => input.focus());
    input.removeEventListener("keydown", onKey);
    const text = input.value.trim();
    input.classList.add("hidden");
    return ok && text ? text : null;
  }

  dialog({ title, message, buttons }, dismissValue, afterOpen) {
    const modal = document.getElementById("dialog-modal");
    modal.querySelector("#dialog-title").textContent = title;
    modal.querySelector("#dialog-input").classList.add("hidden");
    modal.querySelector("#dialog-text").innerHTML = String(message).split("\n").map((l) => `<p>${l.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]))}</p>`).join("");
    const row = modal.querySelector("#dialog-actions");
    row.innerHTML = "";
    return new Promise((resolve) => {
      let done = false;
      const finish = (v) => {
        if (done) return;
        done = true;
        resolve(v);
      };
      buttons.forEach((b, i) => {
        const el = document.createElement("button");
        el.className = `btn${b.primary ? " primary" : ""}${b.danger ? " danger" : ""}`;
        el.textContent = b.label;
        if (i === buttons.length - 1) el.dataset.autofocus = "";
        el.addEventListener("click", () => {
          finish(b.value);
          this.close(modal);
        });
        row.append(el);
      });
      this.open(modal, { onClose: () => finish(dismissValue) });
      afterOpen?.();
    });
  }
}
