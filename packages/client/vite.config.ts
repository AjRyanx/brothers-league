import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
// JSX is turned into plain calls by Vite itself, so no extra plugin is needed
export default defineConfig({ base: '/', build: { rollupOptions: { input: ['index.html', 'celebrations.html', 'players.html', 'weather.html', 'referee.html', 'picture.html'].map((f) => fileURLToPath(new URL(f, import.meta.url))) }, outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 1200, target: 'es2023' }, server: { port: 4311, proxy: { '/music': 'http://127.0.0.1:4310', '^/play(\\?|$)': { target: 'ws://127.0.0.1:4310', ws: true } } } });
