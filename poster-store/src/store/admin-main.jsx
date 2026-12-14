import '@fontsource-variable/bricolage-grotesque/wght.css';
import '@fontsource-variable/instrument-sans/index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import './store.css';
import AdminApp from './admin/AdminApp.jsx';
import { Toasts } from './components/ui';
import { keepFocusedFieldVisible } from '../lib/keepFocusedFieldVisible';

keepFocusedFieldVisible();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <HashRouter useTransitions={false}>
        <Routes>
          <Route path="/admin/*" element={<AdminApp />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
        <Toasts />
      </HashRouter>
    </MotionConfig>
  </StrictMode>,
);
