# TEMU — Social Gaming & Voice Hangout Platform Indonesia

> **Teman Jauh, Serasa Dekat.**  
> *Temu Teman. Temu Cerita. Temu Serunya.*

TEMU adalah platform social gaming & voice hangout Indonesia (bukan aplikasi dating) yang menggabungkan **Voice Rooms (LiveKit WebRTC + Socket.IO)**, **30 Game Interaktif**, **Social Discovery Nusantara**, **Friend System & Direct Messages**, serta **Keamanan & Moderasi Komunitas**.

## Menjalankan Proyek

```bash
npm install
npm run dev
```

- Frontend (Vite + React + Tailwind CSS): `http://localhost:5173`
- Realtime Server (Express + Socket.IO + LiveKit Token API): `http://localhost:3001`
- Self-Check Server Otoritatif: `npm run check`
- Production Build: `npm run build`

## Fitur yang Langsung Berfungsi vs Memerlukan Setup Kredensial

### Langsung Berfungsi Tanpa Kredensial Eksternal
- **Landing Page & Desain Editorial Nusantara** (Cream `#FFF7E8`, Terracotta `#C96B45`, Forest Green `#264A3D`, Warm Yellow `#F4C66A`, Soft Pink `#F3C7C7`, Ink `#24231F`, Plus Jakarta Sans, ilustrasi peta Nusantara & avatar kustom).
- **Mode Lokal / Instant Session** dengan verifikasi usia 13+ dan Pedoman Komunitas.
- **Voice Room Lobby & Manajemen Room Realtime (Socket.IO)**: buat Public/Private Room (kapasitas 4/8/12/20), validasi kode Private Room di server, filter kategori/minat/bahasa/jumlah peserta, obrolan teks anti-spam/rate-limited, Angkat Tangan, Minta Izin Bicara, Listen-Only, Host/Co-Host moderation (Mute, Kick, Ban, Promote Co-Host), host migration, dan izin mikrofon eksplisit lokal.
- **30 Game Interaktif** (seluruh 30 game dapat dimainkan!) + **Authoritative Multiplayer Server (Socket.IO)** untuk *Impostor Nusantara*, *Gambar & Tebak* (live canvas), *Quiz Nusantara*, *Balap Kelereng*, *Suit Online*, dan sesi multiplayer berkode.
- **Social Discovery (Explore), Friends, Direct Messages, Room Invite, Report, Block, Privacy Settings, dan Hapus Akun**.

### Memerlukan Konfigurasi `.env` / Backend Cloud
Salin `.env.example` menjadi `.env`:
1. **LiveKit WebRTC Voice SFU** (`LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` — khusus server, tidak pernah diekspos ke frontend): mengaktifkan transmisi suara WebRTC multi-peserta & Active Speaker Detection secara penuh. Saat belum diisi, UI secara transparan menandai layanan voice sebagai memerlukan konfigurasi.
2. **Supabase Auth & PostgreSQL** (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`): mengaktifkan Email/Google OAuth dan penyimpanan permanen menggunakan skema RLS pada `supabase/migrations/001_temu_schema.sql` serta Edge Function `supabase/functions/livekit-token/index.ts`.
