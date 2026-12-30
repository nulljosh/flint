# Flint brand kit and design system

Strike one, see what catches. A knapped flint point, half stone and half fire, that is also the app's vote arrow.

## The mark
One bold flat white glyph on an accent gradient tile. No text, no outline, no emblem.

- `../Flint.icon` is the source of truth (Icon Composer). Light and dark fills are set in it.
- `../icon.svg` is the flat copy for READMEs (shown at 80 px). `icon-1024.png` is the App Store icon, no alpha.
- `mark.svg` is the glyph alone in `currentColor` for your own background.
- Clear space equal to the width of the glyph's thickest stroke. Smallest size 16 px.

## Colour
The colours a Mac app has: system greys, white cards and system blue on the one thing you press. Every web colour is in `tokens.css`. The iPhone, Mac and Watch apps use Apple's system colours directly, so they follow the system.

| Role | Light | Dark |
|---|---|---|
| Page | `#f5f5f7` | `#1e1e1e` |
| Card | `#ffffff` | `#2c2c2e` |
| Control on a card | `#e8e8ed` | `#3a3a3c` |
| Line | `#d2d2d7` | `#48484a` |
| Text | `#1d1d1f` | `#f5f5f7` |
| Quiet text | `#636368` | `#b0b0b5` |
| Press (buttons only) | `#0071e3` | `#0071e3` |
| Text on press | `#ffffff` | `#ffffff` |
| Links | `#0066cc` | `#4da3ff` |
| Errors | `#d70015` | `#ff6961` |
| Hero and footer | `#ffffff` | `#161617` |
| Text there | `#1d1d1f` | `#f5f5f7` |
| Quiet text there | `#636368` | `#b0b0b5` |

Every card is the same colour. Other system colours (orange, green, red, grey) only sit behind small glyphs. No green and gold, no navy and orange, no coloured cards.

## Type
The system font: `-apple-system, BlinkMacSystemFont, "SF Pro Text", Lato, "Helvetica Neue", Helvetica, Arial, sans-serif`. Scale 34/41 bold, 22/28, 17/24, 15/20, 13/18.

## Space and shape
- Space on the 8 point grid: 4, 8, 12, 16, 24, 32, 48. Side margin 20. Reading column 680.
- Radii: cards 28, grouped lists 20, controls fully round, icon 22 percent.
- Controls are 48 points tall capsules, one height in a row. Focus is a 4 point ring at 30 percent accent.
- Motion is 0.2 s ease and honours reduced motion.

`tokens.css` holds the app's accent. Everything else comes from the shared token file.
