import { Suspense, lazy } from 'react';
import { HashRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { AppProvider } from './context/AppContext';
import { ThemeProvider } from './context/ThemeContext';
import { AppLayout } from './components/layout/AppLayout';
import { PageTransition } from './components/ui/motion';
import { PageSkeleton } from './components/ui/skeleton';

// Pages are code-split so the first load stays small on low-cost hosting.
const Overview = lazy(() => import('./pages/Overview'));
const Inventory = lazy(() => import('./pages/Inventory'));
const Sales = lazy(() => import('./pages/Sales'));
const NewSale = lazy(() => import('./pages/NewSale'));
const HomeDelivery = lazy(() => import('./pages/HomeDelivery'));
const Expenses = lazy(() => import('./pages/Expenses'));
const DailySummary = lazy(() => import('./pages/DailySummary'));
const Settings = lazy(() => import('./pages/Settings'));

const page = (el) => <PageTransition><Suspense fallback={<PageSkeleton />}>{el}</Suspense></PageTransition>;

function AnimatedRoutes() {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={page(<Overview />)} />
        <Route path="/inventory" element={page(<Inventory />)} />
        <Route path="/sales" element={page(<Sales />)} />
        <Route path="/sales/new" element={page(<NewSale />)} />
        <Route path="/home-delivery" element={page(<HomeDelivery />)} />
        <Route path="/expenses" element={page(<Expenses />)} />
        <Route path="/daily-summary" element={page(<DailySummary />)} />
        <Route path="/settings" element={page(<Settings />)} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AnimatePresence>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <AppProvider>
          <HashRouter>
            <AppLayout>
              <AnimatedRoutes />
            </AppLayout>
          </HashRouter>
        </AppProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
