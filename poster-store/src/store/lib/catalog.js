/** Read-only views over the store document shared by many pages. */
import { stockFor } from './pricing.js';

/** Posters a customer can see and buy. */
export const listed = (s) => s.products.filter((p) => p.visible !== false && !p.hidden);

export function ratingOf(s, productId) {
  const list = s.reviews.filter((r) => r.productId === productId && r.status === 'approved');
  const avg = list.length ? list.reduce((a, r) => a + r.rating, 0) / list.length : 0;
  return { avg: Math.round(avg * 10) / 10, count: list.length };
}

export const inStockSizes = (p) => (p.sizes || ['A4', 'A3', 'A2', 'A1']).filter((size) => stockFor(p, size) > 0);

/** Posters that sit well with the given ones: same categories and colours first, then best sellers. */
export function recommend(s, seedIds, count = 4) {
  const items = listed(s);
  const seeds = seedIds.map((id) => items.find((p) => p.id === id)).filter(Boolean);
  const cats = new Set(seeds.map((p) => p.category));
  const colours = new Set(seeds.flatMap((p) => p.colours || []));
  const score = (p) => (cats.has(p.category) ? 3 : 0) + (p.colours || []).filter((c) => colours.has(c)).length + p.sold / 1000;
  return items.filter((p) => !seedIds.includes(p.id) && p.stock > 0).sort((a, b) => score(b) - score(a)).slice(0, count);
}

export const viewedProducts = (s, skip) => s.viewed.filter((id) => id !== skip).map((id) => listed(s).find((p) => p.id === id)).filter(Boolean);

/* ---------- loyalty ---------- */

export const LEVELS = [
  { id: 'gold', name: 'Gold', min: 5000, perk: 'Our top level. Thank you for coming back.' },
  { id: 'silver', name: 'Silver', min: 2000, perk: 'Reached after ₹2,000 of orders' },
  { id: 'bronze', name: 'Bronze', min: 0, perk: 'One point for every ₹10 spent' },
];
export const POINTS_PER_REWARD = 200;
export const REWARD_VALUE = 100;

export function loyaltyOf(s, customer) {
  const orders = s.orders.filter((o) => o.customerId === customer.id && o.status !== 'cancelled');
  const spent = orders.filter((o) => o.paymentStatus !== 'refunded').reduce((a, o) => a + o.total, 0);
  const earned = Math.floor(spent / 10) + (customer.bonusPoints || 0);
  const level = LEVELS.find((l) => spent >= l.min);
  const next = [...LEVELS].reverse().find((l) => l.min > spent);
  return { spent, orders: orders.length, earned, points: earned - (customer.redeemedPoints || 0), level, next };
}

/* ---------- notices ---------- */

export const noticesFor = (s) => s.notices.filter((n) => !n.customerId || n.customerId === s.sessionId);

/** True when the cart has sat untouched for longer than the store's reminder window. */
export const cartIsStale = (s) => s.cart.length > 0 && s.cartAt && Date.now() - new Date(s.cartAt) > s.settings.abandonedMinutes * 60e3;
