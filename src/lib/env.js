// Cross-browser handles. DB and PDFExport come from the classic scripts in sidepanel.html.
export const api = globalThis.browser ?? chrome;
// Top-level `const` in a classic script is a global lexical binding (not a window property),
// so reference it by bare name.
/* global DB, PDFExport */
const _DB = DB;
const _PDF = PDFExport;
export { _DB as DB, _PDF as PDFExport };
export const channel = new BroadcastChannel('lesson-shots');

const base = 'inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm transition-colors';
export const btn = `${base} border border-line bg-surface text-ink hover:border-brand hover:text-brand`;
export const btnPrimary = `${base} bg-brand font-semibold text-on-brand hover:opacity-90`;
export const btnDanger = `${base} border border-line bg-surface text-danger hover:border-danger`;
export const btnDangerSolid = `${base} bg-danger font-semibold text-on-danger hover:opacity-90`;
export const field =
  'rounded-lg border border-line bg-surface px-2 py-1.5 text-sm text-ink focus:border-brand focus:outline-none';
export const ICON = 16;
