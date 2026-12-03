/* Colour palettes, each with a light and a dark variant. Based on the published Nord, Catppuccin,
   Rosé Pine and Flexoki palettes (a few tints/borders are blended to keep contrast). */
import { useEffect, useState } from 'react';
import { api } from './env.js';

// [paper, surface, ink, muted, line, brand, brand-soft, danger, on-brand, on-danger]
export const PALETTES = {
  nord: {
    name: 'Nord',
    light: ['#eceff4', '#ffffff', '#2e3440', '#4c566a', '#d8dee9', '#5e81ac', '#dfe7f1', '#bf616a', '#ffffff', '#ffffff'],
    dark: ['#2e3440', '#3b4252', '#eceff4', '#b4bccd', '#4c566a', '#88c0d0', '#434c5e', '#e0858d', '#2e3440', '#2e3440'],
  },
  catppuccin: {
    name: 'Catppuccin Teal',
    light: ['#eff1f5', '#ffffff', '#4c4f69', '#6c6f85', '#ccd0da', '#179299', '#d9eef0', '#d20f39', '#ffffff', '#ffffff'],
    dark: ['#1e1e2e', '#313244', '#cdd6f4', '#a6adc8', '#45475a', '#94e2d5', '#2c4048', '#f38ba8', '#1e1e2e', '#1e1e2e'],
  },
  rosepine: {
    name: 'Rosé Pine',
    light: ['#faf4ed', '#fffaf3', '#575279', '#797593', '#dfdad9', '#286983', '#e2ecec', '#b4637a', '#ffffff', '#ffffff'],
    dark: ['#191724', '#1f1d2e', '#e0def4', '#908caa', '#403d52', '#9ccfd8', '#26313f', '#eb6f92', '#191724', '#191724'],
  },
  flexoki: {
    name: 'Flexoki',
    light: ['#fffcf0', '#f2f0e5', '#100f0f', '#6f6e69', '#e6e4d9', '#24837b', '#ddf1e4', '#af3029', '#fffcf0', '#fffcf0'],
    dark: ['#100f0f', '#1c1b1a', '#cecdc3', '#878580', '#282726', '#3aa99f', '#122f2c', '#d14d41', '#100f0f', '#100f0f'],
  },
};
const VARS = ['paper', 'surface', 'ink', 'muted', 'line', 'brand', 'brand-soft', 'danger', 'on-brand', 'on-danger'];
export const DEFAULT_THEME = { palette: 'nord', mode: 'system' };

const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)');

export function applyTheme({ palette, mode }) {
  const p = PALETTES[palette] || PALETTES[DEFAULT_THEME.palette];
  const resolved = mode === 'light' || mode === 'dark' ? mode : darkQuery().matches ? 'dark' : 'light';
  const root = document.documentElement;
  p[resolved].forEach((v, i) => root.style.setProperty(`--${VARS[i]}`, v));
  root.style.colorScheme = resolved; // native selects and scrollbars follow
  root.dataset.theme = resolved;
}

/** Loads, applies and saves the theme; follows the browser while mode is "system". */
export function useTheme() {
  const [theme, setTheme] = useState(null);
  useEffect(() => {
    api.storage.local.get('theme').then((r) => setTheme({ ...DEFAULT_THEME, ...r.theme }));
  }, []);
  useEffect(() => {
    if (!theme) return;
    applyTheme(theme);
    const mq = darkQuery();
    const onChange = () => applyTheme(theme);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [theme]);
  const update = (patch) => {
    const next = { ...theme, ...patch };
    setTheme(next);
    api.storage.local.set({ theme: next });
  };
  return [theme || DEFAULT_THEME, update];
}
