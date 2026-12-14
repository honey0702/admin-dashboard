/** Contact, FAQ and policy pages. Wording is a starting draft for the client to review with their advisor. */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Clock, Mail, MapPin, Phone } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { cn, inr } from '../../lib/utils';
import { sendMessage, useStore } from '../lib/db';
import { RETURN_DAYS } from '../lib/orders';
import { PageHead } from '../components/fx';
import { Field, isEmail, toast } from '../components/ui';

const Draft = () => <p className="t-caption mb-6 rounded-[6px] bg-elevated px-3 py-2 text-muted">Sample policy text for this demo. Review it with a legal advisor before launch.</p>;

export function Contact() {
  const s = useStore();
  const set = s.settings;
  const [form, setForm] = useState({ name: '', email: '', topic: 'Order', message: '' });
  const [errors, setErrors] = useState({});
  const [sent, setSent] = useState(false);
  const submit = (e) => {
    e.preventDefault();
    const next = {
      ...(form.name.trim().length < 2 && { name: 'Enter your name' }),
      ...(!isEmail(form.email) && { email: 'Enter a valid email address' }),
      ...(form.message.trim().length < 10 && { message: 'Write at least a sentence so we can help' }),
    };
    setErrors(next);
    if (Object.keys(next).length) return;
    sendMessage({ ...form, name: form.name.trim(), email: form.email.trim().toLowerCase(), message: form.message.trim() });
    setSent(true);
    toast('Message sent');
  };
  const info = [[MapPin, set.address], [Phone, set.phone], [Mail, set.email], [Clock, set.hours]];
  return (
    <>
      <PageHead title="Contact us" sub="Questions about an order, a custom print or a bulk order for a café or office? Write to us." />
      <div className="wrap grid items-start gap-10 py-8 lg:grid-cols-[1fr_1.4fr] lg:py-12">
        <aside className="space-y-4">
          {info.map(([Icon, text]) => <p key={text} className="flex gap-3 text-ink-2"><Icon size={18} className="mt-0.5 shrink-0 text-primary" />{text}</p>)}
          <a href={`https://wa.me/${set.whatsapp}`} target="_blank" rel="noreferrer" className="btn-x btn-line !min-h-10 text-sm">Message us on WhatsApp</a>
          <p className="t-caption text-faint">Demo contact details. Replace them with the real ones before launch.</p>
        </aside>
        {sent ? (
          <div className="panel p-6"><p className="font-semibold">Thanks, {form.name.split(' ')[0]}.</p><p className="mt-2 text-ink-2">Your message is saved and visible to the store team in the admin panel. In a live store we’d reply to {form.email} within a working day.</p><Button className="mt-4" variant="outline" onClick={() => { setSent(false); setForm({ ...form, message: '' }); }}>Send another</Button></div>
        ) : (
          <form className="panel space-y-4 p-5 sm:p-6" onSubmit={submit} noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" value={form.name} error={errors.name} autoComplete="name" onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <Field label="Email" type="email" value={form.email} error={errors.email} autoComplete="email" onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <Field as="select" label="Topic" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })}>
              {['Order', 'Custom poster', 'Bulk or business order', 'Returns', 'Something else'].map((t) => <option key={t}>{t}</option>)}
            </Field>
            <Field as="textarea" rows={5} label="Message" value={form.message} error={errors.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
            <Button type="submit" size="lg">Send message</Button>
          </form>
        )}
      </div>
    </>
  );
}

export function Faq() {
  const s = useStore();
  const set = s.settings;
  const [open, setOpen] = useState(0);
  const items = [
    ['How long does delivery take?', `We print within ${set.dispatchDays} working days. Delivery then takes about ${set.localDays} days locally and ${set.nationalDays} days across the rest of India. Enter your PIN code on any poster to see an estimate.`],
    ['How much is delivery?', `Delivery is ${inr(set.deliveryFee)}. Orders of ${inr(set.freeAt)} or more ship free.`],
    ['Are frames included?', 'No. Frames in our photos show how a print looks on a wall. We sell prints only.'],
    ['Which paper should I choose?', 'Matte is our everyday choice with no glare. Glossy makes colours richer. Canvas has a woven texture and suits art prints.'],
    ['Can I make my own poster?', <>Yes. Use the <Link to="/create" className="link">poster creator</Link> to upload a photo, add text and see the price before you order.</>],
    ['Do you offer discounts on several posters?', <>Yes. Build a <Link to="/bundle" className="link">combo of 2, 3 or 5</Link> or a <Link to="/wall" className="link">gallery wall</Link> and the set discount is applied automatically.</>],
    ['Can I return a poster?', `If a print arrives damaged or misprinted, request a return from your order page within ${RETURN_DAYS} days of delivery.`],
    ['Can I cancel my order?', 'You can request cancellation from your order page until it is printed. Our team confirms it.'],
    ['How do gift cards work?', <>Buy one on the <Link to="/gift-cards" className="link">gift card page</Link> and enter the code at checkout. Any unused balance stays on the card.</>],
    ['Is payment on this site real?', 'No. This is a demo store. Every payment is simulated and no card or bank details are collected.'],
  ];
  return (
    <>
      <PageHead title="Frequently asked questions" />
      <div className="wrap max-w-3xl py-8 lg:py-12">
        <ul className="divide-y divide-line border-y border-line">
          {items.map(([q, a], i) => (
            <li key={q}>
              <h2><button type="button" className="flex w-full cursor-pointer items-center justify-between gap-4 py-5 text-left font-semibold" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}>{q}<ChevronDown size={18} className={cn('shrink-0 transition-transform', open === i && 'rotate-180')} /></button></h2>
              {open === i && <p className="pb-5 text-ink-2">{a}</p>}
            </li>
          ))}
        </ul>
        <p className="mt-8 text-ink-2">Still stuck? <Link to="/contact" className="link">Contact us</Link>.</p>
      </div>
    </>
  );
}

function Policy({ title, children }) {
  return (
    <>
      <PageHead title={title} />
      <div className="wrap max-w-3xl py-8 lg:py-12"><Draft /><div className="prose-policy space-y-4 text-ink-2 [&_h2]:pt-4 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-ink">{children}</div></div>
    </>
  );
}

export function ShippingPolicy() {
  const set = useStore().settings;
  return (
    <Policy title="Shipping policy">
      <p>Every poster is printed to order and dispatched within {set.dispatchDays} working days.</p>
      <h2>Delivery times</h2>
      <p>Local deliveries take about {set.localDays} days after dispatch. Other serviceable PIN codes take about {set.nationalDays} days. These are estimates, not guarantees.</p>
      <h2>Charges</h2>
      <p>Delivery costs {inr(set.deliveryFee)} per order and is free on orders of {inr(set.freeAt)} or more after discounts.</p>
      <h2>Where we deliver</h2>
      <p>Checkout tells you if your PIN code is serviceable. If it isn’t, contact us and we’ll see what we can do.</p>
      <h2>Packaging</h2>
      <p>Prints ship rolled in a rigid tube, or flat between boards for A4.</p>
    </Policy>
  );
}

export function RefundPolicy() {
  return (
    <Policy title="Returns and refund policy">
      <p>We want you to love your walls. If something is wrong, we’ll make it right.</p>
      <h2>Damaged or misprinted posters</h2>
      <p>Request a return from your order page within {RETURN_DAYS} days of delivery and attach a short description. We replace the print or refund you once the request is approved.</p>
      <h2>Change of mind</h2>
      <p>Because each poster is printed for you, we can’t accept returns for change of mind.</p>
      <h2>Custom posters</h2>
      <p>Custom designs can be replaced only for print faults, not for spelling or photo choices approved at order time.</p>
      <h2>Cancellations</h2>
      <p>You can request cancellation until your order is printed. Prepaid orders are refunded to the original payment method.</p>
    </Policy>
  );
}

export function Privacy() {
  return (
    <Policy title="Privacy policy">
      <p>We collect only what we need to make and deliver your order: your name, contact details, delivery address and order history.</p>
      <h2>Photos you upload</h2>
      <p>Photos for custom posters and reviews are used only to print your order and show your review.</p>
      <h2>Sharing</h2>
      <p>We share your address with our courier to deliver your parcel. We never sell your data.</p>
      <h2>In this demo</h2>
      <p>Everything you enter is stored only in your own browser and never sent to a server.</p>
    </Policy>
  );
}

export function Terms() {
  return (
    <Policy title="Terms and conditions">
      <p>By ordering from this store you agree to these terms.</p>
      <h2>Prices</h2>
      <p>Prices include GST and are shown in Indian rupees. Offers and coupons can’t be exchanged for cash.</p>
      <h2>Colours</h2>
      <p>Screens differ, so printed colours may vary slightly from what you see.</p>
      <h2>Your content</h2>
      <p>You confirm you have the right to print any photo or text you upload.</p>
    </Policy>
  );
}
