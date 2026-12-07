# ADR-116 — Home Card Style A: Navy, Yellow, and the Bank in the Middle

| Attribute | Value |
|---|---|
| **Status** | **IMPLEMENTED** — 2026-12-07 |
| **Decision ID** | DEC-129 |
| **Authority** | Owner, 2026-12-07: chose "a" (Design canvas "Xspeeria Home card ideas", A · Two sides meet at the bank), then "build"; asked about yellow, chose "Allow yellow on the navy card". |
| **Amends** | DEC-009 (gold decorative only) for the Home card only; ADR-115's look. ADR-115's faces, data and rules are unchanged. |

## Context

On a phone the first Home card (ADR-115) looked flat: one grey block, every line the same white
text, thin bars with cut-off labels, and nothing showing why Xspeeria is safe.

## Decision

1. **The card is logo navy with yellow accents** in both light and dark mode, like a printed
   card. New token group `color.brandCard` (`surface`, `raised`, `line`, `text`, `muted`,
   `accent`, `onAccent`), the same in both schemes; the brand pattern (outlined X strokes) as
   hairlines. Every text pair is checked for AA in `tokens.test.ts` (navy on yellow 8.8:1).
2. **Yellow may sit behind navy text on this card only** (the timer and the "Verified" badge)
   and fills the limit bar. Everywhere else yellow stays decorative (DEC-009).
3. **The deal face draws the escrow:** You on the left with what you pay and your state, the bank
   in the middle, the other side on the right with what you receive and their state, and one
   sentence telling the story ("Your money is safe at the bank. When their payment arrives, the
   bank pays you 1,000.00 USD."). The step is written in the header ("step 3 of 4").
4. **The rate face** keeps the quick quote ("I want … USD", "costs … NGN + 1% fee") and adds a
   small "You → bank → them" strip: "Both sides pay the bank".
5. **Tapping the rate card after a quick quote opens the market search with that amount and
   currency** (server builds); with no amount it opens the marketplace as before.
6. **The passport** shows initials and name, a yellow "Verified · Tier N" badge (a quiet one at
   Tier 0), "N deals completed through bank escrow" beside the bank, and the yellow limit bar.

## Evidence

- `packages/tokens/src/__tests__/tokens.test.ts`: `brandCard` contrast and light = dark.
- `mobile/__tests__/home-moment-card.test.tsx`: both sides and the bank at each step, the story
  sentences, the timer, the quick quote opening the market with its amount, the passport.
- `npx expo export:embed --platform android --dev false` bundles (the EAS build step).
