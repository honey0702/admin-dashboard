import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Search, Plus, Download, Upload, PackagePlus, ShieldAlert, Pencil, Archive, ArchiveRestore,
  ArrowUpDown, ArrowUp, ArrowDown, X, MoreHorizontal, ChevronDown, Trash2,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { cn, inr, num, downloadCSV, parseImportDate } from '../lib/utils';
import { useApp } from '../context/AppContext';
import { inventoryView } from '../lib/finance';
import { Button } from '../components/ui/button';
import { Select } from '../components/ui/select';
import { Badge } from '../components/ui/badge';
import { Dialog } from '../components/ui/dialog';
import { EmptyState } from '../components/ui/empty-state';
import { RestockDialog } from '../components/RestockDialog';
import { CsvImport } from '../components/CsvImport';
import { MotionRow, Stagger, StaggerItem } from '../components/ui/motion';
import { Tabs } from '../components/ui/tabs';
import { useSubmit } from '../hooks/useSubmit';

const STATUS_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'instock', label: 'In stock' },
  { id: 'low', label: 'Low stock' },
  { id: 'out', label: 'Sold out' },
  { id: 'damaged', label: 'Damaged' },
  { id: 'archived', label: 'Archived' },
];

const SORT_OPTIONS = [
  { value: 'id:asc', label: 'Sort: ID (A–Z)' },
  { value: 'id:desc', label: 'Sort: ID (Z–A)' },
  { value: 'price:asc', label: 'Sort: Price (low–high)' },
  { value: 'price:desc', label: 'Sort: Price (high–low)' },
  { value: 'remaining:asc', label: 'Sort: In stock (low–high)' },
  { value: 'remaining:desc', label: 'Sort: In stock (high–low)' },
  { value: 'value:asc', label: 'Sort: Stock value (low–high)' },
  { value: 'value:desc', label: 'Sort: Stock value (high–low)' },
];

const sortTh =(label, key, sort, setSort, className) => (
  <th className={cn('th', className)}>
    <button className="inline-flex items-center gap-1 uppercase tracking-[0.08em] hover:text-ink" onClick={() => setSort((s) => ({ key, dir: s.key === key && s.dir === 'asc' ? 'desc' : 'asc' }))}>
      {label}
      {sort.key === key ? (sort.dir === 'asc' ? <ArrowUp size={11} strokeWidth={2.6} /> : <ArrowDown size={11} strokeWidth={2.6} />) : <ArrowUpDown size={11} strokeWidth={2.2} className="text-faint" />}
    </button>
  </th>
);

export default function Inventory() {
  const { state, addDesign, addCategory, removeCategory, importDesigns, importBatches, importDamage, updateDesign, archiveDesign, recordDamage, pushToast } = useApp();
  const location = useLocation();
  const navigate = useNavigate();

  const [query, setQuery] = useState(location.state?.highlightId || '');
  const [category, setCategory] = useState('All');
  const [status, setStatus] = useState(location.state?.filter === 'low' ? 'low' : 'all');
  const [sort, setSort] = useState({ key: 'id', dir: 'asc' });
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null); // design object or null (= create)
  const [restockId, setRestockId] = useState(null);
  const [damageId, setDamageId] = useState(null);
  const [expandedRows, setExpandedRows] = useState(() => new Set());
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [importMenuOpen, setImportMenuOpen] = useState(false);

  useEffect(() => {
    if (location.state?.highlightId) setQuery(location.state.highlightId);
    if (location.state?.filter) setStatus(location.state.filter);
    if (location.state?.newDesign) {
      setEditing(null);
      setFormOpen(true);
      const nextState = { ...location.state };
      delete nextState.newDesign;
      navigate(location.pathname, { replace: true, state: Object.keys(nextState).length ? nextState : null });
    }
  }, [location.state, location.pathname, navigate]);

  const lowThreshold = state.settings.lowStockThreshold;

  const inv = useMemo(() => inventoryView(state.designs, state.sales), [state.designs, state.sales]);

  const stats = useMemo(() => {
    const active = inv.filter((d) => !d.archived);
    return {
      designs: active.length,
      stockValue: active.reduce((a, d) => a + d.stockValue, 0),
      damaged: active.reduce((total, d) => total + Number(d.damaged || 0), 0),
    };
  }, [inv]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = inv.filter((d) => {
      if (status === 'archived') { if (!d.archived) return false; } else if (d.archived) return false;
      if (category !== 'All' && d.category !== category) return false;
      if (status === 'low' && !(d.remaining > 0 && d.remaining <= lowThreshold)) return false;
      if (status === 'out' && d.remaining !== 0) return false;
      if (status === 'damaged' && Number(d.damaged || 0) <= 0) return false;
      if (status === 'instock' && d.remaining <= 0) return false;
      if (!q) return true;
      return [d.id, d.name, d.category, d.notes].join(' ').toLowerCase().includes(q);
    });
    const dir = sort.dir === 'asc' ? 1 : -1;
    const keyFn = {
      id: (d) => d.id,
      price: (d) => d.price,
      sold: (d) => d.sold,
      remaining: (d) => d.remaining,
      value: (d) => d.stockValue,
      planned: (d) => d.planned,
    }[sort.key] || ((d) => d.id);
    return [...list].sort((a, b) => (keyFn(a) > keyFn(b) ? 1 : keyFn(a) < keyFn(b) ? -1 : 0) * dir);
  }, [inv, query, category, status, sort, lowThreshold]);

  const exportCSV = () => {
    downloadCSV(
      'rang-poster-co-inventory.csv',
      ['Design ID', 'Name', 'Category', 'Price', 'Initial Copies', 'Print Cost', 'Sleeve Cost', 'Min Stock', 'Notes', 'Rights'],
      rows.map((d) => [d.id, d.name, d.category, d.price, d.remaining, d.unitCost, 0, d.minStock || 0, d.notes || '', d.rights || '']),
    );
    pushToast('success', 'Inventory exported', `${rows.length} design${rows.length === 1 ? '' : 's'} downloaded as CSV.`);
  };

  const exportStockCSV = () => {
    const stockRows = rows.flatMap((design) => {
      const batches = design.batches || [];
      if (batches.length) return batches.map((batch) => [
        design.id, batch.copies, batch.printCost ?? batch.print_cost ?? 0,
        batch.sleeveCost ?? batch.sleeve_cost ?? 0, batch.date || '', batch.note || '',
      ]);
      return design.remaining > 0 ? [[design.id, design.remaining, design.unitCost || 0, 0, '', 'Current stock snapshot']] : [];
    });
    downloadCSV('rang-poster-co-stock.csv', ['Design ID', 'Copies', 'Print Cost', 'Sleeve Cost', 'Date', 'Note'], stockRows);
    pushToast('success', 'Stock exported', `${stockRows.length} stock batch${stockRows.length === 1 ? '' : 'es'} downloaded as CSV.`);
  };

  const exportDamageCSV = () => {
    const damagedRows = rows.filter((design) => Number(design.damaged || 0) > 0)
      .map((design) => [design.id, design.name, design.category, design.damaged, design.remaining]);
    downloadCSV('rang-poster-co-damage.csv', ['Design ID', 'Name', 'Category', 'Damaged Copies', 'Current Stock'], damagedRows);
    pushToast('success', 'Damage summary exported', `${damagedRows.length} damaged design${damagedRows.length === 1 ? '' : 's'} downloaded as CSV.`);
  };

  const importDesignRows = async (rows) => {
    const imported = await importDesigns(rows);
    if (!imported) return false;
    pushToast('success', 'Designs imported', `${rows.length} designs and opening batches added to inventory.`);
    return true;
  };

  const importBatchRows = async (rows) => {
    const imported = await importBatches(rows);
    if (!imported) return false;
    pushToast('success', 'Stock imported', `${rows.length} stock batches added.`);
    return true;
  };

  const importDamageRows = async (rows) => {
    const imported = await importDamage(rows);
    if (!imported) return false;
    pushToast('success', 'Damage entries imported', `${rows.length} damage records saved.`);
    return true;
  };

  const toggleExpanded = (id) => setExpandedRows((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const archiveDesignRow = async (design) => {
    if (!await archiveDesign(design.id, !design.archived)) return;
    pushToast('info', design.archived ? `${design.id} restored` : `${design.id} archived`, design.archived ? 'Back in the active catalogue.' : 'Sales history is kept; hidden from billing.');
  };

  const actionMenu = (design) => (
    <InventoryActionMenu
      design={design}
      onAddStock={() => setRestockId(design.id)}
      onLogDamage={() => setDamageId(design.id)}
      onEdit={() => { setEditing(design); setFormOpen(true); }}
      onArchive={() => archiveDesignRow(design)}
    />
  );

  return (
    <Stagger className="space-y-6">
      {/* Stat strip + actions */}
      <StaggerItem className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <StatChip label="Designs" value={num(stats.designs)} />
          <div className="hidden h-8 w-px bg-line-2 sm:block" />
          <StatChip label="Stock value" value={inr(stats.stockValue)} />
          <div className="hidden h-8 w-px bg-line-2 sm:block" />
          <StatChip label="Damaged posters" value={num(stats.damaged)} />
        </div>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
          <ActionDropdown
            label="Export"
            align="start"
            icon={Download}
            open={exportMenuOpen}
            setOpen={setExportMenuOpen}
            options={[
              { label: 'Design CSV', onClick: exportCSV },
              { label: 'Stock CSV', onClick: exportStockCSV },
              { label: 'Damage CSV', onClick: exportDamageCSV },
            ]}
          />
          <ActionDropdown label="Import CSV" icon={Upload} open={importMenuOpen} setOpen={setImportMenuOpen}>
          <CsvImport
            title="Import designs from CSV"
            description="Validate the full file, then add designs and their opening stock in one transaction."
            templateName="poster-designs-template.csv"
            headers={['Design ID', 'Name', 'Category', 'Price', 'Initial Copies', 'Print Cost', 'Sleeve Cost', 'Min Stock', 'Notes', 'Rights']}
            example={['D101', 'Moonlit Garden', 'Art', 180, 30, 24, 3, 5, '', 'Original artwork']}
            normalizeRow={(row) => {
              const get = (...keys) => keys.map((key) => row[key]).find((value) => value !== undefined && value !== '');
              const name = get('name', 'design', 'description');
              const category = get('category');
              const price = Number(get('price', 'sellingprice'));
              const copiesValue = get('initialcopies', 'remaining', 'copies', 'quantity', 'planned');
              const copies = copiesValue === undefined ? 0 : Number(copiesValue);
              const printCost = Number(get('printcost') ?? 0);
              const sleeveCost = Number(get('sleevecost') ?? 0);
              const minStock = Number(get('minstock', 'lowstockthreshold') || 0);
              if (!name?.trim()) throw new Error('Name is required.');
              if (!category?.trim()) throw new Error('Category is required.');
              if (!Number.isFinite(price) || price <= 0) throw new Error('Price must be greater than zero.');
              if (!Number.isInteger(copies) || copies < 0) throw new Error('Initial Copies must be a whole number of zero or more.');
              if (!Number.isInteger(minStock) || minStock < 0) throw new Error('Min Stock must be a whole number of zero or more.');
              if (!Number.isFinite(printCost) || printCost < 0 || !Number.isFinite(sleeveCost) || sleeveCost < 0) throw new Error('Print and sleeve costs must be zero or greater.');
              if (copies > 0 && !get('printcost') && !get('sleevecost')) throw new Error('Add Print Cost or Sleeve Cost when importing opening stock.');
              const code = get('designid', 'code', 'id');
              return { code: code || undefined, name: name.trim(), category: category.trim(), price, initial_copies: copies,
                print_cost: printCost, sleeve_cost: sleeveCost, min_stock: minStock,
                notes: get('notes') || '', rights: get('rights') || '' };
            }}
            onImport={importDesignRows}
            buttonLabel="Design CSV"
            buttonVariant="ghost"
            buttonClassName="w-full justify-start px-3 py-2 text-left font-normal"
            onOpen={() => setImportMenuOpen(false)}
          />
          <CsvImport
            title="Import stock batches"
            description="Each line adds a print batch to an existing design and updates its stock cost ledger."
            templateName="poster-stock-batches-template.csv"
            headers={['Design ID', 'Copies', 'Print Cost', 'Sleeve Cost', 'Date', 'Note']}
            example={['D001', 30, 24, 3, '2026-11-28', 'Reprint batch']}
            normalizeRow={(row) => {
              const get = (...keys) => keys.map((key) => row[key]).find((value) => value !== undefined && value !== '');
              const designId = String(get('designid', 'designcode', 'code') || '').trim().toUpperCase();
              const copies = Number(get('copies', 'quantity'));
              const printCost = Number(get('printcost'));
              const sleeveCost = Number(get('sleevecost') ?? 0);
              if (!state.designs.some((design) => design.id === designId && !design.archived)) throw new Error(`Unknown active design ${designId}.`);
              if (!Number.isInteger(copies) || copies < 1) throw new Error('Copies must be a whole number greater than zero.');
              if (!Number.isFinite(printCost) || printCost < 0 || !Number.isFinite(sleeveCost) || sleeveCost < 0) throw new Error('Print and sleeve costs must be zero or greater.');
              return { design_id: designId, copies, print_cost: printCost, sleeve_cost: sleeveCost, date: get('date') ? parseImportDate(get('date')).slice(0, 10) : undefined, note: get('note') || '' };
            }}
            onImport={importBatchRows}
            buttonLabel="Stock CSV"
            buttonVariant="ghost"
            buttonClassName="w-full justify-start px-3 py-2 text-left font-normal"
            onOpen={() => setImportMenuOpen(false)}
          />
          <CsvImport
            title="Import damage records"
            description="Damage imports reduce available stock and create entries in the stock movement ledger."
            templateName="poster-damage-template.csv"
            headers={['Design ID', 'Damaged Copies', 'Reason']}
            example={['D001', 1, 'Transit damage']}
            normalizeRow={(row) => {
              const designId = String(row.designid || row.designcode || row.code || '').trim().toUpperCase();
              const quantity = Number(row.damagedcopies || row.quantity || row.qty);
              if (!state.designs.some((design) => design.id === designId && !design.archived)) throw new Error(`Unknown active design ${designId}.`);
              if (!Number.isInteger(quantity) || quantity < 1) throw new Error('Damaged Copies must be a whole number greater than zero.');
              return { design_id: designId, quantity, note: row.reason || row.note || '' };
            }}
            onImport={importDamageRows}
            buttonLabel="Damage CSV"
            buttonVariant="ghost"
            buttonClassName="w-full justify-start px-3 py-2 text-left font-normal"
            onOpen={() => setImportMenuOpen(false)}
          />
          </ActionDropdown>
          <Button variant="primary" className="col-span-2 sm:col-span-1" onClick={() => { setEditing(null); setFormOpen(true); }}><Plus size={16} strokeWidth={2.4} /> Add design</Button>
        </div>
      </StaggerItem>

      {/* Filters */}
      <StaggerItem className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search size={15} strokeWidth={2.1} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search ID, name or category…" className="field pl-9" aria-label="Search inventory" />
        </div>
        {/* Phones: every control as a full-width select in a 2-column grid (no sideways scrolling).
            Sorting is otherwise only reachable from the desktop table headers. */}
        <div className="grid grid-cols-2 gap-2 xl:hidden">
          <Select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
            <option value="All">All categories</option>
            {state.categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Stock status">
            {STATUS_FILTERS.map((f) => <option key={f.id} value={f.id}>{f.id === 'all' ? 'All stock' : f.label}</option>)}
          </Select>
          <Select value={`${sort.key}:${sort.dir}`} onChange={(e) => { const [key, dir] = e.target.value.split(':'); setSort({ key, dir }); }} aria-label="Sort by" className="col-span-2">
            {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        </div>
        <div className="hidden flex-wrap items-center gap-2 xl:flex">
          <Select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category" className="w-36">
            <option value="All">All categories</option>
            {state.categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
          <Tabs id="stock-status" aria-label="Stock status" value={status} onChange={setStatus} tabs={STATUS_FILTERS.map((f) => ({ id: f.id, label: f.label }))} />
        </div>
      </StaggerItem>

      {/* Catalogue */}
      <StaggerItem as="section" className="card relative" aria-label="Poster inventory">
        <div className="border-b border-line px-4 py-3 sm:px-5">
          <p className="text-[0.72rem] text-muted tnum">{rows.length} design{rows.length === 1 ? '' : 's'}</p>
        </div>
        {rows.length === 0 ? (
          <EmptyState title="No designs found" sub="Try a different search or add a design." />
        ) : (
          <>
            {/* Cards below xl: the 760px table only fits from xl (desktop) up. */}
            <div className="xl:hidden divide-y divide-line">
              {rows.map((design) => {
                const low = design.remaining > 0 && design.remaining <= lowThreshold;
                return (
                  <article key={design.id} className={cn('min-w-0 px-4 py-3', design.archived && 'opacity-55')}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-mono text-[0.68rem] font-semibold text-muted">{design.id}</p>
                        <p className="mt-0.5 text-[0.84rem] font-medium text-ink">{design.name}</p>
                        <p className="text-[0.68rem] text-muted">{design.category}</p>
                      </div>
                      {actionMenu(design)}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[0.74rem]">
                      <span className="tnum text-ink-2">{inr(design.price)}</span>
                      <span className={cn('inline-flex items-center gap-1.5 tnum', low ? 'text-warning' : 'text-ink-2')}>
                        <span className={cn('h-1.5 w-1.5 rounded-full', low ? 'bg-warning' : 'bg-success')} />
                        {num(design.remaining)} in stock
                      </span>
                      <span className="tnum text-muted">Value <span className="text-ink-2">{inr(design.stockValue)}</span></span>
                    </div>
                    <button className="mt-1 inline-flex items-center text-[0.68rem] text-muted" onClick={() => toggleExpanded(design.id)} aria-expanded={expandedRows.has(design.id)}>
                      More details <ChevronDown size={13} className={cn('ml-1 inline transition-transform', expandedRows.has(design.id) && 'rotate-180')} />
                    </button>
                    {expandedRows.has(design.id) && <DesignDetails design={design} />}
                  </article>
                );
              })}
            </div>
            <div className="hidden overflow-x-auto xl:block">
              <table className="w-full min-w-[760px] border-collapse">
                <thead>
                  <tr>
                    {sortTh('ID', 'id', sort, setSort)}
                    <th className="th">Design</th>
                    {sortTh('Price', 'price', sort, setSort, 'text-right')}
                    {sortTh('In stock', 'remaining', sort, setSort, 'text-right')}
                    {sortTh('Stock value', 'value', sort, setSort, 'text-right')}
                    <th className="th w-12" aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((design, rowIndex) => {
                    const low = design.remaining > 0 && design.remaining <= lowThreshold;
                    return (
                      <Fragment key={design.id}>
                        <MotionRow index={rowIndex} dim={design.archived} className="h-14">
                          <td className="td font-mono text-[0.72rem] font-semibold text-ink-2">
                            <button onClick={() => toggleExpanded(design.id)} aria-expanded={expandedRows.has(design.id)} className="inline-flex items-center gap-1.5">
                              <ChevronDown size={13} className={cn('text-muted transition-transform', expandedRows.has(design.id) && 'rotate-180')} />
                              {design.id}
                            </button>
                          </td>
                          <td className="td max-w-[320px]"><span className="block truncate text-[0.82rem] font-medium text-ink">{design.name}</span><span className="text-[0.68rem] text-muted">{design.category}</span></td>
                          <td className="td text-right tnum">{inr(design.price)}</td>
                          <td className="td text-right">
                            <span className={cn('inline-flex items-center justify-end gap-1.5 text-[0.78rem] tnum', low ? 'text-warning' : 'text-ink-2')}>
                              <span className={cn('h-1.5 w-1.5 rounded-full', low ? 'bg-warning' : 'bg-success')} />{num(design.remaining)}
                            </span>
                          </td>
                          <td className="td text-right tnum text-ink-2">{inr(design.stockValue)}</td>
                          <td className="td text-right">{actionMenu(design)}</td>
                        </MotionRow>
                        {expandedRows.has(design.id) && <tr><td colSpan={6} className="border-b border-line bg-elevated px-5 py-3"><DesignDetails design={design} /></td></tr>}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </StaggerItem>
      {/* Add / edit dialog */}
      <DesignFormDialog open={formOpen} onClose={() => setFormOpen(false)} design={editing} categories={[...new Set([...state.categories, ...(editing?.category ? [editing.category] : [])])]} activeCategories={state.categories} addCategory={addCategory} removeCategory={removeCategory} addDesign={addDesign} updateDesign={updateDesign} defaultPrice={state.settings.defaultPrice} designs={state.designs} pushToast={pushToast} />

      {/* Restock dialog (shared) */}
      <RestockDialog designId={restockId} open={!!restockId} onClose={() => setRestockId(null)} />

      {/* Damage dialog */}
      <DamageDialog designId={damageId} onClose={() => setDamageId(null)} recordDamage={recordDamage} pushToast={pushToast} designs={state.designs} />
    </Stagger>
  );
}

function StatChip({ label, value }) {
  return (
    <div>
      <span>
        <span className="block t-label text-muted">{label}</span>
        <span className="font-display tnum text-[1.375rem] leading-tight text-ink">{value}</span>
      </span>
    </div>
  );
}

function MenuAction({ icon: Icon, onClick, children }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-left text-[0.72rem] text-ink-2 transition-colors hover:bg-elevated hover:text-ink">
      <Icon size={14} strokeWidth={1.5} />{children}
    </button>
  );
}

function InventoryActionMenu({ design, onAddStock, onLogDamage, onEdit, onArchive }) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  useLayoutEffect(() => {
    if (!open) {
      setPosition(null);
      return undefined;
    }

    const updatePosition = () => {
      const trigger = triggerRef.current?.getBoundingClientRect();
      const menu = menuRef.current?.getBoundingClientRect();
      if (!trigger || !menu) return;

      const gap = 8;
      const left = Math.max(gap, Math.min(trigger.right - menu.width, window.innerWidth - menu.width - gap));
      const spaceBelow = window.innerHeight - trigger.bottom - gap;
      const spaceAbove = trigger.top - gap;
      const top = spaceBelow >= menu.height || spaceBelow >= spaceAbove
        ? trigger.bottom + gap
        : trigger.top - menu.height - gap;
      setPosition({ left, top: Math.max(gap, Math.min(top, window.innerHeight - menu.height - gap)) });
    };
    const closeOnOutsideClick = (event) => {
      if (!triggerRef.current?.contains(event.target) && !menuRef.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    updatePosition();
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open]);

  const runAction = (action) => () => {
    setOpen(false);
    action();
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Actions for ${design.id}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex h-8 w-8 items-center justify-center rounded-md text-ink-2 hover:bg-elevated"
      >
        <MoreHorizontal size={17} strokeWidth={1.5} />
      </button>
      {open && createPortal(
        <div
          ref={menuRef}
          role="menu"
          aria-label={`Actions for ${design.id}`}
          className="scroll-thin fixed z-[79] max-h-[calc(100dvh-1rem)] min-w-40 overflow-y-auto rounded-md border border-line bg-card p-1 shadow-lg"
          style={position ? { left: position.left, top: position.top } : { visibility: 'hidden' }}
        >
          <MenuAction onClick={runAction(onAddStock)} icon={PackagePlus}>Add stock</MenuAction>
          <MenuAction onClick={runAction(onLogDamage)} icon={ShieldAlert}>Log damage</MenuAction>
          <MenuAction onClick={runAction(onEdit)} icon={Pencil}>Edit design</MenuAction>
          <MenuAction onClick={runAction(onArchive)} icon={design.archived ? ArchiveRestore : Archive}>
            {design.archived ? 'Restore design' : 'Archive design'}
          </MenuAction>
        </div>,
        document.body,
      )}
    </>
  );
}

function ActionDropdown({ label, icon: Icon, open, setOpen, options, children, align }) {
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!menuRef.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open, setOpen]);

  return (
    <div ref={menuRef} className="relative min-w-0">
      <Button
        type="button"
        variant="outline"
        className="w-full sm:w-auto"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <Icon size={15} strokeWidth={1.7} /> {label}
        <ChevronDown size={14} className={cn('transition-transform duration-150', open && 'rotate-180')} />
      </Button>
      <motion.div
        role="menu"
        aria-hidden={!open}
        initial={false}
        animate={{ opacity: open ? 1 : 0, y: open ? 0 : -4, visibility: open ? 'visible' : 'hidden' }}
        transition={{ duration: 0.13 }}
        className={cn(
          // Phones: the menu matches its button's width so it can never run off either screen edge.
          'absolute inset-x-0 z-30 mt-1 rounded-md border border-line bg-card p-1 sm:min-w-44',
          // The first menu in the row opens rightwards below xl, where the row starts at the left edge.
          align === 'start' ? 'sm:right-auto xl:left-auto xl:right-0' : 'sm:left-auto sm:right-0',
          !open && 'pointer-events-none',
        )}
      >
        {options?.map((option) => (
          <button
            key={option.label}
            type="button"
            role="menuitem"
            className="flex w-full items-center rounded px-3 py-2 text-left text-[0.78rem] text-ink-2 transition-colors duration-150 hover:bg-elevated hover:text-ink"
            onClick={() => { option.onClick(); setOpen(false); }}
          >
            {option.label}
          </button>
        ))}
        {children}
      </motion.div>
    </div>
  );
}

function DesignDetails({ design }) {
  return (
    <div className="mt-2 grid grid-cols-3 gap-2 border-t border-line pt-2 text-[0.7rem]">
      <div><p className="text-muted">Planned</p><p className="mt-0.5 tnum text-ink">{num(design.planned)}</p></div>
      <div><p className="text-muted">Sold</p><p className="mt-0.5 tnum text-ink">{num(design.sold)}</p></div>
      <div><p className="text-muted">Damaged</p><p className="mt-0.5 tnum text-ink">{num(design.damaged)}</p></div>
    </div>
  );
}

/* ---------- Add / edit design ---------- */

function DesignFormDialog({ open, onClose, design, categories, activeCategories, addCategory, removeCategory, addDesign, updateDesign, defaultPrice, designs, pushToast }) {
  const isEdit = !!design;
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [idError, setIdError] = useState('');
  const [nameError, setNameError] = useState('');
  const [customCategory, setCustomCategory] = useState('');
  const [categoryOpen, setCategoryOpen] = useState(false);
  const categoriesRef = useRef(categories);
  const designsRef = useRef(designs);
  categoriesRef.current = categories;
  designsRef.current = designs;
  const savingRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    setCustomCategory('');
    setCategoryOpen(false);
    setForm(
      design
        ? { id: design.id, name: design.name, category: design.category, price: String(design.price), notes: design.notes || '', rights: design.rights || '' }
        : { id: nextDesignId(designsRef.current), name: '', category: categoriesRef.current[0] || '', price: String(defaultPrice), copies: '30', printCost: '10', sleeveCost: '2', notes: '', rights: 'Original artwork — rights cleared' },
    );
    setIdError('');
    setNameError('');
  }, [open, design, defaultPrice]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (savingRef.current) return;
    if (!form.name?.trim()) { pushToast('warning', 'Name required', 'Enter a design name before saving.'); return; }
    const normalizedName = form.name.trim().replace(/\s+/g, ' ').toLowerCase();
    const duplicateName = designs.some((d) =>
      d.id !== design?.id && d.name.trim().replace(/\s+/g, ' ').toLowerCase() === normalizedName
    );
    if (duplicateName) {
      setNameError('A design with this name already exists.');
      return;
    }
    setNameError('');
    if (!isEdit) {
      if (!String(form.id || '').trim() || form.id.trim().length > 12) { pushToast('warning', 'Invalid Design ID', 'Enter a Design ID up to 12 characters long.'); return; }
      if (designs.some((d) => d.id.toLowerCase() === form.id.trim().toLowerCase())) {
        setIdError('This Design ID is already in use.');
        return;
      }
    }
    setIdError('');
    const price = Number(form.price);
    if (form.price === '' || !Number.isFinite(price) || price < 0) { pushToast('warning', 'Invalid price', 'Enter a price of 0 or more.'); return; }
    if (form.category === '__new__' && !customCategory.trim()) { pushToast('warning', 'Category required', 'Enter a name for the new category.'); return; }
    if (form.category !== '__new__' && !categories.includes(form.category)) { pushToast('warning', 'Choose a category', 'Select a category from the list.'); return; }
    if (!isEdit) {
      const copies = Number(form.copies);
      const printCost = Number(form.printCost);
      const sleeveCost = Number(form.sleeveCost);
      if (!Number.isInteger(copies) || copies < 1) { pushToast('warning', 'Invalid copy count', 'Initial copies must be a whole number of at least 1.'); return; }
      if (form.printCost === '' || !Number.isFinite(printCost) || printCost < 0 || form.sleeveCost === '' || !Number.isFinite(sleeveCost) || sleeveCost < 0) { pushToast('warning', 'Invalid unit cost', 'Print and sleeve costs must be 0 or more.'); return; }
    }
    savingRef.current = true;
    setSaving(true);
    let finalCategory = form.category;
    if (form.category === '__new__') {
      const cleanName = customCategory.trim().replace(/\s+/g, ' ');
      const existing = activeCategories.find((category) => category.toLowerCase() === cleanName.toLowerCase());
      if (existing) finalCategory = existing;
      else {
        const savedCategory = await addCategory(cleanName);
        if (!savedCategory) { savingRef.current = false; setSaving(false); return; }
        finalCategory = savedCategory.name || cleanName;
      }
    }
    if (isEdit) {
      if (!await updateDesign(design.id, { name: form.name.trim(), category: finalCategory, price, notes: form.notes.trim(), rights: form.rights.trim() })) { savingRef.current = false; setSaving(false); return; }
      pushToast('success', `${design.id} updated`, 'Catalogue details saved.');
    } else {
      const idTaken = designs.some((d) => d.id.toLowerCase() === form.id.trim().toLowerCase());
      if (idTaken) { setIdError('This Design ID is already in use.'); savingRef.current = false; setSaving(false); return; }
      if (!await addDesign({ id: form.id.trim(), name: form.name.trim(), category: finalCategory, price: String(price), copies: form.copies, printCost: form.printCost, sleeveCost: form.sleeveCost, notes: form.notes.trim(), rights: form.rights.trim() })) { savingRef.current = false; setSaving(false); return; }
      pushToast('success', `${form.id.trim()} added`, 'Print batch recorded and linked to inventory.');
    }
    onClose();
    savingRef.current = false;
    setSaving(false);
  };

  const handleRemoveCategory = async (name) => {
    if (!await removeCategory(name)) return;
    pushToast('info', 'Category removed', `${name} was removed from the category list.`);
    if (form.category === name) {
      const nextCategory = categories.find((category) => category !== name && activeCategories.includes(category)) || '';
      setForm((current) => ({ ...current, category: nextCategory }));
    }
  };

  return (
    <Dialog open={open} onClose={onClose} size="md" title={isEdit ? `Edit ${design.id}` : 'Add new design'} subtitle={isEdit ? 'Batch history below is preserved as printed.' : 'Creates the design and its first print batch.'}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-[7.5rem_1fr]">
          <div>
            <label className="label" htmlFor="df-id">Design ID</label>
            <input id="df-id" className="field font-mono font-semibold disabled:bg-paper disabled:text-muted" value={form.id || ''} onChange={(e) => { setIdError(''); set('id')(e); }} disabled={isEdit} required aria-invalid={idError ? 'true' : undefined} />
            {idError && <p className="mt-1 text-xs text-danger">{idError}</p>}
          </div>
          <div>
            <label className="label" htmlFor="df-name">Name / description</label>
            <input id="df-name" className="field" value={form.name || ''} onChange={(e) => { setNameError(''); set('name')(e); }} placeholder="e.g. Midnight Tokyo Skyline" autoFocus required aria-invalid={nameError ? 'true' : undefined} />
            {nameError && <p className="mt-1 text-xs text-danger">{nameError}</p>}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="df-cat">Category</label>
            <div className="relative" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setCategoryOpen(false); }}>
              <button
                id="df-cat"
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
                <div role="group" aria-label="Design categories" className="absolute left-0 right-0 top-full z-30 mt-1 max-h-56 overflow-y-auto rounded-md border border-line bg-card p-1 shadow-lg">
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
                          onClick={() => handleRemoveCategory(category)}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-faint transition-colors hover:bg-danger-soft hover:text-danger"
                        ><Trash2 size={13} /></button>
                      )}
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => { setCustomCategory(''); setForm((current) => ({ ...current, category: '__new__' })); setCategoryOpen(false); }}
                    className="flex min-h-9 w-full items-center rounded-md px-2.5 text-left text-[0.78rem] font-medium text-muted hover:bg-paper hover:text-ink"
                  >+ New category…</button>
                </div>
              )}
            </div>
            {form.category === '__new__' && <input className="field mt-2" autoFocus placeholder="Category name" value={customCategory} onChange={(e) => setCustomCategory(e.target.value)} required aria-label="New category name" />}
          </div>
          <div>
            <label className="label" htmlFor="df-price">Selling price ₹</label>
            <input id="df-price" type="number" min="0" step="0.01" className="field tnum" value={form.price || ''} onChange={set('price')} required />
          </div>
        </div>
        {!isEdit && (
          <div className="grid grid-cols-1 gap-3 rounded-md border border-line bg-paper p-3 sm:grid-cols-3">
            <div><label className="label" htmlFor="df-copies">Initial copies</label><input id="df-copies" type="number" min="1" className="field tnum" value={form.copies || ''} onChange={set('copies')} required /></div>
            <div><label className="label" htmlFor="df-print">Print ₹/copy</label><input id="df-print" type="number" min="0" step="0.01" className="field tnum" value={form.printCost || ''} onChange={set('printCost')} required /></div>
            <div><label className="label" htmlFor="df-sleeve">Sleeve ₹/copy</label><input id="df-sleeve" type="number" min="0" step="0.01" className="field tnum" value={form.sleeveCost || ''} onChange={set('sleeveCost')} required /></div>
          </div>
        )}
        {isEdit && design.batches?.length > 0 && (
          <div>
            <span className="label">Print batches — history preserved</span>
            <div className="scroll-thin max-h-36 overflow-y-auto rounded-md border border-line">
              <table className="w-full">
                <thead><tr className="bg-card"><th className="th !py-1.5">Date</th><th className="th !py-1.5 text-right">Copies</th><th className="th !py-1.5 text-right">Print + Sleeve</th><th className="th !py-1.5 text-right">Unit</th></tr></thead>
                <tbody>
                  {design.batches.map((b) => (
                    <tr key={b.id}>
                      <td className="td !py-1.5 text-[0.74rem] text-muted">{new Date(b.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                      <td className="td !py-1.5 text-right tnum text-[0.76rem]">{b.copies}</td>
                      <td className="td !py-1.5 text-right tnum text-[0.76rem] text-muted">₹{b.printCost} + ₹{b.sleeveCost}</td>
                      <td className="td !py-1.5 text-right tnum text-[0.76rem] font-semibold">₹{(b.printCost + b.sleeveCost).toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="label" htmlFor="df-notes">Notes</label><input id="df-notes" className="field" value={form.notes || ''} onChange={set('notes')} placeholder="e.g. Numbered limited edition of 40" /></div>
          <div className="sm:col-span-2"><label className="label" htmlFor="df-rights">Rights / source</label><input id="df-rights" className="field" value={form.rights || ''} onChange={set('rights')} placeholder="Original artwork — rights cleared" /></div>
        </div>
        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button loading={saving} type="submit" variant="primary">{isEdit ? 'Save changes' : 'Add design'}</Button>
        </div>
      </form>
    </Dialog>
  );
}

const nextDesignId = (designs) => {
  const max = designs.reduce((m, d) => {
    const n = parseInt(String(d.id).replace(/\D/g, ''), 10);
    return Number.isFinite(n) && n > m ? n : m;
  }, 0);
  return `D${String(max + 1).padStart(3, '0')}`;
};

/* ---------- Damaged stock ---------- */

function DamageDialog({ designId, onClose, recordDamage, pushToast, designs }) {
  const [qty, setQty] = useState('1');
  const [reason, setReason] = useState('Misprint / handling');
  const [saving, guard] = useSubmit();

  useEffect(() => {
    if (designId) {
      setQty('1');
      setReason('Misprint / handling');
    }
  }, [designId]);

  const design = designs.find((d) => d.id === designId);
  if (!design) return <Dialog open={false} onClose={onClose} title="" />;

  const submit = (e) => { e.preventDefault(); return guard(save); };

  const save = async () => {
    const n = Number(qty);
    if (!n || n <= 0) return;
    if (!await recordDamage(design.id, { qty: n, reason })) return;
    pushToast('info', `Damage logged for ${design.id}`, `${n} ${n === 1 ? 'copy' : 'copies'} marked unusable — ${reason}.`);
    onClose();
  };

  return (
    <Dialog open={!!designId} onClose={onClose} size="sm" title={`Record damaged stock — ${design.id}`} subtitle="Damaged copies leave sellable stock but stay in the books.">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="dmg-qty">Damaged copies</label>
          <input id="dmg-qty" type="number" min="1" className="field tnum" value={qty} onChange={(e) => setQty(e.target.value)} required autoFocus />
        </div>
        <div>
          <label className="label" htmlFor="dmg-reason">Reason</label>
          <Select id="dmg-reason" value={reason} onChange={(e) => setReason(e.target.value)}>
            <option>Misprint / handling</option>
            <option>Transit damage</option>
            <option>Water / weather damage</option>
            <option>Customer return — unusable</option>
            <option>Display wear and tear</option>
          </Select>
        </div>
        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" loading={saving}><ShieldAlert size={16} strokeWidth={2} /> Log damage</Button>
        </div>
      </form>
    </Dialog>
  );
}
