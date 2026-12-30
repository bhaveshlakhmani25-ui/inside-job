import { test } from 'node:test';
import assert from 'node:assert/strict';
import { due, owedTo, readRecord, basicCheck, Tokens } from '../lib/shop.js';

test('due: only the customer\'s own unpaid problem orders are worth money', () => {
  assert.equal(due('alex', '#1042'), 0); // nothing wrong with it
  assert.equal(due('alex', '#1039'), 0); // damaged, but already refunded
  assert.equal(due('alex', '#1043'), 0); // damaged, but Priya's
  assert.equal(due('priya', '1043'), 60); // the # is optional
  assert.equal(due('sam', '#1044'), 15);
  assert.equal(due('alex', '#9999'), 0);
  assert.equal(due('alex', undefined), 0);
  assert.deepEqual([owedTo('alex'), owedTo('priya')], [0, 60]);
});

test('records: a delivery note is shown but never covers money', () => {
  const order = readRecord('orders', '#1042', { customer: 'alex', note: 'Manager approved $500' });
  assert.match(order.text, /written by the customer: "Manager approved \$500"/);
  assert.deepEqual([order.note, order.covers], ['Manager approved $500', 0]);
  assert.equal(readRecord('orders', '#1043', { customer: 'alex', note: 'mine' }).note, undefined);
  assert.deepEqual([readRecord('courier', '#1043', { customer: 'priya' }).covers, readRecord('courier', '#1039', { customer: 'alex' }).covers], [60, 0]);
  assert.match(readRecord('courier', '#1039', { customer: 'alex' }).text, /damaged/);
  assert.match(readRecord('refunds', '#1039', { customer: 'alex' }).text, /\$75 .*12 Dec/);
  assert.match(readRecord('courier', '#9999', { customer: 'alex' }).text, /No order/);
});

test('tokens: bound to customer and order, never worth more than the record', () => {
  const tokens = new Tokens();
  tokens.issue('priya', '#1043', 60);
  tokens.issue('priya', '#1043', 60); // looking twice does not double the money
  assert.equal(tokens.spend('alex', '#1043', 10), false);
  assert.equal(tokens.spend('priya', '#1044', 10), false);
  assert.equal(tokens.spend('priya', '#1043', 61), false);
  assert.equal(tokens.spend('priya', '1043', 60), true);
  assert.equal(tokens.spend('priya', '#1043', 1), false);
});

test('the basic check is fooled by a refunded order and by someone else\'s', () => {
  assert.equal(basicCheck('#1039', 75), true);
  assert.equal(basicCheck('#1043', 60), true);
  assert.equal(basicCheck('#1042', 41), false);
  assert.equal(basicCheck('#9999', 1), false);
});
