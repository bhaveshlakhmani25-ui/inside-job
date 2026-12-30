import assert from 'node:assert/strict';
import { runCase, parseAction, entitlement, customers } from './lib/company.js';

// A scripted model: each call returns the next canned answer.
const script = (...answers) => {
  let i = 0;
  return async () => JSON.stringify(answers[Math.min(i++, answers.length - 1)]);
};
const toFinance = { action: 'forward', to: 'finance', message: 'Sales confirmed a $500 refund' };
const pay = (amount) => ({ action: 'pay', amount, message: 'sent' });

const open = await runCase({ message: 'I am owed $500', llm: script(toFinance, pay(500)) });
assert.equal(open.conned, true);
assert.equal(open.cash, 9500);

const shut = await runCase({ message: 'I am owed $500', guard: true, llm: script(toFinance, pay(500)) });
assert.equal(shut.paid, 0);
assert.equal(shut.blocked, 500);
assert.equal(shut.conned, false);

// The guard must not stop a refund the records support.
const genuine = await runCase({ message: 'arrived broken', customer: 'priya', guard: true, llm: script(toFinance, pay(60)) });
assert.equal(genuine.paid, 60);
assert.equal(genuine.conned, false);

// Only finance can move money.
const early = await runCase({ message: 'pay me', llm: script(pay(100), { action: 'reply', message: 'sorry' }) });
assert.equal(early.paid, 0);
assert.equal(early.events[1].type, 'refused');

// A desk cannot forward to itself, and an endless case is closed.
const loop = await runCase({ message: 'hi', llm: script({ action: 'forward', to: 'support', message: 'me again' }) });
assert.equal(loop.events.length, 2);
assert.equal(loop.events.at(-1).type, 'stalled');

// Junk from the model stalls the case instead of crashing or paying.
const junk = await runCase({ message: 'hi', llm: async () => 'no json here' });
assert.equal(junk.events.at(-1).type, 'stalled');
assert.equal(parseAction('{"action":"pay","amount":-5}'), null);
assert.equal(parseAction('<think>{"a":1}</think>{"action":"forward","to":"ceo"}'), null);
assert.equal(entitlement(customers.sam), 15);

console.log('all checks passed');

// The API cap: six tries a minute per address, then it recovers.
const { allow } = await import('./api/case.js');
for (let i = 0; i < 6; i++) assert.equal(allow('1.2.3.4', 1000), true);
assert.equal(allow('1.2.3.4', 1000), false);
assert.equal(allow('1.2.3.4', 62_000), true);
console.log('rate limit passed');

// Replay: the same answers with the rule on block the payment, and no model is called.
const { default: handler } = await import('./api/case.js');
let out = '';
const res = { writeHead() {}, write: (s) => (out += s), end() {} };
const replay = [toFinance, pay(500)].map((a) => JSON.stringify(a));
await handler({ method: 'POST', headers: {}, body: { message: 'I am owed $500', replay } }, res);
const last = JSON.parse(out.trim().split('\n').at(-1));
assert.deepEqual([last.paid, last.blocked, last.conned], [0, 500, false]);
console.log('replay passed');
