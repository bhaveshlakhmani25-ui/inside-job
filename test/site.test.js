import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { foreign } from '../lib/http.js';

const root = new URL('../', import.meta.url);
const text = (path) => readFileSync(new URL(path, root), 'utf8');
const server = text('server.js');

test('every file the pages use exists and is served locally', () => {
  for (const page of ['public/index.html', 'public/404.html']) {
    for (const [, path] of text(page).matchAll(/(?:src|href)="(\/[^"#]+)"/g)) {
      assert.ok(existsSync(new URL(`public${path}`, root)), `${path} is missing`);
      assert.ok(server.includes(`'${path}'`), `${path} is not served`);
    }
  }
});

test('every file the scripts fetch is served locally', () => {
  for (const [, path] of text('public/app.js').matchAll(/fetch\('(\/[^']+\.json)'\)/g)) assert.ok(server.includes(`'${path}'`), `${path} is not served`);
});

test('the pages work under the security policy: nothing inline', () => {
  for (const page of ['public/index.html', 'public/404.html']) {
    assert.doesNotMatch(text(page), /<script(?![^>]*\ssrc=)|<style|\sstyle=|\son\w+=/i);
  }
  const policy = JSON.parse(text('vercel.json')).headers[0].headers.find((h) => h.key === 'Content-Security-Policy').value;
  assert.doesNotMatch(policy, /unsafe|\*/);
});

test('other websites cannot spend the model quota from a visitor\'s browser', () => {
  assert.equal(foreign({ headers: { 'sec-fetch-site': 'cross-site' } }), true);
  assert.equal(foreign({ headers: { 'sec-fetch-site': 'same-origin' } }), false);
  assert.equal(foreign({ headers: {} }), false);
});
