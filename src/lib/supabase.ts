import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

if (!url || !anonKey) {
  // Surface a clear failure instead of silently breaking every query later.
  console.error('Supabase configuration missing. Check VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY.');
}

export const supabase = createClient(url || 'http://localhost:54321', anonKey || 'missing', {
  auth: {
    // Sesi disimpan di localStorage browser supaya tetap masuk walau tab ditutup.
    storage: window.localStorage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    flowType: 'pkce',
  },
});

// Domain utama web control. Dipakai untuk redirect login Google supaya
// tidak pernah kembali ke domain lama (vuweb-five.vercel.app).
export const SITE_URL = 'https://web.vellixao.my.id';

export function authRedirectUrl(path = '/app') {
  const isLocal = /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname);
  const origin = isLocal ? window.location.origin : SITE_URL;
  return `${origin}${path}`;
}

export const ADMIN_EMAIL = 'aurcusojapan@gmail.com';
export const MAX_ROOMS = 5;

// Alamat tiap panel bot. Admin memilih panel per buyer di halaman /adm.
export const PANEL_BASE_URLS: Record<'panel1' | 'panel2', string> = {
  panel1: ((import.meta.env.VITE_STREAM_BASE_URL as string | undefined) || 'https://stream.vellixao.my.id').replace(/\/+$/, ''),
  panel2: 'https://lleaah.vellixao.my.id',
};

export const PANEL_LABELS: Record<'panel1' | 'panel2', string> = {
  panel1: 'Panel 1 (stream.vellixao.my.id)',
  panel2: 'Panel 2 (lleaah.vellixao.my.id)',
};

// Link stream bot: https://<domain-panel>/<imvu_room_id>.mp3
export function buildStreamUrl(imvuRoomId: string, panel: 'panel1' | 'panel2' = 'panel1') {
  return `${PANEL_BASE_URLS[panel] ?? PANEL_BASE_URLS.panel1}/${imvuRoomId.trim()}.mp3`;
}

// Subdomain link custom (!cl). Sama dengan bot: <nama>.vellixao.my.id
export const CUSTOM_LINK_DOMAIN = 'vellixao.my.id';
export const CUSTOM_NAME_RE = /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/;
export const CUSTOM_NAME_RESERVED = ['stream', 'www', 'web', 'api', 'admin', 'mail'];

export function buildCustomLinkUrl(name: string, imvuRoomId?: string | null) {
  const path = imvuRoomId ? `/${imvuRoomId.trim()}.mp3` : '/stream';
  return `https://${name}.${CUSTOM_LINK_DOMAIN}${path}`;
}
