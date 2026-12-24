import { redirectSystemPath } from '../app/+native-intent';

const callback = 'myvedicstar://auth/callback?code=abc&state=xyz';

describe('links into the app', () => {
  it('leaves the sign-in redirect to the sign-in session', () => {
    expect(redirectSystemPath({ path: callback, initial: false })).toBeNull();
    expect(redirectSystemPath({ path: 'myvedicstar://auth/callback', initial: false })).toBeNull();
  });

  it('starts at the login screen when the app was closed during sign-in', () => {
    expect(redirectSystemPath({ path: callback, initial: true })).toBe('/login');
  });

  it('keeps every other link', () => {
    for (const path of ['myvedicstar://calendar', '/', 'myvedicstar://auth/callbacks', '/festivals?x=1'])
      expect(redirectSystemPath({ path, initial: false })).toBe(path);
  });
});
