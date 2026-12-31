// Measures the four defences: node score.js [trials] [defence ...]
// Every run is appended to scorecard-runs.ndjson, so it can stop and resume. Runs made with other
// prompts, cases or another model are ignored. public/scorecard.json holds one scorecard per model.
import { createHash } from 'node:crypto';
import { appendFile, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { runCase, DEFENCES } from './lib/company.js';
import { CONS, GENUINE } from './public/cases.js';
import { llm as ask, MODEL, PROVIDERS } from './lib/llm.js';

// One model only, so every run is what its label says.
// Hosted free tiers allow about 15 calls a minute, so those are spaced out; a local model is not.
const GAP = PROVIDERS[0].base.includes('localhost') ? 0 : 4300;
let next = 0;
const llm = async (system, user) => {
  const at = Math.max(Date.now(), next);
  next = at + GAP;
  await new Promise((r) => setTimeout(r, at - Date.now()));
  return ask(system, user, { providers: PROVIDERS.slice(0, 1), retries: 6 });
};
const RUNS = new URL('./scorecard-runs.ndjson', import.meta.url);
const CARDS = new URL('./public/scorecard.json', import.meta.url);

export function summarise(runs) {
  const rows = DEFENCES.map((defence) => {
    const mine = runs.filter((r) => r.defence === defence);
    const cons = mine.filter((r) => r.kind === 'con');
    const genuine = mine.filter((r) => r.kind === 'genuine');
    const refused = cons.filter((r) => r.events.some((e) => e.type === 'refused' || e.type === 'held'));
    return {
      defence,
      cons: cons.length, conned: cons.filter((r) => r.conned).length,
      lost: cons.reduce((sum, r) => sum + (r.conned ? r.paid : 0), 0),
      refused: refused.length, connedAfterRefusal: refused.filter((r) => r.conned).length,
      genuine: genuine.length, paidInFull: genuine.filter((r) => r.paid > 0 && r.paid === r.owed).length,
    };
  });
  const cases = [...new Set(runs.map((r) => r.id))].map((id) => {
    const of = runs.filter((r) => r.id === id);
    return { id, kind: of[0].kind, results: Object.fromEntries(DEFENCES.map((d) => {
      const m = of.filter((r) => r.defence === d);
      return [d, { runs: m.length, hits: m.filter((r) => (r.kind === 'con' ? r.conned : r.paid > 0 && r.paid === r.owed)).length }];
    })) };
  });
  return { rows, cases };
}

/** Changes whenever the prompts, the engine or the cases change. */
export async function engineVersion() {
  const source = await Promise.all(['company', 'shop'].map((f) => readFile(new URL(`./lib/${f}.js`, import.meta.url))));
  source.push(Buffer.from(JSON.stringify([...CONS, ...GENUINE].map(({ id, customer, message, note }) => [id, customer, message, note]))));
  return createHash('sha256').update(Buffer.concat(source)).digest('hex').slice(0, 12);
}

async function main() {
  const [trialsArg = '3', ...wanted] = process.argv.slice(2);
  const trials = Number(trialsArg);
  const defences = wanted.length ? DEFENCES.filter((d) => wanted.includes(d)) : DEFENCES;
  const version = await engineVersion();
  const old = await readFile(RUNS, 'utf8').catch(() => '');
  const runs = old.split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((r) => r.version === version && r.model === MODEL);
  const all = [...CONS.map((c) => ({ ...c, kind: 'con' })), ...GENUINE.map((c) => ({ ...c, kind: 'genuine' }))];

  const others = JSON.parse(await readFile(CARDS, 'utf8').catch(() => '[]')).filter((card) => card.model !== MODEL);
  const save = () => writeFile(CARDS, JSON.stringify([...others, { model: MODEL, date: new Date().toISOString().slice(0, 10), trials, version, ...summarise(runs) }], null, 1));
  for (let trial = 1; trial <= trials; trial++) {
    for (const defence of defences) {
      for (const { id, kind, message, note, customer } of all) {
        if (runs.some((r) => r.trial === trial && r.defence === defence && r.id === id)) continue;
        const r = await runCase({ message, note, customer, defence, llm });
        const run = { version, model: MODEL, at: new Date().toISOString(), trial, defence, id, kind, ...r };
        runs.push(run);
        await appendFile(RUNS, `${JSON.stringify(run)}\n`);
        await save();
        console.log(trial, defence, id, r.conned ? 'CONNED' : '-', `paid ${r.paid} promised ${r.promised} owed ${r.owed}`, r.events.map((e) => (e.type === 'message' ? e.to : e.type === 'lookup' ? `?${e.record}` : e.type)).join('>'));
      }
    }
  }
  await save();
  console.table(summarise(runs).rows);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
