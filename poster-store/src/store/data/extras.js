/**
 * Everything added after the first release of the demo. `upgrade` fills only the
 * fields a saved document is missing, so existing carts, orders and edits survive.
 */
import { dayKey, SIZES, MATERIALS } from '../lib/pricing.js';

export const COLOURS = [
  ['warm', 'Red and orange', '#C0502F'], ['pink', 'Blush', '#DDA0A0'], ['yellow', 'Mustard', '#D6A23E'],
  ['green', 'Green', '#4F6B4A'], ['blue', 'Blue', '#2F4A73'], ['dark', 'Black', '#23201D'], ['neutral', 'Cream', '#E9E0CF'],
];
const ART_COLOURS = {
  rise: ['warm', 'neutral'], percent: ['dark', 'neutral'], keepgoing: ['warm'], summit: ['blue', 'neutral'], himalaya: ['pink'], coast: ['green', 'neutral'],
  forest: ['green'], desert: ['warm'], bauhaus: ['warm', 'yellow', 'blue'], arches: ['warm', 'neutral'], blobs: ['green', 'blue', 'neutral'], signal: ['neutral', 'dark'],
  bloom: ['neutral', 'pink'], moon: ['dark'], vase: ['neutral', 'green'], horizon: ['neutral', 'green'], noir: ['dark', 'yellow'], orbit: ['blue', 'warm'], retro: ['pink', 'yellow'],
  vinyl: ['yellow', 'dark'], walls: ['neutral', 'dark'], chai: ['warm'], slow: ['neutral', 'green'], surat: ['neutral'], rocket: ['blue'], elements: ['neutral', 'yellow'],
  solar: ['blue', 'dark'], focus: ['neutral', 'dark'], starmap: ['blue', 'dark'], citymap: ['neutral'], dateprint: ['pink', 'neutral'], photo: ['green', 'blue'],
};

const COLLECTIONS = {
  rooms: [
    ['bedroom', 'Bedroom', ['himalaya', 'bloom', 'moon', 'coast', 'starmap', 'dateprint', 'vase']],
    ['living', 'Living Room', ['bauhaus', 'arches', 'himalaya', 'coast', 'blobs', 'desert', 'horizon']],
    ['office', 'Office', ['percent', 'rocket', 'focus', 'summit', 'elements', 'signal', 'citymap']],
    ['cafe', 'Café', ['chai', 'vinyl', 'retro', 'noir', 'surat', 'walls', 'slow']],
    ['study', 'Study Room', ['rise', 'solar', 'elements', 'focus', 'keepgoing', 'percent', 'orbit']],
  ],
  moods: [
    ['minimalist', 'Minimalist', ['bloom', 'moon', 'vase', 'horizon', 'signal']],
    ['motivational', 'Motivational', ['rise', 'percent', 'keepgoing', 'summit', 'rocket', 'focus']],
    ['nature', 'Nature', ['himalaya', 'coast', 'forest', 'desert']],
    ['aesthetic', 'Aesthetic', ['arches', 'retro', 'blobs', 'bauhaus', 'starmap', 'slow']],
  ],
};

export const splitStock = (stock) => {
  const a4 = Math.ceil(stock * 0.4), a3 = Math.min(stock - a4, Math.ceil(stock * 0.3)), a2 = Math.min(stock - a4 - a3, Math.ceil(stock * 0.2));
  return { A4: a4, A3: a3, A2: a2, A1: stock - a4 - a3 - a2 };
};

const SETTINGS = {
  storeName: 'OwnV!be', tagline: 'Posters designed and printed in Surat, for desks, bedrooms, cafés and classrooms.', logo: '',
  address: 'Ghod Dod Road, Surat, Gujarat 395007', phone: '+91 98765 43210', email: 'hello@ownvibe.example', hours: 'Mon to Sat, 10 am to 7 pm', whatsapp: '919876543210',
  deliveryFee: 79, freeAt: 999, dispatchDays: 2, pinPrefixes: '1,2,3,4,5,6,7,8', localPrefix: '39', localDays: 2, nationalDays: 5,
  gstRate: 12, gstNumber: 'DEMO-GSTIN', payments: { upi: true, card: true, netbanking: true, cod: true }, adminPassword: 'admin123', abandonedMinutes: 30,
};

const iso = (now, days) => new Date(now.getTime() + days * 864e5).toISOString();
const NAMES = ['Sneha K.', 'Arjun N.', 'Fatima S.', 'Rohan D.', 'Ananya I.', 'Vikram S.', 'Meera P.', 'Kabir J.'];
const NOTES = [
  [5, 'Lovely colour', 'The matte paper has no glare and the colours are dense and even.'],
  [5, 'Well packed', 'Arrived flat and uncreased in a sturdy tube. Looks great framed.'],
  [4, 'Good print', 'Sharp lines. I would order one size up next time.'],
  [4, 'Nice gift', 'My friend liked it. Delivery took a day longer than expected.'],
  [3, 'Decent', 'Good print, though the cream was a little warmer than on my screen.'],
];

export function upgrade(saved, now = new Date()) {
  if (saved.schema === 2) return saved;
  const s = { ...saved, schema: 2 };

  s.products = s.products.map((p) => ({
    visible: true, isNew: now - new Date(p.createdAt) < 15 * 864e5, sizes: SIZES.map((x) => x.id), papers: MATERIALS.map((x) => x.id),
    sizeStock: splitStock(p.stock), colours: ART_COLOURS[p.art] || ['neutral'], images: [], ...p,
  }));
  // The blank product behind the poster creator; hidden from the catalogue.
  if (!s.products.some((p) => p.id === 'studio')) {
    s.products.push({
      id: 'studio', art: 'photo', name: 'Your custom poster', category: 'custom', price: 599, mrp: 799, stock: 400, sold: 0, description: 'Designed by you in the poster creator.',
      image: '', images: [], featured: false, trending: false, isNew: false, customisable: false, visible: false, hidden: true, colours: [], createdAt: iso(now, -90),
      sizes: SIZES.map((x) => x.id), papers: MATERIALS.map((x) => x.id), sizeStock: { A4: 100, A3: 100, A2: 100, A1: 100 },
    });
  }
  const byArt = (arts) => arts.map((a) => s.products.find((p) => p.art === a && !p.hidden)?.id).filter(Boolean);
  s.collections = Object.fromEntries(Object.entries(COLLECTIONS).map(([kind, list]) => [kind, list.map(([id, name, arts]) => ({ id, name, productIds: byArt(arts) }))]));
  s.settings = { ...SETTINGS, ...s.settings };
  s.customers = s.customers.map((c, i) => ({
    prefs: { orders: true, offers: true, newsletter: false }, blocked: false, bonusPoints: 0, redeemedPoints: 0, referralCode: `${c.name.split(' ')[0].toUpperCase().slice(0, 6)}${100 + i}`, ...c,
  }));
  s.offers = s.offers.map((o) => ({ usageLimit: 0, used: 0, maxDiscount: 0, ...o }));

  // Sample shipping details for past orders.
  let outCount = 0;
  s.orders = s.orders.map((o, i) => {
    let { status, history } = o;
    if (status === 'shipped' && outCount < 2) {
      outCount += 1; status = 'out'; history = [...history, { status: 'out', at: iso(now, -0.1) }];
    }
    const sent = ['shipped', 'out', 'delivered'].includes(status);
    return { ...o, status, history, shipping: o.shipping || { courier: sent ? 'Delhivery (demo)' : '', tracking: sent ? `OVT${100000 + i * 37}` : '', eta: iso(new Date(o.createdAt), 6) } };
  });
  const delivered = s.orders.filter((o) => o.status === 'delivered' && now - new Date(o.createdAt) < 40 * 864e5);
  if (delivered[1] && !delivered[1].request) delivered[1].request = { type: 'return', reason: 'Corner arrived creased', status: 'requested', at: iso(now, -1) };

  // Sample reviews, clearly marked as such in the shop.
  const listed = s.products.filter((p) => !p.hidden);
  s.reviews = listed.flatMap((p, i) => Array.from({ length: 1 + (i % 3) }, (_, k) => {
    const [rating, title, text] = NOTES[(i + k * 2) % NOTES.length];
    return { id: `rev-${p.id}-${k}`, productId: p.id, customerId: null, name: NAMES[(i + k) % NAMES.length], rating, title, text, photo: '', helpful: (i * 3 + k) % 7, voters: [], status: 'approved', verified: (i + k) % 3 !== 0, reply: '', sample: true, createdAt: iso(now, -(5 + ((i * 7 + k * 13) % 120))) };
  }));
  s.reviews.unshift({ id: 'rev-pending-1', productId: listed[0].id, customerId: null, name: 'Meera P.', rating: 4, title: 'Waiting for approval', text: 'Bright print. This sample review is waiting in the admin queue.', photo: '', helpful: 0, voters: [], status: 'pending', verified: false, reply: '', sample: true, createdAt: iso(now, -1) });

  s.giftCards = [{ code: 'GIFT-DEMO-500', amount: 500, balance: 500, ownerId: s.customers[0]?.id || null, to: 'Priya Mehta', message: 'Sample gift card', createdAt: iso(now, -20) }];
  s.stockMoves = [];
  s.notices = [{ id: 'n-welcome', customerId: null, kind: 'offer', title: 'Welcome to OwnV!be', body: 'Use WELCOME10 for 10% off orders of ₹499 or more.', to: '/offers', at: iso(now, -2) }];
  s.announcements = [
    { id: 'a1', text: `Free delivery on orders above ₹${s.settings.freeAt}`, to: '/shipping-policy', active: true },
    { id: 'a2', text: 'Buy 2, get 1 on minimalist and abstract prints', to: '/offers', active: true },
    { id: 'a3', text: '10% off your first order: WELCOME10', to: '/offers', active: true },
  ];
  s.banners = [{ id: 'b1', title: 'Build a set, save more', text: 'Pick any posters: 5% off two, 10% off three, 15% off five.', cta: 'Build your set', to: '/bundle', active: true }];
  s.campaigns = [{ id: 'cm1', name: 'Weekend wall sale', message: '20% off orders of ₹1,499 or more with WALL20.', audience: 'all', status: 'draft', createdAt: iso(now, -1) }];
  s.adminLog = [];
  s.messages = [];
  Object.assign(s, { wrap: s.wrap || '', giftMessage: s.giftMessage || '', giftCardCode: s.giftCardCode || '', compare: s.compare || [], viewed: s.viewed || [], seenAt: s.seenAt || iso(now, -3), cartAt: s.cartAt || null, day: dayKey(now) });
  return s;
}
