# `tools/` — pipeline Python (dados e arte)

Scripts que geram os arquivos estáticos do jogo. Rode sempre a partir da raiz do repositório. Requer Python 3 com Pillow (e numpy/opencv para os retratos).

| Script | Propósito |
|---|---|
| `extract_cards.py` | Recorta as 9 folhas de `sources/gba-sheets/` em `cards/001.png`..`900.png` e cruza Yugipedia + YGOProDeck para gerar `data/cards.json` (`--json-only` pula o recorte). |
| `build_art.py` | Recorta a ilustração 22×22 de cada `cards/NNN.png` em `art/` + `art/atlas.png` e gera os ícones de raridade `ui/raritys/px/`. Rode sempre que mudar uma folha. |
| `custom_art.py` | Converte uma imagem (ex.: `image_url_cropped`) numa folha `cards/NNN.png` de carta personalizada (#901+). |
| `gen_field_art.py` | Desenha as cartas de Magia de Campo novas (#935+) lidas de `data/fields.json` e as cadastra em `data/cards.json`. |
| `build_duelists.py` | Empacota os rostos dos duelistas em `ui/duelists/faces.webp` + `atlas.json`. Com `--import <pasta DM>` copia as fontes para `ui/duelists-src/` (só na 1ª vez). |
| `build_poses.py` | Gera `ui/duelists/poses.webp` (poses de vitória/derrota) e grava as poses no `atlas.json`. |
| `build_backdrops.py` | Gera os bustos e poses grandes do fundo da arena em `ui/duelists/art/` e `art/<slug>.win|lose.webp`. |
| `duelists_src.py` | Módulo auxiliar dos três builds de duelistas (`ROSTER`, importação das fontes, recorte de rosto e poses). Não roda sozinho. |

## Ordem dos pipelines

**Duelistas (retratos, poses e fundo):**

```powershell
python tools/build_duelists.py --import "E:/.../DuelLinks characters/DM"   # só na 1ª vez
python tools/build_duelists.py
python tools/build_poses.py
python tools/build_backdrops.py
```

**Cartas e arte:**

```powershell
python tools/extract_cards.py          # cartas do GBA: recorta folhas e gera data/cards.json
python tools/custom_art.py <img> 901   # ou, para cartas personalizadas (#901+)
python tools/gen_field_art.py          # ou, para os campos novos (#935+)
python tools/build_art.py              # sempre por último: ilustrações, atlas e raridades
```

Depois de qualquer mudança, valide com a checklist de `AGENTS.md` §5 e §6.
