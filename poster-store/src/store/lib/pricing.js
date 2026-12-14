/** Pure pricing rules for the online store. No React, no storage — covered by pricing.test.js. */

export const SIZES = [
  { id: 'A4', dims: '21 × 30 cm', mult: 1 },
  { id: 'A3', dims: '30 × 42 cm', mult: 1.5 },
  { id: 'A2', dims: '42 × 59 cm', mult: 2.2 },
  { id: 'A1', dims: '59 × 84 cm', mult: 3.2 },
];

export const MATERIALS = [
  { id: 'matte', label: 'Matte art paper', note: '300 gsm, no glare', mult: 1 },
  { id: 'gloss', label: 'Gloss photo paper', note: '260 gsm, vivid colour', mult: 1.1 },
  { id: 'cotton', label: 'Cotton rag', note: 'Archival, textured', mult: 1.9 },
  { id: 'canvas', label: 'Canvas', note: 'Woven, ready to frame', mult: 2.3 },
];

export const FREE_DELIVERY_AT = 999;
export const DELIVERY_FEE = 79;

/** "Build your own" bundles: the more posters in one set, the bigger the saving. */
export const COMBO_TIERS = [{ min: 5, pct: 15 }, { min: 3, pct: 10 }, { min: 2, pct: 5 }];
export const comboPct = (count) => COMBO_TIERS.find((x) => count >= x.min)?.pct || 0;

export const WRAPS = [
  { id: '', label: 'No gift wrap', note: 'Standard protective tube', fee: 0 },
  { id: 'kraft', label: 'Kraft wrap', note: 'Brown kraft paper and cotton twine', fee: 49 },
  { id: 'linen', label: 'Linen wrap', note: 'Sand linen-finish paper and ribbon', fee: 99 },
  { id: 'box', label: 'Keepsake tube', note: 'Rigid printed tube with a note card', fee: 149 },
];

/** Copies on the shelf for one size (or the whole product when sizes aren't tracked). */
export const stockFor = (product, size) => (size && product.sizeStock ? product.sizeStock[size] ?? 0 : product.stock);

export const sizeOf = (id) => SIZES.find((s) => s.id === id) || SIZES[0];
export const materialOf = (id) => MATERIALS.find((m) => m.id === id) || MATERIALS[0];

const scale = (base, mult) => (mult === 1 ? base : Math.ceil((base * mult) / 10) * 10 - 1);

export function variantPrice(product, size = 'A4', material = 'matte') {
  const mult = sizeOf(size).mult * materialOf(material).mult;
  const price = scale(product.price, mult);
  return { price, mrp: Math.max(price, scale(product.mrp || product.price, mult)) };
}

export const discountPct = (price, mrp) => (mrp > price ? Math.round((1 - price / mrp) * 100) : 0);

const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (date = new Date()) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Start and end dates are inclusive. */
export function offerStatus(offer, now = new Date()) {
  const today = dayKey(now);
  if (offer.end && offer.end < today) return 'expired';
  if (!offer.active) return 'paused';
  if (offer.start && offer.start > today) return 'scheduled';
  return 'live';
}

const inCategories = (offer, product) => !offer.categories?.length || offer.categories.includes(product.category);

/**
 * Prices a cart. Order of application: bundle sets, then buy-2-get-1 on the units
 * left over, then one coupon on what remains, then delivery.
 */
export function priceCart({ lines, products, offers, coupon, now = new Date(), settings, wrap = '', giftCard = null }) {
  const freeAt = settings?.freeAt ?? FREE_DELIVERY_AT;
  const fee = settings?.deliveryFee ?? DELIVERY_FEE;
  const byId = new Map(products.map((p) => [p.id, p]));
  const items = lines.flatMap((line) => {
    const product = byId.get(line.productId);
    if (!product) return [];
    const { price, mrp } = variantPrice(product, line.size, line.material);
    return [{ ...line, product, unit: price, mrp, total: price * line.qty }];
  });

  const subtotal = items.reduce((sum, i) => sum + i.total, 0);
  const mrpTotal = items.reduce((sum, i) => sum + i.mrp * i.qty, 0);
  const live = offers.filter((o) => offerStatus(o, now) === 'live');

  // One entry per physical poster, so no poster can be discounted twice by auto offers.
  let units = items.flatMap((i) => Array.from({ length: i.qty }, () => ({ product: i.product, price: i.unit, combo: i.combo })));
  const applied = [];

  // Sets the customer built themselves are priced first and take no further automatic offers.
  const combos = new Map();
  units.forEach((u, n) => { if (u.combo) combos.set(u.combo, [...(combos.get(u.combo) || []), n]); });
  const taken = new Set();
  let comboSaved = 0;
  combos.forEach((indexes) => {
    const pct = comboPct(indexes.length);
    if (!pct) return;
    comboSaved += Math.round(indexes.reduce((sum, n) => sum + units[n].price, 0) * (pct / 100));
    indexes.forEach((n) => taken.add(n));
  });
  if (comboSaved) applied.push({ id: 'combo', label: 'Your combo saving', amount: comboSaved });
  units = units.filter((_, n) => !taken.has(n));

  live.filter((o) => o.type === 'bundle' && o.productIds?.length).forEach((offer) => {
    let saved = 0;
    for (;;) {
      const set = [];
      for (const id of offer.productIds) {
        const index = units.findIndex((u, n) => u.product.id === id && !set.includes(n));
        if (index < 0) break;
        set.push(index);
      }
      if (set.length !== offer.productIds.length) break;
      saved += Math.round(set.reduce((sum, n) => sum + units[n].price, 0) * (offer.value / 100));
      units = units.filter((_, n) => !set.includes(n));
    }
    if (saved) applied.push({ id: offer.id, label: offer.title, amount: saved });
  });

  live.filter((o) => o.type === 'b2g1').forEach((offer) => {
    const pool = units.filter((u) => inCategories(offer, u.product)).sort((a, b) => b.price - a.price);
    const sets = Math.floor(pool.length / 3);
    if (!sets) return;
    const saved = pool.filter((_, n) => n % 3 === 2).reduce((sum, u) => sum + u.price, 0);
    const used = new Set(pool.slice(0, sets * 3));
    units = units.filter((u) => !used.has(u));
    applied.push({ id: offer.id, label: offer.title, amount: saved });
  });

  const offerDiscount = applied.reduce((sum, a) => sum + a.amount, 0);
  const afterOffers = subtotal - offerDiscount;

  let couponDiscount = 0;
  let freeShipping = false;
  let couponError = '';
  let couponOffer = null;
  const code = (coupon || '').trim().toUpperCase();
  if (code) {
    const offer = offers.find((o) => o.code && o.code.toUpperCase() === code);
    const status = offer && offerStatus(offer, now);
    // Share of the cart the coupon may touch, scaled down by any auto offers already given.
    const eligible = offer ? items.filter((i) => inCategories(offer, i.product)).reduce((sum, i) => sum + i.total, 0) : 0;
    const base = subtotal ? Math.round(eligible * (afterOffers / subtotal)) : 0;
    if (!offer) couponError = 'That code doesn’t exist.';
    else if (status === 'expired') couponError = `${code} has expired.`;
    else if (status !== 'live') couponError = `${code} isn’t active right now.`;
    else if (offer.usageLimit && (offer.used || 0) >= offer.usageLimit) couponError = `${code} has reached its usage limit.`;
    else if (!base) couponError = `${code} doesn’t apply to the posters in your cart.`;
    else if (afterOffers < (offer.minSubtotal || 0)) couponError = `Add ₹${offer.minSubtotal - afterOffers} more to use ${code}.`;
    else {
      couponOffer = offer;
      if (offer.type === 'percent') couponDiscount = Math.round(base * (offer.value / 100));
      if (offer.type === 'flat') couponDiscount = Math.min(offer.value, base);
      if (offer.type === 'shipping') freeShipping = true;
      if (offer.maxDiscount) couponDiscount = Math.min(couponDiscount, offer.maxDiscount);
    }
  }

  const discount = offerDiscount + couponDiscount;
  const net = subtotal - discount;
  const delivery = !items.length || freeShipping || net >= freeAt ? 0 : fee;
  const wrapFee = items.length ? WRAPS.find((w) => w.id === wrap)?.fee || 0 : 0;
  const total = net + delivery + wrapFee;
  const giftApplied = giftCard ? Math.min(giftCard.balance, total) : 0;

  return {
    items,
    count: items.reduce((sum, i) => sum + i.qty, 0),
    subtotal,
    mrpTotal,
    applied,
    offerDiscount,
    couponCode: couponOffer ? couponOffer.code : '',
    couponDiscount,
    couponError,
    discount,
    delivery,
    wrapFee,
    freeAt,
    total,
    giftApplied,
    payable: total - giftApplied,
  };
}
