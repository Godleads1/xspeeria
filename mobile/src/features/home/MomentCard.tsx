/**
 * The Home card that changes with the moment (ADR-115, owner 2026-12-06: "Recommended card,
 * all four"). One place on Home, the Figma card look (DEC-009), and a face for each moment:
 *
 * - A, nothing happening: the best rate for your corridor and a quick quote;
 * - B, a deal in progress: the live tracker with the step deadline;
 * - D, swipe left: your Xspeeria passport (tier, deals completed, what you can still trade).
 *
 * C (your rate target reached) needs rate targets on the server and comes later.
 *
 * Still no balance (ADR-004): the card shows a price, a deal's two amounts or a trading
 * limit, each with its currency and its meaning written out, never a lone figure.
 */

import { useEffect, useState, type ReactElement } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import type { MarketRate } from '../../fixtures';
import { brandWeight, color, heroFigureStyle, radius, themed } from '../../theme';
import { k, tr } from '../../i18n';
import { Chip, Contactless, Texture } from './BestRateCard';
import { formatCountdown, quoteCost, secondsLeft, type TrackerView } from './moment';
import { formatRate, groupDigits, pairLabel } from './rate';

/** The Figma card is 342 × 195 (ADR-059); every face keeps at least that height. */
const CARD = { width: 342, height: 195, padding: 17 } as const;

export interface DealFace {
  matchId: string;
  /** "1,450,000.00 NGN" and "1,000.00 USD": what you pay and what you receive. */
  pay: string;
  receive: string;
  view: TrackerView;
}

export interface PassportFace {
  name: string;
  /** Verification tier (ADR-058); 0 means not verified yet. */
  tier: number;
  completed: number;
  /** Naira decimal text you can still trade this month, and the monthly limit; null at Tier 0. */
  leftThisMonth: string | null;
  monthlyLimit: string | null;
}

function Shell({
  children,
  onPress,
  label,
  hint,
  testID,
  pressTestID,
}: {
  children: ReactElement | ReactElement[];
  onPress?: () => void;
  label: string;
  hint?: string;
  testID: string;
  pressTestID?: string;
}): ReactElement {
  const body = (
    <>
      <Texture />
      {children}
    </>
  );
  return (
    <View testID={testID} style={styles.shadow}>
      {onPress ? (
        <Pressable
          testID={pressTestID}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityHint={hint}
          onPress={onPress}
          style={({ pressed }) => [styles.card, pressed ? styles.pressed : null]}
        >
          {body}
        </Pressable>
      ) : (
        <View accessible accessibilityLabel={label} style={styles.card}>
          {body}
        </View>
      )}
    </View>
  );
}

/** A: the best rate for your corridor, with a quick quote you can type into. */
export function IdleFace({ rate, onTrade }: { rate: MarketRate; onTrade?: () => void }): ReactElement {
  const [amount, setAmount] = useState('');
  const rendered = formatRate(rate);
  const label = tr('Best {{pair}} rate today', { pair: pairLabel(rate) });
  const cost = amount ? quoteCost(amount, rate.rate) : null;
  return (
    <Shell
      testID="home-best-rate"
      pressTestID="home-primary-action"
      label={tr('{{label}}. Trade now', { label: `${label}: ${rendered}` })}
      hint={tr('Opens the marketplace')}
      onPress={onTrade}
    >
      <View style={styles.row}>
        <Text style={styles.label}>{label}</Text>
        <Contactless size={26} />
      </View>
      <Text adjustsFontSizeToFit numberOfLines={1} style={styles.figure}>
        {rendered}
      </Text>
      <View style={styles.quote}>
        <TextInput
          testID="home-quote-input"
          value={amount}
          onChangeText={(t) => setAmount(t.replace(/[^\d.,]/g, '').slice(0, 15))}
          keyboardType="decimal-pad"
          placeholder={tr('Amount in {{currency}}', { currency: rate.quote })}
          placeholderTextColor={styles.placeholder.color}
          accessibilityLabel={tr('Quick quote: amount in {{currency}}', { currency: rate.quote })}
          style={styles.input}
        />
        <Text testID="home-quote-result" style={styles.small} numberOfLines={2}>
          {cost
            ? tr('costs {{cost}} {{base}} + 1% fee', { cost, base: rate.base })
            : tr('Type an amount for a quick quote')}
        </Text>
      </View>
    </Shell>
  );
}

const STEPS = [k('Matched'), k('Payout account'), k('Pay in'), k('Paid out')] as const;

const LINES: Record<TrackerView['line'], string> = {
  choose_payout: k('Choose where you want to be paid'),
  wait_payout_choice: k('Waiting for the other side to choose'),
  pay_in: k("Pay into the bank's escrow"),
  wait_their_payment: k("Waiting for the other side's payment"),
  opening_escrow: k('The bank is opening the escrow'),
  paying_out: k('The bank is paying out'),
  on_hold: k('On hold while we check this deal'),
};

/** B: a deal in progress, its four steps and the time left for this step. */
export function TrackerFace({
  deal,
  now,
  onOpen,
}: {
  deal: DealFace;
  now: number;
  onOpen?: (deal: DealFace) => void;
}): ReactElement {
  const left = secondsLeft(deal.view.deadline, now);
  const line = tr(LINES[deal.view.line]);
  return (
    <Shell
      testID="home-deal-tracker"
      pressTestID="home-deal-open"
      label={tr('Deal in progress: you pay {{pay}}, you receive {{receive}}. Step {{step}} of 4. {{line}}', {
        pay: deal.pay,
        receive: deal.receive,
        step: deal.view.step,
        line,
      })}
      hint={tr('Opens this deal')}
      onPress={onOpen ? () => onOpen(deal) : undefined}
    >
      <View style={styles.row}>
        <Text style={styles.label}>{tr('Deal in progress')}</Text>
        {left !== null ? (
          <View style={styles.timer}>
            <Text testID="home-deal-timer" style={styles.timerText}>
              {tr('{{time}} left', { time: formatCountdown(left) })}
            </Text>
          </View>
        ) : null}
      </View>
      <Text adjustsFontSizeToFit numberOfLines={1} style={styles.figureSmall}>
        {`${deal.pay} → ${deal.receive}`}
      </Text>
      <View style={styles.steps}>
        {STEPS.map((step, i) => {
          const n = i + 1;
          const state = n < deal.view.step ? 'done' : n === deal.view.step ? 'now' : 'todo';
          return (
            <View key={step} style={styles.step} testID={`home-deal-step-${n}-${state}`}>
              <View style={[styles.bar, state === 'done' ? styles.barDone : state === 'now' ? styles.barNow : styles.barTodo]} />
              <Text style={[styles.stepText, state === 'todo' ? styles.dim : null]} numberOfLines={1}>
                {tr(step)}
              </Text>
            </View>
          );
        })}
      </View>
      <Text style={styles.small}>{line}</Text>
    </Shell>
  );
}

/** D: your Xspeeria passport. Its value is your record, not money. */
export function PassportSide({ passport }: { passport: PassportFace }): ReactElement {
  const verified = passport.tier > 0;
  const tierText = verified ? tr('Verified · Tier {{tier}}', { tier: passport.tier }) : tr('Not verified yet');
  const left = passport.leftThisMonth ? groupDigits(passport.leftThisMonth) : null;
  const share = barShare(passport.leftThisMonth, passport.monthlyLimit);
  return (
    <Shell
      testID="home-passport"
      label={[
        tr('Your Xspeeria passport'),
        passport.name,
        tierText,
        tr('Deals completed: {{count}}', { count: passport.completed }),
        left ? tr('You can still trade {{amount}} NGN this month', { amount: left }) : '',
      ]
        .filter(Boolean)
        .join('. ')}
    >
      <View style={styles.row}>
        <Chip size={34} />
        <View style={styles.tier}>
          <Text style={styles.tierText}>{tierText}</Text>
        </View>
      </View>
      <Text adjustsFontSizeToFit numberOfLines={1} style={styles.name}>
        {passport.name.toUpperCase()}
      </Text>
      <Text style={styles.small}>{tr('Deals completed: {{count}}', { count: passport.completed })}</Text>
      {left ? (
        <View style={styles.limit}>
          {share !== null ? (
            <View style={[styles.bar, styles.barTodo]}>
              <View style={[styles.bar, styles.barDone, { width: `${share}%` }]} />
            </View>
          ) : null}
          <Text style={styles.small}>{tr('You can still trade {{amount}} NGN this month', { amount: left })}</Text>
        </View>
      ) : (
        <Text style={styles.small}>{tr('Verify your identity to start trading')}</Text>
      )}
    </Shell>
  );
}

/** Width of the limit bar, 0–100. Display only: never used for an amount. */
function barShare(left: string | null, limit: string | null): number | null {
  if (!left || !limit) return null;
  const l = Number(left);
  const m = Number(limit);
  if (!(m > 0) || !(l >= 0)) return null;
  return Math.max(0, Math.min(100, Math.round((l / m) * 100)));
}

/**
 * The card and its swipe: the moment's face first, the passport second (when known).
 * A deal in progress takes the first place from the rate.
 */
export function MomentCard({
  rate,
  deal,
  passport,
  onTrade,
  onOpenDeal,
  showAll = false,
}: {
  /** Preview only (development builds): show the rate face even while a deal is shown. */
  showAll?: boolean;
  rate?: MarketRate;
  deal?: DealFace | null;
  passport?: PassportFace | null;
  onTrade?: () => void;
  onOpenDeal?: (deal: DealFace) => void;
}): ReactElement | null {
  const [width, setWidth] = useState<number>(CARD.width);
  const [page, setPage] = useState(0);
  const now = useNow(Boolean(deal?.view.deadline));

  const faces: ReactElement[] = [];
  if (deal) faces.push(<TrackerFace key="deal" deal={deal} now={now} onOpen={onOpenDeal} />);
  if (rate && (!deal || showAll)) faces.push(<IdleFace key="idle" rate={rate} onTrade={onTrade} />);
  if (passport) faces.push(<PassportSide key="passport" passport={passport} />);
  if (faces.length === 0) return null;
  if (faces.length === 1) return faces[0] ?? null;

  const onLayout = (e: LayoutChangeEvent): void => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && Math.abs(w - width) > 0.5) setWidth(w);
  };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>): void => {
    setPage(Math.round(e.nativeEvent.contentOffset.x / Math.max(1, width)));
  };

  return (
    <View onLayout={onLayout} testID="home-moment-card">
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScroll}
        keyboardShouldPersistTaps="handled"
        // Room for the card's shadow inside the swipe area.
        contentContainerStyle={styles.pages}
      >
        {faces.map((face) => (
          <View key={face.key} style={{ width }}>
            {face}
          </View>
        ))}
      </ScrollView>
      <View style={styles.dots} accessible accessibilityLabel={tr('Card {{n}} of {{total}}', { n: page + 1, total: faces.length })}>
        {faces.map((face, i) => (
          <View key={face.key} style={[styles.dot, i === page ? styles.dotOn : null]} />
        ))}
      </View>
    </View>
  );
}

/** The time now, ticking every second while a deadline is shown. */
function useNow(ticking: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!ticking) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [ticking]);
  return now;
}

const onCard = (opacity: number) => ({ color: color.text.onFill, opacity });

const styles = themed(() => ({
  shadow: {
    borderRadius: radius.md,
    ...Platform.select({
      ios: {
        shadowColor: color.bg.inverse,
        shadowOpacity: 0.25,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 8 },
      },
      default: { elevation: 8 },
    }),
  },
  card: {
    minHeight: CARD.height,
    padding: CARD.padding,
    gap: 10,
    backgroundColor: color.bg.inverse,
    borderRadius: radius.md,
    overflow: 'hidden',
    justifyContent: 'space-between',
  },
  pressed: { opacity: 0.92 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  label: { ...brandWeight('700'), fontSize: 11, lineHeight: 15, color: color.text.onFill, flexShrink: 1 },
  figure: { ...heroFigureStyle, fontSize: 23, letterSpacing: 0.92, color: color.text.onFill },
  figureSmall: { ...heroFigureStyle, fontSize: 19, letterSpacing: 0.6, color: color.text.onFill },
  name: { ...heroFigureStyle, fontSize: 21, letterSpacing: 1.6, color: color.text.onFill },
  small: { ...brandWeight('500'), fontSize: 12, lineHeight: 17, ...onCard(0.85) },
  dim: { opacity: 0.6 },
  placeholder: { color: 'rgba(255,255,255,0.6)' },
  quote: { gap: 6 },
  input: {
    ...brandWeight('700'),
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    backgroundColor: 'rgba(255,255,255,0.08)',
    color: color.text.onFill,
    fontSize: 16,
  },
  timer: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8, backgroundColor: color.text.onFill },
  timerText: { ...heroFigureStyle, fontSize: 13, color: color.bg.inverse },
  steps: { flexDirection: 'row', gap: 6 },
  step: { flex: 1, gap: 5 },
  bar: { height: 6, borderRadius: 6, overflow: 'hidden' },
  barDone: { backgroundColor: color.text.onFill },
  barNow: { backgroundColor: color.text.onFill, opacity: 0.55 },
  barTodo: { backgroundColor: 'rgba(255,255,255,0.18)' },
  stepText: { ...brandWeight('700'), fontSize: 11, color: color.text.onFill },
  tier: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.16)' },
  tierText: { ...brandWeight('700'), fontSize: 11, color: color.text.onFill },
  limit: { gap: 6 },
  pages: { paddingBottom: 2 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingTop: 8 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.border.strong },
  dotOn: { width: 18, backgroundColor: color.text.primary },
}));

