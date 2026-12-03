import React, { useEffect, useRef, useState } from 'react';
import { Overlay } from './Dialog.jsx';
import { btn, btnPrimary } from '../lib/env.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export default function Cropper({ shot, onCancel, onApply, onReset, onError }) {
  const canvasRef = useRef(null);
  const st = useRef(null); // mutable editor state
  const [ready, setReady] = useState(false);

  const handles = () => {
    const { scale, sel } = st.current;
    const x = sel.x * scale, y = sel.y * scale, w = sel.w * scale, h = sel.h * scale;
    return [[x, y, 'nw'], [x + w / 2, y, 'n'], [x + w, y, 'ne'], [x + w, y + h / 2, 'e'],
      [x + w, y + h, 'se'], [x + w / 2, y + h, 's'], [x, y + h, 'sw'], [x, y + h / 2, 'w']];
  };

  const draw = () => {
    const { img, scale, dw, dh, dpr, sel } = st.current;
    const ctx = canvasRef.current.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, dw, dh);
    ctx.drawImage(img, 0, 0, dw, dh);
    const x = sel.x * scale, y = sel.y * scale, w = sel.w * scale, h = sel.h * scale;
    ctx.fillStyle = 'rgba(0,0,0,.55)';
    ctx.fillRect(0, 0, dw, y); ctx.fillRect(0, y + h, dw, dh - y - h);
    ctx.fillRect(0, y, x, h); ctx.fillRect(x + w, y, dw - x - w, h);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--brand').trim();
    handles().forEach(([hx, hy]) => ctx.fillRect(hx - 5, hy - 5, 10, 10));
  };

  useEffect(() => {
    const url = URL.createObjectURL(shot.blob);
    const img = new Image();
    img.onload = () => {
      const maxW = Math.min(window.innerWidth - 48, 900), maxH = window.innerHeight - 170;
      const scale = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight, 1);
      const dw = Math.round(img.naturalWidth * scale), dh = Math.round(img.naturalHeight * scale);
      const dpr = window.devicePixelRatio || 1;
      const c = canvasRef.current;
      c.width = dw * dpr; c.height = dh * dpr; c.style.width = dw + 'px'; c.style.height = dh + 'px';
      st.current = { img, scale, dw, dh, dpr, drag: null, sel: { x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight } };
      setReady(true);
      draw();
    };
    img.src = url;
    return () => URL.revokeObjectURL(url);
  }, [shot]);

  const pos = (e) => { const r = canvasRef.current.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

  const down = (e) => {
    if (!st.current) return;
    const [px, py] = pos(e); const { scale, sel } = st.current;
    e.currentTarget.setPointerCapture(e.pointerId);
    const hit = handles().find(([hx, hy]) => Math.abs(hx - px) <= 9 && Math.abs(hy - py) <= 9);
    if (hit) st.current.drag = { mode: 'resize', edge: hit[2] };
    else if (px >= sel.x * scale && px <= (sel.x + sel.w) * scale && py >= sel.y * scale && py <= (sel.y + sel.h) * scale)
      st.current.drag = { mode: 'move', ox: px / scale - sel.x, oy: py / scale - sel.y };
    else st.current.drag = { mode: 'new', sx: px / scale, sy: py / scale };
  };

  const move = (e) => {
    const s = st.current;
    if (!s || !s.drag) return;
    const [px, py] = pos(e); const { scale, img, sel, drag } = s;
    const W = img.naturalWidth, H = img.naturalHeight, MIN = 10;
    const ix = clamp(px / scale, 0, W), iy = clamp(py / scale, 0, H);
    if (drag.mode === 'new') {
      sel.x = Math.min(drag.sx, ix); sel.y = Math.min(drag.sy, iy);
      sel.w = Math.abs(ix - drag.sx); sel.h = Math.abs(iy - drag.sy);
    } else if (drag.mode === 'move') {
      sel.x = clamp(px / scale - drag.ox, 0, W - sel.w); sel.y = clamp(py / scale - drag.oy, 0, H - sel.h);
    } else {
      let l = sel.x, t = sel.y, r = sel.x + sel.w, b = sel.y + sel.h;
      if (drag.edge.includes('w')) l = Math.min(ix, r - MIN);
      if (drag.edge.includes('e')) r = Math.max(ix, l + MIN);
      if (drag.edge.includes('n')) t = Math.min(iy, b - MIN);
      if (drag.edge.includes('s')) b = Math.max(iy, t + MIN);
      sel.x = l; sel.y = t; sel.w = r - l; sel.h = b - t;
    }
    draw();
  };

  const apply = async () => {
    const { img, sel } = st.current;
    const w = Math.round(sel.w), h = Math.round(sel.h);
    if (w < 10 || h < 10) return onError('Selection too small');
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(img, Math.round(sel.x), Math.round(sel.y), w, h, 0, 0, w, h);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.95));
    onApply(blob, w, h);
  };

  return (
    <Overlay wide>
      <h3 className="mb-2 text-base font-semibold">Crop</h3>
      <p className="mb-2 text-xs text-muted">Drag to draw a selection, drag inside to move it, drag the handles to resize.</p>
      <div className="flex justify-center">
        <canvas ref={canvasRef} className="max-w-full cursor-crosshair touch-none"
          onPointerDown={down} onPointerMove={move} onPointerUp={() => st.current && (st.current.drag = null)} />
      </div>
      <div className="mt-3 flex justify-end gap-2">
        {shot.orig && <button className={btn} onClick={onReset}>Restore original</button>}
        <button className={btn} onClick={onCancel}>Cancel</button>
        <button className={btnPrimary} disabled={!ready} onClick={apply}>Apply crop</button>
      </div>
    </Overlay>
  );
}
