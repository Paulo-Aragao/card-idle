/**
 * Ponto de entrada da aplicação — inicializa base de dados, save,
 * motor de auto-combate e interface retrô GBA.
 */

import { buildStarterDeck, loadCardDatabase } from "./cardData.js";
import { loadSave, persistSave } from "./storage.js";
import { BattleEngine } from "./battleEngine.js";
import { GameUI } from "./ui.js";

class SacredCardsIdleApp {
  constructor() {
    this.cardDb = null;
    this.starterDeckIds = [];
    this.save = null;
    this.engine = null;
    this.ui = null;
  }

  async init() {
    const statusEl = document.getElementById("loading-status");
    try {
      this.cardDb = await loadCardDatabase();
      this.starterDeckIds = buildStarterDeck(this.cardDb.list);
      const validIds = new Set(this.cardDb.byId.keys());
      this.save = loadSave(validIds, this.starterDeckIds);
      persistSave(this.save);

      this.engine = new BattleEngine(
        this.cardDb,
        () => this.save.deck,
        (result) => this.handleMatchResult(result),
        (event, state) => {
          if (this.ui) this.ui.handleBattleEvent(event, state);
        }
      );

      this.ui = new GameUI(this);
      this.engine.setSpeed(this.save.speed);
      this.ui.hideLoading();
      this.engine.startMatch(this.save.currentWave);
    } catch (err) {
      console.error(err);
      if (statusEl) {
        statusEl.innerHTML = `
          Erro ao carregar <code>cards.json</code>.<br/>
          Abra o jogo usando um servidor local (ex.: <code>python -m http.server 8000</code>).<br/>
          <small>${err.message}</small>
        `;
      }
    }
  }

  applyLoadedSave(newSave) {
    this.save = newSave;
    this.engine.setSpeed(this.save.speed);
    persistSave(this.save);
  }

  setSpeed(speed) {
    this.save.speed = speed;
    this.engine.setSpeed(speed);
    persistSave(this.save);
  }

  changeWave(newWave) {
    this.save.currentWave = Math.max(1, Math.min(this.save.maxUnlockedWave, newWave));
    persistSave(this.save);
    this.ui.refreshHud();
    this.engine.startMatch(this.save.currentWave);
  }

  handleMatchResult({ won, earnedDp, wave }) {
    this.save.dp += earnedDp;

    if (won) {
      this.save.totalWins++;
      if (wave >= this.save.maxUnlockedWave) {
        this.save.maxUnlockedWave = wave + 1;
      }
      if (this.save.autoAdvance) {
        this.save.currentWave = wave + 1;
      }
    } else {
      this.save.totalLosses++;
    }

    persistSave(this.save);
    this.ui.refreshHud();
  }
}

const app = new SacredCardsIdleApp();
app.init();
