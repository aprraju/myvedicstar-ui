import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.myvedicstar.app',
  appName: 'My Vedic Star',
  /** The web app, packaged by scripts/build-app.ts. */
  webDir: 'www',
  /** Plugin calls carry API responses and tokens, so release builds never log them. */
  loggingBehavior: 'debug',
  // EAS needs the Xcode project directly in `ios`, Capacitor needs it in a folder named App: `ios` links to apple/App.
  ios: { path: 'apple' },
  plugins: {
    // The page hides the launch screen once it has something to show; this is only the limit.
    SplashScreen: { launchShowDuration: 10_000, launchFadeOutDuration: 200 },
    SystemBars: { initialViewportFitValueHint: 'cover' },
  },
};

export default config;
