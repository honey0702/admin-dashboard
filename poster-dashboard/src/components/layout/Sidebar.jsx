import { useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Boxes, ReceiptText, Truck, Wallet, CalendarDays, Settings,
  PanelLeftClose, PanelLeftOpen, Target, X,
} from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { cn, inr } from '../../lib/utils';
import { useApp } from '../../context/AppContext';
import { salesInRange, totals } from '../../lib/finance';
import { BrandMark } from '../Brand';
import { ProgressBar } from '../ui/motion';
import { EASE, SPRING } from '../../lib/motion';
import { useScrollLock } from '../../lib/scrollLock';

const GROUPS = [
  {
    label: 'Shop floor',
    items: [
      { to: '/', label: 'Overview', icon: LayoutDashboard },
      { to: '/sales', label: 'Sales', icon: ReceiptText },
      { to: '/home-delivery', label: 'Home Delivery', icon: Truck, badge: 'orders' },
    ],
  },
  {
    label: 'Back office',
    items: [
      { to: '/inventory', label: 'Inventory', icon: Boxes },
      { to: '/expenses', label: 'Expenses', icon: Wallet },
      { to: '/daily-summary', label: 'Daily Summary', icon: CalendarDays },
    ],
  },
];
const SETTINGS = { to: '/settings', label: 'Settings', icon: Settings };

function useMonthNet() {
  const { state } = useApp();
  return useMemo(() => {
    const now = new Date();
    const from = new Date(now.getFullYear(), now.getMonth(), 1);
    return totals(salesInRange(state.sales, from, now)).net;
  }, [state.sales]);
}

function NavItem({ item, active, collapsed, badge, onClick }) {
  const Icon = item.icon;
  return (
    <button
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      title={collapsed ? item.label : undefined}
      className={cn(
        'group relative flex h-11 w-full cursor-pointer items-center gap-3 rounded-[var(--radius-control)] px-3 text-[0.875rem] font-medium tracking-[-0.01em] outline-none transition-colors duration-150',
        active
          ? 'text-[var(--sidebar-ink)]'
          : 'text-[var(--sidebar-muted)] hover:bg-[var(--sidebar-raised)]/60 hover:text-[var(--sidebar-ink)]',
        collapsed && 'justify-center px-0',
      )}
    >
      {active && (
        <motion.span layoutId="nav-active" transition={SPRING} className="absolute inset-0 rounded-[var(--radius-control)] bg-[var(--sidebar-raised)]" aria-hidden="true">
          <span className="absolute inset-y-2.5 left-0 w-[3px] rounded-r-full bg-primary" />
        </motion.span>
      )}
      <Icon size={18} strokeWidth={active ? 2 : 1.6} className={cn('relative shrink-0 transition-colors', active ? 'text-primary' : 'group-hover:text-[var(--sidebar-ink)]')} />
      {!collapsed && <span className="relative truncate">{item.label}</span>}
      {!collapsed && badge && (
        <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[0.65rem] font-bold text-white tnum">{badge}</span>
      )}
      {collapsed && badge && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-primary ring-2 ring-[var(--sidebar-bg)]" />}
      {collapsed && (
        <span className="pointer-events-none absolute left-full z-50 ml-3 -translate-x-1 whitespace-nowrap rounded-lg bg-[#F4F1EC] px-2.5 py-1.5 text-[0.74rem] font-semibold text-[#161514] opacity-0 shadow-lg transition-all duration-150 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100">
          {item.label}
        </span>
      )}
    </button>
  );
}

function NavItems({ collapsed, onNavigate }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { state } = useApp();
  const pendingOrders = state.orders.filter((o) => ['request-received', 'waiting-stock'].includes(o.status)).length;
  const isActive = (to) => (to === '/' ? pathname === '/' : pathname.startsWith(to));
  const go = (to) => { navigate(to); onNavigate?.(); };

  return (
    <nav className="flex flex-col gap-6 px-3" aria-label="Primary">
      {GROUPS.map((group) => (
        <div key={group.label} className="flex flex-col gap-0.5">
          {collapsed
            ? <span className="mx-auto mb-2 h-px w-6 bg-[var(--sidebar-line)]" aria-hidden="true" />
            : <p className="mb-2 px-3 text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-[var(--sidebar-muted)]/70">{group.label}</p>}
          {group.items.map((item) => (
            <NavItem
              key={item.to}
              item={item}
              active={isActive(item.to)}
              collapsed={collapsed}
              badge={item.badge === 'orders' && pendingOrders > 0 ? pendingOrders : null}
              onClick={() => go(item.to)}
            />
          ))}
        </div>
      ))}
      <div className="flex flex-col gap-0.5">
        <NavItem item={SETTINGS} active={isActive(SETTINGS.to)} collapsed={collapsed} onClick={() => go(SETTINGS.to)} />
      </div>
    </nav>
  );
}

function BreakEvenMini({ collapsed }) {
  const { state } = useApp();
  const monthNet = useMonthNet();
  const target = state.settings.breakEvenTarget || 1;
  const progress = Math.min(100, (monthNet / target) * 100);

  if (collapsed) {
    return (
      <div className="flex justify-center px-3 pb-2">
        <div className="relative flex h-10 w-10 items-center justify-center rounded-[10px] bg-[var(--sidebar-raised)] text-primary" title={`Break-even: ${inr(monthNet)} of ${inr(target)}`}>
          <Target size={17} strokeWidth={1.9} />
        </div>
      </div>
    );
  }
  return (
    <div className="mx-3 mb-3 rounded-xl border border-[var(--sidebar-line)] bg-[var(--sidebar-raised)] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[0.66rem] font-semibold uppercase tracking-[0.12em] text-[var(--sidebar-muted)]">
          <Target size={12} strokeWidth={2.2} className="text-primary" /> Break-even
        </p>
        <span className="text-[0.75rem] font-bold tnum text-[var(--sidebar-ink)]">{Math.round(progress)}%</span>
      </div>
      <ProgressBar value={progress} className="mt-2.5 h-1 bg-[var(--sidebar-line)]" />
      <p className="mt-2 text-[0.7rem] leading-snug tnum text-[var(--sidebar-muted)]">
        <span className="font-semibold text-[var(--sidebar-ink)]">{inr(monthNet)}</span> of {inr(target)} this month
      </p>
    </div>
  );
}

export function Sidebar({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile }) {
  const reduce = useReducedMotion();
  useScrollLock(mobileOpen);
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onCloseMobile();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCloseMobile]);

  const body = (isMobile) => {
    const mini = collapsed && !isMobile;
    return (
      <div className="flex h-full flex-col">
        {/* Brand */}
        <div className={cn('flex h-[4.5rem] shrink-0 items-center px-5', mini ? 'justify-center px-2' : 'justify-between')}>
          <div className="flex items-center gap-3">
            <BrandMark size={mini ? 32 : 34} />
            {!mini && (
              <div className="leading-none">
                <span className="text-[1.02rem] font-bold tracking-[-0.03em] text-[var(--sidebar-ink)]">OwnV!be</span>
                <p className="mt-1.5 text-[0.6rem] font-semibold uppercase tracking-[0.2em] text-[var(--sidebar-muted)]">Print · Pin · Sell</p>
              </div>
            )}
          </div>
          {isMobile && (
            <button onClick={onCloseMobile} aria-label="Close menu" className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--sidebar-muted)] hover:bg-[var(--sidebar-raised)] hover:text-[var(--sidebar-ink)]">
              <X size={18} />
            </button>
          )}
        </div>

        {/* Nav */}
        <div className="scroll-thin grow overflow-y-auto py-4">
          <NavItems collapsed={mini} onNavigate={isMobile ? onCloseMobile : undefined} />
        </div>

        {/* Footer */}
        <div className="shrink-0 pt-2">
          <BreakEvenMini collapsed={mini} />
          {!isMobile && (
            <div className={cn('flex border-t border-[var(--sidebar-line)] px-3 py-2.5', mini ? 'justify-center' : 'justify-between items-center')}>
              {!mini && <span className="pl-2 text-[0.68rem] text-[var(--sidebar-muted)]/70">Collapse</span>}
              <button
                onClick={onToggleCollapse}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--sidebar-muted)] hover:bg-[var(--sidebar-raised)] hover:text-[var(--sidebar-ink)]"
              >
                {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop / laptop sidebar */}
      <aside
        className={cn(
          'sidebar-shell fixed inset-y-0 left-0 z-40 hidden border-r transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:block',
          collapsed ? 'w-[76px]' : 'w-[256px]',
        )}
      >
        {body(false)}
      </aside>

      {/* Mobile / tablet drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              key="scrim"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overlay-backdrop fixed inset-0 z-40 lg:hidden"
              onClick={onCloseMobile}
            />
            <motion.aside
              key="drawer"
              initial={reduce ? { opacity: 0 } : { x: '-100%' }}
              animate={{ x: 0, opacity: 1 }}
              exit={reduce ? { opacity: 0 } : { x: '-100%' }}
              transition={{ duration: 0.3, ease: EASE }}
              className="sidebar-shell fixed inset-y-0 left-0 z-50 w-[min(86vw,300px)] border-r lg:hidden"
              role="dialog"
              aria-modal="true"
              aria-label="Navigation"
            >
              {body(true)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
