import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Capacitor, CapacitorHttp, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';

import { replacePage } from '../auth/page-navigation';
import { routes } from '../routing/paths';
import type { ServiceOverrides } from '../services/services';
import { createNativeFetch } from './native-fetch';
import { nativeFiles } from './native-files';
import { createNativeSignInHost, launchCallbackPath, signInCallbackPath } from './native-sign-in';

interface NativeApp {
  services: ServiceOverrides;
  /** Call once something is on screen: reveals the page. */
  ready(): void;
}

/**
 * The only code that differs between the website and the Android and iOS apps, which package the same web build. It
 * replaces what a browser provides and an app does not: requests to other hosts, the sign-in browser, secure token
 * storage, opening files, the Back button and the colour of the system bars. Everything on screen is the web app.
 */
export function startNativeApp(): NativeApp {
  window.fetch = createNativeFetch(window.fetch.bind(window), (options) => CapacitorHttp.request(options));
  void App.addListener('backButton', ({ canGoBack }) => goBack(canGoBack));
  void App.addListener('appUrlOpen', ({ url }) => {
    const callback = signInCallbackPath(url);
    if (!callback) return;
    void Browser.close().catch(() => undefined); // iOS keeps its browser sheet open; Android has closed it already.
    replacePage(callback);
  });
  void continueSignIn();
  followTheme();

  return {
    services: {
      platform: Capacitor.getPlatform(),
      signInHost: createNativeSignInHost(),
      files: nativeFiles,
      offlineStorage: window.localStorage,
    },
    ready: () => requestAnimationFrame(() => void SplashScreen.hide()),
  };
}

/** Completes a sign-in whose link had to start the app again. */
async function continueSignIn(): Promise<void> {
  if (window.location.pathname === routes.authCallback) return;
  const launch = await App.getLaunchUrl();
  const callback = launch ? await launchCallbackPath(launch.url) : null;
  if (callback) replacePage(callback);
}

/** Android's Back: closes an open dialog first, then goes back a page, then leaves the app as Home does. */
function goBack(canGoBack: boolean): void {
  const dialog = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
  if (dialog) {
    if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close();
  } else if (canGoBack) {
    window.history.back();
  } else {
    void App.minimizeApp();
  }
}

/** Keeps the status and navigation bar icons readable on the page's theme (data-theme, else the phone's setting). */
function followTheme(): void {
  const dark = window.matchMedia('(prefers-color-scheme: dark)');
  const apply = () => {
    const chosen = document.documentElement.dataset.theme;
    const isDark = chosen ? chosen === 'dark' : dark.matches;
    void SystemBars.setStyle({ style: isDark ? SystemBarsStyle.Dark : SystemBarsStyle.Light });
  };
  new MutationObserver(apply).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  dark.addEventListener('change', apply);
  apply();
}
