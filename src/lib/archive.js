/* Export manifest, ZIP export, and strict import of files exported by Lesson Shots (PDF or ZIP).

   Manifest (UTF-8 JSON):
   { format:"lesson-shots", version:1, exportedAt,
     series:[{ name, shots:[{ image, sha256, time?, videoId?, title?, note? }] }] }
   `image` is a ZIP entry path (ZIP) or a PDF object number (PDF).

   Import treats every file as untrusted: only the manifest and the images it lists are read,
   only known fields are copied (and sanitized), and every image must be a decodable JPEG
   matching its checksum. The checksum detects damage/edits; it does not prove who made a file. */
import { zipSync, unzipSync, strToU8 } from 'fflate';

export const LIMITS = {
  file: 300 * 1024 * 1024, total: 300 * 1024 * 1024, image: 15 * 1024 * 1024,
  manifest: 5 * 1024 * 1024, series: 100, shots: 2000, side: 10000, pdfObjects: 30000,
};
const FORMAT = 'lesson-shots';
const VERSION = 1;
const ZIP_PATH = /^\d{2,3} [^\\/:*?"<>|\u0000-\u001f]{0,60}\/\d{4}(_\d{1,3}(-\d\d){1,2})?\.jpg$/;
const NOT_OURS = 'This file was not exported by Lesson Shots (or was re-saved by another program), so it was not imported.';

const fail = (msg = NOT_OURS) => { throw new Error(msg); };

async function sha256(bytes) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...d].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export const blobHash = async (blob) => sha256(new Uint8Array(await blob.arrayBuffer()));

/** Strip control and bidi-override characters, cap the length. */
function cleanText(v, max, multiline = false) {
  if (typeof v !== 'string') return '';
  const controls = multiline ? /[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g : /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g;
  return v.replace(controls, '').trim().slice(0, max);
}
export const safeName = (s, max = 60) => cleanText(s, 200).replace(/[\\/:*?"<>|]+/g, '_').slice(0, max).trim() || 'Series';

/* ---------- export ---------- */

/** Only what the user chose to include is written (unticked notes/titles never leak into the file). */
export async function buildManifest(groups, opts) {
  const manifest = { format: FORMAT, version: VERSION, exportedAt: Date.now(), series: [] };
  for (const g of groups) {
    const shots = [];
    for (const s of g.shots) {
      const entry = { image: null, sha256: await blobHash(s.blob) };
      if (opts.notes && s.note?.trim()) entry.note = s.note;
      if (opts.timestamps) Object.assign(entry, { time: Math.floor(s.time || 0), videoId: s.videoId || '', title: s.title || '' });
      shots.push(entry);
    }
    manifest.series.push({ name: g.name, shots });
  }
  return manifest;
}

export async function buildZip(groups, opts, fmtTime) {
  const manifest = await buildManifest(groups, opts);
  const files = {};
  for (let g = 0; g < groups.length; g++) {
    const folder = `${String(g + 1).padStart(2, '0')} ${safeName(groups[g].name).replace(/\.+$/, '')}`;
    for (let i = 0; i < groups[g].shots.length; i++) {
      const s = groups[g].shots[i];
      const stamp = opts.timestamps ? `_${fmtTime(s.time).replace(/:/g, '-')}` : '';
      const path = `${folder}/${String(i + 1).padStart(4, '0')}${stamp}.jpg`;
      manifest.series[g].shots[i].image = path;
      files[path] = new Uint8Array(await s.blob.arrayBuffer());
    }
  }
  files['manifest.json'] = strToU8(JSON.stringify(manifest, null, 2));
  return new Blob([zipSync(files, { level: 0 })], { type: 'application/zip' }); // JPEGs don't compress further
}

/* ---------- import ---------- */

function parseManifest(bytes) {
  if (bytes.length > LIMITS.manifest) fail();
  let m;
  try { m = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); } catch { fail(); }
  if (!m || m.format !== FORMAT || !Array.isArray(m.series)) fail();
  if (m.version !== VERSION) fail('This file was made by a different version of Lesson Shots and cannot be imported.');
  if (!m.series.length || m.series.length > LIMITS.series) fail();
  if (m.series.some((s) => !s || !Array.isArray(s.shots))) fail();
  if (m.series.reduce((n, s) => n + s.shots.length, 0) > LIMITS.shots) fail('This file has too many screenshots to import.');
  return m;
}

function openZip(bytes) {
  const pick = (wanted) => {
    let total = 0;
    try {
      return unzipSync(bytes, {
        filter: (f) => {
          const max = f.name === 'manifest.json' ? LIMITS.manifest : LIMITS.image;
          if (!wanted.has(f.name) || f.originalSize > max) return false;
          total += f.originalSize;
          return total <= LIMITS.total;
        },
      });
    } catch { return fail('The ZIP file is damaged.'); }
  };
  const head = pick(new Set(['manifest.json']))['manifest.json'];
  if (!head) fail();
  const manifest = parseManifest(head);
  const wanted = new Set();
  for (const s of manifest.series) for (const x of s.shots) if (typeof x?.image === 'string' && ZIP_PATH.test(x.image)) wanted.add(x.image);
  const files = pick(wanted);
  return { manifest, getImage: (ref) => (wanted.has(ref) ? files[ref] : null) };
}

/** Reads only the exact structure our own PDF writer produces. Nothing else in the PDF is touched. */
function openPdf(bytes) {
  const text = (a, b) => new TextDecoder('latin1').decode(bytes.subarray(a, b));
  const end = /startxref\n(\d{1,10})\n%%EOF\n?$/.exec(text(Math.max(0, bytes.length - 64), bytes.length));
  if (!end) fail();
  const xrefAt = Number(end[1]);
  const table = /^xref\n0 (\d{1,6})\n/.exec(text(xrefAt, xrefAt + 32));
  if (!table) fail();
  const count = Number(table[1]);
  if (count > LIMITS.pdfObjects) fail();
  const first = xrefAt + table[0].length;
  const object = (id, pattern) => {
    if (!Number.isInteger(id) || id < 1 || id >= count) return null;
    const at = Number(text(first + id * 20, first + id * 20 + 10));
    const m = pattern.exec(text(at, at + 260));
    return m ? { m, start: at + m[0].length } : null;
  };

  const catalog = object(1, /^1 0 obj\n<< \/Type \/Catalog \/Pages 2 0 R \/LessonShots (\d{1,6}) 0 R >>/);
  if (!catalog) fail();
  const dataId = Number(catalog.m[1]);
  const data = object(dataId, new RegExp(`^${dataId} 0 obj\\n<< /Type /LessonShotsData /Length (\\d{1,8}) >>\\nstream\\n`));
  if (!data) fail();
  const manifest = parseManifest(bytes.subarray(data.start, data.start + Number(data.m[1])));

  const getImage = (ref) => {
    if (!Number.isInteger(ref)) return null;
    const img = object(ref, new RegExp(`^${ref} 0 obj\\n<< /Type /XObject /Subtype /Image /Width \\d{1,5} /Height \\d{1,5} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length (\\d{1,9}) >>\\nstream\\n`));
    return img ? bytes.subarray(img.start, img.start + Number(img.m[1])) : null;
  };
  return { manifest, getImage };
}

async function readShot(entry, getImage) {
  if (!entry || typeof entry !== 'object') return null;
  const data = getImage(entry.image);
  if (!data || data.length > LIMITS.image) return null;
  if (data[0] !== 0xff || data[1] !== 0xd8 || data[2] !== 0xff) return null;
  const hash = await sha256(data);
  if (hash !== entry.sha256) return null;
  const blob = new Blob([data.slice()], { type: 'image/jpeg' });
  let w, h;
  try { const bmp = await createImageBitmap(blob); w = bmp.width; h = bmp.height; bmp.close(); } catch { return null; }
  if (!w || !h || w > LIMITS.side || h > LIMITS.side) return null;

  const videoId = typeof entry.videoId === 'string' && /^[\w-]{6,20}$/.test(entry.videoId) ? entry.videoId : '';
  const time = Number.isFinite(entry.time) && entry.time >= 0 && entry.time < 1e6 ? entry.time : 0;
  return {
    hash,
    data: {
      blob, w, h, time, videoId,
      url: videoId ? `https://www.youtube.com/watch?v=${videoId}` : '', // rebuilt, never taken from the file
      title: cleanText(entry.title, 300),
      note: cleanText(entry.note, 5000, true),
    },
  };
}

/** @returns {{series:{name, shots}[], count:number, skipped:number}} */
export async function readArchive(file) {
  if (file.size > LIMITS.file) fail('This file is too large to import (limit 300 MB).');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const magic = String.fromCharCode(...bytes.subarray(0, 5));
  const source = magic === '%PDF-' ? openPdf(bytes) : magic.startsWith('PK\u0003\u0004') ? openZip(bytes) : fail('Only PDF or ZIP files exported by Lesson Shots can be imported.');

  const series = [];
  let count = 0, skipped = 0;
  for (const s of source.manifest.series) {
    const shots = [];
    for (const entry of s.shots) {
      const shot = await readShot(entry, source.getImage);
      if (shot) shots.push(shot); else skipped++;
    }
    count += shots.length;
    if (shots.length) series.push({ name: cleanText(s.name, 80) || 'Imported', shots });
  }
  if (!count) fail('No valid screenshots were found in this file.');
  return { series, count, skipped };
}

/** Save parsed screenshots. mode 'new' creates series; 'current' merges into `currentId`. */
export async function saveImport(DB, parsed, { mode, position, currentId }) {
  const now = Date.now();
  if (mode === 'new') {
    const names = new Set((await DB.listSeries()).map((s) => s.name));
    let firstId = null, n = 0;
    for (const s of parsed.series) {
      let name = s.name;
      for (let i = 2; names.has(name); i++) name = `${s.name} (${i})`;
      names.add(name);
      const rec = await DB.addSeries(name);
      firstId ||= rec.id;
      for (let i = 0; i < s.shots.length; i++, n++) await DB.addShot({ ...s.shots[i].data, seriesId: rec.id, order: i, created: now + n });
    }
    return { seriesId: firstId, added: n, duplicates: 0 };
  }

  const existing = await DB.listShots(currentId);
  const seen = new Set();
  for (const s of existing) seen.add(await blobHash(s.blob));
  const all = parsed.series.flatMap((s) => s.shots);
  const fresh = all.filter((s) => !seen.has(s.hash));
  // 'before' keeps your own captures as the latest ones; 'after' puts the imported ones last.
  const oldest = existing.reduce((m, s) => Math.min(m, s.created), now);
  const base = position === 'before' ? oldest - fresh.length - 1 : now;
  const ids = [];
  for (let i = 0; i < fresh.length; i++) ids.push((await DB.addShot({ ...fresh[i].data, seriesId: currentId, created: base + i })).id);
  const old = existing.map((s) => s.id);
  if (ids.length) await DB.reorder(position === 'before' ? [...ids, ...old] : [...old, ...ids]);
  return { seriesId: currentId, added: ids.length, duplicates: all.length - fresh.length };
}
