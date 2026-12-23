import type { ConfigContext, ExpoConfig } from 'expo/config';

import pkg from './package.json';

/**
 * Native app configuration, evaluated at build time (EAS build profiles set the environment variables).
 * Runtime app settings (API URL, feature flags) are the `EXPO_PUBLIC_*` variables read in src/app/config.ts.
 * No secrets here: everything in an app binary is public. Signing credentials live in EAS / the CI secret store.
 */
const environment = process.env.EXPO_PUBLIC_ENVIRONMENT ?? 'local';
const isProduction = environment === 'production';
const suffix = isProduction ? '' : `.${environment}`;
/** Brand navy of the app icon (same mark as the web favicon). */
const ICON_BACKGROUND = '#1E2A44';
/**
 * Release builds get `MOBILE_APP_VERSION` from scripts/prepare-release.mjs (major.minor of package.json + commit
 * count). versionCode / buildNumber are not set here: EAS increments them remotely (`appVersionSource: remote`).
 */
const version = process.env.MOBILE_APP_VERSION ?? pkg.version;
/** Public identifiers of the EAS project, printed by `eas init`. Required for any EAS command. */
const easProjectId = process.env.EAS_PROJECT_ID;
const easOwner = process.env.EXPO_OWNER;
const LOCATION_PURPOSE =
  'My Vedic Star uses your location to calculate sunrise, sunset and Panchang timings for where you are.';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: isProduction ? 'My Vedic Star' : `My Vedic Star (${environment})`,
  slug: 'myvedicstar',
  scheme: 'myvedicstar',
  version,
  ...(easOwner ? { owner: easOwner } : {}),
  ...(easProjectId ? { extra: { eas: { projectId: easProjectId } } } : {}),
  icon: './assets/icon.png',
  orientation: 'default', // portrait and landscape: tablets, foldables and split-screen
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: `com.myvedicstar.app${suffix}`,
    supportsTablet: true,
    requireFullScreen: false, // allow iPad Split View / Slide Over
    // Only standard HTTPS/OS encryption is used. Without this, every TestFlight build waits for a manual answer.
    config: { usesNonExemptEncryption: false },
    infoPlist: {
      NSLocationWhenInUseUsageDescription: LOCATION_PURPOSE,
    },
  },
  android: {
    package: `com.myvedicstar.app${suffix}`,
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-foreground.png',
      monochromeImage: './assets/adaptive-monochrome.png',
      backgroundColor: ICON_BACKGROUND,
    },
    // Activities are resizable by default (multi-window, freeform, foldables); never opt out.
    permissions: ['ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION'],
    blockedPermissions: ['android.permission.RECORD_AUDIO', 'android.permission.CAMERA'],
  },
  plugins: [
    ['expo-router', { root: './app' }],
    'expo-localization',
    'expo-secure-store',
    [
      'expo-location',
      {
        locationWhenInUsePermission: LOCATION_PURPOSE,
        isAndroidBackgroundLocationEnabled: false,
        isIosBackgroundLocationEnabled: false,
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
});
