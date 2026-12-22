import { type AppConfig, parseAppConfig } from '@myvedicstar/config';

import {
  requestRuntimeConfig,
  RUNTIME_CONFIG_PATH,
  takeRuntimeConfigRequest,
} from './runtime-config-request';

export class ConfigLoadError extends Error {
  constructor(readonly issues: readonly string[]) {
    super(`Invalid runtime configuration: ${issues.join('; ')}`);
    this.name = 'ConfigLoadError';
  }
}

/**
 * Loads `/config.json` from the SPA's own origin. The file is written per environment at deploy time, so one build
 * artifact is promoted unchanged from development to production. It is public: never put secrets in it.
 * Uses the request main.tsx started early when there is one; `fetchImpl` (tests) always makes its own.
 */
export async function loadRuntimeConfig(fetchImpl?: typeof fetch): Promise<AppConfig> {
  const response = await (fetchImpl
    ? requestRuntimeConfig(fetchImpl)
    : (takeRuntimeConfigRequest() ?? requestRuntimeConfig()));
  if (!response.ok) throw new ConfigLoadError([`HTTP ${response.status} loading ${RUNTIME_CONFIG_PATH}`]);

  const result = parseAppConfig(await response.json());
  if (!result.ok) throw new ConfigLoadError(result.issues);
  return result.config;
}
