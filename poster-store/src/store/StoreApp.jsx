/** Customer shop routes. The store admin is a separate page (admin.html). */
import { Suspense, lazy, useEffect } from 'react';
import { HashRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { PageTransition } from '../components/ui/motion';
import { EmptyState } from '../components/ui/empty-state';
import { Skeleton } from '../components/ui/skeleton';
import { Footer, Header, WhatsAppButton } from './components/chrome';
import { getState } from './lib/db';
import { ShopProvider } from './components/shop';
import { Toasts } from './components/ui';
import Home from './pages/Home';

const Shop = lazy(() => import('./pages/Shop'));
const Product = lazy(() => import('./pages/Product'));
const Offers = lazy(() => import('./pages/Offers'));
const named = (load, name) => lazy(() => load().then((m) => ({ default: m[name] })));
const checkout = () => import('./pages/Checkout');
const account = () => import('./pages/Account');
const Cart = named(checkout, 'Cart');
const Checkout = named(checkout, 'Checkout');
const OrderPlaced = named(checkout, 'OrderPlaced');
const Auth = named(() => import('./pages/Auth'), 'Auth');
const Account = named(account, 'Account');
const Wishlist = named(account, 'Wishlist');
const Track = named(account, 'Track');
const Help = named(account, 'Help');
const studio = () => import('./pages/Studio');
const info = () => import('./pages/Info');
const Create = named(studio, 'Create');
const Room = named(studio, 'Room');
const Wall = named(studio, 'Wall');
const Bundle = named(studio, 'Bundle');
const GiftCards = named(studio, 'GiftCards');
const Compare = named(studio, 'Compare');
const Contact = named(info, 'Contact');
const Faq = named(info, 'Faq');
const ShippingPolicy = named(info, 'ShippingPolicy');
const RefundPolicy = named(info, 'RefundPolicy');
const Privacy = named(info, 'Privacy');
const Terms = named(info, 'Terms');

/** Page titles and meta descriptions for each route. Product pages use the product itself. */
const SEO = {
  '/': ['Posters for every wall', 'Original wall posters printed in India on matte, glossy or canvas. Shop by room or mood, build a gallery wall or design your own.'],
  '/shop': ['Shop all posters', 'Browse every poster by category, room, mood, size, paper, colour and price.'],
  '/offers': ['Offers and coupons', 'Current poster deals, coupon codes and combo discounts.'],
  '/create': ['Design your own poster', 'Upload a photo, add your words, choose a font and see the price before you order.'],
  '/room': ['See posters in your room', 'Try posters on a bedroom, living room, office or café wall before you buy.'],
  '/wall': ['Gallery wall builder', 'Choose a layout, fill each frame and get a set discount on your gallery wall.'],
  '/bundle': ['Poster combos', 'Pick 2, 3 or 5 posters and save up to 15% automatically.'],
  '/gift-cards': ['Gift cards', 'Poster gift cards from ₹500. They never expire.'],
  '/compare': ['Compare posters', 'Compare up to three posters side by side.'],
  '/cart': ['Your cart', 'Review the posters in your cart.'],
  '/checkout': ['Checkout', 'Secure demo checkout.'],
  '/wishlist': ['Wishlist', 'Posters you saved for later.'],
  '/track': ['Track your order', 'Track an order with your order number and email.'],
  '/help': ['Help', 'Shipping, returns, sizes and paper.'],
  '/contact': ['Contact us', 'Get in touch about orders, custom prints and bulk orders.'],
  '/faq': ['FAQ', 'Answers about delivery, paper, frames, returns and gift cards.'],
  '/shipping-policy': ['Shipping policy', 'Dispatch times, delivery charges and serviceable areas.'],
  '/refund-policy': ['Returns and refund policy', 'How returns, replacements and cancellations work.'],
  '/privacy': ['Privacy policy', 'What we collect and how we use it.'],
  '/terms': ['Terms and conditions', 'Terms for ordering from the store.'],
  '/login': ['Sign in', 'Sign in to your account.'],
  '/register': ['Create an account', 'Create an account to save addresses, track orders and earn points.'],
};

function useSeo(pathname) {
  useEffect(() => {
    const s = getState();
    const store = s.settings.storeName;
    let [title, description] = SEO[pathname] || (pathname.startsWith('/account') ? ['Your account', 'Orders, addresses and rewards.'] : [null, null]);
    const product = pathname.startsWith('/product/') && s.products.find((p) => p.id === pathname.split('/')[2]);
    if (product) [title, description] = [`${product.name} poster`, product.description || `${product.name} wall poster in A4 to A1.`];
    document.title = title ? `${title} | ${store}` : store;
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) { meta = document.createElement('meta'); meta.name = 'description'; document.head.appendChild(meta); }
    meta.content = description || s.settings.tagline;
  }, [pathname]);
}

const PageFallback = () => (
  <div className="wrap section" role="status" aria-label="Loading page">
    <Skeleton className="h-9 w-64" />
    <div className="grid-products cols-4 mt-8">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="aspect-[3/4]" />)}</div>
  </div>
);

function Storefront() {
  const location = useLocation();
  // Account tabs share one key so switching tabs doesn't replay the page transition.
  // Sign in and register also share one, so the form slides between them.
  const isAuth = location.pathname === '/login' || location.pathname === '/register';
  useSeo(location.pathname);
  const key = isAuth ? '/auth' : location.pathname.startsWith('/account') ? '/account' : location.pathname;
  return (
    <ShopProvider>
      <div className="flex min-h-dvh flex-col bg-paper">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-[90] focus:bg-card focus:p-3" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to content</a>
        <Header />
        <main id="main" tabIndex={-1} className="grow outline-none">
          <AnimatePresence mode="wait" initial={false} onExitComplete={() => window.scrollTo({ top: 0, behavior: 'instant' })}>
            <PageTransition key={key}>
              <Suspense fallback={<PageFallback />}>
                <Routes location={location}>
                  <Route path="/" element={<Home />} />
                  <Route path="/shop" element={<Shop />} />
                  <Route path="/product/:id" element={<Product />} />
                  <Route path="/offers" element={<Offers />} />
                  <Route path="/cart" element={<Cart />} />
                  <Route path="/checkout" element={<Checkout />} />
                  <Route path="/order-placed/:id" element={<OrderPlaced />} />
                  <Route path="/login" element={<Auth mode="login" />} />
                  <Route path="/register" element={<Auth mode="register" />} />
                  <Route path="/account" element={<Account />} />
                  <Route path="/account/orders/:id" element={<Account />} />
                  <Route path="/account/:tab" element={<Account />} />
                  <Route path="/wishlist" element={<Wishlist />} />
                  <Route path="/track" element={<Track />} />
                  <Route path="/help" element={<Help />} />
                  <Route path="/create" element={<Create />} />
                  <Route path="/room" element={<Room />} />
                  <Route path="/wall" element={<Wall />} />
                  <Route path="/bundle" element={<Bundle />} />
                  <Route path="/gift-cards" element={<GiftCards />} />
                  <Route path="/compare" element={<Compare />} />
                  <Route path="/contact" element={<Contact />} />
                  <Route path="/faq" element={<Faq />} />
                  <Route path="/shipping-policy" element={<ShippingPolicy />} />
                  <Route path="/refund-policy" element={<RefundPolicy />} />
                  <Route path="/privacy" element={<Privacy />} />
                  <Route path="/terms" element={<Terms />} />
                  <Route path="*" element={<div className="wrap section"><EmptyState title="Page not found" sub="The page you’re after doesn’t exist." action={<Link to="/" className="link">Go to the homepage</Link>} /></div>} />
                </Routes>
              </Suspense>
            </PageTransition>
          </AnimatePresence>
        </main>
        {!isAuth && <Footer />}
        {!isAuth && <WhatsAppButton />}
      </div>
    </ShopProvider>
  );
}

export default function StoreApp() {
  return (
    <MotionConfig reducedMotion="user">
      {/* URL-bound search and filter inputs need synchronous updates, not transitions. */}
      <HashRouter useTransitions={false}>
        <Storefront />
        <Toasts />
      </HashRouter>
    </MotionConfig>
  );
}
