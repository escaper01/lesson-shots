import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Crop, ChevronUp, ChevronDown, GripVertical, Trash2 } from 'lucide-react';
import { DB, PDFExport, btn, btnDanger, field, ICON } from '../lib/env.js';

export default function ShotCard({
  shot, index, selected, dropHint, onSelect, onCrop, onMove, onDelete,
  onDragStart, onDragOver, onDragLeave, onDrop, onDragEnd,
}) {
  const url = useMemo(() => URL.createObjectURL(shot.blob), [shot.blob]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  const [canDrag, setCanDrag] = useState(false);
  const [note, setNote] = useState(shot.note || '');
  const timer = useRef(null);
  const saveNote = (v) => DB.updateShot(shot.id, { note: v });
  const onNote = (e) => {
    const v = e.target.value;
    setNote(v);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => saveNote(v), 400);
  };

  const ytUrl = shot.videoId
    ? `https://www.youtube.com/watch?v=${encodeURIComponent(shot.videoId)}&t=${Math.floor(shot.time)}s`
    : null;

  const ring = selected ? 'ring-2 ring-brand' : '';
  const hint = dropHint === 'top' ? 'shadow-[0_-3px_0_var(--brand)]' : dropHint === 'bottom' ? 'shadow-[0_3px_0_var(--brand)]' : '';

  return (
    <div
      draggable={canDrag}
      onDragStart={(e) => onDragStart(e, shot.id)}
      onDragOver={(e) => onDragOver(e, shot.id)}
      onDragLeave={onDragLeave}
      onDrop={(e) => onDrop(e, shot.id)}
      onDragEnd={() => { setCanDrag(false); onDragEnd(); }}
      className={`grid gap-2 rounded-2xl border border-line bg-surface p-2.5 ${ring} ${hint}`}
    >
      <div className="flex items-center gap-1.5">
        <input type="checkbox" checked={selected} onChange={(e) => onSelect(shot.id, e.target.checked)} />
        <span className="cursor-grab select-none text-muted" title="Drag to reorder"
          onMouseDown={() => setCanDrag(true)} onMouseUp={() => setCanDrag(false)}>
          <GripVertical size={ICON} />
        </span>
        <span className="rounded-md bg-brand-soft px-1.5 text-xs font-semibold text-brand">{index + 1}</span>
        <span className="min-w-0 flex-1 truncate text-xs text-muted" title={shot.title}>
          {ytUrl
            ? <a className="font-medium text-brand no-underline hover:underline" href={ytUrl} target="_blank" rel="noopener">{PDFExport.fmtTime(shot.time)}</a>
            : PDFExport.fmtTime(shot.time)}
          {'  '}{shot.title}
        </span>
      </div>
      <img src={url} draggable={false} className="block w-full rounded-lg bg-black" alt="" />
      <textarea className={`${field} w-full resize-y`} rows={note ? 2 : 1} placeholder="Add a note…"
        value={note} onChange={onNote} onBlur={() => saveNote(note)} />
      <div className="flex gap-1.5">
        <button className={btn} onClick={() => onCrop(shot)}><Crop size={ICON} /> Crop</button>
        <button className={btn} title="Move up" onClick={() => onMove(index, -1)}><ChevronUp size={ICON} /></button>
        <button className={btn} title="Move down" onClick={() => onMove(index, 1)}><ChevronDown size={ICON} /></button>
        <span className="flex-1" />
        <button className={btnDanger} title="Delete permanently" onClick={() => onDelete([shot.id])}>
          <Trash2 size={ICON} /> Delete
        </button>
      </div>
    </div>
  );
}
