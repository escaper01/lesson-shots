import React from 'react';
import { Overlay } from './Dialog.jsx';
import { btn, btnPrimary } from '../lib/env.js';

const Key = ({ children }) => (
  <kbd className="rounded-md border border-line bg-surface px-1.5 py-0.5 font-mono text-xs">{children}</kbd>
);

/** Shortcut settings. The capture hotkey is owned by the browser; mouse gestures are set here. */
export default function ShortcutsDialog({ shortcut, wheelZoom, onWheelZoom, onResetSize, onEditCapture, onClose }) {
  return (
    <Overlay>
      <h3 className="mb-3 text-base font-semibold">Shortcuts</h3>
      <div className="grid gap-3 text-sm">
        <div className="flex items-center gap-2">
          <span className="flex-1">Capture frame</span>
          <Key>{shortcut || 'Not set'}</Key>
          <button className={btn} onClick={onEditCapture}>Change</button>
        </div>
        <label className="flex items-center gap-2">
          <span className="flex-1">Resize screenshot grid</span>
          <Key>Ctrl + mouse wheel</Key>
          <input type="checkbox" checked={wheelZoom} onChange={(e) => onWheelZoom(e.target.checked)} />
        </label>
        <div className="flex items-center gap-2">
          <span className="flex-1">Reorder screenshots</span>
          <Key>Drag with mouse</Key>
        </div>
      </div>
      <p className="mt-3 text-xs text-muted">"Change" opens your browser's extension shortcut page. Browsers do not allow mouse-wheel shortcuts there, so that one is switched on or off here.</p>
      <div className="mt-3 flex justify-between gap-2">
        <button className={btn} onClick={onResetSize}>Reset grid size</button>
        <button className={btnPrimary} onClick={onClose}>Done</button>
      </div>
    </Overlay>
  );
}
