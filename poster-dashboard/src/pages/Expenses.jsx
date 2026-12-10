import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Plus, Search, Trash2, Pencil, Download, Wallet, BadgeInfo, PieChart, CalendarDays, RefreshCcw, Zap, ChevronDown,
} from 'lucide-react';
import { cn, inr, downloadCSV, formatDay, parseImportDate } from '../lib/utils';
import { useApp } from '../context/AppContext';
import { expensesInRange, expenseTotal } from '../lib/finance';
import { startOfDay } from '../lib/dates';
import { Button } from '../components/ui/button';
import { Select } from '../components/ui/select';
import { Badge } from '../components/ui/badge';
import { Dialog } from '../components/ui/dialog';
import { EmptyState } from '../components/ui/empty-state';
import { CsvImport } from '../components/CsvImport';
import { MotionRow, Stagger, StaggerSection, StaggerAside } from '../components/ui/motion';
import { ConfirmDialog } from '../components/ui/confirm-dialog';
import { useSubmit } from '../hooks/useSubmit';

export default function Expenses() {
  const { state, addExpense, addExpenseCategory, removeExpenseCategory, importExpenses, updateExpense, deleteExpense, pushToast } = useApp();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [mode, setMode] = useState('all');
  const [kind, setKind] = useState('all');
  const [editing, setEditing] = useState(null); // expense | 'new' | null
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (location.state?.newExpense) {
      setEditing('new');
      const nextState = { ...location.state };
      delete nextState.newExpense;
      navigate(location.pathname, { replace: true, state: Object.keys(nextState).length ? nextState : null });
    }
  }, [location.state, location.pathname, navigate]);

  const { expenses } = state;
  const pendingDelete = confirmDelete ? expenses.find((x) => x.id === confirmDelete) : null;

  const monthExpenses = useMemo(() => {
    const now = new Date();
    return expensesInRange(expenses, new Date(now.getFullYear(), now.getMonth(), 1), now);
  }, [expenses]);

  const summary = useMemo(() => {
    const total = expenseTotal(monthExpenses);
    const oneTime = expenseTotal(monthExpenses.filter((e) => e.kind !== 'recurring'));
    const recurring = total - oneTime;
    const byCat = new Map();
    for (const e of monthExpenses) byCat.set(e.category, (byCat.get(e.category) || 0) + e.amount);
    const cats = [...byCat.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    return { total, oneTime, recurring, cats, max: Math.max(1, ...cats.map(([, v]) => v)) };
  }, [monthExpenses]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...expenses]
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .filter((e) => {
        if (category !== 'all' && e.category !== category) return false;
        if (mode !== 'all' && e.mode !== mode) return false;
        if (kind !== 'all' && e.kind !== kind) return false;
        if (!q) return true;
        return [e.description, e.note, e.category, e.mode].join(' ').toLowerCase().includes(q);
      });
  }, [expenses, query, category, mode, kind]);

  const categories = useMemo(() => [...new Set([...(state.expenseCategories || []), ...expenses.map((e) => e.category)])].sort(), [expenses, state.expenseCategories]);

  const exportCSV = () => {
    downloadCSV('rang-poster-co-expenses.csv', ['Date', 'Category', 'Description', 'Amount', 'Mode', 'Type', 'Note'], filtered.map((e) => [new Date(e.date).toLocaleDateString('en-IN'), e.category, e.description, e.amount, e.mode, e.kind, e.note || '']));
    pushToast('success', 'Expenses exported', `${filtered.length} record${filtered.length === 1 ? '' : 's'} downloaded as CSV.`);
  };

  const importExpenseRows = async (rows) => {
    const imported = await importExpenses(rows);
    if (!imported) return false;
    pushToast('success', 'Expenses imported', `${rows.length} records added to the expense log.`);
    return true;
  };

  const isNew = editing === 'new';
  const editingExpense = editing && editing !== 'new' ? editing : null;

  return (
    <Stagger className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* ---------- Summary rail ---------- */}
      <StaggerAside className="space-y-5 xl:col-span-4 2xl:col-span-3">
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-[1.05rem] font-bold tracking-[-0.02em] text-ink"><Wallet size={15} className="text-primary" strokeWidth={2} /> This month</h2>
            <Badge tone="outline" withDot={false}><CalendarDays size={11} className="mr-1" />{new Date().toLocaleDateString('en-IN', { month: 'long' })}</Badge>
          </div>
          <p className="tnum mt-3 font-display text-[1.9rem] font-semibold leading-none tracking-tight text-ink">{inr(summary.total)}</p>
          <p className="mt-1 text-[0.7rem] text-muted">{monthExpenses.length} entr{monthExpenses.length === 1 ? 'y' : 'ies'} recorded</p>

          <div className="mt-4 space-y-2 border-t border-line pt-4 text-[0.78rem]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-muted"><Zap size={12} strokeWidth={2.2} className="text-warning" /> One-time</span>
              <span className="tnum font-semibold text-ink">{inr(summary.oneTime)}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-warning transition-all duration-150" style={{ width: `${summary.total ? (summary.oneTime / summary.total) * 100 : 0}%` }} /></div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-muted"><RefreshCcw size={12} strokeWidth={2.2} className="text-primary" /> Recurring</span>
              <span className="tnum font-semibold text-ink">{inr(summary.recurring)}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-primary transition-all duration-150" style={{ width: `${summary.total ? (summary.recurring / summary.total) * 100 : 0}%` }} /></div>
          </div>

          {summary.cats.length > 0 && (
            <div className="mt-4 border-t border-line pt-4">
              <p className="flex items-center gap-1.5 text-[0.64rem] font-bold uppercase tracking-[0.1em] text-muted"><PieChart size={11} strokeWidth={2.3} /> Where it went</p>
              <ul className="mt-2 space-y-1.5">
                {summary.cats.map(([cat, amount]) => (
                  <li key={cat} className="grid grid-cols-[1fr_auto] items-center gap-2 text-[0.73rem]">
                    <span className="truncate text-ink-2">{cat}</span>
                    <span className="tnum font-semibold text-ink">{inr(amount)}</span>
                    <span className="col-span-2 h-1 overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-primary/70" style={{ width: `${(amount / summary.max) * 100}%` }} /></span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="flex gap-3 rounded-md border border-primary-soft2 bg-primary-soft/40 p-3.5">
          <BadgeInfo size={16} strokeWidth={2} className="mt-0.5 shrink-0 text-primary" />
          <p className="text-[0.72rem] leading-relaxed text-primary-ink"><strong>No double-counting.</strong> Printing &amp; sleeve costs live inside inventory (COGS) and never appear here. This log is only for running the stall — transport, setup, daily bits.</p>
        </div>
      </StaggerAside>

      {/* ---------- Table ---------- */}
      <StaggerSection className="xl:col-span-8 2xl:col-span-9">
        {/* Phones: search full width, then a 2-column grid of full-width filters and actions. From sm up: one wrapping row as before. */}
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <div className="relative col-span-2 min-w-0 sm:min-w-[170px] sm:flex-1">
            <Search size={15} strokeWidth={2.1} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search description, category, note…" className="field pl-9" aria-label="Search expenses" />
          </div>
          <Select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category" className="col-span-2 w-full sm:w-40">
            <option value="all">All categories</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
          <Select value={mode} onChange={(e) => setMode(e.target.value)} aria-label="Payment mode" className="w-full sm:w-28">
            <option value="all">All modes</option>
            <option>Cash</option>
            <option>UPI</option>
            <option>Card</option>
            <option>Bank</option>
          </Select>
          <Select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Expense type" className="w-full sm:w-36">
            <option value="all">All types</option>
            <option value="one-time">One-time</option>
            <option value="recurring">Recurring</option>
          </Select>
          <CsvImport
            title="Import expenses from CSV"
            description="Use the expense export or download a template. Every row is validated before any expense is saved."
            templateName="poster-expenses-template.csv"
            headers={['Date', 'Category', 'Description', 'Amount', 'Mode', 'Type', 'Note']}
            example={['2026-11-28', 'Transportation', 'Auto to stall', 350, 'UPI', 'one-time', '']}
            normalizeRow={(row) => {
              const get = (...keys) => keys.map((key) => row[key]).find((value) => value !== undefined && value !== '');
              const description = get('description', 'title');
              const category = get('category');
              const amount = Number(get('amount'));
              const mode = String(get('mode', 'paymentmode') || 'Cash').trim();
              const kind = String(get('type', 'kind') || 'one-time').trim().toLowerCase();
              if (!category?.trim()) throw new Error('Category is required.');
              if (!Number.isFinite(amount) || amount <= 0) throw new Error('Amount must be greater than zero.');
              if (!['Cash', 'UPI', 'Card', 'Bank'].includes(mode)) throw new Error('Mode must be Cash, UPI, Card or Bank.');
              if (!['one-time', 'recurring'].includes(kind)) throw new Error('Type must be one-time or recurring.');
              const cleanDescription = String(description || '').trim();
              return { date: parseImportDate(get('date')), category: category.trim(), title: cleanDescription || 'Expense', description: cleanDescription, amount, mode, kind, note: get('note') || '' };
            }}
            onImport={importExpenseRows}
            buttonClassName="w-full sm:w-auto"
          />
          <Button variant="primary" className="w-full sm:w-auto" onClick={() => setEditing('new')}><Plus size={16} strokeWidth={2.4} /> Add expense</Button>
        </div>

        <div className="card mt-3 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5 sm:px-5">
            <p className="text-[0.74rem] font-semibold text-muted tnum">{filtered.length} record{filtered.length === 1 ? '' : 's'} · {inr(expenseTotal(filtered))}</p>
            <div className="flex items-center gap-3">
              <p className="hidden text-[0.68rem] text-faint lg:block">Totals respect the active filters.</p>
              <button onClick={exportCSV} className="inline-flex items-center gap-1.5 text-[0.72rem] font-semibold text-primary transition-colors hover:text-primary-2"><Download size={13} strokeWidth={2.2} /> Export CSV</button>
            </div>
          </div>
          {filtered.length === 0 ? (
            <EmptyState icon={Wallet} title="No expenses found" sub="Nothing matches these filters. Add the first one, or widen the search." action={<Button size="sm" variant="primary" onClick={() => setEditing('new')}><Plus size={14} strokeWidth={2.4} /> Add expense</Button>} />
          ) : (
            <>
            {/* Phones / small tablets: one card per expense; no column is dropped. */}
            <ul className="divide-y divide-line xl:hidden" aria-label="Expenses">
              {filtered.map((e) => (
                <li key={e.id} className="min-w-0 px-4 py-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="shrink-0 text-[0.76rem] text-muted tnum">{formatDay(e.date)}</span>
                    <span className="min-w-0 truncate rounded-md bg-paper px-2 py-1 text-[0.7rem] font-semibold text-ink-2" title={e.category}>{e.category}</span>
                    <span className="ml-auto shrink-0 text-[0.9rem] font-semibold text-ink tnum">{inr(e.amount)}</span>
                  </div>
                  <p className="mt-1.5 text-[0.82rem] text-ink">{e.description || <span className="text-faint">No description</span>}</p>
                  <dl className="mt-1.5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[0.74rem]">
                    <dt className="text-muted">Mode</dt><dd className="text-ink-2">{e.mode}</dd>
                    <dt className="text-muted">Type</dt>
                    <dd>{e.kind === 'recurring' ? <Badge tone="primary" withDot={false}><RefreshCcw size={10} className="mr-1" />Recurring</Badge> : <Badge tone="neutral" withDot={false}><Zap size={10} className="mr-1" />One-time</Badge>}</dd>
                    {e.note && <><dt className="text-muted">Note</dt><dd className="text-ink-2">{e.note}</dd></>}
                  </dl>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <Button variant="outline" size="sm" className="h-11" onClick={() => setEditing(e)} aria-label="Edit expense"><Pencil size={14} strokeWidth={1.9} /> Edit</Button>
                    <Button variant="danger" size="sm" className="h-11" onClick={() => setConfirmDelete(e.id)} aria-label="Delete expense"><Trash2 size={14} strokeWidth={1.9} /> Delete</Button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto scroll-thin xl:block">
              <table className="dense-table w-full min-w-[620px] border-collapse">
                <thead>
                  <tr className="bg-card"><th className="th">Date</th><th className="th">Category</th><th className="th">Description</th><th className="th">Mode</th><th className="th">Type</th><th className="th text-right">Amount</th><th className="th text-right">Actions</th></tr>
                </thead>
                <tbody>
                  {filtered.map((e, rowIndex) => (
                    <MotionRow key={e.id} index={rowIndex}>
                      <td className="td tnum text-[0.78rem] text-muted">{formatDay(e.date)}</td>
                      <td className="td"><span className="inline-flex max-w-44 truncate rounded-md bg-paper px-2 py-1 text-[0.7rem] font-semibold text-ink-2" title={e.category}>{e.category}</span></td>
                      <td className="td max-w-[210px]"><span className="block truncate text-[0.8rem] text-ink" title={e.description}>{e.description}</span>{e.note && <span className="text-[0.64rem] text-faint">{e.note}</span>}</td>
                      <td className="td text-[0.76rem] text-ink-2">{e.mode}</td>
                      <td className="td">{e.kind === 'recurring' ? <Badge tone="primary" withDot={false}><RefreshCcw size={10} className="mr-1" />Recurring</Badge> : <Badge tone="neutral" withDot={false}><Zap size={10} className="mr-1" />One-time</Badge>}</td>
                      <td className="td text-right tnum font-semibold text-ink">{inr(e.amount)}</td>
                      <td className="td">
                        <div className="flex items-center justify-end gap-0.5">
                          <button onClick={() => setEditing(e)} className="rounded-md p-2 text-muted transition-colors hover:bg-primary-soft hover:text-primary" aria-label="Edit expense" title="Edit"><Pencil size={14} strokeWidth={1.9} /></button>
                          <button onClick={() => setConfirmDelete(e.id)} className="rounded-[var(--radius-control)] p-2 text-muted transition-colors hover:bg-danger-soft hover:text-danger" aria-label="Delete expense" title="Delete"><Trash2 size={14} strokeWidth={1.9} /></button>
                        </div>
                      </td>
                    </MotionRow>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        </div>
      </StaggerSection>

      <ConfirmDialog
        open={!!pendingDelete}
        title="Delete this expense?"
        message={pendingDelete ? `${inr(pendingDelete.amount)} — ${pendingDelete.category}. Daily summaries will be recalculated. This can't be undone.` : ''}
        confirmLabel="Delete expense"
        cancelLabel="Keep it"
        loading={deleting}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={async () => {
          setDeleting(true);
          try {
            if (!await deleteExpense(pendingDelete.id)) return;
            setConfirmDelete(null);
            pushToast('info', 'Expense deleted', `${inr(pendingDelete.amount)} — ${pendingDelete.category}. Daily summaries recalculated.`);
          } finally { setDeleting(false); }
        }}
      />

      {/* Add / edit dialog */}
      <ExpenseFormDialog
        open={!!editing}
        onClose={() => setEditing(null)}
        expense={editingExpense}
        isNew={isNew}
        categories={[...new Set([...(state.expenseCategories || categories), ...(editingExpense?.category ? [editingExpense.category] : [])])]}
        activeCategories={state.expenseCategories || categories}
        addExpense={addExpense}
        addExpenseCategory={addExpenseCategory}
        removeExpenseCategory={removeExpenseCategory}
        updateExpense={updateExpense}
        pushToast={pushToast}
      />
    </Stagger>
  );
}

function ExpenseFormDialog({ open, onClose, expense, isNew, categories, activeCategories, addExpense, addExpenseCategory, removeExpenseCategory, updateExpense, pushToast }) {
  const [form, setForm] = useState({});
  const [customCat, setCustomCat] = useState("");
  const [saving, guard] = useSubmit();
  const [categoryOpen, setCategoryOpen] = useState(false);
  const categoriesRef = useRef(categories);
  categoriesRef.current = categories;
  const todayISO = localDateInputValue();

  useEffect(() => {
    if (!open) return;
    setCustomCat('');
    setCategoryOpen(false);
    const iso = localDateInputValue();
    setForm(
      expense
        ? { date: new Date(expense.date).toISOString().slice(0, 10), category: expense.category, description: expense.description, amount: String(expense.amount), mode: expense.mode, kind: expense.kind, note: expense.note || '' }
        : { date: iso, category: categoriesRef.current[0] || '', description: '', amount: '', mode: 'Cash', kind: 'one-time', note: '' },
    );
  }, [open, expense]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = (e) => { e.preventDefault(); return guard(save); };

  const save = async () => {
    const amount = Number(form.amount);
    if (!amount || amount <= 0 || !form.date) return;
    if (form.date > todayISO) {
      pushToast('warning', 'Date cannot be in the future', 'Choose today or an earlier date.');
      return;
    }

    let finalCategory = form.category;
    if (form.category === '__new__') {
      const name = customCat.trim().replace(/\s+/g, ' ');
      if (!name) return;
      const existing = categories.find((category) => category.toLowerCase() === name.toLowerCase());
      if (existing) finalCategory = existing;
      else {
        const savedCategory = await addExpenseCategory(name);
        if (!savedCategory) return;
        finalCategory = savedCategory.name || name;
      }
    }
    if (!finalCategory) return;

    const payload = { date: new Date(form.date).toISOString(), category: finalCategory, description: form.description.trim(), amount, mode: form.mode, kind: form.kind, note: form.note?.trim() || '' };
    if (isNew) {
      if (!await addExpense(payload)) return;
      pushToast('success', 'Expense added', `${inr(amount)} — ${finalCategory}. Daily summary updated.`);
    } else {
      if (!await updateExpense(expense.id, payload)) return;
      pushToast('success', 'Expense updated', `${inr(amount)} — ${finalCategory}.`);
    }
    onClose();
  };

  const removeCategory = async (name) => {
    if (!await removeExpenseCategory(name)) return;
    pushToast('info', 'Category removed', `${name} was removed from the category list.`);
    if (isNew && form.category === name) {
      const nextCategory = categories.find((category) => category !== name && activeCategories.includes(category)) || '';
      setForm((current) => ({ ...current, category: nextCategory }));
    }
  };

  return (
    <Dialog open={open} onClose={onClose} size="sm" title={isNew ? 'Add expense' : 'Edit expense'} subtitle="Daily summary and net profit update instantly.">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label" htmlFor="exp-date">Date</label><input id="exp-date" type="date" className="field" value={form.date || ''} max={todayISO} onChange={set('date')} required /></div>
          <div><label className="label" htmlFor="exp-amount">Amount ₹</label><input id="exp-amount" type="number" min="0" step="0.01" className="field tnum" placeholder="0" value={form.amount || ''} onChange={set('amount')} required autoFocus={!isNew} /></div>
        </div>
        <div>
          <label className="label" htmlFor="exp-cat">Category</label>
          <div className="relative" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setCategoryOpen(false); }}>
            <button
              id="exp-cat"
              type="button"
              aria-haspopup="true"
              aria-expanded={categoryOpen}
              onClick={() => setCategoryOpen((open) => !open)}
              onKeyDown={(event) => { if (event.key === 'Escape') setCategoryOpen(false); }}
              className="field flex w-full cursor-pointer items-center justify-between gap-2 text-left font-medium"
            >
              <span className="truncate">{form.category === '__new__' ? '+ New category…' : form.category || 'Select category'}</span>
              <ChevronDown size={15} strokeWidth={2} className="shrink-0 text-faint" />
            </button>
            {categoryOpen && (
              <div role="group" aria-label="Expense categories" className="absolute left-0 right-0 top-full z-30 mt-1 max-h-56 overflow-y-auto rounded-md border border-line bg-card p-1 shadow-lg">
                {categories.map((category) => (
                  <div key={category} className="flex items-center gap-1 rounded-md hover:bg-paper">
                    <button
                      type="button"
                      aria-current={form.category === category ? 'true' : undefined}
                      onClick={() => { setForm((current) => ({ ...current, category })); setCategoryOpen(false); }}
                      className="min-h-9 min-w-0 flex-1 truncate rounded-md px-2.5 text-left text-[0.78rem] font-medium text-ink"
                    >{category}</button>
                    {activeCategories.includes(category) && (
                      <button
                        type="button"
                        aria-label={`Remove ${category} category`}
                        title="Remove category"
                        onClick={() => removeCategory(category)}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-faint transition-colors hover:bg-danger-soft hover:text-danger"
                      ><Trash2 size={13} /></button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => { setForm((current) => ({ ...current, category: '__new__' })); setCategoryOpen(false); }}
                  className="flex min-h-9 w-full items-center rounded-md px-2.5 text-left text-[0.78rem] font-medium text-muted hover:bg-paper hover:text-ink"
                >+ New category…</button>
              </div>
            )}
          </div>
          {form.category === '__new__' && <input className="field mt-2" autoFocus placeholder="Category name — e.g. Sticker Sleeves" value={customCat} onChange={(e) => setCustomCat(e.target.value)} required aria-label="New category name" />}
        </div>
        <div><label className="label" htmlFor="exp-desc">Description <span className="normal-case text-faint">(optional)</span></label><input id="exp-desc" className="field" placeholder="e.g. Auto to stall and back" value={form.description || ''} onChange={set('description')} autoFocus={isNew} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="exp-mode">Payment mode</label>
            <Select id="exp-mode" value={form.mode || 'Cash'} onChange={set('mode')}><option>Cash</option><option>UPI</option><option>Card</option><option>Bank</option></Select>
          </div>
          <div>
            <span className="label">Type</span>
            <div className="grid grid-cols-2 gap-1 rounded-md border border-line bg-paper p-1">
              {[{ id: 'one-time', label: 'One-time' }, { id: 'recurring', label: 'Recurring' }].map((o) => (
                <button key={o.id} type="button" onClick={() => setForm((f) => ({ ...f, kind: o.id }))} aria-pressed={form.kind === o.id} className={cn('h-8 rounded-md text-[0.74rem] font-semibold transition-all', form.kind === o.id ? 'bg-card text-primary ring-1 ring-line' : 'text-muted hover:text-ink')}>{o.label}</button>
              ))}
            </div>
          </div>
        </div>
        <div><label className="label" htmlFor="exp-note">Receipt / note <span className="normal-case text-faint">(optional)</span></label><input id="exp-note" className="field" placeholder="e.g. Bill no. 2314" value={form.note || ''} onChange={set('note')} /></div>
        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" variant="primary" loading={saving}>{isNew ? 'Add expense' : 'Save changes'}</Button>
        </div>
      </form>
    </Dialog>
  );
}

function localDateInputValue(date = new Date()) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
