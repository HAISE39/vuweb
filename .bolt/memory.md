# Project memory

## Product intent & audience

- **VELLIX** — web control panel untuk bot musik IMVU (bot di-host di Pterodactyl milik pemilik). Situs menjadi pusat data buyer/room/playlist; bot membaca dari tabel Supabase yang sudah disiapkan.
- Audiens: buyer (mengelola room & playlist) dan admin tunggal (pemilik) yang menyetujui buyer.
- Alur buyer: login Google → verifikasi 1 ID IMVU (satu akun Google = satu ID IMVU, unik) → sesi tunggu ("Menunggu konfirmasi") → dashboard.
- Fitur yang dipasarkan: `!play`, stream tanpa putus, playlist per room, AI "Ken", hingga 5 room per buyer, command list, onboarding 3 langkah.

## Brand personality & voice

- Copy UI berbahasa Indonesia, nada teknikal-familiar (mis. "Masuk dengan Google", "Menunggu konfirmasi").
- Identitas dark-tech neon; ikon dari lucide-react.

## Visual design & UX direction

- Dark theme dengan aksen hijau teknikal/neon; mobile-first dan responsif (Android target utama pengujian), kini dipoles juga untuk desktop.
- Latar gelap neon: hitam pekat dengan glow hijau ambient dari sudut-sudut halaman, tekstur garis halus di hero, glow pada judul utama dan angka statistik.
- Kartu: bayangan dalam + border hijau menyala saat hover/touch; tombol utama gradasi hijau dengan glow; input menyala saat difokus.
- Landing: hero "hidup", animasi equalizer di kartu demo chat, bar "now playing" dengan progress, strip statistik (5 room / 300 lagu / 24/7), animasi masuk bertahap, CTA login Google.
- Login pakai logo Google resmi (SVG) di tombol putih khas Google — di header, hero, menu mobile, dan bawah halaman; hindari tombol login polos tanpa logo.
- Desktop: kartu demo chat sejajar di samping teks hero (bukan di bawah), manfaatkan lebar layar.
- Mobile: menu hamburger, hero responsif, tombol full-width dan tinggi, jarak diatur ulang; hindari baris aksi kartu room yang tumpang tindih di layar sempit.
- Dashboard buyer: sapaan personal, daftar room (maks 5), tambah/hapus room, salin link stream, toggle ON/OFF playlist, tambah/hapus lagu, timeline aktivitas.
- Ikon non-standar tidak ada di lucide-react (mis. `Rooms` → `DoorOpen`).

## Decisions, constraints & rationale

- Stack: Vite + React, Tailwind, react-router, Supabase (auth + DB). Path alias `@/` → `src/`.
- Auth: Google OAuth via Supabase. Kredensial OAuth diisi pemilik di Supabase dashboard → Authentication → Providers; redirect URI domain deploy (Vercel) didaftarkan di Google Cloud Console. Tidak ada kredensial disimpan di repo/kode.
- Admin dibatasi ke satu email pemilik; penolakan email non-admin di level database (RLS), bukan hanya UI.
- Admin panel tersembunyi di rute `/adm` — tanpa tautan; pengunjung biasa melihat 404.
- Verifikasi ID IMVU unik per akun Google, dicek agar tidak dipakai dobel.
- Keputusan admin (setujui/tolak, tolak bisa dengan alasan) tercatat di log aktivitas yang tampil di dashboard buyer.
- Bot Pterodactyl tidak diubah; integrasi lewat tabel Supabase.
- Deployment: repo GitHub `vewell`/`veweb` — pemilik sudah menghubungkan dan push via antarmuka Bolt; deploy via Vercel yang menarik dari GitHub.

## Open questions & assumptions

- Asumsi: satu admin (pemilik) saja; limit 5 room per buyer adalah aturan final.
- Bentuk final sinkronisasi bot ↔ Supabase (polling vs realtime) belum jelas — wiring bot menyusul.
- Penanganan buyer yang ditolak/banding (re-apply) belum didefinisikan.
- Domain produksi belum dikonfirmasi; status final koneksi Vercel perlu dipastikan oleh pemilik.