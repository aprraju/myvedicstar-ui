/**
 * Writes the per-environment files into a staged copy of the build:
 *   config.json               runtime configuration (validated)
 *   staticwebapp.config.json  Azure Static Web Apps routing, caching and security headers
 *   404.html                  pre-rendered not-found document served with HTTP 404 for unknown paths
 *   <route>/index.html        the ten public pages pre-rendered as real static HTML (SEO-3A)
 *   sitemap.xml               the ten public pages
 *   robots.txt                the same policy, pointing at this deployment's sitemap
 *   llms.txt                  plain-text summary for AI crawlers
 *   panchang/, hindu-festivals/, guide/   public Panchang pages, only when PUBLIC_PAGES_DATA names their data file
 *
 *   tsx render.ts --out <staged-dist-dir> [--expect-environment production]
 *
 * PUBLIC_PAGES_DATA is the only switch for the public Panchang pages: environments/production.env sets it, and without
 * it they are off.
 *
 * Reads MVS_* variables from the process environment (see runtime-config.ts). Exits non-zero, naming every problem
 * (never echoing values), when the configuration is incomplete or invalid.
 */
import { readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

import { NOT_FOUND_FILE, renderNotFoundPage } from './not-found-page.ts';
import { prerenderPublicPages } from './prerender.ts';
import { loadPublicPages, writePublicPages } from './public-pages.ts';
import { renderRuntimeConfig } from './runtime-config.ts';
import { renderLlmsTxt, renderRobots, renderSitemap } from './sitemap.ts';
import { buildStaticWebAppConfig } from './static-web-app-config.ts';

const { values } = parseArgs({
  options: {
    out: { type: 'string' },
    'expect-environment': { type: 'string' },
    // Local debugging only: skip the ten pre-rendered pages.
    'skip-prerender': { type: 'boolean' },
  },
});
if (!values.out) {
  console.error('Usage: render.ts --out <dir> [--expect-environment <name>]');
  process.exit(2);
}

const result = renderRuntimeConfig(process.env);
if (!result.ok) {
  console.error(`Runtime configuration is invalid:\n  ${result.issues.join('\n  ')}`);
  process.exit(1);
}
const expected = values['expect-environment'];
if (expected && result.config.environment !== expected) {
  console.error(
    `MVS_ENVIRONMENT is "${result.config.environment}" but this deployment targets "${expected}".`,
  );
  process.exit(1);
}

/** The hashed stylesheet Vite emitted for a document without JavaScript (`assets/<name>-<hash>.css`). */
function findStylesheet(out: string, prefix: 'not-found' | 'public-pages'): string {
  const assets = join(out, 'assets');
  const match = readdirSync(assets).find((name) => name.startsWith(`${prefix}-`) && name.endsWith('.css'));
  if (!match) throw new Error(`No ${prefix} stylesheet in ${assets} (run npm run web:build first)`);
  return `/assets/${match}`;
}

writeFileSync(join(values.out, 'config.json'), `${JSON.stringify(result.raw, null, 2)}\n`);
// Public pages are pre-rendered here, in the same staging step as 404.html, so deploy.sh and CI need no new step.
if (!values['skip-prerender']) {
  const { files } = prerenderPublicPages(values.out, result.siteUrl);
  console.log(`  Pre-rendered     ${files.length} public pages`);
}
const publicPagesData = process.env.PUBLIC_PAGES_DATA?.trim();
const publicPages = publicPagesData
  ? loadPublicPages(publicPagesData, {
      siteUrl: result.siteUrl,
      stylesheetHref: findStylesheet(values.out, 'public-pages'),
      now: new Date(),
    })
  : [];
writePublicPages(values.out, publicPages);
console.log(`  Public Panchang  ${publicPages.length ? `${publicPages.length} pages` : 'off'}`);
writeFileSync(join(values.out, 'sitemap.xml'), renderSitemap(result.siteUrl, publicPages));
writeFileSync(join(values.out, 'robots.txt'), renderRobots(result.siteUrl));
writeFileSync(join(values.out, 'llms.txt'), renderLlmsTxt(result.siteUrl, publicPages));
writeFileSync(
  join(values.out, NOT_FOUND_FILE),
  renderNotFoundPage({ stylesheetHref: findStylesheet(values.out, 'not-found') }),
);
writeFileSync(
  join(values.out, 'staticwebapp.config.json'),
  `${JSON.stringify(buildStaticWebAppConfig(result.config), null, 2)}\n`,
);

const { config } = result;
console.log(`Rendered ${config.environment} configuration for ${result.siteUrl}`);
console.log(`  API            ${config.apiBaseUrl}`);
console.log(`  Sign-in        ${config.auth.mode}`);
console.log(
  `  Telemetry      ${config.telemetry.enabled ? `on (sample ${config.telemetry.sampleRate})` : 'off'}`,
);
const flags = Object.entries(config.featureFlags).filter(([, on]) => on);
console.log(`  Feature flags  ${flags.map(([name]) => name).join(', ') || 'none'}`);
