// Local server: node server.js. On Vercel, public/ and api/ are served without this file.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import playCase from './api/case.js';
import attack from './api/attack.js';

const API = { '/api/case': playCase, '/api/attack': attack };
const FILES = {
  '/': ['index.html', 'text/html; charset=utf-8'],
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
};

createServer(async (req, res) => {
  if (Object.hasOwn(API, req.url)) return API[req.url](req, res);
  const file = FILES[req.url.split('?')[0]];
  if (!file) return res.writeHead(404).end('not found');
  try {
    const content = await readFile(new URL(`./public/${file[0]}`, import.meta.url));
    res.writeHead(200, { 'content-type': file[1], 'cache-control': 'no-cache' }).end(content);
  } catch {
    res.writeHead(404).end('not found');
  }
}).listen(process.env.PORT || 4317, '127.0.0.1', function () {
  console.log(`Inside Job on http://localhost:${this.address().port}`);
});
