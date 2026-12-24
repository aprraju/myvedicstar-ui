import { useEffect, useRef } from 'react';
import { NavLink } from 'react-router';

import { Icon, type IconName } from '../../shared/components/Icon';
import { useTranslation } from '../../shared/i18n/I18nProvider';
import { routes } from '../../shared/routing/paths';
import styles from './MobileMoreSheet.module.css';

/**
 * ui#164 — the "More" half of the owner decision on #79.
 *
 * That decision was More-first: Kundali must not become a fifth bottom tab, and instead lives behind More. The
 * decision was implemented only as a comment in `MobileBottomNavigation`, so on a phone the Kundali route existed
 * but had no path to it at all — the desktop header and the profile menu were the only links.
 *
 * This sheet is the missing half. It lists the destinations that are deliberately not bottom tabs, and it is a
 * real dialog: labelled, focus moved into it, Escape and the close button dismiss it, and focus returns to the
 * trigger. `RouteAnnouncer` still fires on navigation because the links are ordinary router links.
 */

/** Destinations that are not bottom tabs. Kundali is first: it was the one reported unreachable. */
const MORE_LINKS: {
  to: string;
  label: 'nav.kundali' | 'nav.vedicProfiles' | 'nav.settings' | 'nav.profile';
  icon: IconName;
}[] = [
  { to: routes.kundali, label: 'nav.kundali', icon: 'star' },
  { to: routes.astroProfiles, label: 'nav.vedicProfiles', icon: 'user' },
  { to: routes.settings, label: 'nav.settings', icon: 'settings' },
  { to: routes.profile, label: 'nav.profile', icon: 'user' },
];

export function MobileMoreSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Move focus into the sheet on open so a keyboard or screen-reader user is not left behind the overlay, and take it
  // back to whatever opened the sheet on close. Escape dismisses without navigating.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      previous?.focus?.();
    };
  }, [onClose]);

  return (
    // The scrim is presentational only: it must not be a click target (a div with a click handler is invisible to
    // keyboard users) and it must not be aria-hidden either, or the dialog inside it disappears from the a11y tree.
    // Dismissal is the Close button and Escape, both of which are real controls.
    <div className={styles.scrim} data-testid="mobile-more-scrim">
      <div
        ref={panelRef}
        className={styles.sheet}
        role="dialog"
        aria-modal="true"
        aria-labelledby="mobile-more-title"
        data-testid="mobile-more-sheet"
      >
        <div className={styles.header}>
          <h2 id="mobile-more-title" className={styles.title}>
            {t('nav.more')}
          </h2>
          <button ref={closeRef} type="button" className={styles.close} onClick={onClose}>
            {t('a11y.close')}
          </button>
        </div>
        <ul className={styles.links}>
          {MORE_LINKS.map(({ to, label, icon }) => (
            <li key={label}>
              <NavLink to={to} className={() => styles.link} onClick={onClose}>
                <Icon name={icon} size={20} />
                <span>{t(label)}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
