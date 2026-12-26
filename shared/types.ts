export type RoomCategory =
  | 'Angkringan Malam'
  | 'Mabar Santuy'
  | 'Teman Senja'
  | 'Bestie Room'
  | 'Ngobrol Random'
  | 'Ruang Produktif'
  | 'Anime Corner'
  | 'Musik & Karaoke'
  | 'Curhat Santai'
  | 'Komunitas Lokal';

export const ROOM_CATEGORIES: RoomCategory[] = [
  'Angkringan Malam',
  'Mabar Santuy',
  'Teman Senja',
  'Bestie Room',
  'Ngobrol Random',
  'Ruang Produktif',
  'Anime Corner',
  'Musik & Karaoke',
  'Curhat Santai',
  'Komunitas Lokal',
];

export type RoomCapacity = 4 | 8 | 12 | 20;

export const ROOM_CAPACITIES: { value: RoomCapacity; label: string; desc: string }[] = [
  { value: 4, label: 'Small (4)', desc: 'Intimate bestie squad' },
  { value: 8, label: 'Medium (8)', desc: 'Mabar & party games' },
  { value: 12, label: 'Large (12)', desc: 'Nongkrong satu tongkrongan' },
  { value: 20, label: 'Community (20)', desc: 'Event & komunitas Nusantara' },
];

export type InterestTag =
  | 'Gaming'
  | 'Anime'
  | 'Musik'
  | 'Film'
  | 'Kuliah'
  | 'Bahasa Jepang'
  | 'Traveling'
  | 'Teknologi'
  | 'Meme'
  | 'Random Talk';

export const INTEREST_TAGS: InterestTag[] = [
  'Gaming',
  'Anime',
  'Musik',
  'Film',
  'Kuliah',
  'Bahasa Jepang',
  'Traveling',
  'Teknologi',
  'Meme',
  'Random Talk',
];

export const INDONESIAN_CITIES = [
  'Ambon',
  'Badung',
  'Balikpapan',
  'Banda Aceh',
  'Bandar Lampung',
  'Bandung',
  'Banjarbaru',
  'Banjarmasin',
  'Banyuwangi',
  'Batam',
  'Batu',
  'Bekasi',
  'Bengkulu',
  'Binjai',
  'Bitung',
  'Blitar',
  'Bogor',
  'Bontang',
  'Bukittinggi',
  'Cianjur',
  'Cilegon',
  'Cimahi',
  'Cirebon',
  'Denpasar',
  'Depok',
  'Garut',
  'Gorontalo',
  'Gresik',
  'Ibu Kota Nusantara (IKN)',
  'Jakarta',
  'Jambi',
  'Jayapura',
  'Jember',
  'Karawang',
  'Kediri',
  'Kendari',
  'Kupang',
  'Labuan Bajo',
  'Lhokseumawe',
  'Madiun',
  'Magelang',
  'Makassar',
  'Malang',
  'Mamuju',
  'Manado',
  'Manokwari',
  'Mataram',
  'Medan',
  'Merauke',
  'Mojokerto',
  'Padang',
  'Palangka Raya',
  'Palembang',
  'Palopo',
  'Palu',
  'Pangkalpinang',
  'Parepare',
  'Pekalongan',
  'Pekanbaru',
  'Pematangsiantar',
  'Pontianak',
  'Probolinggo',
  'Purwokerto',
  'Salatiga',
  'Samarinda',
  'Semarang',
  'Serang',
  'Sidoarjo',
  'Singaraja',
  'Singkawang',
  'Sleman',
  'Solo',
  'Sorong',
  'Sukabumi',
  'Surabaya',
  'Tangerang',
  'Tangerang Selatan',
  'Tanjungpinang',
  'Tarakan',
  'Tasikmalaya',
  'Tegal',
  'Ternate',
  'Timika',
  'Ubud',
  'Yogyakarta',
] as const;

export type ProfileVisibility = 'public' | 'friends' | 'private';

export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  city: string;
  bio: string;
  avatarSeed: string;
  avatarColor: string;
  interests: InterestTag[];
  online: boolean;
  visibility: ProfileVisibility;
  ageVerified13Plus: boolean;
  stats: {
    gamesPlayed: number;
    gamesWon: number;
    roomsHosted: number;
    voiceMinutes: number;
  };
  roomHistory: {
    roomId: string;
    roomName: string;
    category: RoomCategory;
    joinedAt: string;
  }[];
}

export type ParticipantRole = 'host' | 'cohost' | 'speaker' | 'listener';

export interface RoomParticipant {
  userId: string;
  socketId?: string;
  username: string;
  displayName: string;
  city: string;
  avatarSeed: string;
  avatarColor: string;
  role: ParticipantRole;
  isMuted: boolean;
  isSpeaking: boolean;
  handRaised: boolean;
  requestedToSpeak: boolean;
  listenOnly: boolean;
  joinedAt: number;
}

export interface RoomMessage {
  id: string;
  roomId: string;
  userId: string;
  username: string;
  displayName: string;
  text: string;
  createdAt: number;
  type?: 'chat' | 'system';
}

export interface VoiceRoom {
  id: string;
  code: string;
  name: string;
  description: string;
  category: RoomCategory;
  capacity: RoomCapacity;
  isPrivate: boolean;
  language: string;
  interests: InterestTag[];
  hostId: string;
  openMic: boolean;
  activeGameId?: GameId | null;
  participants: RoomParticipant[];
  bannedUserIds: string[];
  createdAt: number;
}

export type GameCategory =
  | 'Party Games'
  | 'Mini Arcade'
  | 'Social & Voice Games'
  | 'Community & Chill';

export type GameId =
  | 'tebak-kata'
  | 'siapa-aku'
  | 'truth-or-dare'
  | 'impostor-nusantara'
  | 'sambung-kata'
  | 'gambar-dan-tebak'
  | 'kata-terlarang'
  | 'ranking-teman'
  | 'tebak-emoji'
  | 'would-you-rather'
  | 'balap-kelereng'
  | 'tangkap-cilok'
  | 'tebak-lagu'
  | 'tap-secepatnya'
  | 'balap-becak'
  | 'memory-card'
  | 'suit-online'
  | 'tebak-gambar'
  | 'cerita-berantai'
  | 'debat-receh'
  | 'hot-seat'
  | 'tebak-suara'
  | 'si-paling'
  | 'misi-rahasia'
  | 'angkringan-deep-talk'
  | 'karaoke-room'
  | 'quiz-nusantara'
  | 'tebak-daerah'
  | 'virtual-nongkrong'
  | 'bikin-cerita-bareng'
  | 'kartu-satu'
  | 'catur-nusantara'
  | 'bilyar-nusantara'
  | 'bola-kampung';

export interface GameMeta {
  id: GameId;
  title: string;
  category: GameCategory;
  tagline: string;
  description: string;
  instructions: string[];
  minPlayers: number;
  maxPlayers: number;
  durationLabel: string;
  accent: 'terracotta' | 'forest' | 'yellow' | 'pink';
  badge: string;
  supportsMultiplayer: boolean;
  featured?: boolean;
}

export interface GamePlayerState {
  userId: string;
  displayName: string;
  avatarSeed: string;
  avatarColor: string;
  score: number;
  ready: boolean;
  connected: boolean;
  extra?: Record<string, unknown>;
}

export type SessionLength = 'short' | 'medium' | 'long';

export interface AuthoritativeGameSession {
  sessionId: string;
  code: string;
  gameId: GameId;
  hostId: string;
  sessionLength?: SessionLength;
  status: 'lobby' | 'playing' | 'results';
  round: number;
  maxRounds: number;
  turnUserId?: string;
  timerEndsAt?: number;
  players: GamePlayerState[];
  state: Record<string, unknown>;
  createdAt: number;
}

export interface FriendRequestItem {
  id: string;
  fromUser: Pick<UserProfile, 'id' | 'username' | 'displayName' | 'city' | 'avatarSeed' | 'avatarColor' | 'interests'>;
  toUserId: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: number;
}

export interface OnlineUserSummary {
  id: string;
  username: string;
  displayName: string;
  city: string;
  bio: string;
  avatarSeed: string;
  avatarColor: string;
  interests: InterestTag[];
  online: boolean;
  activity?: 'online' | 'in-room' | 'playing';
  activeGameId?: GameId | null;
}

export interface RoomOrGameInvite {
  id: string;
  kind: 'voice' | 'game';
  fromUserId: string;
  fromDisplayName: string;
  fromAvatarSeed: string;
  fromAvatarColor: string;
  toUserId: string;
  roomId?: string;
  gameId?: GameId;
  code: string;
  name: string;
  createdAt: number;
}

export interface DirectMessage {
  id: string;
  fromUserId: string;
  toUserId: string;
  text: string;
  roomInvite?: {
    roomId: string;
    roomCode: string;
    roomName: string;
  };
  gameInvite?: {
    gameId: GameId;
    sessionCode: string;
    gameTitle: string;
  };
  createdAt: number;
}

export type ReportStatus = 'open' | 'reviewed' | 'resolved' | 'dismissed';

export interface SafetyReport {
  id: string;
  reporterId: string;
  reporterName: string;
  targetUserId: string;
  targetDisplayName: string;
  roomId?: string;
  reason: string;
  details: string;
  status: ReportStatus;
  adminNote: string;
  actionTaken: 'none' | 'warned' | 'banned';
  createdAt: number;
  updatedAt: number;
}

export interface BannedAccount {
  userId: string;
  displayName: string;
  reason: string;
  bannedAt: number;
  bannedBy: string;
}

export interface FlaggedAccountSummary {
  userId: string;
  displayName: string;
  reportCount: number;
  openReportCount: number;
  latestReason: string;
  lastReportedAt: number;
  isBanned: boolean;
}

export interface LiveKitTokenResponse {
  configured: boolean;
  url?: string;
  token?: string;
  roomName?: string;
  identity?: string;
  message: string;
}

export interface CommunityEvent {
  id: string;
  title: string;
  schedule: string;
  host: string;
  hostId: string;
  category: RoomCategory;
  gameId?: GameId | null;
  tag: string;
  participantIds: string[];
  createdAt: number;
}

export interface SaweriaDonation {
  id: string;
  donatorName: string;
  amount: number;
  message: string;
  createdAt: number;
}

export interface LivePresenceStats {
  onlineCount: number;
  inRoomsCount: number;
  playingCount: number;
  onlineUsers?: OnlineUserSummary[];
}
