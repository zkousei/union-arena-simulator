import { describe, expect, it, vi } from 'vitest';
import { getCardImageResponse } from './cardImage';

const request = (query = 'file=UA01BT_CGH-1-001.png&v=9', method = 'GET') => new Request(`https://app.test/api/card-image?${query}`, { method });
const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

describe('card image API', () => {
  it('fetches a fixed official image and returns bytes with CDN caching, without upstream headers', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(png, { headers: { 'Content-Type': 'image/png', 'Cross-Origin-Resource-Policy': 'same-site', 'Set-Cookie': 'secret' } }));
    const response = await getCardImageResponse(request(), fetcher);
    expect(fetcher.mock.calls[0][0]).toBe('https://www.unionarena-tcg.com/jp/images/cardlist/card/UA01BT_CGH-1-001.png?v9');
    expect(fetcher.mock.calls[0][1]).toMatchObject({ redirect: 'error' });
    expect(response.status).toBe(200);
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(png);
    expect(response.headers.get('Content-Type')).toBe('image/png');
    expect(response.headers.get('Vercel-CDN-Cache-Control')).toContain('s-maxage=604800');
    expect(response.headers.get('Cross-Origin-Resource-Policy')).toBeNull();
    expect(response.headers.get('Set-Cookie')).toBeNull();
  });
  it.each(['', 'file=../secret.png', 'file=https://evil.test/a.png', 'file=a.svg', 'file=a.png&file=b.png', 'file=a.png&v=../x', 'file=a.png&url=https://evil.test'])('rejects invalid input without a fetch: %s', async (query) => {
    const fetcher = vi.fn();
    const response = await getCardImageResponse(request(query), fetcher);
    expect(response.status).toBe(400);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('supports HEAD without returning image bytes', async () => {
    const response = await getCardImageResponse(request('file=a.png', 'HEAD'), vi.fn().mockResolvedValue(new Response(png, { headers: { 'Content-Type': 'image/png' } })));
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Length')).toBe(String(png.length));
    expect(await response.text()).toBe('');
  });
  it('bounds streamed images even without Content-Length', async () => {
    const upstream = new Response(new Uint8Array(2 * 1024 * 1024 + 1), { headers: { 'Content-Type': 'image/png' } });
    const response = await getCardImageResponse(request(), vi.fn().mockResolvedValue(upstream));
    expect(response.status).toBe(502);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });
  it('rejects unsupported methods', async () => {
    const fetcher = vi.fn();
    expect((await getCardImageResponse(request('file=a.png', 'POST'), fetcher)).status).toBe(405);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it.each([403, 404, 500])('does not cache an upstream %s', async (status) => {
    const response = await getCardImageResponse(request(), vi.fn().mockResolvedValue(new Response('error', { status })));
    expect(response.status).toBe(status === 404 ? 404 : 502);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(response.headers.get('Vercel-CDN-Cache-Control')).toBeNull();
  });
  it('handles network failures without caching', async () => {
    const response = await getCardImageResponse(request(), vi.fn().mockRejectedValue(new Error('offline')));
    expect(response.status).toBe(502);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });
  it.each([
    new Response('<html>blocked</html>', { headers: { 'Content-Type': 'text/html' } }),
    new Response('not png', { headers: { 'Content-Type': 'image/png' } }),
    new Response(png, { headers: { 'Content-Type': 'image/png', 'Content-Length': '5000000' } }),
  ])('rejects invalid or oversized images', async (upstream) => {
    expect((await getCardImageResponse(request(), vi.fn().mockResolvedValue(upstream))).status).toBe(502);
  });
});
