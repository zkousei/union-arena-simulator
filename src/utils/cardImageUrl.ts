/** Keep persisted card data intact; proxy only official artwork at render time. */
export function getCardImageUrl(imageUrl: string | undefined): string | undefined {
  if (!imageUrl) return imageUrl;
  try {
    const url = new URL(imageUrl);
    const prefix = '/jp/images/cardlist/card/';
    const file = url.pathname.slice(prefix.length);
    if (url.origin !== 'https://www.unionarena-tcg.com' || !url.pathname.startsWith(prefix) ||
        !/^[A-Za-z0-9_-]{1,160}\.png$/.test(file) || !(url.search === '' || url.search === '?v' || /^\?v?\d{1,10}$/.test(url.search))) return imageUrl;
    const version = url.search.slice(1).replace(/^v/, '');
    return `/api/card-image?file=${file}${version ? `&v=${version}` : ''}`;
  } catch {
    return imageUrl;
  }
}
