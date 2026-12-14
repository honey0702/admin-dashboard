import '@fontsource-variable/bricolage-grotesque/wght.css';
import '@fontsource-variable/instrument-sans/wght.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './store.css';
import './shop.css';
import StoreApp from './StoreApp.jsx';
import { keepFocusedFieldVisible } from '../lib/keepFocusedFieldVisible';

keepFocusedFieldVisible();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <StoreApp />
  </StrictMode>,
);
