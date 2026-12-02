import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:webview_flutter/webview_flutter.dart';

import 'links.dart';

/// The website the app shows. The build sets it (see .github/workflows/mobile.yml).
const siteUrl = String.fromEnvironment(
  'SITE_URL',
  defaultValue: 'https://millershaski.github.io/many-hands/',
);

const brandGreen = Color(0xFF1F5E4E);

void main() => runApp(const ActionApp());

class ActionApp extends StatelessWidget {
  const ActionApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Action!',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(colorSchemeSeed: brandGreen, useMaterial3: true),
      home: const SitePage(),
    );
  }
}

/// The whole website, full screen. Its own links stay inside; email, phone and other websites
/// open in the phone's apps. The back button goes back a page, and leaves the app from the first.
class SitePage extends StatefulWidget {
  const SitePage({super.key});

  @override
  State<SitePage> createState() => _SitePageState();
}

class _SitePageState extends State<SitePage> {
  late final WebViewController _controller;
  final Uri _site = Uri.parse(siteUrl);
  bool _loading = true;
  bool _failed = false;

  @override
  void initState() {
    super.initState();
    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(Colors.white)
      ..setNavigationDelegate(
        NavigationDelegate(
          onPageStarted: (_) => setState(() {
            _loading = true;
            _failed = false;
          }),
          onPageFinished: (_) => setState(() => _loading = false),
          onWebResourceError: (error) {
            if (error.isForMainFrame ?? true) {
              setState(() {
                _failed = true;
                _loading = false;
              });
            }
          },
          onNavigationRequest: (request) {
            final url = Uri.parse(request.url);
            if (opensInApp(url, _site, mainFrame: request.isMainFrame)) return NavigationDecision.navigate;
            launchUrl(url, mode: LaunchMode.externalApplication);
            return NavigationDecision.prevent;
          },
        ),
      );
    _open();
  }

  Future<void> _open() async {
    // Tells the website it's inside the app (it then hides its download buttons).
    final browser = await _controller.getUserAgent();
    await _controller.setUserAgent(appUserAgent(browser));
    await _controller.loadRequest(_site);
  }

  Future<void> _back() async {
    if (await _controller.canGoBack()) {
      await _controller.goBack();
    } else {
      await SystemNavigator.pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _back();
      },
      child: Scaffold(
        backgroundColor: Colors.white,
        body: SafeArea(
          child: Stack(
            children: [
              WebViewWidget(controller: _controller),
              if (_loading) const LinearProgressIndicator(color: brandGreen),
              if (_failed) _Offline(onRetry: () => _controller.loadRequest(_site)),
            ],
          ),
        ),
      ),
    );
  }
}

/// Shown when the website can't be reached.
class _Offline extends StatelessWidget {
  const _Offline({required this.onRetry});

  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return Container(
      color: Colors.white,
      alignment: Alignment.center,
      padding: const EdgeInsets.all(32),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(Icons.wifi_off, size: 48, color: brandGreen),
          const SizedBox(height: 16),
          Text("Can't reach Action!", style: Theme.of(context).textTheme.titleLarge),
          const SizedBox(height: 24),
          FilledButton(onPressed: onRetry, child: const Text('Try again')),
        ],
      ),
    );
  }
}
