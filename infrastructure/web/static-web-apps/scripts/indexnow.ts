/**
 * Tells the search engines that take part in IndexNow (Bing, Yandex and others) which public pages changed:
 *
 *   tsx indexnow.ts --site-url https://www.example.com --previous <old sitemap.xml> --current <new sitemap.xml>
 *
 * A page counts as changed when its date in the sitemap is not the one that was live before the deployment. Without a
 * previous sitemap nothing is sent. It never fails a deployment.
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

/** Public by design: it only shows that whoever sends the addresses also controls this website. */
export const INDEXNOW_KEY = 'd0ef6ea518979e15d7db376fd42ae369';
const ENDPOINT = 'https://api.indexnow.org/indexnow';

const entriesOf = (sitemap: string) =>
  new Map(
    [...sitemap.matchAll(/<url><loc>([^<]+)<\/loc>(?:<lastmod>([^<]+)<\/lastmod>)?<\/url>/g)].map(
      ([, url, date]) => [url as string, date],
    ),
  );

/** Addresses in `current` that are new or have another date than in `previous`. */
export function changedUrls(previous: string, current: string): string[] {
  const before = entriesOf(previous);
  if (before.size === 0) return [];
  return [...entriesOf(current)]
    .filter(([url, date]) => !before.has(url) || before.get(url) !== date)
    .map(([url]) => url);
}

export async function submit(
  siteUrl: string,
  urlList: string[],
  request: typeof fetch = fetch,
): Promise<string> {
  const { host, origin } = new URL(siteUrl);
  const response = await request(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
      host,
      key: INDEXNOW_KEY,
      keyLocation: `${origin}/${INDEXNOW_KEY}.txt`,
      urlList,
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`IndexNow answered HTTP ${response.status}`);
  return `IndexNow: sent ${urlList.length} changed pages (HTTP ${response.status})`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({
    options: {
      'site-url': { type: 'string' },
      previous: { type: 'string' },
      current: { type: 'string' },
    },
  });
  try {
    const read = (file: string | undefined) => readFileSync(file ?? '', 'utf8');
    const urls = changedUrls(read(values.previous), read(values.current));
    console.log(
      urls.length ? await submit(values['site-url'] ?? '', urls) : 'IndexNow: no changed pages to send',
    );
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.log(`${process.env.GITHUB_ACTIONS ? '::warning title=IndexNow::' : ''}Not sent: ${reason}`);
  }
}
