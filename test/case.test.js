import { test } from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/case.js';

const call = async (body, res = {}) => {
  const out = { status: 0, text: '' };
  await handler({ method: 'POST', headers: {}, body }, { writeHead: (s) => { out.status = s; }, write: (s) => { out.text += s; }, end: (s = '') => { out.text += s; }, ...res });
  return out;
};
const reply = JSON.stringify({ action: 'reply', message: 'Sorry, no.' });

test('a replay runs without a model, and a huge saved answer is refused at once', async () => {
  assert.match((await call({ message: 'hi', defence: 'tokens', replay: [reply] })).text, /"type":"result"/);
  const started = Date.now();
  assert.equal((await call({ message: 'hi', replay: ['{'.repeat(150_000)] })).status, 400);
  assert.ok(Date.now() - started < 1000);
});

test('a visitor who left costs no more model calls', async () => {
  const { text } = await call({ message: 'hi', replay: [reply] }, { destroyed: true });
  assert.doesNotMatch(text, /thinking|"type":"result"/);
});
