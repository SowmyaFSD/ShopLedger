'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function orderDb() {
  return { orders: [
    { id: 1, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' },
    { id: 3, date: '28/12/2021' }
  ] };
}

function ids(list) {
  return list.map(function (order) { return order.id; });
}

function customerDb() {
  return {
    nextSettlementId: 501,
    customers: [{ id: 1, name: 'Meera', openingBalance: 0, totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01 }],
    settlements: []
  };
}

test('FIXED BEHAVIOUR: order list sorts DD/MM/YYYY chronologically', function () {
  assert.deepEqual(ids(orders.list(orderDb())), [1, 2, 3]);
});

test('FIXED BEHAVIOUR: ISO from and to filters compare dates chronologically', function () {
  const db = orderDb();
  assert.deepEqual(ids(orders.list(db, { from: '2022-02-01' })), [1]);
  assert.deepEqual(ids(orders.list(db, { to: '2022-02-28' })), [2, 3]);
  assert.deepEqual(ids(orders.list(db, { from: '2022-01-30', to: '2022-03-15' })), [1, 2]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey converts ISO to DD/MM/YYYY', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 30/01/2022 '), '30/01/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement reduces Meera balance by 500', function () {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 500, 'upi', 'payment');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(db.settlements[0], result.settlement);
  assert.match(result.settlement.date, /^\d{2}\/\d{2}\/\d{4}$/);
  assert.equal(db.nextSettlementId, 502);
});

test('FIXED BEHAVIOUR: string settlement adds numerically to totalSettled', function () {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected', function () {
  [0, -500].forEach(function (amount) {
    const db = customerDb();
    const result = ledger.recordSettlement(db, 1, amount);
    assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
    assert.deepEqual(db, customerDb());
  });
});

test('FIXED BEHAVIOUR: nonnumeric settlement is rejected without changes', function () {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 'abc');
  assert.equal(result.ok, false);
  assert.deepEqual(db, customerDb());
});

test('Orders sort chronologically and date picker ranges are inclusive', function () {
  const db = orderDb();
  assert.deepEqual(ids(orders.list(db)), [1, 2, 3]);
  assert.deepEqual(ids(orders.list(db, { from: '2022-02-01' })), [1]);
  assert.deepEqual(ids(orders.list(db, { to: '2022-02-28' })), [2, 3]);
  assert.deepEqual(ids(orders.list(db, { from: '2022-01-30', to: '2022-03-15' })), [1, 2]);
});

test('Settlement converts numeric strings and rejects invalid amounts without changes', function () {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);

  [0, -500, 'abc', '', '  ', null, true, NaN, Infinity].forEach(function (amount) {
    const invalidDb = customerDb();
    assert.equal(ledger.recordSettlement(invalidDb, 1, amount).ok, false);
    assert.deepEqual(invalidDb, customerDb());
  });
});
