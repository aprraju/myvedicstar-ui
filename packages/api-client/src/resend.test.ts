import { fixtures } from '@myvedicstar/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { createApiClient, createHttpTransport } from './index';

const answer = () =>
  new Response(JSON.stringify(fixtures.panchang.austinTelugu), {
    headers: { 'Content-Type': 'application/json' },
  });

/** Each entry is what one attempt does; `stuck` never answers, but stops when it is cancelled. */
function setup(
  ...attempts: ('stuck' | 'refused later' | 'slow' | 'fails later' | 'refused' | 'fails' | 'answers')[]
) {
  const signals: AbortSignal[] = [];
  const fetchImpl = vi.fn<typeof fetch>((_, init) => {
    const signal = init!.signal!;
    const attempt = attempts[signals.push(signal) - 1];
    if (attempt === 'answers') return Promise.resolve(answer());
    if (attempt === 'slow') return new Promise((resolve) => setTimeout(() => resolve(answer()), 6_000));
    if (attempt === 'fails later') {
      return new Promise((_resolve, reject) => setTimeout(() => reject(new TypeError('Lost')), 6_000));
    }
    if (attempt === 'refused later') {
      return new Promise((resolve) => setTimeout(() => resolve(new Response(null, { status: 422 })), 5_000));
    }
    if (attempt === 'refused') return Promise.resolve(new Response(null, { status: 429 }));
    if (attempt === 'fails') return Promise.reject(new TypeError('Failed to fetch'));
    return new Promise((_resolve, reject) =>
      signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError'))),
    );
  });
  const client = createApiClient({
    baseUrl: 'https://api.test.example/api/v1',
    timeoutMs: 15_000,
    fetchImpl,
    getAccessToken: () => Promise.resolve('test-access-token'),
  });
  const read = (signal?: AbortSignal) =>
    client.panchang.date('2026-09-29', { location: { place: 'Austin' } }, { signal });
  return { client, read, fetchImpl, signals };
}

describe('a read without an answer', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('is sent once more after four seconds, and the first answer wins', async () => {
    const { read, fetchImpl, signals } = setup('stuck', 'answers');
    const result = read();
    await vi.advanceTimersByTimeAsync(3_900);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(200);
    await expect(result).resolves.toBeDefined();
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(signals[0]!.aborted).toBe(true);
    expect(signals[1]!.aborted).toBe(false);
  });

  it('is sent only once when it answers or fails at once', async () => {
    for (const first of ['answers', 'fails'] as const) {
      const { read, fetchImpl } = setup(first);
      await read().catch(() => undefined);
      await vi.advanceTimersByTimeAsync(10_000);
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    }
  });

  it('still waits for the first request when the second one fails', async () => {
    const { read, fetchImpl } = setup('stuck', 'fails');
    const result = read().catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await result).toMatchObject({ kind: 'timeout' });
  });

  it('is not cancelled when the second request is refused', async () => {
    const { read } = setup('slow', 'refused');
    const result = read();
    await vi.advanceTimersByTimeAsync(6_100);
    await expect(result).resolves.toBeDefined();
  });

  it('times out as usual when the second request is refused and the first never answers', async () => {
    const { read, signals } = setup('stuck', 'refused');
    const result = read().catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(15_100);
    expect(await result).toMatchObject({ kind: 'timeout' });
    expect(signals).toHaveLength(2);
  });

  it('reports the refusal when the first request then fails', async () => {
    const { read, signals } = setup('fails later', 'refused');
    const result = read().catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(6_100);
    expect(await result).toMatchObject({ kind: 'rateLimit' });
    // Cancelling it would lose the reason in its body.
    expect(signals[1]!.aborted).toBe(false);
  });

  it('is refused at once when the first request is, however long the second one takes', async () => {
    const { read } = setup('refused later', 'stuck');
    const result = read().catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(5_100);
    expect(await result).toMatchObject({ kind: 'validation', status: 422 });
  });

  it('is not sent again when it has its own time limit', async () => {
    const { fetchImpl } = setup('stuck');
    const transport = createHttpTransport({ baseUrl: 'https://api.test.example/api/v1', fetchImpl });
    const request = {
      operation: 'slow',
      path: '/slow',
      schema: z.unknown(),
      auth: 'none',
      timeoutMs: 9_000,
    } as const;
    const result = transport.request(request).catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await result).toMatchObject({ kind: 'timeout' });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('stops every attempt when the caller cancels', async () => {
    const { read, signals } = setup('stuck', 'stuck');
    const controller = new AbortController();
    const result = read(controller.signal).catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(5_000);
    controller.abort();
    expect(await result).toMatchObject({ kind: 'cancelled' });
    expect(signals.map(({ aborted }) => aborted)).toEqual([true, true]);
  });

  it('is never sent twice when it changes something or pays for a language model', async () => {
    const { client, fetchImpl } = setup('stuck', 'stuck', 'stuck');
    const calls = Promise.allSettled([
      client.kundali.interpretations('6f1e2a4c-8b7d-4f3e-9a21-5c0d8e7b4a13', 'career'),
      client.settings.deleteLocation('x'),
    ]);
    await vi.advanceTimersByTimeAsync(20_000);
    await calls;
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('is sent again without the browser cache, where a stuck request blocks the next one', async () => {
    const { read, fetchImpl } = setup('stuck', 'answers');
    const result = read();
    await vi.advanceTimersByTimeAsync(4_100);
    await result;
    expect(fetchImpl.mock.calls.map(([, init]) => init!.cache)).toEqual(['default', 'no-store']);
  });
});
