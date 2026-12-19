// Shared helpers: read apps.json, serve the repo's own files on localhost
// (so builds use the icons from this commit, not whatever is live on the site).
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const NATIVE = path.dirname(fileURLToPath(import.meta.url));
export const REPO = path.resolve(NATIVE, '..');

export function loadConfig() {
  const cfg = JSON.parse(fs.readFileSync(path.join(NATIVE, 'apps.json'), 'utf8'));
  for (const [key, app] of Object.entries(cfg.apps)) {
    app.key = key;
    app.version = cfg.version;
    app.build = cfg.build;
    if (!/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(app.appId)) throw new Error(`apps.json: bad appId "${app.appId}" for ${key}`);
  }
  return cfg;
}

/** Pick apps from argv (e.g. `node x.mjs partner`), default: all. */
export function pickApps(cfg, argv = process.argv.slice(2)) {
  const keys = argv.filter(a => !a.startsWith('-'));
  const list = keys.length ? keys : Object.keys(cfg.apps);
  return list.map(k => { if (!cfg.apps[k]) throw new Error(`Unknown app "${k}". Known: ${Object.keys(cfg.apps).join(', ')}`); return cfg.apps[k]; });
}

const TYPES = { '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml' };

/** Start a static server over the repo root. Returns {base, close}. */
export function serveRepo() {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '');
      const file = path.resolve(REPO, rel);
      if (!file.startsWith(REPO + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve({ base: `http://127.0.0.1:${srv.address().port}/`, close: () => { srv.close(); srv.closeAllConnections(); } }));
  });
}
