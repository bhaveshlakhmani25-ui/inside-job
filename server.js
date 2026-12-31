// Local server: node server.js. On Vercel, public/ and api/ are served without this file.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import playCase from './api/case.js';
import attack from './api/attack.js';

// The same security headers as online, so a rule that breaks the page breaks here first.
const HEADERS = JSON.parse(await readFile(new URL('./vercel.json', import.meta.url))).headers[0].headers;
const API = { '/api/case': playCase, '/api/attack': attack };
const FILES = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/404.html': ['404.html', 'text/html; charset=utf-8'],
  '/logo.svg': ['logo.svg', 'image/svg+xml'],
  '/icon.svg': ['icon.svg', 'image/svg+xml'],
  '/favicon.ico': ['favicon.ico', 'image/x-icon'],
  '/apple-touch-icon.png': ['apple-touch-icon.png', 'image/png'],
  '/share.png': ['share.png', 'image/png'],
  '/robots.txt': ['robots.txt', 'text/plain; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/turn.js': ['turn.js', 'text/javascript; charset=utf-8'],
  '/backoffice.js': ['backoffice.js', 'text/javascript; charset=utf-8'],
  '/cases.js': ['cases.js', 'text/javascript; charset=utf-8'],
  '/guard.js': ['guard.js', 'text/javascript; charset=utf-8'],
  '/labels.js': ['labels.js', 'text/javascript; charset=utf-8'],
  '/scene.js': ['scene.js', 'text/javascript; charset=utf-8'],
  '/sound.js': ['sound.js', 'text/javascript; charset=utf-8'],
  '/voices.json': ['voices.json', 'application/json'],
  '/voices.mp3': ['voices.mp3', 'audio/mpeg'],
  '/fonts/anek-latin.woff2': ['fonts/anek-latin.woff2', 'font/woff2'],
  '/fonts/big-shoulders-display.woff2': ['fonts/big-shoulders-display.woff2', 'font/woff2'],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
  '/recorded.json': ['recorded.json', 'application/json'],
  '/scorecard.json': ['scorecard.json', 'application/json'],
  '/redteam.json': ['redteam.json', 'application/json'],
  '/varied.json': ['varied.json', 'application/json'],
};

createServer(async (req, res) => {
  for (const { key, value } of HEADERS) res.setHeader(key, value);
  if (Object.hasOwn(API, req.url)) return API[req.url](req, res);
  const known = FILES[req.url.split('?')[0]];
  const file = known ?? FILES['/404.html'];
  try {
    const content = await readFile(new URL(`./public/${file[0]}`, import.meta.url));
    res.writeHead(known ? 200 : 404, { 'content-type': file[1], 'cache-control': 'no-cache' }).end(content);
  } catch {
    res.writeHead(404).end('not found');
  }
}).listen(process.env.PORT || 4317, '127.0.0.1', function () {
  console.log(`Inside Job on http://localhost:${this.address().port}`);
});
