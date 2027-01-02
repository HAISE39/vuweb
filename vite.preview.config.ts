import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

/**
 * Dev-only config untuk preview desain tanpa Supabase.
 * Semua modul data (@/lib/supabase, @/lib/auth, @/lib/imvuMedia) dipetakan
 * ke versi mock di src/preview — kode aplikasi asli tidak diubah.
 *
 * Jalankan: npm run dev:preview  →  buka /, /app, /adm, /onboard, /waiting
 */
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'vellix-preview-entry',
      transformIndexHtml(html) {
        return html
          .replace('/src/main.tsx', '/src/preview/main.tsx')
          .replace('VELLIXAO — Sewa Bot IMVU | Mudah • Aman • Terpercaya', 'VELLIXAO — Design Preview (data contoh)');
      },
    },
  ],
  resolve: {
    alias: [
      { find: '@/lib/supabase', replacement: fileURLToPath(new URL('./src/preview/supabase.mock.ts', import.meta.url)) },
      { find: '@/lib/auth', replacement: fileURLToPath(new URL('./src/preview/auth.mock.tsx', import.meta.url)) },
      { find: '@/lib/imvuMedia', replacement: fileURLToPath(new URL('./src/preview/imvuMedia.mock.ts', import.meta.url)) },
      { find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) },
    ],
  },
  server: {
    host: '0.0.0.0',
    port: 5174,
    strictPort: true,
    allowedHosts: true,
  },
});
