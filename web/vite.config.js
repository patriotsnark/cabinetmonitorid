import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import path from 'node:path';
// Modes: default = website served by the platform, static = plain files for GitHub Pages, preview = one self-contained page.
export default defineConfig(({ mode }) => ({
  base: mode === 'static' ? './' : '/',
  plugins: [react(), ...(mode === 'preview' ? [viteSingleFile()] : [])],
  resolve: { alias: { '@i18n': path.resolve(import.meta.dirname, '../shared/i18n'), '@brand': path.resolve(import.meta.dirname, '../shared/brand') } },
  define: {
    __PREVIEW__: JSON.stringify(mode === 'preview'), __STATIC__: JSON.stringify(mode === 'preview' || mode === 'static'),
    __REPO__: JSON.stringify(mode === 'static' && process.env.GITHUB_REPOSITORY ? `https://github.com/${process.env.GITHUB_REPOSITORY}` : ''),
  },
  server: { proxy: { '/api': 'http://localhost:8080' }, fs: { allow: ['..'] } },
  build: { outDir: { preview: 'dist-preview', static: 'dist-static' }[mode] ?? 'dist', chunkSizeWarningLimit: 900 },
}));
