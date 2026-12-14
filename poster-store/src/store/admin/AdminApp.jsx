/** Store admin shell: demo sign-in, navigation and every section. */
import { useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { BarChart3, Boxes, FolderTree, LayoutDashboard, LogOut, Megaphone, MessageSquareText, Package, Receipt, RotateCcw, Settings as Cog, Store, Tag, Truck, Users } from 'lucide-react';
import { BrandMark } from '../../components/Brand';
import { Button } from '../../components/ui/button';
import { ConfirmDialog } from '../../components/ui/confirm-dialog';
import { EASE } from '../../lib/motion';
import { cn } from '../../lib/utils';
import { ADMIN_LOGIN, adminLogin, adminLogout, resetDemo, useStore } from '../lib/db';
import { Field, toast } from '../components/ui';
import Dashboard from './Dashboard';
import Products from './Products';
import Orders from './Orders';
import Offers from './Offers';
import Customers from './Customers';
import Categories from './Categories';
import Inventory from './Inventory';
import Reviews from './Reviews';
import Shipping from './Shipping';
import Reports from './Reports';
import Marketing from './Marketing';
import Settings from './Settings';

const NAV = [
  ['/admin', 'Dashboard', LayoutDashboard],
  ['/admin/orders', 'Orders', Receipt],
  ['/admin/products', 'Products', Package],
  ['/admin/categories', 'Categories', FolderTree],
  ['/admin/inventory', 'Inventory', Boxes],
  ['/admin/offers', 'Offers', Tag],
  ['/admin/customers', 'Customers', Users],
  ['/admin/reviews', 'Reviews', MessageSquareText],
  ['/admin/shipping', 'Shipping', Truck],
  ['/admin/marketing', 'Marketing', Megaphone],
  ['/admin/reports', 'Reports', BarChart3],
  ['/admin/settings', 'Settings', Cog],
];

export const AdminHead = ({ title, sub, children }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="t-page">{title}</h1>{sub && <p className="mt-1 text-sm text-muted">{sub}</p>}</div>
    {children && <div className="flex flex-wrap gap-2">{children}</div>}
  </div>
);

function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const submit = (e) => {
    e.preventDefault();
    const result = adminLogin(email, password);
    if (!result.ok) setError(result.error);
  };
  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#161514] p-5">
      <div className="panel w-full max-w-sm p-7">
        <div className="flex items-center gap-2"><BrandMark size={32} /><span className="text-lg font-bold">{useStore().settings.storeName}</span></div>
        <h1 className="t-page mt-6">Store admin</h1>
        <p className="mt-1 text-sm text-muted">Sign in to manage the online shop.</p>
        <form className="mt-5 space-y-4" onSubmit={submit} noValidate>
          <Field label="Email" type="email" value={email} onChange={(e) => { setEmail(e.target.value); setError(''); }} autoComplete="username" autoFocus />
          <Field label="Password" type="password" value={password} onChange={(e) => { setPassword(e.target.value); setError(''); }} autoComplete="current-password" />
          {error && <p className="rounded-[4px] bg-danger-soft p-3 text-sm font-medium text-danger" role="alert">{error}</p>}
          <Button type="submit" size="lg" className="w-full">Sign in</Button>
        </form>
        <button type="button" className="mt-4 w-full cursor-pointer rounded-[4px] border border-dashed border-line-2 p-3 text-left text-sm hover:bg-elevated" onClick={() => { setEmail(ADMIN_LOGIN.email); setPassword(ADMIN_LOGIN.password); }}>
          <span className="block font-semibold">Fill demo credentials</span>
          <span className="text-muted">{ADMIN_LOGIN.email} / {useStore().settings.adminPassword}</span>
        </button>
        <a href="./index.html" className="link mt-4 block text-center text-sm">Back to the shop</a>
      </div>
    </div>
  );
}

export default function AdminApp() {
  const s = useStore();
  const { pathname } = useLocation();
  const [resetting, setResetting] = useState(false);
  if (!s.admin) return <AdminLogin />;
  const badges = {
    Orders: s.orders.filter((o) => o.status === 'pending' || o.request?.status === 'requested').length,
    Reviews: s.reviews.filter((r) => r.status === 'pending').length,
    Inventory: s.products.filter((p) => !p.hidden && p.stock <= 5).length,
  };

  const link = ([to, label, Icon]) => (
    <NavLink key={to} to={to} end={to === '/admin'} className={({ isActive }) => cn('flex shrink-0 items-center gap-2.5 rounded-[4px] px-3 py-2.5 text-sm font-medium', isActive ? 'bg-white/12 text-white' : 'text-[#BDB6AC] hover:bg-white/6 hover:text-white')}>
      <Icon size={17} />{label}
      {badges[label] > 0 && <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[0.68rem] font-bold text-white">{badges[label]}</span>}
    </NavLink>
  );
  const utility = 'flex shrink-0 items-center gap-2.5 rounded-[4px] px-3 py-2 text-sm text-[#BDB6AC] hover:bg-white/6 hover:text-white cursor-pointer';
  const tools = (
    <>
      <a href="./index.html" className={utility}><Store size={16} />View shop</a>
      <button type="button" className={utility} onClick={() => setResetting(true)}><RotateCcw size={16} />Reset demo</button>
      <button type="button" className={utility} onClick={adminLogout}><LogOut size={16} />Sign out</button>
    </>
  );

  return (
    <div className="min-h-dvh bg-paper lg:pl-[232px]">
      <aside className="fixed inset-y-0 left-0 hidden w-[232px] flex-col bg-[#161514] p-3 lg:flex">
        <div className="flex items-center gap-2.5 px-2 py-3 text-white"><BrandMark size={32} /><span><span className="block font-bold leading-tight">{s.settings.storeName}</span><span className="text-[0.62rem] uppercase tracking-[0.18em] text-[#9C968E]">Store admin</span></span></div>
        <nav className="scroll-thin mt-4 flex flex-col gap-0.5 overflow-y-auto" aria-label="Admin">{NAV.map(link)}</nav>
        <div className="mt-auto flex flex-col border-t border-white/10 pt-3">{tools}</div>
      </aside>
      <header className="sticky top-0 z-40 bg-[#161514] lg:hidden">
        <div className="flex items-center justify-between px-3 pt-2 text-white">
          <span className="flex items-center gap-2 font-bold"><BrandMark size={28} />Store admin</span>
          <button type="button" className={utility} onClick={adminLogout}><LogOut size={16} />Sign out</button>
        </div>
        <nav className="flex gap-1 overflow-x-auto p-2" aria-label="Admin">{NAV.map(link)}</nav>
      </header>
      <main className="mx-auto w-full max-w-[1400px] p-4 pb-16 sm:p-6 lg:p-8">
        <motion.div key={pathname} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE }}>
          <Routes>
            <Route index element={<Dashboard />} />
            <Route path="orders/:id?" element={<Orders />} />
            <Route path="products" element={<Products />} />
            <Route path="offers" element={<Offers />} />
            <Route path="customers/:id?" element={<Customers />} />
            <Route path="categories" element={<Categories />} />
            <Route path="inventory" element={<Inventory />} />
            <Route path="reviews" element={<Reviews />} />
            <Route path="shipping" element={<Shipping />} />
            <Route path="marketing" element={<Marketing />} />
            <Route path="reports" element={<Reports />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </motion.div>
        <div className="mt-10 flex flex-wrap justify-center gap-1 rounded-[6px] bg-[#161514] p-2 lg:hidden">{tools}</div>
      </main>
      <ConfirmDialog open={resetting} onCancel={() => setResetting(false)} onConfirm={() => { resetDemo(); setResetting(false); toast('Demo data restored'); }} title="Reset demo data?" message="Orders, products, offers and accounts in this browser go back to the starting set." confirmLabel="Reset" />
    </div>
  );
}
