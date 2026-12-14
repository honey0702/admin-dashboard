/** Small building blocks shared by the admin pages. */
import { Download, FileText } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { EmptyState } from '../../components/ui/empty-state';
import { cn, downloadCSV } from '../../lib/utils';

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="mb-5 flex gap-1 overflow-x-auto border-b border-line" role="tablist">
      {tabs.map(([id, label, count]) => (
        <button type="button" role="tab" key={id} aria-selected={value === id} onClick={() => onChange(id)}
          className={cn('-mb-px flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 border-b-2 px-3 text-sm font-medium', value === id ? 'border-primary text-ink' : 'border-transparent text-muted hover:text-ink')}>
          {label}{count > 0 && <span className="tnum rounded-full bg-primary px-1.5 text-[0.68rem] font-bold text-white">{count}</span>}
        </button>
      ))}
    </div>
  );
}

/** A responsive table: rows are arrays of cells matching `head`. */
export function Table({ head, rows, empty = 'Nothing here yet.' }) {
  if (!rows.length) return <div className="panel"><EmptyState title={empty} /></div>;
  return (
    <div className="panel overflow-hidden">
      <div className="overflow-x-auto">
        <table className="stack-table w-full">
          <thead><tr>{head.map((h, i) => <th key={i} className="th">{h}</th>)}</tr></thead>
          <tbody>{rows.map(({ key, cells }) => <tr key={key}>{cells.map((c, i) => <td key={i} className="td" data-label={head[i] || undefined}>{c}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

export const Stat = ({ label, value, note }) => (
  <div className="panel p-4"><p className="text-sm text-muted">{label}</p><p className="tnum mt-1 text-2xl font-bold tracking-tight">{value}</p>{note && <p className="t-caption mt-1 text-muted">{note}</p>}</div>
);

const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Opens a print-ready table; the browser's print dialog saves it as PDF. */
export function printTable(title, headers, rows, note = '') {
  const win = window.open('', '_blank', 'width=900,height=1000');
  if (!win) return false;
  win.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>
    body{font:13px/1.45 system-ui,sans-serif;color:#25211D;margin:32px}h1{font:600 22px Georgia,serif;margin:0 0 4px}p{color:#6E665C;margin:0 0 18px}
    table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #E4DCCF}th{background:#F3EDE2}@media print{button{display:none}}
  </style></head><body><h1>${esc(title)}</h1><p>${esc(note)} Generated ${esc(new Date().toLocaleString('en-IN'))}. Demo data.</p>
  <table><thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>
  <button onclick="print()" style="margin-top:18px">Print or save as PDF</button></body></html>`);
  win.document.close();
  setTimeout(() => win.print(), 300);
  return true;
}

/** CSV and PDF buttons for one dataset. */
export function ExportButtons({ name, headers, rows, title, note }) {
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => downloadCSV(`${name}-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows)} disabled={!rows.length}><Download size={15} />CSV</Button>
      <Button variant="outline" size="sm" onClick={() => printTable(title, headers, rows, note)} disabled={!rows.length}><FileText size={15} />PDF</Button>
    </>
  );
}
