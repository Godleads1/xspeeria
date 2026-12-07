import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { useRouter } from 'expo-router';

import { SERVER_MODE } from '../../../src/api/config';
import { noticesApi } from '../../../src/api/noticesApi';
import { escrowApi } from '../../../src/api/escrowApi';
import { limitsApi } from '../../../src/api/limitsApi';
import type { DealFace, PassportFace } from '../../../src/features/home/MomentCard';
import { activeDeal, completedCount, dealAmounts, trackerView } from '../../../src/features/home/moment';
import { serverAuth } from '../../../src/features/auth/serverAuth';
import { HomeScreen } from '../../../src/features/home/HomeScreen';
import { bestRates, dealsToActivity } from '../../../src/features/history/serverHistory';
import { serverDeals, useServerData } from '../../../src/features/history/serverDeals';
import { serverRegions } from '../../../src/features/kyc/serverKyc';
import {
  type ReadinessDimension,
  ACTIVITY_ITEMS,
  BEST_RATE,
  MARKET_RATES,
  READINESS_INCOMPLETE,
} from '../../../src/fixtures';
import {
  DEMO_HOME_ACTIVITY,
  DEMO_HOME_BALANCE,
  HOME_CARD_PREVIEW,
  PREVIEW_PASSPORT,
  previewDeal,
} from '../../../src/features/demo/figmaDemo';
import { useProfile } from '../../../src/features/profile/profileStore';
import { useUnreadCount } from '../../../src/features/notifications/unread';
import { useThemeMode } from '../../../src/theme';
import { useOfferedCurrencies } from '../../../src/features/market/offeredCurrencies';
import { usePayCurrency } from '../../../src/features/market/payCurrency';
import { tr } from "../../../src/i18n";

const loadDeals = () => serverDeals.deals();
const loadOffers = async () => [
  ...(await serverDeals.offers('USD/NGN')),
  ...(await serverDeals.offers('GBP/NGN')),
];
// ADR-042/111: verified in any country counts (a US or UK customer is ready to trade too).
const loadKyc = () => serverRegions();
// ADR-115: the passport's tier and what is left of this month's limit.
const loadLimits = async () => {
  const t = serverAuth.accessToken();
  return t ? limitsApi.mine(t, serverAuth.apiOptions()) : null;
};
const loadNotices = async () => {
  const t = serverAuth.accessToken();
  return t ? noticesApi.list(t, serverAuth.apiOptions()) : [];
};

/** Server builds: identity from the real check; 2FA is always on (ADR-026). */
export function serverReadiness(approved: boolean): ReadinessDimension[] {
  return [
    approved
      ? { id: 'identity', label: tr("Identity"), state: 'complete', detail: tr("Verified") }
      : { id: 'identity', label: 'Identity', state: 'action-required', detail: tr("Verify your identity to trade"), action: 'Verify' },
    { id: 'security', label: 'Security', state: 'complete', detail: tr("Two-factor on") },
    approved
      ? { id: 'eligibility', label: tr("Eligible to transact"), state: 'complete', detail: tr("You can create and accept offers") }
      : { id: 'eligibility', label: tr("Eligible to transact"), state: 'pending', detail: tr("Available once your identity is verified") },
  ];
}

/**
 * Home. Server builds (ADR-045): best prices from open offers, my newest deals, readiness from
 * the identity check. Demo builds: mock data (DEC-008).
 */
export default function HomeRoute(): ReactElement {
  useThemeMode(); // repaint on light/dark change (ADR-010)
  const router = useRouter();
  const profile = useProfile();
  const unread = useUnreadCount();
  // ADR-115 preview: the sample deal's countdown starts when Home opens.
  const [previewStart] = useState(() => Date.now());
  const deals = useServerData(SERVER_MODE ? loadDeals : null);
  const offers = useServerData(SERVER_MODE ? loadOffers : null);
  const kyc = useServerData(SERVER_MODE ? loadKyc : null);
  // ADR-066: a failed notice request shows nothing; it never blocks Home.
  const notices = useServerData(SERVER_MODE ? loadNotices : null);
  const offered = useOfferedCurrencies();
  const pay = usePayCurrency();
  const limits = useServerData(SERVER_MODE ? loadLimits : null);
  const rates = useMemo(() => bestRates(offers.data ?? [], ['USD', 'GBP']), [offers.data]);
  // ADR-115: a deal in progress turns the Home card into its tracker.
  const live = useMemo(() => activeDeal(deals.data ?? []), [deals.data]);
  const liveId = live?.match_id ?? null;
  const loadSettlement = useMemo(
    () =>
      SERVER_MODE && liveId
        ? async () => {
            const t = serverAuth.accessToken();
            // No escrow yet (the payout-account step) is not an error for the card.
            return t ? escrowApi.get(t, liveId, serverAuth.apiOptions()).catch(() => null) : null;
          }
        : null,
    [liveId],
  );
  const settlement = useServerData(loadSettlement);
  const deal = useMemo<DealFace | null>(() => {
    if (!live) return null;
    const amounts = dealAmounts(live);
    return amounts ? { matchId: live.match_id, ...amounts, view: trackerView(live, settlement.data ?? null) } : null;
  }, [live, settlement.data]);
  const passport = useMemo<PassportFace | null>(
    () =>
      limits.data
        ? {
            name: profile.fullName || profile.handle,
            tier: limits.data.tier,
            completed: completedCount(deals.data ?? []),
            leftThisMonth: limits.data.monthly_limit ? limits.data.left_this_month : null,
            monthlyLimit: limits.data.monthly_limit,
          }
        : null,
    [limits.data, deals.data, profile.fullName, profile.handle],
  );
  const approved = kyc.data?.regions.some((r) => r.status === 'approved') === true;
  // ADR-055: once the identity check is approved, show the name from the ID.
  useEffect(() => {
    if (SERVER_MODE && approved && !profile.fullName) void serverAuth.refreshProfile().catch(() => undefined);
  }, [approved, profile.fullName]);
  if (SERVER_MODE) {
    return (
      <HomeScreen
        user={{ name: profile.fullName || profile.handle, initials: profile.initials, avatarUri: profile.avatarUri }}
        bestRate={rates[0]}
        rates={rates}
        deal={deal}
        passport={passport}
        onQuote={(amount, currency) =>
          router.push({ pathname: '/market/search', params: { q: `${amount} ${currency}`, currency } })
        }
        onOpenDeal={(d) =>
          router.push({
            pathname: d.view.line === 'choose_payout' ? '/market/payout-choice' : '/market/escrow',
            params: { match: d.matchId },
          })
        }
        dimensions={serverReadiness(approved)}
        activity={dealsToActivity(deals.data ?? [])}
        onCreateOffer={() => router.push('/marketplace')}
        onViewAll={() => router.push('/history')}
        onNotifications={() => router.push('/notifications')}
        unread={unread}
        showReadiness
        notices={notices.data ?? []}
        offered={offered}
        pay={pay}
        onSearch={({ query, currency, filters }) =>
          router.push({
            pathname: '/market/search',
            params: { ...(query ? { q: query } : {}), ...(currency ? { currency } : {}), ...(filters ? { filters: '1' } : {}) },
          })
        }
      />
    );
  }
  return (
    <HomeScreen
      user={{ name: profile.fullName, initials: profile.initials, avatarUri: profile.avatarUri }}
      bestRate={BEST_RATE}
      rates={MARKET_RATES}
      dimensions={READINESS_INCOMPLETE}
      activity={ACTIVITY_ITEMS}
      onCreateOffer={() => router.push('/marketplace')}
      onViewAll={() => router.push('/history')}
      onNotifications={() => router.push('/notifications')}
      unread={unread}
      // Exact Figma for design review (ADR-023): demo figures exist only in development builds.
      // ADR-115 preview (development builds with EXPO_PUBLIC_HOME_CARD_PREVIEW=1): the new card
      // with sample data takes the demo card's place.
      demoHero={HOME_CARD_PREVIEW ? null : DEMO_HOME_BALANCE}
      demoActivity={DEMO_HOME_ACTIVITY}
      showReadiness={DEMO_HOME_BALANCE === null || HOME_CARD_PREVIEW}
      deal={previewDeal(previewStart)}
      passport={PREVIEW_PASSPORT}
      previewAllFaces={HOME_CARD_PREVIEW}
      // The preview keeps Home's "Find a deal" bar (owner 2026-12-07) so the card is seen in
      // place. Search needs the server, so here it opens the marketplace.
      onSearch={HOME_CARD_PREVIEW ? () => router.push('/marketplace') : undefined}
    />
  );
}
