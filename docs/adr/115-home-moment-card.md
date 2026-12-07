# ADR-115 — The Home Card Changes With the Moment

| Attribute | Value |
|---|---|
| **Status** | **IMPLEMENTED** (A, B, D) — 2026-12-06. **C (rate target) not built:** needs decisions and a server feature. |
| **Decision ID** | DEC-128 |
| **Authority** | Owner, 2026-12-06: "Recommended card, all four" (Design canvas "Xspeeria Home card ideas"). |
| **Amends** | ADR-004 (DEC-008) § 2 item 2 and A2: the best-rate card becomes one card with several faces. The no-balance rule is unchanged. |

> **Update 2026-12-07 (ADR-116, DEC-129):** the card's look is now style A: navy with yellow
> accents, and the bank drawn between the two sides of a deal.

## Decision

One card in the same place on Home, with the Figma card look (DEC-009: dark surface, texture,
chip, contactless mark). What it shows depends on the moment:

| Face | When | Shows | Tap |
|---|---|---|---|
| **A** | No deal in progress | Best rate for the corridor, written with both currencies, and a **quick quote**: type an amount of the foreign currency, see what it costs in naira "+ 1% fee". | Marketplace (Home's primary action, as before) |
| **B** | A deal in progress (the newest, if several) | You pay / you receive, four steps (Matched, Payout account, Pay in, Paid out), what is happening now, and the time left for this step. | The deal: payout-account choice at step 2 when it is your turn, else the escrow screen |
| **C** | A rate target is reached | *Not built.* | — |
| **D** | Swipe left (server builds, once limits load) | "Your Xspeeria passport": name, verification tier, deals completed, what you can still trade this month (naira) with a bar. Tier 0: "Not verified yet" and no figure. | — |

## Rules kept

- **No balance (ADR-004, `no-balance.test.ts`):** every figure says what it is: a rate with both
  currencies, a deal's two amounts with their currencies, or "You can still trade … NGN this
  month" (a limit, ADR-058). No total of past deals on Home (ADR-097).
- **Money stays decimal text.** The quick quote multiplies the amount and the rate as whole
  numbers (BigInt), rounding half to even at the cent; it shows nothing for an amount that is not
  plain decimal above zero. The fee is written as "+ 1% fee" and the exact total comes from the
  server on the confirm screen (ADR-098), so the card never computes a fee.
- **Server truth:** the deal's step comes from the deal and its escrow (ADR-035, ADR-037); the
  tier and limit from `GET /users/me/limits` (ADR-058). The card shows; the server decides.
- `decorative.star` stays decorative: the tracker's current step and timer use the on-card white.
- Demo builds (ADR-023) keep Figma's demo card unchanged.

## C — open questions before building

1. How many targets may a person keep, and for which corridors?
2. How is the person told: push, email, both?
3. Does a target expire (for example after 30 days)?
4. Is "Take offer" one tap to the matching offer, with the normal confirm screen after it?

C needs a server feature (targets stored per person, checked when offers are posted or edited,
a notification), its own security review and tests.

## Preview without a server (owner, 2026-12-07: "i want to just preview it")

Development builds only: start the app with `EXPO_PUBLIC_HOME_CARD_PREVIEW=1` and Home shows
the new card with sample data (a deal at step 3 with a live 4-minute countdown, the rate face
with the quick quote, and a sample passport) in one swipe, in place of Figma's demo card.
Release builds ignore the flag (`no-balance.test.ts`), like every other demo figure (ADR-023).

## Evidence

`mobile/__tests__/home-moment-card.test.tsx`: the deal followed, both amounts, every step and
line, the countdown, exact quick-quote arithmetic (half to even, huge values, refusals), each
face on screen, the timer ticking, the passport at Tier 0, and Home using the card.
