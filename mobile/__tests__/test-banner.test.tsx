/** ADR-113: the fake-data test server's build shows a TEST strip; the live build never does. */
import { render, screen } from '@testing-library/react-native';

import { TEST_BANNER, TestBanner, testBannerOn } from '../src/components/TestBanner';

describe('TestBanner', () => {
  it('turns on only for "1"', () => {
    expect(testBannerOn('1')).toBe(true);
    for (const off of [undefined, '', '0', 'true', 'yes']) expect(testBannerOn(off)).toBe(false);
  });

  it('says it is a test version when the build sets it', async () => {
    await render(<TestBanner on />);
    expect(screen.getByTestId('test-banner')).toHaveTextContent('Test version: fake people and fake money only');
  });

  it('is absent from a build that does not set it', async () => {
    expect(TEST_BANNER).toBe(false); // the test run, like the live build, sets nothing
    await render(<TestBanner />);
    expect(screen.queryByTestId('test-banner')).toBeNull();
  });
});
