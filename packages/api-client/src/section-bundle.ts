import { z } from 'zod';

import { ApiError, isApiError } from './errors';
import type { HttpTransport, RequestOptions } from './transport';

/** One section of one profile's Kundali. Everything else is the section's own request, used when it is sent alone. */
export interface SectionRequest<T> extends RequestOptions<T> {
  profileId: string;
  /** The API's name for it in a combined request, e.g. `planets` or `charts:9`. Undefined: always sent alone. */
  section: string | undefined;
}

interface Waiting {
  request: SectionRequest<unknown>;
  section: string;
  resolve: (value: unknown) => void;
  reject: (error: unknown) => void;
}

const MAX_SECTIONS = 20;
/** These may wait for the rule engine, so they never hold up the rest of the page. */
const SLOW_SECTIONS: ReadonlySet<string> = new Set(['yogas', 'remedies']);
const bundleSchema = z.object({ sections: z.record(z.string(), z.unknown()) });

/**
 * Sends the sections that are asked for in the same moment as one request, because a browser opens at most six
 * connections to the API and queues the rest. Each caller still gets its own section, checked by its own schema.
 *
 * A section the combined answer does not contain is requested alone, which also gives the exact reason when it fails.
 */
export function createSectionBundle(transport: HttpTransport, bundlePath: (profileId: string) => string) {
  const groups = new Map<string, Waiting[]>();

  const alone = ({ request, resolve, reject }: Waiting) =>
    void transport.request(request).then(resolve, reject);

  async function send(profileId: string, group: Waiting[]) {
    const waiting = group.filter(({ request, reject }) => {
      if (request.signal?.aborted) reject(new ApiError({ kind: 'cancelled' }));
      return !request.signal?.aborted;
    });
    const names = [...new Set(waiting.map(({ section }) => section))];
    if (names.length < 2) return waiting.forEach(alone);

    // The request stops only when nobody waits for it any more.
    const controller = new AbortController();
    let left = waiting.length;
    for (const { request, reject } of waiting) {
      request.signal?.addEventListener(
        'abort',
        () => {
          reject(new ApiError({ kind: 'cancelled' }));
          if (--left === 0) controller.abort();
        },
        { once: true },
      );
    }

    let sections: Record<string, unknown> = {};
    try {
      ({ sections } = await transport.request({
        operation: 'kundali.sections',
        path: bundlePath(profileId),
        query: { include: names.join(',') },
        schema: bundleSchema,
        signal: controller.signal,
        auth: 'required',
      }));
    } catch (error) {
      // An API without this route, its stricter request limit or a fault in one section: the sections still have their
      // own requests. These errors would only happen again.
      if (
        isApiError(error) &&
        ['authentication', 'authorization', 'timeout', 'cancelled'].includes(error.kind)
      ) {
        return waiting.forEach(({ reject }) => reject(error));
      }
    }

    for (const item of waiting) {
      if (item.request.signal?.aborted) continue;
      try {
        const parsed = item.request.schema.safeParse(sections[item.section]);
        if (parsed.success) item.resolve(parsed.data);
        else alone(item);
      } catch (error) {
        item.reject(error);
      }
    }
  }

  return {
    request<T>(request: SectionRequest<T>): Promise<T> {
      const { profileId, section } = request;
      if (section === undefined) return transport.request(request);
      return new Promise<T>((resolve, reject) => {
        const waiting: Waiting = {
          request: request as SectionRequest<unknown>,
          section,
          resolve: resolve as (value: unknown) => void,
          reject,
        };
        const key = `${profileId} ${SLOW_SECTIONS.has(section) ? 'slow' : 'fast'}`;
        const group = groups.get(key);
        if (group && group.length < MAX_SECTIONS) {
          group.push(waiting);
          return;
        }
        const started = [waiting];
        groups.set(key, started);
        setTimeout(() => {
          if (groups.get(key) === started) groups.delete(key);
          void send(profileId, started);
        });
      });
    },
  };
}
