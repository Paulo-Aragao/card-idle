/** Variantes do laboratório (sim/meta_lab.mjs): overlay em memória de efeitos, Magias, grants de equipamento e keywords do campo Toon. */
const FS = { type: "first_strike" }, DT = { type: "deathtouch" };
const G3 = { 301: [FS], 312: [FS], 327: [FS], 302: [DT], 310: [DT], 321: [DT] };
const G2 = { 301: [FS], 312: [FS], 302: [DT], 310: [DT] };
const G1 = { 301: [FS], 302: [DT] };
export const VARIANTS = {
  base: { label: "estado do jogo" },
  G2: { label: "grants: 2 equip. FS + 2 DT", grants: G2 },
  G1: { label: "grants: 1 FS + 1 DT", grants: G1 },
  T1: { grants: G2, label: "campo Toon: direct 2 + sturdy", toonField: [{ type: "direct_strike", value: 2 }, { type: "sturdy" }] },
  T2: { grants: G2, label: "campo Toon: direct 3 sem sturdy", toonField: [{ type: "direct_strike", value: 3 }] },
  T3: { grants: G2, label: "campo Toon: direct 4 + sturdy", toonField: [{ type: "direct_strike", value: 4 }, { type: "sturdy" }] },
};
const CH = ["035", "865", "721", "428", "016", "220", "259", "578", "861", "622", "042"];
const chp = (pct) => Object.fromEntries(CH.map((i) => [i, [{ type: "channel", pct }]]));
Object.assign(VARIANTS, {
  C60: { label: "channel 60%", grants: G2, effects: chp(60) },
  C80: { label: "channel 80%", grants: G2, effects: chp(80) },
  C100: { label: "channel 100%", grants: G2, effects: chp(100) },
});
Object.assign(VARIANTS, {
  T4: { grants: G2, label: "campo Toon: só sturdy", toonField: [{ type: "sturdy" }] },
  T5: { grants: G2, label: "campo Toon: direct 2 sem sturdy", toonField: [{ type: "direct_strike", value: 2 }] },
  T6: { grants: G2, label: "campo Toon: direct 1 + sturdy", toonField: [{ type: "direct_strike", value: 1 }, { type: "sturdy" }] },
});
Object.assign(VARIANTS, {
  T7: { grants: G2, label: "x", toonField: [{ type: "direct_strike", value: 2 }], toonStats: { atk: 600, hp: 600 } },
  T8: { grants: G2, label: "campo Toon: direct 2 + 1000/1000", toonField: [{ type: "direct_strike", value: 2 }], toonStats: { atk: 1000, hp: 1000 } },
});
VARIANTS.FIN = { label: "pacote: equip 2+2, campo Toon direct 2 + 600, channel 60%", grants: G2, toonField: [{ type: "direct_strike", value: 2 }], toonStats: { atk: 600, hp: 600 }, effects: chp(60) };
const nil = { kind: "heal", heal: 0, healPct: 0 };
Object.assign(VARIANTS, {
  K0: { ...VARIANTS.FIN, label: "FIN sem magias de time/ward", spells: { 977: nil, 978: nil, 979: nil, 980: nil } },
  K1: { ...VARIANTS.FIN, label: "FIN sem ward", spells: { 980: nil } },
  K2: { ...VARIANTS.FIN, label: "FIN sem Lâmina/Vento", spells: { 977: nil, 978: nil } },
});
Object.assign(VARIANTS, {
  H1: { ...VARIANTS.FIN, label: "FIN com 1 equip FS + 1 DT", grants: G1 },
  H2: { ...VARIANTS.FIN, label: "FIN com 2 FS + 1 DT", grants: { 301: [FS], 312: [FS], 302: [DT] } },
});
const BIG = { 972: { pct: 60 }, 973: { dmg: 1500 }, 974: { dmg: 3000 }, 975: { heal: 3000 }, 976: { healPct: 100 } };
Object.assign(VARIANTS, {
  B1: { ...VARIANTS.H2, label: "burn forte", spells: BIG },
  B2: { ...VARIANTS.H2, label: "burn forte + cartas clássicas de burn x2", spells: { ...BIG, 343: { dmg: 700 }, 344: { dmg: 1000 }, 345: { dmg: 1200 }, 346: { dmg: 1400 }, 347: { dmg: 1700 } } },
});
Object.assign(VARIANTS, {
  C30: { label: "channel 30%", effects: chp(30) },
  C45: { label: "channel 45%", effects: chp(45) },
});
Object.assign(VARIANTS, {
  C10: { label: "channel 10%", effects: chp(10) },
  C20: { label: "channel 20%", effects: chp(20) },
});
VARIANTS.C15 = { label: "channel 15%", effects: chp(15) };
const WDT = ["003", "028", "076", "133", "144", "154", "155", "158", "070", "054", "163", "095"];
const WFS = ["061", "065", "064", "077", "110", "004", "047", "062", "027", "046", "128", "049"];
const nullFx = (ids) => Object.fromEntries(ids.map((i) => [i, null]));
Object.assign(VARIANTS, {
  W0: { label: "sem DT/FS em monstros fracos", effects: nullFx([...WDT, ...WFS]) },
  W6: { label: "6 DT + 6 FS fracos", effects: nullFx([...WDT.slice(6), ...WFS.slice(6)]) },
});
Object.assign(VARIANTS, {
  Z0: { label: "sem grants de equipamento", grants: {} },
  TS: { label: "Toon 300/300 + direct 2", toonField: [{ type: "direct_strike", value: 2 }], toonStats: { atk: 300, hp: 300 } },
  Z1: { label: "só 301 (FS) sem DT gear", grants: { 301: [{ type: "first_strike" }] } },
});
Object.assign(VARIANTS, {
  T10: { label: "Toon direct 1 + 600/600", toonField: [{ type: "direct_strike", value: 1 }], toonStats: { atk: 600, hp: 600 } },
  T11: { label: "Toon direct 1 + 1000/1000", toonField: [{ type: "direct_strike", value: 1 }], toonStats: { atk: 1000, hp: 1000 } },
});
VARIANTS.T12 = { label: "Toon direct 1 + 1500/1500", toonField: [{ type: "direct_strike", value: 1 }], toonStats: { atk: 1500, hp: 1500 } };

// v2: isolar o que inflou a força bruta (Guardiões do Portão com Sobrevida; Enfraquecer nas UR)
const nul = (l) => Object.fromEntries(l.map((i) => [i, null]));
Object.assign(VARIANTS, {
  NOGG: { label: "v2 sem Sobrevida nos Guardiões (371/373/374)", effects: nul(["371", "373", "374"]) },
  NOUR: { label: "v2 sem Enfraquecer nas UR", effects: nul(["812", "085", "360", "888"]) },
  NOBOTH: { label: "v2 sem Sobrevida GG e sem Enfraquecer UR", effects: nul(["371", "373", "374", "812", "085", "360", "888"]) },
});

// v2 calibração dos valores novos: reescala sobre o JSON da proposta (mesmos ids)
import { readFileSync } from "node:fs";
const P2 = JSON.parse(readFileSync(new URL("./proposta_efeitos_v2.json", import.meta.url), "utf8"));
const scale = (kw, f) => Object.fromEntries(Object.entries(P2).filter(([, l]) => l.some((e) => e.type === kw)).map(([id, l]) => [id, l.map((e) => (e.type === kw ? f(e) : e))]));
const mul = (k, x) => (e) => ({ ...e, [k]: Math.round(e[k] * x) });
Object.assign(VARIANTS, {
  K1: { label: "dreno x2, fúria x1.6, legado x1.5, poder sombrio x1.8", effects: { ...scale("lifesteal", (e) => ({ ...e, value: Math.min(100, e.value * 2) })), ...scale("fury", mul("value", 1.6)), ...scale("legacy", (e) => ({ ...e, atk: Math.min(90, Math.round(e.atk * 1.5)), hp: Math.min(90, Math.round(e.hp * 1.5)) })), ...scale("grave_power", mul("value", 1.8)) } },
  K2: { label: "dreno 100, fúria x2.2, legado x2, poder sombrio x2.5", effects: { ...scale("lifesteal", (e) => ({ ...e, value: 100 })), ...scale("fury", mul("value", 2.2)), ...scale("legacy", (e) => ({ ...e, atk: Math.min(100, e.atk * 2), hp: Math.min(100, e.hp * 2) })), ...scale("grave_power", mul("value", 2.5)) } },
});

// Mão persistente + golpe sem defesa (A/B contra a regra antiga) e Exodia
Object.assign(VARIANTS, {
  OLD: { label: "regra antiga (standby + deck vazio perde)", rules: { handLogic: false, directHitLoses: false } },
  HAND: { label: "só mão persistente (sem golpe letal)", rules: { directHitLoses: false } },
  EXN: { label: "Exodia natural: 5 peças na mão vencem", exodia: { naturalWin: true, contract: null } },
  EXW: { label: "Exodia: contrato vence", exodia: { naturalWin: false, contract: "win" } },
  EXS: { label: "Exodia: contrato invoca +4000", exodia: { naturalWin: false, contract: "summon", bonus: 4000 } },
  EXS2: { label: "Exodia: contrato invoca +2000", exodia: { naturalWin: false, contract: "summon", bonus: 2000 } },
  EX0: { label: "Exodia sem peças presas (normal)", exodia: { hold: false, naturalWin: false, contract: null } },
});
Object.assign(VARIANTS, {
  EXS4: { label: "Exodia: contrato (4 peças) invoca +4000", exodia: { naturalWin: false, contract: "summon", bonus: 4000, parts: 4 } },
  EXS3: { label: "Exodia: contrato (3 peças) invoca +4000", exodia: { naturalWin: false, contract: "summon", bonus: 4000, parts: 3 } },
  EXW4: { label: "Exodia: contrato (4 peças) vence", exodia: { naturalWin: false, contract: "win", parts: 4 } },
  EXW3: { label: "Exodia: contrato (3 peças) vence", exodia: { naturalWin: false, contract: "win", parts: 3 } },
  EXN4: { label: "Exodia natural: 4 peças na mão vencem", exodia: { naturalWin: true, naturalParts: 4, contract: null } },
});

Object.assign(VARIANTS, {
  RZ1: { label: "ritual Zumbi +1500", ritualBonus: { 699: 1500 } },
  RZ2: { label: "ritual Zumbi +2500", ritualBonus: { 699: 2500 } },
  RA5: { label: "todos os rituais +500", ritualBonusAll: 500 },
  RA10: { label: "todos os rituais +1000", ritualBonusAll: 1000 },
  RA0: { label: "rituais com nerf (sem bônus; base)", ritualBonusAll: 0 },
});
