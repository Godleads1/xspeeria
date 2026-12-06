/**
 * The Home card's moments (ADR-115): which face the card shows, the steps of a deal in
 * progress, and the quick quote. Pure functions, so every rule is tested without a screen.
 *
 * Money stays decimal text. The quick quote multiplies two decimals as whole numbers
 * (BigInt), never through binary floating point, and rounds half to even, like the server.
 */

import type { ServerMatch } from '../../api/offersApi';
import type { ServerSettlement } from '../../api/escrowApi';
import { dealStatus } from '../history/serverHistory';
import { groupDigits } from './rate';

/** The deal the card follows: the newest one still in progress, if any. */
export function activeDeal(deals: readonly ServerMatch[]): ServerMatch | null {
  const open = deals.filter((d) => dealStatus(d) === 'pending');
  if (open.length === 0) return null;
  return [...open].sort((a, b) => b.accepted_at.localeCompare(a.accepted_at))[0] ?? null;
}

/** How many of my deals finished (both sides paid out). */
export function completedCount(deals: readonly ServerMatch[]): number {
  return deals.filter((d) => dealStatus(d) === 'completed').length;
}

export type TrackerStep = 1 | 2 | 3 | 4;

export interface TrackerView {
  /** 1 Matched, 2 Payout accounts, 3 Paying into escrow, 4 Bank paying out. */
  step: TrackerStep;
  /** Untranslated key for the line under the steps. */
  line:
    | 'choose_payout'
    | 'wait_payout_choice'
    | 'pay_in'
    | 'wait_their_payment'
    | 'opening_escrow'
    | 'paying_out'
    | 'on_hold';
  /** ISO time the current step must be done by, or null. */
  deadline: string | null;
}

/**
 * Where a deal in progress stands. `settlement` is the escrow for this deal, once it exists
 * (ADR-037); before that the deal is in its 30-minute payout-account step (ADR-035).
 */
export function trackerView(deal: ServerMatch, settlement: ServerSettlement | null): TrackerView {
  if (deal.preparation_state === 'awaiting_payout_accounts') {
    return {
      step: 2,
      line: deal.you_chose_payout_accounts ? 'wait_payout_choice' : 'choose_payout',
      deadline: deal.preparation_deadline ?? null,
    };
  }
  const phase = settlement?.phase ?? deal.settlement_phase ?? null;
  if (phase === 'RELEASING') return { step: 4, line: 'paying_out', deadline: null };
  if (settlement?.on_hold || phase === 'UNWINDING' || phase === 'RECOVERY_REQUIRED') {
    return { step: 3, line: 'on_hold', deadline: null };
  }
  if (phase === 'AWAITING_FUNDING' && settlement) {
    const paid = settlement.you_pay.state !== 'PENDING' && settlement.you_pay.state !== 'ESCROW_PROVISIONED';
    return { step: 3, line: paid ? 'wait_their_payment' : 'pay_in', deadline: settlement.funding_deadline };
  }
  return { step: 3, line: 'opening_escrow', deadline: null };
}

/** Whole seconds left until `deadline` (never below zero), or null without a deadline. */
export function secondsLeft(deadline: string | null, now: number): number | null {
  if (!deadline) return null;
  const end = Date.parse(deadline);
  if (Number.isNaN(end)) return null;
  return Math.max(0, Math.floor((end - now) / 1000));
}

/** 222 → "03:42"; an hour or more → "1:02:03". */
export function formatCountdown(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const two = (n: number): string => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${two(m)}:${two(s)}` : `${two(m)}:${two(s)}`;
}

const AMOUNT = /^\d{1,12}(\.\d{1,2})?$/;
const RATE = /^\d{1,9}(\.\d{1,3})?$/;

function scaled(text: string, places: number): bigint {
  const [whole, frac = ''] = text.split('.');
  return BigInt(`${whole}${frac.padEnd(places, '0')}`);
}

/**
 * The quick quote: what `amount` of the foreign currency costs at `rate` (naira per unit),
 * before the 1% fee. `"1000"` × `"1450.5"` → `"1,450,500.00"`. Returns null for anything
 * that is not a plain amount above zero, so the card never shows a guess.
 */
export function quoteCost(amount: string, rate: string): string | null {
  const a = amount.trim().replace(/,/g, '');
  if (!AMOUNT.test(a) || !RATE.test(rate)) return null;
  const product = scaled(a, 2) * scaled(rate, 3); // 5 decimal places
  if (product <= 0n) return null;
  let cents = product / 1000n;
  const rest = product % 1000n;
  if (rest > 500n || (rest === 500n && cents % 2n === 1n)) cents += 1n;
  const text = cents.toString().padStart(3, '0');
  return groupDigits(`${text.slice(0, -2)}.${text.slice(-2)}`);
}

/** What you pay and what you receive in a deal, each with its currency: "1,450,000.00 NGN". */
export function dealAmounts(deal: ServerMatch): { pay: string; receive: string } | null {
  if (!deal.counter_amount) return null;
  const youReceiveMatchCurrency = (deal.you_receive_currency ?? '') === deal.currency;
  const [payAmount, payCurrency, getAmount, getCurrency] = youReceiveMatchCurrency
    ? [deal.counter_amount, deal.counter_currency, deal.allocated_amount, deal.currency]
    : [deal.allocated_amount, deal.currency, deal.counter_amount, deal.counter_currency];
  try {
    return {
      pay: `${groupDigits(payAmount)} ${payCurrency}`,
      receive: `${groupDigits(getAmount)} ${getCurrency}`,
    };
  } catch {
    return null;
  }
}
