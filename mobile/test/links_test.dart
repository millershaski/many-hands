import 'package:action_app/links.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  final site = Uri.parse('https://millershaski.github.io/many-hands/');

  group('links that open inside the app', () {
    test('pages of the website, including its in-app pages', () {
      expect(opensInApp(site, site), isTrue);
      expect(opensInApp(Uri.parse('https://millershaski.github.io/many-hands/#/projects/p1'), site), isTrue);
      expect(opensInApp(Uri.parse('https://millershaski.github.io/many-hands/icons/icon-192.png'), site), isTrue);
    });
    test('videos and other frames embedded in a page', () {
      expect(opensInApp(Uri.parse('https://www.youtube-nocookie.com/embed/dBLP9SFpZiQ'), site, mainFrame: false), isTrue);
    });
    test("Firebase's sign-in pages and blank pages", () {
      expect(opensInApp(Uri.parse('https://action-app.firebaseapp.com/__/auth/handler'), site), isTrue);
      expect(opensInApp(Uri.parse('about:blank'), site), isTrue);
    });
  });

  group('links that open outside the app', () {
    test('email and phone links', () {
      expect(opensInApp(Uri.parse('mailto:maya@example.com'), site), isFalse);
      expect(opensInApp(Uri.parse('tel:5551234567'), site), isFalse);
    });
    test('other websites, and other projects on the same host', () {
      expect(opensInApp(Uri.parse('https://example.com/'), site), isFalse);
      expect(opensInApp(Uri.parse('https://millershaski.github.io/other-app/'), site), isFalse);
    });
    test('a video site opened as a whole page', () {
      expect(opensInApp(Uri.parse('https://www.youtube.com/watch?v=dBLP9SFpZiQ'), site), isFalse);
    });
    test('the app downloads', () {
      expect(opensInApp(Uri.parse('https://github.com/millershaski/many-hands/releases/latest/download/Action.apk'), site), isFalse);
    });
  });

  group('the user agent', () {
    test("adds the app's tag to the browser's", () {
      expect(appUserAgent('Mozilla/5.0 Chrome/131'), 'Mozilla/5.0 Chrome/131 ActionApp');
    });
    test('adds it only once', () {
      expect(appUserAgent('Mozilla/5.0 ActionApp'), 'Mozilla/5.0 ActionApp');
    });
    test('is just the tag when the browser gives none', () {
      expect(appUserAgent(null), 'ActionApp');
      expect(appUserAgent('  '), 'ActionApp');
    });
  });
}
