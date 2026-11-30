/** ADR-113: the fake-data test server's console shows a TEST strip; the live console never does. */

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { TestBanner, testBannerOn } from '../components/TestBanner';

describe('TestBanner', () => {
  it('shows only when the build says "1"', () => {
    expect(testBannerOn('1')).toBe(true);
    for (const off of [undefined, '', '0', 'true', 'yes']) expect(testBannerOn(off)).toBe(false);
  });

  it('says it is a test console with fake people and money', () => {
    render(<TestBanner flag="1" />);
    expect(screen.getByTestId('test-banner')).toHaveTextContent('Test console: fake people and fake money only');
  });

  it('is absent from the live console', () => {
    render(<TestBanner flag={undefined} />);
    expect(screen.queryByTestId('test-banner')).toBeNull();
  });
});
