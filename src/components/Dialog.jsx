import React, { useEffect, useRef, useState } from 'react';
import { btn, btnPrimary, btnDangerSolid, field } from '../lib/env.js';

export function Overlay({ children, wide }) {
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/50 p-2.5 backdrop-blur-[2px]">
      <div className={`max-h-[95vh] w-full overflow-auto break-words rounded-2xl border border-line bg-paper p-4 shadow-xl ${wide ? '' : 'max-w-md'}`}>
        {children}
      </div>
    </div>
  );
}

/** Confirm / prompt dialog. cfg: {title, text, value?, okLabel, danger} */
export default function Dialog({ cfg, onClose }) {
  const [val, setVal] = useState(cfg.value ?? '');
  const ref = useRef(null);
  useEffect(() => { ref.current?.focus(); ref.current?.select(); }, []);
  const ok = () => onClose(cfg.value !== undefined ? val.trim() || null : true);
  return (
    <Overlay>
      <h3 className="mb-2 text-base font-semibold">{cfg.title}</h3>
      {cfg.text && <p className="mb-2 text-sm text-muted">{cfg.text}</p>}
      {cfg.value !== undefined && (
        <input
          ref={ref}
          className={`${field} w-full`}
          value={val}
          onChange={(e) => setVal(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') ok(); if (e.key === 'Escape') onClose(null); }}
        />
      )}
      <div className="mt-3 flex justify-end gap-2">
        <button className={btn} onClick={() => onClose(null)}>Cancel</button>
        <button className={cfg.danger ? btnDangerSolid : btnPrimary} onClick={ok}>{cfg.okLabel || 'OK'}</button>
      </div>
    </Overlay>
  );
}
