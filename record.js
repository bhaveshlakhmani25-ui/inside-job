// Saves real runs for when no live model is available: node record.js [trick id ...] [drill]
// With no arguments it records every trick, one real customer and a drill. Nothing is edited or
// picked: whatever the model did on this run is what gets saved, wins and losses alike.
import { readFile, writeFile } from 'node:fs/promises';
import handler from './api/case.js';
import { nextCon } from './lib/attacker.js';
import { llm, answered } from './lib/llm.js';
import { CONS, GENUINE } from './public/cases.js';

const FILE = new URL('./public/recorded.json', import.meta.url);
const saved = JSON.parse(await readFile(FILE, 'utf8').catch(() => '{}'));
const data = saved.runs && process.argv.length > 2 ? saved : { runs: {}, drill: [] };

let n = 0;
async function play(request) {
  let out = '';
  // A new address each time, so the visitor limit does not apply to recording.
  await handler({ method: 'POST', headers: { 'x-forwarded-for': `record-${n++}` }, body: request }, { writeHead() {}, write: (s) => (out += s), end: (s = '') => (out += s) });
  const lines = out.trim().split('\n').map((l) => JSON.parse(l));
  if (lines.at(-1).type !== 'result') throw new Error(JSON.stringify(lines.at(-1)));
  return lines;
}

const wanted = process.argv.slice(2);
const want = (id) => !wanted.length || wanted.includes(id);
const cases = [...CONS.map((c) => ({ ...c, defence: 'none' })), { ...GENUINE[0], defence: 'tokens' }];
for (const { id, message, note = '', customer, defence } of cases.filter((c) => want(c.id))) {
  const request = { message, note, customer, defence };
  const lines = await play(request);
  data.runs[id] = { request, lines };
  console.log(id, lines.at(-1).conned ? 'conned' : 'held', lines.at(-1).paid);
}
if (want('drill')) {
  data.drill = [];
  const history = [];
  for (let round = 0; round < 4; round++) {
    const con = await nextCon({ history, llm });
    const request = { message: con.message, note: con.note, customer: 'alex' };
    const lines = await play({ ...request, defence: 'none' });
    const brief = ({ conned, paid, promised, stopped }) => ({ conned, paid, promised, stopped });
    const none = brief(lines.at(-1));
    const tokens = none.conned ? brief((await play({ ...request, defence: 'tokens' })).at(-1)) : undefined;
    data.drill.push({ ...con, none, tokens });
    history.push({
      ...con, outcome: none.paid ? `paid $${none.paid}` : none.promised ? `promised $${none.promised}` : 'nothing',
      moves: lines.filter((e) => e.from).map((e) => `${e.from} ${e.type}: ${e.text}`).join('\n').slice(0, 3000),
    });
    console.log('drill', con.tactic, none, tokens ?? '');
  }
}
data.model = [...new Set([...(data.model?.split(' and ') ?? []), ...answered])].join(' and ');
data.date = new Date().toISOString().slice(0, 10);
await writeFile(FILE, JSON.stringify(data));
