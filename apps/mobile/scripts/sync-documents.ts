/**
 * Writes the site's content pages (`apps/web/src/content/pages/*.md`) as data the app can bundle; Metro cannot import
 * Markdown. Run `npm run sync:documents -w @myvedicstar/mobile` after editing a page; a unit test fails until it is.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { parseMarkdown } from '../../web/src/features/content/markdown-parser';

const mobile = join(__dirname, '..');
const target = join(mobile, 'src/features/content/documents.json');

const PAGES = {
  about: 'about-us',
  howItWorks: 'how-it-works',
  privacy: 'privacy-policy',
  terms: 'terms-of-use',
  disclaimer: 'disclaimer',
  cookies: 'cookie-policy',
  accessibility: 'accessibility',
};

export function buildDocuments(): string {
  const read = (name: string) =>
    parseMarkdown(readFileSync(join(mobile, `../web/src/content/pages/${name}.md`), 'utf8'));
  const documents = Object.fromEntries(Object.entries(PAGES).map(([id, name]) => [id, read(name)]));
  return `${JSON.stringify(documents, null, 2)}\n`;
}

if (require.main === module) writeFileSync(target, buildDocuments());
