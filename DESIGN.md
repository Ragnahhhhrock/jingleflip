# Jingle Flip Design System: Storybook Workshop

Source of truth: `design-tokens.css`. Use the variables; never hard-code hex values.

## Colour
| Token | Hex | Use |
|---|---|---|
| holly / holly-bright / holly-deep | #8E1B1B / #D4202C / #5A1010 | Actions, baubles, flippers, title shadow. `holly` is also the browser `theme-color` |
| pine / pine-deep | #1F3A2E / #14281F | Backgrounds, panels |
| night | #0E1A2B | Top of every background gradient |
| gilt / gilt-light / gilt-deep | #E0B04B / #F6DFA6 / #B8862B | Titles, scores, highlights, caps and trim |
| snow / frost | #FFF8EC / #CFE0EC | Body text, muted text, ball, candy-cane stripe |
| ink | #1B1410 | Text on light surfaces |

Contrast: snow and gilt on night/pine-deep pass AA. Snow on holly-bright passes AA for large and bold text. Do not put gilt text on holly.

## Type
- Display: Fraunces 800 (titles, scores, table names). Gilt with a holly-deep offset shadow.
- Score: DotGothic16 for dot-matrix readouts.
- UI: Nunito 600 body, 800 labels and buttons.
- Scale: 12, 14, 16, 20, 28, 40 px.

## Shape and space
4px base grid. Radius 8 (chips), 16 (cards), pill (buttons). Focus ring is a 3px gilt-light outline.

## Motifs
Light-bulb string along the top, falling snow, candy-cane stripe as a footer or divider, red bauble with gilt cap as the hero icon, gilt stars as accents. Original art only: no third-party characters or recordings.

## Social and icons
- `og-image.png` and `twitter-card.png`: 1200x630, built from tokens by `build.mjs`.
- Icons: `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png` (180), `icon-192.png`, `icon-512.png` (bauble on night).
