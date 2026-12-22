import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { installGlobalErrorHandlers } from '../shared/errors/global-error-handlers';
import { createServices } from '../shared/services/services';
import { App } from './App';
import { ConfigErrorScreen } from './config/ConfigErrorScreen';
import { loadRuntimeConfig } from './config/load-config';

/**
 * Loads runtime configuration, creates app services and renders. If configuration is missing or invalid the app
 * renders a friendly error instead of starting half-configured.
 */
export async function bootstrap(container: HTMLElement): Promise<void> {
  const root = createRoot(container);
  try {
    const config = await loadRuntimeConfig();
    preconnect(config.apiBaseUrl);
    const services = createServices(config);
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
}

/**
 * Opens the connection (DNS, TCP, TLS) to the API gateway while the identity client and page chunks load, so the first
 * API requests do not pay for it. `crossorigin` (anonymous): API requests are sent without credentials, and the browser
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
