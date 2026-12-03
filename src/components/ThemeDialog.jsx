import React from 'react';
import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { Overlay } from './Dialog.jsx';
import { PALETTES } from '../lib/theme.js';
import { btn, btnPrimary, ICON } from '../lib/env.js';

const MODES = [['system', 'System', Monitor], ['light', 'Light', Sun], ['dark', 'Dark', Moon]];

/** Half light, half dark preview of a palette: background, accent and delete colours. */
function Swatch({ palette }) {
  return (
    <span className="flex overflow-hidden rounded-md border border-line">
      {[palette.light, palette.dark].map((c, i) => (
        <span key={i} className="flex items-center gap-1 px-1.5 py-1" style={{ background: c[0] }}>
          <span className="size-3 rounded-full" style={{ background: c[5] }} />
          <span className="size-3 rounded-full" style={{ background: c[7] }} />
        </span>
      ))}
    </span>
  );
}

export default function ThemeDialog({ theme, onChange, onClose }) {
  return (
    <Overlay>
      <h3 className="mb-3 text-base font-semibold">Appearance</h3>
      <div className="mb-3 flex gap-2" role="radiogroup" aria-label="Light or dark">
        {MODES.map(([id, label, Icon]) => (
          <button key={id} role="radio" aria-checked={theme.mode === id} onClick={() => onChange({ mode: id })}
            className={`${theme.mode === id ? btnPrimary : btn} flex-1`}>
            <Icon size={ICON} /> {label}
          </button>
        ))}
      </div>
      <div className="grid gap-2" role="radiogroup" aria-label="Colour palette">
        {Object.entries(PALETTES).map(([id, p]) => (
          <button key={id} role="radio" aria-checked={theme.palette === id} onClick={() => onChange({ palette: id })}
            className={`flex items-center gap-2 rounded-lg border bg-surface px-2.5 py-2 text-sm ${theme.palette === id ? 'border-brand ring-1 ring-brand' : 'border-line'}`}>
            <span className="flex-1 text-left">{p.name}</span>
            {theme.palette === id && <Check size={ICON} className="text-brand" />}
            <Swatch palette={p} />
          </button>
        ))}
      </div>
      <div className="mt-3 flex justify-end">
        <button className={btnPrimary} onClick={onClose}>Done</button>
      </div>
    </Overlay>
  );
}
