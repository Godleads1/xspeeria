/**
 * ADR-115: the Home card that changes with the moment. The rules first (which deal, which
 * step, the quick quote's exact arithmetic), then each face on screen.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import type { ServerSettlement } from '../src/api/escrowApi';
import type { ServerMatch } from '../src/api/offersApi';
import { HomeScreen } from '../src/features/home/HomeScreen';
import { MomentCard, type DealFace, type PassportFace } from '../src/features/home/MomentCard';
import {
  activeDeal,
  completedCount,
  dealAmounts,
  formatCountdown,
  quoteCost,
  secondsLeft,
  trackerView,
} from '../src/features/home/moment';
import { ACTIVITY_ITEMS, BEST_RATE, READINESS_INCOMPLETE } from '../src/fixtures';

function match(over: Partial<ServerMatch> = {}): ServerMatch {
  return {
    match_id: 'm-1',
    offer_id: 'o-1',
    currency: 'USD',
    counter_currency: 'NGN',
    allocated_amount: '1000.00',
    agreed_rate: '1450.000',
    accepted_at: '2026-12-06T10:00:00Z',
    server_order_key: '1',
    your_role: 'taker',
    you_receive_currency: 'USD',
    you_receive_amount: '1000.00',
    counter_amount: '1450000.00',
    preparation_state: 'funding_ready',
    settlement_phase: 'AWAITING_FUNDING',
    ...over,
  };
}

function settlement(over: Partial<ServerSettlement> = {}): ServerSettlement {
  return {
    settlement_id: 's-1',
    phase: 'AWAITING_FUNDING',
    closure_reason: null,
    simulated: true,
    funding_deadline: '2026-12-06T10:05:00Z',
    on_hold: false,
    you_pay: { leg_id: 'l-1', currency: 'NGN', amount: '1450000.00', fee: '14500.00', total: '1464500.00', state: 'ESCROW_PROVISIONED', pay_in: null },
    you_receive: { currency: 'USD', amount: '1000.00', state: 'PENDING' },
    ...over,
  };
}

describe('which deal the card follows', () => {
  it('picks the newest deal still in progress and ignores finished or failed ones', () => {
    const done = match({ match_id: 'done', settlement_phase: 'COMPLETED', accepted_at: '2026-12-06T12:00:00Z' });
    const failed = match({ match_id: 'failed', preparation_state: 'expired', accepted_at: '2026-12-06T11:00:00Z' });
    const older = match({ match_id: 'older', accepted_at: '2026-12-05T10:00:00Z' });
    const newer = match({ match_id: 'newer', accepted_at: '2026-12-06T09:00:00Z' });
    expect(activeDeal([done, failed, older, newer])?.match_id).toBe('newer');
    expect(activeDeal([done, failed])).toBeNull();
    expect(completedCount([done, failed, older])).toBe(1);
  });

  it('writes what you pay and what you receive, each with its currency', () => {
    expect(dealAmounts(match())).toEqual({ pay: '1,450,000.00 NGN', receive: '1,000.00 USD' });
    expect(dealAmounts(match({ you_receive_currency: 'NGN', your_role: 'offer_owner' }))).toEqual({
      pay: '1,000.00 USD',
      receive: '1,450,000.00 NGN',
    });
    expect(dealAmounts(match({ counter_amount: null }))).toBeNull();
  });
});

describe('the four steps', () => {
  it('step 2 while payout accounts are chosen, with that deadline', () => {
    const prep = match({ preparation_state: 'awaiting_payout_accounts', preparation_deadline: '2026-12-06T10:30:00Z', settlement_phase: null });
    expect(trackerView(prep, null)).toEqual({ step: 2, line: 'choose_payout', deadline: '2026-12-06T10:30:00Z' });
    expect(trackerView({ ...prep, you_chose_payout_accounts: true }, null).line).toBe('wait_payout_choice');
  });

  it('step 3 while paying in: your turn, then waiting for the other side', () => {
    expect(trackerView(match(), settlement())).toEqual({ step: 3, line: 'pay_in', deadline: '2026-12-06T10:05:00Z' });
    const paid = settlement({ you_pay: { ...settlement().you_pay, state: 'FUNDED' } });
    expect(trackerView(match(), paid).line).toBe('wait_their_payment');
    expect(trackerView(match(), null)).toEqual({ step: 3, line: 'opening_escrow', deadline: null });
  });

  it('step 4 while the bank pays out; a deal on hold says so and shows no deadline', () => {
    expect(trackerView(match({ settlement_phase: 'RELEASING' }), settlement({ phase: 'RELEASING' })).step).toBe(4);
    expect(trackerView(match(), settlement({ on_hold: true }))).toEqual({ step: 3, line: 'on_hold', deadline: null });
  });

  it('counts down in whole seconds and never below zero', () => {
    const now = Date.parse('2026-12-06T10:01:18Z');
    expect(secondsLeft('2026-12-06T10:05:00Z', now)).toBe(222);
    expect(formatCountdown(222)).toBe('03:42');
    expect(formatCountdown(3723)).toBe('1:02:03');
    expect(secondsLeft('2026-12-06T10:00:00Z', now)).toBe(0);
    expect(secondsLeft(null, now)).toBeNull();
    expect(secondsLeft('not a date', now)).toBeNull();
  });
});

describe('the quick quote', () => {
  it('multiplies exactly, rounding half to even at the cent', () => {
    expect(quoteCost('1000', '1450.5')).toBe('1,450,500.00');
    expect(quoteCost('0.01', '0.5')).toBe('0.00'); // 0.005 → half to even → 0.00
    expect(quoteCost('0.03', '0.5')).toBe('0.02'); // 0.015 → 0.02
    expect(quoteCost('1,234.56', '1325.125')).toBe('1,635,946.32');
    expect(quoteCost('0.07', '0.5')).toBe('0.04'); // 0.035 → 0.04
    expect(quoteCost('999999999999.99', '999999999.999')).toBe('999,999,999,998,990,000,000.00');
  });

  it('shows nothing for anything that is not an amount above zero', () => {
    for (const bad of ['', '0', '0.00', 'abc', '1.234', '-5', '1e3']) expect(quoteCost(bad, '1450')).toBeNull();
    expect(quoteCost('10', '14.5555')).toBeNull();
  });
});

const DEAL: DealFace = {
  matchId: 'm-1',
  pay: '1,450,000.00 NGN',
  receive: '1,000.00 USD',
  view: { step: 3, line: 'wait_their_payment', deadline: new Date(Date.now() + 222_000).toISOString() },
};

const PASSPORT: PassportFace = {
  name: 'Ada Okafor',
  tier: 2,
  completed: 12,
  leftThisMonth: '3200000.00',
  monthlyLimit: '5000000.00',
};

describe('the faces on screen', () => {
  it('A: the best rate with a quick quote, still the one way to the marketplace', async () => {
    const onTrade = jest.fn();
    await render(<MomentCard rate={BEST_RATE} onTrade={onTrade} />);
    expect(screen.getByText(/Type an amount/)).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('home-quote-input'), '1000');
    expect(screen.getByText(/costs 1,325,000.00 NGN \+ 1% fee/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('home-primary-action'));
    expect(onTrade).toHaveBeenCalled();
  });

  it('B: a deal in progress shows both sides paying the bank, and opens the deal', async () => {
    const onOpen = jest.fn();
    await render(<MomentCard rate={BEST_RATE} deal={DEAL} onOpenDeal={onOpen} />);
    expect(screen.queryByTestId('home-best-rate')).toBeNull();
    expect(screen.getByTestId('home-deal-step-3')).toHaveTextContent('Deal in progress · step 3 of 4');
    expect(screen.getByText('1,450,000.00')).toBeTruthy();
    expect(screen.getByText('1,000.00')).toBeTruthy();
    expect(screen.getByTestId('home-deal-you-done')).toHaveTextContent(/Paid in/);
    expect(screen.getByTestId('home-deal-them-waiting')).toHaveTextContent(/Paying in/);
    expect(screen.getByText('Bank escrow')).toBeTruthy();
    expect(
      screen.getByText('Your money is safe at the bank. When their payment arrives, the bank pays you 1,000.00 USD.'),
    ).toBeTruthy();
    expect(screen.getByTestId('home-deal-timer')).toHaveTextContent(/0[34]:\d\d left/);
    await fireEvent.press(screen.getByTestId('home-deal-open'));
    expect(onOpen).toHaveBeenCalledWith(DEAL);
  });

  it('B: each step tells its own part of the story', async () => {
    const view = (line: DealFace['view']['line'], step: 2 | 3 | 4) => ({ ...DEAL, view: { step, line, deadline: null } });
    await render(<MomentCard deal={view('pay_in', 3)} />);
    expect(screen.getByTestId('home-deal-you-waiting')).toHaveTextContent(/Pay in now/);
    expect(screen.getByText(/nobody pays each other/)).toBeTruthy();
    expect(screen.queryByTestId('home-deal-timer')).toBeNull();
    await render(<MomentCard deal={view('paying_out', 4)} />);
    expect(screen.getByTestId('home-deal-them-done')).toHaveTextContent(/Paid in/);
    expect(screen.getByText('Paying out')).toBeTruthy();
    await render(<MomentCard deal={view('choose_payout', 2)} />);
    expect(screen.getByTestId('home-deal-you-waiting')).toHaveTextContent(/Choose account/);
  });

  it('the timer ticks down while a deadline is shown', async () => {
    jest.useFakeTimers();
    try {
      await render(<MomentCard deal={{ ...DEAL, view: { ...DEAL.view, deadline: new Date(Date.now() + 10_000).toISOString() } }} />);
      const before = screen.getByTestId('home-deal-timer').props.children as string;
      await act(async () => {
        jest.advanceTimersByTime(3000);
      });
      expect(screen.getByTestId('home-deal-timer').props.children).not.toBe(before);
    } finally {
      jest.useRealTimers();
    }
  });

  it('D: the passport sits behind the card, with tier, record and what is left to trade', async () => {
    await render(<MomentCard rate={BEST_RATE} passport={PASSPORT} />);
    expect(screen.getByTestId('home-moment-card')).toBeTruthy();
    expect(screen.getByText('ADA OKAFOR')).toBeTruthy();
    expect(screen.getByText('AO')).toBeTruthy();
    expect(screen.getByText('Verified · Tier 2')).toBeTruthy();
    expect(screen.getByText('12 deals')).toBeTruthy();
    expect(screen.getByText('completed through bank escrow')).toBeTruthy();
    expect(screen.getByText('You can still trade 3,200,000.00 NGN this month')).toBeTruthy();
    expect(screen.getByLabelText('Card 1 of 2')).toBeTruthy();
  });

  it('A: with a quick quote typed, the card opens the market with that amount', async () => {
    const onQuote = jest.fn();
    const onTrade = jest.fn();
    await render(<MomentCard rate={BEST_RATE} onTrade={onTrade} onQuote={onQuote} />);
    await fireEvent.press(screen.getByTestId('home-primary-action'));
    expect(onTrade).toHaveBeenCalledTimes(1);
    await fireEvent.changeText(screen.getByTestId('home-quote-input'), '1,000');
    await fireEvent.press(screen.getByTestId('home-primary-action'));
    expect(onQuote).toHaveBeenCalledWith('1000', BEST_RATE.quote);
    expect(screen.getByText('Both sides pay the bank')).toBeTruthy();
  });

  it('D at Tier 0: asks to verify, shows no limit figure', async () => {
    await render(<MomentCard passport={{ ...PASSPORT, tier: 0, leftThisMonth: null, monthlyLimit: null }} />);
    expect(screen.getByText('Not verified yet')).toBeTruthy();
    expect(screen.getByText('Verify your identity to start trading')).toBeTruthy();
    expect(screen.queryByText(/this month/)).toBeNull();
  });

  it('preview (development builds): every face in one swipe', async () => {
    await render(<MomentCard rate={BEST_RATE} deal={DEAL} passport={PASSPORT} showAll />);
    expect(screen.getByTestId('home-deal-tracker')).toBeTruthy();
    expect(screen.getByTestId('home-best-rate')).toBeTruthy();
    expect(screen.getByTestId('home-passport')).toBeTruthy();
    expect(screen.getByLabelText('Card 1 of 3')).toBeTruthy();
  });

  it('Home uses the card in place of the plain best-rate card', async () => {
    await render(<HomeScreen bestRate={BEST_RATE} dimensions={READINESS_INCOMPLETE} activity={ACTIVITY_ITEMS} deal={DEAL} passport={PASSPORT} />);
    expect(screen.getByTestId('home-deal-tracker')).toBeTruthy();
    expect(screen.getByTestId('home-passport')).toBeTruthy();
  });
});
