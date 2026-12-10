# Yu-Gi-Oh! Sacred Cards Idle

Fan game web em HTML5 + CSS3 + JavaScript ES6 puro (sem build, sem bundler, sem `node_modules`): um idle/auto-battler com colecionador de cartas inspirado em *Yu-Gi-Oh! The Sacred Cards* (Game Boy Advance). São 900 cartas em pixel art, duelos automáticos na arena, boosters, mercado e uma escada de duelistas com níveis.

## Como rodar

O jogo carrega dados com `fetch`, então precisa de um servidor HTTP local:

```powershell
python -m http.server 8080
# abrir http://localhost:8080
```

Para o editor visual de duelistas (salva em `data/duelists.json`):

```powershell
python dev-tools/server.py
# jogo em http://localhost:8091 e editor em http://localhost:8091/dev-tools/
# (outra porta: python dev-tools/server.py 9000)
```

## Mapa de pastas

- `js/` — código do jogo: motor de duelo, arena, UI, economia, nuvem e dados em JS.
- `data/` — todos os dados do jogo em JSON (cartas, efeitos, campos, relíquias, escada). Ver [data/README.md](data/README.md).
- `art/` — ilustrações 22×22 e atlas, gerados por `tools/build_art.py`.
- `cards/` — 900 folhas de carta 28×32 (fonte das ilustrações).
- `ui/` — ícones pixel art, retratos e fundos dos duelistas, raridades.
- `tools/` — scripts Python do pipeline de cartas e arte. Ver [tools/README.md](tools/README.md).
- `sources/` — folhas originais do GBA usadas pelo `tools/extract_cards.py`.
- `sim/` — simulador headless (Node) que usa o motor real para balanceamento. Ver [sim/README.md](sim/README.md).
- `dev-tools/` — servidor e editor visual de duelistas, e a página `dev-tools/foil-lab.html`.
- `archive/` — cartas personalizadas arquivadas fora do jogo.
- `supabase/` — schema SQL da nuvem (contas, saves, mercado).

## Documentação

- [AGENTS.md](AGENTS.md) — arquitetura, invariantes técnicos e decisões de design fechadas.
- [GDD.md](GDD.md) — Game Design Document.
- [data/README.md](data/README.md) — esquema e edição dos arquivos de `data/`.
- [sim/README.md](sim/README.md) — simulações de duelo e balanceamento.
