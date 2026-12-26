import { describe, expect, it } from 'vitest';

import { GATED_PATH_PREFIXES, GATED_PATHS } from '../../../../apps/web/src/shared/routing/served-routes.ts';
import { publicPagesFixture as data } from './public-pages.fixture.ts';
import { renderPublicPages, renewalWarning } from './public-pages.ts';
import { renderLlmsTxt, renderSitemap } from './sitemap.ts';

const site = 'https://www.myvedicstar.com';
// 20:00 on January 1 in Austin, already January 2 in Chennai.
const options = {
  siteUrl: site,
  stylesheetHref: '/assets/public-pages-abc.css',
  now: new Date('2027-01-02T02:00:00Z'),
};
const pages = renderPublicPages(data, options);
const page = (path: string) => {
  const found = pages.find((candidate) => candidate.path === path);
  if (!found) throw new Error(`No page ${path}`);
  return found.html;
};

describe('public Panchang pages', () => {
  it('puts the values of the day in the HTML, in local time', () => {
    const html = page('/panchang/austin/2027-01-02/');
    expect(html).toContain('<h1>Panchang for Saturday, January 2, 2027 in Austin, United States</h1>');
    expect(html).toContain('Rahu Kalam is from 10:30 AM to 12:00 PM.');
    expect(html).toContain('Central Standard Time (America/Chicago)');
    // Seconds are cut, not rounded, and a time on another day carries its date.
    expect(html).toContain('<td>7:05 AM</td>');
    expect(html).toContain('12:15 AM (Jan 9)');
  });

  it('shows each city its own today', () => {
    expect(page('/panchang/austin/')).toContain('Panchang for Friday, January 1, 2027');
    expect(page('/panchang/chennai/')).toContain('Panchang for Saturday, January 2, 2027');
  });

  it('publishes the dates around today, not the whole data file', () => {
    const template = data.cities[0]!.days[0]!;
    const days = Array.from({ length: 200 }, (_, index) => ({
      ...template,
      date: new Date(Date.UTC(2026, 9, 1 + index)).toISOString().slice(0, 10),
    }));
    const long = { ...data, cities: data.cities.map((city) => ({ ...city, days })) };
    const dates = renderPublicPages(long, options)
      .map(({ path }) => /^\/panchang\/austin\/(.+)\/$/.exec(path)?.[1])
      .filter(Boolean);
    expect([dates[0], dates.at(-1)]).toEqual(['2026-12-02', '2027-03-02']);
  });

  it('warns in good time before the data ends', () => {
    expect(renewalWarning(data, options.now)).toContain('2027-01-03');
    expect(renewalWarning(data, new Date('2026-10-01T00:00:00Z'))).toBeUndefined();
  });

  it('credits GeoNames on every page', () => {
    for (const { html } of pages) expect(html).toContain('https://www.geonames.org');
  });

  it('refuses to publish when the data does not reach today', () => {
    expect(() => renderPublicPages(data, { ...options, now: new Date('2027-02-01T00:00:00Z') })).toThrow(
      /no Panchang for austin on 2027-01-31/,
    );
  });

  it('refuses to publish a monthly list with a date missing', () => {
    const cities = data.cities.map((city) => ({
      ...city,
      festivals: city.festivals.filter(
        (entry) => !(entry.key === 'Purnima' && entry.date.startsWith('2027-05')),
      ),
    }));
    expect(() => renderPublicPages({ ...data, cities }, options)).toThrow(
      /Purnima: a date is missing for austin/,
    );
  });

  it('gives a festival its date in every city', () => {
    const html = page('/hindu-festivals/2027/diwali/');
    expect(html).toContain('Thursday, October 28, 2027 or Friday, October 29, 2027');
    expect(html).toContain('href="/panchang/chennai/"');
  });

  it('runs no script, calls no API and escapes the data', () => {
    for (const { path, html } of pages) {
      expect(html.match(/<script\b[^>]*>/g), path).toEqual(['<script type="application/ld+json">']);
      expect(html, path).not.toMatch(/\son[a-z]+=|style=|\/api\/|<Ashtami>/i);
    }
    expect(page('/panchang/austin/')).toContain('Krishna &lt;Ashtami&gt;');
  });

  it('has one heading, a canonical link, valid structured data and a usable title and description', () => {
    for (const { path, html, title, description } of pages) {
      expect(html.match(/<h1>/g), path).toHaveLength(1);
      expect(html).toContain(`<link rel="canonical" href="${site}${path}" />`);
      const json = /ld\+json">(.*?)<\/script>/.exec(html)?.[1] ?? '';
      const graph = (JSON.parse(json) as { '@graph': { '@type': string }[] })['@graph'];
      expect(graph.map((entity) => entity['@type'])).toEqual(['WebPage', 'BreadcrumbList']);
      expect(title.length, title).toBeLessThanOrEqual(65);
      expect(description.length, description).toBeLessThanOrEqual(165);
    }
    expect(new Set(pages.map(({ title }) => title)).size).toBe(pages.length);
  });

  it('links only to pages that exist and never sits on an app route', () => {
    const known = new Set(pages.map(({ path }) => path));
    for (const { path, html } of pages) {
      expect((GATED_PATHS as readonly string[]).includes(path.replace(/\/$/, '')), path).toBe(false);
      expect(
        GATED_PATH_PREFIXES.some((prefix) => path.startsWith(prefix)),
        path,
      ).toBe(false);
      for (const [, href] of html.matchAll(/<a [^>]*href="(\/(?:panchang|hindu-festivals|guide)[^"]*)"/g))
        expect(known.has(href ?? ''), `${path} links to ${href}`).toBe(true);
    }
  });
});

describe('sitemap.xml and llms.txt with the public Panchang pages', () => {
  it('lists every page in the sitemap, and all but the dated ones in llms.txt', () => {
    const sitemap = renderSitemap(site, pages);
    const llms = renderLlmsTxt(site, pages);
    for (const { path } of pages) expect(sitemap).toContain(`<loc>${site}${path}</loc>`);
    expect(llms).toContain(`(${site}/panchang/austin/)`);
    expect(llms).not.toContain('/panchang/austin/2027-01-01/');
    expect(llms).toMatch(/personal Panchang .* require a free\s+account/);
    expect(llms).not.toContain("Today's Panchang, the calendar");
  });
});
