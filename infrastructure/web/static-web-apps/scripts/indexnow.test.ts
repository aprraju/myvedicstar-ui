import { describe, expect, it, vi } from 'vitest';

import { CITY_PATHS } from '../../../../apps/web/src/shared/routing/served-routes.ts';
import { changedUrls, INDEXNOW_KEY, submit } from './indexnow.ts';
import { renderSitemap } from './sitemap.ts';

const site = 'https://www.myvedicstar.com';
const day = (date: string) => renderSitemap(site, Date.parse(`${date}T12:00:00Z`));

describe('IndexNow', () => {
  it('finds only the home and city pages on the next day, and nothing on the same day', () => {
    expect(changedUrls(day('2026-12-26'), day('2026-12-27'))).toEqual(
      ['/', ...CITY_PATHS].map((path) => `${site}${path}`),
    );
    expect(changedUrls(day('2026-12-26'), day('2026-12-26'))).toEqual([]);
  });

  it('finds every page when the live sitemap had no dates yet', () => {
    expect(
      changedUrls(day('2026-12-26').replace(/<lastmod>.*?<\/lastmod>/g, ''), day('2026-12-26')),
    ).toHaveLength(31);
  });

  it('sends nothing when the live sitemap could not be read', () => {
    expect(changedUrls('', day('2026-12-26'))).toEqual([]);
  });

  it('sends the key, its address and the changed pages', async () => {
    const request = vi.fn(() => Promise.resolve(new Response(null, { status: 202 })));
    await submit(site, [`${site}/`], request);
    const [url, init] = request.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.indexnow.org/indexnow');
    expect(INDEXNOW_KEY).toMatch(/^[0-9a-f]{32}$/);
    expect(JSON.parse(init.body as string)).toEqual({
      host: 'www.myvedicstar.com',
      key: INDEXNOW_KEY,
      keyLocation: `${site}/${INDEXNOW_KEY}.txt`,
      urlList: [`${site}/`],
    });
  });

  it('reports a refusal', async () => {
    await expect(
      submit(site, [`${site}/`], () => Promise.resolve(new Response(null, { status: 403 }))),
    ).rejects.toThrow('HTTP 403');
  });
});
