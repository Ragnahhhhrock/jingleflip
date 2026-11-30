# Jingle Flip

Christmas-themed, mobile-first 3D pinball (Three.js + Planck.js), served from a Cloudflare Worker at **jingleflip.com** with an online high score table.

## Tables
Pick a table on the title screen with the swipeable carousel (swipe, arrows, dots or arrow keys; thumbnails are rendered from the table art, the 3D one is `public/thumb-3d.jpg`):
- **3D** – the original Three.js Santa's Workshop table.
- **Retro 2D** (Pinball Dreams / Fantasies style, hi-res pixel-art sprites, 224×1160 scrolling table with a dynamic zoom camera): *Santa's Workshop*, *North Pole Express*, *Gingerbread Village*. Santa's sleigh and the reindeer team led by Rudolph are the centrepiece (Rudolph's nose is a bumper, the sleigh saucer is the 3-ball multiball lock). Each table has 10+ bumpers, 44-unit flippers plus an upper-right mini flipper, two ramps, three saucers (incl. a mystery award), a drop bank and a stand-up bank, two spinners, a moving target, star and inlane rollovers, two kickbacks, top lanes and missions.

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

## Music
`public/music.mp3` (audio from the supplied recording, loudness-normalised) loops gaplessly during gameplay on every table via `public/music.js` (Web Audio). It pauses on pause, game over and the title screen. Toggle with the **♪ ON/OFF** button (top right) or the N key; the choice is saved in `jingleflip_music`.
