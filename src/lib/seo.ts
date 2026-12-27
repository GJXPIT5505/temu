import type { AppRoute } from '../context/TemuContext';
import { getGameMeta } from '../../shared/gamesCatalog';
import type { GameId } from '../../shared/types';

const ROUTE_SEO: Record<AppRoute, { title: string; description: string }> = {
  landing: {
    title: 'TEMU — Teman Jauh, Serasa Dekat. | Social Gaming & Voice Hangout Indonesia',
    description:
      'Ngobrol bareng di Voice Room, main 30 game party multiplayer seperti Impostor Nusantara & Tangkap Cilok, dan temukan teman baru dari seluruh Indonesia.',
  },
  home: {
    title: 'Beranda — TEMU Nusantara Hangout',
    description: 'Dashboard tongkrongan virtual TEMU: gabung voice room aktif, main game cepat, dan lihat teman online.',
  },
  games: {
    title: '30 Game Mabar & Party Indonesia — TEMU Games',
    description:
      'Mainkan 30 game interaktif Indonesia langsung di browser: Impostor Nusantara, Gambar & Tebak, Tangkap Cilok, Balap Kelereng, Quiz Nusantara, dan lainnya.',
  },
  photobooth: {
    title: 'TemuKuy Photobooth — Foto Strip Solo, Couple & Group Online',
    description:
      'Capture Your Moments with TemuKuy! Ambil foto strip bareng teman, pasangan, atau grup secara realtime dengan 10 template original, photo editor, dan download HD.',
  },
  rooms: {
    title: 'Voice Rooms & Open Mic Nusantara — TEMU',
    description:
      'Masuk ke public atau private voice room bertema Angkringan Malam, Mabar Santuy, Anime Corner, hingga Ruang Produktif Pomodoro.',
  },
  explore: {
    title: 'Explore Nusantara & Temukan Teman — TEMU',
    description: 'Cari teman sepemikiran berdasarkan minat dan kota asal dari seluruh Indonesia — bukan aplikasi dating.',
  },
  friends: {
    title: 'Daftar Teman & Direct Messages — TEMU',
    description: 'Ngobrol santai bersama bestie, terima permintaan teman, dan kirim undangan langsung ke Voice Room.',
  },
  profile: {
    title: 'Profil & Pengaturan Privasi — TEMU',
    description: 'Atur avatar, minat, visibilitas profil, statistik game, dan keamanan akun TEMU milikmu.',
  },
  admin: {
    title: 'Panel Pengelola & Moderasi Keamanan — TEMU',
    description: 'Dashboard moderasi laporan pengguna dan pengawasan keamanan komunitas TEMU.',
  },
};

export function updatePageSeo(route: AppRoute, activeGameId?: GameId | null) {
  if (typeof document === 'undefined') return;

  let { title, description } = ROUTE_SEO[route] ?? ROUTE_SEO.landing;

  if (route === 'games' && activeGameId) {
    const meta = getGameMeta(activeGameId);
    if (meta) {
      title = `Main ${meta.title} Online — TEMU Games Indonesia`;
      description = `${meta.tagline} ${meta.description}`;
    }
  }

  document.title = title;
  const descEl = document.querySelector('meta[name="description"]');
  if (descEl) descEl.setAttribute('content', description);
}
