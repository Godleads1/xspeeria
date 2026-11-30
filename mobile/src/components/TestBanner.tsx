/**
 * ADR-113: a strip at the top of every screen on the fake-data test server, so nobody mistakes
 * it for the real Xspeeria. Shown only when the build sets `EXPO_PUBLIC_TEST_BANNER=1`
 * (inlined at build time); the live build never sets it.
 *
 * Brand yellow with navy text (8.8:1 contrast) in both light and dark mode. Touches pass
 * through it, so nothing underneath is blocked.
 */

import type { ReactElement } from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tr } from '../i18n';
import { themed } from '../theme';

/** Pure rule, exported for tests. */
export function testBannerOn(flag: string | undefined): boolean {
  return (flag ?? '').trim() === '1';
}

export const TEST_BANNER: boolean = testBannerOn(process.env.EXPO_PUBLIC_TEST_BANNER);

export function TestBanner({ on = TEST_BANNER }: { on?: boolean }): ReactElement | null {
  const insets = useSafeAreaInsets();
  if (!on) return null;
  return (
    <View pointerEvents="none" style={[styles.wrap, { paddingTop: insets.top }]} accessibilityRole="header">
      <Text style={styles.text} testID="test-banner">
        {tr('Test version: fake people and fake money only')}
      </Text>
    </View>
  );
}

// Brand yellow and navy on purpose in both modes: the strip must look the same everywhere.
const styles = themed(() => ({
  wrap: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: '#FFB700', alignItems: 'center' },
  text: { color: '#001A6E', fontSize: 11, fontWeight: '700', paddingVertical: 2 },
}));
