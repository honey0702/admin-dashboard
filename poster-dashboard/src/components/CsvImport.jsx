import { useRef, useState } from 'react';
import { FileUp, Download } from 'lucide-react';
import { Button } from './ui/button';
import { Dialog } from './ui/dialog';
import { downloadCSV, parseCSV } from '../lib/utils';

export function CsvImport({ title, description, templateName, headers, example, normalizeRow, onImport, buttonLabel = 'Import CSV', buttonVariant = 'outline', buttonClassName, onOpen }) {
  const inputRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [filename, setFilename] = useState('');
  const [rows, setRows] = useState([]);
  const [issues, setIssues] = useState([]);
  const [busy, setBusy] = useState(false);

  const close = () => {
    if (busy) return;
    setOpen(false); setRows([]); setIssues([]); setFilename('');
    if (inputRef.current) inputRef.current.value = '';
  };

  const readFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setFilename(file.name); setRows([]); setIssues([]); setOpen(true);
    try {
      if (!file.name.toLowerCase().endsWith('.csv')) throw new Error('Choose a .csv file.');
      const rawRows = parseCSV(await file.text());
      if (rawRows.length > 500) throw new Error('Import up to 500 rows at a time.');
      const valid = [];
      const invalid = [];
      rawRows.forEach((raw, index) => {
        try { valid.push(normalizeRow(raw, index)); }
        catch (error) { invalid.push(`Row ${index + 2}: ${error.message}`); }
      });
      setRows(valid); setIssues(invalid);
    } catch (error) {
      setIssues([error.message || 'Could not read this CSV file.']);
    }
    event.target.value = '';
  };

  const confirmImport = async () => {
    if (issues.length || !rows.length || busy) return;
    setBusy(true);
    try {
      const result = await onImport(rows);
      if (result) close();
    } finally { setBusy(false); }
  };

  return (
    <>
      <input ref={inputRef} type="file" accept=".csv,text/csv" className="hidden" onChange={readFile} />
      <Button variant={buttonVariant} className={buttonClassName} onClick={() => { setOpen(true); onOpen?.(); }}>
        <FileUp size={15} strokeWidth={1.7} /> {buttonLabel}
      </Button>
      <Dialog open={open} onClose={close} size="lg" title={title} subtitle={description}>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
            <div><p className="text-sm font-medium text-ink">{filename || 'CSV file'}</p><p className="mt-0.5 text-xs text-muted">Template columns: {headers.join(', ')}</p></div>
            <Button variant="outline" size="sm" onClick={() => downloadCSV(templateName, headers, [example])}><Download size={14} /> Download template</Button>
          </div>
          <Button variant="outline" onClick={() => inputRef.current?.click()}><FileUp size={15} /> {filename ? 'Choose a different file' : 'Choose CSV file'}</Button>
          {rows.length > 0 && <p className="text-sm text-ink-2">{rows.length} valid row{rows.length === 1 ? '' : 's'} ready to import.</p>}
          {issues.length > 0 && <div className="max-h-36 overflow-y-auto border border-danger bg-danger-soft p-3 text-sm text-danger"><p className="font-semibold">Fix these rows before importing:</p><ul className="mt-1 list-inside list-disc">{issues.slice(0, 12).map((issue) => <li key={issue}>{issue}</li>)}</ul>{issues.length > 12 && <p className="mt-1">And {issues.length - 12} more errors.</p>}</div>}
          {rows.length > 0 && <div className="scroll-thin overflow-x-auto overscroll-x-contain border border-line" data-scroll-x="intentional" aria-label="Preview of the first rows (scroll sideways for more columns)"><table className="w-full text-left text-xs"><thead><tr>{Object.keys(rows[0]).map((key) => <th key={key} className="border-b border-line bg-elevated px-2 py-2 font-semibold text-ink-2">{key}</th>)}</tr></thead><tbody>{rows.slice(0, 5).map((row, index) => <tr key={index}>{Object.values(row).map((value, col) => <td key={col} className="border-b border-line px-2 py-2 text-ink-2">{String(value ?? '')}</td>)}</tr>)}</tbody></table>{rows.length > 5 && <p className="p-2 text-xs text-muted">Showing the first 5 of {rows.length} rows.</p>}</div>}
          <div className="flex justify-end gap-2 border-t border-line pt-3"><Button variant="ghost" onClick={close} disabled={busy}>Cancel</Button><Button variant="primary" onClick={confirmImport} disabled={!rows.length || issues.length > 0 || busy}>{busy ? 'Importing…' : `Import ${rows.length || ''} rows`}</Button></div>
        </div>
      </Dialog>
    </>
  );
}
