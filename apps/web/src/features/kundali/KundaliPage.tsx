import { type DashaSystem, dashaSystemValues } from '@myvedicstar/contracts';
import { useEffect } from 'react';
import { useSearchParams } from 'react-router';

import { useTranslation } from '../../shared/i18n/I18nProvider';
import { primaryProfile, PROFILE_PARAM, useKundaliProfile } from '../kundali-profile';
import { EmptyProfiles } from './EmptyProfiles';
import styles from './Kundali.module.css';
import { KundaliPrefetch } from './KundaliPrefetch';
import { KundaliMobile } from './mobile/KundaliMobile';
import { MORE_VIEW } from './mobile/mobileTabs';
import { usePhoneLayout } from './mobile/usePhoneLayout';
import { KundaliNav } from './navigation/KundaliNav';
import { availableKundaliViews, KUNDALI_VIEW_CONTENT } from './navigation/KundaliViewContent';
import { resolveView, VIEW_PARAM } from './navigation/kundaliViews';

/** Query parameter carrying the dasha system being read. Presentation-level choice, validated against the contract. */
const SYSTEM_PARAM = 'system';
export const KUNDALI_PATH = '/kundali';

/**
 * Kundali route shell (KUN-01 / KUN-02).
 *
 * Responsibilities stop at choosing which owned Astro Profile the chart is for: it reads the caller's profile list and
 * renders a selector, an error state, or the zero-profile prompt. It never computes astrological values and never calls
 * the calculation engine — that happens in later stories, once a section is opened.
 *
 * A `profile` id that is not in the caller's own list renders the unavailable state rather than an error carrying the
 * id, so a foreign or deleted id discloses nothing.
 */
export function KundaliPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();

  const requestedId = searchParams.get(PROFILE_PARAM);
  const requestedSystem = searchParams.get(SYSTEM_PARAM);
  // An unknown or absent system resolves to Vimshottari, which is also the API's default. Anything else would send the
  // server a value it must reject, turning a bad link into an error page instead of the default reading.
  const system: DashaSystem = dashaSystemValues.find((value) => value === requestedSystem) ?? 'vimshottari';
  // An unknown view (a stale link, or a page not built yet) opens the overview rather than an empty page.
  const rawView = searchParams.get(VIEW_PARAM);
  const view = resolveView(rawView, availableKundaliViews);
  // Phones (< 600px) read the Kundali one page at a time under a bottom tab bar; wider screens keep the side menu.
  const phone = usePhoneLayout();
  const { status, summaries, reload } = useKundaliProfile();
  // Only consulted once the list resolved, so there is no flash of "unavailable" while the request is in flight.
  const selected = status === 'ready' ? (summaries.find((row) => row.id === requestedId) ?? null) : null;
  const isForeignId = requestedId !== null && status === 'ready' && selected === null;

  // A link without a profile opens on the primary profile. The URL stays the source of truth (it is written, not
  // shadowed in state), and replace keeps the back button from returning to the profile-less URL.
  const defaultId =
    status === 'ready' && requestedId === null ? (primaryProfile(summaries)?.id ?? null) : null;
  useEffect(() => {
    if (defaultId === null) return;
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.set(PROFILE_PARAM, defaultId);
        return next;
      },
      { replace: true },
    );
  }, [defaultId, setSearchParams]);

  const chooseSystem = (next: DashaSystem) => {
    setSearchParams(
      (previous) => {
        const updated = new URLSearchParams(previous);
        // Vimshottari is the default: keep the URL clean rather than encoding the default.
        if (next === 'vimshottari') updated.delete(SYSTEM_PARAM);
        else updated.set(SYSTEM_PARAM, next);
        return updated;
      },
      { replace: true },
    );
  };

  const choose = (id: string) => {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (id) next.set(PROFILE_PARAM, id);
        else next.delete(PROFILE_PARAM);
        return next;
      },
      { replace: true },
    );
  };

  return (
    <div className={styles.page}>
      {phone ? (
        // The phone header is the profile line in KundaliMobile; the page keeps its title for assistive tech.
        <h1 className="visually-hidden">{t('kundali.title')}</h1>
      ) : (
        <header className={styles.header}>
          <h1 className={styles.title}>{t('kundali.title')}</h1>
          <p className={styles.subtitle}>{t('kundali.subtitle')}</p>
        </header>
      )}

      {/* The profile is chosen in the site header (KundaliHeaderProfile), where other pages show the location. */}

      {/* One polite live region for transient state changes, so a screen-reader user hears loading finish or a
          cancellation without the page needing focus. The prompts themselves are headings in the DOM. */}
      <div role="status" aria-live="polite" className={styles.liveRegion}>
        {status === 'loading' ? t('kundali.loading') : ''}
      </div>

      {/* A reload of a profile link: the sections' data is requested alongside the list, not after it. It stays mounted
          while the sections take over (unmounting it would abort requests still in flight), and goes once the list
          says the id is not the caller's. */}
      {requestedId && (status === 'loading' || selected?.id === requestedId) && (
        <KundaliPrefetch profileId={requestedId} system={system} />
      )}

      {status === 'error' && (
        <section className={styles.alert} aria-labelledby="kundali-error-title">
          <h2 className={styles.alertTitle} id="kundali-error-title">
            {t('kundali.loadFailedTitle')}
          </h2>
          <p className={styles.alertBody}>{t('kundali.loadFailedBody')}</p>
          <button type="button" className={styles.button} onClick={() => void reload()}>
            {t('kundali.retry')}
          </button>
        </section>
      )}

      {status === 'empty' && <EmptyProfiles returnTo={KUNDALI_PATH} />}

      {isForeignId && (
        <section className={styles.alert} aria-labelledby="kundali-unavailable-title">
          <h2 className={styles.alertTitle} id="kundali-unavailable-title">
            {t('kundali.unavailableTitle')}
          </h2>
          <p className={styles.alertBody}>{t('kundali.unavailableBody')}</p>
          <button
            type="button"
            className={styles.button}
            onClick={() => choose(primaryProfile(summaries)?.id ?? '')}
          >
            {t('kundali.unavailableBack')}
          </button>
        </section>
      )}

      {status === 'ready' && selected && phone && (
        <KundaliMobile
          view={rawView === MORE_VIEW ? MORE_VIEW : view}
          available={availableKundaliViews}
          ctx={{
            profileId: selected.id,
            profileName: selected.name,
            profileRevision: selected.revision,
            timeZoneId: 'UTC',
            system,
            onSystemChange: chooseSystem,
          }}
        />
      )}

      {status === 'ready' && selected && !phone && (
        // A grouping wrapper, not a section: its heading sat at the same level as the section headings it contains,
        // which flattened the outline into a list of unrelated h2s and made "Kundali for Asha" indistinguishable
        // from a real section in a screen-reader heading list.
        <div className={styles.selected}>
          <h2 className={styles.selectedTitle} id="kundali-selected-title">
            {t('kundali.selected.title', { name: selected.name })}
          </h2>
          {/*
            The sub-navigation picks one page of the Kundali; the page is held in the URL (`view`) so every page is
            deep-linkable. Each section on a page still loads on its own, and nothing claims a section is unreleased
            (KUN-PROD-1, ui#175): a page that does not exist yet is simply not in the menu.
          */}
          <div className={styles.layout}>
            <KundaliNav views={availableKundaliViews} current={view} />
            <div className={styles.viewContent} data-view={view}>
              {KUNDALI_VIEW_CONTENT[view]?.({
                profileId: selected.id,
                profileName: selected.name,
                profileRevision: selected.revision,
                // KUN-10 and KUN-11. The profile summary carries no timezone, so the sections render transit instants in
                // UTC and label them as such rather than guessing a zone from the browser.
                timeZoneId: 'UTC',
                system,
                onSystemChange: chooseSystem,
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
