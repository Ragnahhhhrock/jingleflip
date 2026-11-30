# Jingle Flip

Christmas-themed, mobile-first 3D pinball (Three.js + Planck.js), served from a Cloudflare Worker at **jingleflip.com** with an online high score table.

## Tables
Pick a table on the title screen:
- **3D** – the original Three.js Santa's Workshop table.
- **Retro 2D** (Pinball Dreams / Fantasies style, pixel-art sprites, scrolling full-height table): *Santa's Workshop*, *North Pole Express*, *Gingerbread Village*. Each has Santa's sleigh and the reindeer team led by Rudolph as the centrepiece (Rudolph's nose is a bumper, the sleigh seat is the 3-ball multiball lock), plus an upper-right mini flipper, ramp, spinner, drop-target bank, rollover lanes, kickback and missions.

## Layout
- `src2d/` – source of the 2D tables (planck physics, procedural pixel art, rules, UI). `npm run build2d` bundles it to `public/sprite2d.js` (committed, so deploys need no build step)
- `public/index.html` – the 3D game (single bundled file; patched to expose `__jfTitle` and skip 3D rendering while a 2D table is active)
- `public/sprite2d.js` – built bundle of `src2d/`
- `public/leaderboard.js` – leaderboard UI (top 10 on the title and game-over screens, name entry)
- `src/worker.js` – Worker: serves `public/` and the `/api/*` high score API
- `wrangler.jsonc` – Worker config (D1 binding `DB`, custom domains)

## High score API
| Method | Path | Notes |
|---|---|---|
| POST | `/api/session` | One-use token issued when a game starts |
| POST | `/api/scores` | `{name, score, session}`; checks session age, score rate, names, 20 submits/hour per IP |
| GET | `/api/scores?limit=10` | Top scores |

Scores live in the D1 database `jingleflip-scores`; tables are created on first request.

## Develop / deploy
```
npm install
npm run dev      # local Worker + local D1 at http://localhost:8787
npm run deploy   # or push to main: Cloudflare Workers Builds deploys automatically
```
