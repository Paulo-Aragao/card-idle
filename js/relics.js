/**
 * Aba Relíquias do Milênio: slots equipados, coleção das 7 relíquias, equipar/tirar e melhorar.
 * Só re-renderiza quando a aba abre ou algo muda (nunca em tick de combate).
 */

import { RELICS, RELIC_ORDER, RELIC_MAX_LEVEL, RELIC_REWARDS, RELIC_UPGRADE, relicValue } from "./relicsData.js";
import { sound } from "./sound.js";
import { escapeHtml, formatNum } from "./fx.js";

const SLOT_REQ = ["Vença Maximillion Pegasus (Fase 10)", "Vença Marik Ishtar (Fase 13)", "Vença o Torneio Infinito 10"];

export class RelicView {
  constructor(app) {
    this.app = app;
    this.$ = (id) => document.getElementById(id);
    this.bind();
  }

  get data() {
    return this.app.save.relics;
  }

  bind() {
    this.$("panel-relics").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-relic-act]");
      if (!btn) return;
      const id = btn.dataset.id;
      const act = btn.dataset.relicAct;
      if (act === "equip") this.equip(id);
      else if (act === "unequip") this.unequip(id);
      else if (act === "upgrade") this.upgrade(id);
    });
  }

  equip(id) {
    const d = this.data;
    const slots = this.app.relicSlots();
    if (!d.owned[id] || d.equipped.includes(id)) return;
    if (d.equipped.length >= slots) return this.denied(slots ? "Todos os slots estão ocupados: tire uma relíquia antes." : "Nenhum slot liberado ainda.");
    d.equipped.push(id);
    sound.playRelicEquip();
    this.saved(`${RELICS[id].icon} ${RELICS[id].name} equipado. Vale a partir do próximo duelo.`);
  }

  unequip(id) {
    const d = this.data;
    d.equipped = d.equipped.filter((x) => x !== id);
    sound.playUiBack();
    this.saved();
  }

  upgrade(id) {
    const d = this.data;
    const lv = d.owned[id] || 0;
    const cost = RELIC_UPGRADE[lv + 1];
    if (!lv || !cost) return;
    const save = this.app.save;
    if (d.fragments < cost.fragments || save.starChips < cost.dust) return this.denied("Faltam Fragmentos do Milênio ou Pó estelar.");
    d.fragments -= cost.fragments;
    this.app.addChips(-cost.dust);
    d.owned[id] = lv + 1;
    sound.playRelicUnlock();
    this.saved(`${RELICS[id].icon} ${RELICS[id].name} subiu para o nível ${lv + 1}!`);
  }

  denied(msg) {
    sound.playError();
    this.app.toast(msg, "bad");
  }

  saved(msg) {
    this.app.persist();
    if (msg) this.app.toast(msg, "good");
    this.render();
  }

  render() {
    const d = this.data;
    const slots = this.app.relicSlots();
    this.$("relic-dot")?.classList.add("hidden");
    this.$("relic-currency").innerHTML = `
      <span class="chip" title="Ganhos vencendo o Torneio Infinito">🧩 Fragmentos <b>${d.fragments}</b></span>
      <span class="chip" title="Pó estelar">★ <b>${formatNum(this.app.save.starChips)}</b></span>`;
    this.$("relic-note").textContent = slots
      ? "Relíquias ficam fora do deck, já começam ativas e mudam regras do duelo. Escolha quais combinam com o seu deck."
      : "As Relíquias do Milênio aparecem no meio do jogo: vença Maximillion Pegasus (Fase 10) para liberar o primeiro slot.";

    let slotHtml = "";
    for (let i = 0; i < 3; i++) {
      const id = d.equipped[i];
      if (i >= slots) {
        slotHtml += `<div class="relic-slot locked" title="${SLOT_REQ[i]}"><span class="relic-slot-icon">🔒</span><small>${SLOT_REQ[i]}</small></div>`;
      } else if (id) {
        const r = RELICS[id];
        const lv = d.owned[id];
        slotHtml += `<div class="relic-slot filled" style="--relic:${r.color}">
          <span class="relic-slot-icon">${r.icon}</span>
          <b>${escapeHtml(r.name)}</b>
          <small>Nv ${lv} · ${escapeHtml(r.short(relicValue(id, lv)))}</small>
          <button class="btn small" data-relic-act="unequip" data-id="${id}">Tirar</button>
        </div>`;
      } else {
        slotHtml += `<div class="relic-slot empty"><span class="relic-slot-icon">◇</span><small>Slot livre: equipe uma relíquia abaixo</small></div>`;
      }
    }
    this.$("relic-slots").innerHTML = slotHtml;

    this.$("relic-list").innerHTML = RELIC_ORDER.map((id) => {
      const r = RELICS[id];
      const lv = d.owned[id] || 0;
      if (!lv) {
        return `<article class="relic-card locked">
          <div class="relic-icon">❔</div>
          <div class="relic-body"><b>Relíquia desconhecida</b><p>${escapeHtml(r.source)}</p></div>
        </article>`;
      }
      const equipped = d.equipped.includes(id);
      const next = RELIC_UPGRADE[lv + 1];
      const canUp = next && d.fragments >= next.fragments && this.app.save.starChips >= next.dust;
      const pips = Array.from({ length: RELIC_MAX_LEVEL }, (_, i) => `<i class="${i < lv ? "on" : ""}"></i>`).join("");
      return `<article class="relic-card${equipped ? " equipped" : ""}" style="--relic:${r.color}">
        <div class="relic-icon">${r.icon}</div>
        <div class="relic-body">
          <div class="relic-title"><b>${escapeHtml(r.name)}</b><span class="relic-pips" title="Nível ${lv}/${RELIC_MAX_LEVEL}">${pips}</span></div>
          <p>${escapeHtml(r.desc(relicValue(id, lv)))}</p>
          ${next ? `<p class="relic-next">Nv ${lv + 1}: ${escapeHtml(r.short(relicValue(id, lv + 1)))}</p>` : `<p class="relic-next">Nível máximo.</p>`}
          <p class="relic-combo">Combina com: ${escapeHtml(r.combo)}</p>
          <div class="relic-actions">
            ${equipped
              ? `<button class="btn small" data-relic-act="unequip" data-id="${id}">Tirar</button>`
              : `<button class="btn small primary" data-relic-act="equip" data-id="${id}" ${d.equipped.length < slots ? "" : "disabled"} title="${d.equipped.length < slots ? "" : "Sem slot livre: tire uma relíquia antes"}">Equipar</button>`}
            ${next ? `<button class="btn small" data-relic-act="upgrade" data-id="${id}" ${canUp ? "" : "disabled"}>Melhorar · ${next.fragments} 🧩 + ${formatNum(next.dust)} ★</button>` : ""}
          </div>
        </div>
      </article>`;
    }).join("");
  }
}

export { RELIC_REWARDS };
