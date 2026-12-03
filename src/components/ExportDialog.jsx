import React, { useState } from 'react';
import { FileDown } from 'lucide-react';
import { Overlay } from './Dialog.jsx';
import { btn, btnPrimary, ICON } from '../lib/env.js';

export default function ExportDialog({ currentCount, selectedCount, onClose }) {
  const [format, setFormat] = useState('pdf');
  const [scope, setScope] = useState(selectedCount ? 'selected' : 'series');
  const [notes, setNotes] = useState(true);
  const [timestamps, setTimestamps] = useState(true);
  const Radio = ({ name, checked, onChange, label, disabled }) => (
    <label className={`my-1 flex items-center gap-2 text-sm ${disabled ? 'opacity-40' : ''}`}>
      <input type="radio" name={name} checked={checked} disabled={disabled} onChange={onChange} />
      {label}
    </label>
  );
  const scopeRadio = (v, label, disabled) => <Radio name="scope" checked={scope === v} onChange={() => setScope(v)} label={label} disabled={disabled} />;
  return (
    <Overlay>
      <h3 className="mb-2 text-base font-semibold">Export</h3>
      <Radio name="format" checked={format === 'pdf'} onChange={() => setFormat('pdf')} label="PDF, one screenshot per page" />
      <Radio name="format" checked={format === 'zip'} onChange={() => setFormat('zip')} label="ZIP of images" />
      <hr className="my-2 border-line" />
      {scopeRadio('series', `Current series (${currentCount})`)}
      {scopeRadio('selected', `Selected only (${selectedCount})`, !selectedCount)}
      {scopeRadio('all', 'All series')}
      <hr className="my-2 border-line" />
      <label className="my-1 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={notes} onChange={(e) => setNotes(e.target.checked)} /> Include notes
      </label>
      <label className="my-1 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={timestamps} onChange={(e) => setTimestamps(e.target.checked)} />
        Include video title / timestamp / link
      </label>
      <p className="mt-1 text-xs text-muted">You can import this file back later. Unticked details are left out of it entirely.</p>
      <div className="mt-3 flex justify-end gap-2">
        <button className={btn} onClick={() => onClose(null)}>Cancel</button>
        <button className={btnPrimary} onClick={() => onClose({ format, scope, notes, timestamps })}>
          <FileDown size={ICON} /> Export
        </button>
      </div>
    </Overlay>
  );
}
