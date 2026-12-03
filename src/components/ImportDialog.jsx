import React, { useState } from 'react';
import { Upload } from 'lucide-react';
import { Overlay } from './Dialog.jsx';
import { btn, btnPrimary, ICON } from '../lib/env.js';

export default function ImportDialog({ parsed, currentName, currentCount, onClose }) {
  const [mode, setMode] = useState('new');
  const [position, setPosition] = useState('before');
  const Radio = ({ name, checked, onChange, label }) => (
    <label className="my-1 flex items-center gap-2 text-sm">
      <input type="radio" name={name} checked={checked} onChange={onChange} /> {label}
    </label>
  );
  return (
    <Overlay>
      <h3 className="mb-1 text-base font-semibold">Import screenshots</h3>
      <p className="mb-2 text-sm text-muted">
        {parsed.count} screenshot(s) in {parsed.series.length} series
        {parsed.skipped ? `. ${parsed.skipped} invalid item(s) will be skipped.` : '.'}
      </p>
      <Radio name="mode" checked={mode === 'new'} onChange={() => setMode('new')}
        label={parsed.series.length > 1 ? 'Create new series from the file' : `Create a new series "${parsed.series[0].name}"`} />
      <Radio name="mode" checked={mode === 'current'} onChange={() => setMode('current')} label={`Merge into "${currentName}"`} />
      {mode === 'current' && currentCount > 0 && (
        <div className="ml-6 border-l border-line pl-3">
          <Radio name="position" checked={position === 'before'} onChange={() => setPosition('before')} label="Imported pages first, mine after" />
          <Radio name="position" checked={position === 'after'} onChange={() => setPosition('after')} label="Mine first, imported pages after" />
          <p className="text-xs text-muted">Identical images already in the series are skipped.</p>
        </div>
      )}
      <div className="mt-3 flex justify-end gap-2">
        <button className={btn} onClick={() => onClose(null)}>Cancel</button>
        <button className={btnPrimary} onClick={() => onClose({ mode, position })}><Upload size={ICON} /> Import</button>
      </div>
    </Overlay>
  );
}
