// The Android and iOS apps (the Flutter app in mobile/, which shows this website). The Mobile apps
// workflow publishes them to the repo's latest GitHub Release, as these files.
export const APP_FILES = { android: 'Action.apk', ios: 'Action.ipa' };

// The app adds this to its browser's user agent (see mobile/lib/links.dart), so the website can
// tell it's being shown inside the app.
export const APP_USER_AGENT = 'ActionApp';
export const isInApp = (userAgent = '') => String(userAgent).includes(APP_USER_AGENT);

// The download links, from where the release files live (VITE_APP_DOWNLOADS, set by the deploy).
// None when that isn't set (running locally), or inside the app itself.
export function appDownloadLinks(base, userAgent) {
  const root = String(base || '').trim().replace(/\/+$/, '');
  if (!root || isInApp(userAgent)) return null;
  return { android: `${root}/${APP_FILES.android}`, ios: `${root}/${APP_FILES.ios}` };
}
