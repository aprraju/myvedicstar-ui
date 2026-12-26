/// <reference types="vitest/config" />
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

import basicSsl from '@vitejs/plugin-basic-ssl';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin, type Rolldown } from 'vite';

import { buildContentSecurityPolicy, buildSecurityHeaders } from './security/headers.ts';
import { ROUTE_MODULE_SOURCES, routeModulesFor } from './src/app/router/route-module-sources.ts';
import {
  APP_ONLY_PATHS,
  GATED_PATH_PREFIXES,
  GATED_PATHS,
  PUBLIC_PAGE_PATHS,
} from './src/shared/routing/served-routes.ts';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string;
};

/**
 * Extra stylesheet entry, built to its own hashed file under /assets/ so the deployment can link it from the
 * pre-rendered 404.html and the public Panchang pages, which load no JavaScript and cannot rely on a chunk's stylesheet.
 */
const DOCUMENT_STYLESHEETS = ['not-found.css', 'public-pages.css'];

/** Local API origin used by preview/E2E. Must match public/config.json; E2E fixtures answer it, nothing real runs. */
const LOCAL_API_ORIGIN = 'http://localhost:5275';
/**
 * Dev server proxy targets (developer machine only; never part of a build). Override when the backends run elsewhere:
 * `MVS_DEV_API_ORIGIN=http://localhost:5000 npm run web:dev`.
 */
const DEV_API_ORIGIN = process.env.MVS_DEV_API_ORIGIN ?? 'http://localhost:5289';
const DEV_DAY_API_ORIGIN = process.env.MVS_DEV_DAY_API_ORIGIN ?? 'http://localhost:5275';
const DEV_AUTH_API_ORIGIN = process.env.MVS_DEV_AUTH_API_ORIGIN ?? DEV_API_ORIGIN;
/**
 * Simulated Entra External ID authority used only by the E2E sign-in test (e2e/entra-pkce.spec.ts); Playwright answers
 * every request to it, nothing real lives there. Must match E2E_AUTHORITY in that spec.
 */
const E2E_AUTHORITY_ORIGIN = 'https://myvedicstar-e2e.ciamlogin.com';

/**
 * Development only: Vite injects the React Fast Refresh preamble and every stylesheet as inline <script>/<style>
 * elements. A random nonce per dev-server start, stamped on those elements by Vite (`html.cspNonce`) and allowed by the
 * dev CSP, keeps the policy free of 'unsafe-inline'. Production builds contain no inline code and use no nonce.
 */
const DEV_CSP_NONCE = randomBytes(16).toString('base64');

/**
 * Locally trusted dev certificate made with mkcert (`.certs/`, gitignored — see docs/security/entra-setup.md). When it is
 * present the dev server uses it, so the browser shows a normal padlock for https://localhost:5173; otherwise a
 * self-signed certificate is generated (encrypted, but the browser says "Not secure").
 */
const DEV_CERT = new URL('./.certs/localhost.pem', import.meta.url);
const DEV_CERT_KEY = new URL('./.certs/localhost-key.pem', import.meta.url);
const hasTrustedDevCert = existsSync(DEV_CERT) && existsSync(DEV_CERT_KEY);

/**
 * Dev server only:
 * - serves `infrastructure/web/config/config.<mode>.json` as `/config.json` when it exists
 *   (`npm run web:dev` → mode `development` → config.development.json; `vite --mode local` → public/config.json);
 * - sends the same Content-Security-Policy as production, derived from that config (API and identity authority
 *   origins), plus the dev-only HMR WebSocket (wss) and per-start nonce.
 * Builds are unaffected: deployments write the environment's config.json next to index.html.
 */
function environmentConfig(mode: string): Plugin {
  const file = new URL(`../../infrastructure/web/config/config.${mode}.json`, import.meta.url);
  const configFile = existsSync(file) ? file : new URL('./public/config.json', import.meta.url);
  const readConfig = () => readJson(configFile);
  return {
    name: 'myvedicstar:environment-config',
    apply: 'serve',
    configureServer(server) {
      const port = server.config.server.port ?? 5173;
      const nonce = `'nonce-${DEV_CSP_NONCE}'`;
      // Rebuilt per request so edits to the environment config (e.g. the authority) apply without a restart.
      server.middlewares.use((_req, res, next) => {
        const csp = buildContentSecurityPolicy({
          connectSrc: [...configOrigins(readConfig()), `wss://localhost:${port}`],
          scriptSrc: [nonce],
          styleSrc: [nonce],
          upgradeInsecureRequests: false,
        });
        res.setHeader('Content-Security-Policy', csp);
        next();
      });
      if (!existsSync(file)) return;
      server.config.logger.info(`  runtime config: infrastructure/web/config/config.${mode}.json`);
      server.middlewares.use('/config.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        res.end(readFileSync(file, 'utf8'));
      });
    },
  };
}

/**
 * Chunks every signed-in start-up needs that Vite only reaches through a dynamic import, so it would not preload them:
 * the identity client (`createAuthClient` imports it once /config.json says sign-in is configured). Listing them as
 * module preloads in the shell lets the browser fetch them with the entry script instead of after it has run and
 * /config.json has arrived. The prerender copies the shell's module preloads into every pre-rendered page.
 */
const STARTUP_DYNAMIC_MODULES = ['/src/shared/auth/oidc-auth-client.ts'];

function preloadStartupChunks(): Plugin {
  return {
    name: 'myvedicstar:preload-startup-chunks',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(_html, { bundle }) {
        if (!bundle) return [];
        const chunks = Object.values(bundle).filter(
          (output) =>
            output.type === 'chunk' &&
            STARTUP_DYNAMIC_MODULES.some((module) => output.facadeModuleId?.endsWith(module)),
        );
        if (chunks.length !== STARTUP_DYNAMIC_MODULES.length)
          throw new Error(`Start-up chunks not found in the bundle: ${STARTUP_DYNAMIC_MODULES.join(', ')}`);
        return chunks.map((chunk) => ({
          tag: 'link',
          attrs: { rel: 'modulepreload', crossorigin: true, href: `/${chunk.fileName}` },
          injectTo: 'head' as const,
        }));
      },
    },
  };
}

/**
 * Page-chunk preload script. Gated pages are all served the same shell (`/index.html`), so the HTML cannot name the
 * current page's chunks; the entry only requests them once it starts evaluating (`early-route-request.ts`). This build
 * step emits a tiny classic script, `/assets/route-preload-<hash>.js`, holding a URL → chunk map built from
 * `ROUTE_MODULE_SOURCES`, and links it from the shell with `async`. It runs as soon as it arrives (in parallel with the
 * entry download) and adds `modulepreload` / stylesheet `preload` links (all `crossorigin`, like the links Vite's own preload helper adds,
 * so the browser reuses them) for the current URL's page chunks, so a refresh
 * downloads them alongside the entry. External file, not inline: the CSP forbids inline scripts.
 */
function preloadPageChunks(): Plugin {
  /** Written by generateBundle (order `pre`: before Vite writes index.html), read by transformIndexHtml. */
  let scriptFile: string | undefined;
  return {
    name: 'myvedicstar:preload-page-chunks',
    apply: 'build',
    generateBundle: {
      order: 'pre',
      handler(_options, bundle) {
        const chunks = Object.values(bundle).filter(
          (output): output is Rolldown.OutputChunk => output.type === 'chunk',
        );
        const byFile = new Map(chunks.map((chunk) => [chunk.fileName, chunk]));
        const closure = (start: Rolldown.OutputChunk, into: Set<string>) => {
          const visit = (chunk: Rolldown.OutputChunk) => {
            if (into.has(chunk.fileName)) return;
            into.add(chunk.fileName);
            for (const css of chunk.viteMetadata?.importedCss ?? []) into.add(css);
            for (const file of chunk.imports) {
              const next = byFile.get(file);
              if (next) visit(next);
            }
          };
          visit(start);
          return into;
        };
        const entry = chunks.find((chunk) => chunk.isEntry && chunk.facadeModuleId?.endsWith('/index.html'));
        if (!entry) throw new Error('Entry chunk not found');
        const shell = closure(entry, new Set());
        const moduleFiles = Object.fromEntries(
          Object.entries(ROUTE_MODULE_SOURCES).map(([name, source]) => {
            // A page module also imported statically by another page (festivals, by the calendar) has no chunk of its
            // own: it lives in a shared chunk, so look for the chunk that contains it.
            const id = `/apps/web/${source}`;
            const chunk =
              chunks.find((candidate) => candidate.facadeModuleId?.endsWith(id)) ??
              chunks.find((candidate) => candidate.moduleIds.some((moduleId) => moduleId.endsWith(id)));
            if (!chunk) throw new Error(`Page module ${source} (${name}) is not a chunk of the build`);
            return [name, [...closure(chunk, new Set())].filter((file) => !shell.has(file))];
          }),
        );
        const filesFor = (path: string) => [
          ...new Set(routeModulesFor(path).flatMap((name) => moduleFiles[name] ?? [])),
        ];
        const map: Record<string, string[]> = {};
        for (const path of [...PUBLIC_PAGE_PATHS, ...GATED_PATHS, ...APP_ONLY_PATHS]) {
          const files = filesFor(path);
          if (files.length > 0) map[path] = files;
        }
        for (const prefix of GATED_PATH_PREFIXES) map[`${prefix}*`] = filesFor(`${prefix}x`);
        const source = `(function(){var m=${JSON.stringify(map)};var p=location.pathname.replace(/\\/+$/,"")||"/";var f=m[p];if(!f){for(var k in m){if(k.slice(-1)==="*"&&p.indexOf(k.slice(0,-1))===0){f=m[k];break}}}if(!f)return;for(var i=0;i<f.length;i++){var l=document.createElement("link");if(/\\.css$/.test(f[i])){l.rel="preload";l.as="style"}else{l.rel="modulepreload"}l.crossOrigin="";l.href="/"+f[i];document.head.appendChild(l)}})();\n`;
        scriptFile = this.getFileName(this.emitFile({ type: 'asset', name: 'route-preload.js', source }));
      },
    },
    transformIndexHtml: {
      order: 'post',
      handler() {
        if (!scriptFile) throw new Error('The page-chunk preload script was not generated before index.html');
        return [{ tag: 'script', attrs: { async: true, src: `/${scriptFile}` }, injectTo: 'head-prepend' }];
      },
    },
  };
}

function readJson(file: URL): Record<string, unknown> {
  return JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
}

/** Origins the SPA calls for a runtime config: the API and, when sign-in is configured, the identity authority. */
function configOrigins(raw: Record<string, unknown>): string[] {
  const config = raw as { apiBaseUrl?: string; auth?: { authority?: string } };
  return [config.apiBaseUrl, config.auth?.authority].flatMap((url) => {
    try {
      return url ? [new URL(url).origin] : [];
    } catch {
      return []; // unfilled placeholder: startup validation reports it
    }
  });
}

export default defineConfig(({ mode, command, isPreview }) => ({
  plugins: [
    react(),
    environmentConfig(mode),
    preloadStartupChunks(),
    preloadPageChunks(),
    // Dev server over HTTPS (https://localhost:5173), so sign-in redirects, secure cookies and Web Crypto behave as in
    // production: the trusted mkcert certificate when present, otherwise a self-signed one. Preview/E2E stay on
    // http://localhost:4173.
    ...(command === 'serve' && !isPreview && !hasTrustedDevCert
      ? [basicSsl({ name: 'myvedicstar-dev', domains: ['localhost'] })]
      : []),
  ],
  ...(command === 'serve' ? { html: { cspNonce: DEV_CSP_NONCE } } : {}),
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_ID__: JSON.stringify(process.env.BUILD_ID ?? 'local'),
  },
  build: {
    target: 'es2022',
    sourcemap: 'hidden',
    // Never inline assets as data: URIs into JS/CSS; keeps CSP simple and caching effective.
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    rolldownOptions: {
      input: {
        // The SPA document (Vite's default single entry) plus the 404 stylesheet, which is hashed to
        // /assets/not-found-<hash>.css so 404.html can link it without loading any JavaScript.
        index: 'index.html',
        'not-found': 'src/styles/not-found.css',
        'public-pages': 'src/styles/public-pages.css',
      },
      output: {
        // Those documents link their file directly; keep a readable prefix so the deploy script can find it.
        assetFileNames: (asset) => {
          const sheet = DOCUMENT_STYLESHEETS.find((file) => asset.names?.some((name) => name.endsWith(file)));
          return `assets/${sheet ? sheet.replace('.css', '') : '[name]'}-[hash][extname]`;
        },
        codeSplitting: {
          groups: [
            // Zod and src/zod-config.ts share one chunk so jitless mode is on before any chunk can create a schema;
            // otherwise Zod's caught `new Function` probe is reported as a CSP (no `unsafe-eval`) violation.
            { name: 'zod', test: /[\\/]node_modules[\\/]zod[\\/]|[\\/]src[\\/]zod-config\.ts$/ },
          ],
        },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    // Dev server only: `vite preview` would otherwise inherit server.https, but preview/E2E must stay on HTTP.
    ...(command === 'serve' && !isPreview && hasTrustedDevCert
      ? { https: { cert: readFileSync(DEV_CERT), key: readFileSync(DEV_CERT_KEY) } }
      : {}),
    // The page is https://localhost:5173 but the Star API is http://localhost:5289, whose development CORS list allows
    // only http origins. Proxying /api keeps API calls same-origin (no CORS, no mixed content) without changing the
    // backend; config.development.json therefore uses apiBaseUrl https://localhost:5173/api/v1.
    proxy: {
      // Sign-in completion and user profile. Listed first to support an explicit separate-auth target override.
      // It does not answer CORS preflights, so the browser must call it same-origin. `secure: false` only skips
      // verifying its local ASP.NET development certificate, on the dev server.
      '/api/v1/auth': { target: DEV_AUTH_API_ORIGIN, changeOrigin: true, secure: false },
      '^/api/v1/(panchang|traditions|festivals|muhurta|locations)(/|[?]|$)': {
        target: DEV_DAY_API_ORIGIN,
        changeOrigin: true,
      },
      '/api': { target: DEV_API_ORIGIN, changeOrigin: true },
    },
  },
  preview: {
    port: 4173,
    strictPort: true,
    // Production security headers, so E2E tests fail on any CSP violation.
    headers: buildSecurityHeaders({
      connectSrc: [LOCAL_API_ORIGIN, E2E_AUTHORITY_ORIGIN],
      hsts: false,
      upgradeInsecureRequests: false,
    }),
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: { modules: { classNameStrategy: 'non-scoped' } },
    restoreMocks: true,
    // Page tests load lazy route chunks and run axe scans; when every workspace's tests run in parallel (npm test at
    // the root) they can exceed the 5 s default. Passing assertions still complete immediately.
    testTimeout: 20_000,
  },
}));
