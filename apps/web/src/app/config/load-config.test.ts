import { describe, expect, it, vi } from 'vitest';

import { ConfigLoadError, loadRuntimeConfig } from './load-config';
import { startRuntimeConfigRequest } from './runtime-config-request';

const respond = (body: unknown, status = 200) =>
  vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(body), { status }));

describe('loadRuntimeConfig', () => {
  it('loads and validates /config.json without caching', async () => {
    const fetchImpl = respond({ environment: 'production', apiBaseUrl: 'https://api.example.com' });
    const config = await loadRuntimeConfig(fetchImpl);
    expect(config.apiBaseUrl).toBe('https://api.example.com');
    expect(fetchImpl).toHaveBeenCalledWith('/config.json', expect.objectContaining({ cache: 'no-store' }));
  });

  it('rejects invalid configuration', async () => {
    await expect(
      loadRuntimeConfig(respond({ environment: 'production', apiBaseUrl: 'http://x.example' })),
    ).rejects.toBeInstanceOf(ConfigLoadError);
  });

  it('rejects a missing config file', async () => {
    await expect(loadRuntimeConfig(respond({}, 404))).rejects.toBeInstanceOf(ConfigLoadError);
  });

  it('uses the request started early by main.tsx once, then fetches afresh', async () => {
    const body = JSON.stringify({ environment: 'production', apiBaseUrl: 'https://api.example.com' });
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => new Response(body, { status: 200 }));
    startRuntimeConfigRequest();
    startRuntimeConfigRequest();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy).toHaveBeenCalledWith('/config.json', expect.objectContaining({ cache: 'no-store' }));
    expect((await loadRuntimeConfig()).apiBaseUrl).toBe('https://api.example.com');
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    await loadRuntimeConfig();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});
