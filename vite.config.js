import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { chatApi } from './server/chat-api.js';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));

// `--mode artifact` builds the chat as one self-contained HTML file (dist-artifact/), for
// publishing as a claude.ai artifact, where it asks Claude through claude.use('sample').
export default defineConfig(({ mode }) => {
  const artifact = mode.startsWith('artifact');
  return {
  // chatApi reads ANTHROPIC_API_KEY from .env.local on the server only (no VITE_ prefix, never bundled)
  plugins: [react(), tailwindcss(), chatApi(loadEnv(mode, process.cwd(), '')), artifact && viteSingleFile()].filter(Boolean),
  resolve: {
    // Direct path into the Bytes snapshot, for component files the package's exports map doesn't list.
    alias: [
      { find: '@bytes', replacement: here('./vendor/bytes-react') },
      // the bare package root drags in Next.js; see src/renderer/bytes-shim.js
      { find: /^@repo\/bytes-react$/, replacement: here('./src/renderer/bytes-shim.js') },
      // the Cloud dashboard charts' own `@/…` imports (vendor/cloud keeps the app's layout)
      { find: /^@\//, replacement: here('./vendor/cloud') + '/' },
      // theme comes from data-lk-theme, not a next-themes provider
      { find: /^next-themes$/, replacement: here('./src/renderer/next-themes-shim.js') },
      // the Cloud dashboard's Frame lazy-loads its debug popover through next/dynamic
      { find: /^next\/dynamic$/, replacement: here('./src/renderer/next-dynamic-shim.js') },
    ],
  },
  define: { 'process.env.NODE_ENV': JSON.stringify(mode === 'development' ? 'development' : 'production') },
  build: {
    outDir: artifact ? 'dist-artifact' : 'dist',
    assetsInlineLimit: artifact ? Infinity : 4096,
  },
  server: { port: 5199 },
  };
});
