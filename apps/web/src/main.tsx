// Starts the /config.json request before the rest of the app is evaluated; everything at start-up waits for it.
import './app/config/early-config-request';
// Starts downloading the current page's chunks too, instead of after the config, identity client and first render.
import './app/router/early-route-request';
// Configures Zod before any schema is created (CSP, no `unsafe-eval`); bundled into the Zod chunk by vite.config.ts.
import './zod-config';
import './styles/global.css';

import { bootstrap } from './app/bootstrap';

const container = document.getElementById('root');
if (container) void bootstrap(container);
