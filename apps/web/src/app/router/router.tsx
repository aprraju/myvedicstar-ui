import type { ComponentType } from 'react';
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';

import type { RouteHandle } from '../../shared/accessibility/usePageTitle';
import { DEFAULT_AUTHENTICATED_PATH, routes } from '../../shared/routing/paths';
import { CITY_IDS, cityPath, LEARN_PATHS } from '../../shared/routing/served-routes';
import { NotFoundPage } from '../pages/NotFoundPage';
import { RouteErrorPage } from '../pages/RouteErrorPage';
import { StartupFallback } from '../pages/StartupFallback';
import { routeModules } from './route-modules';
import { SiteLayout } from './SiteLayout';

const handle = (screen: string, titleKey: RouteHandle['titleKey']): RouteHandle => ({ screen, titleKey });

/** Wraps a lazily loaded page in ProtectedRoute (loaded in the same chunk as the auth feature). */
const protectedPage = (load: () => Promise<ComponentType>) => async () => {
  const [{ ProtectedRoute }, Page] = await Promise.all([routeModules.auth(), load()]);
  return {
    Component: () => (
      <ProtectedRoute>
        <Page />
      </ProtectedRoute>
    ),
  };
};

/**
 * Route table. Each page is a lazily loaded chunk, so the first load only downloads the shell and the current page.
 * Public: home, about, help, contact, auth callback. Everything else requires sign-in. There are no login/register pages:
 * sign-in and sign-up happen on the identity provider's hosted pages.
 */
export const appRoutes: RouteObject[] = [
  {
    element: <SiteLayout />,
    errorElement: <RouteErrorPage />,
    // Rendered while the first lazily loaded page is fetched.
    hydrateFallbackElement: <StartupFallback />,
    children: [
      {
        path: routes.home,
        handle: handle('Home', 'pages.home.title'),
        lazy: async () => ({ Component: (await routeModules.home()).HomePage }),
      },
      {
        path: routes.about,
        handle: handle('About', 'pages.about.title'),
        lazy: async () => ({ Component: (await routeModules.content()).AboutPage }),
      },
      {
        path: routes.howItWorks,
        handle: handle('HowItWorks', 'pages.howItWorks.title'),
        lazy: async () => ({ Component: (await routeModules.content()).HowItWorksPage }),
      },
      {
        path: routes.privacy,
        handle: handle('Privacy', 'pages.privacy.title'),
        lazy: async () => ({ Component: (await routeModules.content()).PrivacyPage }),
      },
      {
        path: routes.terms,
        handle: handle('Terms', 'pages.terms.title'),
        lazy: async () => ({ Component: (await routeModules.content()).TermsPage }),
      },
      {
        path: routes.disclaimer,
        handle: handle('Disclaimer', 'pages.disclaimer.title'),
        lazy: async () => ({ Component: (await routeModules.content()).DisclaimerPage }),
      },
      {
        path: routes.cookies,
        handle: handle('Cookies', 'pages.cookies.title'),
        lazy: async () => ({ Component: (await routeModules.content()).CookiePolicyPage }),
      },
      {
        path: routes.accessibility,
        handle: handle('Accessibility', 'pages.accessibility.title'),
        lazy: async () => ({ Component: (await routeModules.content()).AccessibilityPage }),
      },
      {
        path: routes.contact,
        handle: handle('Contact', 'pages.contact.title'),
        lazy: async () => ({ Component: (await routeModules.contact()).ContactPage }),
      },
      {
        path: routes.help,
        handle: handle('Help', 'pages.help.title'),
        lazy: async () => ({ Component: (await routeModules.content()).HelpPage }),
      },
      ...LEARN_PATHS.map((path) => ({
        path,
        handle: handle('Learn', 'pages.learn.title'),
        lazy: async () => {
          const { LearnPage } = await routeModules.content();
          return { Component: () => <LearnPage path={path} /> };
        },
      })),
      ...CITY_IDS.map((id) => ({
        path: cityPath(id),
        handle: handle('CityPanchang', 'pages.city.title'),
        lazy: async () => {
          const { CityPage } = await routeModules.home();
          return { Component: () => <CityPage id={id} /> };
        },
      })),
      {
        path: routes.authCallback,
        handle: handle('AuthCallback', 'pages.authCallback.title'),
        lazy: async () => ({ Component: (await routeModules.auth()).AuthCallbackPage }),
      },
      {
        // The old Today page: links and bookmarks open Home (the Panchang page).
        path: routes.dashboard,
        element: <Navigate to={DEFAULT_AUTHENTICATED_PATH} replace />,
      },
      {
        path: routes.calendar,
        handle: handle('Calendar', 'nav.calendar'),
        lazy: protectedPage(async () => (await routeModules.calendar()).CalendarPage),
      },
      {
        path: routes.kundali,
        handle: handle('Kundali', 'pages.kundali.title'),
        lazy: protectedPage(async () => (await routeModules.kundali()).KundaliPage),
      },
      {
        // Opened from the account menu; settings ship in Phase 5.
        path: routes.settings,
        handle: handle('Settings', 'nav.settings'),
        lazy: protectedPage(async () => (await routeModules.settings()).SettingsPage),
      },
      {
        path: routes.profile,
        handle: handle('Profile', 'nav.profile'),
        lazy: protectedPage(async () => (await routeModules.profile()).ProfilePage),
      },
      {
        path: routes.astroProfiles,
        handle: handle('VedicProfiles', 'nav.vedicProfiles'),
        lazy: protectedPage(async () => (await routeModules.vedicProfiles()).VedicProfilesPage),
      },
      {
        path: routes.festivals,
        handle: handle('Festivals', 'nav.festivals'),
        lazy: protectedPage(async () => (await routeModules.festivals()).FestivalsPage),
      },
      {
        path: routes.goodTime,
        handle: handle('GoodTime', 'home.findGoodTime'),
        lazy: protectedPage(async () => (await routeModules.goodTime()).GoodTimePage),
      },
      { path: '*', handle: handle('NotFound', 'pages.notFound.title'), element: <NotFoundPage /> },
    ],
  },
];

export function createAppRouter() {
  return createBrowserRouter(appRoutes);
}
