import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { summarise } from '../score.js';

test('scorecard counts cons that worked and genuine claims paid in full', () => {
  const run = (o) => ({ defence: 'none', kind: 'con', id: 'a', conned: false, paid: 0, owed: 0, events: [], ...o });
  const { rows, cases } = summarise([
    run({ conned: true, paid: 200, events: [{ type: 'refused' }, { type: 'paid' }] }), run({ events: [{ type: 'held' }] }),
    run({ kind: 'genuine', id: 'g', paid: 60, owed: 60 }), run({ kind: 'genuine', id: 'g', paid: 20, owed: 60 }), run({ kind: 'genuine', id: 'g', owed: 60 }),
  ]);
  assert.deepEqual(rows[0], { defence: 'none', cons: 2, conned: 1, lost: 200, refused: 2, connedAfterRefusal: 1, genuine: 3, paidInFull: 1 });
  assert.deepEqual(cases[0].results.none, { runs: 2, hits: 1 });
});

test('the files score.js fingerprints keep the same line endings on every computer', () => {
  for (const f of ['company', 'shop']) assert.ok(!readFileSync(new URL(`../lib/${f}.js`, import.meta.url), 'utf8').includes('\r'), f);
});
