/** Where the identity provider sends the browser back to; see `createExpoOidcAuthClient`. */
const AUTH_CALLBACK = /^(?:[a-z][a-z0-9+.-]*:\/\/)?\/*auth\/callback(?:[/?#]|$)/i;

/**
 * Android delivers the sign-in redirect to the router as well as to the waiting sign-in session. The session handles
 * it, so the router stays on the login screen instead of opening a page that does not exist. If Android closed the app
 * while the browser was open, that session is gone: start at the login screen.
 */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string | null {
  if (!AUTH_CALLBACK.test(path)) return path;
  return initial ? '/login' : null;
}
