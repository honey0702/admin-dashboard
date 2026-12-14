/** Demo catalogue, offers, customers and order history, dated relative to today. */
import { priceCart, dayKey } from '../lib/pricing.js';

const CATEGORIES = [
  ['motivational', 'Motivational', 'A nudge for the desk', 'rise'],
  ['nature', 'Nature & Landscape', 'Mountains, coasts, dunes', 'himalaya'],
  ['abstract', 'Abstract Art', 'Shape and colour', 'bauhaus'],
  ['minimalist', 'Minimalist', 'Quiet walls', 'bloom'],
  ['movie', 'Movie & Entertainment', 'Original cinema art', 'retro'],
  ['typography', 'Typography', 'Words worth framing', 'walls'],
  ['business', 'Business & Educational', 'Offices and classrooms', 'elements'],
  ['custom', 'Custom Posters', 'Made with your details', 'starmap'],
];

// [art, name, category, price, mrp, stock, sold, daysOld, flags (F featured, T trending, C custom), description]
const PRODUCTS = [
  ['rise', 'Rise Before the Sun', 'motivational', 349, 499, 42, 186, 40, 'FT', 'A half-risen sun over ruled horizon lines. For people who do their best work before anyone else is awake.'],
  ['percent', 'One Percent Better', 'motivational', 299, 449, 35, 142, 12, 'T', 'Small steps, drawn as a staircase. A calm reminder that consistency beats intensity.'],
  ['keepgoing', 'Keep Going', 'motivational', 299, 399, 18, 120, 70, '', 'Loud, stacked type in signal red. Hang it where you tend to give up.'],
  ['summit', 'The Summit Is a Decision', 'motivational', 399, 549, 4, 88, 95, '', 'A single peak and a single flag, printed in deep indigo.'],
  ['himalaya', 'Himalayan Dawn', 'nature', 449, 649, 30, 214, 55, 'FT', 'Ridgelines fading into a rose sky, drawn after early light in Himachal.'],
  ['coast', 'Konkan Tide', 'nature', 399, 549, 26, 133, 25, 'F', 'Rolling bands of sea green meeting warm sand along the western coast.'],
  ['forest', 'Pine Mist', 'nature', 349, 499, 21, 97, 8, '', 'Layered conifers in deepening greens, with a low pale moon.'],
  ['desert', 'Thar at Dusk', 'nature', 399, 599, 0, 156, 80, '', 'Long dune curves under a burnt-orange sun.'],
  ['bauhaus', 'Bauhaus Study No. 4', 'abstract', 499, 699, 33, 175, 30, 'FT', 'Quarter circles and squares on a strict grid, in the spirit of the 1920s workshops.'],
  ['arches', 'Terracotta Arches', 'abstract', 449, 599, 29, 162, 18, 'F', 'Concentric arches in clay, ochre and chalk. Pairs well with wood and cane.'],
  ['blobs', 'Soft Matter', 'abstract', 399, 549, 24, 81, 6, 'T', 'Cut-paper forms drifting across warm ivory.'],
  ['signal', 'Signal & Noise', 'abstract', 449, 649, 15, 64, 60, '', 'Off-centre rings interrupted by hard horizontal lines.'],
  ['bloom', 'Single Line Bloom', 'minimalist', 299, 449, 48, 203, 45, 'F', 'One unbroken line becomes a flower. Understated enough for any room.'],
  ['moon', 'Quiet Moon', 'minimalist', 349, 449, 37, 128, 22, 'T', 'A chalk moon over a single hairline horizon on charcoal.'],
  ['vase', 'Still Life, Olive Branch', 'minimalist', 349, 499, 28, 104, 10, '', 'A stoneware vase and one branch, in three flat colours.'],
  ['horizon', 'Horizon 01', 'minimalist', 299, 399, 31, 91, 3, '', 'Two colour fields and a sun. The simplest thing in the shop.'],
  ['noir', 'The Night Local', 'movie', 399, 549, 22, 110, 35, '', 'An original noir one-sheet: a late train, a long beam of light, and nobody on the platform.'],
  ['orbit', 'The Last Orbit', 'movie', 449, 599, 19, 147, 15, 'T', 'Original science-fiction poster art with a ringed giant and one very small ship.'],
  ['retro', 'Summer of ’86', 'movie', 399, 599, 27, 139, 5, 'F', 'Striped sunset, lone palm. The film never existed; the mood did.'],
  ['vinyl', 'Side A', 'movie', 349, 449, 3, 99, 65, '', 'A record, drawn large, for the listening corner.'],
  ['walls', 'Make Your Walls Speak', 'typography', 349, 499, 50, 168, 28, 'F', 'Our house poster. Heavy type, one red full stop.'],
  ['chai', 'But First, Chai', 'typography', 249, 349, 60, 231, 50, 'T', 'The only productivity system that has ever worked. Made for kitchens and pantry walls.'],
  ['slow', 'Slow Down', 'typography', 299, 399, 25, 73, 4, '', 'Outline lettering repeating down the sheet, with one line filled in.'],
  ['surat', 'Surat, Diamond City', 'typography', 399, 549, 34, 118, 2, 'T', 'A city poster for home: the bridge over the Tapi and a cut diamond.'],
  ['rocket', 'Ship It', 'business', 349, 499, 23, 86, 20, '', 'A launch poster for teams that would rather release than polish forever.'],
  ['elements', 'Elements of a Business', 'business', 499, 699, 17, 69, 75, '', 'Twenty essentials arranged like a periodic table. A useful office or classroom chart.'],
  ['solar', 'The Solar System', 'business', 449, 599, 40, 152, 90, '', 'All eight planets in order, labelled, on deep navy. Sizes are illustrative.'],
  ['focus', 'Deep Work', 'business', 299, 449, 29, 77, 14, '', 'A target with one mark at its centre. One thing at a time.'],
  ['starmap', 'Our Night Sky', 'custom', 599, 799, 99, 124, 33, 'FC', 'A decorative star chart for your date. Add the names, place and date and we send a proof before printing.'],
  ['citymap', 'Your City, Mapped', 'custom', 649, 899, 99, 58, 11, 'C', 'A stylised street map with your city name beneath it.'],
  ['dateprint', 'The Day It Began', 'custom', 499, 699, 99, 66, 7, 'C', 'An anniversary or birthday, set large. Tell us the date and the names.'],
  ['photo', 'Your Photo, Gallery Print', 'custom', 549, 749, 99, 95, 48, 'C', 'Your own photograph with a gallery border and caption. We collect the file by email after you order.'],
];

const day = (offset, now) => { const d = new Date(now); d.setDate(d.getDate() + offset); return d; };

function offers(now) {
  const range = (from, to) => ({ start: dayKey(day(from, now)), end: dayKey(day(to, now)), active: true });
  const base = { code: '', value: 0, minSubtotal: 0, categories: [], productIds: [] };
  return [
    { ...base, id: 'off-b2g1', type: 'b2g1', title: 'Buy 2, get 1 free', description: 'Add any three minimalist or abstract posters. The lowest priced one is on us.', categories: ['minimalist', 'abstract'], ...range(-10, 20) },
    { ...base, id: 'off-set', type: 'bundle', title: 'Gallery wall set', description: 'Three prints chosen to hang together. Buy all three and take 25% off the set.', productIds: ['p10', 'p13', 'p15'], value: 25, ...range(-5, 12) },
    { ...base, id: 'off-welcome', type: 'percent', title: '10% off your first wall', description: 'On orders of ₹499 or more.', code: 'WELCOME10', value: 10, minSubtotal: 499, ...range(-60, 90) },
    { ...base, id: 'off-wall', type: 'percent', title: 'Weekend wall sale', description: '20% off orders of ₹1,499 or more.', code: 'WALL20', value: 20, minSubtotal: 1499, ...range(-2, 3) },
    { ...base, id: 'off-flat', type: 'flat', title: '₹150 off', description: 'A flat ₹150 off orders of ₹999 or more.', code: 'FLAT150', value: 150, minSubtotal: 999, ...range(-15, 30) },
    { ...base, id: 'off-study', type: 'percent', title: 'Classroom & office', description: '15% off business and educational posters.', categories: ['business'], code: 'STUDY15', value: 15, ...range(-20, 45) },
    { ...base, id: 'off-ship', type: 'shipping', title: 'Free delivery', description: 'No delivery fee on any order size.', code: 'FREESHIP', ...range(-1, 8) },
    { ...base, id: 'off-festive', type: 'percent', title: 'Festive lights sale', description: 'Our festive season offer.', code: 'FESTIVE30', value: 30, minSubtotal: 999, ...range(-45, -25) },
  ];
}

// [name, email, phone, line, area, city, state, pin, joinedDaysAgo]
const CUSTOMERS = [
  ['Priya Mehta', 'priya@example.com', '9876500011', '14 Shanti Residency, Ghod Dod Road', 'Athwa', 'Surat', 'Gujarat', '395007', 340],
  ['Arjun Nair', 'arjun@example.com', '9876500022', '3B Lakeview Apartments', 'Indiranagar', 'Bengaluru', 'Karnataka', '560038', 300],
  ['Sneha Kulkarni', 'sneha@example.com', '9876500033', '22 Prabhat Road, Lane 5', 'Erandwane', 'Pune', 'Maharashtra', '411004', 230],
  ['Rohan Desai', 'rohan@example.com', '9876500044', '501 Silver Heights', 'Adajan', 'Surat', 'Gujarat', '395009', 170],
  ['Fatima Sheikh', 'fatima@example.com', '9876500055', '8 Hill View Society', 'Bandra West', 'Mumbai', 'Maharashtra', '400050', 90],
  ['Vikram Singh', 'vikram@example.com', '9876500066', 'C-42 Malviya Nagar', 'Malviya Nagar', 'Jaipur', 'Rajasthan', '302017', 40],
  ['Ananya Iyer', 'ananya@example.com', '9876500077', '17 Venkatesh Street', 'Adyar', 'Chennai', 'Tamil Nadu', '600020', 12],
];

export function createSeed(now = new Date()) {
  const products = PRODUCTS.map(([art, name, category, price, mrp, stock, sold, daysOld, flags, description], n) => ({
    id: `p${String(n + 1).padStart(2, '0')}`,
    art, name, category, price, mrp, stock, sold, description,
    image: '',
    featured: flags.includes('F'),
    trending: flags.includes('T'),
    customisable: flags.includes('C'),
    createdAt: day(-daysOld, now).toISOString(),
  }));

  const customers = CUSTOMERS.map(([name, email, phone, line, area, city, st, pin, joined], n) => ({
    id: `cus-${n + 1}`, name, email, phone, password: 'demo1234', wishlist: n === 0 ? ['p05', 'p29'] : [],
    joinedAt: day(-joined, now).toISOString(),
    addresses: [{ id: `adr-${n + 1}`, label: 'Home', name, phone, line, area, city, state: st, pin }],
  }));

  // Order history: about four a month for most of a year, denser in the last fortnight.
  const ages = [...Array.from({ length: 40 }, (_, i) => 330 - i * 8), 29, 27, 25, 23, 21, 19, 17, 15, 14, 12, 10, 9, 7, 6, 5, 4, 3, 2, 2, 1, 1, 0].sort((a, b) => b - a);
  const sizes = ['A4', 'A3', 'A3', 'A2'];
  const methods = ['upi', 'upi', 'card', 'cod', 'netbanking'];
  const orders = ages.map((age, n) => {
    const eligible = customers.filter((c) => now - new Date(c.joinedAt) >= age * 864e5);
    const customer = eligible.length ? eligible[(n * 3) % eligible.length] : customers[0];
    const lines = Array.from({ length: 1 + (n % 3) }, (_, k) => ({
      productId: products[(n * 7 + k * 11) % 28].id,
      size: sizes[(n + k) % 4], material: (n + k) % 5 === 0 ? 'canvas' : 'matte', qty: 1 + ((n + k) % 4 === 0 ? 1 : 0), custom: '',
    }));
    const priced = priceCart({ lines, products, offers: [], now });
    const created = day(-age, now);
    if (age === 0) created.setTime(now.getTime() - 40 * 60 * 1000);
    else created.setHours(10 + (n % 9), (n * 13) % 60, 0, 0);
    let status = 'delivered';
    if (age <= 12) status = 'shipped';
    if (age <= 5) status = 'processing';
    if (age <= 2) status = 'confirmed';
    if (age <= 1) status = 'pending';
    if (n % 17 === 6) status = 'cancelled';
    const method = methods[n % methods.length];
    let paymentStatus = method === 'cod' && status !== 'delivered' ? 'pending' : 'paid';
    if (status === 'cancelled') paymentStatus = method === 'cod' ? 'void' : 'refunded';
    const steps = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'];
    const reached = status === 'cancelled' ? ['pending', 'cancelled'] : steps.slice(0, steps.indexOf(status) + 1);
    const history = reached.map((s, i) => ({ status: s, at: new Date(Math.min(now.getTime(), created.getTime() + i * 9 * 36e5)).toISOString() }));
    const a = customer.addresses[0];
    return {
      id: `OV-${10200 + n + 1}`,
      customerId: customer.id,
      contact: { name: customer.name, email: customer.email, phone: customer.phone },
      address: { line: a.line, area: a.area, city: a.city, state: a.state, pin: a.pin },
      items: priced.items.map((i) => ({ productId: i.productId, name: i.product.name, art: i.product.art, size: i.size, material: i.material, custom: '', qty: i.qty, unit: i.unit })),
      subtotal: priced.subtotal, offers: [], coupon: '', couponDiscount: 0, discount: 0,
      delivery: priced.delivery, total: priced.total,
      paymentMethod: method, paymentStatus, status, history,
      createdAt: created.toISOString(),
    };
  }).reverse();

  return {
    version: 1,
    products,
    categories: CATEGORIES.map(([id, name, blurb, art]) => ({ id, name, blurb, art })),
    offers: offers(now),
    customers,
    orders,
    orderSeq: 10200 + ages.length,
    cart: [],
    coupon: '',
    guestWishlist: [],
    sessionId: null,
    admin: false,
    subscribers: [],
    recentOrderIds: [],
  };
}
