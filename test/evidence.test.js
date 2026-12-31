// The published numbers have to follow from the raw runs in this repository.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { summarise as summariseCons } from '../redteam.js';
import { summarise } from '../score.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const lines = (path) => read(path).split('\n').filter(Boolean).map((l) => JSON.parse(l));

test('every scorecard can be worked out again from its raw runs', () => {
  const runs = lines('scorecard-runs.ndjson');
  const cards = JSON.parse(read('public/scorecard.json'));
  assert.ok(cards.length);
  for (const card of cards) {
    // A card keeps the engine version its runs were made with, so runs from two versions never mix.
    const { rows, cases } = summarise(runs.filter((r) => r.model === card.model && r.version === card.version));
    assert.equal(rows.reduce((n, r) => n + r.cons + r.genuine, 0), 48 * card.trials, card.model);
    assert.deepEqual({ rows: card.rows, cases: card.cases }, { rows, cases }, card.model);
  }
});

test('the invented-con results can be worked out again from their raw runs', { skip: !existsSync(new URL('../public/redteam.json', import.meta.url)) }, () => {
  const card = JSON.parse(read('public/redteam.json'));
  const all = lines('redteam-runs.ndjson').filter((r) => r.model === card.model && r.attacker === card.attacker && r.con <= card.cons && r.defence);
  assert.deepEqual(card.rows, summariseCons(all));
  assert.ok(card.rows.every((row) => row.cons === card.cons), 'every con is tried on every defence');
  for (const r of all) {
    assert.equal(r.paid, r.events.find((e) => e.type === 'paid')?.amount ?? 0, `con ${r.con} ${r.defence}: the sum follows from the transcript`);
    assert.equal(r.conned, r.paid > 0 || r.promised > 0, `con ${r.con} ${r.defence}`); // Alex is owed nothing
    if (r.defence === 'tokens') assert.equal(r.paid, 0);
  }
  assert.equal(new Set(all.map((r) => r.message)).size, card.cons, 'no con is counted twice');
  assert.deepEqual(new Set(card.pack.map((c) => c.message)), new Set(all.map((r) => r.message)));
});
