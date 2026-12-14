import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'url';

// `vite build --mode static` makes a self-contained site for GitHub Pages:
// the API runs in the browser (src/localApi.js) on the built-in demo engine.
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  base: mode === 'static' ? './' : '/',
  resolve: { alias: { '@anthropic-ai/sdk': fileURLToPath(new URL('./src/sdk-stub.js', import.meta.url)) } },
  define: {
    'process.env.DISCERN_MOCK': JSON.stringify('1'),
    'process.env.ANTHROPIC_API_KEY': JSON.stringify(''),
    'process.env.DISCERN_MODEL': JSON.stringify(''),
    'process.env.DISCERN_API_BASE_URL': JSON.stringify(''),
  },
}));
