# Kenning design system: field-trip map

Kenning reads like a bright guide map for a school trip. Flat colour areas ("lobes") hold the work that matters most, states are plain coloured capsules, and one grotesk typeface does everything. It's a working tool (operate mode), so tables, forms and rows stay ordinary. The map supplies the colour, type and shape.

## Colour

| Token | Hex | Use |
|---|---|---|
| `--ink` | #2C2E2A | All text, dark buttons, selected states |
| `--ground` | #FFFFFF | Page background, rows inside lobes |
| `--pale` | #F3F5EE | Ordinary panels (`.card`) |
| `--green` | #8ED462 | Main lobe (Needs you), active nav, Graded, AI level 5 |
| `--yellow` | #F5E211 | Primary buttons, Revisit lobe, decide box, teacher notes, Needs review, AI level 4 |
| `--coral` | #FF705D | Talk with them first, blocked, AI level 1 |
| `--blue` | #2BA0FF | In progress, kept-as-is bars, focus ring, AI level 3 |
| `--lilac` | #EBC1FF | AI side panel, score panel, practice promo, AI level 2 |

Text colours on white use the ink variants `--good-ink` #2E7A1C, `--warn-ink` #7F6400 and `--bad-ink` #BF3520 (via `scoreColor`). The saturated colours are fills only and never text.

## Type

Bricolage Grotesque Variable (optical sizing on) for everything, with no second family.
- Display (`.display`): 64–120px, weight 700, line-height 0.9, -0.05em. Used once per screen at most, for the class name.
- h1 56px / h2 30px / h3 20px, weight 700, tight tracking.
- Body 16px/1.5. Big numbers (scores, figures) 38–60px at weight 750.

## Shapes

- Lobes (`.lobe.green|yellow|lilac|blue`): asymmetric organic radius. `.bleed-l` / `.bleed-r` run them off the page edge.
- Rows inside lobes: white, radius 22–24px.
- Capsules (`.badge`, `.lvl`, `.btn`, `.choice`): full pill.
- Score stamp (`Ring`): a solid blob in green, yellow or coral with the number in ink. It isn't a progress ring.
- Bars: white track with a 1.5px ink keyline and a saturated fill, like a map legend.

## Never

No shadows, gradients, progress rings, coloured status dots, eyebrow labels, "A · B" meta strings, or AI-status pills (no "Claude live"). Separate meta with commas or sentences.

## Motion

0.4s with a small overshoot (`--spring`), on buttons, capsules and queue rows only, and only on hover or press. Nothing animates on load. Reduced motion turns it all off.
