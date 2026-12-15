const ch = (atk, hp, ids) => Object.fromEntries(ids.map((i) => [i, [{ type: "channel", atk, hp }]]));
const CH = ["035", "865", "721", "428", "016", "220", "259", "578", "861", "622", "042"];
const wipe = { 337: { power: 3500 }, 336: { enemyDmg: 3500, allyDmg: 0 }, 893: { enemyDmg: 3500, allyDmg: 0 } };
const aoe = Object.fromEntries(["653", "660", "662", "663", "664", "672", "786", "787", "894"].map((i) => [i, { dmg: 1500 }]));
const burn = { 343: { dmg: 1200 }, 344: { dmg: 1500 }, 345: { dmg: 1700 }, 346: { dmg: 1900 }, 347: { dmg: 2200 } };
const debuff = Object.fromEntries(["348", "349", "661", "669", "870", "891", "899"].map((i) => [i, { debuff: 1200 }]));
export const VARIANTS = {
  base: { label: "atual" },
  S1: { label: "magias fortes (raigeki/aoe/burn/debuff)", spells: { ...wipe, ...aoe, ...burn, ...debuff } },
  S2: { label: "S1 + channel 300/300", spells: { ...wipe, ...aoe, ...burn, ...debuff }, effects: ch(300, 300, CH) },
};
const wk = (v, ids, trig = "strike") => Object.fromEntries(ids.map((i) => [i, [{ type: "weaken", value: v, trigger: trig }]]));
const CTRL = ["107", "118", "005", "148", "233", "744"];
Object.assign(VARIANTS, {
  X1: { label: "weaken 40% nos de controle", effects: wk(40, CTRL) },
  X2: { label: "weaken 60%", effects: wk(60, CTRL) },
});
Object.assign(VARIANTS, {
  X3: { label: "weaken morte 40%", effects: wk(40, [...CTRL, "112", "203"], "death") },
  X4: { label: "weaken morte 60%", effects: wk(60, [...CTRL, "112", "203"], "death") },
});
const fsdt = (ids) => Object.fromEntries(ids.map((i) => [i, [{ type: "first_strike" }, { type: "deathtouch" }]]));
Object.assign(VARIANTS, {
  X5: { label: "assassinos: first_strike + deathtouch", effects: fsdt(["107", "118", "120", "256", "393", "005", "112", "088", "148", "233", "203"]) },
});
Object.assign(VARIANTS, {
  X6: { label: "3 assassinos", effects: fsdt(["107", "118", "120"]) },
  X7: { label: "1 assassino", effects: fsdt(["107"]) },
  X8: { label: "só first_strike nos deathtouch", effects: Object.fromEntries(["107","118","120","256","393"].map(i=>[i,[{type:"first_strike"},{type:"deathtouch"}]])) },
});
const rz = (hp, ids) => Object.fromEntries(ids.map((i) => [i, [{ type: "rescue", monsterType: "Zombie", hp }]]));
const RZ = ["540", "208", "592", "264", "795", "170", "582", "874"];
const dsv = (v, ids) => Object.fromEntries(ids.map((i) => [i, [{ type: "direct_strike", value: v }]]));
const DS = ["381", "728", "729", "767", "872", "024", "009", "104", "135", "050", "102", "719"];
Object.assign(VARIANTS, {
  R1: { label: "resgate volta 100% HP", effects: rz(100, RZ) },
  D1: { label: "direto mill 2", effects: dsv(2, DS) },
  D2: { label: "direto mill 3", effects: dsv(3, DS) },
});
const ra = (hp, ids) => Object.fromEntries(ids.map((i) => [i, [{ type: "rescue", monsterType: "Any", hp }]]));
Object.assign(VARIANTS, {
  R2: { label: "resgate Any 100% HP", effects: ra(100, RZ) },
  R3: { label: "resgate Any 60% HP", effects: ra(60, RZ) },
});
const chs = (atk, hp, ids, extra = []) => Object.fromEntries(ids.map((i) => [i, [{ type: "channel", atk, hp }, ...extra]]));
Object.assign(VARIANTS, {
  L1: { label: "channel 400/400 + sturdy", effects: chs(400, 400, CH, [{ type: "sturdy" }]) },
  L2: { label: "channel 400/400 + first_strike", effects: chs(400, 400, CH, [{ type: "first_strike" }]) },
  L3: { label: "channel 300/300 + spellproof+sturdy, magias fortes", spells: { ...wipe, ...aoe, ...burn, ...debuff }, effects: chs(300, 300, CH, [{ type: "sturdy" }]) },
});
const chp = (pct, ids, extra = []) => Object.fromEntries(ids.map((i) => [i, [{ type: "channel", pct }, ...extra]]));
Object.assign(VARIANTS, {
  P1: { label: "channel 25%", effects: chp(25, CH) },
  P2: { label: "channel 40%", effects: chp(40, CH) },
  P3: { label: "channel 40% + first_strike", effects: chp(40, CH, [{ type: "first_strike" }]) },
});
const TOON = ["381", "728", "729", "767", "872"];
const LOWD = ["024", "009", "104", "135", "050", "102", "719"];
export const F1 = {
  ...fsdt(["107", "118", "120"]),
  ...dsv(2, TOON), ...dsv(1, LOWD),
  ...ra(100, RZ),
  ...chp(40, CH),
};
VARIANTS.F1 = { label: "combinado: assassinos(3)+toons mill2+resgate Any+channel 40%", effects: F1 };
VARIANTS.N1 = { label: "F1 + controle mental vira burn 1000", effects: F1, spells: { 781: { kind: "burn", dmg: 1000 }, 784: { kind: "burn", dmg: 1000 } } };
VARIANTS.N2 = { label: "F1 + controle mental + raigeki/darkhole/reborn fracos", effects: F1, spells: { 781: { kind: "burn", dmg: 1000 }, 784: { kind: "burn", dmg: 1000 }, 337: { power: 700 }, 336: { enemyDmg: 600, allyDmg: 600 } } };
const nil = { kind: "heal", heal: 0 };
VARIANTS.Z0 = { label: "magias do brute viram nada", effects: F1, spells: { 337: nil, 336: nil, 781: nil, 784: nil, 895: nil, 661: nil } };
VARIANTS.Z1 = { label: "so reborn nulo", effects: F1, spells: { 895: nil } };
VARIANTS.Z2 = { label: "so controle mental nulo", effects: F1, spells: { 781: nil, 784: nil } };
VARIANTS.Z3 = { label: "so raigeki/darkhole/crush nulos", effects: F1, spells: { 337: nil, 336: nil, 661: nil } };
VARIANTS.N3 = { label: "todas as 6 fracas", effects: F1, spells: { 781: { kind: "burn", dmg: 400 }, 784: { kind: "burn", dmg: 400 }, 337: { power: 300 }, 336: { enemyDmg: 300, allyDmg: 300 }, 661: { debuff: 200 }, 895: nil } };
VARIANTS.N4 = { label: "crush+reborn nulos, resto N2", effects: F1, spells: { 781: { kind: "burn", dmg: 1000 }, 784: { kind: "burn", dmg: 1000 }, 337: { power: 700 }, 336: { enemyDmg: 600, allyDmg: 600 }, 661: nil, 895: nil } };
VARIANTS.N5 = { label: "controle mental ≤2500 ATK, raigeki 700, darkhole 600, crush 300", effects: F1, spells: { 781: { maxAtk: 2500 }, 784: { maxAtk: 2500 }, 337: { power: 700 }, 336: { enemyDmg: 600, allyDmg: 600 }, 661: { debuff: 300 } } };
VARIANTS.N6 = { label: "N5 com controle mental ≤1800", effects: F1, spells: { 781: { maxAtk: 1800 }, 784: { maxAtk: 1800 }, 337: { power: 500 }, 336: { enemyDmg: 400, allyDmg: 400 }, 661: { debuff: 200 } } };
const sl = (v, ids, extra = []) => Object.fromEntries(ids.map((i) => [i, [{ type: "slayer", targetType: "Dragon", value: v }, ...extra]]));
const SLD = ["143", "253", "029", "100"];
const NSP = N6s();
function N6s() { return { 781: { maxAtk: 1800 }, 784: { maxAtk: 1800 }, 337: { power: 500 }, 336: { enemyDmg: 400, allyDmg: 400 }, 661: { debuff: 200 } }; }
VARIANTS.Y1 = { label: "N6 + slayer 800", effects: { ...F1, ...sl(800, SLD) }, spells: NSP };
VARIANTS.Y2 = { label: "N6 + slayer 1200 + first_strike", effects: { ...F1, ...sl(1200, SLD, [{ type: "first_strike" }]) }, spells: NSP };
VARIANTS.Y3 = { label: "N6 + slayer 800 + weaken-morte/hp sturdy", effects: { ...F1, ...sl(800, SLD, [{ type: "sturdy" }]) }, spells: NSP };
VARIANTS.FIN = { label: "pacote final", effects: { ...F1, ...sl(800, SLD) }, spells: NSP };
VARIANTS.FIN2 = { label: "FIN + channel 50% + toons mill 3", effects: { ...F1, ...sl(800, SLD), ...chp(50, CH), ...dsv(3, TOON) }, spells: NSP };
