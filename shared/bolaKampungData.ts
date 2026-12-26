// Shared constants, kampung teams, Jurus Spesial, weather, goals & funny interruptions for Bola Kampung 3D.

export type GoalStyleId = 'sandal-swallow' | 'tiang-bambu' | 'gawang-jaring';
export type WeatherId = 'cerah' | 'senja' | 'hujan';
export type BolaDifficulty = 'sangat-mudah' | 'mudah' | 'sulit' | 'wni';

export interface KampungTeam {
  id: string;
  name: string;
  shortName: string;
  rating: number;
  primary: string;
  secondary: string;
  shorts: string;
  badgeColor: string;
  roster: { num: number; name: string; role: 'gk' | 'def' | 'mid' | 'fwd'; barefoot?: boolean }[];
}

export const KAMPUNG_TEAMS: KampungTeam[] = [
  {
    id: 'semangka',
    name: 'Kampung Semangka',
    shortName: 'SEMANGKA',
    rating: 80,
    primary: '#1E824C',
    secondary: '#FFF7E8',
    shorts: '#144D2F',
    badgeColor: '#22A83B',
    roster: [
      { num: 1, name: 'Nadeo', role: 'gk' },
      { num: 4, name: 'Ramos', role: 'def', barefoot: true },
      { num: 8, name: 'Iniesta', role: 'mid' },
      { num: 7, name: 'Egy', role: 'fwd', barefoot: true },
      { num: 10, name: 'Ronaldo', role: 'fwd' },
    ],
  },
  {
    id: 'pisang',
    name: 'Kampung Pisang',
    shortName: 'PISANG',
    rating: 82,
    primary: '#F4C21D',
    secondary: '#1D4ED8',
    shorts: '#1E3A8A',
    badgeColor: '#E5A91A',
    roster: [
      { num: 1, name: 'Ernando', role: 'gk' },
      { num: 5, name: 'Rizky', role: 'def' },
      { num: 6, name: 'Marselino', role: 'mid', barefoot: true },
      { num: 11, name: 'Neymar', role: 'fwd' },
      { num: 10, name: 'Messi', role: 'fwd', barefoot: true },
    ],
  },
  {
    id: 'durian',
    name: 'Kampung Durian',
    shortName: 'DURIAN',
    rating: 79,
    primary: '#C81E2B',
    secondary: '#F4C66A',
    shorts: '#24231F',
    badgeColor: '#DC2626',
    roster: [
      { num: 1, name: 'Kurnia', role: 'gk' },
      { num: 3, name: 'Arhan', role: 'def', barefoot: true },
      { num: 8, name: 'Evan', role: 'mid' },
      { num: 9, name: 'Bambang', role: 'fwd' },
      { num: 20, name: 'Boaz', role: 'fwd', barefoot: true },
    ],
  },
  {
    id: 'mangga',
    name: 'Kampung Mangga',
    shortName: 'MANGGA',
    rating: 81,
    primary: '#EA580C',
    secondary: '#FFFDF9',
    shorts: '#1E293B',
    badgeColor: '#EA580C',
    roster: [
      { num: 1, name: 'Paes', role: 'gk' },
      { num: 2, name: 'Asnawi', role: 'def' },
      { num: 14, name: 'Thom', role: 'mid' },
      { num: 7, name: 'Witan', role: 'fwd', barefoot: true },
      { num: 9, name: 'Haaland', role: 'fwd' },
    ],
  },
];

export interface JurusSpec {
  id: string;
  name: string;
  cost: number; // 25..50 energy
  color: string;
  glow: string;
  emoji: string;
  speedMul: number;
  curve: number;
  loft: number;
  ghost?: boolean;
  desc: string;
}

export const JURUS_SPESIAL_LIST: JurusSpec[] = [
  {
    id: 'harimau',
    name: 'Tendangan Harimau',
    cost: 40,
    color: '#F59E0B',
    glow: '#FEF08A',
    emoji: '🐯',
    speedMul: 1.72,
    curve: 0,
    loft: 4.5,
    desc: 'Auman harimau menerobos bek lawan!',
  },
  {
    id: 'petir',
    name: 'Tendangan Petir',
    cost: 40,
    color: '#38BDF8',
    glow: '#E0F2FE',
    emoji: '⚡',
    speedMul: 1.85,
    curve: 0.14,
    loft: 3.2,
    desc: 'Kilatan petir super cepat menyambar gawang!',
  },
  {
    id: 'api',
    name: 'Tendangan Api',
    cost: 35,
    color: '#EF4444',
    glow: '#FDBA74',
    emoji: '🔥',
    speedMul: 1.65,
    curve: 0.05,
    loft: 5.5,
    desc: 'Bola membara membakar rumput kampung!',
  },
  {
    id: 'pisang',
    name: 'Tendangan Pisang',
    cost: 25,
    color: '#FACC15',
    glow: '#FEF9C3',
    emoji: '🍌',
    speedMul: 1.48,
    curve: 0.38,
    loft: 4.0,
    desc: 'Melengkung tajam mengecoh kiper!',
  },
  {
    id: 'tornado',
    name: 'Tendangan Tornado',
    cost: 40,
    color: '#A855F7',
    glow: '#E9D5FF',
    emoji: '🌪️',
    speedMul: 1.62,
    curve: -0.32,
    loft: 6.2,
    desc: 'Pusaran angin berputar masuk pojok gawang!',
  },
  {
    id: 'naga',
    name: 'Tendangan Naga',
    cost: 50,
    color: '#10B981',
    glow: '#A7F3D0',
    emoji: '🐉',
    speedMul: 1.9,
    curve: 0.12,
    loft: 5.0,
    desc: 'Naga zamrud melesat tak terbendung!',
  },
  {
    id: 'hantu',
    name: 'Tendangan Hantu',
    cost: 35,
    color: '#94A3B8',
    glow: '#F1F5F9',
    emoji: '👻',
    speedMul: 1.55,
    curve: 0.18,
    loft: 2.5,
    ghost: true,
    desc: 'Menembus bek lawan seperti bayangan!',
  },
  {
    id: 'meteor',
    name: 'Tendangan Meteor',
    cost: 50,
    color: '#FB923C',
    glow: '#FED7AA',
    emoji: '☄️',
    speedMul: 1.78,
    curve: 0,
    loft: 8.8,
    desc: 'Melambung tinggi lalu menukik tajam dari langit!',
  },
];

export type JedaCutsceneKind = 'es-teh' | 'ayam-lewat' | 'genteng' | 'tahu-bulat';

export const JEDA_LUCU_EVENTS: {
  kind: JedaCutsceneKind;
  title: string;
  subtitle: (name: string) => string;
  emoji: string;
  stall: string;
}[] = [
  {
    kind: 'es-teh',
    title: 'PEMAIN KEHAUSAN!',
    subtitle: (name: string) => `${name} jongkok beli Es Teh Solo plastikan dulu di pinggir lapangan`,
    emoji: '🧋',
    stall: 'ES TEH SOLO',
  },
  {
    kind: 'ayam-lewat',
    title: 'AYAM BU RT LEWAT!',
    subtitle: () => 'Wasit meniup peluit sebentar — rombongan ayam kampung menyeberang kotak penalti',
    emoji: '🐔',
    stall: 'LAPANGAN KAMPUNG',
  },
  {
    kind: 'genteng',
    title: 'BOLA NYANGKUT DI GENTENG!',
    subtitle: (name: string) => `${name} pinjam galah bambu Pak RT buat nurunin bola dulu`,
    emoji: '🏠',
    stall: 'RUMAH PAK RT',
  },
  {
    kind: 'tahu-bulat',
    title: 'TAHU BULAT LEWAT!',
    subtitle: () => '"Tahu bulat digoreng dadakan lima ratusan!" — pemain sempat melirik gerobak sebentar',
    emoji: '🚐',
    stall: 'TAHU BULAT',
  },
];

export const DIFFICULTY_META: Record<BolaDifficulty, { label: string; aiSpeed: number; aiReaction: number }> = {
  'sangat-mudah': { label: 'Sangat Mudah', aiSpeed: 0.68, aiReaction: 0.52 },
  mudah: { label: 'Mudah', aiSpeed: 0.82, aiReaction: 0.72 },
  sulit: { label: 'Sulit', aiSpeed: 0.96, aiReaction: 0.88 },
  wni: { label: 'WNI (Pro)', aiSpeed: 1.08, aiReaction: 0.98 },
};

export const GOAL_STYLE_META: Record<GoalStyleId, string> = {
  'sandal-swallow': 'Sandal Swallow',
  'tiang-bambu': 'Tiang Bambu',
  'gawang-jaring': 'Gawang Jaring',
};

export const WEATHER_META: Record<WeatherId, { label: string; icon: string }> = {
  cerah: { label: 'Cerah', icon: '☀' },
  senja: { label: 'Senja', icon: '🌇' },
  hujan: { label: 'Hujan Deras', icon: '🌧' },
};
