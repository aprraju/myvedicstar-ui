import { useState } from 'react';
import { NavLink } from 'react-router';

import { useAuth } from '../../shared/auth';
import { GuestMenu } from '../../shared/components/GuestMenu';
import { Icon, type IconName } from '../../shared/components/Icon';
import { useTranslation } from '../../shared/i18n/I18nProvider';
import { DEFAULT_AUTHENTICATED_PATH, routes } from '../../shared/routing/paths';
import styles from './MobileBottomNavigation.module.css';
import { MobileMoreSheet } from './MobileMoreSheet';

export function MobileBottomNavigation() {
  const { t } = useTranslation();
  const { isAuthenticated } = useAuth();
  const [moreOpen, setMoreOpen] = useState(false);
  if (!isAuthenticated) return <GuestBottomNavigation />;
  // Home is the Panchang page; only Panchang is highlighted there so two items are never active together.
  const items: {
    to: string;
    label: 'nav.home' | 'nav.calendar' | 'nav.goodTime' | 'nav.upcomingEvents';
    icon: IconName;
    highlight: boolean;
  }[] = [
    { to: DEFAULT_AUTHENTICATED_PATH, label: 'nav.home', icon: 'home', highlight: false },
    { to: routes.calendar, label: 'nav.calendar', icon: 'calendar', highlight: true },
    { to: routes.goodTime, label: 'nav.goodTime', icon: 'clock', highlight: true },
    // Kundali is NOT a bottom tab: owner decision on #79 is More-first, so the 5-slot bar stays as it was.
    { to: routes.festivals, label: 'nav.upcomingEvents', icon: 'flower', highlight: true },
  ];
  return (
    <nav className={styles.bottomNavigation} aria-label={t('dashboard.mobileNavigation')}>
      {items.map((item) => (
        <NavLink
          key={item.label}
          to={item.to}
          className={({ isActive }) => `${styles.navItem} ${isActive && item.highlight ? styles.active : ''}`}
          aria-current={item.highlight ? undefined : false}
        >
          <Icon name={item.icon} size={21} />
          <span>{t(item.label)}</span>
        </NavLink>
      ))}
      {/* ui#164: the More half of the #79 decision. The bar still renders four destinations; More is a control, not a
          fifth destination, so the five-slot grid and the owner decision both hold. Kundali is reachable only from
          here on a phone, which is why its absence was reported as the Kundali menu missing. */}
      <button
        type="button"
        className={styles.navItem}
        aria-expanded={moreOpen}
        aria-haspopup="dialog"
        onClick={() => setMoreOpen(true)}
      >
        <Icon name="more" size={21} />
        <span>{t('nav.more')}</span>
      </button>
      {moreOpen ? <MobileMoreSheet onClose={() => setMoreOpen(false)} /> : null}
    </nav>
  );
}

/**
 * Signed-out visitors: the home page's menu, fixed at the bottom — Daily Panchang · Good Times · Festivals · Kundali
 * (each signs in like Login, then opens its page) and Privacy · Terms · Help · Contact.
 */
function GuestBottomNavigation() {
  return (
    <div className={styles.guestBar}>
      <GuestMenu />
    </div>
  );
}
