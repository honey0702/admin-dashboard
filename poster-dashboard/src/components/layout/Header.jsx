import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Menu, Search, Plus, Truck,
  Settings, LogOut, Download,
  Sun, Moon, Monitor,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { cn, fullDate, downloadJSON } from '../../lib/utils';
import { useApp } from '../../context/AppContext';
import { Button } from '../ui/button';
import { useTheme } from '../../context/ThemeContext';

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

function DropdownPanel({ open, children, className }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: 6, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 4, scale: 0.98 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          className={cn('absolute right-0 z-50 mt-2 overflow-hidden rounded-md border border-line bg-card', className)}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Header({ onOpenMobileNav, onOpenPalette }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { state, pushToast, logout } = useApp();
  const { theme, setTheme } = useTheme();
  const settings = state.settings;
  const now = new Date();

  const title = TITLES[pathname] || TITLES['/' + pathname.split('/')[1]] || 'Overview';

  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef(null);
  useClickOutside(profileRef, () => setProfileOpen(false));
  useEffect(() => {
    setProfileOpen(false);
  }, [pathname]);

  const initials = (settings.ownerName || 'R P').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper">
      <div className="mx-auto flex h-[4.5rem] max-w-[1640px] items-center gap-2 px-4 sm:gap-3 sm:px-6 lg:px-10 2xl:px-12">
        {/* Mobile nav trigger */}
        <button
          onClick={onOpenMobileNav}
          aria-label="Open menu"
          className="rounded-md p-2 text-ink-2 transition-colors duration-150 hover:bg-elevated hover:text-ink lg:hidden"
        >
          <Menu size={20} strokeWidth={1.9} />
        </button>

        {/* Page title and date */}
        <div className="min-w-0 flex-1">
          <p className="hidden truncate text-[0.68rem] text-muted sm:block">{fullDate(now)}</p>
          <h1 className="truncate font-display text-[1.25rem] font-medium leading-tight tracking-tight text-ink sm:text-[1.45rem]">
            {title}
          </h1>
        </div>

        {/* Quick actions */}
        <div className="hidden items-center gap-2 md:flex">
          <Button variant="outline" onClick={() => navigate('/home-delivery', { state: { newOrder: true } })}>
            <Truck size={16} strokeWidth={2} /> <span className="hidden lg:inline">Home Delivery</span>
          </Button>
          {pathname !== '/sales/new' && <Button variant="primary" onClick={() => navigate('/sales/new')}>
            <Plus size={16} strokeWidth={2.4} /> New Sale
          </Button>}
        </div>

        {/* Open the command palette */}
        <button onClick={onOpenPalette} aria-label="Search (Ctrl+K)" title="Search (Ctrl+K)" className="flex h-10 w-10 items-center justify-center rounded-md text-ink-2 transition-colors hover:bg-elevated hover:text-ink">
          <Search size={18} strokeWidth={1.5} />
        </button>

        {/* Divider + profile */}
        <div className="hidden h-6 w-px bg-line-2 sm:block" />
        <div className="relative" ref={profileRef}>
          <button onClick={() => setProfileOpen((v) => !v)} className="flex items-center rounded-md p-1 transition-colors hover:bg-elevated" aria-haspopup="true" aria-expanded={profileOpen}>
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-[0.72rem] font-bold tracking-wide text-on-ink">
              {initials}
            </span>
          </button>
          <DropdownPanel open={profileOpen} className="w-56 py-1.5">
            <button
              onClick={() => setTheme(theme === 'system' ? 'light' : theme === 'light' ? 'dark' : 'system')}
              className="flex w-full items-center gap-2.5 px-3.5 py-2 text-[0.82rem] font-medium text-ink-2 transition-colors hover:bg-paper hover:text-ink"
              aria-label={`Theme preference: ${theme}. Click to change.`}
            >
              <ThemeIcon size={15} strokeWidth={1.9} /> Theme: {theme[0].toUpperCase() + theme.slice(1)}
            </button>
            <div className="my-1.5 h-px bg-line" />
            <button onClick={() => { setProfileOpen(false); navigate('/settings'); }} className="flex w-full items-center gap-2.5 px-3.5 py-2 text-[0.82rem] font-medium text-ink-2 transition-colors hover:bg-paper hover:text-ink">
              <Settings size={15} strokeWidth={1.9} /> Shop settings
            </button>
            <button
              onClick={() => { setProfileOpen(false); downloadJSON('rang-poster-co-backup.json', state); pushToast('success', 'Backup downloaded', 'A JSON snapshot of all data was saved.'); }}
              className="flex w-full items-center gap-2.5 px-3.5 py-2 text-[0.82rem] font-medium text-ink-2 transition-colors hover:bg-paper hover:text-ink"
            >
              <Download size={15} strokeWidth={1.9} /> Export backup
            </button>
            <div className="my-1.5 h-px bg-line" />
            <button onClick={() => { setProfileOpen(false); logout(); }} className="flex w-full items-center gap-2.5 px-3.5 py-2 text-[0.82rem] font-medium text-danger transition-colors hover:bg-danger-soft/50">
              <LogOut size={15} strokeWidth={1.9} /> Sign out
            </button>
          </DropdownPanel>
        </div>
      </div>
    </header>
  );
}
