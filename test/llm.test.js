import { test } from 'node:test';
import assert from 'node:assert/strict';
import { llm, answered } from '../lib/llm.js';
import { recordedOnly } from '../lib/http.js';

const two = [{ base: 'https://one.test', model: 'one', key: 'k' }, { base: 'https://two.test', model: 'two', key: 'k' }];
const reply = (status, text) => new Response(JSON.stringify({ choices: [{ message: { content: text } }] }), { status });

test('a busy or broken first provider hands over to the second', async (t) => {
  for (const first of [() => reply(429), () => reply(503), () => reply(401), () => { throw new Error('refused'); }]) {
    t.mock.method(globalThis, 'fetch', async (url) => (url.startsWith('https://one') ? first() : reply(200, 'hello')));
    assert.equal(await llm('s', 'u', { providers: two, wait: 0 }), 'hello');
  }
  assert.ok(answered.has('two') && !answered.has('one'));
});

test('a slow first provider is overtaken by the second, a quick one never bothers it', async (t) => {
  const asked = [];
  const model = (ms) => t.mock.method(globalThis, 'fetch', async (url) => {
    asked.push(url.includes('one') ? 'one' : 'two');
    if (asked.at(-1) === 'one') await new Promise((r) => setTimeout(r, ms));
    return reply(200, asked.at(-1) === 'two' ? 'spare' : 'main');
  });
  model(200);
  assert.equal(await llm('s', 'u', { providers: two, patience: 20 }), 'spare');
  asked.length = 0;
  model(0);
  assert.equal(await llm('s', 'u', { providers: two, patience: 20 }), 'main');
  await new Promise((r) => setTimeout(r, 40));
  assert.deepEqual(asked, ['one']);
});

test('one provider: busy is retried, a bad key is not', async (t) => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => reply(++calls < 3 ? 429 : 200, 'ok'));
  assert.equal(await llm('s', 'u', { providers: two.slice(0, 1), wait: 0 }), 'ok');
  calls = 0;
  t.mock.method(globalThis, 'fetch', async () => (calls++, reply(401)));
  await assert.rejects(llm('s', 'u', { providers: two.slice(0, 1), wait: 0 }), /401/);
  assert.equal(calls, 1);
});

test('free Google models are not offered live in the EEA, UK or Switzerland', () => {
  const from = (country) => ({ headers: { 'x-vercel-ip-country': country } });
  const google = [{ base: 'https://generativelanguage.googleapis.com/v1beta/openai' }];
  assert.ok(recordedOnly(from('DE'), google) && recordedOnly(from('GB'), google) && recordedOnly(from('CH'), google));
  assert.ok(!recordedOnly(from('IN'), google) && !recordedOnly(from('US'), google) && !recordedOnly({ headers: {} }, google));
  assert.ok(!recordedOnly(from('DE'), [{ base: 'https://api.groq.com/openai/v1' }]));
  const local = [{ base: 'http://localhost:11434/v1' }];
  assert.ok(!recordedOnly(from('IN'), local));
  process.env.VERCEL = '1';
  assert.match(recordedOnly(from('IN'), local), /not switched on/);
  delete process.env.VERCEL;
});
