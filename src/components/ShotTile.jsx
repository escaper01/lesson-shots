import React, { useEffect, useMemo } from 'react';
import { StickyNote, Trash2 } from 'lucide-react';
import { PDFExport } from '../lib/env.js';

export function useBlobUrl(blob) {
  const url = useMemo(() => URL.createObjectURL(blob), [blob]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return url;
}

/** One screenshot thumbnail. Click opens its details; grid tiles can be dragged to reorder. */
export default function ShotTile({ shot, page, featured, open, selected, selecting, dropHint, onOpen, onSelect, onDelete, dragProps }) {
  const url = useBlobUrl(shot.blob);
  const ring = open || selected ? 'ring-2 ring-brand' : '';
  const hint = dropHint === 'left' ? 'shadow-[-4px_0_0_var(--brand)]' : dropHint === 'right' ? 'shadow-[4px_0_0_var(--brand)]' : '';

  return (
    <div
      {...dragProps}
      className={`group relative cursor-pointer overflow-hidden rounded-xl border border-line bg-surface ${ring} ${hint}`}
      onClick={() => onOpen(shot.id)}
      role="button"
      tabIndex={0}
      aria-expanded={open}
      onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onOpen(shot.id); } }}
      title={`${shot.title || ''} (PDF page ${page})`}
    >
      <img src={url} draggable={false} alt={`Screenshot at ${PDFExport.fmtTime(shot.time)}`}
        className={`block w-full bg-black ${featured ? 'h-auto' : 'aspect-video object-contain'}`} />
      <input type="checkbox" checked={selected} aria-label="Select screenshot"
        className={`absolute left-1.5 top-1.5 size-4 ${selected || selecting ? '' : 'opacity-0 focus:opacity-100 group-hover:opacity-100'}`}
        onClick={(e) => e.stopPropagation()} onChange={(e) => onSelect(shot.id, e.target.checked)} />
      {onDelete && (
        <button className="absolute right-1.5 top-1.5 rounded-lg bg-surface/90 p-1.5 text-danger shadow hover:bg-danger hover:text-on-danger"
          title="Delete this screenshot" aria-label="Delete this screenshot"
          onClick={(e) => { e.stopPropagation(); onDelete([shot.id]); }}>
          <Trash2 size={16} />
        </button>
      )}
      <div className="flex items-center gap-1.5 px-2 py-1 text-xs text-muted">
        <span className="rounded-md bg-brand-soft px-1.5 font-semibold text-brand">{page}</span>
        <span className="truncate">{PDFExport.fmtTime(shot.time)}</span>
        {featured && <span className="rounded-md bg-brand px-1.5 font-semibold text-on-brand">Latest</span>}
        {shot.note?.trim() && <StickyNote size={12} className="ml-auto shrink-0 text-brand" />}
      </div>
    </div>
  );
}
