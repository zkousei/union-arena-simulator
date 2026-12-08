import type { IncomingMessage, ServerResponse } from 'node:http';
import { getCardImageResponse } from '../server/cardImage.js';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const response = await getCardImageResponse(new Request(
    new URL(req.url ?? '/api/card-image', 'http://localhost'),
    { method: req.method ?? 'GET' },
  ));
  res.statusCode = response.status;
  response.headers.forEach((value, key) => res.setHeader(key, value));
  res.end(req.method === 'HEAD' ? undefined : Buffer.from(await response.arrayBuffer()));
}
