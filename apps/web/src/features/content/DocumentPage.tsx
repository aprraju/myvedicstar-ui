import { useMemo } from 'react';

import { LEARN_PAGES, type LearnPath } from '../../shared/routing/served-routes';
import { RahuKalamWeek } from '../home/RahuKalamWeek';
import styles from './ContentPages.module.css';
import { type DocumentId, documents, learnDocuments } from './documents';
import { MarkdownDocument, parseMarkdown } from './markdown';

const INSERTS = { 'rahu-kalam-week': <RahuKalamWeek /> };

/** A content page rendered from its Markdown file (About Us, How It Works, Privacy Policy, Terms of Use, …). */
function DocumentPage({ id, text = documents[id as DocumentId] }: Readonly<{ id: string; text?: string }>) {
  const blocks = useMemo(() => parseMarkdown(text), [text]);
  const titleId = `document-${id}`;
  return (
    <article className={`${styles.article} ${styles.document}`} aria-labelledby={titleId}>
      <MarkdownDocument
        blocks={blocks}
        titleId={titleId}
        inserts={INSERTS}
        classNames={{
          title: 'page-title',
          h2: styles.h2 ?? '',
          h3: styles.h3 ?? '',
          list: styles.list ?? '',
        }}
      />
    </article>
  );
}

export const AboutPage = () => <DocumentPage id="about" />;
export const HowItWorksPage = () => <DocumentPage id="howItWorks" />;
export const PrivacyPage = () => <DocumentPage id="privacy" />;
export const TermsPage = () => <DocumentPage id="terms" />;
export const DisclaimerPage = () => <DocumentPage id="disclaimer" />;
export const CookiePolicyPage = () => <DocumentPage id="cookies" />;
export const AccessibilityPage = () => <DocumentPage id="accessibility" />;

/** A page of `src/content/learn/`. */
export const LearnPage = ({ path }: Readonly<{ path: LearnPath }>) => {
  const file = LEARN_PAGES[path];
  return (
    <DocumentPage id={file.replace('.md', '')} text={learnDocuments[`../../content/learn/${file}`] ?? ''} />
  );
};
