import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, FileDown, Keyboard, Palette, Plus, Pencil, RotateCcw, Trash2, Upload, X } from 'lucide-react';
import { api, DB, PDFExport, channel, btn, btnPrimary, btnDanger, field, ICON } from './lib/env.js';
import ShotTile from './components/ShotTile.jsx';
import ShotDetail from './components/ShotDetail.jsx';
import ShortcutsDialog from './components/ShortcutsDialog.jsx';
import ImportDialog from './components/ImportDialog.jsx';
import ThemeDialog from './components/ThemeDialog.jsx';
import { useTheme } from './lib/theme.js';
import { buildManifest, buildZip, readArchive, saveImport, safeName } from './lib/archive.js';
import Dialog from './components/Dialog.jsx';
import ExportDialog from './components/ExportDialog.jsx';
import Cropper from './components/Cropper.jsx';

const SIZE = { min: 70, max: 380, step: 15, def: 130 };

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
  const [imported, setImported] = useState(null); // parsed file awaiting a destination
  const fileInput = useRef(null);
  const [theme, setTheme] = useTheme();
  const [showTheme, setShowTheme] = useState(false);
  const [openId, setOpenId] = useState(null);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [thumbSize, setThumbSize] = useState(SIZE.def);
  const [wheelZoom, setWheelZoom] = useState(true); // on by default
  const [prefsLoaded, setPrefsLoaded] = useState(false);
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
    channel.onmessage = async (e) => {
      if (e.data?.type !== 'changed') return;
      await refresh(); window.scrollTo({ top: 0, behavior: 'smooth' }); // newest is on top
    };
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

  /* grid size preferences */
  useEffect(() => {
    api.storage.local.get(['thumbSize', 'wheelZoom']).then((p) => {
      if (p.thumbSize) setThumbSize(p.thumbSize);
      if (p.wheelZoom === false) setWheelZoom(false);
      setPrefsLoaded(true);
    });
  }, []);
  useEffect(() => { if (prefsLoaded) api.storage.local.set({ thumbSize, wheelZoom }); }, [thumbSize, wheelZoom, prefsLoaded]);
  useEffect(() => {
    if (!wheelZoom) return;
    const onWheel = (e) => {
      if (!e.ctrlKey || !e.deltaY) return;
      e.preventDefault(); // otherwise the browser zooms the whole panel
      const d = e.deltaY < 0 ? SIZE.step : -SIZE.step;
      setThumbSize((v) => Math.max(SIZE.min, Math.min(SIZE.max, v + d)));
    };
    window.addEventListener('wheel', onWheel, { passive: false });
    return () => window.removeEventListener('wheel', onWheel);
  }, [wheelZoom]);

  const nameOf = (id) => series.find((s) => s.id === id)?.name || 'Series';
  const setActive = async (id) => { await api.storage.local.set({ activeSeries: id }); setSelected(new Set()); setOpenId(null); await refresh(); };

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
  const select = (id, on) => setSelected((prev) => { const n = new Set(prev); on ? n.add(id) : n.delete(id); return n; });
  const [moveTarget, setMoveTarget] = useState('');
  const others = series.filter((s) => s.id !== activeId);
  const target = others.some((s) => s.id === moveTarget) ? moveTarget : others[0]?.id || '';
  const moveSelected = async () => {
    await DB.moveShots(shots.filter((s) => selected.has(s.id)).map((s) => s.id), target);
    setSelected(new Set()); await refresh(); notify('Moved');
  };

  /* layout: newest capture is featured on top, older ones follow in the grid (newest first).
     `shots` stays in PDF page order (oldest first), so the grid is shown reversed. */
  const latest = shots.reduce((a, b) => (!a || b.created >= a.created ? b : a), null);
  const older = shots.filter((s) => s !== latest).reverse();
  const pageOf = (s) => shots.indexOf(s) + 1;
  const toggleOpen = (id) => setOpenId((cur) => (cur === id ? null : id));
  const setNote = (id, note) => {
    setShots((prev) => prev.map((s) => (s.id === id ? { ...s, note } : s)));
    DB.updateShot(id, { note });
  };

  /* drag & drop (grid tiles only) */
  const endDrag = () => { dragId.current = null; setDrop(null); };
  const sideOf = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    return e.clientX < r.left + r.width / 2 ? 'left' : 'right';
  };
  const dragProps = (id) => ({
    draggable: true,
    onDragStart: (e) => { dragId.current = id; e.dataTransfer.setData('text/plain', id); e.dataTransfer.effectAllowed = 'move'; setOpenId(null); },
    onDragOver: (e) => {
      if (!dragId.current || dragId.current === id) return;
      e.preventDefault(); setDrop({ id, pos: sideOf(e) });
    },
    onDragLeave: () => setDrop(null),
    onDrop: async (e) => {
      e.preventDefault();
      const moved = dragId.current, side = sideOf(e);
      endDrag();
      if (!moved || moved === id) return;
      const view = older.map((s) => s.id).filter((i) => i !== moved);
      view.splice(view.indexOf(id) + (side === 'left' ? 0 : 1), 0, moved);
      await DB.reorder([...view.reverse(), latest.id]); await refresh();
    },
    onDragEnd: endDrag,
  });
  const tile = (s, extra) => (
    <ShotTile shot={s} page={pageOf(s)} open={openId === s.id} selected={selected.has(s.id)}
      selecting={selected.size > 0} onOpen={toggleOpen} onSelect={select} {...extra} />
  );
  const detail = (s, preview) => (
    <ShotDetail shot={s} preview={preview} onNote={setNote} onCrop={setCropShot} onDelete={deleteShots} onClose={() => setOpenId(null)} />
  );

  /* capture */
  const capture = async () => {
    setBusy(true);
    try {
      const r = await api.runtime.sendMessage({ type: 'capture' });
      if (!r || r.error) return notify(r?.error || 'Capture failed', true);
      setOpenId(null); await refresh(); notify('Captured');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) { notify(String(e.message || e), true); }
    finally { setBusy(false); }
  };

  const rewind = async (seconds = 2) => {
    try {
      const r = await api.runtime.sendMessage({ type: 'seek', seconds: -seconds });
      if (!r || r.error) return notify(r?.error || 'Could not move the video', true);
      notify(`Back ${seconds}s, now at ${PDFExport.fmtTime(r.time)}`);
    } catch (e) { notify(String(e.message || e), true); }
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
      const opts = { notes: o.notes, timestamps: o.timestamps };
      const blob = o.format === 'zip'
        ? await buildZip(groups, opts, PDFExport.fmtTime)
        : await PDFExport.build(groups, { ...opts, manifest: await buildManifest(groups, opts) }, (d, t) => notify(`Building PDF… ${d}/${t}`));
      const base = o.scope === 'all' ? 'All series' : nameOf(activeId);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${safeName(base, 80)}-${new Date().toISOString().slice(0, 10)}.${o.format}`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      notify(`${o.format.toUpperCase()} saved to Downloads`);
    } catch (e) { notify('Export failed: ' + (e.message || e), true); }
  };

  /* import */
  const pickFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow picking the same file again
    if (!file) return;
    notify('Reading file…');
    try { const parsed = await readArchive(file); setToast(null); setImported(parsed); }
    catch (err) { notify(err.message || String(err), true); }
  };
  const doImport = async (choice) => {
    const parsed = imported;
    setImported(null);
    if (!choice) return;
    try {
      const r = await saveImport(DB, parsed, { ...choice, currentId: activeId });
      await setActive(r.seriesId);
      window.scrollTo({ top: 0 });
      notify(`Imported ${r.added}${r.duplicates ? `, ${r.duplicates} duplicate(s) skipped` : ''}`);
    } catch (err) { await refresh(); notify('Import failed: ' + (err.message || err), true); }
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
      <header className="sticky top-0 z-10 grid grid-cols-1 gap-2 border-b border-line bg-paper/95 p-2.5 backdrop-blur">
        <div className="flex items-center gap-1.5">
          <span className="px-1 text-sm font-semibold tracking-tight text-brand">Lesson Shots</span>
          <span className="flex-1" />
          <button className={btn} title="Colours and light/dark" aria-label="Appearance" onClick={() => setShowTheme(true)}>
            <Palette size={ICON} />
          </button>
          <button className={btn} title="Import a PDF or ZIP exported by Lesson Shots" onClick={() => fileInput.current.click()}>
            <Upload size={ICON} /> Import
          </button>
          <input ref={fileInput} type="file" accept=".pdf,.zip,application/pdf,application/zip" hidden onChange={pickFile} />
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
          <button className={btn} title="Go back 2 seconds in the video" aria-label="Go back 2 seconds in the video" onClick={() => rewind(2)}>
            <RotateCcw size={ICON} /> 2s
          </button>
          <button className={btn} onClick={() => setExporting(true)}><FileDown size={ICON} /> Export</button>
          <button className={btn} title="Shortcut settings" onClick={() => setShowShortcuts(true)}><Keyboard size={ICON} /></button>
        </div>
        <div className="text-xs text-muted">
          {shortcut ? `Capture: ${shortcut}` : 'No capture shortcut set'}{wheelZoom && ' · Ctrl + wheel resizes the grid'}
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

      <main className="grid grid-cols-1 gap-3 p-2.5">
        {latest && (
          <div className="mx-auto grid w-full max-w-[380px] gap-2">
            {tile(latest, { featured: true, onDelete: deleteShots })}
            {openId === latest.id && detail(latest, false)}
          </div>
        )}
        {older.length > 0 && (
          <div className="grid grid-flow-row-dense justify-center gap-2"
            style={{ gridTemplateColumns: `repeat(auto-fill, min(${thumbSize}px, 100%))` }}>
            {older.map((s) => (
              <React.Fragment key={s.id}>
                {tile(s, { dragProps: dragProps(s.id), dropHint: drop?.id === s.id ? drop.pos : null })}
                {openId === s.id && detail(s, true)}
              </React.Fragment>
            ))}
          </div>
        )}
      </main>
      {!shots.length && (
        <div className="px-4 py-10 text-center text-muted">
          No screenshots in this series yet.<br />Play a YouTube video and press <b>Capture frame</b>.
        </div>
      )}

      {dlg && <Dialog cfg={dlg} onClose={closeDlg} />}
      {showShortcuts && (
        <ShortcutsDialog shortcut={shortcut} wheelZoom={wheelZoom} onWheelZoom={setWheelZoom}
          onResetSize={() => setThumbSize(SIZE.def)} onEditCapture={openShortcuts} onClose={() => setShowShortcuts(false)} />
      )}
      {showTheme && <ThemeDialog theme={theme} onChange={setTheme} onClose={() => setShowTheme(false)} />}
      {imported && <ImportDialog parsed={imported} currentName={nameOf(activeId)} currentCount={shots.length} onClose={doImport} />}
      {exporting && <ExportDialog currentCount={shots.length} selectedCount={selected.size} onClose={doExport} />}
      {cropShot && <Cropper shot={cropShot} onCancel={() => setCropShot(null)} onApply={applyCrop} onReset={resetCrop} onError={(m) => notify(m, true)} />}
      {toast && (
        <div className={`fixed bottom-3.5 left-1/2 z-50 max-w-[90%] -translate-x-1/2 rounded-lg px-3.5 py-2 text-sm ${toast.err ? 'bg-danger text-on-danger' : 'bg-ink text-paper'}`}>
          {toast.msg}
        </div>
      )}
    </div>
  );
}
