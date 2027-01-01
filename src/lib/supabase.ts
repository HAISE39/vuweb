import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

if (!url || !anonKey) {
  // Surface a clear failure instead of silently breaking every query later.
  console.error('Supabase configuration missing. Check VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY.');
}

export const supabase = createClient(url || 'http://localhost:54321', anonKey || 'missing', {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export const ADMIN_EMAIL = 'aurcusojapan@gmail.com';
export const MAX_ROOMS = 5;

// Panel bot yang melayani pembeli. Default panel 1. Ganti lewat env Vercel
// VITE_STREAM_BASE_URL bila pembeli diarahkan ke panel 2 (https://lleaah.vellixao.my.id).
export const STREAM_BASE_URL =
  ((import.meta.env.VITE_STREAM_BASE_URL as string | undefined) || 'https://stream.vellixao.my.id').replace(/\/+$/, '');

// Link stream bot: https://<domain-bot>/<imvu_room_id>.mp3
export function buildStreamUrl(imvuRoomId: string) {
  return `${STREAM_BASE_URL}/${imvuRoomId.trim()}.mp3`;
}
