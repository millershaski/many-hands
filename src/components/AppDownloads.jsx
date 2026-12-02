import { appDownloadLinks } from '../lib/app-downloads.js';

// "Android" and "iOS": download the app (see app-downloads.js). Hidden when running locally and
// inside the app itself.
export default function AppDownloads() {
  const links = appDownloadLinks(import.meta.env.VITE_APP_DOWNLOADS, navigator.userAgent);
  if (!links) return null;
  return (
    <div className="app-downloads" role="group" aria-label="Get the app">
      <a className="pill pill-sm pill-outline" href={links.android} title="Download the Android app (.apk)">Android</a>
      <a
        className="pill pill-sm pill-outline"
        href={links.ios}
        title="Download the iOS app (.ipa). It isn't signed by Apple, so install it with a sideloading tool such as AltStore or Sideloadly."
      >
        iOS
      </a>
    </div>
  );
}
