/* Dependency-free PDF export. One screenshot per page; header/note text is rendered via canvas
   (so any language, incl. Arabic/RTL, works). Global `PDFExport`. */
const PDFExport = (() => {
  const enc = new TextEncoder();
  const SCALE = 3; // canvas px per PDF point for text blocks

  const fmtTime = (s) => {
    s = Math.max(0, Math.floor(s || 0));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    const p = (n) => String(n).padStart(2, '0');
    return h ? `${h}:${p(m)}:${p(sec)}` : `${m}:${p(sec)}`;
  };

  const canvasToBytes = (canvas) => new Promise((res) =>
    canvas.toBlob(async (b) => res(new Uint8Array(await b.arrayBuffer())), 'image/jpeg', 0.92));

  const isRTL = (t) => /[֐-ࣿיִ-﷿ﹰ-﻿]/.test((t.match(/\p{L}/u) || [''])[0]);

  /* Render wrapped text to a JPEG block. */
  async function textBlock(text, widthPt, fontPt, color, maxLines, bold) {
    const font = `${bold ? '600 ' : ''}${fontPt * SCALE}px "Segoe UI", system-ui, Arial, sans-serif`;
    const measure = document.createElement('canvas').getContext('2d');
    measure.font = font;
    const maxW = widthPt * SCALE;
    const lines = [];
    for (const para of String(text).split(/\r?\n/)) {
      let line = '';
      for (const word of para.split(/\s+/)) {
        const test = line ? line + ' ' + word : word;
        if (measure.measureText(test).width <= maxW || !line) line = test;
        else { lines.push(line); line = word; }
      }
      lines.push(line);
    }
    let out = lines;
    if (lines.length > maxLines) {
      out = lines.slice(0, maxLines);
      let last = out[maxLines - 1];
      while (last.length > 1 && measure.measureText(last + '…').width > maxW) last = last.slice(0, -1);
      out[maxLines - 1] = last + '…';
    }
    // Truncate any single over-long line (e.g. header)
    out = out.map((l) => {
      if (measure.measureText(l).width <= maxW) return l;
      while (l.length > 1 && measure.measureText(l + '…').width > maxW) l = l.slice(0, -1);
      return l + '…';
    });
    const lh = fontPt * 1.4 * SCALE;
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(maxW);
    canvas.height = Math.ceil(lh * out.length + fontPt * 0.3 * SCALE);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.textBaseline = 'top';
    out.forEach((l, i) => {
      const rtl = isRTL(l);
      ctx.direction = rtl ? 'rtl' : 'ltr';
      ctx.textAlign = rtl ? 'right' : 'left';
      ctx.fillText(l, rtl ? canvas.width : 0, i * lh + fontPt * 0.1 * SCALE);
    });
    return { bytes: await canvasToBytes(canvas), pxW: canvas.width, pxH: canvas.height, wPt: canvas.width / SCALE, hPt: canvas.height / SCALE };
  }

  /* Low-level PDF writer. page = {w, h, images:[{bytes,pxW,pxH,x,y,w,h,shot?}], links:[{x,y,w,h,uri}]} (y from top)
     `manifest` (optional) is embedded so the file can be imported back; see src/lib/archive.js. */
  function writePdf(pages, manifest) {
    const objs = []; // objs[id] = array of Uint8Array|string
    let next = 3;
    const kids = [];
    const str = (s) => enc.encode(s);
    const shotIds = []; // object numbers of the screenshot images, in page order
    const esc = (s) => s.replace(/[\\()]/g, '\\$&');

    for (const pg of pages) {
      const pageId = next++, contentId = next++;
      const imgIds = pg.images.map(() => next++);
      const annotIds = pg.links.map(() => next++);
      kids.push(pageId);
      pg.images.forEach((im, i) => { if (im.shot) shotIds.push(imgIds[i]); });

      pg.images.forEach((im, i) => {
        objs[imgIds[i]] = [
          `<< /Type /XObject /Subtype /Image /Width ${im.pxW} /Height ${im.pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.bytes.length} >>\nstream\n`,
          im.bytes, '\nendstream',
        ];
      });
      const content = pg.images.map((im, i) =>
        `q ${im.w.toFixed(2)} 0 0 ${im.h.toFixed(2)} ${im.x.toFixed(2)} ${(pg.h - im.y - im.h).toFixed(2)} cm /Im${i} Do Q\n`).join('');
      objs[contentId] = [`<< /Length ${content.length} >>\nstream\n${content}endstream`];
      pg.links.forEach((l, i) => {
        const y2 = pg.h - l.y;
        objs[annotIds[i]] = [`<< /Type /Annot /Subtype /Link /Rect [${l.x.toFixed(2)} ${(y2 - l.h).toFixed(2)} ${(l.x + l.w).toFixed(2)} ${y2.toFixed(2)}] /Border [0 0 0] /A << /S /URI /URI (${esc(l.uri)}) >> >>`];
      });
      const xo = pg.images.map((_, i) => `/Im${i} ${imgIds[i]} 0 R`).join(' ');
      objs[pageId] = [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pg.w.toFixed(2)} ${pg.h.toFixed(2)}] /Resources << /XObject << ${xo} >> >> /Contents ${contentId} 0 R${annotIds.length ? ` /Annots [${annotIds.map((a) => a + ' 0 R').join(' ')}]` : ''} >>`];
    }
    let catalogExtra = '';
    if (manifest) {
      let k = 0;
      manifest.series.forEach((s) => s.shots.forEach((x) => { x.image = shotIds[k++]; }));
      const json = str(JSON.stringify(manifest));
      objs[next] = [`<< /Type /LessonShotsData /Length ${json.length} >>\nstream\n`, json, '\nendstream'];
      catalogExtra = ` /LessonShots ${next++} 0 R`;
    }
    objs[1] = [`<< /Type /Catalog /Pages 2 0 R${catalogExtra} >>`];
    objs[2] = [`<< /Type /Pages /Kids [${kids.map((k) => k + ' 0 R').join(' ')}] /Count ${kids.length} >>`];

    const chunks = [new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a])];
    let offset = chunks[0].length;
    const push = (d) => { const u = typeof d === 'string' ? str(d) : d; chunks.push(u); offset += u.length; };
    const offsets = [];
    for (let id = 1; id < next; id++) {
      offsets[id] = offset;
      push(`${id} 0 obj\n`);
      objs[id].forEach(push);
      push('\nendobj\n');
    }
    const xref = offset;
    let x = `xref\n0 ${next}\n0000000000 65535 f \n`;
    for (let id = 1; id < next; id++) x += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
    x += `trailer\n<< /Size ${next} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    push(x);
    return new Blob(chunks, { type: 'application/pdf' });
  }

  /* groups: [{name, shots:[...]}]; opts: {notes, timestamps, manifest} */
  async function build(groups, opts, onProgress) {
    const A4L = { w: 841.89, h: 595.28 }, M = 28;
    const total = groups.reduce((n, g) => n + g.shots.length, 0);
    const pages = [];
    let done = 0;

    for (const g of groups) {
      for (const s of g.shots) {
        onProgress && onProgress(done, total);
        const portrait = s.h > s.w * 1.1;
        const PW = portrait ? A4L.h : A4L.w, PH = portrait ? A4L.w : A4L.h;
        const availW = PW - 2 * M;
        const page = { w: PW, h: PH, images: [], links: [] };

        const headParts = [g.name, s.title];
        if (opts.timestamps) headParts.push(fmtTime(s.time));
        const head = await textBlock(headParts.filter(Boolean).join('   ·   '), availW, 10.5, '#555555', 1, false);
        page.images.push({ ...head, x: M, y: M - 6, w: head.wPt, h: head.hPt });
        if (opts.timestamps && s.videoId) {
          page.links.push({ x: M, y: M - 6, w: head.wPt, h: head.hPt, uri: `https://www.youtube.com/watch?v=${encodeURIComponent(s.videoId)}&t=${Math.floor(s.time || 0)}s` });
        }
        let top = M - 6 + head.hPt + 6, bottom = PH - M;

        if (opts.notes && s.note && s.note.trim()) {
          const note = await textBlock(s.note.trim(), availW, 12, '#111111', 7, false);
          page.images.push({ ...note, x: M, y: bottom - note.hPt, w: note.wPt, h: note.hPt });
          bottom -= note.hPt + 8;
        }
        const bytes = new Uint8Array(await s.blob.arrayBuffer());
        const sc = Math.min(availW / s.w, (bottom - top) / s.h);
        const w = s.w * sc, h = s.h * sc;
        page.images.push({ shot: true, bytes, pxW: s.w, pxH: s.h, x: M + (availW - w) / 2, y: top + ((bottom - top) - h) / 2, w, h });
        pages.push(page);
        done++;
      }
    }
    onProgress && onProgress(total, total);
    return writePdf(pages, opts.manifest);
  }

  return { build, fmtTime };
})();
