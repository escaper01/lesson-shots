import React from 'react';
import { Crop, ExternalLink, Trash2, X } from 'lucide-react';
import { PDFExport, btn, btnDanger, field, ICON } from '../lib/env.js';
import { useBlobUrl } from './ShotTile.jsx';

/** Inline details of the clicked screenshot: preview, note, crop, delete. */
export default function ShotDetail({ shot, preview, onNote, onCrop, onDelete, onClose }) {
  const url = useBlobUrl(shot.blob);
  const ytUrl = shot.videoId
    ? `https://www.youtube.com/watch?v=${encodeURIComponent(shot.videoId)}&t=${Math.floor(shot.time)}s`
    : null;

  return (
    <div className="col-span-full mx-auto grid w-full max-w-[420px] gap-2 rounded-xl border border-brand bg-surface p-2.5">
      <div className="flex items-center gap-2 text-xs text-muted">
        <span className="min-w-0 flex-1 truncate" title={shot.title}>{shot.title}</span>
        {ytUrl && (
          <a className="flex shrink-0 items-center gap-1 font-medium text-brand hover:underline" href={ytUrl} target="_blank" rel="noopener">
            {PDFExport.fmtTime(shot.time)} <ExternalLink size={12} />
          </a>
        )}
        <button className="shrink-0 hover:text-brand" title="Close details" aria-label="Close details" onClick={onClose}><X size={ICON} /></button>
      </div>
      {preview && <img src={url} draggable={false} alt="" className="block w-full rounded-lg bg-black" />}
      <textarea className={`${field} w-full resize-y`} rows={2} placeholder="Add a note…"
        value={shot.note || ''} onChange={(e) => onNote(shot.id, e.target.value)} />
      <div className="flex gap-1.5">
        <button className={btn} onClick={() => onCrop(shot)}><Crop size={ICON} /> Crop</button>
        <span className="flex-1" />
        <button className={btnDanger} title="Delete permanently" onClick={() => onDelete([shot.id])}>
          <Trash2 size={ICON} /> Delete
        </button>
      </div>
    </div>
  );
}
