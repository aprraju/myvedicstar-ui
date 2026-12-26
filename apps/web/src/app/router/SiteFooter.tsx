import type { MessageKey } from '@myvedicstar/localization';
import { Link } from 'react-router';

import { useAuth } from '../../shared/auth';
import { Icon, type IconName } from '../../shared/components/Icon';
import { CONTACT_EMAIL } from '../../shared/contact-email';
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
      { label: 'footer.links.learn', to: '/learn' },
      { label: 'footer.links.freeKundali', to: '/free-kundali' },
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

/** Phones and tablets, signed-in users: the contact form with the matching reason, as small icon links. */
const ACTIONS: { kind: 'feedback' | 'issue' | 'contact'; to: string; icon: IconName }[] = [
  { kind: 'feedback', to: `${routes.contact}?reason=feedback`, icon: 'sparkle' },
  { kind: 'issue', to: `${routes.contact}?reason=technical`, icon: 'alert' },
  { kind: 'contact', to: routes.contact, icon: 'mail' },
];

/**
 * Site footer: link columns (Explore for signed-in users only), copyright and the informational-use notice. On phones
 * and tablets the columns are hidden, and signed-in users get Feedback / Report issue / Contact as one row of links;
 * on wide windows those three are listed under Help instead.
 */
export function SiteFooter() {
  const { t } = useTranslation();
  const { isAuthenticated } = useAuth();
  const columns = COLUMNS.filter((column) => !column.signedInOnly || isAuthenticated);

  return (
    <footer className={styles.footer}>
      {isAuthenticated && (
        <ul className={styles.actions} aria-label={t('footer.actions.label')}>
          {ACTIONS.map(({ kind, to, icon }) => (
            <li key={kind}>
              <Link to={to} className={styles.action} data-kind={kind}>
                <Icon name={icon} size={14} aria-hidden="true" />
                {t(`footer.actions.${kind}`)}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <nav aria-label={t('footer.navigation')} className={styles.columns}>
        {columns.map((column) => (
          <section key={column.id} aria-labelledby={`footer-${column.id}`} className={styles.column}>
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
