// Which links the app opens itself, and how it tells the website it's the app. Kept apart from
// the screens so they can be unit tested (test/links_test.dart).

/// Added to the browser's user agent, so the website knows it's inside the app and hides its
/// "Android" and "iOS" download buttons (see src/lib/app-downloads.js in the website).
const appUserAgentTag = 'ActionApp';

/// The app's user agent: the browser's own, with [appUserAgentTag] added once.
String appUserAgent(String? browser) {
  final base = (browser ?? '').trim();
  if (base.isEmpty) return appUserAgentTag;
  return base.contains(appUserAgentTag) ? base : '$base $appUserAgentTag';
}

/// Whether a link opens inside the app: pages of the Action! website itself, Firebase's sign-in
/// pages, and blank pages. Everything else (email, phone calls, other websites, the app
/// downloads) opens outside, in the phone's own apps. Frames embedded in a page, like the
/// demonstration video, always load in place ([mainFrame] is false for them).
bool opensInApp(Uri url, Uri site, {bool mainFrame = true}) {
  if (!mainFrame) return true;
  if (url.scheme == 'about' || url.scheme == 'data' || url.scheme == 'blob') return true;
  if (url.scheme != 'https' && url.scheme != 'http') return false;
  if (url.host == site.host && url.path.startsWith(site.path)) return true;
  return url.host.endsWith('.firebaseapp.com') || url.host.endsWith('.web.app');
}
