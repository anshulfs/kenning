import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createApi } from './routes.js';
import { aiMode } from './ai.js';
import { BRAND } from '../src/shared.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const DATA = path.join(root, 'data', 'db.json');
const PORT = Number(process.env.PORT || 5173);

const handle = createApi({
  load: () => (fs.existsSync(DATA) ? JSON.parse(fs.readFileSync(DATA, 'utf8')) : null),
  save: (db) => {
    fs.mkdirSync(path.dirname(DATA), { recursive: true });
    fs.writeFileSync(DATA, JSON.stringify(db, null, 2));
  },
});

const app = express();
app.use('/api', express.json({ limit: '2mb' }), async (req, res) => {
  const out = await handle(req.method, req.path, req.body);
  res.status(out.status).json(out.body);
});

// ------------------------------------------------------------------ frontend
const server = http.createServer(app);
if (process.env.NODE_ENV === 'production' && fs.existsSync(path.join(root, 'dist'))) {
  app.use(express.static(path.join(root, 'dist')));
  app.get('*', (req, res) => res.sendFile(path.join(root, 'dist', 'index.html')));
} else {
  const { createServer } = await import('vite');
  const vite = await createServer({ root, server: { middlewareMode: true, hmr: false }, appType: 'spa' });
  app.use(vite.middlewares);
}

server.listen(PORT, () => {
  console.log(`${BRAND} running at http://localhost:${PORT}  (AI: ${aiMode() === 'live' ? 'Claude' : 'built-in demo engine — set ANTHROPIC_API_KEY for live Claude'})`);
});
