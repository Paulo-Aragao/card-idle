// Planilha rápida: DP/min offline esperado por taxa de vitória (fase fácil × difícil).
// Uso: node sim/offline_check.mjs
import { offlineDpPerMin, offlineTotal, lossPenalty, challengeWinRate, AVG_MATCH_MIN, OFFLINE_EFFICIENCY } from "../js/economy.js";

const waves = [{ name: "Desafio fácil (Mokuba Nv1, 45 DP)", reward: 45 }, { name: "Desafio difícil (Kaiba Nv1, 420 DP)", reward: 420 }];
const rates = [0, 0.25, 0.5, 0.75, 1];

for (const w of waves) {
  console.log(`\n${w.name} | penalidade de derrota: -${lossPenalty(w.reward)} DP`);
  console.log("taxa   DP/min liquido   total 8h (>=0)");
  for (const r of rates) {
    const pm = offlineDpPerMin(w.reward, r);
    console.log(`${String(Math.round(r * 100)).padStart(3)}%   ${pm.toFixed(2).padStart(10)}   ${String(offlineTotal(480, w.reward, r)).padStart(10)}`);
  }
}

const oldEasy = (45 / AVG_MATCH_MIN) * OFFLINE_EFFICIENCY;
const newEasy = offlineDpPerMin(45, 1);
console.log(`\nantes (fase fácil, 100%): ${oldEasy.toFixed(2)} DP/min | agora: ${newEasy.toFixed(2)}`);
let ok = true;
const check = (c, m) => { if (!c) { ok = false; console.error("FALHOU:", m); } };
check(offlineTotal(480, 45, 0) === 0 && offlineTotal(480, 420, 0) === 0, "taxa 0% deve render 0");
check(Math.abs(oldEasy - newEasy) < 1e-9, "fase fácil a 100% igual ao antes");
check(offlineDpPerMin(420, 0.1) < 0, "taxa 10% (abaixo do equilibrio de ~16,7%) dá liquido negativo");
// taxa por chave de desafio (save v4)
const rec = { "seto-kaiba:1": { w: 3, l: 7, recent: [1, 0, 0, 1, 0, 0, 0, 1, 0, 0] } };
check(challengeWinRate(rec, "seto-kaiba:1", {}).rate === 0.3, "taxa recente por chave");
check(challengeWinRate(rec, "joey-wheeler:2", { "joey-wheeler:2": 1 }).rate === 1, "vencido sem histórico = 100%");
check(challengeWinRate(rec, "joey-wheeler:3", {}).rate === 0.5 && challengeWinRate(rec, "joey-wheeler:3", {}).estimated, "não vencido sem histórico = 50% estimado");
console.log(ok ? "OK" : "COM FALHAS");
process.exit(ok ? 0 : 1);
