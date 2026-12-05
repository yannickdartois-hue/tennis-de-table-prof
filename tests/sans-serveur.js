/* Lance tests/circuit.js sans serveur (dépôts côte à côte dans le même dossier) : les pages de http://localhost:8810/ sont servies
   directement depuis le disque (interception Playwright). Usage : node sans-serveur.js <circuit.js> */
'use strict';
const fs = require('fs'), path = require('path');
const pw = require('playwright');
const RAC = path.resolve(process.env.RACINE || path.join(__dirname, '..', '..')), HOTE = 'http://localhost:8810';
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.pdf': 'application/pdf', '.zip': 'application/zip' };
async function servir(route) {
  let u = decodeURIComponent(new URL(route.request().url()).pathname);
  if (u.endsWith('/')) u += 'index.html';
  const f = path.normalize(path.join(RAC, u));
  if (!f.startsWith(RAC + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return route.fulfill({ status: 404, body: '' });
  return route.fulfill({ status: 200, contentType: T[path.extname(f).toLowerCase()] || 'application/octet-stream', body: fs.readFileSync(f) });
}
const lancer = pw.chromium.launch.bind(pw.chromium);
pw.chromium.launch = async (...a) => {
  const b = await lancer(...a), nc = b.newContext.bind(b);
  b.newContext = async (o) => { const c = await nc(o); await c.route(HOTE + '/**', servir); return c; };
  return b;
};
require(path.resolve(process.argv[2]));
