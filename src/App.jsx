import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, FileDown, Keyboard, Plus, Pencil, Trash2, X } from 'lucide-react';
import { api, DB, PDFExport, channel, btn, btnPrimary, btnDanger, field, ICON } from './lib/env.js';
import ShotCard from './components/ShotCard.jsx';
import Dialog from './components/Dialog.jsx';
import ExportDialog from './components/ExportDialog.jsx';
import Cropper from './components/Cropper.jsx';

export default function App() {
  const [series, setSeries] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [shots, setShots] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const [shortcut, setShortcut] = useState('');
  const [dlg, setDlg] = useState(null);
  const [exporting, setExporting] = useState(null);
  const [cropShot, setCropShot] = useState(null);
  const [drop, setDrop] = useState(null); // {id, pos}
  const dragId = useRef(null);
  const listEnd = useRef(null);
  const toastTimer = useRef(null);

  const notify = (msg, err) => {
    setToast({ msg, err });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2500);
  };

  const ask = (cfg) => new Promise((res) => setDlg({ ...cfg, res }));
  const closeDlg = (v) => { dlg.res(v); setDlg(null); };

  const refresh = useCallback(async () => {
    let list = await DB.listSeries();
    if (!list.length) list = [await DB.addSeries('Series 1')];
    const { activeSeries } = await api.storage.local.get('activeSeries');
    const id = list.some((s) => s.id === activeSeries) ? activeSeries : list[0].id;
    if (id !== activeSeries) await api.storage.local.set({ activeSeries: id });
    const sh = await DB.listShots(id);
    setSeries(list); setActiveId(id); setShots(sh);
    setSelected((prev) => new Set([...prev].filter((i) => sh.some((s) => s.id === i))));
  }, []);

  useEffect(() => {
    refresh();
    channel.onmessage = (e) => e.data?.type === 'changed' && refresh();
    const loadShortcut = async () => {
      try {
        const c = (await api.commands.getAll()).find((x) => x.name === 'capture-screenshot');
        setShortcut(c?.shortcut || '');
      } catch { setShortcut(''); }
    };
    loadShortcut();
    window.addEventListener('focus', loadShortcut);
    return () => window.removeEventListener('focus', loadShortcut);
  }, [refresh]);

  const nameOf = (id) => series.find((s) => s.id === id)?.name || 'Series';
  const setActive = async (id) => { await api.storage.local.set({ activeSeries: id }); setSelected(new Set()); await refresh(); };

  /* series */
  const newSeries = async () => {
    const name = await ask({ title: 'New series', value: `Series ${series.length + 1}`, okLabel: 'Create' });
    if (!name) return;
    const s = await DB.addSeries(name); await setActive(s.id);
  };
  const renameSeries = async () => {
    const name = await ask({ title: 'Rename series', value: nameOf(activeId), okLabel: 'Rename' });
    if (!name) return;
    await DB.renameSeries(activeId, name); await refresh();
  };
  const deleteSeries = async () => {
    const ok = await ask({
      title: 'Delete series permanently?',
      text: `"${nameOf(activeId)}" and its ${shots.length} screenshot(s) will be deleted for good. This cannot be undone.`,
      okLabel: 'Delete series', danger: true,
    });
    if (!ok) return;
    await DB.deleteSeries(activeId);
    await api.storage.local.remove('activeSeries'); setSelected(new Set()); await refresh();
  };

  /* shots */
  const deleteShots = async (ids) => {
    const ok = await ask({
      title: 'Delete permanently?',
      text: `${ids.length} screenshot${ids.length > 1 ? 's' : ''} will be deleted for good. This cannot be undone.`,
      okLabel: 'Delete', danger: true,
    });
    if (!ok) return;
    await DB.deleteShots(ids); await refresh(); notify('Deleted');
  };
  const moveBy = async (i, d) => {
    const j = i + d; if (j < 0 || j >= shots.length) return;
    const ids = shots.map((s) => s.id); [ids[i], ids[j]] = [ids[j], ids[i]];
    await DB.reorder(ids); await refresh();
  };
  const select = (id, on) => setSelected((prev) => { const n = new Set(prev); on ? n.add(id) : n.delete(id); return n; });
  const [moveTarget, setMoveTarget] = useState('');
  const others = series.filter((s) => s.id !== activeId);
  const target = others.some((s) => s.id === moveTarget) ? moveTarget : others[0]?.id || '';
  const moveSelected = async () => {
    await DB.moveShots(shots.filter((s) => selected.has(s.id)).map((s) => s.id), target);
    setSelected(new Set()); await refresh(); notify('Moved');
  };

  /* drag & drop */
  const dragOver = (e, id) => {
    if (!dragId.current || dragId.current === id) return;
    e.preventDefault();
    const r = e.currentTarget.getBoundingClientRect();
    setDrop({ id, pos: e.clientY < r.top + r.height / 2 ? 'top' : 'bottom' });
  };
  const dropOn = async (e, id) => {
    e.preventDefault();
    const r = e.currentTarget.getBoundingClientRect();
    const before = e.clientY < r.top + r.height / 2;
    const ids = shots.map((s) => s.id).filter((i) => i !== dragId.current);
    ids.splice(ids.indexOf(id) + (before ? 0 : 1), 0, dragId.current);
    dragId.current = null; setDrop(null);
    await DB.reorder(ids); await refresh();
  };

  /* capture */
  const capture = async () => {
    setBusy(true);
    try {
      const r = await api.runtime.sendMessage({ type: 'capture' });
      if (!r || r.error) return notify(r?.error || 'Capture failed', true);
      await refresh(); notify('Captured');
      setTimeout(() => listEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 50);
    } catch (e) { notify(String(e.message || e), true); }
    finally { setBusy(false); }
  };

  const closePanel = async () => {
    // Firefox sidebar has its own API; Chromium side panels (and the popup fallback) close via window.close().
    if (api.sidebarAction?.close) { try { await api.sidebarAction.close(); return; } catch {} }
    window.close();
  };

  const openShortcuts = async () => {
    if (api.commands?.openShortcutSettings) { try { await api.commands.openShortcutSettings(); return; } catch {} }
    const ua = navigator.userAgent;
    const url = /Firefox\//.test(ua) ? 'about:addons' : /OPR\//.test(ua) ? 'opera://extensions/shortcuts'
      : navigator.brave ? 'brave://extensions/shortcuts' : 'chrome://extensions/shortcuts';
    api.tabs.create({ url });
    if (/Firefox\//.test(ua)) notify('In Add-ons: gear icon > Manage Extension Shortcuts');
  };

  /* export */
  const doExport = async (o) => {
    setExporting(null);
    if (!o) return;
    let groups = [];
    if (o.scope === 'series') groups = [{ name: nameOf(activeId), shots }];
    else if (o.scope === 'selected') groups = [{ name: nameOf(activeId), shots: shots.filter((s) => selected.has(s.id)) }];
    else for (const s of series) groups.push({ name: s.name, shots: await DB.listShots(s.id) });
    groups = groups.filter((g) => g.shots.length);
    if (!groups.length) return notify('Nothing to export', true);
    try {
      const blob = await PDFExport.build(groups, { notes: o.notes, timestamps: o.timestamps }, (d, t) => notify(`Building PDF… ${d}/${t}`));
      const base = o.scope === 'all' ? 'All series' : nameOf(activeId);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${base.replace(/[\\/:*?"<>|]+/g, '_')}-${new Date().toISOString().slice(0, 10)}.pdf`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      notify('PDF saved to Downloads');
    } catch (e) { notify('PDF failed: ' + (e.message || e), true); }
  };

  /* crop */
  const applyCrop = async (blob, w, h) => {
    await DB.updateShot(cropShot.id, { blob, w, h, orig: cropShot.orig || cropShot.blob });
    setCropShot(null); await refresh(); notify('Cropped');
  };
  const resetCrop = async () => {
    const bmp = await createImageBitmap(cropShot.orig);
    await DB.updateShot(cropShot.id, { blob: cropShot.orig, w: bmp.width, h: bmp.height, orig: null });
    setCropShot(null); await refresh(); notify('Original restored');
  };

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 grid gap-2 border-b border-line bg-paper/95 p-2.5 backdrop-blur">
        <div className="flex items-center gap-1.5">
          <span className="px-1 text-sm font-semibold tracking-tight text-brand">Lesson Shots</span>
          <span className="flex-1" />
          <button className={btn} title="Close panel" aria-label="Close panel" onClick={closePanel}><X size={ICON} /></button>
        </div>
        <div className="flex items-center gap-1.5">
          <select className={`${field} min-w-0 flex-1`} value={activeId || ''} onChange={(e) => setActive(e.target.value)}
            title="Active series — captures go here even if you change video">
            {series.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <button className={btn} title="New series" onClick={newSeries}><Plus size={ICON} /></button>
          <button className={btn} title="Rename series" onClick={renameSeries}><Pencil size={ICON} /></button>
          <button className={btnDanger} title="Delete series and all its screenshots" onClick={deleteSeries}><Trash2 size={ICON} /></button>
        </div>
        <div className="flex items-center gap-1.5">
          <button className={`${btnPrimary} flex-1`} disabled={busy} onClick={capture}><Camera size={ICON} /> Capture frame</button>
          <button className={btn} onClick={() => setExporting(true)}><FileDown size={ICON} /> PDF</button>
          <button className={btn} title="Edit keyboard shortcut" onClick={openShortcuts}><Keyboard size={ICON} /></button>
        </div>
        <div className="text-xs text-muted">
          {shortcut ? `Shortcut: ${shortcut} — use the keyboard button to change it` : 'No shortcut set — use the keyboard button to assign one.'}
        </div>
      {selected.size > 0 && (
        <div className="flex items-center gap-1.5 rounded-lg bg-brand-soft p-2">
          <span className="text-sm">{selected.size} selected</span>
          <select className={`${field} min-w-0 flex-1`} value={target} onChange={(e) => setMoveTarget(e.target.value)}>
            {others.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <button className={btn} disabled={!target} onClick={moveSelected}>Move</button>
          <button className={btnDanger} onClick={() => deleteShots([...selected])}>Delete</button>
          <button className={btn} onClick={() => setSelected(new Set())}>Clear</button>
        </div>
      )}
      </header>

      <main className="grid gap-2.5 p-2.5">
        {shots.map((s, i) => (
          <ShotCard key={s.id} shot={s} index={i} selected={selected.has(s.id)}
            dropHint={drop?.id === s.id ? drop.pos : null}
            onSelect={select} onCrop={setCropShot} onMove={moveBy} onDelete={deleteShots}
            onDragStart={(e, id) => { dragId.current = id; e.dataTransfer.setData('text/plain', id); e.dataTransfer.effectAllowed = 'move'; }}
            onDragOver={dragOver} onDragLeave={() => setDrop(null)} onDrop={dropOn}
            onDragEnd={() => { dragId.current = null; setDrop(null); }} />
        ))}
        <div ref={listEnd} />
      </main>
      {!shots.length && (
        <div className="px-4 py-10 text-center text-muted">
          No screenshots in this series yet.<br />Play a YouTube video and press <b>Capture frame</b>.
        </div>
      )}

      {dlg && <Dialog cfg={dlg} onClose={closeDlg} />}
      {exporting && <ExportDialog currentCount={shots.length} selectedCount={selected.size} onClose={doExport} />}
      {cropShot && <Cropper shot={cropShot} onCancel={() => setCropShot(null)} onApply={applyCrop} onReset={resetCrop} onError={(m) => notify(m, true)} />}
      {toast && (
        <div className={`fixed bottom-3.5 left-1/2 z-50 max-w-[90%] -translate-x-1/2 rounded-lg px-3.5 py-2 text-sm ${toast.err ? 'bg-danger text-white' : 'bg-ink text-paper'}`}>
          {toast.msg}
        </div>
      )}
    </div>
  );
}
