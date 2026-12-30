# Flint brand kit and design system

Strike one, see what catches. A knapped flint point, half stone and half fire, that is also the app's vote arrow.

## The mark
One bold flat white glyph on an accent gradient tile. No text, no outline, no emblem.

- `../Flint.icon` is the source of truth (Icon Composer). Light and dark fills are set in it.
- `../icon.svg` is the flat copy for READMEs (shown at 80 px). `icon-1024.png` is the App Store icon, no alpha.
- `mark.svg` is the glyph alone in `currentColor` for your own background.
- Clear space equal to the width of the glyph's thickest stroke. Smallest size 16 px.

## Colour
A dark pine field and one spark of gold. The gold is only on things you press, so Build it is always the first thing you see. Every web colour is in `tokens.css`; the apps copy the same values.

| Role | Light | Dark |
|---|---|---|
| Page | `#f3f9f6` | `#0f2c20` |
| Card | `#ffffff` | `#193d2e` |
| Control on a card | `#e0efe8` | `#26503e` |
| Line | `#cbe0d6` | `#37654f` |
| Text | `#10291f` | `#ecf6f1` |
| Quiet text | `#4a665a` | `#b3cfc3` |
| Press (buttons only) | `#ffb938` | `#ffc044` |
| Text on press | `#10291f` | `#10291f` |
| Links | `#0f6b4a` | `#7fdcb4` |
| Field (hero band) | `#14593f` | `#1b6046` |
| Text on field | `#ffffff` | `#ffffff` |
| Quiet text on field | `#c9e6d9` | `#c4e4d6` |

Every card is the same colour. Gold is never text on white. Never red as the accent, never brown, beige, purple or teal.

## Type
The system font: `-apple-system, BlinkMacSystemFont, "SF Pro Text", Lato, "Helvetica Neue", Helvetica, Arial, sans-serif`. Scale 34/41 bold, 22/28, 17/24, 15/20, 13/18.

## Space and shape
- Space on the 8 point grid: 4, 8, 12, 16, 24, 32, 48. Side margin 20. Reading column 680.
- Radii: cards 28, grouped lists 20, controls fully round, icon 22 percent.
- Controls are 48 points tall capsules, one height in a row. Focus is a 4 point ring at 30 percent accent.
- Motion is 0.2 s ease and honours reduced motion.

`tokens.css` holds the app's accent. Everything else comes from the shared token file.
