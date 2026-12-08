import { expect, test, cardImagePng } from './fixtures';

for (const width of [1280, 390]) {
  test(`renders official artwork through the API at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const directRequests: string[] = [];
    await page.route('https://www.unionarena-tcg.com/**', route => {
      directRequests.push(route.request().url());
      return route.abort();
    });
    await page.route('**/api/card-image?*', route => route.fulfill({ contentType: 'image/png', body: cardImagePng }));
    await page.goto('/deck-builder');
    await page.getByRole('combobox', { name: '作品を選択' }).selectOption({ label: 'コードギアス 反逆のルルーシュ' });
    const image = page.locator('img[src^="/api/card-image?"]').first();
    await expect(image).toBeVisible();
    await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBe(1);
    expect(directRequests).toEqual([]);
    await page.screenshot({ path: test.info().outputPath('card-images.png') });
  });
}

test('image API rejects arbitrary URLs without fetching upstream', async ({ request }) => {
  const response = await request.get('/api/card-image?file=https://example.com/a.png');
  expect(response.status()).toBe(400);
  expect(response.headers()['cache-control']).toBe('no-store');
});
