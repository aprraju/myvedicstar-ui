import type { MessageKey } from '@myvedicstar/localization';
import { Link } from 'react-router';

import { useAuth } from '../../shared/auth';
import { CONTACT_EMAIL } from '../../shared/components/GuestMenu';
import { useTranslation } from '../../shared/i18n/I18nProvider';
import { routes } from '../../shared/routing/paths';
import styles from './SiteFooter.module.css';

interface FooterLink {
  label: MessageKey;
  /** Omitted for features that are not available yet ("Coming soon"). */
  to?: string;
  /** An external link (e.g. `mailto:`) instead of an in-app route. */
  href?: string;
  /** Who sees the link; everyone when omitted. The contact form is for signed-in users; visitors write by email. */
  audience?: 'signed-in' | 'signed-out';
}

interface FooterColumn {
  id: string;
  title: MessageKey;
  links: FooterLink[];
  /** Explore is shown to signed-in users only. */
  signedInOnly?: boolean;
}

const COLUMNS: FooterColumn[] = [
  {
    id: 'company',
    title: 'footer.columns.company',
    links: [
      { label: 'footer.links.about', to: routes.about },
      { label: 'footer.links.howItWorks', to: routes.howItWorks },
    ],
  },
  {
    id: 'explore',
    title: 'footer.columns.explore',
    signedInOnly: true,
    links: [
      { label: 'footer.links.todaysPanchang', to: routes.calendar },
      { label: 'footer.links.findGoodTime', to: routes.goodTime },
      { label: 'footer.links.calendar', to: routes.calendar },
      { label: 'footer.links.compatibility' },
      { label: 'footer.links.matrimony' },
    ],
  },
  {
    id: 'help',
    title: 'footer.columns.help',
    links: [
      { label: 'footer.links.helpFaq', to: routes.help },
      // The contact form, opened with the matching reason.
      { label: 'footer.links.feedback', to: `${routes.contact}?reason=feedback`, audience: 'signed-in' },
      { label: 'footer.links.reportIssue', to: `${routes.contact}?reason=technical`, audience: 'signed-in' },
      { label: 'footer.links.contact', to: routes.contact, audience: 'signed-in' },
      { label: 'footer.links.contact', href: `mailto:${CONTACT_EMAIL}`, audience: 'signed-out' },
    ],
  },
  {
    id: 'legal',
    title: 'footer.columns.legal',
    links: [
      { label: 'footer.links.privacy', to: routes.privacy },
      { label: 'footer.links.terms', to: routes.terms },
      { label: 'footer.links.disclaimer', to: routes.disclaimer },
      { label: 'footer.links.cookies', to: routes.cookies },
      { label: 'footer.links.accessibility', to: routes.accessibility },
    ],
  },
];

/**
 * Site footer: link columns (Explore for signed-in users only), copyright and the informational-use notice. On phones
 * and tablets the columns are hidden, except Help for signed-in users: feedback, issues and contact are reached there.
 */
export function SiteFooter() {
  const { t } = useTranslation();
  const { isAuthenticated } = useAuth();
  const columns = COLUMNS.filter((column) => !column.signedInOnly || isAuthenticated);

  return (
    <footer className={styles.footer}>
      <nav
        aria-label={t('footer.navigation')}
        className={styles.columns}
        data-signed-in={isAuthenticated || undefined}
      >
        {columns.map((column) => (
          <section
            key={column.id}
            aria-labelledby={`footer-${column.id}`}
            className={styles.column}
            data-column={column.id}
          >
            <h2 id={`footer-${column.id}`} className={styles.heading}>
              {t(column.title)}
            </h2>
            <ul className={styles.links}>
              {column.links
                .filter((link) => !link.audience || (link.audience === 'signed-in') === isAuthenticated)
                .map(({ label, to, href }) => (
                  <li key={label}>
                    {href ? (
                      <a href={href} className={styles.link}>
                        {t(label)}
                      </a>
                    ) : to ? (
                      <Link to={to} className={styles.link}>
                        {t(label)}
                      </Link>
                    ) : (
                      <span className={styles.future}>
                        {t(label)} <span className={styles.badge}>{t('footer.future')}</span>
                      </span>
                    )}
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </nav>
      <div className={styles.bottom}>
        <p>{t('footer.rights', { year: String(new Date().getFullYear()) })}</p>
        <p>{t('footer.informational')}</p>
        <p>{t('footer.decisions')}</p>
      </div>
    </footer>
  );
}
