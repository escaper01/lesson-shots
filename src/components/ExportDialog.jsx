import React, { useState } from 'react';
import { FileDown } from 'lucide-react';
import { Overlay } from './Dialog.jsx';
import { btn, btnPrimary, ICON } from '../lib/env.js';

export default function ExportDialog({ currentCount, selectedCount, onClose }) {
  const [scope, setScope] = useState(selectedCount ? 'selected' : 'series');
  const [notes, setNotes] = useState(true);
  const [timestamps, setTimestamps] = useState(true);
  const Radio = ({ v, label, disabled }) => (
    <label className={`my-1 flex items-center gap-2 text-sm ${disabled ? 'opacity-40' : ''}`}>
      <input type="radio" name="scope" checked={scope === v} disabled={disabled} onChange={() => setScope(v)} />
      {label}
    </label>
  );
  return (
    <Overlay>
      <h3 className="mb-2 text-base font-semibold">Export to PDF</h3>
      <Radio v="series" label={`Current series (${currentCount})`} />
      <Radio v="selected" label={`Selected only (${selectedCount})`} disabled={!selectedCount} />
      <Radio v="all" label="All series" />
      <hr className="my-2 border-line" />
      <label className="my-1 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={notes} onChange={(e) => setNotes(e.target.checked)} /> Include notes
      </label>
      <label className="my-1 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={timestamps} onChange={(e) => setTimestamps(e.target.checked)} />
        Include video title / timestamp (with link)
      </label>
      <p className="mt-1 text-xs text-muted">One screenshot per page.</p>
      <div className="mt-3 flex justify-end gap-2">
        <button className={btn} onClick={() => onClose(null)}>Cancel</button>
        <button className={btnPrimary} onClick={() => onClose({ scope, notes, timestamps })}>
          <FileDown size={ICON} /> Export
        </button>
      </div>
    </Overlay>
  );
}
