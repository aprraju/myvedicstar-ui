/** The Capacitor bridge, which the Android and iOS apps inject before any page script runs. Browsers have none. */
interface NativeBridge {
  isNativePlatform?: () => boolean;
}

/**
 * True inside the Android or iOS app, which packages this same web build (apps/mobile). Reads the injected bridge
 * instead of importing Capacitor, so browsers never download any of it.
 */
export function isNativeApp(): boolean {
  return (window as { Capacitor?: NativeBridge }).Capacitor?.isNativePlatform?.() === true;
}
