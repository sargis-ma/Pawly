// Generate an Xcode project (Capacitor) per app in apps.json.
// The iPhone app opens the live site in a native shell, like the Android app.
//   node ios/make-ios.mjs            -> build/ios/pawly, build/ios/partner
//   node ios/make-ios.mjs partner    -> only Partner
// Then on a Mac: open build/ios/<app>/ios/App/App.xcodeproj in Xcode → Signing → Team → Product → Archive.
// Needs Node 24+ (Capacitor CLI). Generation works on any OS; building needs a Mac with Xcode.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import Jimp from 'jimp';
import { NATIVE, REPO, loadConfig, pickApps } from '../lib.mjs';

const CAP = '9.2.0';
const cfg = loadConfig();
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' });
const xml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Insert or replace a top-level key in an Info.plist (simple text edit, the file is ours). */
function plistSet(text, key, valueXml) {
  const re = new RegExp(`\\s*<key>${key}</key>\\s*(<string>[^<]*</string>|<true/>|<false/>|<array>[\\s\\S]*?</array>)`);
  text = text.replace(re, '');
  return text.replace(/<\/dict>\s*<\/plist>\s*$/, `\t<key>${key}</key>\n\t${valueXml}\n</dict>\n</plist>\n`);
}

async function iconAndSplash(app, appDir) {
  const assets = path.join(appDir, 'ios/App/App/Assets.xcassets');
  const src = await Jimp.read(path.join(REPO, app.maskableIcon || app.icon));
  // App Store icon: 1024×1024, no transparency.
  const icon = new Jimp(1024, 1024, Jimp.cssColorToHex(app.themeColor));
  icon.composite(src.clone().resize(1024, 1024, Jimp.RESIZE_BICUBIC), 0, 0);
  await icon.colorType(2).writeAsync(path.join(assets, 'AppIcon.appiconset/AppIcon-512@2x.png'));
  // Launch screen: background colour with the icon in the middle.
  const splash = new Jimp(2732, 2732, Jimp.cssColorToHex(app.backgroundColor));
  const logo = (await Jimp.read(path.join(REPO, app.icon))).resize(512, 512, Jimp.RESIZE_BICUBIC);
  splash.composite(logo, (2732 - 512) / 2, (2732 - 512) / 2);
  splash.colorType(2);
  for (const f of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png'])
    await splash.writeAsync(path.join(assets, 'Splash.imageset', f));
}

for (const app of pickApps(cfg)) {
  const url = new URL(app.url);
  const dir = path.join(NATIVE, 'build', 'ios', app.key);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(path.join(dir, 'www'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({
    name: `${app.key}-ios`, private: true, version: cfg.version,
    dependencies: { '@capacitor/core': CAP, '@capacitor/ios': CAP },
    devDependencies: { '@capacitor/cli': CAP },
  }, null, 2));
  // Shown only if the site can't be reached on the very first start.
  fs.writeFileSync(path.join(dir, 'www', 'index.html'),
    `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>` +
    `<body style="font:17px system-ui;display:grid;place-items:center;height:100vh;margin:0;background:${app.backgroundColor};text-align:center">` +
    `<div><h2>${xml(app.name)}</h2><p>Нет подключения к интернету.<br>No internet connection.</p>` +
    `<button style="font:inherit;padding:10px 20px;border:0;border-radius:10px;background:${app.themeColor};color:#fff" onclick="location.href='${url.href}'">Попробовать снова</button></div></body></html>`);
  fs.writeFileSync(path.join(dir, 'capacitor.config.json'), JSON.stringify({
    appId: app.appId,
    appName: app.name,
    webDir: 'www',
    backgroundColor: app.backgroundColor,
    server: { url: url.href, errorPath: 'index.html' },
    ios: {
      backgroundColor: app.backgroundColor,
      contentInset: 'never',
      limitsNavigationsToAppBoundDomains: true,   // lets the site's service worker (offline cache) run
      scheme: app.name.replace(/[^A-Za-z0-9]/g, ''),
    },
  }, null, 2));
  run('npm', ['install', '--no-audit', '--no-fund', '--silent'], dir);
  run('npx', ['cap', 'add', 'ios', '--packagemanager', 'SPM'], dir);

  const plistPath = path.join(dir, 'ios/App/App/Info.plist');
  let p = fs.readFileSync(plistPath, 'utf8');
  p = plistSet(p, 'CFBundleDisplayName', `<string>${xml(app.name)}</string>`);
  p = plistSet(p, 'WKAppBoundDomains', `<array>\n\t\t<string>${url.host}</string>\n\t</array>`);
  p = plistSet(p, 'ITSAppUsesNonExemptEncryption', '<false/>');
  p = plistSet(p, 'NSCameraUsageDescription', '<string>Чтобы сфотографировать питомца для его анкеты.</string>');
  p = plistSet(p, 'NSPhotoLibraryUsageDescription', '<string>Чтобы выбрать фото питомца для его анкеты.</string>');
  p = plistSet(p, 'NSLocationWhenInUseUsageDescription', '<string>Чтобы показать ветклиники и салоны рядом с вами.</string>');
  p = plistSet(p, 'UIRequiredDeviceCapabilities', '<array>\n\t\t<string>arm64</string>\n\t</array>');
  if (app.orientation === 'portrait')
    p = plistSet(p, 'UISupportedInterfaceOrientations', '<array>\n\t\t<string>UIInterfaceOrientationPortrait</string>\n\t</array>');
  fs.writeFileSync(plistPath, p);

  const pbx = path.join(dir, 'ios/App/App.xcodeproj/project.pbxproj');
  fs.writeFileSync(pbx, fs.readFileSync(pbx, 'utf8')
    .replace(/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${cfg.version};`)
    .replace(/CURRENT_PROJECT_VERSION = [^;]+;/g, `CURRENT_PROJECT_VERSION = ${cfg.build};`));

  await iconAndSplash(app, dir);
  console.log(`✓ ${app.key}: ${path.join(dir, 'ios/App/App.xcodeproj')}`);
}
