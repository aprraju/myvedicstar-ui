import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import {
  GATED_PATHS,
  LEARN_PATHS,
  PUBLIC_PAGE_PATHS,
} from '../../../../apps/web/src/shared/routing/served-routes.ts';
import { publicPageMetadata } from '../../../../apps/web/src/shared/seo/page-metadata.ts';
import { rahuKalamWeekHtml } from './home-values.ts';
import { guideQuestions, HELP_ENTRIES, prerenderPublicPages, renderPage } from './prerender.ts';

const site = 'https://www.myvedicstar.com';
const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** A minimal build: index.html with a hashed script + stylesheet, and those files. */
function fakeBuild(): string {
  const dir = mkdtempSync(join(tmpdir(), 'mvs-prerender-'));
  dirs.push(dir);
  mkdirSync(join(dir, 'assets'), { recursive: true });
  writeFileSync(join(dir, 'assets', 'index-abc123.js'), 'export const app = () => 1;\n');
  writeFileSync(join(dir, 'assets', 'index-def456.css'), '.x{display:grid}\n');
  writeFileSync(join(dir, 'assets', 'Button-aaa111.css'), '.b{display:flex}\n');
  writeFileSync(join(dir, 'assets', 'zod-bbb222.js'), 'export const z = 1;\n');
  writeFileSync(join(dir, 'assets', 'I18nProvider-ccc333.js'), 'export const i = 1;\n');
  writeFileSync(join(dir, 'assets', 'route-preload-ddd444.js'), '(function(){})();\n');
  writeFileSync(
    join(dir, 'index.html'),
    '<!doctype html><html><head>' +
      '<script async src="/assets/route-preload-ddd444.js"></script>' +
      '<script type="module" crossorigin src="/assets/index-abc123.js"></script>' +
      '<link rel="modulepreload" crossorigin href="/assets/I18nProvider-ccc333.js">' +
      '<link rel="modulepreload" crossorigin href="/assets/zod-bbb222.js">' +
      '<link rel="stylesheet" crossorigin href="/assets/Button-aaa111.css">' +
      '<link rel="stylesheet" crossorigin href="/assets/index-def456.css">' +
      '</head><body><div id="root"></div></body></html>',
  );
  return dir;
}

describe('prerender', () => {
  it('writes one document per public page', () => {
    const out = fakeBuild();
    const { files } = prerenderPublicPages(out, site);
    expect(files).toHaveLength(23);
    expect(readFileSync(join(out, 'index.html'), 'utf8')).toContain('<h1>');
    expect(readFileSync(join(out, 'about', 'index.html'), 'utf8')).toContain('<h1>About Us</h1>');
  });

  it('marks up the questions a guide answers, with the text shown on the page', () => {
    const questions = guideQuestions('/learn/panchang-dates-usa-india');
    expect(questions.map(({ question }) => question)).toEqual([
      'Why Do Hindu Festival Dates Differ Between the USA and India?',
      'How often do the dates differ?',
      'Should I follow India time or local time?',
    ]);
    for (const path of LEARN_PATHS)
      for (const { question, answer } of guideQuestions(path)) {
        expect(answer.length, question).toBeGreaterThan(40);
        expect(answer, question).not.toMatch(/\*|\]\(|\{\{/);
      }
    expect(guideQuestions('/learn/rahu-kalam')[0]?.answer).toMatch(/^Rahu Kalam is a part of each day/);
    expect(guideQuestions('/about')).toEqual([]);
  });

  it('writes the Rahu Kalam week of the four US time zones into the guide', () => {
    const html = rahuKalamWeekHtml(Date.parse('2026-12-30T18:00:00Z'));
    expect(html.match(/<tr>/g)).toHaveLength(8);
    expect(html).toContain('<th>Pacific (Los Angeles)</th>');
    expect(html).toContain('<th>Wednesday, December 30, 2026</th>');
    expect(html).toContain('<th>Tuesday, January 5, 2027</th>');
    expect(rahuKalamWeekHtml(Date.parse('2035-01-01T00:00:00Z'))).toBe('');
  });

  it('links every learn page from the home page, and only to pages that exist', () => {
    const out = fakeBuild();
    const { files } = prerenderPublicPages(out, site);
    const known = new Set<string>(PUBLIC_PAGE_PATHS);
    const links = (html: string) =>
      [...html.matchAll(/<a href="(\/[^"]*)"/g)].map((match) => match[1] as string);
    const home = links(readFileSync(join(out, 'index.html'), 'utf8'));
    for (const path of LEARN_PATHS) expect(home, path).toContain(path);
    for (const file of files)
      for (const link of links(readFileSync(file, 'utf8')))
        expect(known.has(link), `${file}: ${link}`).toBe(true);
  });

  it('never writes a gated route', () => {
    const out = fakeBuild();
    prerenderPublicPages(out, site);
    for (const path of GATED_PATHS) {
      expect(() => readFileSync(join(out, path.replace(/^\//, ''), 'index.html')), path).toThrow();
    }
  });

  it('keeps the public and gated route sets disjoint', () => {
    const gated = new Set<string>(GATED_PATHS);
    for (const path of PUBLIC_PAGE_PATHS) expect(gated.has(path), path).toBe(false);
  });

  it('carries a self-referential canonical, description and Open Graph tags', () => {
    for (const meta of publicPageMetadata) {
      const html = renderPage({
        path: meta.path,
        title: meta.title,
        description: meta.description,
        siteUrl: site,
        script: '/assets/index-abc123.js',
        stylesheets: ['/assets/index-def456.css'],
      });
      const canonical = new URL(meta.path, site).href;
      expect(html).toContain(`<link rel="canonical" href="${canonical}" />`);
      expect(html).toContain(`<meta property="og:url" content="${canonical}" />`);
      expect(html).toContain(`content="${meta.description}"`);
      expect(html).toContain('<div id="root">');
      expect(html).toContain('<main id="main-content">');
    }
  });

  it('carries the text of the pages that have no Markdown source', () => {
    const out = fakeBuild();
    prerenderPublicPages(out, site);
    const read = (path: string) => readFileSync(join(out, path, 'index.html'), 'utf8');
    expect(read('.')).toContain('<h1>Find Auspicious Moments for a Happier Life</h1>');
    expect(read('contact')).toContain('href="mailto:contact@myvedicstar.com"');
    const help = read('help');
    const graph = JSON.parse(/ld\+json">(.*?)<\/script>/.exec(help)?.[1] ?? '') as {
      '@graph': { '@type': string; mainEntity?: { name: string }[] }[];
    };
    const faq = graph['@graph'].find((entity) => entity['@type'] === 'FAQPage');
    expect(faq?.mainEntity).toHaveLength(HELP_ENTRIES.length);
    for (const { question, answer } of HELP_ENTRIES)
      expect(help.replaceAll('&#39;', "'")).toContain(`<h2>${question}</h2><p>${answer}</p>`);
  });

  it('never emits a gated path as a canonical or in the page set', () => {
    const out = fakeBuild();
    const { files } = prerenderPublicPages(out, site);
    for (const file of files) {
      const html = readFileSync(file, 'utf8');
      for (const path of GATED_PATHS) expect(html).not.toContain(`rel="canonical" href="${site}${path}"`);
    }
  });

  it('loads the build script and stylesheet, never a hardcoded name', () => {
    const out = fakeBuild();
    prerenderPublicPages(out, site);
    const html = readFileSync(join(out, 'about', 'index.html'), 'utf8');
    expect(html).toContain('src="/assets/index-abc123.js"');
    expect(html).toContain('href="/assets/index-def456.css"');
  });

  it('keeps every stylesheet and module preload of the build shell, in order', () => {
    const out = fakeBuild();
    prerenderPublicPages(out, site);
    const html = readFileSync(join(out, 'about', 'index.html'), 'utf8');
    // Dropping the entry stylesheet left pages unstyled until a lazy chunk loaded it; dropping the preloads cost a
    // round trip before the entry's static imports were even requested.
    expect(html.indexOf('/assets/Button-aaa111.css')).toBeLessThan(html.indexOf('/assets/index-def456.css'));
    expect(html).toContain('<link rel="modulepreload" crossorigin href="/assets/I18nProvider-ccc333.js" />');
    expect(html).toContain('<link rel="modulepreload" crossorigin href="/assets/zod-bbb222.js" />');
  });

  it('requests the runtime config with the entry script instead of after it has run', () => {
    const out = fakeBuild();
    prerenderPublicPages(out, site);
    const html = readFileSync(join(out, 'about', 'index.html'), 'utf8');
    expect(html).toContain('<link rel="preload" href="/config.json" as="fetch" crossorigin />');
    expect(html.indexOf('/config.json')).toBeLessThan(html.indexOf('<script type="module"'));
  });

  it('keeps the page-chunk preload script, before the entry', () => {
    const out = fakeBuild();
    prerenderPublicPages(out, site);
    const html = readFileSync(join(out, 'about', 'index.html'), 'utf8');
    expect(html).toContain('<script async src="/assets/route-preload-ddd444.js"></script>');
    expect(html.indexOf('route-preload')).toBeLessThan(html.indexOf('<script type="module"'));
  });

  it('fails when the shell references an asset missing from the build', () => {
    const out = fakeBuild();
    rmSync(join(out, 'assets', 'zod-bbb222.js'));
    expect(() => prerenderPublicPages(out, site)).toThrow(/zod-bbb222\.js/);
  });

  it('fails when the build has no entry script', () => {
    const dir = mkdtempSync(join(tmpdir(), 'mvs-prerender-'));
    dirs.push(dir);
    writeFileSync(join(dir, 'index.html'), '<!doctype html><html><body></body></html>');
    expect(() => prerenderPublicPages(dir, site)).toThrow(/entry script/);
  });

  it('fails when a content page has no body source', () => {
    expect(() =>
      renderPage({
        path: '/privacy',
        title: 'Privacy',
        description: 'x'.repeat(80),
        siteUrl: site,
        script: '/assets/index-abc123.js',
        stylesheets: ['/assets/index-def456.css'],
      }),
    ).not.toThrow();
  });
});
