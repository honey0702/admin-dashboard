import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Menu, Search, Plus, Truck, ChevronDown, Bell, Heart,
  Settings, LogOut, Download,
  Sun, Moon, Monitor,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { cn, fullDate, downloadJSON } from '../../lib/utils';
import { useApp } from '../../context/AppContext';
import { Button } from '../ui/button';
import { useTheme } from '../../context/ThemeContext';
import { evaluateBusinessCompanion } from '../../lib/businessCompanion';

const TITLES = {
  '/': 'Overview',
  '/inventory': 'Inventory',
  '/sales': 'Sales',
  '/sales/new': 'New Sale',
  '/home-delivery': 'Home Delivery',
  '/expenses': 'Expenses',
  '/daily-summary': 'Daily Summary',
  '/settings': 'Settings',
};

function useClickOutside(ref, onClose) {
  useEffect(() => {
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [ref, onClose]);
}

function DropdownPanel({ open, children, className, role = 'menu' }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: 6, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 4, scale: 0.98 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          style={{ transformOrigin: 'top right' }}
          className={cn('absolute right-0 z-50 mt-2 overflow-hidden rounded-xl border border-line bg-card shadow-pop', className)}
          role={role}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const itemCls = 'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[0.83rem] font-medium text-ink-2 transition-colors hover:bg-elevated hover:text-ink';

export function Header({ onOpenMobileNav, onOpenPalette }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { state, currentUser, companionState, saveCompanionState, pushToast, logout } = useApp();
  const { theme, setTheme } = useTheme();
  const settings = state.settings;
  const [now, setNow] = useState(() => new Date());
  const timeZone = currentUser?.business_timezone || 'Asia/Kolkata';
  const motivation = useMemo(() => evaluateBusinessCompanion({
    sales: state.sales,
    expenses: state.expenses,
    breakEvenTarget: settings.breakEvenTarget,
    now,
    timeZone,
    savedState: companionState,
  }), [state.sales, state.expenses, settings.breakEvenTarget, now, timeZone, companionState]);

  const title = TITLES[pathname] || TITLES['/' + pathname.split('/')[1]] || 'Overview';

  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const profileRef = useRef(null);
  const notificationsRef = useRef(null);
  const toastedMotivationRef = useRef(null);
  useClickOutside(profileRef, () => setProfileOpen(false));
  useClickOutside(notificationsRef, () => setNotificationsOpen(false));
  useEffect(() => {
    const refreshDate = () => setNow(new Date());
    const refreshWhenVisible = () => { if (document.visibilityState === 'visible') refreshDate(); };
    window.addEventListener('focus', refreshDate);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.removeEventListener('focus', refreshDate);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, []);
  useEffect(() => {
    if (motivation.changed) saveCompanionState(motivation.state);
  }, [motivation, saveCompanionState]);
  useEffect(() => {
    if (!motivation.message) return;
    const key = `${motivation.kind}-${motivation.period}-${motivation.messageId}`;
    if (toastedMotivationRef.current === key) return;
    toastedMotivationRef.current = key;
    pushToast('info', 'A Little Motivation for You', motivation.message);
  }, [motivation, pushToast]);
  useEffect(() => {
    setProfileOpen(false);
  }, [pathname]);
  useEffect(() => {
    if (!profileOpen) return;
    const onKey = (e) => e.key === 'Escape' && setProfileOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [profileOpen]);

  const accountName = [currentUser?.first_name, currentUser?.last_name].filter(Boolean).join(' ').trim()
    || currentUser?.username
    || settings.ownerName
    || 'Owner';
  const accountRole = currentUser?.role
    ? `${currentUser.role[0].toUpperCase()}${currentUser.role.slice(1)}`
    : settings.ownerRole || settings.businessName || 'OwnV!be';
  const initials = accountName.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur-md supports-[backdrop-filter]:bg-paper/80">
      <div className="app-main-gutter mx-auto flex h-[4.75rem] max-w-[1640px] items-center gap-2 sm:gap-3">
        {/* Mobile nav trigger */}
        <button
          onClick={onOpenMobileNav}
          aria-label="Open menu"
          className="-ml-1 flex h-10 w-10 items-center justify-center rounded-[10px] text-ink-2 transition-colors duration-150 hover:bg-elevated hover:text-ink lg:hidden"
        >
          <Menu size={20} strokeWidth={1.9} />
        </button>

        {/* Page title and date */}
        <div className="min-w-0 flex-1">
          <p className="eyebrow hidden truncate sm:block">{fullDate(now)}</p>
          <h1 className="t-page truncate text-[1.375rem] text-ink sm:mt-1 sm:text-[var(--type-page)]">
            {title}
          </h1>
        </div>

        {/* Search (opens command palette) */}
        <button
          onClick={onOpenPalette}
          aria-label="Search (Ctrl+K)"
          title="Search (Ctrl+K)"
          className="hidden h-10 w-56 items-center gap-2.5 rounded-[10px] border border-line bg-card px-3 text-[0.82rem] text-faint shadow-card transition-colors hover:border-line-2 hover:text-ink-2 xl:flex"
        >
          <Search size={16} strokeWidth={1.8} />
          <span className="flex-1 text-left">Search…</span>
          <span className="kbd">Ctrl K</span>
        </button>
        <button onClick={onOpenPalette} aria-label="Search (Ctrl+K)" title="Search (Ctrl+K)" className="flex h-10 w-10 items-center justify-center rounded-[10px] text-ink-2 transition-colors hover:bg-elevated hover:text-ink xl:hidden">
          <Search size={18} strokeWidth={1.8} />
        </button>

        {/* Motivation notification */}
        <div className="relative" ref={notificationsRef}>
          <button
            onClick={() => setNotificationsOpen((value) => !value)}
            aria-label={motivation.message ? 'Notifications, motivation message available' : 'Notifications'}
            aria-haspopup="dialog"
            aria-expanded={notificationsOpen}
            title="Notifications"
            className="relative flex h-10 w-10 items-center justify-center rounded-[10px] text-ink-2 transition-colors hover:bg-elevated hover:text-ink"
          >
            <Bell size={18} strokeWidth={1.9} />
            {motivation.message && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-primary ring-2 ring-paper" aria-hidden="true" />}
          </button>
          <DropdownPanel open={notificationsOpen} className="w-[min(22rem,calc(100vw-2rem))] p-3" role="dialog">
            <h2 className="px-1 pb-2 text-[0.72rem] font-bold uppercase tracking-[0.08em] text-muted">Notifications</h2>
            {motivation.message ? (
              <div className="flex items-start gap-3 rounded-lg bg-elevated p-3" role="status" aria-live="polite">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary" aria-hidden="true"><Heart size={16} /></span>
                <div>
                  <p className="text-[0.72rem] font-bold text-ink">A Little Motivation for You</p>
                  <p className="mt-1 text-[0.82rem] leading-relaxed text-ink-2">{motivation.message}</p>
                  <p className="mt-1 text-[0.68rem] text-faint">{motivation.kind === 'monthly' ? 'Based on last month' : 'Based on today'}</p>
                </div>
              </div>
            ) : <p className="px-1 py-3 text-[0.82rem] text-muted">You’re all caught up.</p>}
          </DropdownPanel>
        </div>

        {/* Quick actions */}
        <div className="hidden items-center gap-2 md:flex">
          <Button variant="outline" onClick={() => navigate('/home-delivery', { state: { newOrder: true } })}>
            <Truck size={16} strokeWidth={1.9} /> <span className="hidden lg:inline">Home Delivery</span>
          </Button>
          {pathname !== '/sales/new' && <Button variant="primary" onClick={() => navigate('/sales/new')}>
            <Plus size={16} strokeWidth={2.4} /> New Sale
          </Button>}
        </div>

        {/* Profile */}
        <div className="hidden h-7 w-px bg-line sm:block" />
        <div className="relative" ref={profileRef}>
          <button onClick={() => setProfileOpen((v) => !v)} className="flex items-center gap-2 rounded-full p-1 pr-1 transition-colors hover:bg-elevated sm:pr-2" aria-haspopup="menu" aria-expanded={profileOpen} aria-label="Account menu">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-[0.72rem] font-bold tracking-wide text-paper">
              {initials}
            </span>
            <ChevronDown size={14} strokeWidth={2} className={cn('hidden text-faint transition-transform sm:block', profileOpen && 'rotate-180')} />
          </button>
          <DropdownPanel open={profileOpen} className="w-64 p-1.5">
            <div className="flex items-center gap-3 px-3 pb-3 pt-2.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink text-[0.78rem] font-bold text-paper">{initials}</span>
              <div className="min-w-0">
                <p className="truncate text-[0.88rem] font-semibold text-ink">{accountName}</p>
                <p className="truncate text-[0.74rem] text-muted">{accountRole}</p>
              </div>
            </div>
            <div className="mb-1 h-px bg-line" />
            <button
              role="menuitem"
              onClick={() => setTheme(theme === 'system' ? 'light' : theme === 'light' ? 'dark' : 'system')}
              className={itemCls}
              aria-label={`Theme preference: ${theme}. Click to change.`}
            >
              <ThemeIcon size={15} strokeWidth={1.9} /> Theme
              <span className="ml-auto rounded-md bg-elevated px-1.5 py-0.5 text-[0.68rem] font-semibold text-muted">{theme[0].toUpperCase() + theme.slice(1)}</span>
            </button>
            <button role="menuitem" onClick={() => { setProfileOpen(false); navigate('/settings'); }} className={itemCls}>
              <Settings size={15} strokeWidth={1.9} /> Shop settings
            </button>
            <button
              role="menuitem"
              onClick={() => { setProfileOpen(false); downloadJSON('rang-poster-co-backup.json', state); pushToast('success', 'Backup downloaded', 'A JSON snapshot of all data was saved.'); }}
              className={itemCls}
            >
              <Download size={15} strokeWidth={1.9} /> Export backup
            </button>
            <div className="my-1 h-px bg-line" />
            <button role="menuitem" onClick={() => { setProfileOpen(false); logout(); }} className={cn(itemCls, 'text-danger hover:bg-danger-soft hover:text-danger')}>
              <LogOut size={15} strokeWidth={1.9} /> Sign out
            </button>
          </DropdownPanel>
        </div>
      </div>
    </header>
  );
}
