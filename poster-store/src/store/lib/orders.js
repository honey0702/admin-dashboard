export const ORDER_STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'out', 'delivered', 'cancelled'];
export const TRACK_STEPS = ORDER_STATUSES.slice(0, 6);

export const STATUS_META = {
  pending: { label: 'Order placed', tone: 'warning', note: 'We have your order and will confirm it shortly.' },
  confirmed: { label: 'Confirmed', tone: 'primary', note: 'Your order is confirmed and queued for printing.' },
  processing: { label: 'Processing', tone: 'primary', note: 'Your posters are being printed and packed.' },
  shipped: { label: 'Shipped', tone: 'primary', note: 'Your parcel is with the courier.' },
  out: { label: 'Out for delivery', tone: 'primary', note: 'The courier will deliver today.' },
  delivered: { label: 'Delivered', tone: 'success', note: 'Delivered. Enjoy your walls.' },
  cancelled: { label: 'Cancelled', tone: 'danger', note: 'This order was cancelled.' },
};

export const PAYMENT_METHODS = [
  { id: 'upi', label: 'UPI', note: 'Simulated UPI request' },
  { id: 'card', label: 'Credit or debit card', note: 'Simulated gateway, no card details needed' },
  { id: 'netbanking', label: 'Net banking', note: 'Simulated bank redirect' },
  { id: 'cod', label: 'Cash on delivery', note: 'Pay when your parcel arrives' },
];

export const PAYMENT_STATUS = {
  paid: { label: 'Paid', tone: 'success' },
  pending: { label: 'Due on delivery', tone: 'warning' },
  refunded: { label: 'Refunded', tone: 'neutral' },
  void: { label: 'Not collected', tone: 'muted' },
};

export const paymentLabel = (id) => (id === 'giftcard' ? 'Gift card' : PAYMENT_METHODS.find((m) => m.id === id)?.label || id);

export const COURIERS = ['BlueDart (demo)', 'Delhivery (demo)', 'India Post (demo)'];
export const RETURN_DAYS = 7;
