import { defineConfig } from 'vite';
// JSX is turned into plain calls by Vite itself, so no extra plugin is needed
export default defineConfig({ base: '/', build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 1200, target: 'es2023' }, server: { port: 4311, proxy: { '/play': { target: 'ws://127.0.0.1:4310', ws: true } } } });
