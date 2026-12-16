"""
Servidor local do jogo + editor de duelistas.

  python dev-tools/server.py [porta]        # padrão 8091
  Jogo:    http://localhost:8091/
  Editor:  http://localhost:8091/dev-tools/

Serve a pasta do projeto (como `python -m http.server`) e aceita POST /api/duelists, que grava
data/duelists.json (guardando a versão anterior em data/duelists.backup.json).
Só escuta em 127.0.0.1.

Editor de cartas: http://localhost:8091/dev-tools/cards.html  (API em dev-tools/cards_api.py:
  POST /api/cards (salva cartas/efeitos/raridade/Magias/equipamentos/drops), POST /api/art, GET /api/validate).
"""
import json
import shutil
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import cards_api  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
TARGET = ROOT / "data" / "duelists.json"
BACKUP = ROOT / "data" / "duelists.backup.json"


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def _reply(self, code, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/api/validate":
            try:
                return self._reply(200, {"ok": True, "results": cards_api.validate(), "selftest": cards_api.selftest()})
            except Exception as exc:  # noqa: BLE001
                return self._reply(500, {"ok": False, "error": str(exc)})
        return super().do_GET()

    def do_POST(self):
        if self.path in ("/api/cards", "/api/art"):
            try:
                payload = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))).decode("utf-8"))
                if self.path == "/api/cards":
                    bad = cards_api.selftest()
                    assert not bad, f"formato dos arquivos mudou fora do editor: {bad}"
                    done = cards_api.save(payload)
                    print(f"[cards] salvo: {', '.join(done)}")
                    return self._reply(200, {"ok": True, "saved": done})
                log = cards_api.art(payload)
                print(f"[art] {payload.get('id')}")
                return self._reply(200, {"ok": True, "log": log})
            except Exception as exc:  # noqa: BLE001
                return self._reply(400, {"ok": False, "error": f"{type(exc).__name__}: {exc}"})
        if self.path != "/api/duelists":
            return self._reply(404, {"ok": False, "error": "rota desconhecida"})
        raw = self.rfile.read(int(self.headers.get("Content-Length", 0)))
        try:
            data = json.loads(raw.decode("utf-8"))
            assert isinstance(data.get("decks"), dict) and data["decks"], "sem decks"
            assert isinstance(data.get("drops"), dict) and isinstance(data["drops"].get("inf"), list), "sem drops.inf"
        except Exception as exc:  # noqa: BLE001
            return self._reply(400, {"ok": False, "error": f"JSON inválido: {exc}"})
        if TARGET.exists():
            shutil.copyfile(TARGET, BACKUP)
        TARGET.write_text(raw.decode("utf-8"), encoding="utf-8")
        print(f"[save] data/duelists.json ({len(raw)} bytes)")
        return self._reply(200, {"ok": True, "bytes": len(raw)})

    def log_message(self, fmt, *args):
        if "/api/" in (args[0] if args else ""):
            super().log_message(fmt, *args)


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8091
    handler = partial(Handler, directory=str(ROOT))
    print(f"Jogo   http://localhost:{port}/\nEditor http://localhost:{port}/dev-tools/")
    ThreadingHTTPServer(("127.0.0.1", port), handler).serve_forever()
