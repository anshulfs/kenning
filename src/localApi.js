// Browser-only backend for the static demo (GitHub Pages). Runs the same routes as the
// Node server, with each visitor's data kept in their own browser.
import { createApi } from '../server/routes.js';

const KEY = 'kenning-demo-v1';

export const handle = createApi({
  load: () => {
    try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
  },
  save: (db) => {
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* storage full or blocked: keep going in memory */ }
  },
});
