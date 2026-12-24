import type { InterestTag, RoomCategory, RoomCapacity, UserProfile } from './types.ts';

export interface SeedRoomTemplate {
  id: string;
  code: string;
  name: string;
  description: string;
  category: RoomCategory;
  capacity: RoomCapacity;
  isPrivate: boolean;
  language: string;
  interests: InterestTag[];
  openMic: boolean;
  host: {
    userId: string;
    username: string;
    displayName: string;
    city: string;
    avatarSeed: string;
    avatarColor: string;
  };
  initialGuests: {
    userId: string;
    username: string;
    displayName: string;
    city: string;
    avatarSeed: string;
    avatarColor: string;
    speaking?: boolean;
  }[];
}

// Dummy NPC users & rooms intentionally removed — all users and rooms come from real connected accounts.
export const COMMUNITY_USERS: UserProfile[] = [];

export const SEED_ROOMS: SeedRoomTemplate[] = [];

// Dummy community events intentionally removed — events come from real-time server/worker data.
export const COMMUNITY_EVENTS: {
  id: string;
  title: string;
  schedule: string;
  host: string;
  participants: number;
  category: RoomCategory;
  gameId: string;
  tag: string;
}[] = [];

export const TESTIMONIALS = [
  {
    quote:
      'Geng kuliahku sekarang mencar di Jakarta, Jogja, sama Balikpapan. Tiap Jumat malam kami tetap nongkrong di Private Room TEMU sambil main Impostor Nusantara. Berasa balik ke angkringan kampus!',
    name: 'Rifqi & Bestie',
    city: 'Yogyakarta — Balikpapan',
    tag: 'LDR Friendship',
  },
  {
    quote:
      'Suka banget karena TEMU murni buat cari teman ngobrol & main game, bukan aplikasi dating. Komunitas Anime Corner-nya ramah banget!',
    name: 'Alya Putri',
    city: 'Surabaya',
    tag: 'Komunitas Anime',
  },
  {
    quote:
      'Ruang Produktif Pomodoro-nya ngebantu banget pas revisi skripsi, terus pas break langsung main Tangkap Cilok bareng biar otak seger lagi.',
    name: 'Dimas Arya',
    city: 'Malang',
    tag: 'Mahasiswa',
  },
];
