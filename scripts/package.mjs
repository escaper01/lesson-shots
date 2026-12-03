// Packages dist/ into per-browser archives in release/:
//   lesson-shots-chromium-<v>.zip  (Chrome, Brave, Edge, Opera)  -> unzip + "Load unpacked"
//   lesson-shots-firefox-<v>.xpi   (Firefox 121+)                -> unsigned, see README
import fs from 'node:fs';
import path from 'node:path';
import { zipSync } from 'fflate';

const root = path.resolve(import.meta.dirname, '..');
const dist = path.join(root, 'dist');
const out = path.join(root, 'release');
const manifest = JSON.parse(fs.readFileSync(path.join(dist, 'manifest.json'), 'utf8'));
const version = manifest.version;

function walk(dir, base = '') {
  const files = {};
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${e.name}` : e.name;
    if (e.isDirectory()) Object.assign(files, walk(path.join(dir, e.name), rel));
    else files[rel] = new Uint8Array(fs.readFileSync(path.join(dir, e.name)));
  }
  return files;
}

function build(name, transform) {
  const files = walk(dist);
  const m = structuredClone(manifest);
  transform(m);
  files['manifest.json'] = new TextEncoder().encode(JSON.stringify(m, null, 2));
  const zipped = zipSync(files, { level: 9 });
  const file = path.join(out, name);
  fs.writeFileSync(file, zipped);
  console.log(`${name}  ${(zipped.length / 1024).toFixed(0)} KB  (${Object.keys(files).length} files)`);
}

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

build(`lesson-shots-chromium-${version}.zip`, (m) => {
  delete m.sidebar_action;                       // Firefox-only
  delete m.browser_specific_settings;
  delete m.background.scripts;                   // Chromium uses the service worker
});

build(`lesson-shots-firefox-${version}.xpi`, (m) => {
  delete m.side_panel;                           // Chromium-only
  m.permissions = m.permissions.filter((p) => p !== 'sidePanel');
  delete m.background.service_worker;            // Firefox uses background scripts
});
