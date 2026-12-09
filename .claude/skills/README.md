# Skills do projeto

Skills carregadas automaticamente pelo Claude Code nesta pasta (`.claude/skills/<nome>/SKILL.md`).

## Precedência
1. `AGENTS.md` e `GDD.md` (decisões fechadas)
2. Skills próprias do projeto: `pixel-perfect-sprites`, `game-juice-feedback`, `idle-autobattler-design`
3. Skills genéricas de terceiros (abaixo)

As skills genéricas foram escritas para sites/apps. Onde elas condenam algo que é **identidade intencional** do jogo — fonte pixel/monospace, bordas duplas de menu GBA, paleta mogno/dourado, motion abundante na arena — a direção GBA do GDD vence.

## Skills próprias
| Skill | Para quê |
|---|---|
| `pixel-perfect-sprites` | Escala inteira por DPR, alinhamento à grade física, GSAP sem borrar, sharp-bilinear, filtros LCD/cor GBA |
| `game-juice-feedback` | Fluxo evento → ui.js → vfx.js → sound.js, camadas de feedback, hit-stop, shake, SFX, reduced motion |
| `idle-autobattler-design` | Lente de design, progressão idle, anti-stalemate, balanceamento por simulação headless |

## Skills de terceiros (revisadas — só markdown, sem scripts)
Fonte: artigo Snyk "Top Claude Skills for UI/UX Engineers" (mar/2026).

| Skill | Origem | Licença |
|---|---|---|
| `frontend-design` | github.com/anthropics/skills → `skills/frontend-design` | Apache-2.0 |
| `web-design-guidelines` | github.com/vercel-labs/agent-skills → `skills/web-design-guidelines` (regras empacotadas em `references/command.md`, não busca na rede) | MIT |
| `bencium-controlled-ux-designer` | github.com/bencium/bencium-claude-code-design-skill (inclui `MOTION-SPEC.md`, `ACCESSIBILITY.md`) | MIT |
| `design-audit` | github.com/bencium/bencium-claude-code-design-skill → `design-audit` | MIT |

Não instaladas por não se aplicarem (stack sem React/RN): `react-best-practices`, `composition-patterns`, `react-native-skills`. `ui-ux-pro-max` (4 MB de CSVs + CLI Python, foco em SaaS/landing) e AccessLint ficaram de fora; podem ser adicionadas depois.
