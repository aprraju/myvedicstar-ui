/**
 * Runs the packaged app on an Android emulator or a phone with USB debugging, against the browser tests' fixtures
 * served from this computer. Covers what a browser cannot: the real web view, the phone's HTTP stack, secure storage,
 * links into the app, the Back button and the share sheet. Saves a screenshot of every page in smoke/output.
 *
 *   MOBILE_ENVIRONMENT=test npm run build:app -w @myvedicstar/mobile -- android
 *   (cd apps/mobile/android && ./gradlew :app:assembleDebug)
 *   npm run smoke:android -w @myvedicstar/mobile
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve } from 'node:path';

import { kundaliViewIds } from '@myvedicstar/kundali-model/views';
import { kundaliResponse, PROFILE, PROFILE_DETAIL } from '@myvedicstar/testing/kundali/backend';
import { _android as android, type AndroidDevice, expect, type Page } from '@playwright/test';

import { apiResponse, SAVED_LOCATION } from '../../web/e2e/api-responses';
import { REPORT } from '../../web/e2e/kundali-backend';

const APP_ID = 'com.myvedicstar.app';
const APK = resolve(import.meta.dirname, '../android/app/build/outputs/apk/debug/app-debug.apk');
const OUTPUT = resolve(import.meta.dirname, 'output');
/** The app's `localhost:5275` API (apps/web/public/config.json); the emulator reaches it as 10.0.2.2. */
const API_PORT = 5275;
const PAGES = [
  '/calendar',
  '/festivals',
  '/good-time',
  '/settings',
  '/profile',
  '/help',
  '/about',
  '/contact',
];

const userAgents = new Set<string>();

function serveFixtures() {
  const pdf = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF');
  const respond = (url: URL) => {
    const { pathname } = url;
    if (/\/vedic-profiles\/[0-9a-f-]+$/.test(pathname)) return { json: PROFILE_DETAIL };
    if (pathname.endsWith('/vedic-profiles')) return { json: [PROFILE] };
    if (/\/kundali\/[^/]+\/reports/.test(pathname)) return { json: REPORT };
    if (pathname.includes('/kundali/')) return { json: kundaliResponse(url) };
    return apiResponse(url);
  };
  return createServer((request, response) => {
    userAgents.add(request.headers['user-agent'] ?? '');
    const url = new URL(request.url ?? '/', 'http://localhost');
    if (url.pathname.endsWith('/download')) {
      return response.writeHead(200, { 'Content-Type': 'application/pdf' }).end(pdf);
    }
    const { status = 200, json, body }: { status?: number; json?: unknown; body?: string } = respond(url);
    return response
      .writeHead(status, { 'Content-Type': 'application/json' })
      .end(body ?? JSON.stringify(json));
  }).listen(API_PORT);
}

const failures: string[] = [];

/** Runs one check. A failure is recorded and the next check still runs, so one run shows everything that is wrong. */
async function step(name: string, run: () => Promise<void>) {
  const started = Date.now();
  try {
    await run();
    console.log(`✔ ${name} (${Date.now() - started} ms)`);
  } catch (error) {
    failures.push(name);
    console.log(`✘ ${name}\n${(error instanceof Error ? error.message : String(error)).slice(0, 1500)}`);
  }
}

const shell = async (device: AndroidDevice, command: string) => (await device.shell(command)).toString();

/** The page shows a heading and never scrolls sideways. */
async function checkPage(device: AndroidDevice, page: Page, name: string) {
  await expect(page.getByRole('heading').first()).toBeVisible();
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
  const { content, width } = await page.evaluate(() => ({
    content: document.documentElement.scrollWidth,
    width: window.innerWidth,
  }));
  assert.ok(content <= width, `${name} scrolls sideways: ${content} > ${width}`);
  await device.screenshot({ path: resolve(OUTPUT, `${name}.png`) });
}

async function run(device: AndroidDevice) {
  await shell(device, `pm uninstall ${APP_ID}`);
  await device.installApk(readFileSync(APK));
  await shell(device, 'logcat -c');
  // Android's own permission dialog cannot be answered from the web view. Granting it is the reader's "Allow".
  await shell(device, `pm grant ${APP_ID} android.permission.ACCESS_COARSE_LOCATION`);
  await shell(device, `pm grant ${APP_ID} android.permission.ACCESS_FINE_LOCATION`);
  await shell(device, 'cmd location set-location-enabled true');
  await shell(device, `am start -W -n ${APP_ID}/.MainActivity`);
  const page = await (await device.webView({ pkg: APP_ID })).page();
  page.setDefaultTimeout(30_000);
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (/Content Security Policy|Refused to/i.test(message.text())) problems.push(message.text());
  });
  const open = (path: string) =>
    page.evaluate((target) => {
      window.location.assign(target);
    }, path);

  await step('finds the place through the phone location', async () => {
    const read = () => {
      execFileSync('adb', ['emu', 'geo', 'fix', '-97.74', '30.27']);
      return page.evaluate(
        () =>
          new Promise<string>((done) => {
            navigator.geolocation.getCurrentPosition(
              ({ coords }) => done(`${coords.latitude.toFixed(2)},${coords.longitude.toFixed(2)}`),
              ({ code, message }) => done(`error ${code}: ${message}`),
              // An emulator has GPS only. The app asks for the coarser network position, which it does not have.
              { enableHighAccuracy: true, timeout: 10_000, maximumAge: 600_000 },
            );
          }),
      );
    };
    await expect.poll(read, { timeout: 40_000 }).toBe('30.27,-97.74');
  });

  await step('starts on the public home page', async () => {
    await page.evaluate(
      (place) => localStorage.setItem('mvs.location.selected', JSON.stringify(place)),
      SAVED_LOCATION,
    );
    await open('/');
    await checkPage(device, page, 'home');
  });

  await step('keeps the header clear of the status bar', async () => {
    const top = await page.getByRole('banner').getByRole('link').first().boundingBox();
    const statusBar = await page.evaluate(() => {
      const probe = document.createElement('div');
      probe.style.setProperty('padding-top', 'env(safe-area-inset-top)');
      document.body.append(probe);
      const height = parseFloat(getComputedStyle(probe).paddingTop);
      probe.remove();
      return height;
    });
    // Newer web views draw behind the status bar and report its height; for older ones Capacitor moves the page below it.
    const outside = await page.evaluate(() => window.screen.height - window.innerHeight);
    assert.ok(
      statusBar + outside >= 20,
      `the page is under the status bar (inset ${statusBar}, outside ${outside})`,
    );
    assert.ok(top && top.y >= statusBar, `header at ${top?.y}, status bar ${statusBar}`);
  });

  await step('signs in and loads the API through the phone', async () => {
    await page.getByRole('button', { name: 'Login / Sign Up' }).click();
    await expect(page).toHaveURL(/\/calendar$/);
    await expect(page.getByRole('button', { name: 'Change location: Austin, Texas' })).toBeVisible();
    await expect(page.getByRole('heading', { name: "Today's summary" })).toBeVisible();
    assert.ok(
      [...userAgents].every((agent) => !agent.includes('Chrome/')),
      `the web view called the API itself: ${[...userAgents].join()}`,
    );
  });

  for (const path of PAGES) {
    await step(`shows ${path}`, async () => {
      await open(path);
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await checkPage(device, page, path.slice(1));
    });
  }
  for (const view of kundaliViewIds) {
    await step(`shows Kundali ${view}`, async () => {
      await open(`/kundali?view=${view}`);
      await expect(page).toHaveURL(new RegExp(`view=${view}`));
      await checkPage(device, page, `kundali-${view}`);
    });
  }

  await step('opens the share sheet for a report', async () => {
    await page
      .getByRole('button', { name: /^Generate/ })
      .first()
      .click();
    await page.getByRole('button', { name: 'Share or save' }).click();
    await expect
      .poll(() => shell(device, 'dumpsys activity activities'), { timeout: 20_000 })
      .toMatch(/ChooserActivity|\.chooser/i);
    await device.screenshot({ path: resolve(OUTPUT, 'share-sheet.png') });
    await shell(device, 'input keyevent KEYCODE_BACK');
  });

  await step('goes back a page with the Back button', async () => {
    await open('/calendar');
    await expect(page).toHaveURL(/\/calendar$/);
    await shell(device, 'input keyevent KEYCODE_BACK');
    await expect(page).toHaveURL(/view=reports/);
  });

  await step('stores secrets encrypted', async () => {
    const value = await page.evaluate(async () => {
      type NativePromise = (plugin: string, method: string, options: object) => Promise<{ data: string }>;
      const { nativePromise } = (window as unknown as { Capacitor: { nativePromise: NativePromise } })
        .Capacitor;
      const entry = { prefixedKey: 'smoke', sync: false };
      await nativePromise('SecureStorage', 'internalSetItem', { ...entry, data: 'smoke-secret', access: 0 });
      return (await nativePromise('SecureStorage', 'internalGetItem', entry)).data;
    });
    const files = await shell(device, `run-as ${APP_ID} sh -c 'cat no_backup/*'`);
    assert.equal(value, 'smoke-secret');
    assert.ok(files.includes('"data"'), `the encrypted store was not found: ${files.slice(0, 200)}`);
    assert.ok(!files.includes('smoke-secret'), 'the value is stored in the clear');
  });

  await step('comes back from the sign-in link', async () => {
    await shell(
      device,
      `am start -a android.intent.action.VIEW -d 'myvedicstar://auth/callback?error=access_denied'`,
    );
    await expect(page).toHaveURL(/\/auth\/callback|\/calendar/);
  });

  await step('follows the dark theme', async () => {
    await shell(device, 'cmd uimode night yes');
    await open('/calendar');
    await checkPage(device, page, 'calendar-dark');
    await shell(device, 'cmd uimode night no');
  });

  await step('works without a connection and recovers by itself', async () => {
    const connection = async (state: 'enable' | 'disable') => {
      await shell(device, `svc wifi ${state}`);
      await shell(device, `svc data ${state}`);
    };
    const offline = page.getByText("You're offline.");
    await open('/calendar');
    await expect(page.getByRole('heading', { name: "Today's summary" })).toBeVisible();
    await expect(offline).toHaveCount(0);
    await connection('disable');
    try {
      await expect(offline).toBeVisible();
      // No page load here: the test sign-in ends with one, which clears the saved Panchang. native-app.spec.ts
      // covers opening the app again without a connection.
      await expect(page.getByText(/^Offline — showing saved results/)).toBeVisible();
      await expect(page.getByRole('heading', { name: "Today's summary" })).toBeVisible();
      await checkPage(device, page, 'offline-calendar');
      await page.locator('nav a[href^="/festivals"]').filter({ visible: true }).last().click();
      await expect(page.getByRole('alert')).toContainText('Check your connection');
      await checkPage(device, page, 'offline-festivals');
    } finally {
      await connection('enable');
    }
    await expect(offline).toHaveCount(0, { timeout: 60_000 });
    await expect(page.getByRole('alert')).toHaveCount(0);
  });

  await step('has no page errors or blocked resources', () => {
    assert.deepEqual(problems, []);
    return Promise.resolve();
  });
}

const server = serveFixtures();
mkdirSync(OUTPUT, { recursive: true });
const [device] = await android.devices();
if (!device) throw new Error('No Android emulator or phone is connected (adb devices).');
try {
  await run(device);
  if (failures.length > 0) {
    await device.screenshot({ path: resolve(OUTPUT, 'failure.png') });
    console.error(
      (await shell(device, 'logcat -d -t 200 Capacitor:V chromium:V AndroidRuntime:E *:S')).slice(-8000),
    );
    console.error(`Failed: ${failures.join(' · ')}`);
    process.exitCode = 1;
  }
} finally {
  await device.close();
  server.close();
}
// The adb connection keeps Node running.
process.exit();
