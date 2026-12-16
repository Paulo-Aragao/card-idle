"""
API do editor de cartas (dev-tools/cards.html). Usada por dev-tools/server.py.

Escreve só arquivos de dados conhecidos (cards, effects, spells, gear, taxonomy, duelists) mantendo o formato de cada um
(para o git diff mostrar só o que mudou) e guardando a versão anterior em data/backups/.
Roda só os scripts fixos de arte e validação (nada vem do cliente como comando).
"""
import base64
import json
import re
import shutil
import subprocess
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
BACKUPS = DATA / "backups"
CARD_ID = re.compile(r"^\d{3}$")


def _read(name):
    return (DATA / name).read_text(encoding="utf8", newline="")


def _write(name, text):
    src = DATA / name
    if src.exists() and src.read_text(encoding="utf8", newline="") == text:
        return  # nada mudou: sem backup nem regravação
    BACKUPS.mkdir(exist_ok=True)
    if src.exists():
        shutil.copyfile(src, BACKUPS / f"{Path(name).stem}.{time.strftime('%Y%m%d-%H%M%S')}.json")
    src.write_text(text, encoding="utf8", newline="")


def _compact(v):
    return json.dumps(v, ensure_ascii=False, separators=(",", ":"))


# ---------- formatos (idênticos aos arquivos atuais) ----------
def fmt_effects(d, nl):
    return "{" + nl + ("," + nl).join(f"  {json.dumps(k)}: {_compact(v)}" for k, v in d.items()) + nl + "}" + nl


def _nl(name):
    return "\r\n" if "\r\n" in _read(name) else "\n"


def fmt_spells(d):
    nl = _nl("spells.json")
    return "{" + nl + ("," + nl).join(f"  {json.dumps(k)}: {_compact(v)}" for k, v in d.items()) + nl + "}" + nl


def fmt_gear(g):
    nl = _nl("gear.json")
    defs = ("," + nl).join(f"  {json.dumps(k)}: {_compact(v)}" for k, v in g["defs"].items())
    return "{" + nl + '"rules": ' + _compact(g["rules"]) + "," + nl + '"defs": {' + nl + defs + nl + "}," + nl + '"grants": ' + _compact(g["grants"]) + nl + "}" + nl


def _like(raw, d, indent):
    """json.dumps com o mesmo fim de linha e quebra final do arquivo atual."""
    out = json.dumps(d, ensure_ascii=False, indent=indent)
    nl = "\r\n" if "\r\n" in raw else "\n"
    out = out.replace("\n", nl)
    return out + (nl if raw.endswith(("\n", "\r\n")) else "")


def fmt_cards(d, raw=None):
    return _like(raw if raw is not None else _read("cards.json"), d, 2)


def fmt_taxonomy(d, raw=None):
    return _like(raw if raw is not None else _read("taxonomy.json"), d, 1)


def selftest():
    """Os formatadores reproduzem os arquivos como estão? (garante diff mínimo)"""
    bad = []
    raw = _read("effects.json")
    nl = "\r\n" if "\r\n" in raw else "\n"
    if fmt_effects(json.loads(raw), nl) != raw:
        bad.append("effects.json")
    raw = _read("spells.json")
    if fmt_spells(json.loads(raw)) != raw:
        bad.append("spells.json")
    raw = _read("gear.json")
    if fmt_gear(json.loads(raw)) != raw:
        bad.append("gear.json")
    for name, f in (("cards.json", fmt_cards), ("taxonomy.json", fmt_taxonomy)):
        raw = _read(name)
        if f(json.loads(raw)) != raw:
            bad.append(name)
    return bad


# ---------- salvar ----------
def _ids(d):
    for k in d:
        if not CARD_ID.match(str(k)):
            raise ValueError(f"id de carta inválido: {k}")


def _merge_ordered(cur, patch):
    for k, v in patch.items():
        if v is None:
            cur.pop(k, None)
        else:
            cur[k] = v
    return cur


def apply_drops(ops):
    """Edita data/duelists.json em texto (1 linha por drop), sem reformatar o resto."""
    raw = _read("duelists.json")
    nl = "\r\n" if "\r\n" in raw else "\n"
    lines = raw.split(nl)
    touched = 0
    for op in ops:
        key, cid = str(op["key"]), str(op["id"])
        start = next((i for i, l in enumerate(lines) if re.match(rf'^\s*"{re.escape(key)}": \[\s*$', l) and i > next(j for j, x in enumerate(lines) if x.startswith('  "drops"'))), None)
        if start is None:
            raise ValueError(f"desafio sem tabela de drops: {key}")
        end = next(i for i in range(start + 1, len(lines)) if lines[i].strip().startswith("]"))
        row = re.compile(rf'^\s*\{{"id":"{cid}","p":[\d.]+\}},?\s*$')
        hit = next((i for i in range(start + 1, end) if row.match(lines[i])), None)
        if op.get("op") == "remove":
            if hit is not None:
                del lines[hit]
                touched += 1
        else:
            text = f'      {{"id":"{cid}","p":{float(op["p"]):g}}}'
            if hit is not None:
                lines[hit] = text + ("," if lines[hit].rstrip().endswith(",") else "")
            else:
                lines.insert(start + 1, text + ("," if end > start + 1 else ""))
            touched += 1
        # a última linha do bloco não leva vírgula
        end = next(i for i in range(start + 1, len(lines)) if lines[i].strip().startswith("]"))
        for i in range(start + 1, end):
            body = lines[i].rstrip().rstrip(",")
            lines[i] = body + ("," if i < end - 1 else "")
    if touched:
        _write("duelists.json", nl.join(lines))
    return touched


def save(payload):
    done = []
    if payload.get("cards"):
        d = json.loads(_read("cards.json"))
        _ids(payload["cards"])
        by = {c["tsc_id"]: i for i, c in enumerate(d["cards"])}
        for cid, entry in payload["cards"].items():
            assert entry.get("tsc_id") == cid, f"tsc_id diferente em {cid}"
            if cid in by:
                d["cards"][by[cid]] = entry
            else:
                d["cards"].append(entry)
        d["cards"].sort(key=lambda c: c["tsc_number"])
        d["metadata"]["total_entries"] = len(d["cards"])
        _write("cards.json", fmt_cards(d))
        done.append("cards")
    if payload.get("effects"):
        raw = _read("effects.json")
        nl = "\r\n" if "\r\n" in raw else "\n"
        _ids(payload["effects"])
        _write("effects.json", fmt_effects(_merge_ordered(json.loads(raw), payload["effects"]), nl))
        done.append("effects")
    if payload.get("rarity"):
        _ids(payload["rarity"])
        t = json.loads(_read("taxonomy.json"))
        _merge_ordered(t["rarityOverride"], payload["rarity"])
        _write("taxonomy.json", fmt_taxonomy(t))
        done.append("rarity")
    if payload.get("spells"):
        _ids(payload["spells"])
        _write("spells.json", fmt_spells(_merge_ordered(json.loads(_read("spells.json")), payload["spells"])))
        done.append("spells")
    if payload.get("gearDefs") or payload.get("gearGrants"):
        g = json.loads(_read("gear.json"))
        _ids(payload.get("gearDefs", {}))
        _ids(payload.get("gearGrants", {}))
        for k, v in payload.get("gearDefs", {}).items():
            g["defs"][k] = v  # null = sem afinidade
        _merge_ordered(g["grants"], payload.get("gearGrants", {}))
        _write("gear.json", fmt_gear(g))
        done.append("gear")
    if payload.get("drops"):
        n = apply_drops(payload["drops"])
        done.append(f"drops({n})")
    return done


# ---------- arte e validação ----------
def _run(cmd, timeout=240):
    r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, timeout=timeout, encoding="utf8", errors="replace")
    return (r.stdout + r.stderr).strip(), r.returncode


def art(payload):
    cid = str(payload["id"])
    if not CARD_ID.match(cid):
        raise ValueError("id inválido")
    log = []
    if payload.get("image"):
        m = re.match(r"^data:image/(png|jpeg|jpg|webp|gif);base64,(.+)$", payload["image"], re.S)
        if not m:
            raise ValueError("imagem inválida (envie PNG/JPG/WebP)")
        raw = base64.b64decode(m.group(2))
        if len(raw) > 6_000_000:
            raise ValueError("imagem maior que 6 MB")
        with tempfile.TemporaryDirectory() as tmp:
            f = Path(tmp) / f"art.{m.group(1)}"
            f.write_bytes(raw)
            out, code = _run(["python", "tools/custom_art.py", str(f), cid])
        log.append(out)
        if code:
            raise RuntimeError(out)
    else:
        out, code = _run(["python", "tools/gen_spell_art.py"])
        log.append(out)
        if code:
            raise RuntimeError(out)
    out, code = _run(["python", "tools/build_art.py"])
    log.append(out.splitlines()[-1] if out else "")
    if code:
        raise RuntimeError(out)
    return "\n".join(x for x in log if x)


def validate():
    res = []
    for script in ("duelists_check", "keywords_new_check", "keywords_check"):
        out, code = _run(["node", f"sim/{script}.mjs"], timeout=300)
        res.append({"name": script, "ok": code == 0, "out": out[-600:]})
    return res
