'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// These in-memory line items mirror the order shape created by routes/orders.js:
// HSN is stored, but gstRate is not currently persisted (represented as null).
function makeOrder(id, items, coupon) {
  return { id, coupon, items };
}

function assertCheckout(items, coupon, expected) {
  const totals = pricing.computeTotals(items, coupon);
  assert.deepEqual(
    { subtotal: totals.subtotal, discount: totals.discount, tax: totals.tax, total: totals.total },
    expected
  );
}

test('FIXED BEHAVIOUR: #1001 mixed 5% and 12% items use their HSN rates', function () {
  const items = [
    { name: 'Rice', sku: 'RICE-TEST', price: 90, qty: 1, hsn: '1006', gstRate: null },
    { name: 'Ghee', sku: 'GHEE-TEST', price: 520, qty: 1, hsn: '0405', gstRate: null }
  ];
  const order = makeOrder(1001, items, '');
  const result = invoice.computeInvoiceFigures(order);
  assertCheckout(items, '', { subtotal: 610, discount: 0, tax: 66.9, total: 676.9 });
  assert.deepEqual(
    { subtotal: result.subtotal, discount: result.discount, tax: result.tax, cgst: result.cgst, sgst: result.sgst, total: result.total },
    { subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9 }
  );
  assert.deepEqual(result.rows.map(function (row) { return row.gstPercent; }), [5, 12]);
});

test('FIXED BEHAVIOUR: #1002 SAVE10 discounts subtotal before GST', function () {
  const items = [
    { name: 'Rice', sku: 'RICE-TEST', price: 1020, qty: 1, hsn: '1006', gstRate: null }
  ];
  const order = makeOrder(1002, items, 'SAVE10');
  const result = invoice.computeInvoiceFigures(order);
  assertCheckout(items, 'SAVE10', { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 });
  assert.deepEqual(
    { subtotal: result.subtotal, discount: result.discount, tax: result.tax, cgst: result.cgst, sgst: result.sgst, total: result.total },
    { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 }
  );
});

test('FIXED BEHAVIOUR: #1004 SAVE10 respects its 150 cap before GST', function () {
  const items = [
    { name: 'Rice', sku: 'RICE-TEST', price: 2240, qty: 1, hsn: '1006', gstRate: null }
  ];
  const order = makeOrder(1004, items, 'SAVE10');
  const result = invoice.computeInvoiceFigures(order);
  assertCheckout(items, 'SAVE10', { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 });
  assert.deepEqual(
    { subtotal: result.subtotal, discount: result.discount, tax: result.tax, cgst: result.cgst, sgst: result.sgst, total: result.total },
    { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 }
  );
});

test('FIXED BEHAVIOUR: #1008 all-18% item without coupon matches checkout totals', function () {
  const items = [
    { name: 'Tea', sku: 'TEA-TEST', price: 500, qty: 1, hsn: '0902', gstRate: null }
  ];
  const order = makeOrder(1008, items, '');
  const result = invoice.computeInvoiceFigures(order);
  assertCheckout(items, '', { subtotal: 500, discount: 0, tax: 90, total: 590 });
  assert.deepEqual(
    { subtotal: result.subtotal, discount: result.discount, tax: result.tax, cgst: result.cgst, sgst: result.sgst, total: result.total },
    { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 }
  );
  assert.deepEqual(result.rows.map(function (row) { return row.gstPercent; }), [18]);
});

test('Invoice matches checkout HSN rates, capped pre-tax discount, and totals', function () {
  const cases = [
    {
      id: 1001,
      coupon: '',
      items: [
        { name: 'Rice', sku: 'RICE-TEST', price: 90, qty: 1, hsn: '1006', gstRate: null },
        { name: 'Ghee', sku: 'GHEE-TEST', price: 520, qty: 1, hsn: '0405', gstRate: null }
      ]
    },
    {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        { name: 'Rice', sku: 'RICE-TEST', price: 1020, qty: 1, hsn: '1006', gstRate: null }
      ]
    },
    {
      id: 1004,
      coupon: 'SAVE10',
      items: [
        { name: 'Rice', sku: 'RICE-TEST', price: 2240, qty: 1, hsn: '1006', gstRate: null }
      ]
    },
    {
      id: 1008,
      coupon: '',
      items: [
        { name: 'Tea', sku: 'TEA-TEST', price: 500, qty: 1, hsn: '0902', gstRate: null }
      ]
    }
  ];

  cases.forEach(function (order) {
    const checkout = pricing.computeTotals(order.items, order.coupon);
    const result = invoice.computeInvoiceFigures(order);
    assert.deepEqual(
      { subtotal: result.subtotal, discount: result.discount, tax: result.tax, cgst: result.cgst, sgst: result.sgst, total: result.total },
      { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, cgst: checkout.cgst, sgst: checkout.sgst, total: checkout.total },
      'invoice totals for order #' + order.id
    );
    assert.deepEqual(
      result.rows.map(function (row) { return { gstPercent: row.gstPercent, lineTax: row.lineTax }; }),
      checkout.lines.map(function (line) { return { gstPercent: line.gstPercent, lineTax: line.tax }; }),
      'invoice GST breakdown for order #' + order.id
    );
  });
});
