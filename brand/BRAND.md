# Flint brand kit and design system

Strike one, see what catches. A knapped flint point, half stone and half fire, that is also the app's vote arrow.

## The mark
One bold flat white glyph on an accent gradient tile. No text, no outline, no emblem.

- `../Flint.icon` is the source of truth (Icon Composer). Light and dark fills are set in it.
- `../icon.svg` is the flat copy for READMEs (shown at 80 px). `icon-1024.png` is the App Store icon, no alpha.
- `mark.svg` is the glyph alone in `currentColor` for your own background.
- Clear space equal to the width of the glyph's thickest stroke. Smallest size 16 px.

## Colour
Strike a spark: warm orange and yellow on white or navy, with blue and green beside them. Accents come from [clrs.cc](https://clrs.cc). Never black with yellow: it reads as a hazard sign.

| Role | Value |
|---|---|
| Accent (fills, lit vote) | Orange `#FF851B`, with Navy `#001F3F` on it |
| Text and links | `#111111` text and `#0062b8` links light; `#f5f5f7` text and `#FFB066` links dark |
| Card tints, in turn | `#fff1c2` `#ffe0c4` `#d6ebff` `#d9f5dc` light; `#ffe066` `#ffb066` `#8fd0ff` `#8ee59a` dark, with Navy text in both |
| Background | `#ffffff` light, `#001530` dark |
| Surface | `#f5f5f7` light, `#0e2a4d` dark |

Orange is never small text on white. Never red as the accent, never brown, beige, purple or teal.

## Type
The system font: `-apple-system, BlinkMacSystemFont, "SF Pro Text", Lato, "Helvetica Neue", Helvetica, Arial, sans-serif`. Scale 34/41 bold, 22/28, 17/24, 15/20, 13/18.

## Space and shape
- Space on the 8 point grid: 4, 8, 12, 16, 24, 32, 48. Side margin 20. Reading column 680.
- Radii: cards 28, grouped lists 20, controls fully round, icon 22 percent.
- Controls are 48 points tall capsules, one height in a row. Focus is a 4 point ring at 30 percent accent.
- Motion is 0.2 s ease and honours reduced motion.

`tokens.css` holds the app's accent. Everything else comes from the shared token file.
