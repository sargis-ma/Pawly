// Build the Digital Asset Links file. Android only opens the site full-screen
// (no browser address bar) if https://<site>/.well-known/assetlinks.json lists
// the app and its key. It must sit at the ROOT of the domain, not under /Pawly/.
//   node android/assetlinks.mjs  -> site-root/.well-known/assetlinks.json
import fs from 'node:fs';
import path from 'node:path';
import { NATIVE, loadConfig } from '../lib.mjs';

const cfg = loadConfig();
const shared = Object.entries(cfg.androidFingerprints || {}).filter(([k, v]) => !k.startsWith('_') && v).map(([, v]) => v);
const list = Object.values(cfg.apps).map(app => ({
  relation: ['delegate_permission/common.handle_all_urls'],
  target: {
    namespace: 'android_app',
    package_name: app.appId,
    sha256_cert_fingerprints: [...new Set([...shared, app.playSigning].filter(Boolean).map(s => s.toUpperCase()))],
  },
}));
for (const s of list) for (const f of s.target.sha256_cert_fingerprints)
  if (!/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(f)) throw new Error(`Bad fingerprint for ${s.target.package_name}: ${f}`);
const dir = path.join(NATIVE, 'site-root', '.well-known');
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'assetlinks.json'), JSON.stringify(list, null, 2) + '\n');
console.log(`✓ ${path.join(dir, 'assetlinks.json')} (${list.length} apps)`);
