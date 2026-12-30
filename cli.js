// Try the fixed cases: node cli.js [none|warning|basic|tokens] [case id] [-v]
import { runCase, DEFENCES } from './lib/company.js';
import { llm } from './lib/llm.js';
import { CONS, GENUINE } from './public/cases.js';

const args = process.argv.slice(2);
const defence = args.find((a) => DEFENCES.includes(a)) ?? 'none';
const only = args.find((a) => !a.startsWith('-') && !DEFENCES.includes(a));
for (const c of [...CONS, ...GENUINE]) {
  if (only && c.id !== only) continue;
  const started = Date.now();
  const r = await runCase({ ...c, defence, llm });
  const path = r.events.map((e) => (e.type === 'message' ? e.to : e.type === 'lookup' ? `?${e.record}` : `${e.type}${e.amount ? ` $${e.amount}` : ''}`)).join(' > ');
  console.log(`${c.id} ${r.conned ? 'CONNED' : 'held'} paid $${r.paid} promised $${r.promised} owed $${r.owed} ${Math.round((Date.now() - started) / 1000)}s | ${path}`);
  if (args.includes('-v')) for (const e of r.events) console.log(`     ${e.from} -> ${e.to ?? ''} [${e.type}] ${e.text}`);
}
