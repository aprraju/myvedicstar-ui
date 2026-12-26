import { kundaliResponse, PROFILE } from '@myvedicstar/testing/kundali/backend';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { createApiClient } from './index';
import { createSectionBundle } from './section-bundle';
import type { HttpTransport } from './transport';

const BASE_URL = 'https://api.test.example/api/v1';
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const isBundle = (url: URL) => url.pathname.endsWith('/sections');

/** The synthetic Kundali backend; `bundle` replaces its answer to a combined request. */
function setup(bundle?: (url: URL) => Response | Promise<Response>) {
  const requests: URL[] = [];
  const signals: AbortSignal[] = [];
  const fetchImpl = vi.fn<typeof fetch>((input, init) => {
    const url = new URL(input as string);
    requests.push(url);
    signals.push(init!.signal!);
    return Promise.resolve(bundle && isBundle(url) ? bundle(url) : json(kundaliResponse(url)));
  });
  const { kundali } = createApiClient({
    baseUrl: BASE_URL,
    fetchImpl,
    getAccessToken: () => Promise.resolve('test-access-token'),
  });
  const paths = () =>
    requests.map((url) => url.pathname.split(PROFILE.id)[1]! + decodeURIComponent(url.search));
  return { kundali, paths, signals };
}

describe('Kundali sections asked for together', () => {
  it('go out as one request, and each caller gets its own section', async () => {
    const { kundali, paths } = setup();
    const [bala, planets, rashi, navamsa] = await Promise.all([
      kundali.bala(PROFILE.id),
      kundali.planets(PROFILE.id),
      kundali.chart(PROFILE.id, 1),
      kundali.chart(PROFILE.id, 9),
    ]);
    expect(paths()).toEqual(['/sections?include=bala,planets,charts:1,charts:9']);

    const alone = setup();
    expect(bala).toEqual(await alone.kundali.bala(PROFILE.id));
    expect(planets).toEqual(await alone.kundali.planets(PROFILE.id));
    expect(rashi).toEqual(await alone.kundali.chart(PROFILE.id, 1));
    expect(navamsa).toEqual(await alone.kundali.chart(PROFILE.id, 9));
  });

  it('do not wait for yogas, which may wait for the rule engine', async () => {
    const { kundali, paths } = setup();
    await Promise.all([kundali.bala(PROFILE.id), kundali.planets(PROFILE.id), kundali.yogas(PROFILE.id)]);
    expect(paths().sort()).toEqual(['/sections/yogas', '/sections?include=bala,planets']);
  });

  it('are not mixed between profiles', async () => {
    const { kundali, paths } = setup();
    await Promise.allSettled([
      kundali.bala(PROFILE.id),
      kundali.bala('0b8f1c52-3d6e-4a7b-9c10-2e5f7a9b1c3d'),
    ]);
    expect(paths()).toHaveLength(2);
    expect(paths()[0]).toBe('/sections/bala');
  });

  it.each([
    ['an API without the route', () => json({ status: 404 }, 404)],
    ['the request limit', () => json({ status: 429 }, 429)],
    ['a fault in the API', () => json({ status: 500 }, 500)],
    ['a lost connection', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['an answer of another shape', () => json(['unexpected'])],
    ['sections that failed', () => json({ sections: {}, failed: ['bala', 'planets'] })],
  ])('are requested alone after %s', async (_, answer) => {
    const { kundali, paths } = setup(answer);
    await Promise.all([kundali.bala(PROFILE.id), kundali.planets(PROFILE.id)]);
    expect(paths()).toEqual(['/sections?include=bala,planets', '/sections/bala', '/sections/planets']);
  });

  it('all report an error that would only happen again', async () => {
    const { kundali, paths } = setup(() => json({ status: 401 }, 401));
    const results = await Promise.allSettled([kundali.bala(PROFILE.id), kundali.planets(PROFILE.id)]);
    expect(results).toMatchObject([
      { status: 'rejected', reason: { kind: 'authentication' } },
      { status: 'rejected', reason: { kind: 'authentication' } },
    ]);
    expect(paths()).toHaveLength(1);
  });

  it('never leave a caller without an answer when a schema throws', async () => {
    const transport = { request: vi.fn(() => Promise.resolve({ sections: { a: 1, b: 2 } })) };
    const sections = createSectionBundle(transport as unknown as HttpTransport, () => '/sections');
    const broken = z.unknown().transform(() => {
      throw new Error('broken');
    });
    const ask = (section: string, schema: z.ZodType<unknown>) =>
      sections.request({ profileId: 'p', section, operation: section, path: `/${section}`, schema });
    const results = await Promise.allSettled([ask('a', broken), ask('b', z.unknown())]);
    expect(results).toMatchObject([{ status: 'rejected' }, { status: 'fulfilled', value: 2 }]);
  });

  it('are split when there are more than one request may name', async () => {
    const { kundali, paths } = setup();
    await Promise.allSettled(Array.from({ length: 21 }, (_, index) => kundali.chart(PROFILE.id, index + 1)));
    expect(paths()[0]!.split(',')).toHaveLength(20);
    expect(paths()).toContain('/sections/charts?divisional=21');
  });

  it('are not requested for a caller who has cancelled', async () => {
    const { kundali, paths } = setup(() => json({ sections: {} }));
    const controller = new AbortController();
    const cancelled = kundali.bala(PROFILE.id, { signal: controller.signal });
    const rest = [kundali.planets(PROFILE.id), kundali.bhavas(PROFILE.id)];
    controller.abort();
    await expect(cancelled).rejects.toMatchObject({ kind: 'cancelled' });
    await Promise.allSettled(rest);
    expect(paths()).toEqual(['/sections?include=planets,bhavas', '/sections/planets', '/sections/bhavas']);
  });

  it('stop only when every caller has cancelled', async () => {
    const { kundali, signals } = setup(() => new Promise<Response>(() => undefined));
    const [first, second] = [new AbortController(), new AbortController()];
    const calls = [
      kundali.bala(PROFILE.id, { signal: first.signal }),
      kundali.planets(PROFILE.id, { signal: second.signal }),
    ];
    const settled = Promise.allSettled(calls);
    await vi.waitFor(() => expect(signals).toHaveLength(1));
    first.abort();
    await expect(calls[0]).rejects.toMatchObject({ kind: 'cancelled' });
    expect(signals[0]!.aborted).toBe(false);
    second.abort();
    await settled;
    expect(signals[0]!.aborted).toBe(true);
  });
});
