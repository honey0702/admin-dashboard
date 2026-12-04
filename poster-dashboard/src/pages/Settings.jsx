import { useEffect, useRef, useState } from 'react';
import {
  Store, SlidersHorizontal, BadgePercent, DatabaseBackup,
  Plus, Download, Upload, RotateCcw,
  Sun, Moon, Monitor,
} from 'lucide-react';
import { cn, downloadJSON, inr } from '../lib/utils';
import { useApp } from '../context/AppContext';
import { Button } from '../components/ui/button';
import { Select } from '../components/ui/select';
import { useTheme } from '../context/ThemeContext';
import { Stagger, StaggerSection } from '../components/ui/motion';

export default function Settings() {
  const { state, updateSettings, addRule, updateRule, deleteRule, importBackup, resetDemoData, pushToast } = useApp();
  const { settings } = state;
  const { theme, setTheme } = useTheme();
  const backupInput = useRef(null);
  const businessNameDirty = useRef(false);
  const [businessNameDraft, setBusinessNameDraft] = useState(settings.businessName || '');
  const [resetArmed, setResetArmed] = useState(false);
  const [ruleType, setRuleType] = useState('amount');
  const [ruleQty, setRuleQty] = useState('');
  const [ruleSave, setRuleSave] = useState('');
  const [ruleFreeQty, setRuleFreeQty] = useState('');

  const set = (key, cast = (v) => v) => (e) => updateSettings({ [key]: cast(e.target.value) });

  useEffect(() => {
    if (!businessNameDirty.current) setBusinessNameDraft(settings.businessName || '');
  }, [settings.businessName]);

  const saveBusinessName = async () => {
    const name = businessNameDraft.trim();
    if (!name) {
      businessNameDirty.current = false;
      setBusinessNameDraft(settings.businessName || '');
      pushToast('warning', 'Business name required', 'Enter a business name before saving.');
      return;
    }
    if (name === settings.businessName) {
      businessNameDirty.current = false;
      setBusinessNameDraft(name);
      return;
    }

    const saved = await updateSettings({ businessName: name });
    businessNameDirty.current = false;
    setBusinessNameDraft(saved ? name : settings.businessName || '');
  };

  const submitDiscountRule = async (e) => {
    e.preventDefault();
    const qty = Number(ruleQty);
    const save = Number(ruleSave);
    const freeQty = Number(ruleFreeQty);
    const validAmountRule = ruleType === 'amount' && Number.isFinite(save) && save > 0;
    const validFreeRule = ruleType === 'free' && Number.isInteger(freeQty) && freeQty > 0;
    if (!Number.isInteger(qty) || qty < 1 || (!validAmountRule && !validFreeRule)) {
      pushToast('warning', 'Check the discount rule', ruleType === 'free'
        ? 'Enter a whole poster quantity and at least one free poster.'
        : 'Enter a whole poster quantity and a discount greater than zero.');
      return;
    }
    if (state.rules.some((rule) => Number(rule.qty) === qty && (rule.type || 'amount') === ruleType)) {
      pushToast('warning', 'Rule already exists', `There is already a ${ruleType === 'free' ? 'free-poster' : 'amount-off'} rule for ${qty} posters.`);
      return;
    }
    if (!await addRule({ qty, type: ruleType, save: ruleType === 'amount' ? save : 0, freeQty: ruleType === 'free' ? freeQty : 0 })) return;
    setRuleQty('');
    setRuleSave('');
    setRuleFreeQty('');
    pushToast('success', 'Discount rule added', ruleType === 'free'
      ? `Buy ${qty} posters and get ${freeQty} free.`
      : `Buy ${qty} or more posters and save ${inr(save)}.`);
  };

  const ruleDescription = (rule) => rule.type === 'free'
    ? `Buy ${rule.qty} or more, get ${rule.freeQty} free`
    : `Buy ${rule.qty} or more, save ${inr(rule.save)}`;

  const toggleDiscountRule = async (rule) => {
    if (!await updateRule(rule.id, { enabled: !rule.enabled })) return;
    pushToast('success', rule.enabled ? 'Discount rule paused' : 'Discount rule enabled', `The rule for ${rule.qty} posters was updated.`);
  };

  const removeDiscountRule = async (rule) => {
    if (!await deleteRule(rule.id)) return;
    pushToast('success', 'Discount rule removed', `The rule for ${rule.qty} posters was removed.`);
  };

  const onImportFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        if (!await importBackup(String(reader.result))) return;
        pushToast('success', 'Backup restored', `${file.name} imported — everything reloaded.`);
      } catch (err) {
        pushToast('warning', 'Import failed', err?.message || 'That file is not an OwnV!be backup.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <Stagger className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* ---------- Left column ---------- */}
      <div className="space-y-6 xl:col-span-7">
        {/* Business profile */}
        <StaggerSection className="card p-6">
          <SectionTitle icon={Store} title="Business profile" sub="Used on summaries and exports" />
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field label="Business name"><input
              className="field"
              value={businessNameDraft}
              maxLength={120}
              required
              onChange={(e) => { businessNameDirty.current = true; setBusinessNameDraft(e.target.value); }}
              onBlur={saveBusinessName}
              onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
            /></Field>
            <Field label="Owner name"><input className="field" value={settings.ownerName} onChange={set('ownerName')} /></Field>
            <Field label="Mobile"><input className="field tnum" value={settings.phone} onChange={set('phone')} /></Field>
            <Field label="Currency"><input className="field bg-paper text-muted" value="INR — Indian Rupee (₹)" disabled aria-label="Currency (locked)" /></Field>
            <Field label="Stall address" wide><input className="field" value={settings.address} onChange={set('address')} /></Field>
          </div>
        </StaggerSection>

        <StaggerSection className="card p-6">
          <SectionTitle icon={BadgePercent} title="Discount rules" sub="Choose a flat rupee discount or a buy-and-get-free offer. The best eligible saving is preselected at checkout." />
          <form onSubmit={submitDiscountRule} className="mt-4 grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
            <Field label="Discount type">
              <Select value={ruleType} onChange={(e) => setRuleType(e.target.value)}>
                <option value="amount">Amount off</option>
                <option value="free">Buy posters, get free</option>
              </Select>
            </Field>
            <Field label={ruleType === 'free' ? 'Paid posters needed' : 'Minimum posters'}><input className="field tnum" type="number" min="1" step="1" value={ruleQty} onChange={(e) => setRuleQty(e.target.value)} placeholder="e.g. 1" required /></Field>
            {ruleType === 'amount' ? (<Field label="Discount amount ₹"><input className="field tnum" type="number" min="0.01" step="0.01" value={ruleSave} onChange={(e) => setRuleSave(e.target.value)} placeholder="e.g. 40" required /></Field>) : <Field label="Free posters"><input className="field tnum" type="number" min="1" step="1" value={ruleFreeQty} onChange={(e) => setRuleFreeQty(e.target.value)} placeholder="e.g. 3" required /></Field>}
            <Button type="submit" variant="primary"><Plus size={15} /> Add rule</Button>
          </form>
          <p className="mt-2 text-[0.68rem] text-muted">{ruleType === 'free' ? 'Example: buy 1 poster and get 3 free for 4 posters total.' : 'Example: buy 1 poster and take ₹60 off.'}</p>
          <div className="mt-4 divide-y divide-line border-t border-line">
            {state.rules.length === 0 ? (
              <p className="py-4 text-[0.78rem] text-muted">No custom discount rules yet.</p>
            ) : state.rules.map((rule) => (
              <div key={rule.id} className="flex flex-wrap items-center gap-3 py-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-soft text-[0.78rem] font-bold text-primary tnum">{rule.qty}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[0.82rem] font-semibold text-ink">{ruleDescription(rule)}</p>
                  <p className="text-[0.68rem] text-muted">{rule.enabled ? 'Available at New Sale and Home Delivery checkout' : 'Paused'}</p>
                </div>
                <Button type="button" size="sm" variant="outline" onClick={() => toggleDiscountRule(rule)}>{rule.enabled ? 'Pause' : 'Enable'}</Button>
                <Button type="button" size="sm" variant="danger" onClick={() => removeDiscountRule(rule)}>Remove</Button>
              </div>
            ))}
          </div>
        </StaggerSection>

      </div>

      {/* ---------- Right column ---------- */}
      <div className="space-y-6 xl:col-span-5">
        <StaggerSection className="card p-6">
          <SectionTitle icon={Sun} title="Appearance" sub="Choose how OwnV!be looks on this device" />
          <div className="mt-4 grid grid-cols-3 gap-2" role="group" aria-label="Theme preference">
            {[
              { id: 'light', label: 'Light', Icon: Sun },
              { id: 'dark', label: 'Dark', Icon: Moon },
              { id: 'system', label: 'System', Icon: Monitor },
            ].map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTheme(id)}
                aria-pressed={theme === id}
                className={cn(
                  'flex min-h-[76px] flex-col items-center justify-center gap-2 rounded-md border px-3 py-3 text-[0.76rem] font-semibold transition-colors',
                  theme === id ? 'border-brass bg-primary-soft text-primary-ink ring-1 ring-brass/30' : 'border-line bg-card text-muted hover:border-line-2 hover:text-ink',
                )}
              >
                <Icon size={18} strokeWidth={1.9} />{label}
              </button>
            ))}
          </div>
          <p className="mt-3 text-[0.7rem] leading-relaxed text-muted">System follows your device appearance. Your choice is saved automatically.</p>
        </StaggerSection>

        {/* Preferences */}
        <StaggerSection className="card p-6">
          <SectionTitle icon={SlidersHorizontal} title="Shop preferences" sub="Numbers the whole app leans on" />
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Field label="Default price ₹"><input type="number" min="0" className="field tnum" value={settings.defaultPrice} onChange={set('defaultPrice', Number)} /></Field>
            <Field label="Low-stock alert at"><input type="number" min="1" className="field tnum" value={settings.lowStockThreshold} onChange={set('lowStockThreshold', Number)} /></Field>
            <Field label="Monthly break-even ₹" wide><input type="number" min="0" step="500" className="field tnum" value={settings.breakEvenTarget} onChange={set('breakEvenTarget', Number)} /></Field>
            <Field label="Default payment at till" wide>
              <Select value={settings.defaultPayment || 'UPI'} onChange={set('defaultPayment')}><option>UPI</option><option>Cash</option><option>Other</option></Select>
            </Field>
          </div>
        </StaggerSection>

        {/* Data & backup */}
        <StaggerSection className="card p-6">
          <SectionTitle icon={DatabaseBackup} title="Data &amp; backup" sub="Everything is yours — take it with you anytime" />
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button variant="outline" onClick={() => { downloadJSON('rang-poster-co-backup.json', state); pushToast('success', 'Backup downloaded', 'Full snapshot saved as JSON.'); }}><Download size={15} strokeWidth={2} /> Download backup</Button>
            <Button variant="outline" onClick={() => backupInput.current?.click()}><Upload size={15} strokeWidth={2} /> Restore backup</Button>
            <input ref={backupInput} type="file" accept="application/json,.json" className="hidden" onChange={onImportFile} aria-hidden="true" tabIndex={-1} />
          </div>
          <div className="mt-3 border-t border-line pt-3">
            {resetArmed ? (
              <div className="flex flex-wrap items-center gap-2 rounded-md border border-danger/25 bg-danger-soft/60 p-3">
                <p className="w-full text-[0.76rem] font-semibold text-danger">Reset replaces database records with demo data. Your real entries will be lost.</p>
                <Button variant="danger" size="sm" onClick={async () => { if (!await resetDemoData()) return; setResetArmed(false); pushToast('info', 'Demo data restored', 'Fresh sample shop loaded.'); }}><RotateCcw size={13} /> Yes, reset everything</Button>
                <Button variant="ghost" size="sm" onClick={() => setResetArmed(false)}>Keep my data</Button>
              </div>
            ) : (
              <button onClick={() => setResetArmed(true)} className="text-[0.74rem] font-semibold text-faint underline decoration-dotted underline-offset-2 transition-colors hover:text-danger">Reset demo data…</button>
            )}
          </div>
        </StaggerSection>

      </div>
    </Stagger>
  );
}

function SectionTitle({ icon: Icon, title, sub }) {
  return (
    <div>
      <h2 className="flex items-center gap-2 text-[1.05rem] font-bold tracking-[-0.02em] text-ink"><Icon size={16} strokeWidth={2} className="text-primary" />{title}</h2>
      {sub && <p className="mt-0.5 text-[0.7rem] text-muted">{sub}</p>}
    </div>
  );
}

function Field({ label, children, wide }) {
  return (
    <label className={cn('block', wide && 'sm:col-span-2')}>
      <span className="label">{label}</span>
      {children}
    </label>
  );
}
