# Derisk360 Brand Reference

## Inspection sources

- Website: https://derisk360.com/
- Website HTML/header: https://derisk360.com/
- Website stylesheet: https://derisk360.com/_next/static/css/5dfe8b695d260930.css
- Public logo asset: https://derisk360.com/logo.png
- Public icon endpoint: https://derisk360.com/icon?1d2d0654a3d63101

## Logo

The official public asset at `/logo.png` is a square Derisk360 mark. The
application stores the original asset locally at
`public/assets/derisk360-logo.png` and adds the "Ops Hub" product name and
"by Derisk360" attribution in the application shell. The mark uses a dark
square frame, a bright-blue square corner, and no recreated gradients.

The downloaded icon endpoint was not suitable for general use because it
returned a 125-byte placeholder image. The local logo asset is the primary
brand mark; `public/assets/derisk360-icon.png` should be replaced only from
an explicitly verified public icon asset if one becomes available.

## Verified website colours

| Use | HEX | RGB | HSL | Source |
|---|---|---|---|---|
| Primary brand / action | `#0562EF` | `rgb(5, 98, 239)` | `hsl(216, 96%, 48%)` | Website HTML and stylesheet: primary buttons, links, and the logo accent |
| Typography / primary ink | `#0B1015` | `rgb(11, 16, 21)` | `hsl(210, 31%, 6%)` | Website HTML: body text, headings, and logo frame |
| Secondary ink / supporting | `#3A5F80` | `rgb(58, 95, 128)` | `hsl(210, 38%, 36%)` | Website stylesheet utility: supporting border/ink colour |
| Border / secondary brand line | `#C5DBF2` | `rgb(197, 219, 242)` | `hsl(211, 54%, 86%)` | Website HTML and stylesheet: header borders and framed sections |
| Background subtle | `#F7F9FC` | `rgb(247, 249, 252)` | `hsl(210, 33%, 98%)` | Website HTML and stylesheet: page/background utility |
| Surface neutral | `#FFFFFF` | `rgb(255, 255, 255)` | `hsl(0, 0%, 100%)` | Website HTML and stylesheet |
| Supporting neutral line | `#E2E8F0` | `rgb(226, 232, 240)` | `hsl(214, 32%, 91%)` | Website stylesheet utility |
| Secondary dark surface | `#07224F` | `rgb(7, 34, 79)` | `hsl(215, 84%, 17%)` | Website stylesheet utility |
| Primary hover | `#0450C4` | `rgb(4, 80, 196)` | `hsl(216, 96%, 39%)` | Website stylesheet: `.d360-btn-primary:hover` |

## Typography

The public website uses:

- Display: Space Grotesk
- Body: DM Sans
- Monospace: IBM Plex Mono

The Ops Hub application uses Inter as its primary UI font fallback, with
system sans-serif fallbacks. Inter is a proposed application typography
choice rather than a verified Derisk360 brand font.

## Proposed application supporting colours

These values are not claimed as official Derisk360 brand colours:

- Success: `#168A62`
- Warning: `#C47B22`
- Danger: `#C23B4F`
- Purple: `#6E5CC2`
- Gray: `#7A8699`
- Teal: `#167B86`

They are semantic status colours used only for badges and operational states.
