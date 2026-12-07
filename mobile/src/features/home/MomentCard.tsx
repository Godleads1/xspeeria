/**
 * The Home card that changes with the moment (ADR-115, owner 2026-12-06: "Recommended card,
 * all four"). One place on Home and a face for each moment. Style A (ADR-116, owner
 * 2026-12-07): logo navy with yellow accents, and the bank drawn in the middle of every deal:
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
import Svg, { Circle, Path } from 'react-native-svg';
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

/** The brand pattern: enlarged outlines of the logo's X strokes, hairline, never filled. */
function Pattern(): ReactElement {
  return (
    <Svg style={styles.pattern} width={260} height={280} viewBox="0 0 260 280" pointerEvents="none">
      <Path d="M30 0 L90 0 L250 280 L190 280 Z" stroke={color.brandCard.line} strokeWidth={1} fill="none" />
      <Path d="M230 0 L170 0 L10 280 L70 280 Z" stroke={color.brandCard.line} strokeWidth={1} fill="none" />
    </Svg>
  );
}

/** The bank in the middle of every deal (ADR-116): a bank building in a yellow ring. */
export function BankMark({ size }: { size: number }): ReactElement {
  return (
    <Svg width={size} height={size} viewBox="0 0 56 56">
      <Circle cx={28} cy={28} r={26} fill={color.brandCard.raised} stroke={color.brandCard.accent} strokeWidth={2.5} />
      <Path
        d="M16 24h24M18 24v12M24 24v12M32 24v12M38 24v12M15 38h26M28 15l13 7H15z"
        stroke={color.brandCard.text}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

function Tick({ size = 12, stroke }: { size?: number; stroke: string }): ReactElement {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M5 12l5 5 9-10" stroke={stroke} strokeWidth={3} strokeLinecap="round" fill="none" />
    </Svg>
  );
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
      <Pattern />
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

/** The small "You → bank → them" strip: how every deal works, as a reminder. */
function HowItWorks(): ReactElement {
  return (
    <View style={styles.how} accessible accessibilityLabel={tr('Both sides pay the bank')}>
      <View style={styles.howYou}>
        <Text style={styles.howYouText}>{tr('You')}</Text>
      </View>
      <View style={[styles.howLine, styles.howLineDone]} />
      <BankMark size={22} />
      <View style={[styles.howLine, styles.howLineTodo]} />
      <View style={styles.howThem} />
      <Text style={styles.howText}>{tr('Both sides pay the bank')}</Text>
    </View>
  );
}

/** A: the best rate for your corridor, with a quick quote you can type into. */
export function IdleFace({
  rate,
  onTrade,
  onQuote,
}: {
  rate: MarketRate;
  onTrade?: () => void;
  /** Opens the market with the typed amount (ADR-116); falls back to `onTrade`. */
  onQuote?: (amount: string, currency: string) => void;
}): ReactElement {
  const [amount, setAmount] = useState('');
  const rendered = formatRate(rate);
  const label = tr('Best {{pair}} rate today', { pair: pairLabel(rate) });
  const cost = amount ? quoteCost(amount, rate.rate) : null;
  const press = cost && onQuote ? () => onQuote(amount.replace(/,/g, ''), rate.quote) : onTrade;
  return (
    <Shell
      testID="home-best-rate"
      pressTestID="home-primary-action"
      label={tr('{{label}}. Trade now', { label: `${label}: ${rendered}` })}
      hint={tr('Opens the marketplace')}
      onPress={press}
    >
      <View style={styles.row}>
        <Text style={styles.label}>{label}</Text>
        <View style={styles.stars}>
          <Star />
          <Star />
          <Star />
        </View>
      </View>
      <Text adjustsFontSizeToFit numberOfLines={1} style={styles.figure}>
        {rendered}
      </Text>
      <View style={styles.quote}>
        <Text style={styles.labelMuted}>{tr('I want')}</Text>
        <View style={styles.inputRow}>
          <TextInput
            testID="home-quote-input"
            value={amount}
            onChangeText={(t) => setAmount(t.replace(/[^\d.,]/g, '').slice(0, 15))}
            keyboardType="decimal-pad"
            placeholder={tr('Amount in {{currency}}', { currency: rate.quote })}
            placeholderTextColor={color.brandCard.muted}
            accessibilityLabel={tr('Quick quote: amount in {{currency}}', { currency: rate.quote })}
            style={styles.input}
          />
          <Text style={styles.currency}>{rate.quote}</Text>
        </View>
        <Text testID="home-quote-result" style={styles.body} numberOfLines={2}>
          {cost
            ? tr('costs {{cost}} {{base}} + 1% fee', { cost, base: rate.base })
            : tr('Type an amount for a quick quote')}
        </Text>
      </View>
      <HowItWorks />
    </Shell>
  );
}

function Star(): ReactElement {
  return (
    <Svg width={12} height={12} viewBox="0 0 24 24">
      <Path d="M12 2l3 6.5 7 .9-5.2 4.8 1.4 7L12 17.8 5.8 21.2l1.4-7L2 9.4l7-.9z" fill={color.decorative.star} />
    </Svg>
  );
}

type Side = { text: string; done: boolean };

/** What each side and the bank are doing at this point of the deal. */
function sides(line: TrackerView['line']): { you: Side; them: Side; bank: string } {
  const bank = k('Bank escrow');
  switch (line) {
    case 'choose_payout':
      return { you: { text: k('Choose account'), done: false }, them: { text: k('Choosing…'), done: false }, bank };
    case 'wait_payout_choice':
      return { you: { text: k('Account chosen'), done: true }, them: { text: k('Choosing…'), done: false }, bank };
    case 'pay_in':
      return { you: { text: k('Pay in now'), done: false }, them: { text: k('Pays in too'), done: false }, bank };
    case 'wait_their_payment':
      return { you: { text: k('Paid in'), done: true }, them: { text: k('Paying in…'), done: false }, bank };
    case 'paying_out':
      return { you: { text: k('Paid in'), done: true }, them: { text: k('Paid in'), done: true }, bank: k('Paying out') };
    case 'on_hold':
      return { you: { text: k('On hold'), done: false }, them: { text: k('On hold'), done: false }, bank };
    default:
      return { you: { text: k('Waiting'), done: false }, them: { text: k('Waiting'), done: false }, bank };
  }
}

/** The sentence under the picture: what is happening, told as the escrow story. */
function story(deal: DealFace): string {
  switch (deal.view.line) {
    case 'pay_in':
      return tr('Pay {{pay}} into the bank. The other side pays the bank too: nobody pays each other.', { pay: deal.pay });
    case 'wait_their_payment':
      return tr('Your money is safe at the bank. When their payment arrives, the bank pays you {{receive}}.', {
        receive: deal.receive,
      });
    case 'paying_out':
      return tr('Both sides have paid. The bank is paying you {{receive}}.', { receive: deal.receive });
    default:
      return tr(LINES[deal.view.line]);
  }
}

/** "1,450,000.00 NGN" → ["1,450,000.00", "NGN"] so each column can break the line cleanly. */
function split(amount: string): [string, string] {
  const at = amount.lastIndexOf(' ');
  return at > 0 ? [amount.slice(0, at), amount.slice(at + 1)] : [amount, ''];
}

const LINES: Record<TrackerView['line'], string> = {
  choose_payout: k('Choose where you want to be paid'),
  wait_payout_choice: k('Waiting for the other side to choose'),
  pay_in: k("Pay into the bank's escrow"),
  wait_their_payment: k("Waiting for the other side's payment"),
  opening_escrow: k('The bank is opening the escrow'),
  paying_out: k('The bank is paying out'),
  on_hold: k('On hold while we check this deal'),
};

/** B: a deal in progress. You and the other side each pay the bank, never each other. */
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
  const { you, them, bank } = sides(deal.view.line);
  const [payFigure, payCurrency] = split(deal.pay);
  const [getFigure, getCurrency] = split(deal.receive);
  const text = story(deal);
  return (
    <Shell
      testID="home-deal-tracker"
      pressTestID="home-deal-open"
      label={tr('Deal in progress: you pay {{pay}}, you receive {{receive}}. Step {{step}} of 4. {{line}}', {
        pay: deal.pay,
        receive: deal.receive,
        step: deal.view.step,
        line: text,
      })}
      hint={tr('Opens this deal')}
      onPress={onOpen ? () => onOpen(deal) : undefined}
    >
      <View style={styles.row}>
        <Text style={styles.label} testID={`home-deal-step-${deal.view.step}`}>
          {tr('Deal in progress · step {{step}} of 4', { step: deal.view.step })}
        </Text>
        {left !== null ? (
          <View style={styles.pill}>
            <Text testID="home-deal-timer" style={styles.timerText}>
              {tr('{{time}} left', { time: formatCountdown(left) })}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={styles.meet}>
        <View style={styles.side} testID={`home-deal-you-${you.done ? 'done' : 'waiting'}`}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{tr('You')}</Text>
          </View>
          <Text style={styles.sideFigure} numberOfLines={1} adjustsFontSizeToFit>
            {payFigure}
          </Text>
          <Text style={styles.labelMuted}>{payCurrency}</Text>
          <View style={styles.sideState}>
            {you.done ? <Tick stroke={color.brandCard.accent} /> : null}
            <Text style={[styles.stateText, you.done ? null : styles.stateMuted]}>{tr(you.text)}</Text>
          </View>
        </View>
        <View style={styles.bank}>
          <BankMark size={52} />
          <Text style={styles.bankText}>{tr(bank)}</Text>
        </View>
        <View style={styles.side} testID={`home-deal-them-${them.done ? 'done' : 'waiting'}`}>
          <View style={[styles.avatar, them.done ? null : styles.avatarWaiting]}>
            <Text style={[styles.avatarText, them.done ? null : styles.stateMuted]}>{tr('Them')}</Text>
          </View>
          <Text style={styles.sideFigure} numberOfLines={1} adjustsFontSizeToFit>
            {getFigure}
          </Text>
          <Text style={styles.labelMuted}>{getCurrency}</Text>
          <View style={styles.sideState}>
            {them.done ? <Tick stroke={color.brandCard.accent} /> : null}
            <Text style={[styles.stateText, them.done ? null : styles.stateMuted]}>{tr(them.text)}</Text>
          </View>
        </View>
      </View>
      <View style={styles.panel}>
        <Text style={styles.body}>{text}</Text>
      </View>
    </Shell>
  );
}

/** D: your Xspeeria passport. Its value is your record, not money. */
export function PassportSide({ passport }: { passport: PassportFace }): ReactElement {
  const verified = passport.tier > 0;
  const tierText = verified ? tr('Verified · Tier {{tier}}', { tier: passport.tier }) : tr('Not verified yet');
  const left = passport.leftThisMonth ? groupDigits(passport.leftThisMonth) : null;
  const share = barShare(passport.leftThisMonth, passport.monthlyLimit);
  const deals = tr('{{count}} deals', { count: passport.completed });
  return (
    <Shell
      testID="home-passport"
      label={[
        tr('Your Xspeeria passport'),
        passport.name,
        tierText,
        `${deals} ${tr('completed through bank escrow')}`,
        left ? tr('You can still trade {{amount}} NGN this month', { amount: left }) : '',
      ]
        .filter(Boolean)
        .join('. ')}
    >
      <View style={styles.row}>
        <Text style={styles.label}>{tr('Your Xspeeria passport')}</Text>
        <View style={[styles.badge, verified ? styles.pill : styles.badgeQuiet]}>
          {verified ? <Tick size={11} stroke={color.brandCard.onAccent} /> : null}
          <Text style={verified ? styles.pillText : styles.stateText}>{tierText}</Text>
        </View>
      </View>
      <View style={styles.who}>
        <View style={styles.avatarLarge}>
          <Text style={styles.avatarLargeText}>{initialsOf(passport.name)}</Text>
        </View>
        <Text adjustsFontSizeToFit numberOfLines={1} style={styles.name}>
          {passport.name.toUpperCase()}
        </Text>
      </View>
      <View style={[styles.panel, styles.panelRow]}>
        <BankMark size={32} />
        <View>
          <Text style={styles.panelFigure}>{deals}</Text>
          <Text style={styles.labelMuted}>{tr('completed through bank escrow')}</Text>
        </View>
      </View>
      {left ? (
        <View style={styles.limit}>
          {share !== null ? (
            <View style={[styles.bar, styles.barTodo]}>
              <View style={[styles.bar, styles.barAccent, { width: `${share}%` }]} />
            </View>
          ) : null}
          <Text style={styles.body}>{tr('You can still trade {{amount}} NGN this month', { amount: left })}</Text>
        </View>
      ) : (
        <Text style={styles.body}>{tr('Verify your identity to start trading')}</Text>
      )}
    </Shell>
  );
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '')).toUpperCase() || '?';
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
  onQuote,
  onOpenDeal,
  showAll = false,
}: {
  /** Preview only (development builds): show the rate face even while a deal is shown. */
  showAll?: boolean;
  rate?: MarketRate;
  deal?: DealFace | null;
  passport?: PassportFace | null;
  onTrade?: () => void;
  onQuote?: (amount: string, currency: string) => void;
  onOpenDeal?: (deal: DealFace) => void;
}): ReactElement | null {
  const [width, setWidth] = useState<number>(CARD.width);
  const [page, setPage] = useState(0);
  const now = useNow(Boolean(deal?.view.deadline));

  const faces: ReactElement[] = [];
  if (deal) faces.push(<TrackerFace key="deal" deal={deal} now={now} onOpen={onOpenDeal} />);
  if (rate && (!deal || showAll)) faces.push(<IdleFace key="idle" rate={rate} onTrade={onTrade} onQuote={onQuote} />);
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

const card = color.brandCard;

const styles = themed(() => ({
  shadow: {
    borderRadius: radius.md,
    ...Platform.select({
      ios: {
        shadowColor: '#000000',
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
    gap: 12,
    backgroundColor: card.surface,
    borderRadius: radius.md,
    overflow: 'hidden',
    justifyContent: 'space-between',
  },
  pattern: { position: 'absolute', right: -70, top: -30 },
  pressed: { opacity: 0.92 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  label: {
    ...brandWeight('700'),
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.44,
    textTransform: 'uppercase',
    color: card.muted,
    flexShrink: 1,
  },
  labelMuted: { ...brandWeight('500'), fontSize: 11, lineHeight: 15, color: card.muted },
  figure: { ...heroFigureStyle, fontSize: 26, letterSpacing: 0.5, color: card.text },
  name: { ...heroFigureStyle, fontSize: 20, letterSpacing: 1.2, color: card.text, flexShrink: 1 },
  body: { ...brandWeight('500'), fontSize: 13, lineHeight: 18, color: card.text },
  stars: { flexDirection: 'row', gap: 2 },
  quote: { gap: 6 },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    ...heroFigureStyle,
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: card.line,
    backgroundColor: card.raised,
    color: card.text,
    fontSize: 18,
  },
  currency: { ...heroFigureStyle, fontSize: 16, color: card.text },
  how: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: card.raised,
  },
  howYou: { width: 24, height: 24, borderRadius: 12, backgroundColor: card.text, alignItems: 'center', justifyContent: 'center' },
  howYouText: { ...brandWeight('700'), fontSize: 8, color: card.surface },
  howThem: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderStyle: 'dashed', borderColor: card.muted },
  howLine: { flex: 1, maxWidth: 40, height: 2 },
  howLineDone: { backgroundColor: card.text },
  howLineTodo: { backgroundColor: card.line },
  howText: { ...brandWeight('500'), fontSize: 11, color: card.muted, flexShrink: 1, marginLeft: 4 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: card.accent,
  },
  pillText: { ...brandWeight('700'), fontSize: 11, color: card.onAccent },
  timerText: { ...heroFigureStyle, fontSize: 13, color: card.onAccent },
  meet: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  side: { flex: 1, alignItems: 'center', gap: 2 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: card.text,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  avatarWaiting: { backgroundColor: 'transparent', borderWidth: 2, borderStyle: 'dashed', borderColor: card.muted },
  avatarText: { ...brandWeight('700'), fontSize: 12, color: card.surface },
  sideFigure: { ...heroFigureStyle, fontSize: 15, color: card.text },
  sideState: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  stateText: { ...brandWeight('700'), fontSize: 11, color: card.text },
  stateMuted: { color: card.muted },
  bank: { width: 76, alignItems: 'center', gap: 4, paddingTop: 2 },
  bankText: { ...brandWeight('700'), fontSize: 11, color: card.accent, textAlign: 'center' },
  panel: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, backgroundColor: card.raised },
  panelRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  panelFigure: { ...heroFigureStyle, fontSize: 18, color: card.text },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  badgeQuiet: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, backgroundColor: card.raised },
  who: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarLarge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: card.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLargeText: { ...brandWeight('700'), fontSize: 16, color: card.surface },
  limit: { gap: 6 },
  bar: { height: 8, borderRadius: 8, overflow: 'hidden' },
  barTodo: { backgroundColor: card.line },
  barAccent: { backgroundColor: card.accent },
  pages: { paddingBottom: 2 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingTop: 8 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.border.strong },
  dotOn: { width: 18, backgroundColor: color.brand.primary },
}));
