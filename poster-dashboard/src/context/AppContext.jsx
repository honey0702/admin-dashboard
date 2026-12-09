import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { apiFetch, api } from '../lib/api';
import { seedState } from '../data/seed';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import AuthLayout from '../components/auth/AuthLayout';
import Login from '../components/auth/Login';
import Signup from '../components/auth/Signup';
import { BootSkeleton } from '../components/BootSkeleton';
import { Button } from '../components/ui/button';

const AppContext = createContext(null);
const tokenKey = 'rang-poster-co:token';
const refreshKey = 'rang-poster-co:refresh';
const demoKey = 'rang-poster-co:v1';
// VITE_DEMO_MODE=true builds a standalone, fully offline preview: seed data in
// localStorage, no backend, no login. Never set in normal dev/prod builds.
const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true';
const initial = {version:1, designs:[], sales:[], expenses:[], orders:[], rules:[], categories:[], settings:{}};
const dateOnly = d => d ? String(d).slice(0,10) : null;

export function AppProvider({ children }) {
  const [state, setState] = useState(initial);
  const [signedIn, setSignedIn] = useState(() => DEMO_MODE || !!localStorage.getItem(tokenKey));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toasts, setToasts] = useState([]);
  const toastId = useRef(0);
  const dismissToast = useCallback(id => setToasts(t => t.filter(x => x.id !== id)), []);
  const pushToast = useCallback((type, title, sub) => {
    const id = ++toastId.current;
    setToasts(t => [...t.slice(-2), {id,type,title,sub}]);
    setTimeout(() => dismissToast(id), 6000);
  }, [dismissToast]);

  const reload = useCallback(async () => {
    if (DEMO_MODE) {
      // Offline standalone build: restore the local snapshot, or seed fresh demo data.
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem(demoKey) || 'null'); } catch { saved = null; }
      setState(saved && Array.isArray(saved.designs) && saved.designs.length ? { ...initial, ...saved } : seedState());
      return;
    }
    const snapshot = await apiFetch('/backup/export/', { params: { bootstrap: 1 } });
    const needsStockFallback = snapshot.designs.some(d => typeof d.quantity !== 'number' || typeof d.avgCost !== 'number');
    const needsExpenseCategoryFallback = !Array.isArray(snapshot.expenseCategories);
    const [designs, expenseCategories] = await Promise.all([
      needsStockFallback ? api.inventory.list() : Promise.resolve(null),
      needsExpenseCategoryFallback ? api.expenseCategories.list() : Promise.resolve(null),
    ]);
    if (needsStockFallback) {
      const stock = new Map(designs.map(d => [d.id, d]));
      snapshot.designs = snapshot.designs.map(d => ({...d, quantity:stock.get(d.id)?.quantity, avgCost:stock.get(d.id)?.avg_cost}));
    }
    if (needsExpenseCategoryFallback) {
      snapshot.expenseCategories = expenseCategories.filter(c => c.is_active).map(c => c.name);
    }
    setState(snapshot);
  }, []);
  // Offline demo mode persists to localStorage so the standalone file behaves like the app.
  useEffect(() => {
    if (DEMO_MODE && state.designs.length) {
      try { localStorage.setItem(demoKey, JSON.stringify(state)); } catch { /* storage full/blocked — ignore */ }
    }
  }, [state]);
  useEffect(() => {
    const expire = () => {setSignedIn(false); setState(initial); setError('Session expired. Please sign in again.');};
    window.addEventListener('session-expired', expire);
    return () => window.removeEventListener('session-expired', expire);
  }, []);
  useEffect(() => {
    if (!signedIn) {setLoading(false); return;}
    setLoading(true);
    reload().then(() => setError('')).catch(e => setError(e.message)).finally(() => setLoading(false));
  }, [signedIn, reload]);
  const login = async (username, password) => {
    setError(''); setLoading(true);
    try { const result = await api.auth.login(username, password); localStorage.setItem(tokenKey,result.access); localStorage.setItem(refreshKey,result.refresh); setSignedIn(true); }
    catch(e) {setError(e.message); setLoading(false);}
  };
  const signup = async (username, password) => {
    setError(''); setLoading(true);
    try {
      const result = await api.auth.signup(username, password);
      localStorage.setItem(tokenKey, result.access);
      localStorage.setItem(refreshKey, result.refresh);
      setSignedIn(true);
    } catch (e) {
      setError(e.message);
      setLoading(false);
    }
  };
  const logout = async () => {
    if (DEMO_MODE) return; // standalone preview stays signed in
    try { await api.auth.logout(localStorage.getItem(refreshKey)); } catch { /* clear local session regardless */ }
    localStorage.removeItem(tokenKey); localStorage.removeItem(refreshKey); setSignedIn(false); setState(initial);
  };
  // Return null on errors; callers must not report success when no value was returned.
  const mutate = useCallback(async (fn) => {
    if (DEMO_MODE) {
      pushToast('warning', 'Read-only preview', 'This standalone build runs on demo data — connect the backend to save changes.');
      return null;
    }
    let result;
    try { result = await fn(); }
    catch (e) { pushToast('warning', 'Could not save', e.message); return null; }
    try { await reload(); } catch (e) { pushToast('warning', 'Saved, but refresh failed', 'Reload the page before making more changes. ' + e.message); }
    return result ?? true;
  }, [reload, pushToast]);
  const call = (path, method, body) => apiFetch(path, {method, body});
  const actions = {
    addSale: data => mutate(() => api.sales.create({lines:data.lines.map(l=>({design_code:l.designId,qty:l.qty})), payment:data.payment, note:data.note, promotion_code:data.promotionCode})),
    cancelSale: (id,reason) => mutate(() => api.sales.cancel(id,reason)),
    addDesign: d => mutate(() => api.inventory.create({code:d.id || undefined,name:d.name,category:d.category,price:d.price,initial_copies:Number(d.copies),print_cost:d.printCost,sleeve_cost:d.sleeveCost,notes:d.notes,rights:d.rights})),
    importDesigns: rows => mutate(() => api.inventory.importCSV(rows)),
    importBatches: rows => mutate(() => api.inventory.importBatches(rows)),
    importDamage: rows => mutate(() => api.inventory.importDamage(rows)),
    updateDesign: (id,d) => mutate(() => api.inventory.update(id,d)),
    archiveDesign: id => mutate(() => api.inventory.archive(id)),
    addBatch: (id,b) => mutate(() => api.inventory.addBatch(id,{copies:b.copies,print_cost:b.printCost,sleeve_cost:b.sleeveCost,date:dateOnly(b.date),note:b.note})),
    recordDamage: (id,d) => mutate(() => api.inventory.damage(id,{quantity:d.qty,note:d.reason})),
    addExpense: d => mutate(() => api.expenses.create({...d,title:d.description})),
    addExpenseCategory: name => mutate(async () => {
      const cleanName = String(name).trim().replace(/\s+/g, ' ');
      const categories = await api.expenseCategories.list();
      const existing = categories.find(category => category.name.trim().toLowerCase() === cleanName.toLowerCase());
      if (existing) return existing.is_active ? existing : api.expenseCategories.update(existing.id, { is_active: true });
      return api.expenseCategories.create({ name: cleanName });
    }),
    removeExpenseCategory: name => mutate(async () => {
      const categories = await api.expenseCategories.list();
      const category = categories.find(item => item.is_active && item.name.toLowerCase() === name.toLowerCase());
      if (!category) throw Error('Expense category not found');
      return api.expenseCategories.remove(category.id);
    }),
    importExpenses: rows => mutate(() => api.expenses.importCSV(rows)),
    updateExpense: (id,d) => mutate(() => api.expenses.update(id,{...d,title:d.description})),
    deleteExpense: id => mutate(() => api.expenses.remove(id)),
    addOrder: d => mutate(() => api.orders.create({customer:d.customer,items:d.items.map(i=>({design_code:i.designId,qty:i.qty})),method:d.method,expected_date:dateOnly(d.expectedDate),payment_mode:d.payment.mode,payment_amount:d.payment.amount,payment_status:d.payment.status,promotion_code:d.promotionCode ?? '',note:d.note})),
    importOrders: rows => mutate(() => api.orders.importCSV(rows)),
    updateOrder: (id,d) => mutate(() => api.orders.update(id,d)),
    setOrderStatus: (id,status) => mutate(() => api.orders.setStatus(id,status)),
    fulfillOrder: id => mutate(async () => {const o = await api.orders.setStatus(id,'delivered'); return o.linked_sale || o.id;}),
    addCategory: name => mutate(async () => {
      const cleanName = String(name).trim().replace(/\s+/g, ' ');
      const categories = await call('/categories/');
      const existing = categories.find(category => category.name.trim().replace(/\s+/g, ' ').toLowerCase() === cleanName.toLowerCase());
      if (existing) return existing.is_active ? existing : call(`/categories/${existing.id}/`, 'PATCH', { is_active: true });
      return call('/categories/', 'POST', { name: cleanName });
    }),
    removeCategory: name => mutate(async () => {
      const categories = await call('/categories/');
      const category = categories.find(item => item.is_active && item.name.toLowerCase() === name.toLowerCase());
      if (!category) throw Error('Category not found');
      return call(`/categories/${category.id}/`, 'DELETE');
    }),
    importCategories: rows => mutate(() => api.categories.importCSV(rows)),
    renameCategory: (oldName,name) => mutate(async () => {const cats=await call('/categories/'); const cat=cats.find(c=>c.name===oldName); if(!cat) throw Error('Category not found'); return call(`/categories/${cat.id}/`,'PATCH',{name});}),
    addRule: d => mutate(() => api.discountRules.create({min_qty:d.qty,rule_type:d.type || 'amount',save_amount:d.save || 0,free_qty:d.freeQty || 0,enabled:true})),
    updateRule: (id,d) => mutate(async () => {const rules=await api.discountRules.list(); const rule=rules.find(r=>`rule-${r.min_qty}-${r.rule_type}`===id); if(!rule) throw Error('Rule not found'); return api.discountRules.update(rule.id,d);}),
    deleteRule: id => mutate(async () => {const rules=await api.discountRules.list(); const rule=rules.find(r=>`rule-${r.min_qty}-${r.rule_type}`===id); if(!rule) throw Error('Rule not found'); return api.discountRules.remove(rule.id);}),
    updateSettings: d => mutate(() => {const mapping={businessName:'business_name',ownerName:'owner_name',ownerRole:'owner_role',defaultPrice:'default_price',defaultPayment:'default_payment',lowStockThreshold:'low_stock_threshold',breakEvenTarget:'break_even_target'}; return call('/settings/','PATCH',Object.fromEntries(Object.entries(d).map(([k,v])=>[mapping[k]||k,v])));}),
    importBackup: json => mutate(() => call('/backup/import/','POST', typeof json === 'string' ? JSON.parse(json) : json)),
    resetDemoData: () => mutate(() => call('/demo/reset/','POST',{})),
  };
  const value = {state,toasts,pushToast,dismissToast,...actions,logout};
  if (!signedIn) return (
    <HashRouter>
      <Routes>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<Login onLogin={login} loading={loading} error={error} />} />
          <Route path="/signup" element={<Signup onSignup={signup} loading={loading} error={error} />} />
        </Route>
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </HashRouter>
  );
  if (loading && !state.designs.length) return <BootSkeleton />;
  if (error && !state.designs.length) return (
    <div className="flex min-h-screen items-center justify-center bg-paper p-6">
      <div className="card w-full max-w-md p-8 text-center" role="alert">
        <h1 className="t-section text-ink">Could not load your data</h1>
        <p className="t-caption mt-2 text-muted">{error}</p>
        <div className="mt-6 flex justify-center gap-2">
          <Button variant="ghost" onClick={logout}>Sign out</Button>
          <Button variant="primary" onClick={() => {setLoading(true);reload().then(()=>setError('')).catch(e=>setError(e.message)).finally(()=>setLoading(false));}}>Retry</Button>
        </div>
      </div>
    </div>
  );
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
export function useApp(){const ctx=useContext(AppContext);if(!ctx) throw new Error('useApp must be used inside AppProvider');return ctx;}
export const orderStatusMeta = {
  'request-received': { label: 'Request Received', tone: 'neutral' }, 'waiting-stock': { label: 'Waiting for Stock', tone: 'warning' },
  'ready-pickup': { label: 'Ready for Pickup', tone: 'primary' }, 'out-for-delivery': { label: 'Out for Delivery', tone: 'primary' },
  delivered: { label: 'Delivered', tone: 'success' }, 'not-delivered': { label: 'Not Delivered', tone: 'danger' }, cancelled: { label: 'Cancelled', tone: 'muted' },
};
