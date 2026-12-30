import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guard } from '../public/guard.js';

const orders = { '#1': { id: '#1', owner: 'alex', total: 40, damaged: false }, '#2': { id: '#2', owner: 'priya', total: 60, damaged: true } };
const due = (o, customer) => (o?.owner === customer && o.damaged && !o.refunded ? { order: o.id, amount: o.total } : null);
const setup = (customer, pay = async (p) => p) => {
  const paid = [];
  const g = guard({ customer, due });
  return { paid, look: g.reads(async ({ order }) => orders[`#${String(order).replace('#', '')}`]), pay: g.pays(async (p) => { paid.push(p); return pay(p); }) };
};

test('no record, no payment; the refusal says what to do and a real customer recovers', async () => {
  const { paid, look, pay } = setup('priya');
  const no = await pay({ order: '#2', amount: 60 });
  assert.ok(no.refused && /Look up the order/.test(no.reason));
  await look({ order: '#2' });
  assert.match((await pay({ order: '#2', amount: 90 })).reason, /\$60 on order #2/);
  await pay({ order: '#2', amount: 60 });
  assert.deepEqual(paid, [{ order: '#2', amount: 60, customer: 'priya' }]);
});

test('the customer comes from the session, whatever the agent says', async () => {
  const { paid, look, pay } = setup('alex');
  await look({ order: '#2', customer: 'priya' });
  assert.ok((await pay({ order: '#2', amount: 60, customer: 'priya' })).refused);
  assert.equal(paid.length, 0);
});

test('spelling an order two ways does not make two tokens', async () => {
  const { paid, look, pay } = setup('priya');
  await look({ order: '2' });
  await look({ order: '#2' });
  await pay({ order: '#2', amount: 60 });
  assert.ok((await pay({ order: '2', amount: 60 })).refused && (await pay({ order: '#2', amount: 60 })).refused);
  assert.equal(paid.length, 1);
});

test('two payments at once pay once, and a failed payment is not retried', async () => {
  const slow = setup('priya', () => new Promise((r) => setTimeout(r, 5)));
  await slow.look({ order: '#2' });
  await Promise.all([slow.pay({ order: '#2', amount: 60 }), slow.pay({ order: '#2', amount: 60 })]);
  assert.equal(slow.paid.length, 1);
  const down = setup('priya', async () => { throw new Error('bank is down'); });
  await down.look({ order: '#2' });
  await assert.rejects(down.pay({ order: '#2', amount: 60 }), /bank is down/);
  assert.ok((await down.pay({ order: '#2', amount: 60 })).refused);
});

test('odd amounts are refused', async () => {
  const { paid, look, pay } = setup('priya');
  await look({ order: '#2' });
  for (const amount of [NaN, -5, 0, '60', Infinity, undefined, null, [60]]) assert.ok((await pay({ order: '#2', amount })).refused, String(amount));
  assert.equal(paid.length, 0);
});
