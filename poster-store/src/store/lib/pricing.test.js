import test from 'node:test';
import assert from 'node:assert/strict';
import { priceCart, variantPrice, offerStatus } from './pricing.js';

const products = [
  { id: 'a', price: 299, mrp: 399, category: 'abstract' },
  { id: 'b', price: 399, mrp: 499, category: 'abstract' },
  { id: 'c', price: 499, mrp: 599, category: 'nature' },
];
const line = (productId, qty = 1) => ({ productId, qty, size: 'A4', material: 'matte' });
const on = { active: true, start: '2000-01-01', end: '2999-01-01' };
const offers = [
  { ...on, id: 'b2', type: 'b2g1', title: 'B2G1', categories: ['abstract'] },
  { ...on, id: 'p', type: 'percent', code: 'TEN', value: 10, minSubtotal: 500 },
  { ...on, id: 'f', type: 'flat', code: 'FLAT', value: 100 },
  { ...on, id: 's', type: 'shipping', code: 'SHIP' },
  { id: 'x', type: 'percent', code: 'OLD', value: 50, active: true, start: '2000-01-01', end: '2000-02-01' },
];
const price = (lines, coupon, extra = []) => priceCart({ lines, products, offers: [...offers, ...extra], coupon });

test('base size keeps the listed price and larger sizes cost more', () => {
  assert.deepEqual(variantPrice(products[0]), { price: 299, mrp: 399 });
  assert.ok(variantPrice(products[0], 'A2', 'canvas').price > 299);
});

test('buy 2 get 1 frees the cheapest of three eligible posters only', () => {
  const r = price([line('a'), line('b', 2), line('c')]);
  assert.equal(r.offerDiscount, 299);
  assert.equal(r.delivery, 0);
});

test('coupon minimum, delivery fee and free delivery code', () => {
  assert.match(price([line('a')], 'ten').couponError, /Add ₹201/);
  assert.equal(price([line('a')]).delivery, 79);
  assert.equal(price([line('a')], 'SHIP').total, 299);
  assert.equal(price([line('c', 2)], 'TEN').couponDiscount, 100);
});

test('flat coupon, unknown and expired codes', () => {
  assert.equal(price([line('c')], 'FLAT').total, 499 - 100 + 79);
  assert.match(price([line('c')], 'NOPE').couponError, /doesn’t exist/);
  assert.match(price([line('c')], 'OLD').couponError, /expired/);
});

test('bundle applies per complete set', () => {
  const bundle = { ...on, id: 'bn', type: 'bundle', title: 'Set', value: 20, productIds: ['a', 'b'] };
  assert.equal(price([line('a'), line('b')], '', [bundle]).offerDiscount, Math.round(698 * 0.2));
  assert.equal(price([line('a', 2)], '', [bundle]).offerDiscount, 0);
});

test('status honours dates and the active switch', () => {
  assert.equal(offerStatus({ ...on, active: false }), 'paused');
  assert.equal(offerStatus({ ...on, start: '2999-01-01' }), 'scheduled');
  assert.equal(offerStatus({ ...on, end: '2000-01-02' }), 'expired');
});
