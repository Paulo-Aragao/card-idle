import { loadDb } from "./lib/load.mjs";
import { DeckLab } from "./lib/decks.mjs";
import { roster } from "./meta_effects.mjs";
import { equipRoster } from "./tournament.mjs";
import { BattleEngine } from "../js/battleEngine.js";
import { createRng } from "../js/cardData.js";
const db = await loadDb(); const lab = new DeckLab(db);
const r = equipRoster(lab, roster(lab,"end"),"end");
const A = r.find(x=>x.key===process.argv[2]), B = r.find(x=>x.key===process.argv[3]);
const ev=[]; const e = new BattleEngine(db,{rng:createRng(+process.argv[4]||5),onEvent:(x)=>ev.push(x)});
e.startMatch(1,B.ids,B.field||null,[],B.mods||{}); const sb=e.state.player;
e.startMatch(1,A.ids,A.field||null,[],A.mods||{}); e.state.enemy=sb;
let n=0; while(!e.isOver()&&n<5000){e.step();n++}
for(const x of ev){ if(x.text && !["turn_start","synergy"].includes(x.type)) console.log(x.type, x.text.slice(0,120)); }
console.log("turn",e.state.turn,e.state.result, "mods", JSON.stringify(A.mods).slice(0,200));
