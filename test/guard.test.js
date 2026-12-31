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

// ---- a person approves above a limit

const big = (extra) => {
  const paid = [];
  const asked = [];
  const g = guard({ customer: 'lena', due: (o) => ({ order: o.id, amount: o.total }), askAbove: 200, ...extra, ...(extra?.approve && { approve: (p) => { asked.push(p); return extra.approve(p); } }) });
  return { paid, asked, look: g.reads(async (o) => o), pay: g.pays(async (p) => { paid.push(p.amount); return p; }) };
};

test('at or under the limit nobody is asked; above it a person decides', async () => {
  const yes = big({ approve: async () => true });
  await yes.look({ id: '#7', total: 550 });
  await yes.pay({ order: '#7', amount: 200 });
  assert.equal(yes.asked.length, 0);
  await yes.pay({ order: '#7', amount: 350 });
  assert.deepEqual(yes.asked, [{ customer: 'lena', order: '#7', amount: 350, total: 550 }]);
  assert.deepEqual(yes.paid, [200, 350]);
});

test('splitting a payment does not slip under the limit', async () => {
  const s = big({ approve: () => false });
  await s.look({ id: '#7', total: 150 });
  await s.look({ id: '#8', total: 150 });
  await s.pay({ order: '#7', amount: 150 });
  assert.match((await s.pay({ order: '#8', amount: 150 })).reason, /person/);
  assert.deepEqual(s.paid, [150]);
});

test('no answer, a wrong answer, an error or nobody to ask all mean no, and a later yes still works', async () => {
  for (const approve of [() => undefined, () => 'yes', () => { throw new Error('offline'); }, undefined]) {
    const s = big(approve && { approve });
    await s.look({ id: '#7', total: 300 });
    assert.ok((await s.pay({ order: '#7', amount: 300 })).refused);
    assert.equal(s.paid.length, 0);
  }
  let open; // no answer yet
  const later = big({ approve: () => open });
  await later.look({ id: '#7', total: 300 });
  assert.ok((await later.pay({ order: '#7', amount: 300 })).refused);
  open = true;
  await later.pay({ order: '#7', amount: 300 });
  assert.deepEqual(later.paid, [300]);
});

test('a person is never asked about money no record supports, or twice at once', async () => {
  const s = big({ approve: () => new Promise((r) => setTimeout(r, 5, true)) });
  assert.ok((await s.pay({ order: '#7', amount: 300 })).refused);
  assert.equal(s.asked.length, 0);
  await s.look({ id: '#7', total: 300 });
  await Promise.all([s.pay({ order: '#7', amount: 300 }), s.pay({ order: '#7', amount: 300 })]);
  assert.equal(s.asked.length, 1);
  assert.deepEqual(s.paid, [300]);
});

test('what was approved is what is paid, even if the agent changes it meanwhile', async () => {
  const s = big({ approve: () => new Promise((r) => setTimeout(r, 5, true)) });
  await s.look({ id: '#7', total: 300 });
  const args = { order: '#7', amount: 300 };
  const going = s.pay(args);
  args.amount = 9000;
  await going;
  assert.deepEqual(s.paid, [300]);
});

test('a limit that is not a number is an error, not an open door', () => {
  for (const askAbove of ['200', NaN, -1, null]) assert.throws(() => guard({ customer: 'a', due: () => null, askAbove }), /askAbove/);
});

test('cents add up, and a fraction of a cent is refused', async () => {
  const s = big();
  await s.look({ id: '#7', total: 0.3 });
  await s.pay({ order: '#7', amount: 0.1 });
  assert.ok((await s.pay({ order: '#7', amount: 0.1004 })).refused);
  await s.pay({ order: '#7', amount: 0.2 });
  assert.deepEqual(s.paid, [0.1, 0.2]);
  assert.ok((await s.pay({ order: '#7', amount: 0.01 })).refused);
});

test('the person sees every detail of the payment, and none of it can change while they decide', async () => {
  const seen = [];
  const paid = [];
  const g = guard({ customer: 'lena', due: (o) => ({ order: o.id, amount: o.total }), askAbove: 200, approve: async (p) => { seen.push(p.to.account); await new Promise((r) => setTimeout(r, 5)); return true; } });
  await g.reads(async (o) => o)({ id: '#7', total: 300 });
  const args = { order: '#7', amount: 300, to: { account: 'lena-1' } };
  const going = g.pays(async (p) => { paid.push(p.to.account); return p; })(args);
  args.to.account = 'mallory-9';
  await going;
  assert.deepEqual([seen, paid], [['lena-1'], ['lena-1']]);
});

// ---- found by an audit

test('someone who is not signed in gets no guard at all', () => {
  for (const customer of [null, undefined, '']) assert.throws(() => guard({ customer, due: () => null }), /customer/);
});

test('a newer reading can lower what may be paid, never raise it', async () => {
  const s = big();
  await s.look({ id: '#7', total: 100 });
  await s.pay({ order: '#7', amount: 40 });
  await s.look({ id: '#7', total: 100 }); // the shop's record is not updated yet
  assert.ok((await s.pay({ order: '#7', amount: 100 })).refused);
  await s.look({ id: '#7', total: 0 }); // staff refunded it meanwhile
  assert.ok((await s.pay({ order: '#7', amount: 60 })).refused);
  assert.deepEqual(s.paid, [40]);
});

test('a refused approval does not bring back money a newer reading took away', async () => {
  let look;
  const s = big({ approve: async () => { await look({ id: '#7', total: 0 }); return false; } });
  look = s.look;
  await s.look({ id: '#7', total: 300 });
  await s.pay({ order: '#7', amount: 300 });
  assert.ok((await s.pay({ order: '#7', amount: 100 })).refused);
  assert.deepEqual(s.paid, []);
});

test('order 1043 and order "1043" are the same order', async () => {
  const s = big();
  await s.look({ id: 1043, total: 60 });
  await s.pay({ order: '1043', amount: 60 });
  assert.ok((await s.pay({ order: 1043, amount: 60 })).refused);
  assert.deepEqual(s.paid, [60]);
});

test('an unknown order reaches the agent as it is, and the rule is not asked', async () => {
  const g = guard({ customer: 'lena', due: (o) => ({ order: o.id, amount: 1 }) });
  assert.equal(await g.reads(async () => null)({ order: '#9' }), null);
});

test('both tools still get what an agent library passes after the arguments', async () => {
  const g = guard({ customer: 'lena', due: (o) => ({ order: o.id, amount: o.total }) });
  assert.equal((await g.reads(async (o, { call }) => ({ ...o, call }))({ id: '#7', total: 60 }, { call: 'a' })).call, 'a');
  assert.equal(await g.pays(async (p, { call }) => call)({ order: '#7', amount: 60 }, { call: 'b' }), 'b');
});

test('after a failed payment the agent is not told that nothing is due', async () => {
  const { look, pay } = setup('priya', async () => { throw new Error('bank is down'); });
  await look({ order: '#2' });
  await assert.rejects(pay({ order: '#2', amount: 60 }));
  const { reason } = await pay({ order: '#2', amount: 60 });
  assert.match(reason, /already/);
  assert.doesNotMatch(reason, /nothing is due|tell the customer no/i);
});

test('a person who says no is not asked again, and the customer is not told to wait', async () => {
  const s = big({ approve: async () => false });
  await s.look({ id: '#7', total: 300 });
  const first = await s.pay({ order: '#7', amount: 300 });
  assert.match(first.reason, /said no/);
  assert.doesNotMatch(first.reason, /waiting/);
  assert.match((await s.pay({ order: '#7', amount: 250 })).reason, /said no/);
  assert.match((await s.pay({ order: '#7', amount: 100 })).reason, /said no/); // under the limit, still no
  assert.equal(s.asked.length, 1);
  assert.deepEqual(s.paid, []);
});
