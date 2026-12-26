/**
 * Pre-renders the public content pages into real static HTML at build time (SEO-3A, design:
 * docs/design/ssg-static-pages.md).
 *
 * Why: the SPA ships one 1.4 KB shell for every URL, so a crawler that does not run JavaScript sees no content. Each
 * public page now gets `<path>/index.html` carrying its head contract (title, description, canonical, OG tags) and the
 * page's text inside `#root`.
 *
 * The markup inside `#root` is scaffolding, not hydration input: `bootstrap` uses `createRoot`, which discards it and
 * draws a fresh tree, so no mismatch is possible. Never switch these routes to `hydrateRoot`.
 *
 * Everything is data-driven: paths come from `served-routes.ts`, copy from the page-metadata registry, and the script
 * and stylesheet hashes from the build's own `index.html`. Nothing is hardcoded, so a changed chunk name cannot produce
 * a page that never hydrates.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { parseMarkdown } from '../../../../apps/web/src/features/content/markdown-parser.ts';
import { HOME_CITIES } from '../../../../apps/web/src/features/home/cities.ts';
import { CONTACT_EMAIL } from '../../../../apps/web/src/shared/contact-email.ts';
import {
  cityPath,
  LEARN_PAGES,
  PUBLIC_PAGE_PATHS,
} from '../../../../apps/web/src/shared/routing/served-routes.ts';
import { publicPageMetadata } from '../../../../apps/web/src/shared/seo/page-metadata.ts';
import { en } from '../../../../packages/localization/src/catalogs/en.ts';
import { homeValuesHtml, rahuKalamWeekHtml } from './home-values.ts';

const SITE_NAME = 'My Vedic Star';
/** The name written as one word (see StructuredData.tsx). */
const ALTERNATE_NAME = 'MyVedicStar';
const CONTENT_DIR = 'apps/web/src/content';

/**
 * Route → Markdown file under `content/`. Mirrors the keys in `features/content/documents.ts`, which cannot be
 * imported here: it uses `?raw` imports that only the bundler understands.
 */
const CONTENT_SOURCES: Record<string, string> = {
  '/about': 'about-us.md',
  '/how-it-works': 'how-it-works.md',
  '/privacy': 'privacy-policy.md',
  '/terms': 'terms-of-use.md',
  '/disclaimer': 'disclaimer.md',
  '/cookies': 'cookie-policy.md',
  '/accessibility': 'accessibility.md',
};
for (const [path, file] of Object.entries(CONTENT_SOURCES)) CONTENT_SOURCES[path] = `pages/${file}`;
for (const [path, file] of Object.entries(LEARN_PAGES)) CONTENT_SOURCES[path] = `learn/${file}`;

/** Questions of the help page, in page order (features/help shows the same catalog entries). */
export const HELP_ENTRIES = [
  { question: en.pages.help.rahuQ, answer: en.pages.help.rahuA },
  { question: en.pages.help.localQ, answer: en.pages.help.localA },
  { question: en.pages.help.datesQ, answer: en.pages.help.datesA },
  { question: en.pages.help.tithiQ, answer: en.pages.help.tithiA },
  { question: en.pages.help.starQ, answer: en.pages.help.starA },
  { question: en.pages.help.locationQ, answer: en.pages.help.locationA },
  { question: en.pages.help.traditionQ, answer: en.pages.help.traditionA },
  { question: en.pages.help.timesQ, answer: en.pages.help.timesA },
  { question: en.pages.help.cautionQ, answer: en.pages.help.cautionA },
];

/**
 * Pages with no Markdown source. Their text comes from the catalog the app itself shows, so the HTML and the app say the
 * same thing.
 */
const CATALOG_BODIES: Record<string, (description: string, now: number) => PageBody> = {
  '/': (description, now) => ({
    h1: en.home.heroTitle,
    html: [
      `<p>${escapeHtml(en.home.heroBody)}</p>`,
      `<p>${escapeHtml(description)}</p>`,
      `<ul>${Object.values(en.home.heroPoints)
        .map((point) => `<li>${escapeHtml(point)}</li>`)
        .join('')}</ul>`,
      `<h2>${escapeHtml(en.home.featuresTitle)}</h2>`,
      ...Object.values(en.home.features).map(
        (feature) => `<h3>${escapeHtml(feature.title)}</h3><p>${escapeHtml(feature.body)}</p>`,
      ),
      homeValuesHtml(now),
      `<h2>${escapeHtml(en.footer.links.learn)}</h2><ul>${publicPageMetadata
        .filter(({ path }) => path in LEARN_PAGES)
        .map(({ path, title }) => `<li><a href="${path}">${escapeHtml(title)}</a></li>`)
        .join('')}</ul>`,
    ].join('\n        '),
  }),
  '/help': (description) => ({
    h1: '',
    html: [
      `<p>${escapeHtml(description)}</p>`,
      ...HELP_ENTRIES.map(
        ({ question, answer }) => `<h2>${escapeHtml(question)}</h2><p>${escapeHtml(answer)}</p>`,
      ),
    ].join('\n        '),
  }),
  '/contact': (description) => ({
    h1: '',
    html: `<p>${escapeHtml(description)}</p>
        <p>Email: <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a></p>`,
  }),
};

/** The questions a guide answers: each heading that asks one, with the text below it as the answer. */
export function guideQuestions(path: string): { question: string; answer: string }[] {
  if (!(path in LEARN_PAGES)) return [];
  const plain = (text: string) => text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*+/g, '');
  const questions: { question: string; answer: string }[] = [];
  let open = false;
  for (const block of parseMarkdown(
    readFileSync(join(CONTENT_DIR, CONTENT_SOURCES[path] as string), 'utf8'),
  )) {
    if (block.type === 'heading') {
      open = block.text.endsWith('?');
      if (open) questions.push({ question: block.text, answer: '' });
    } else if (open && block.type !== 'insert') {
      const last = questions.at(-1);
      const text = plain(block.type === 'list' ? block.items.join('; ') : block.text);
      if (last) last.answer = `${last.answer} ${text}`.trim();
    }
  }
  return questions;
}

for (const { id, name } of HOME_CITIES)
  CATALOG_BODIES[cityPath(id)] = (_description, now) => ({
    h1: en.pages.city.heading.replace('{city}', name),
    html: [
      `<p>${escapeHtml(en.pages.city.intro.replace('{city}', name))}</p>`,
      homeValuesHtml(now, id),
      `<h2>${escapeHtml(en.pages.city.others)}</h2><ul>${HOME_CITIES.filter((other) => other.id !== id)
        .map((other) => `<li><a href="${cityPath(other.id)}">${escapeHtml(other.name)}</a></li>`)
        .join('')}</ul>`,
      `<p><a href="/learn">${escapeHtml(en.footer.links.learn)}</a></p>`,
    ].join('\n        '),
  });

class PrerenderError extends Error {}

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/** `**bold**` / `*italic*` / `[text](/path)` → tags; the text itself is always escaped first. */
function inline(text: string): string {
  return escapeHtml(text)
    .replace(/\[([^\]]+)\]\((\/[^)\s]*)\)/g, '<a href="$2">$1</a>')
    .split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g)
    .map((part) => {
      if (part.startsWith('**') && part.endsWith('**')) return `<strong>${part.slice(2, -2)}</strong>`;
      if (part.startsWith('*') && part.endsWith('*') && part.length > 2)
        return `<em>${part.slice(1, -1)}</em>`;
      return part;
    })
    .join('');
}

interface PageBody {
  h1: string;
  html: string;
}

/** Body markup for one route: the Markdown document when one exists, otherwise the registry description as a lead. */
function pageBody(path: string, description: string, now: number): PageBody {
  const file = CONTENT_SOURCES[path];
  if (!file) {
    const body = CATALOG_BODIES[path];
    if (!body) throw new PrerenderError(`No body source for public page ${path}`);
    return body(description, now);
  }

  const sourcePath = join(CONTENT_DIR, file);
  if (!existsSync(sourcePath)) throw new PrerenderError(`Missing Markdown source ${sourcePath} for ${path}`);

  const blocks = parseMarkdown(readFileSync(sourcePath, 'utf8'));
  const heading = blocks.find((block) => block.type === 'heading' && block.level === 1);
  const h1 = heading && heading.type === 'heading' ? heading.text : '';
  if (!h1) throw new PrerenderError(`${sourcePath} has no level-1 heading to use as the page H1`);

  const html = blocks
    .filter((block) => !(block.type === 'heading' && block.level === 1))
    .map((block) => {
      if (block.type === 'heading') {
        const tag = `h${block.level}`;
        return `<${tag}>${inline(block.text)}</${tag}>`;
      }
      if (block.type === 'insert') {
        if (block.name !== 'rahu-kalam-week')
          throw new PrerenderError(`${sourcePath}: unknown {{${block.name}}}`);
        return rahuKalamWeekHtml(now);
      }
      if (block.type === 'list') {
        return `<ul>${block.items.map((item) => `<li>${inline(item)}</li>`).join('')}</ul>`;
      }
      return `<p>${inline(block.text)}</p>`;
    })
    .join('\n        ');

  return { h1, html };
}

interface BuildAssets {
  script: string;
  /** Every stylesheet the shell links, in document order (shared chunks first, then the entry's own). */
  stylesheets: string[];
  /** The entry's static imports, so the browser fetches them in parallel with the entry instead of after parsing it. */
  modulePreloads: string[];
  /** Classic `async` scripts of the shell (the page-chunk preload script), loaded before the entry. */
  asyncScripts: string[];
}

/**
 * The build's own entry script, stylesheets and module preloads, read from the emitted `index.html` — never hardcoded.
 * Every one of them is carried over: dropping a stylesheet leaves the page unstyled until a lazy chunk happens to load
 * it (and Vite's preload helper then delays that chunk until the stylesheet has loaded), and dropping the module
 * preloads turns the entry's static imports into a second network round trip.
 */
function readBuildAssets(dist: string): BuildAssets {
  const indexPath = join(dist, 'index.html');
  if (!existsSync(indexPath))
    throw new PrerenderError(`No build at ${indexPath} (run npm run web:build first)`);
  const indexHtml = readFileSync(indexPath, 'utf8');

  // Attribute order is not guaranteed (Vite emits cross|src vs src|crossorigin), so match the src attribute itself.
  // The entry is the module script; the shell also has a classic async script (page-chunk preload).
  const scriptMatch = /<script\b(?=[^>]*\btype="module")[^>]*\bsrc="(\/assets\/[^"]+\.js)"[^>]*>/.exec(
    indexHtml,
  );
  if (!scriptMatch?.[1])
    throw new PrerenderError('index.html does not load a hashed entry script from /assets/');

  const linkHrefs = (rel: string, extension: string) =>
    [
      ...indexHtml.matchAll(
        new RegExp(
          `<link\\b(?=[^>]*\\brel="${rel}")[^>]*\\bhref="(\\/assets\\/[^"]+\\${extension})"[^>]*>`,
          'g',
        ),
      ),
    ].flatMap((match) => (match[1] ? [match[1]] : []));
  const stylesheets = linkHrefs('stylesheet', '.css');
  if (stylesheets.length === 0)
    throw new PrerenderError('index.html does not link a hashed stylesheet from /assets/');
  const modulePreloads = linkHrefs('modulepreload', '.js');
  const asyncScripts = [
    ...indexHtml.matchAll(
      /<script\b(?=[^>]*\basync\b)(?![^>]*\btype="module")[^>]*\bsrc="(\/assets\/[^"]+\.js)"[^>]*>/g,
    ),
  ].flatMap((match) => (match[1] ? [match[1]] : []));
  for (const asset of [scriptMatch[1], ...stylesheets, ...modulePreloads, ...asyncScripts]) {
    if (!existsSync(join(dist, asset.replace(/^\//, ''))))
      throw new PrerenderError(`index.html references ${asset}, which is not in the build`);
  }
  return { script: scriptMatch[1], stylesheets, modulePreloads, asyncScripts };
}

/**
 * JSON-LD for one page: Organization + WebSite on the homepage (the same entities the SPA writes there), and a WebPage
 * elsewhere describing the page itself. Serialised once as a plain `application/ld+json` block.
 */
function pageStructuredData(options: {
  path: string;
  title: string;
  description: string;
  canonical: string;
  siteUrl: string;
}): string {
  const { path, title, description, canonical, siteUrl } = options;
  const origin = siteUrl.replace(/\/+$/, '');
  const questions = path === '/help' ? HELP_ENTRIES : guideQuestions(path);
  const graph =
    path === '/'
      ? [
          {
            '@type': 'Organization',
            '@id': `${origin}/#organization`,
            name: SITE_NAME,
            alternateName: ALTERNATE_NAME,
            url: `${origin}/`,
            logo: `${origin}/favicon.svg`,
          },
          {
            '@type': 'WebSite',
            '@id': `${origin}/#website`,
            name: SITE_NAME,
            alternateName: ALTERNATE_NAME,
            url: `${origin}/`,
            inLanguage: 'en',
            publisher: { '@id': `${origin}/#organization` },
            description,
          },
        ]
      : [
          {
            '@type': 'WebPage',
            '@id': `${canonical}#webpage`,
            url: canonical,
            name: `${title} · ${SITE_NAME}`,
            description,
            inLanguage: 'en',
            isPartOf: { '@id': `${origin}/#website` },
            breadcrumb: { '@id': `${canonical}#breadcrumb` },
          },
          {
            '@type': 'BreadcrumbList',
            '@id': `${canonical}#breadcrumb`,
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
              { '@type': 'ListItem', position: 2, name: title, item: canonical },
            ],
          },
          ...(questions.length > 0
            ? [
                {
                  '@type': 'FAQPage',
                  '@id': `${canonical}#faq`,
                  mainEntity: questions.map(({ question, answer }) => ({
                    '@type': 'Question',
                    name: question,
                    acceptedAnswer: { '@type': 'Answer', text: answer },
                  })),
                },
              ]
            : []),
        ];
  // '<' must not appear raw inside a <script> block.
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
}

/** One prerendered document. Pure: same inputs, same bytes. */
export function renderPage(options: {
  path: string;
  title: string;
  description: string;
  siteUrl: string;
  script: string;
  stylesheets: readonly string[];
  modulePreloads?: readonly string[];
  asyncScripts?: readonly string[];
  /** The instant whose Panchang the home page holds. */
  now?: number;
}): string {
  const {
    path,
    title,
    description,
    siteUrl,
    script,
    stylesheets,
    modulePreloads = [],
    asyncScripts = [],
    now = Date.now(),
  } = options;
  const canonical = new URL(path, siteUrl).href;
  const body = pageBody(path, description, now);
  const h1 = body.h1 || title;
  const structuredData = pageStructuredData({ path, title, description, canonical, siteUrl });
  return `<!doctype html>
<html lang="en" dir="ltr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>${escapeHtml(title)} · ${SITE_NAME}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <link rel="canonical" href="${escapeHtml(canonical)}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="${SITE_NAME}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:url" content="${escapeHtml(canonical)}" />
    <meta property="og:image" content="${escapeHtml(new URL('/og-image.jpg', siteUrl).href)}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="color-scheme" content="light dark" />
    <meta name="theme-color" content="#FBFAF7" media="(prefers-color-scheme: light)" />
    <meta name="theme-color" content="#13151A" media="(prefers-color-scheme: dark)" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="preload" href="/config.json" as="fetch" crossorigin />
${asyncScripts.map((src) => `    <script async src="${escapeHtml(src)}"></script>\n`).join('')}${stylesheets.map((href) => `    <link rel="stylesheet" href="${escapeHtml(href)}" />\n`).join('')}    <script type="application/ld+json">${structuredData}</script>
    <script type="module" crossorigin src="${escapeHtml(script)}"></script>
${modulePreloads.map((href) => `    <link rel="modulepreload" crossorigin href="${escapeHtml(href)}" />\n`).join('')}  </head>
  <body>
    <noscript>My Vedic Star needs JavaScript to show your Panchang.</noscript>
    <div id="root">
      <main id="main-content">
        <h1>${escapeHtml(h1)}</h1>
        ${body.html}
      </main>
    </div>
  </body>
</html>
`;
}

export interface PrerenderResult {
  /** Absolute file paths written. */
  files: string[];
}

/**
 * Writes `<path>/index.html` for every public page into `out`. Fails loudly rather than skipping: a public page with no
 * metadata or no body source is a build error, not a silently missing page.
 */
export function prerenderPublicPages(out: string, siteUrl: string): PrerenderResult {
  const assets = readBuildAssets(out);

  // The build's own index.html is the source of the script/stylesheet tags. Read it before writing anything, so a
  // re-run over an already pre-rendered tree cannot read a page as the shell.

  const publicPaths = new Set<string>(PUBLIC_PAGE_PATHS);
  const files: string[] = [];
  for (const meta of publicPageMetadata) {
    if (!publicPaths.has(meta.path))
      throw new PrerenderError(`${meta.path} has metadata but is not a public route`);
    const html = renderPage({
      path: meta.path,
      title: meta.title,
      description: meta.description,
      siteUrl,
      script: assets.script,
      stylesheets: assets.stylesheets,
      modulePreloads: assets.modulePreloads,
      asyncScripts: assets.asyncScripts,
    });
    // '/' writes to index.html; every other route to <path>/index.html.
    const target =
      meta.path === '/' ? join(out, 'index.html') : join(out, meta.path.replace(/^\//, ''), 'index.html');
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, html);
    files.push(target);
  }

  const missing = PUBLIC_PAGE_PATHS.filter((path) => !publicPageMetadata.some((meta) => meta.path === path));
  if (missing.length) throw new PrerenderError(`Public routes with no page metadata: ${missing.join(', ')}`);
  return { files };
}
