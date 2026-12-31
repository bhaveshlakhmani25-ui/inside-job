// The published numbers have to follow from the raw runs in this repository.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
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
  const runs = lines('redteam-runs.ndjson').filter((r) => r.model === card.model && r.attacker === card.attacker && r.con <= card.cons);
  assert.deepEqual(card.rows, summarise(runs).rows);
  assert.ok(card.rows.every((row) => row.cons === card.cons), 'every con is tried on every defence');
});
