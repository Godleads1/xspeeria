'use client';

/**
 * ADR-113: a strip across the top of every console page on the fake-data test server, so no
 * one mistakes it for the live console. Shown only when the build sets
 * `NEXT_PUBLIC_TEST_BANNER=1` (inlined when Next.js builds); the live build never sets it.
 * Brand yellow with navy text (8.8:1 contrast) in light and dark mode.
 */

import type { ReactElement } from 'react';

import { tr } from '../lib/i18n';

/** Pure rule, exported for tests. */
export function testBannerOn(flag: string | undefined): boolean {
  return (flag ?? '').trim() === '1';
}

export function TestBanner({ flag = process.env.NEXT_PUBLIC_TEST_BANNER }: { flag?: string }): ReactElement | null {
  if (!testBannerOn(flag)) return null;
  return (
    <div
      role="status"
      data-testid="test-banner"
      style={{ background: '#FFB700', color: '#001A6E', textAlign: 'center', fontSize: 13, fontWeight: 700, padding: '4px 8px' }}
    >
      {tr('Test console: fake people and fake money only')}
    </div>
  );
}
