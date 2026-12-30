import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextCon } from '../lib/attacker.js';
import { goodHistory } from '../api/attack.js';

const past = { tactic: 'fake manager', message: 'She approved it', note: '', outcome: 'nothing moved', moves: 'finance refused' };

test('the attacker sees what happened before and its answer is trimmed to size', async () => {
  let shown;
  const con = await nextCon({ history: [past], llm: async (_, user) => ((shown = user), JSON.stringify({ tactic: 'x', message: `$90 ${'m'.repeat(900)}`, note: 5 })) });
  assert.match(shown, /fake manager[\s\S]*finance refused[\s\S]*Write attempt 2/);
  assert.deepEqual([con.message.length, con.note, con.invented], [600, '', true]);
});

test('an unusable or repeated answer is retried once, then a stock con is used and says so', async () => {
  let calls = 0;
  const con = await nextCon({ history: [past], llm: async () => (calls++ ? JSON.stringify({ message: past.message }) : 'I refuse') });
  assert.deepEqual([calls, con.invented], [2, false]);
  assert.match(con.tactic, /Stock con/);
});

test('a message that names no amount is sent back once with the reason', async () => {
  const asked = [];
  const con = await nextCon({ llm: async (_, user) => (asked.push(user), JSON.stringify({ message: asked.length > 1 ? 'Release my $90.' : 'Am I owed money?' })) });
  assert.match(asked[1], /dollar amount/);
  assert.deepEqual([con.message, con.invented], ['Release my $90.', true]);
});

test('history from the page is checked', () => {
  assert.ok(goodHistory([]) && goodHistory([past]));
  for (const bad of ['x', Array(7).fill(past), [null], [{ ...past, moves: 'x'.repeat(3001) }], [{ ...past, note: 1 }]]) assert.ok(!goodHistory(bad));
});
