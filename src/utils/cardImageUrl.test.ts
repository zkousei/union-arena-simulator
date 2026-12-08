import { describe, expect, it } from 'vitest';
import { getCardImageUrl } from './cardImageUrl';

describe('getCardImageUrl', () => {
  it('converts official artwork only at display time and preserves its version', () => {
    const card = { imageUrl: 'https://www.unionarena-tcg.com/jp/images/cardlist/card/UA01BT_CGH-1-001.png?v9' };
    expect(getCardImageUrl(card.imageUrl)).toBe('/api/card-image?file=UA01BT_CGH-1-001.png&v=9');
    expect(card.imageUrl).toContain('https://www.unionarena-tcg.com/');
  });
  it('proxies official unrevealed artwork with an empty version', () => {
    expect(getCardImageUrl('https://www.unionarena-tcg.com/jp/images/cardlist/card/comingsoon.png?v')).toBe('/api/card-image?file=comingsoon.png');
  });
  it.each([undefined, '', '/custom.png', 'data:image/png;base64,abc', 'https://example.com/a.png',
    'https://www.unionarena-tcg.com.evil.test/jp/images/cardlist/card/a.png',
    'https://www.unionarena-tcg.com/jp/other.png'])('preserves other sources: %s', (url) => {
    expect(getCardImageUrl(url)).toBe(url);
  });
});
