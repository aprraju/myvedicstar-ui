import { entraIssuer } from '@myvedicstar/config';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { installGlobalErrorHandlers } from '../shared/errors/global-error-handlers';
import { isNativeApp } from '../shared/native/platform';
import { createServices } from '../shared/services/services';
import { App } from './App';
import { ConfigErrorScreen } from './config/ConfigErrorScreen';
import { loadRuntimeConfig } from './config/load-config';

/**
 * Loads runtime configuration, creates app services and renders. If configuration is missing or invalid the app
 * renders a friendly error instead of starting half-configured. The Android and iOS apps package this same build and
 * add their platform services first.
 */
export async function bootstrap(container: HTMLElement): Promise<void> {
  const root = createRoot(container);
  const native = isNativeApp() ? (await import('../shared/native/native-app')).startNativeApp() : undefined;
  try {
    const config = await loadRuntimeConfig();
    preconnect(config.apiBaseUrl);
    if (config.auth.mode === 'entra-external-id') preconnect(entraIssuer(config.auth));
    else if (config.auth.mode === 'oidc') preconnect(config.auth.authority);
    const services = createServices(config, native?.services);
    installGlobalErrorHandlers(services.telemetry);
    root.render(
      <StrictMode>
        <App services={services} />
      </StrictMode>,
    );
  } catch (error) {
    console.error('My Vedic Star failed to start', error);
    root.render(<ConfigErrorScreen />);
  }
  native?.ready();
}

/**
 * Opens the connection (DNS, TCP, TLS) to the API gateway or the sign-in service while the identity client and page
 * chunks load, so the first requests do not pay for it. `crossorigin` (anonymous): API requests are sent without credentials, and the browser
 * only reuses a preconnected socket for requests of the same credentials mode.
 */
function preconnect(url: string): void {
  try {
    const origin = new URL(url).origin;
    if (origin === window.location.origin) return;
    const link = document.createElement('link');
    link.rel = 'preconnect';
    link.href = origin;
    link.crossOrigin = 'anonymous';
    document.head.append(link);
  } catch {
    // Invalid URLs are rejected by config validation before this point.
  }
}
