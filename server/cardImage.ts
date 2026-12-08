const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

function failure(status: number): Response {
  return new Response('Card image unavailable', { status, headers: { 'Cache-Control': 'no-store' } });
}

/** Only fixed-host PNG card artwork may be fetched. Never forward upstream headers. */
export async function getCardImageResponse(request: Request, fetcher: typeof fetch = fetch): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    const response = failure(405);
    response.headers.set('Allow', 'GET, HEAD');
    return response;
  }
  const params = new URL(request.url).searchParams;
  const file = params.get('file') ?? '';
  const version = params.get('v');
  if (!/^[A-Za-z0-9_-]{1,160}\.png$/.test(file) ||
      (version !== null && !/^\d{1,10}$/.test(version)) ||
      params.getAll('file').length !== 1 || params.getAll('v').length > 1 ||
      [...params.keys()].some(key => key !== 'file' && key !== 'v')) return failure(400);

  try {
    const upstream = await fetcher(`https://www.unionarena-tcg.com/jp/images/cardlist/card/${file}${version ? `?v${version}` : ''}`, {
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    });
    if (!upstream.ok) {
      await upstream.body?.cancel();
      return failure(upstream.status === 404 ? 404 : 502);
    }
    if (upstream.headers.get('Content-Type')?.split(';')[0].trim() !== 'image/png' ||
        Number(upstream.headers.get('Content-Length')) > MAX_IMAGE_BYTES || !upstream.body) {
      await upstream.body?.cancel();
      return failure(502);
    }
    const reader = upstream.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_IMAGE_BYTES) {
        await reader.cancel();
        return failure(502);
      }
      chunks.push(value);
    }
    const image = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      image.set(chunk, offset);
      offset += chunk.byteLength;
    }
    if (!PNG_SIGNATURE.every((byte, index) => image[index] === byte)) return failure(502);
    return new Response(request.method === 'HEAD' ? null : image, { headers: {
      'Content-Type': 'image/png',
      'Content-Length': String(size),
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'public, max-age=86400',
      'Vercel-CDN-Cache-Control': 'public, s-maxage=604800, stale-while-revalidate=86400',
    } });
  } catch {
    return failure(502);
  }
}
