import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { SITE_URL } from './lib/supabase';

// Sesi login Supabase disimpan per alamat web (origin). Kalau user membuka
// alamat lain (mis. www.web.vellixao.my.id atau domain vercel lama), sesinya
// tidak terbaca dan user disuruh login lagi. Arahkan semua ke domain utama.
const host = window.location.hostname;
const isLocal = /^(localhost|127\.0\.0\.1)$/.test(host);
const canonicalHost = new URL(SITE_URL).hostname;

if (!isLocal && host !== canonicalHost) {
  window.location.replace(`${SITE_URL}${window.location.pathname}${window.location.search}${window.location.hash}`);
} else {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}
