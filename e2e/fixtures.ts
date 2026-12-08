import { test as base, type BrowserContext } from '@playwright/test';

export { expect } from '@playwright/test';
export const cardImagePng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64');

export async function mockCardImages(context: BrowserContext) {
  await context.route('**/api/card-image?*', route => route.fulfill({ contentType: 'image/png', body: cardImagePng }));
}

// All browser flows stay independent of the official image server.
export const test = base.extend({
  context: async ({ context }, use) => {
    await mockCardImages(context);
    await use(context);
  },
});
