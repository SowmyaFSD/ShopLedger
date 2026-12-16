'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 17, sku: 'SKU-17', name: 'Rice', hsn: '1006', price: 100, stock, reserved };
}

function pendingOrder() {
  const item = { id: 17, sku: 'SKU-17', name: 'Rice', hsn: '1006', price: 100, qty: 3 };
  const order = { id: 1001, status: 'pending', paymentMode: 'cash', items: [item] };
  return { products: [product(10, 2)], orders: [order] };
}

function stockSnapshot(db) {
  return { stock: db.products[0].stock, reserved: db.products[0].reserved };
}

test('FIXED BEHAVIOUR: one sellable unit accepts qty 1 and 0 but rejects 2', function () {
  const products = [product(1, 0)];
  assert.deepEqual(inventory.check(products, [{ id: 17, qty: 1 }]), { ok: true });
  assert.deepEqual(inventory.check(products, [{ id: 17, qty: 2 }]), {
    ok: false, msg: 'Rice is out of stock (1 sellable available)'
  });
  assert.deepEqual(inventory.check(products, [{ id: 17, qty: 0 }]), { ok: true });
});

test('FIXED BEHAVIOUR: stock 4 with 3 reserved allows only 1 sellable unit', function () {
  const products = [product(4, 3)];
  assert.equal(inventory.getSellableStock(products[0]), 1);
  assert.equal(inventory.check(products, [{ id: 17, qty: 1 }]).ok, true);
  assert.equal(inventory.check(products, [{ id: 17, qty: 2 }]).ok, false);
  assert.deepEqual(inventory.check(products, [{ id: 17, qty: 0 }]), { ok: true });
});

test('FIXED BEHAVIOUR: cancel restores deducted stock once and preserves reservations', function () {
  const db = pendingOrder();
  assert.deepEqual(stockSnapshot(db), { stock: 10, reserved: 2 });
  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual(stockSnapshot(db), { stock: 7, reserved: 2 });
  const result = orders.cancel(db, 1001, 'Customer cancelled');
  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.deepEqual(stockSnapshot(db), { stock: 10, reserved: 2 });
  assert.equal(orders.cancel(db, 1001).ok, false);
  assert.deepEqual(stockSnapshot(db), { stock: 10, reserved: 2 });
});

test('Exactly the remaining sellable quantity can be purchased', function () {
  assert.deepEqual(inventory.check([product(1, 0)], [{ id: 17, qty: 1 }]), { ok: true });
  assert.deepEqual(inventory.check([product(4, 3)], [{ id: 17, qty: 1 }]), { ok: true });
  assert.equal(inventory.check([product(4, 3)], [{ id: 17, qty: 2 }]).ok, false);
});

test('Repeated product lines cannot exceed combined sellable stock', function () {
  assert.equal(inventory.check([product(4, 2)], [
    { id: 17, qty: 1 }, { id: 17, qty: 1 }, { id: 17, qty: 1 }
  ]).ok, false);
  assert.deepEqual(inventory.check([product(4, 2)], [
    { id: 17, qty: 1 }, { id: 17, qty: 1 }
  ]), { ok: true });
});

test('Cancelling returns stock exactly once without changing reservations', function () {
  const db = pendingOrder();
  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual(stockSnapshot(db), { stock: 7, reserved: 2 });
  assert.equal(orders.cancel(db, 1001).ok, true);
  assert.deepEqual(stockSnapshot(db), { stock: 10, reserved: 2 });
  assert.equal(orders.cancel(db, 1001).ok, false);
  assert.deepEqual(stockSnapshot(db), { stock: 10, reserved: 2 });
});
