// Generate an Android (Trusted Web Activity) Gradle project per app in apps.json.
// The Android app opens the live site full-screen in Chrome's engine, so web push,
// offline cache and instant updates keep working exactly like the PWA.
//   node android/make-twa.mjs            -> build/android/pawly, build/android/partner
//   node android/make-twa.mjs partner    -> only Partner
// Then (needs Android SDK): cd build/android/<app> && ./gradlew bundleRelease assembleRelease
import fs from 'node:fs';
import path from 'node:path';
import { TwaGenerator, TwaManifest, ConsoleLog } from '@bubblewrap/core';
import { NATIVE, loadConfig, pickApps, serveRepo } from '../lib.mjs';

const cfg = loadConfig();
const srv = await serveRepo();
const log = new ConsoleLog('twa');
try {
  for (const app of pickApps(cfg)) {
    const url = new URL(app.url);
    const out = path.join(NATIVE, 'build', 'android', app.key);
    fs.rmSync(out, { recursive: true, force: true });
    fs.mkdirSync(out, { recursive: true });
    const twa = new TwaManifest({
      packageId: app.appId,
      host: url.host,
      name: app.name,
      launcherName: app.name,
      display: 'standalone',
      themeColor: app.themeColor,
      themeColorDark: '#121212',
      navigationColor: '#000000',
      navigationColorDark: '#000000',
      navigationDividerColor: '#00000000',
      navigationDividerColorDark: '#00000000',
      backgroundColor: app.backgroundColor,
      enableNotifications: true,          // web push shows as this app's notifications
      startUrl: url.pathname,
      iconUrl: srv.base + app.icon,
      maskableIconUrl: srv.base + app.maskableIcon,
      splashScreenFadeOutDuration: 300,
      signingKey: { path: './upload.keystore', alias: 'upload' },
      appVersionCode: cfg.build,
      appVersion: cfg.version,
      shortcuts: [],
      generatorApp: 'pawly-native',
      fallbackType: 'customtabs',
      features: {},
      enableSiteSettingsShortcut: false,
      isChromeOSOnly: false,
      isMetaQuest: false,
      fullScopeUrl: new URL(app.url).toString(),
      minSdkVersion: 24,
      orientation: app.orientation,
      fingerprints: [],
      additionalTrustedOrigins: [],
      retainedBundles: [],
    });
    const err = await twa.validate();
    if (err) throw new Error(`${app.key}: ${err}`);
    await new TwaGenerator().createTwaProject(out, twa, log);
    await twa.saveToFile(path.join(out, 'twa-manifest.json'));
    console.log(`✓ ${app.key}: ${out}`);
  }
} finally { srv.close(); }
