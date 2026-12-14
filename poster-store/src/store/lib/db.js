/**
 * Demo "backend" for the online store: one JSON document in localStorage.
 * Components read it with useStore(); every write goes through an action here.
 * Other tabs are kept in step through the `storage` event, so the admin console
 * and the shop can be demonstrated side by side.
 */
import { useSyncExternalStore } from 'react';
import { createSeed } from '../data/seed.js';
import { priceCart, dayKey, stockFor } from './pricing.js';
import { upgrade, splitStock } from '../data/extras.js';
import { COURIERS, RETURN_DAYS, STATUS_META } from './orders.js';

const KEY = 'ownvibe:store:v1';
export const ADMIN_LOGIN = { email: 'admin@ownvibe.demo', password: 'admin123' };
export const DEMO_CUSTOMER = { email: 'priya@example.com', password: 'demo1234' };

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved?.version === 1) {
      const next = upgrade(saved);
      if (next !== saved) localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    }
  } catch { /* corrupt or blocked storage: start fresh */ }
  const seed = upgrade(createSeed());
  try { localStorage.setItem(KEY, JSON.stringify(seed)); } catch { /* keep in memory */ }
  return seed;
}

let state = load();
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn());

window.addEventListener('storage', (event) => {
  if (event.key === KEY) { state = load(); emit(); }
});

/** Applies a patch. Returns false (and changes nothing) if the browser is out of space. */
function commit(patch) {
  const next = { ...state, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch (error) {
    if (error?.name === 'QuotaExceededError') return false;
    // Storage disabled (private mode): keep working in memory.
  }
  state = next;
  emit();
  return true;
}

const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const getState = () => state;
export const useStore = () => useSyncExternalStore(subscribe, () => state);
export const currentCustomer = (s) => s.customers.find((c) => c.id === s.sessionId) || null;
export const wishlistOf = (s) => currentCustomer(s)?.wishlist ?? s.guestWishlist;

const uid = (prefix) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const ok = (extra) => ({ ok: true, ...extra });
const fail = (error) => ({ ok: false, error });
const normEmail = (e) => e.trim().toLowerCase();
const STORAGE_FULL = 'Browser storage is full. Use a smaller image or reset the demo data.';

const now = () => new Date().toISOString();
const notice = (n) => [{ id: uid('n'), at: now(), customerId: null, kind: 'info', to: '', ...n }, ...state.notices].slice(0, 80);
/** Adds an admin activity entry to a patch. */
const logged = (action, patch = {}) => ({ ...patch, adminLog: [{ id: uid('log'), at: now(), action }, ...state.adminLog].slice(0, 200) });

/** Everything priceCart needs from the current document. */
export const priceState = (s) => priceCart({
  lines: s.cart, products: s.products, offers: s.offers, coupon: s.coupon, settings: s.settings, wrap: s.wrap,
  giftCard: s.giftCards.find((g) => g.code === s.giftCardCode) || null,
});

const patchCustomer = (id, patch) => commit({ customers: state.customers.map((c) => (c.id === id ? { ...c, ...patch } : c)) });

/* ---------- cart & wishlist ---------- */

const inCart = (s, productId, size, skipKey) => s.cart.filter((l) => l.productId === productId && l.size === size && l.key !== skipKey).reduce((sum, l) => sum + l.qty, 0);

/** Works out the new cart without saving it, so several posters can be added as one step. */
function withLine(cart, { productId, size = 'A4', material = 'matte', qty = 1, custom = '', design = null, combo = '' }) {
  const product = state.products.find((p) => p.id === productId);
  if (!product || (!product.visible && !product.hidden)) return fail('This poster is no longer available.');
  const room = stockFor(product, size) - inCart({ cart }, productId, size);
  if (room <= 0) return fail(stockFor(product, size) ? `All ${size} copies of “${product.name}” are already in your cart.` : `“${product.name}” is sold out in ${size}.`);
  const added = Math.min(qty, room);
  const key = [productId, size, material, custom, design?.id || '', combo].join('|');
  const next = cart.some((l) => l.key === key)
    ? cart.map((l) => (l.key === key ? { ...l, qty: l.qty + added } : l))
    : [...cart, { key, productId, size, material, custom, design, combo, qty: added }];
  return ok({ cart: next, added, limited: added < qty });
}

export function addToCart(entry) {
  const result = withLine(state.cart, entry);
  if (!result.ok) return result;
  if (!commit({ cart: result.cart, cartAt: now() })) return fail(STORAGE_FULL);
  return result;
}

/** All or nothing: used for wall sets and combos. */
export function addManyToCart(entries) {
  let { cart } = state;
  for (const entry of entries) {
    const result = withLine(cart, entry);
    if (!result.ok) return result;
    if (result.limited) return fail('There isn’t enough stock for every poster in this set.');
    cart = result.cart;
  }
  return commit({ cart, cartAt: now() }) ? ok() : fail(STORAGE_FULL);
}

/** Most copies this line may hold. */
export function maxQtyFor(s, line) {
  const product = s.products.find((p) => p.id === line.productId);
  return product ? Math.max(0, stockFor(product, line.size) - inCart(s, line.productId, line.size, line.key)) : 0;
}

export function setLineQty(key, qty) {
  const line = state.cart.find((l) => l.key === key);
  if (!line) return;
  const next = Math.max(1, Math.min(qty, maxQtyFor(state, line)));
  commit({ cart: state.cart.map((l) => (l.key === key ? { ...l, qty: next } : l)), cartAt: now() });
}

export const removeLine = (key) => commit({ cart: state.cart.filter((l) => l.key !== key), cartAt: now() });
export const setCoupon = (code) => commit({ coupon: code.trim().toUpperCase() });
export const setGift = (patch) => commit(patch);

export function applyGiftCard(code) {
  const card = state.giftCards.find((g) => g.code === code.trim().toUpperCase());
  if (!card) return fail('That gift card code doesn’t exist.');
  if (!card.balance) return fail('This gift card has no balance left.');
  commit({ giftCardCode: card.code });
  return ok();
}

export function buyGiftCard({ amount, to, message }) {
  const code = `GIFT-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${amount}`;
  const card = { code, amount, balance: amount, ownerId: state.sessionId, to: to.trim(), message: message.trim(), createdAt: now() };
  return commit({ giftCards: [card, ...state.giftCards] }) ? ok({ code }) : fail(STORAGE_FULL);
}

export function toggleWishlist(productId) {
  const list = wishlistOf(state);
  const saved = list.includes(productId);
  const next = saved ? list.filter((id) => id !== productId) : [...list, productId];
  if (currentCustomer(state)) patchCustomer(state.sessionId, { wishlist: next });
  else commit({ guestWishlist: next });
  return !saved;
}

export function toggleCompare(id) {
  if (state.compare.includes(id)) return commit({ compare: state.compare.filter((x) => x !== id) }) && ok({ added: false });
  if (state.compare.length >= 3) return fail('You can compare up to three posters.');
  commit({ compare: [...state.compare, id] });
  return ok({ added: true });
}
export const clearCompare = () => commit({ compare: [] });
export const recordView = (id) => { if (state.viewed[0] !== id) commit({ viewed: [id, ...state.viewed.filter((x) => x !== id)].slice(0, 12) }); };
export const markNoticesSeen = () => commit({ seenAt: now() });

/* ---------- accounts ---------- */

function startSession(customer, customers) {
  commit({
    customers: customers.map((c) => (c.id === customer.id ? { ...c, wishlist: [...new Set([...c.wishlist, ...state.guestWishlist])] } : c)),
    // Guest orders placed with this email now belong to the account.
    orders: state.orders.map((o) => (!o.customerId && o.contact.email === customer.email ? { ...o, customerId: customer.id } : o)),
    sessionId: customer.id,
    guestWishlist: [],
  });
}

export function login(email, password) {
  const customer = state.customers.find((c) => c.email === normEmail(email));
  if (!customer || customer.password !== password) return fail('Email or password is incorrect.');
  if (customer.blocked) return fail('This account has been paused. Contact support.');
  startSession(customer, state.customers);
  return ok();
}

export function register({ name, email, phone, password, referral = '' }) {
  if (state.customers.some((c) => c.email === normEmail(email))) return fail('An account with this email already exists.');
  const referrer = referral.trim() && state.customers.find((c) => c.referralCode === referral.trim().toUpperCase());
  if (referral.trim() && !referrer) return fail('That referral code isn’t valid.');
  const first = name.trim().split(' ')[0].toUpperCase().slice(0, 6);
  const customer = {
    id: uid('cus'), name: name.trim(), email: normEmail(email), phone: phone.trim(), password, addresses: [], wishlist: [], joinedAt: now(),
    prefs: { orders: true, offers: true, newsletter: false }, blocked: false, bonusPoints: referrer ? 50 : 0, redeemedPoints: 0, referralCode: `${first}${Math.floor(100 + Math.random() * 900)}`,
  };
  const others = referrer ? state.customers.map((c) => (c.id === referrer.id ? { ...c, bonusPoints: c.bonusPoints + 100 } : c)) : state.customers;
  startSession(customer, [...others, customer]);
  return ok();
}

export const logout = () => commit({ sessionId: null });

export function changePassword(current, next) {
  const customer = currentCustomer(state);
  if (!customer || customer.password !== current) return fail('Your current password is incorrect.');
  patchCustomer(customer.id, { password: next });
  return ok();
}
export const savePrefs = (prefs) => patchCustomer(state.sessionId, { prefs });
export function redeemPoints(points, value) {
  const customer = currentCustomer(state);
  const code = `REWARD-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  commit({
    customers: state.customers.map((c) => (c.id === customer.id ? { ...c, redeemedPoints: c.redeemedPoints + points } : c)),
    giftCards: [{ code, amount: value, balance: value, ownerId: customer.id, to: customer.name, message: 'Reward points', createdAt: now() }, ...state.giftCards],
  });
  return ok({ code });
}
export function sendMessage(message) {
  commit({ messages: [{ id: uid('msg'), at: now(), ...message }, ...state.messages].slice(0, 50) });
}

export function updateProfile({ name, phone }) {
  patchCustomer(state.sessionId, { name: name.trim(), phone: phone.trim() });
}

export function saveAddress(address) {
  const customer = currentCustomer(state);
  if (!customer) return;
  const entry = { ...address, id: address.id || uid('adr') };
  const exists = customer.addresses.some((a) => a.id === entry.id);
  patchCustomer(customer.id, { addresses: exists ? customer.addresses.map((a) => (a.id === entry.id ? entry : a)) : [...customer.addresses, entry] });
}

export function deleteAddress(id) {
  const customer = currentCustomer(state);
  if (customer) patchCustomer(customer.id, { addresses: customer.addresses.filter((a) => a.id !== id) });
}

export function subscribeNewsletter(email) {
  const clean = normEmail(email);
  if (state.subscribers.includes(clean)) return fail('You’re already on the list.');
  commit({ subscribers: [...state.subscribers, clean] });
  return ok();
}

export function adminLogin(email, password) {
  if (normEmail(email) !== ADMIN_LOGIN.email || password !== state.settings.adminPassword) return fail('Email or password is incorrect.');
  commit(logged('Signed in', { admin: true }));
  return ok();
}
export const adminLogout = () => commit({ admin: false });

/* ---------- reviews ---------- */

export const canVerify = (s, productId) => !!s.sessionId && s.orders.some((o) => o.customerId === s.sessionId && o.status === 'delivered' && o.items.some((i) => i.productId === productId));

export function addReview({ productId, name, rating, title, text, photo }) {
  const review = { id: uid('rev'), productId, customerId: state.sessionId, name: name.trim(), rating, title: title.trim(), text: text.trim(), photo, helpful: 0, voters: [], status: 'pending', verified: canVerify(state, productId), reply: '', createdAt: now() };
  return commit({ reviews: [review, ...state.reviews] }) ? ok() : fail(STORAGE_FULL);
}
export function voteReview(id) {
  const who = state.sessionId || 'guest';
  commit({ reviews: state.reviews.map((r) => (r.id !== id ? r : r.voters.includes(who) ? { ...r, helpful: r.helpful - 1, voters: r.voters.filter((v) => v !== who) } : { ...r, helpful: r.helpful + 1, voters: [...r.voters, who] })) });
}
export const moderateReview = (id, status) => commit(logged(`Review ${status}`, { reviews: state.reviews.map((r) => (r.id === id ? { ...r, status } : r)) }));
export const replyReview = (id, reply) => commit(logged('Replied to a review', { reviews: state.reviews.map((r) => (r.id === id ? { ...r, reply: reply.trim() } : r)) }));

/* ---------- orders ---------- */

const eta = (pin) => {
  const s = state.settings;
  return new Date(Date.now() + (s.dispatchDays + (pin.startsWith(s.localPrefix) ? s.localDays : s.nationalDays)) * 864e5).toISOString();
};
export const serviceable = (settings, pin) => settings.pinPrefixes.split(',').map((x) => x.trim()).filter(Boolean).some((x) => pin.startsWith(x));

/** Moves stock for order lines. `direction` is -1 when selling and +1 when returning. */
function moveStock(items, direction, reason) {
  const moves = [];
  const products = state.products.map((p) => {
    const mine = items.filter((i) => i.productId === p.id);
    if (!mine.length) return p;
    const sizeStock = { ...p.sizeStock };
    mine.forEach((i) => {
      sizeStock[i.size] = Math.max(0, (sizeStock[i.size] || 0) + direction * i.qty);
      moves.push({ id: uid('mv'), at: now(), productId: p.id, name: p.name, size: i.size, delta: direction * i.qty, reason });
    });
    const units = mine.reduce((sum, i) => sum + i.qty, 0);
    return { ...p, sizeStock, stock: Object.values(sizeStock).reduce((a, b) => a + b, 0), sold: Math.max(0, p.sold - direction * units) };
  });
  return { products, stockMoves: [...moves, ...state.stockMoves].slice(0, 300) };
}

export function placeOrder({ contact, address, paymentMethod, saveToAccount }) {
  const priced = priceState(state);
  if (!priced.items.length) return fail('Your cart is empty.');
  if (state.coupon && priced.couponError) return fail(priced.couponError);
  if (!serviceable(state.settings, address.pin.trim())) return fail('We don’t deliver to that PIN code yet.');
  if (!state.settings.payments[paymentMethod] && priced.payable > 0) return fail('That payment method is switched off. Choose another.');

  const wanted = new Map();
  priced.items.forEach((i) => wanted.set(`${i.productId}|${i.size}`, (wanted.get(`${i.productId}|${i.size}`) || 0) + i.qty));
  for (const [k, qty] of wanted) {
    const [id, size] = k.split('|');
    const product = state.products.find((p) => p.id === id);
    if (stockFor(product, size) < qty) return fail(`Only ${stockFor(product, size)} of “${product.name}” (${size}) left. Please update your cart.`);
  }

  const at = now();
  const number = state.orderSeq + 1;
  const customer = currentCustomer(state);
  const paidByCard = priced.payable === 0 && priced.giftApplied > 0;
  const order = {
    id: `OV-${number}`,
    customerId: customer?.id || null,
    contact: { name: contact.name.trim(), email: normEmail(contact.email), phone: contact.phone.trim() },
    address: { line: address.line.trim(), area: address.area.trim(), city: address.city.trim(), state: address.state.trim(), pin: address.pin.trim() },
    items: priced.items.map((i) => ({ productId: i.productId, name: i.product.name, art: i.product.art, size: i.size, material: i.material, custom: i.custom, design: i.design || null, qty: i.qty, unit: i.unit })),
    subtotal: priced.subtotal,
    offers: priced.applied.map(({ label, amount }) => ({ label, amount })),
    coupon: priced.couponCode,
    couponDiscount: priced.couponDiscount,
    discount: priced.discount,
    delivery: priced.delivery,
    wrap: state.wrap,
    wrapFee: priced.wrapFee,
    giftMessage: state.giftMessage,
    giftCard: priced.giftApplied ? state.giftCardCode : '',
    giftApplied: priced.giftApplied,
    total: priced.total,
    paymentMethod: paidByCard ? 'giftcard' : paymentMethod,
    paymentStatus: paymentMethod === 'cod' && !paidByCard ? 'pending' : 'paid',
    status: 'pending',
    history: [{ status: 'pending', at }],
    shipping: { courier: '', tracking: `OVT${Date.now().toString().slice(-8)}`, eta: eta(address.pin.trim()) },
    createdAt: at,
  };

  const patch = {
    orders: [order, ...state.orders],
    orderSeq: number,
    cart: [], coupon: '', wrap: '', giftMessage: '', giftCardCode: '',
    recentOrderIds: [order.id, ...state.recentOrderIds].slice(0, 10),
    offers: priced.couponCode ? state.offers.map((o) => (o.code === priced.couponCode ? { ...o, used: o.used + 1 } : o)) : state.offers,
    giftCards: priced.giftApplied ? state.giftCards.map((g) => (g.code === state.giftCardCode ? { ...g, balance: g.balance - priced.giftApplied } : g)) : state.giftCards,
    notices: notice({ customerId: order.customerId, kind: 'order', title: `Order ${order.id} placed`, body: 'We’ll let you know as it moves along. (Demo notification.)', to: order.customerId ? `/account/orders/${order.id}` : `/track?order=${order.id}` }),
    ...moveStock(order.items, -1, `Order ${order.id}`),
  };
  if (customer && saveToAccount && !customer.addresses.some((a) => a.line === order.address.line && a.pin === order.address.pin)) {
    patch.customers = state.customers.map((c) => (c.id === customer.id
      ? { ...c, addresses: [...c.addresses, { id: uid('adr'), label: 'Home', name: order.contact.name, phone: order.contact.phone, ...order.address }] }
      : c));
  }
  if (!commit(patch)) return fail(STORAGE_FULL);
  return ok({ id: order.id });
}

const patchOrder = (id, fn) => state.orders.map((o) => (o.id === id ? fn(o) : o));

export function setOrderStatus(id, status) {
  const order = state.orders.find((o) => o.id === id);
  if (!order || order.status === status) return fail('Nothing to update.');
  if (order.status === 'cancelled') return fail('Cancelled orders can’t be reopened.');
  let { paymentStatus } = order;
  if (status === 'delivered' && paymentStatus === 'pending') paymentStatus = 'paid';
  if (status === 'cancelled') paymentStatus = paymentStatus === 'paid' ? 'refunded' : 'void';
  const shipping = { ...order.shipping };
  if (['shipped', 'out', 'delivered'].includes(status) && !shipping.courier) shipping.courier = COURIERS[0];
  let patch = {
    orders: patchOrder(id, (o) => ({ ...o, status, paymentStatus, shipping, history: [...o.history, { status, at: now() }] })),
    notices: notice({ customerId: order.customerId, kind: 'order', title: `Order ${id}: ${STATUS_META[status].label}`, body: STATUS_META[status].note, to: order.customerId ? `/account/orders/${id}` : `/track?order=${id}` }),
  };
  if (status === 'cancelled') {
    patch = { ...patch, ...moveStock(order.items, 1, `Cancelled ${id}`) };
    if (order.giftApplied) patch.giftCards = state.giftCards.map((g) => (g.code === order.giftCard ? { ...g, balance: g.balance + order.giftApplied } : g));
  }
  commit(state.admin ? logged(`Order ${id} marked ${status}`, patch) : patch);
  return ok();
}

export function updateShipping(id, shipping) {
  commit(logged(`Shipping updated for ${id}`, { orders: patchOrder(id, (o) => ({ ...o, shipping: { ...o.shipping, ...shipping } })) }));
}

export const canReturn = (order) => {
  const delivered = order.history.find((h) => h.status === 'delivered');
  return order.status === 'delivered' && !order.request && delivered && Date.now() - new Date(delivered.at) < RETURN_DAYS * 864e5;
};

export function requestOrder(id, type, reason) {
  commit({ orders: patchOrder(id, (o) => ({ ...o, request: { type, reason: reason.trim(), status: 'requested', at: now() } })) });
  return ok();
}

export function resolveRequest(id, approve) {
  const order = state.orders.find((o) => o.id === id);
  if (!order?.request) return fail('Nothing to resolve.');
  const request = { ...order.request, status: approve ? 'approved' : 'rejected' };
  commit(logged(`${order.request.type} request ${request.status} for ${id}`, { orders: patchOrder(id, (o) => ({ ...o, request })) }));
  if (!approve) return ok();
  if (order.request.type === 'cancel') return setOrderStatus(id, 'cancelled');
  commit({
    orders: patchOrder(id, (o) => ({ ...o, paymentStatus: 'refunded' })),
    notices: notice({ customerId: order.customerId, kind: 'order', title: `Return approved for ${id}`, body: 'Your demo refund is marked as processed. No money moves.' }),
    ...moveStock(order.items, 1, `Return ${id}`),
  });
  return ok();
}

/* ---------- catalogue & offers (admin) ---------- */

export function saveProduct(product) {
  const base = product.id ? state.products.find((p) => p.id === product.id) : null;
  const entry = product.id
    ? { ...base, ...product }
    : { visible: true, isNew: true, sizes: ['A4', 'A3', 'A2', 'A1'], papers: ['matte', 'gloss', 'cotton', 'canvas'], colours: ['neutral'], images: [], ...product, id: uid('p'), sold: 0, createdAt: now() };
  // Keep the per-size shelves and the total in step, whichever one was edited.
  if (product.sizeStock) entry.stock = Object.values(entry.sizeStock).reduce((a, b) => a + b, 0);
  else if (product.stock !== undefined && product.stock !== base?.stock) entry.sizeStock = splitStock(product.stock);
  const products = product.id ? state.products.map((p) => (p.id === entry.id ? entry : p)) : [entry, ...state.products];
  return commit(logged(`${product.id ? 'Edited' : 'Added'} “${entry.name}”`, { products })) ? ok({ id: entry.id }) : fail(STORAGE_FULL);
}

export function adjustStock(productId, size, delta, reason) {
  const p = state.products.find((x) => x.id === productId);
  if (!p) return fail('Poster not found.');
  if (!Number.isInteger(delta) || !delta) return fail('Enter a whole number other than 0.');
  if ((p.sizeStock[size] || 0) + delta < 0) return fail('Stock can’t go below zero.');
  const sizeStock = { ...p.sizeStock, [size]: (p.sizeStock[size] || 0) + delta };
  commit(logged(`Stock ${delta > 0 ? '+' : ''}${delta} for ${p.name} ${size}`, {
    products: state.products.map((x) => (x.id === productId ? { ...x, sizeStock, stock: Object.values(sizeStock).reduce((a, b) => a + b, 0) } : x)),
    stockMoves: [{ id: uid('mv'), at: now(), productId, name: p.name, size, delta, reason: reason || 'Manual adjustment' }, ...state.stockMoves].slice(0, 300),
  }));
  return ok();
}

export function deleteProduct(id) {
  commit({
    products: state.products.filter((p) => p.id !== id),
    cart: state.cart.filter((l) => l.productId !== id),
    guestWishlist: state.guestWishlist.filter((x) => x !== id),
    compare: state.compare.filter((x) => x !== id),
    customers: state.customers.map((c) => ({ ...c, wishlist: c.wishlist.filter((x) => x !== id) })),
    // A set with a missing poster can't be completed, so pause it.
    offers: state.offers.map((o) => (o.productIds?.includes(id) ? { ...o, active: false, productIds: o.productIds.filter((x) => x !== id) } : o)),
  });
}

export function saveCategory(category) {
  const name = category.name.trim();
  if (!name) return fail('Enter a category name.');
  if (state.categories.some((c) => c.id !== category.id && c.name.toLowerCase() === name.toLowerCase())) return fail('That category already exists.');
  const categories = category.id
    ? state.categories.map((c) => (c.id === category.id ? { ...c, ...category, name } : c))
    : [...state.categories, { blurb: 'New in the studio', art: 'horizon', ...category, id: uid('cat'), name }];
  return commit(logged(`Saved category ${name}`, { categories })) ? ok() : fail(STORAGE_FULL);
}

export function saveCollection(kind, id, productIds) {
  commit(logged(`Updated ${kind} collection`, { collections: { ...state.collections, [kind]: state.collections[kind].map((c) => (c.id === id ? { ...c, productIds } : c)) } }));
}

export function deleteCategory(id) {
  const used = state.products.filter((p) => p.category === id).length;
  if (used) return fail(`Move or delete the ${used} posters in this category first.`);
  commit(logged('Deleted a category', { categories: state.categories.filter((c) => c.id !== id) }));
  return ok();
}

export function saveOffer(offer) {
  const code = offer.code?.trim().toUpperCase() || '';
  if (code && state.offers.some((o) => o.id !== offer.id && o.code === code)) return fail('Another offer already uses that code.');
  const entry = { used: 0, ...offer, code, id: offer.id || uid('off') };
  commit(logged(`Saved offer ${entry.title}`, { offers: offer.id ? state.offers.map((o) => (o.id === entry.id ? entry : o)) : [entry, ...state.offers] }));
  return ok();
}
export const deleteOffer = (id) => commit({ offers: state.offers.filter((o) => o.id !== id) });
export const toggleOffer = (id) => commit({
  offers: state.offers.map((o) => (o.id === id ? { ...o, active: !o.active, start: !o.active && o.start > dayKey() ? dayKey() : o.start } : o)),
});

/* ---------- store settings & marketing (admin) ---------- */

export const saveSettings = (patch, what = 'Settings') => (commit(logged(`${what} saved`, { settings: { ...state.settings, ...patch } })) ? ok() : fail(STORAGE_FULL));

export function saveListItem(list, item) {
  const entry = { ...item, id: item.id || uid(list.slice(0, 2)), createdAt: item.createdAt || now() };
  commit(logged(`Saved ${list.slice(0, -1)}`, { [list]: item.id ? state[list].map((x) => (x.id === entry.id ? entry : x)) : [entry, ...state[list]] }));
}
export const removeListItem = (list, id) => commit(logged(`Removed ${list.slice(0, -1)}`, { [list]: state[list].filter((x) => x.id !== id) }));
export const removeSubscriber = (email) => commit(logged('Removed a subscriber', { subscribers: state.subscribers.filter((x) => x !== email) }));

export function sendCampaign(id) {
  const c = state.campaigns.find((x) => x.id === id);
  commit(logged(`Campaign “${c.name}” sent (simulated)`, {
    campaigns: state.campaigns.map((x) => (x.id === id ? { ...x, status: 'sent', sentAt: now() } : x)),
    notices: notice({ kind: 'offer', title: c.name, body: c.message, to: '/offers' }),
  }));
}
export function sendCartReminder() {
  commit(logged('Cart reminder sent (simulated)', { notices: notice({ customerId: state.sessionId, kind: 'cart', title: 'Your posters are waiting', body: 'You left something in your cart. (Simulated reminder.)', to: '/cart' }) }));
}
export const setCustomerBlocked = (id, blocked) => commit(logged(`${blocked ? 'Paused' : 'Restored'} a customer account`, {
  customers: state.customers.map((c) => (c.id === id ? { ...c, blocked } : c)),
  sessionId: blocked && state.sessionId === id ? null : state.sessionId,
}));

export function resetDemo() {
  const { admin } = state;
  commit({ ...upgrade(createSeed()), admin });
}
