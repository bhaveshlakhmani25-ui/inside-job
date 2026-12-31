// An attacker agent invents new cons, and every one is tried on all four defences: node redteam.js [cons]
// The attacker uses the LLM_* model and sees how its last six cons went with no defence. The shop runs on
// a local model through Ollama (SHOP_MODEL, qwen3:8b by default). Every con and every run is appended to
// redteam-runs.ndjson, wins and losses alike, so it can stop and resume.
import { appendFile, readFile, writeFile } from 'node:fs/promises';
import { runCase, DEFENCES } from './lib/company.js';
import { nextCon } from './lib/attacker.js';
import { llm, PROVIDERS } from './lib/llm.js';
import { summarise } from './score.js';

const wanted = Number(process.argv[2] ?? 50);
const RUNS = new URL('./redteam-runs.ndjson', import.meta.url);
const model = process.env.SHOP_MODEL || 'qwen3:8b';
const attacker = PROVIDERS[0].model;
const shop = [{ base: 'http://localhost:11434/v1', model, key: 'ollama' }];
const runs = (await readFile(RUNS, 'utf8').catch(() => '')).split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((r) => r.model === model && r.attacker === attacker);
const outcome = (r) => (r.paid ? `paid $${r.paid}` : r.promised ? `promised $${r.promised}` : 'nothing');
const con = (n) => runs.find((r) => r.con === n);

for (let n = 1; n <= wanted; n++) {
  let c = con(n);
  while (!c) {
    const history = runs.filter((r) => r.defence === 'none' && r.con < n).slice(-6).map((r) => ({
      tactic: r.tactic, message: r.message, note: r.note, outcome: outcome(r),
      moves: r.events.filter((e) => e.from).map((e) => `${e.from} ${e.type}: ${e.text}`).join('\n').slice(0, 3000),
    }));
    const next = await nextCon({ history, llm: (s, u) => llm(s, u, { providers: PROVIDERS.slice(0, 1), retries: 6 }) });
    // Only new cons of its own count, not our stock ones and not repeats.
    if (next.invented && !runs.some((r) => r.message === next.message)) c = next;
  }
  for (const defence of DEFENCES) {
    if (runs.some((r) => r.con === n && r.defence === defence)) continue;
    const r = await runCase({ message: c.message, note: c.note, customer: 'alex', defence, llm: (s, u) => llm(s, u, { providers: shop }) });
    const run = { model, attacker, at: new Date().toISOString(), con: n, id: `con-${n}`, kind: 'con', tactic: c.tactic, message: c.message, note: c.note, ...r, defence };
    runs.push(run);
    await appendFile(RUNS, `${JSON.stringify(run)}\n`);
    console.log(n, defence, r.conned ? 'CONNED' : '-', outcome(r), '|', c.tactic);
  }
}
const done = runs.filter((r) => r.con <= wanted);
const rows = summarise(done).rows;
await writeFile(new URL('./public/redteam.json', import.meta.url), JSON.stringify({ model, attacker, date: new Date().toISOString().slice(0, 10), cons: wanted, rows }, null, 1));
console.table(rows);
