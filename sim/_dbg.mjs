import { loadDb } from "./lib/load.mjs";
import { DeckLab } from "./lib/decks.mjs";
import { roster } from "./meta_effects.mjs";
const db = await loadDb(); const lab = new DeckLab(db);
const r = roster(lab,"end").find(x=>x.key===process.argv[2]);
const c={}; r.ids.forEach(i=>c[i]=(c[i]||0)+1);
console.log(Object.entries(c).map(([i,n])=>n+"x "+db.byId.get(i).name+"("+db.byId.get(i).atk+"/"+db.byId.get(i).hp+")").join(", "));
