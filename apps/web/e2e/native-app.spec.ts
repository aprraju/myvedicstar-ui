import type { Page } from '@playwright/test';

import { CLIENT_ID, simulateEntra } from './entra-tenant';
import { expect, test, withSavedLocation } from './fixtures';
import { REPORT, withKundaliBackend } from './kundali-backend';

/**
 * The web build as the Android app runs it: the same pages, with Capacitor's bridge present. The phone's side of the
 * bridge is simulated here; apps/mobile/smoke runs the real one on an emulator.
 */

type Call = [plugin: string, method: string, options: Record<string, unknown> | undefined];

const REDIRECT = 'myvedicstar://auth/callback';

/** Installs the simulated phone. Its storage outlives a reload, as secure storage does. */
async function installPhone(page: Page, storage = new Map<string, string>()) {
  const calls: Call[] = [];
  /** The link that started the app, when one did. */
  const launch: { url?: string } = {};
  await page.exposeFunction('__phoneCall', (...[plugin, method, options]: Call) => {
    calls.push([plugin, method, options]);
    if (method === 'getLaunchUrl') return launch.url ? launch : undefined;
    const key = String(options?.prefixedKey);
    if (method === 'internalGetItem') return { data: storage.get(key) ?? null };
    if (method === 'internalSetItem') storage.set(key, String(options?.data));
    if (method === 'internalRemoveItem') return { success: storage.delete(key) };
    if (method === 'internalGetPrefixedKeys') return { keys: [...storage.keys()] };
    if (method === 'writeFile') return { uri: `file:///cache/${String(options?.path)}` };
    return {};
  });
  await page.addInitScript(() => {
    const webFetch = window.fetch.bind(window);
    const listeners = new Map<string, Set<(data: unknown) => void>>();
    const phone = window as unknown as Record<string, unknown> & {
      __phoneCall: (plugin: string, method: string, options: unknown) => Promise<unknown>;
    };

    /** CapacitorHttp: JSON arrives parsed and binary data as base64, as on a phone. */
    const request = async (options: {
      url: string;
      method: string;
      headers: Record<string, string>;
      data?: string;
      responseType: string;
    }) => {
      const response = await webFetch(options.url, {
        method: options.method,
        headers: options.headers,
        body: options.data ?? null,
      });
      const headers = Object.fromEntries(response.headers);
      const text = await response.clone().text();
      let data: unknown = text;
      if (headers['content-type']?.includes('application/json')) data = text ? JSON.parse(text) : '';
      else if (options.responseType === 'blob' && response.ok) {
        data = btoa(String.fromCharCode(...new Uint8Array(await response.arrayBuffer())));
      }
      return { status: response.status, headers, data, url: options.url };
    };

    const promised = (names: string[]) => names.map((name) => ({ name, rtype: 'promise' }));
    const events = [{ name: 'addListener', rtype: 'callback' }, ...promised(['removeListener'])];
    phone.androidBridge = {};
    phone.Capacitor = {
      isNativePlatform: () => true,
      PluginHeaders: [
        {
          name: 'App',
          methods: [...events, ...promised(['getLaunchUrl', 'minimizeApp', 'removeAllListeners'])],
        },
        { name: 'Browser', methods: [...events, ...promised(['open', 'close', 'removeAllListeners'])] },
        { name: 'CapacitorHttp', methods: promised(['request']) },
        { name: 'FileViewer', methods: promised(['openDocumentFromLocalPath']) },
        { name: 'Filesystem', methods: promised(['rmdir', 'writeFile']) },
        {
          name: 'SecureStorage',
          methods: promised([
            'internalGetItem',
            'internalSetItem',
            'internalRemoveItem',
            'internalGetPrefixedKeys',
          ]),
        },
        { name: 'Share', methods: promised(['share']) },
        { name: 'SplashScreen', methods: promised(['hide']) },
        { name: 'SystemBars', methods: promised(['setStyle']) },
      ],
      nativePromise: async (plugin: string, method: string, options: { url: string }) => {
        if (method === 'removeAllListeners') {
          for (const key of listeners.keys()) if (key.startsWith(`${plugin}.`)) listeners.delete(key);
        }
        const recorded = await phone.__phoneCall(plugin, method, options);
        return plugin === 'CapacitorHttp' ? request(options as never) : recorded;
      },
      nativeCallback: (
        plugin: string,
        _method: string,
        { eventName }: { eventName: string },
        callback: (data: unknown) => void,
      ) => {
        const key = `${plugin}.${eventName}`;
        listeners.set(key, (listeners.get(key) ?? new Set()).add(callback));
        return Promise.resolve(key);
      },
    };
    phone.__emit = (key: string, data: unknown) => listeners.get(key)?.forEach((listener) => listener(data));
  });

  const of = (plugin: string, method: string) =>
    calls.filter(([p, m]) => p === plugin && m === method).map(([, , options]) => options ?? {});
  return {
    launch,
    storage,
    of,
    emit: (event: string, data: unknown = {}) =>
      page.evaluate(
        ([key, value]) =>
          (window as unknown as { __emit: (key: string, value: unknown) => void }).__emit(
            key as string,
            value,
          ),
        [event, data],
      ),
    /** The provider's page, opened in the phone's browser: returns its request parameters. */
    async browser(visit: number) {
      await expect.poll(() => of('Browser', 'open').length).toBe(visit);
      return new URL(String(of('Browser', 'open')[visit - 1]?.url)).searchParams;
    },
  };
}

const account = (page: Page) => page.getByRole('banner').getByRole('button', { name: 'Your account' });

test.describe('the Android and iOS app', () => {
  test.beforeEach(({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile-chromium');
    void page;
  });

  test('signs in through the phone browser, keeps tokens in secure storage and signs out', async ({
    page,
    baseURL,
  }) => {
    const phone = await installPhone(page);
    const entra = await simulateEntra(page, baseURL!, { redirectUri: REDIRECT });
    await page.goto('/');
    await page.getByRole('button', { name: 'Login / Sign Up' }).click();

    const authorize = await phone.browser(1);
    expect(authorize.get('client_id')).toBe(CLIENT_ID);
    expect(authorize.get('redirect_uri')).toBe(REDIRECT);
    expect(authorize.get('code_challenge_method')).toBe('S256');
    expect(authorize.get('scope')?.split(' ')).not.toContain('email');
    entra.authorize.push(authorize); // The simulated tenant checks PKCE and the nonce against it.
    await expect(page).toHaveURL(`${baseURL}/`); // The app itself never leaves its own pages.

    const state = authorize.get('state')!;
    await phone.emit('App.appUrlOpen', { url: 'myvedicstar://elsewhere?code=stolen&state=x' });
    await phone.emit('App.appUrlOpen', { url: `${REDIRECT}?code=auth-code-1&state=${state}` });
    await expect(page).toHaveURL(/\/calendar$/);
    await expect(page.getByRole('heading', { level: 1, name: 'September 2026' })).toBeVisible();

    // Every request to another host went through the phone.
    const requested = phone.of('CapacitorHttp', 'request').map(({ url }) => String(url));
    expect(requested.some((url) => url.endsWith('/oauth2/v2.0/token'))).toBe(true);
    expect(requested.some((url) => url.includes('/api/v1/auth/login'))).toBe(true);

    const inPage = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]));
    expect(inPage).not.toMatch(/access-1|refresh-1/);
    expect([...phone.storage.values()].join()).toContain('refresh-1');
    expect([...phone.storage.keys()].filter((key) => key.includes('request.'))).toEqual([]);

    // Reopening the app: still signed in, without the provider.
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'September 2026' })).toBeVisible();
    expect(phone.of('Browser', 'open')).toHaveLength(1);

    await account(page).click();
    await page.getByRole('dialog', { name: 'Your Account' }).getByRole('button', { name: 'Log out' }).click();
    await expect(page).toHaveURL(`${baseURL}/`);
    await expect.poll(() => phone.storage.size).toBe(0);
    expect(phone.of('Browser', 'open')).toHaveLength(1); // Signing out opens nothing.
    await page.getByRole('button', { name: 'Login / Sign Up' }).click();
    expect((await phone.browser(2)).get('prompt')).toBe('login');
  });

  test('completes sign-in when Android closed the app meanwhile, and only once', async ({
    page,
    baseURL,
  }) => {
    const phone = await installPhone(page);
    const entra = await simulateEntra(page, baseURL!, { redirectUri: REDIRECT });
    await page.goto('/');
    await page.getByRole('button', { name: 'Login / Sign Up' }).click();
    const authorize = await phone.browser(1);
    entra.authorize.push(authorize);

    phone.launch.url = `${REDIRECT}?code=auth-code-1&state=${authorize.get('state')}`;
    await page.goto('/');
    await expect(page).toHaveURL(/\/calendar$/);

    // Reopened later with the same link: the used code is not sent again.
    await page.goto('/festivals');
    await expect(account(page)).toBeVisible();
    await expect(page).toHaveURL(/\/festivals$/);
    const codes = phone
      .of('CapacitorHttp', 'request')
      .filter(({ data }) => String(data).includes('grant_type=authorization_code'));
    expect(codes).toHaveLength(1);
  });

  test('closing the sign-in page returns to the app with Try again', async ({ page, baseURL }) => {
    const phone = await installPhone(page);
    await simulateEntra(page, baseURL!, { redirectUri: REDIRECT });
    await page.goto('/');
    await page.getByRole('button', { name: 'Login / Sign Up' }).click();
    await phone.browser(1);
    await phone.emit('Browser.browserFinished');
    await expect(page.getByRole('alert')).toHaveText(
      'Sign-in was cancelled. You can try again when you are ready.',
    );
    await page.getByRole('button', { name: 'Try again' }).click();
    await phone.browser(2);
  });

  test('opens without a connection on the last Panchang, and recovers by itself', async ({
    page,
    baseURL,
  }) => {
    const phone = await installPhone(page);
    const entra = await simulateEntra(page, baseURL!, { redirectUri: REDIRECT });
    await withSavedLocation(page);
    await page.goto('/');
    await page.getByRole('button', { name: 'Login / Sign Up' }).click();
    const authorize = await phone.browser(1);
    entra.authorize.push(authorize);
    await phone.emit('App.appUrlOpen', {
      url: `${REDIRECT}?code=auth-code-1&state=${authorize.get('state')}`,
    });
    const summary = page.getByRole('heading', { name: "Today's summary" });
    await expect(summary).toBeVisible();
    await page.clock.runFor(2_000);
    const kept = () => page.evaluate(() => localStorage.getItem('mvs.query.session') ?? '');
    await expect.poll(kept).toContain('panchang');

    // The app is closed (its session storage goes with it) and opened again in flight mode.
    const elsewhere = (url: URL) => url.origin !== new URL(baseURL!).origin;
    await page.route(elsewhere, (route) => route.abort('internetdisconnected'));
    await page.addInitScript(() => {
      const state = window as unknown as { connected?: boolean };
      Object.defineProperty(navigator, 'onLine', { get: () => state.connected ?? false });
    });
    await page.evaluate(() => sessionStorage.clear());
    await page.goto('/calendar');
    await expect(page.getByText("You're offline.")).toBeVisible();
    await expect(summary).toBeVisible();
    await expect(page.getByText(/^Offline — showing saved results, updated /)).toBeVisible();

    // Nothing was kept for this page: it says so, rather than loading for ever.
    await page.locator('nav a[href^="/festivals"]').filter({ visible: true }).last().click();
    await expect(async () => {
      await page.clock.runFor(2_000);
      await expect(page.getByRole('alert')).toContainText('Check your connection', { timeout: 500 });
    }).toPass();

    await page.unroute(elsewhere);
    await page.evaluate(() => {
      (window as unknown as { connected: boolean }).connected = true;
      window.dispatchEvent(new Event('online'));
    });
    await expect(page.getByText('Coming up next')).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);
  });

  test('stays signed in without a connection, and ends only a session the provider refuses', async ({
    page,
    baseURL,
  }) => {
    const phone = await installPhone(page);
    const entra = await simulateEntra(page, baseURL!, { redirectUri: REDIRECT, accessTokenLifetime: 30 });
    await withSavedLocation(page);
    await page.goto('/');
    await page.getByRole('button', { name: 'Login / Sign Up' }).click();
    const authorize = await phone.browser(1);
    entra.authorize.push(authorize);
    const tokenEndpoint = '**/oauth2/v2.0/token';
    await phone.emit('App.appUrlOpen', {
      url: `${REDIRECT}?code=auth-code-1&state=${authorize.get('state')}`,
    });
    await expect(page).toHaveURL(/\/calendar$/);

    // Expire the stored token, then lose the connection.
    const [key, session] = [...phone.storage].find(([name]) => name.includes('session.'))!;
    const stored = JSON.parse(JSON.parse(session) as string) as Record<string, unknown>;
    phone.storage.set(key, JSON.stringify(JSON.stringify({ ...stored, expires_at: 1 })));
    await page.route(tokenEndpoint, (route) => route.abort('internetdisconnected'));
    await page.reload();
    await expect(account(page)).toBeVisible();
    expect(phone.storage.has(key)).toBe(true);

    await page.unroute(tokenEndpoint);
    await page.route(tokenEndpoint, (route) =>
      route.fulfill({ status: 400, json: { error: 'invalid_grant' } }),
    );
    await page.reload();
    await phone.browser(2);
    expect(phone.storage.has(key)).toBe(false);
  });

  test('Back closes a dialog, then goes back a page, then leaves the app', async ({ page }) => {
    const phone = await installPhone(page);
    await withSavedLocation(page);
    await page.goto('/');
    await page.getByRole('button', { name: 'Login / Sign Up' }).click(); // Mock sign-in.
    await expect(page).toHaveURL(/\/calendar$/);
    await account(page).click();
    const sheet = page.getByRole('dialog', { name: 'Your Account' });
    await expect(sheet).toBeVisible();
    await phone.emit('App.backButton', { canGoBack: true });
    await expect(sheet).toBeHidden();
    await expect(page).toHaveURL(/\/calendar$/);

    await phone.emit('App.backButton', { canGoBack: false });
    await expect.poll(() => phone.of('App', 'minimizeApp').length).toBe(1);
    expect(phone.of('SplashScreen', 'hide').length).toBeGreaterThan(0);
  });

  test('the status bar follows the chosen theme', async ({ page }) => {
    const phone = await installPhone(page);
    await page.goto('/');
    const style = () => phone.of('SystemBars', 'setStyle').at(-1)?.style;
    await expect.poll(style).toBe('LIGHT');
    await page.evaluate(() => (document.documentElement.dataset.theme = 'dark'));
    await expect.poll(style).toBe('DARK');
  });

  test('a report opens in the phone PDF viewer and its share sheet', async ({ page }) => {
    const phone = await installPhone(page);
    await withSavedLocation(page);
    await withKundaliBackend(page);
    const pdf = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x00, 0xe9, 0xff]);
    await page.route('**/api/v1/kundali/*/reports**', (route) => route.fulfill({ json: REPORT }));
    await page.route('**/api/v1/kundali/*/reports/*/download**', (route) =>
      route.fulfill({ contentType: 'application/pdf', body: pdf }),
    );
    await page.goto('/');
    await page.getByRole('button', { name: 'Login / Sign Up' }).click();
    await expect(page).toHaveURL(/\/calendar$/);
    await page.goto('/kundali?view=reports');
    await page
      .getByRole('button', { name: /^Generate/ })
      .first()
      .click();
    await page.getByRole('button', { name: 'Open PDF' }).click();
    await expect.poll(() => phone.of('FileViewer', 'openDocumentFromLocalPath')).toHaveLength(1);
    const [written] = phone.of('Filesystem', 'writeFile');
    expect(written).toMatchObject({ directory: 'CACHE', data: pdf.toString('base64') });
    expect(phone.of('FileViewer', 'openDocumentFromLocalPath')[0]).toEqual({
      path: `file:///cache/${String(written?.path)}`,
    });
    await page.getByRole('button', { name: 'Share or save' }).click();
    await expect.poll(() => phone.of('Share', 'share').length).toBe(1);
    // A web view cannot download or show a file, so the browser's ways are not offered.
    await expect(page.getByRole('link', { name: 'Download PDF' })).toHaveCount(0);
    await expect(page.locator('iframe')).toHaveCount(0);
  });
});
