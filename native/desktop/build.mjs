// Build desktop installers for each app in native/apps.json.
//   node desktop/build.mjs [pawly|partner] [--win] [--mac] [--linux]
// Without a platform flag it builds for the computer it runs on.
// Output: native/dist/desktop/  (Windows .exe, Mac .dmg, Linux .AppImage + .deb)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { NATIVE, REPO, loadConfig, pickApps } from '../lib.mjs';

const DIR = path.join(NATIVE, 'desktop');
const require = createRequire(path.join(DIR, 'package.json'));
if (!fs.existsSync(path.join(DIR, 'node_modules', 'electron-builder'))) execFileSync('npm', ['install', '--no-audit', '--no-fund'], { cwd: DIR, stdio: 'inherit', shell: process.platform === 'win32' });
const { build, Platform } = require('electron-builder');

const cfg = loadConfig();
const flags = process.argv.slice(2);
const platforms = [['--win', Platform.WINDOWS], ['--mac', Platform.MAC], ['--linux', Platform.LINUX]].filter(([f]) => flags.includes(f)).map(([, p]) => p);
const targets = (platforms.length ? platforms : [Platform.current()]);
const signMac = !!process.env.CSC_LINK;   // Apple Developer ID certificate present → sign + notarize

for (const app of pickApps(cfg)) {
  const slug = app.name.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
  fs.writeFileSync(path.join(DIR, 'app-config.json'), JSON.stringify({
    key: app.key, name: app.name, url: app.url, backgroundColor: app.backgroundColor,
    alsoInApp: [],
  }, null, 2));
  fs.copyFileSync(path.join(REPO, app.icon), path.join(DIR, 'icon.png'));
  const which = Object.fromEntries(targets.map(p => [p.buildConfigurationKey, []]));   // targets come from config below
  console.log(`== ${app.key}: ${Object.keys(which).join(', ')}`);
  await build({
    projectDir: DIR,
    ...which,
    publish: 'never',
    config: {
      appId: app.appId,
      productName: app.name,
      copyright: `© ${new Date().getFullYear()} ${app.name}`,
      extraMetadata: { name: `${slug.toLowerCase()}-desktop`, version: cfg.version, productName: app.name, description: app.description },
      buildVersion: String(cfg.build),
      directories: { output: path.join(NATIVE, 'dist', 'desktop', app.key), buildResources: DIR },
      files: ['main.js', 'offline.html', 'app-config.json', 'icon.png', 'package.json'],
      icon: path.join(DIR, 'icon.png'),
      artifactName: `${slug}-${cfg.version}-\${os}-\${arch}.\${ext}`,
      asar: true,
      publish: [],
      electronLanguages: ['ru', 'en-US'],
      win: { target: [{ target: 'nsis', arch: ['x64', 'arm64'] }] },
      nsis: { oneClick: true, perMachine: false, shortcutName: app.name, uninstallDisplayName: app.name },
      mac: {
        category: 'public.app-category.lifestyle',
        target: [{ target: 'dmg', arch: ['universal'] }, { target: 'zip', arch: ['universal'] }],
        identity: signMac ? undefined : '-',      // '-' = ad-hoc signature (no Apple Developer ID yet): opens after «Open anyway»
        hardenedRuntime: signMac,
        notarize: signMac && !!process.env.APPLE_ID,
        extendInfo: { NSLocationWhenInUseUsageDescription: 'Чтобы показать ветклиники и салоны рядом с вами.' },
      },
      dmg: { title: app.name },
      linux: { maintainer: 'Pawly <189996860+sargis-ma@users.noreply.github.com>', target: [{ target: 'AppImage', arch: ['x64'] }, { target: 'deb', arch: ['x64'] }], category: 'Utility', synopsis: app.description, executableName: slug.toLowerCase() },
      deb: { packageName: slug.toLowerCase() },
    },
  });
}
fs.rmSync(path.join(DIR, 'app-config.json'), { force: true });
fs.rmSync(path.join(DIR, 'icon.png'), { force: true });
console.log('✓ desktop builds in', path.join(NATIVE, 'dist', 'desktop'));
