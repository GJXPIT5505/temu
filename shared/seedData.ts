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

export const COMMUNITY_USERS: UserProfile[] = [
  {
    id: 'usr-nadia',
    username: 'nadia_senja',
    displayName: 'Nadia Kartika',
    city: 'Yogyakarta',
    bio: 'Anak angkringan Tugu yang doyan Quiz Nusantara & ngobrol film indie.',
    avatarSeed: 'nadia',
    avatarColor: '#C96B45',
    interests: ['Film', 'Musik', 'Random Talk', 'Kuliah'],
    online: true,
    visibility: 'public',
    ageVerified13Plus: true,
    stats: { gamesPlayed: 42, gamesWon: 19, roomsHosted: 14, voiceMinutes: 860 },
    roomHistory: [],
  },
  {
    id: 'usr-bagas',
    username: 'bagas_mabar',
    displayName: 'Bagas Pratama',
    city: 'Bandung',
    bio: 'Tim bubur gak diaduk. Spesialis Impostor Nusantara & Balap Kelereng.',
    avatarSeed: 'bagas',
    avatarColor: '#264A3D',
    interests: ['Gaming', 'Meme', 'Teknologi', 'Random Talk'],
    online: true,
    visibility: 'public',
    ageVerified13Plus: true,
    stats: { gamesPlayed: 78, gamesWon: 35, roomsHosted: 9, voiceMinutes: 1240 },
    roomHistory: [],
  },
  {
    id: 'usr-chika',
    username: 'chika_kawaii',
    displayName: 'Chika Ramadhani',
    city: 'Surabaya',
    bio: 'Belajar N4 bareng sambil dengerin city pop & main Gambar & Tebak!',
    avatarSeed: 'chika',
    avatarColor: '#F4C66A',
    interests: ['Anime', 'Bahasa Jepang', 'Musik', 'Gaming'],
    online: true,
    visibility: 'public',
    ageVerified13Plus: true,
    stats: { gamesPlayed: 31, gamesWon: 12, roomsHosted: 6, voiceMinutes: 510 },
    roomHistory: [],
  },
  {
    id: 'usr-daffa',
    username: 'daffa_makassar',
    displayName: 'Daffa Alamsyah',
    city: 'Makassar',
    bio: 'Kopi susu + coto + nongkrong virtual bareng bestie beda pulau.',
    avatarSeed: 'daffa',
    avatarColor: '#C96B45',
    interests: ['Traveling', 'Musik', 'Random Talk', 'Teknologi'],
    online: true,
    visibility: 'public',
    ageVerified13Plus: true,
    stats: { gamesPlayed: 54, gamesWon: 22, roomsHosted: 18, voiceMinutes: 940 },
    roomHistory: [],
  },
  {
    id: 'usr-salsa',
    username: 'salsa_malang',
    displayName: 'Salsa Aulia',
    city: 'Malang',
    bio: 'Mahasiswi DKV yang suka Ruang Produktif Pomodoro & Angkringan Deep Talk.',
    avatarSeed: 'salsa',
    avatarColor: '#264A3D',
    interests: ['Kuliah', 'Film', 'Traveling', 'Musik'],
    online: false,
    visibility: 'public',
    ageVerified13Plus: true,
    stats: { gamesPlayed: 24, gamesWon: 8, roomsHosted: 11, voiceMinutes: 670 },
    roomHistory: [],
  },
  {
    id: 'usr-raka',
    username: 'raka_bali',
    displayName: 'Raka Mahendra',
    city: 'Denpasar',
    bio: 'Host Karaoke Room tiap malam Minggu & pecinta arcade Tangkap Cilok.',
    avatarSeed: 'raka',
    avatarColor: '#E07A5F',
    interests: ['Musik', 'Gaming', 'Traveling', 'Meme'],
    online: true,
    visibility: 'public',
    ageVerified13Plus: true,
    stats: { gamesPlayed: 63, gamesWon: 29, roomsHosted: 21, voiceMinutes: 1410 },
    roomHistory: [],
  },
  {
    id: 'usr-tania',
    username: 'tania_medan',
    displayName: 'Tania Siregar',
    city: 'Medan',
    bio: 'Jagoan Debat Receh & Tebak Daerah. Yuk mabar santuy!',
    avatarSeed: 'tania',
    avatarColor: '#264A3D',
    interests: ['Meme', 'Random Talk', 'Kuliah', 'Gaming'],
    online: true,
    visibility: 'public',
    ageVerified13Plus: true,
    stats: { gamesPlayed: 47, gamesWon: 25, roomsHosted: 7, voiceMinutes: 730 },
    roomHistory: [],
  },
];

export const SEED_ROOMS: SeedRoomTemplate[] = [
  {
    id: 'room-angkringan-tugu',
    code: 'KOPI01',
    name: 'Angkringan Tugu — Cerita Malam & Wedang Jahe',
    description: 'Nongkrong santai lintas kota, bahas hidup, kuliner malam, atau main Angkringan Deep Talk bareng.',
    category: 'Angkringan Malam',
    capacity: 12,
    isPrivate: false,
    language: 'Bahasa Indonesia',
    interests: ['Random Talk', 'Musik', 'Kuliah'],
    openMic: true,
    host: {
      userId: 'usr-nadia',
      username: 'nadia_senja',
      displayName: 'Nadia Kartika',
      city: 'Yogyakarta',
      avatarSeed: 'nadia',
      avatarColor: '#C96B45',
    },
    initialGuests: [
      {
        userId: 'usr-daffa',
        username: 'daffa_makassar',
        displayName: 'Daffa Alamsyah',
        city: 'Makassar',
        avatarSeed: 'daffa',
        avatarColor: '#C96B45',
        speaking: true,
      },
      {
        userId: 'usr-tania',
        username: 'tania_medan',
        displayName: 'Tania Siregar',
        city: 'Medan',
        avatarSeed: 'tania',
        avatarColor: '#264A3D',
      },
    ],
  },
  {
    id: 'room-mabar-impostor',
    code: 'MABAR8',
    name: 'Mabar Impostor Nusantara & Gambar Tebak',
    description: 'Cari 4-8 orang buat party game seru! Pemula welcome, anti toxic, wajib ketawa.',
    category: 'Mabar Santuy',
    capacity: 8,
    isPrivate: false,
    language: 'Bahasa Indonesia',
    interests: ['Gaming', 'Meme', 'Random Talk'],
    openMic: true,
    host: {
      userId: 'usr-bagas',
      username: 'bagas_mabar',
      displayName: 'Bagas Pratama',
      city: 'Bandung',
      avatarSeed: 'bagas',
      avatarColor: '#264A3D',
    },
    initialGuests: [
      {
        userId: 'usr-raka',
        username: 'raka_bali',
        displayName: 'Raka Mahendra',
        city: 'Denpasar',
        avatarSeed: 'raka',
        avatarColor: '#E07A5F',
        speaking: true,
      },
    ],
  },
  {
    id: 'room-anime-jepang',
    code: 'ANIME4',
    name: 'Anime Corner & Latihan Kaiwa Santai',
    description: 'Bahas anime musim ini, OST favorit, plus latihan bahasa Jepang bareng tanpa kaku.',
    category: 'Anime Corner',
    capacity: 12,
    isPrivate: false,
    language: 'ID / JP',
    interests: ['Anime', 'Bahasa Jepang', 'Musik'],
    openMic: false,
    host: {
      userId: 'usr-chika',
      username: 'chika_kawaii',
      displayName: 'Chika Ramadhani',
      city: 'Surabaya',
      avatarSeed: 'chika',
      avatarColor: '#F4C66A',
    },
    initialGuests: [],
  },
  {
    id: 'room-produktif-skripsi',
    code: 'SKRPSI',
    name: 'Ruang Produktif — Pomodoro 50/10 & Lo-Fi',
    description: 'Nugas bareng, skripsian, atau ngoding biar nggak kesepian. Mic mute saat fokus, ngobrol saat break!',
    category: 'Ruang Produktif',
    capacity: 20,
    isPrivate: false,
    language: 'Bahasa Indonesia',
    interests: ['Kuliah', 'Teknologi', 'Musik'],
    openMic: false,
    host: {
      userId: 'usr-salsa',
      username: 'salsa_malang',
      displayName: 'Salsa Aulia',
      city: 'Malang',
      avatarSeed: 'salsa',
      avatarColor: '#264A3D',
    },
    initialGuests: [
      {
        userId: 'usr-nadia',
        username: 'nadia_senja',
        displayName: 'Nadia Kartika',
        city: 'Yogyakarta',
        avatarSeed: 'nadia',
        avatarColor: '#C96B45',
      },
    ],
  },
  {
    id: 'room-karaoke-senja',
    code: 'SENJA9',
    name: 'Teman Senja — Akustik & Karaoke Santai',
    description: 'Request lagu bebas royalti atau nyanyi bareng teman dari seluruh Nusantara.',
    category: 'Musik & Karaoke',
    capacity: 20,
    isPrivate: false,
    language: 'Bahasa Indonesia',
    interests: ['Musik', 'Film', 'Traveling'],
    openMic: true,
    host: {
      userId: 'usr-raka',
      username: 'raka_bali',
      displayName: 'Raka Mahendra',
      city: 'Denpasar',
      avatarSeed: 'raka',
      avatarColor: '#E07A5F',
    },
    initialGuests: [
      {
        userId: 'usr-daffa',
        username: 'daffa_makassar',
        displayName: 'Daffa Alamsyah',
        city: 'Makassar',
        avatarSeed: 'daffa',
        avatarColor: '#C96B45',
      },
    ],
  },
];

export const COMMUNITY_EVENTS = [
  {
    id: 'evt-1',
    title: 'Turnamen Impostor Nusantara Vol. 12',
    schedule: 'Sabtu, 20:00 WIB',
    host: 'Komunitas Mabar Bandung & Jogja',
    participants: 148,
    category: 'Mabar Santuy' as RoomCategory,
    gameId: 'impostor-nusantara',
    tag: 'Turnamen',
  },
  {
    id: 'evt-2',
    title: 'Malam Angkringan & Deep Talk Lintas Pulau',
    schedule: 'Jumat, 21:30 WIB',
    host: 'TEMU Nusantara Hosts',
    participants: 92,
    category: 'Angkringan Malam' as RoomCategory,
    gameId: 'angkringan-deep-talk',
    tag: 'Voice Hangout',
  },
  {
    id: 'evt-3',
    title: 'Liga Quiz Nusantara: Adu Wawasan 38 Provinsi',
    schedule: 'Minggu, 19:30 WIB',
    host: 'Klub Trivia Indonesia',
    participants: 215,
    category: 'Komunitas Lokal' as RoomCategory,
    gameId: 'quiz-nusantara',
    tag: 'Komunitas',
  },
];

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
