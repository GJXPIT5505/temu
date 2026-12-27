export type PhotoboothMode = 'solo' | 'couple' | 'group';

export type PhotoboothRoomStatus =
  | 'waiting'
  | 'countdown'
  | 'capturing'
  | 'editing'
  | 'completed'
  | 'closed'
  | 'expired';

export type CameraStatus = 'off' | 'requesting' | 'ready' | 'capturing' | 'error';

export type StripLayoutId = '1x4' | '2x2' | '1x2' | '1x1' | '1x6' | '2x3' | 'custom';

export type PhotoboothTemplateId =
  | 'classic'
  | 'life4cuts'
  | 'namsan-seoul'
  | 'vintage-film'
  | 'pink-romance'
  | 'newspaper'
  | 'birthday-party'
  | 'christmas'
  | 'meme-booth'
  | 'retro-camera'
  | 'minimalist-white'
  | 'cute-pastel';

export type FilterPresetId = 'none' | 'grayscale' | 'bw' | 'vintage' | 'warm' | 'cool';

export type CameraSceneId =
  | 'none'
  | 'snowy-window'
  | 'paris-cafe'
  | 'seoul-namsan'
  | 'sunset-beach'
  | 'sakura-park'
  | 'pastel-studio';

export type CameraFaceFilterId =
  | 'natural'
  | 'soft-glow'
  | 'peach-blush'
  | 'bw-film'
  | 'warm-sunset'
  | 'cool-seoul'
  | 'dreamy-pink'
  | 'retro-90s';

export type CameraArPropId =
  | 'none'
  | 'santa-hat'
  | 'elf-hat'
  | 'reindeer'
  | 'pink-beanie'
  | 'flower-crown'
  | 'dog-ears'
  | 'cat-ears'
  | 'bunny-ears'
  | 'bear-ears'
  | 'heart-crown'
  | 'sunglasses'
  | 'blush-cute';

export interface CameraSceneSpec {
  id: CameraSceneId;
  name: string;
  imageUrl: string | null;
  previewBg: string;
}

export const PHOTOBOOTH_SCENES: CameraSceneSpec[] = [
  { id: 'none', name: 'Kamera Asli', imageUrl: null, previewBg: '#F5E9D6' },
  { id: 'snowy-window', name: 'Malam Salju', imageUrl: '/photobooth/scenes/snowy-window.jpg', previewBg: '#1E2A4A' },
  { id: 'paris-cafe', name: 'Paris', imageUrl: '/photobooth/scenes/paris-cafe.jpg', previewBg: '#3D2B1F' },
  { id: 'seoul-namsan', name: 'Namsan Seoul', imageUrl: '/photobooth/scenes/seoul-namsan.jpg', previewBg: '#4C3B6E' },
  { id: 'sunset-beach', name: 'Sunset Beach', imageUrl: '/photobooth/scenes/sunset-beach.jpg', previewBg: '#E69A6C' },
  { id: 'sakura-park', name: 'Sakura Park', imageUrl: '/photobooth/scenes/sakura-park.jpg', previewBg: '#FBCFE8' },
  { id: 'pastel-studio', name: 'Pastel Studio', imageUrl: '/photobooth/scenes/pastel-studio.jpg', previewBg: '#FCE7F3' },
];

export const CAMERA_FACE_FILTERS: { id: CameraFaceFilterId; label: string; css: string; tint?: string }[] = [
  { id: 'natural', label: 'Asli', css: 'none' },
  { id: 'soft-glow', label: 'Soft Glow', css: 'brightness(108%) contrast(94%) saturate(108%)' },
  { id: 'peach-blush', label: 'Peach', css: 'brightness(106%) saturate(118%) sepia(14%)', tint: 'rgba(255,182,193,0.11)' },
  { id: 'bw-film', label: 'B&W Film', css: 'grayscale(100%) contrast(118%) brightness(104%)' },
  { id: 'warm-sunset', label: 'Warm', css: 'sepia(24%) saturate(122%) brightness(105%)', tint: 'rgba(255,168,76,0.10)' },
  { id: 'cool-seoul', label: 'Cool Seoul', css: 'hue-rotate(-10deg) saturate(94%) contrast(106%) brightness(104%)', tint: 'rgba(120,180,255,0.09)' },
  { id: 'dreamy-pink', label: 'Dreamy', css: 'brightness(108%) saturate(112%) contrast(96%)', tint: 'rgba(244,114,182,0.12)' },
  { id: 'retro-90s', label: 'Retro 90s', css: 'sepia(36%) contrast(106%) saturate(90%)' },
];

export const CAMERA_AR_PROPS: { id: CameraArPropId; label: string; emoji: string; accent: string }[] = [
  { id: 'none', label: 'Polos', emoji: '✕', accent: '#E5E7EB' },
  { id: 'santa-hat', label: 'Santa', emoji: '🎅', accent: '#FEE2E2' },
  { id: 'elf-hat', label: 'Topi Elf', emoji: '🧝', accent: '#DCFCE7' },
  { id: 'reindeer', label: 'Rusa', emoji: '🦌', accent: '#FEF3C7' },
  { id: 'pink-beanie', label: 'Beanie', emoji: '🧶', accent: '#FCE7F3' },
  { id: 'flower-crown', label: 'Bunga', emoji: '💐', accent: '#ECFCCB' },
  { id: 'cat-ears', label: 'Kucing', emoji: '🐱', accent: '#FFE4E6' },
  { id: 'bunny-ears', label: 'Kelinci', emoji: '🐰', accent: '#FCE7F3' },
  { id: 'dog-ears', label: 'Puppy', emoji: '🐶', accent: '#FFEDD5' },
  { id: 'bear-ears', label: 'Beruang', emoji: '🐻', accent: '#FDE68A' },
  { id: 'heart-crown', label: 'Hati', emoji: '💖', accent: '#FBCFE8' },
  { id: 'sunglasses', label: 'Shades', emoji: '😎', accent: '#DBEAFE' },
  { id: 'blush-cute', label: 'Pipi Gemas', emoji: '🌸', accent: '#FDF2F8' },
];

export interface SongLyricPack {
  id: string;
  title: string;
  artist: string;
  lines: string[];
}

export const SONG_LYRIC_PACKS: SongLyricPack[] = [
  {
    id: 'none',
    title: 'Tanpa Lirik',
    artist: 'Polos tanpa teks lagu',
    lines: [],
  },
  {
    id: 'ldr-senja',
    title: 'Jauh di Mata, Dekat di Hati',
    artist: 'Vibe LDR Nusantara',
    lines: [
      'Jarak cuma angka di peta,',
      'tapi senyummu selalu paling dekat.',
      'Di layar yang sama kita bertemu,',
      'menyimpan rindu jadi kenangan.',
    ],
  },
  {
    id: 'bestie-seru',
    title: 'Cerita Kita Malam Ini',
    artist: 'Tongkrongan Bestie',
    lines: [
      'Tertawa lepas tanpa lupa waktu,',
      'karena terbaik selalu bersama kalian.',
      'Beda kota tak pernah jadi alasan,',
      'core memory unlocked selamanya!',
    ],
  },
  {
    id: 'auld-lang',
    title: 'Auld Lang Syne',
    artist: 'Classic Holiday',
    lines: [
      'Should auld acquaintance be forgot,',
      'And never brought to mind?',
      'We’ll take a cup of kindness yet,',
      'For the sake of auld lang syne.',
    ],
  },
  {
    id: 'sweet-romance',
    title: 'Always With You',
    artist: 'Couple Aesthetic',
    lines: [
      'In every quiet moment we share,',
      'you make the ordinary feel magical.',
      'Half a heart on each side of the screen,',
      'whole whenever we are together.',
    ],
  },
  {
    id: 'birthday-vibe',
    title: 'Make a Wish Today',
    artist: 'Birthday Special',
    lines: [
      'Another year brighter and happier,',
      'may all your sweetest wishes come true!',
      'Cheers to laughter, cake & good vibes,',
      'Happy Birthday, stay iconic always!',
    ],
  },
];

export const QUICK_TEXT_CHIPS: string[] = [
  'us vs. the distance',
  "POV: it's a video call",
  'certified couple',
  'no thoughts, just you',
  'when the wifi drops',
  'the group chat, irl',
  'core memory unlocked',
  'bestie selamanya ✨',
];

export const POSE_PROMPTS: { solo: string[]; together: string[] } = {
  solo: [
    'Peace sign sambil miringkan kepala sedikit!',
    'Bentuk hati dengan kedua tangan di depan pipi',
    'Ekspresi kaget gemas seolah dapat kejutan',
    'Gaya finger heart ala Korean Life4Cuts',
    'Senyum paling lebar + kedip satu mata!',
    'Tutup sebelah mata pakai tangan kayak selebgram',
  ],
  together: [
    'Bentuk setengah hati masing-masing, gabungkan di tengah!',
    'Saling tunjuk pipi ke arah kamera sebelah!',
    'Gaya peace sign kompak sambil condong ke tengah',
    'Ekspresi cemberut lucu vs senyum manis',
    'Angkat kedua tangan seolah sedang tos bareng!',
    'Tutup mulut gaya kaget kompak 3-2-1!',
  ],
};

export interface PhotoboothTemplate {
  id: PhotoboothTemplateId;
  name: string;
  tagline: string;
  badge: string;
  defaultLayout: StripLayoutId;
  bgColor: string;
  bgSecondary: string;
  frameColor: string;
  borderColor: string;
  accentColor: string;
  textColor: string;
  fontStyle: 'sans' | 'serif' | 'mono' | 'display';
  headerText: string;
  footerText: string;
  ornamentStyle:
    | 'classic'
    | 'hearts'
    | 'namsan'
    | 'film'
    | 'romance'
    | 'news'
    | 'confetti'
    | 'christmas'
    | 'meme'
    | 'retro'
    | 'minimal'
    | 'pastel';
  photoRadius: number;
  previewScene?: string;
}

export const PHOTOBOOTH_TEMPLATES: PhotoboothTemplate[] = [
  {
    id: 'classic',
    name: 'Classic',
    tagline: 'Strip ikonik mesin booth dengan bingkai elegan',
    badge: 'Timeless',
    defaultLayout: '1x4',
    bgColor: '#1E1D1B',
    bgSecondary: '#2C2925',
    frameColor: '#FFFDF9',
    borderColor: '#F4C66A',
    accentColor: '#F4C66A',
    textColor: '#FFF7E8',
    fontStyle: 'sans',
    headerText: 'TEMUKUY BOOTH',
    footerText: 'Teman Jauh, Serasa Dekat',
    ornamentStyle: 'classic',
    photoRadius: 10,
  },
  {
    id: 'christmas',
    name: 'Christmas',
    tagline: 'Merah maroon hangat, salju & frame hati manis',
    badge: 'Cozy',
    defaultLayout: '1x4',
    bgColor: '#7F1D1D',
    bgSecondary: '#450A0A',
    frameColor: '#FFFDF7',
    borderColor: '#F4C66A',
    accentColor: '#FDE68A',
    textColor: '#FFF7E8',
    fontStyle: 'serif',
    headerText: 'Merry & Bright',
    footerText: 'FOREVER · TemuKuy',
    ornamentStyle: 'christmas',
    photoRadius: 20,
    previewScene: '/photobooth/scenes/snowy-window.jpg',
  },
  {
    id: 'newspaper',
    name: 'Newspaper',
    tagline: 'Halaman utama koran klasik edisi spesial kalian',
    badge: 'Editorial',
    defaultLayout: '2x2',
    bgColor: '#EFE8D8',
    bgSecondary: '#E3DAC5',
    frameColor: '#FAF6EC',
    borderColor: '#24231F',
    accentColor: '#8B3A2B',
    textColor: '#1E1D1A',
    fontStyle: 'serif',
    headerText: 'THE TEMUKUY TIMES',
    footerText: 'BREAKING NEWS: BEST DAY EVER!',
    ornamentStyle: 'news',
    photoRadius: 2,
  },
  {
    id: 'birthday-party',
    name: 'Birthday',
    tagline: 'Penuh balon, konfeti & warna ceria ulang tahun',
    badge: 'Party',
    defaultLayout: '1x4',
    bgColor: '#DBEAFE',
    bgSecondary: '#FCE7F3',
    frameColor: '#FFFFFF',
    borderColor: '#F472B6',
    accentColor: '#EC4899',
    textColor: '#3B1E4A',
    fontStyle: 'display',
    headerText: 'HAPPY BIRTHDAY!',
    footerText: 'Make a Wish · TemuKuy',
    ornamentStyle: 'confetti',
    photoRadius: 18,
  },
  {
    id: 'vintage-film',
    name: 'Vintage',
    tagline: 'Rol film analog 35mm lengkap dengan lubang sprocket',
    badge: '35mm',
    defaultLayout: '1x4',
    bgColor: '#161412',
    bgSecondary: '#241F1B',
    frameColor: '#E8D8B9',
    borderColor: '#D98C3F',
    accentColor: '#F2A950',
    textColor: '#F5DFB8',
    fontStyle: 'mono',
    headerText: 'TEMU FILM · 400',
    footerText: 'EXP 01–04 · 35MM ANALOG',
    ornamentStyle: 'film',
    photoRadius: 4,
  },
  {
    id: 'meme-booth',
    name: 'Meme',
    tagline: 'Strip komik bersih bergaya meme seru bareng bestie',
    badge: 'Lucu',
    defaultLayout: '1x4',
    bgColor: '#FFFDF9',
    bgSecondary: '#FEF3C7',
    frameColor: '#FFFFFF',
    borderColor: '#18181B',
    accentColor: '#EF4444',
    textColor: '#18181B',
    fontStyle: 'display',
    headerText: 'POV: BARENG BESTIE',
    footerText: 'NO CONTEXT · TEMUKUY',
    ornamentStyle: 'meme',
    photoRadius: 8,
  },
  {
    id: 'namsan-seoul',
    name: 'Namsan',
    tagline: 'Nuansa senja Seoul Tower romantis & love locks',
    badge: 'K-Vibe',
    defaultLayout: '1x4',
    bgColor: '#FDE8D7',
    bgSecondary: '#F3D5E6',
    frameColor: '#FFFDF9',
    borderColor: '#C084FC',
    accentColor: '#9333EA',
    textColor: '#3B1F47',
    fontStyle: 'serif',
    headerText: 'NAMSAN LOVE LOCKS',
    footerText: 'Seoul Sunset · TemuKuy',
    ornamentStyle: 'namsan',
    photoRadius: 14,
    previewScene: '/photobooth/scenes/seoul-namsan.jpg',
  },
  {
    id: 'life4cuts',
    name: 'Korean Life4Cuts',
    tagline: 'Estetik Korea lembut dengan frame bersih 4 pose',
    badge: 'Populer',
    defaultLayout: '1x4',
    bgColor: '#DCE8F5',
    bgSecondary: '#F2F6FC',
    frameColor: '#FFFFFF',
    borderColor: '#90B4DE',
    accentColor: '#4E7BB5',
    textColor: '#253954',
    fontStyle: 'sans',
    headerText: 'LIFE 4 CUTS · TEMUKUY',
    footerText: '인생네컷 · Nusantara Edition',
    ornamentStyle: 'hearts',
    photoRadius: 16,
  },
  {
    id: 'pink-romance',
    name: 'Pink Romance',
    tagline: 'Romantis manis untuk Couple Mode & bestie date',
    badge: 'Couple Fav',
    defaultLayout: '2x2',
    bgColor: '#FDE4EC',
    bgSecondary: '#F9C5D5',
    frameColor: '#FFF9FB',
    borderColor: '#E86A92',
    accentColor: '#D94B7A',
    textColor: '#6E1E3C',
    fontStyle: 'serif',
    headerText: 'Love & Moments',
    footerText: 'With You · TemuKuy',
    ornamentStyle: 'romance',
    photoRadius: 20,
    previewScene: '/photobooth/scenes/pastel-studio.jpg',
  },
  {
    id: 'retro-camera',
    name: 'Retro Camera',
    tagline: 'Viewfinder kamera 90an dengan timestamp oranye',
    badge: '90s Vibe',
    defaultLayout: '2x3',
    bgColor: '#23272F',
    bgSecondary: '#313744',
    frameColor: '#14171C',
    borderColor: '#F59E0B',
    accentColor: '#FB923C',
    textColor: '#FDE68A',
    fontStyle: 'mono',
    headerText: 'REC ● TEMU CAM-98',
    footerText: 'ISO 400 · AUTO FOCUS · HQ',
    ornamentStyle: 'retro',
    photoRadius: 8,
  },
  {
    id: 'minimalist-white',
    name: 'Minimalist White',
    tagline: 'Galeri putih bersih elegan, fokus penuh pada senyum',
    badge: 'Clean',
    defaultLayout: '1x4',
    bgColor: '#FFFFFF',
    bgSecondary: '#F8F7F4',
    frameColor: '#FFFFFF',
    borderColor: '#E5E2DA',
    accentColor: '#24231F',
    textColor: '#24231F',
    fontStyle: 'sans',
    headerText: 'TEMUKUY STUDIO',
    footerText: 'Simply Us.',
    ornamentStyle: 'minimal',
    photoRadius: 6,
  },
  {
    id: 'cute-pastel',
    name: 'Cute Pastel',
    tagline: 'Gradasi lavender-peach gemas dengan bintang & awan',
    badge: 'Gemas',
    defaultLayout: '2x2',
    bgColor: '#F7E7FF',
    bgSecondary: '#FFE9DC',
    frameColor: '#FFFDF9',
    borderColor: '#C084FC',
    accentColor: '#EC4899',
    textColor: '#4A2B5E',
    fontStyle: 'sans',
    headerText: '✦ CUTE MOMENTS ✦',
    footerText: 'Sparkle Together · TemuKuy',
    ornamentStyle: 'pastel',
    photoRadius: 22,
  },
];

export const STRIP_LAYOUTS: {
  id: StripLayoutId;
  label: string;
  desc: string;
  cols: number;
  rows: number;
  maxPhotos: 1 | 2 | 4 | 6;
}[] = [
  { id: '1x4', label: '4 cut', desc: 'Strip vertikal klasik', cols: 1, rows: 4, maxPhotos: 4 },
  { id: '2x2', label: '2 × 2', desc: '4 foto dalam 1 kartu', cols: 2, rows: 2, maxPhotos: 4 },
  { id: '1x2', label: '2 cut', desc: '2 foto besar estetik', cols: 1, rows: 2, maxPhotos: 2 },
  { id: '1x1', label: 'Polaroid', desc: '1 foto Polaroid ikonik', cols: 1, rows: 1, maxPhotos: 1 },
  { id: '1x6', label: '6 cut', desc: 'Strip panjang 6 pose', cols: 1, rows: 6, maxPhotos: 6 },
  { id: '2x3', label: '2 × 3', desc: 'Grid poster 6 foto', cols: 2, rows: 3, maxPhotos: 6 },
  { id: 'custom', label: 'Hero 4', desc: '1 foto besar + 3 mini', cols: 3, rows: 2, maxPhotos: 4 },
];

export const FILTER_PRESETS: { id: FilterPresetId; label: string }[] = [
  { id: 'none', label: 'Original' },
  { id: 'warm', label: 'Warm' },
  { id: 'cool', label: 'Cool' },
  { id: 'vintage', label: 'Vintage' },
  { id: 'grayscale', label: 'Grayscale' },
  { id: 'bw', label: 'B&W Crisp' },
];

export type StickerCategory = 'cute' | 'party' | 'cozy' | 'animals' | 'badges';

export interface DieCutStickerSpec {
  id: string;
  label: string;
  category: StickerCategory;
  imageUrl?: string;
  badgeText?: string;
  badgeBg?: string;
  badgeFg?: string;
  emojiFallback: string;
}

export const DIE_CUT_STICKERS: DieCutStickerSpec[] = [
  // Cute & Love
  { id: 'sparkling-heart', label: 'Sparkle Heart', category: 'cute', imageUrl: '/photobooth/stickers/sparkling-heart.png', emojiFallback: '💖' },
  { id: 'heart-ribbon', label: 'Heart Ribbon', category: 'cute', imageUrl: '/photobooth/stickers/heart-ribbon.png', emojiFallback: '💝' },
  { id: 'ribbon', label: 'Pink Bow', category: 'cute', imageUrl: '/photobooth/stickers/ribbon.png', emojiFallback: '🎀' },
  { id: 'butterfly', label: 'Butterfly', category: 'cute', imageUrl: '/photobooth/stickers/butterfly.png', emojiFallback: '🦋' },
  { id: 'sakura', label: 'Sakura', category: 'cute', imageUrl: '/photobooth/stickers/sakura.png', emojiFallback: '🌸' },
  { id: 'tulip', label: 'Tulip', category: 'cute', imageUrl: '/photobooth/stickers/tulip.png', emojiFallback: '🌷' },
  { id: 'hibiscus', label: 'Hibiscus', category: 'cute', imageUrl: '/photobooth/stickers/hibiscus.png', emojiFallback: '🌺' },
  { id: 'sunflower', label: 'Sunflower', category: 'cute', imageUrl: '/photobooth/stickers/sunflower.png', emojiFallback: '🌻' },
  { id: 'rose', label: 'Rose', category: 'cute', imageUrl: '/photobooth/stickers/rose.png', emojiFallback: '🌹' },
  { id: 'sparkles', label: 'Sparkles', category: 'cute', imageUrl: '/photobooth/stickers/sparkles.png', emojiFallback: '✨' },
  { id: 'star', label: 'Glow Star', category: 'cute', imageUrl: '/photobooth/stickers/star.png', emojiFallback: '🌟' },
  { id: 'rainbow', label: 'Rainbow', category: 'cute', imageUrl: '/photobooth/stickers/rainbow.png', emojiFallback: '🌈' },
  { id: 'love-face', label: 'Love Face', category: 'cute', imageUrl: '/photobooth/stickers/love-face.png', emojiFallback: '🥰' },

  // Party & Birthday
  { id: 'cake', label: 'Birthday Cake', category: 'party', imageUrl: '/photobooth/stickers/cake.png', emojiFallback: '🎂' },
  { id: 'cupcake', label: 'Cupcake', category: 'party', imageUrl: '/photobooth/stickers/cupcake.png', emojiFallback: '🧁' },
  { id: 'shortcake', label: 'Shortcake', category: 'party', imageUrl: '/photobooth/stickers/shortcake.png', emojiFallback: '🍰' },
  { id: 'popper', label: 'Confetti', category: 'party', imageUrl: '/photobooth/stickers/popper.png', emojiFallback: '🎉' },
  { id: 'balloon', label: 'Balloon', category: 'party', imageUrl: '/photobooth/stickers/balloon.png', emojiFallback: '🎈' },
  { id: 'gift', label: 'Gift Box', category: 'party', imageUrl: '/photobooth/stickers/gift.png', emojiFallback: '🎁' },
  { id: 'crown', label: 'Crown', category: 'party', imageUrl: '/photobooth/stickers/crown.png', emojiFallback: '👑' },
  { id: 'party-face', label: 'Party Face', category: 'party', imageUrl: '/photobooth/stickers/party-face.png', emojiFallback: '🥳' },
  { id: 'sunglasses', label: 'Cool Shades', category: 'party', imageUrl: '/photobooth/stickers/sunglasses.png', emojiFallback: '😎' },
  { id: 'camera', label: 'Camera', category: 'party', imageUrl: '/photobooth/stickers/camera.png', emojiFallback: '📸' },
  { id: 'fire', label: 'On Fire', category: 'party', imageUrl: '/photobooth/stickers/fire.png', emojiFallback: '🔥' },

  // Cozy & Holiday
  { id: 'snowman', label: 'Snowman', category: 'cozy', imageUrl: '/photobooth/stickers/snowman.png', emojiFallback: '⛄' },
  { id: 'snowflake', label: 'Snowflake', category: 'cozy', imageUrl: '/photobooth/stickers/snowflake.png', emojiFallback: '❄️' },
  { id: 'xmas-tree', label: 'Pine Tree', category: 'cozy', imageUrl: '/photobooth/stickers/xmas-tree.png', emojiFallback: '🎄' },
  { id: 'cocoa', label: 'Hot Cocoa', category: 'cozy', imageUrl: '/photobooth/stickers/cocoa.png', emojiFallback: '☕' },
  { id: 'cookie', label: 'Cookie', category: 'cozy', imageUrl: '/photobooth/stickers/cookie.png', emojiFallback: '🍪' },
  { id: 'moon', label: 'Crescent Moon', category: 'cozy', imageUrl: '/photobooth/stickers/moon.png', emojiFallback: '🌙' },

  // Animals & Cute Food
  { id: 'cat', label: 'Cute Cat', category: 'animals', imageUrl: '/photobooth/stickers/cat.png', emojiFallback: '🐱' },
  { id: 'bunny', label: 'Bunny', category: 'animals', imageUrl: '/photobooth/stickers/bunny.png', emojiFallback: '🐰' },
  { id: 'teddy', label: 'Teddy Bear', category: 'animals', imageUrl: '/photobooth/stickers/teddy.png', emojiFallback: '🧸' },
  { id: 'bear', label: 'Bear', category: 'animals', imageUrl: '/photobooth/stickers/bear.png', emojiFallback: '🐻' },
  { id: 'panda', label: 'Panda', category: 'animals', imageUrl: '/photobooth/stickers/panda.png', emojiFallback: '🐼' },
  { id: 'boba', label: 'Boba Tea', category: 'animals', imageUrl: '/photobooth/stickers/boba.png', emojiFallback: '🧋' },
  { id: 'strawberry', label: 'Strawberry', category: 'animals', imageUrl: '/photobooth/stickers/strawberry.png', emojiFallback: '🍓' },
  { id: 'cherries', label: 'Cherries', category: 'animals', imageUrl: '/photobooth/stickers/cherries.png', emojiFallback: '🍒' },
  { id: 'lollipop', label: 'Lollipop', category: 'animals', imageUrl: '/photobooth/stickers/lollipop.png', emojiFallback: '🍭' },
  { id: 'candy', label: 'Sweet Candy', category: 'animals', imageUrl: '/photobooth/stickers/candy.png', emojiFallback: '🍬' },

  // Cute Graphic Text Badges (Die-cut pill stickers!)
  { id: 'badge-xoxo', label: 'XOXO', category: 'badges', badgeText: 'XOXO ♥', badgeBg: '#F472B6', badgeFg: '#FFFFFF', emojiFallback: '💌' },
  { id: 'badge-hbd', label: 'HBD!', category: 'badges', badgeText: 'HBD! 🎂', badgeBg: '#F59E0B', badgeFg: '#FFFFFF', emojiFallback: '🎂' },
  { id: 'badge-bestie', label: 'BESTIE', category: 'badges', badgeText: 'BESTIE 4EVER', badgeBg: '#8B5CF6', badgeFg: '#FFFFFF', emojiFallback: '🫶' },
  { id: 'badge-love', label: 'LOVE U', category: 'badges', badgeText: 'LOVE YOU!', badgeBg: '#E11D48', badgeFg: '#FFFFFF', emojiFallback: '💖' },
  { id: 'badge-merry', label: 'MERRY', category: 'badges', badgeText: 'Merry Xmas ❄', badgeBg: '#15803D', badgeFg: '#FEF08A', emojiFallback: '🎄' },
  { id: 'badge-temukuy', label: 'TEMUKUY', category: 'badges', badgeText: 'TEMUKUY ★', badgeBg: '#264A3D', badgeFg: '#F4C66A', emojiFallback: '📸' },
];

export const PHOTOBOOTH_STICKERS: string[] = DIE_CUT_STICKERS.map((s) => s.emojiFallback);

export interface PhotoAdjustments {
  brightness: number; // 50..160 (default 100)
  contrast: number; // 50..160 (default 100)
  saturation: number; // 0..180 (default 100)
  blur: number; // 0..8 (default 0)
  filter: FilterPresetId;
}

export interface PhotoCropState {
  zoom: number; // 1..2.4
  offsetX: number; // -0.5..0.5
  offsetY: number; // -0.5..0.5
  rotate: 0 | 90 | 180 | 270;
}

export interface CapturedPhotoItem {
  id: string;
  dataUrl: string;
  slotIndex: number;
  authorId: string;
  authorName: string;
  createdAt: number;
  crop: PhotoCropState;
}

export interface StickerOverlayItem {
  id: string;
  emoji: string;
  imageUrl?: string;
  badgeText?: string;
  badgeBg?: string;
  badgeFg?: string;
  x: number; // normalized 0..1 of strip width
  y: number; // normalized 0..1 of strip height
  scale: number; // 0.5..2.5
  rotation: number; // degrees
}

export type OverlayFontFamily = 'bold' | 'serif' | 'typewriter';

export interface TextOverlayItem {
  id: string;
  text: string;
  x: number; // 0..1
  y: number; // 0..1
  color: string;
  size: number; // 16..64
  bold?: boolean;
  fontFamily?: OverlayFontFamily;
}

export interface DoodleStroke {
  id: string;
  color: string;
  width: number; // relative to 1000px base
  points: { x: number; y: number }[]; // normalized 0..1
}

export interface PhotoboothEditorState {
  templateId: PhotoboothTemplateId;
  layoutId: StripLayoutId;
  adjustments: PhotoAdjustments;
  customBgColor: string | null;
  framePadding: number; // 0.7..1.4 multiplier
  caption: string;
  songLyricLines: string[];
  showDate: boolean;
  showLogo: boolean;
  stickers: StickerOverlayItem[];
  texts: TextOverlayItem[];
  doodles: DoodleStroke[];
  selectedPhotoIds: string[];
  revision: number;
  updatedBy?: string;
}

export interface PhotoboothParticipant {
  userId: string;
  displayName: string;
  avatarSeed: string;
  avatarColor: string;
  cameraStatus: CameraStatus;
  isHost: boolean;
  connected: boolean;
  joinedAt: number;
  lastPreviewUrl?: string | null;
}

export interface PhotoboothShotSubmission {
  shotIndex: number;
  userId: string;
  displayName: string;
  dataUrl: string;
  capturedAt: number;
}

export interface PhotoboothRoomState {
  id: string;
  roomCode: string;
  hostId: string;
  mode: PhotoboothMode;
  status: PhotoboothRoomStatus;
  templateId: PhotoboothTemplateId;
  layoutId: StripLayoutId;
  captureCount: 1 | 2 | 4 | 6;
  currentShotIndex: number;
  countdownEndsAt: number | null;
  serverNow: number;
  participants: PhotoboothParticipant[];
  shots: PhotoboothShotSubmission[];
  editorState: PhotoboothEditorState;
  createdAt: number;
  expiresAt: number;
}

export function createDefaultEditorState(
  templateId: PhotoboothTemplateId = 'classic',
  layoutId?: StripLayoutId
): PhotoboothEditorState {
  const tpl = PHOTOBOOTH_TEMPLATES.find((t) => t.id === templateId) ?? PHOTOBOOTH_TEMPLATES[0];
  return {
    templateId: tpl.id,
    layoutId: layoutId ?? tpl.defaultLayout,
    adjustments: {
      brightness: 100,
      contrast: 100,
      saturation: 100,
      blur: 0,
      filter: 'none',
    },
    customBgColor: null,
    framePadding: 1,
    caption: tpl.footerText,
    songLyricLines: [],
    showDate: true,
    showLogo: true,
    stickers: [],
    texts: [],
    doodles: [],
    selectedPhotoIds: [],
    revision: 0,
  };
}

export function getPhotoboothTemplate(id: PhotoboothTemplateId): PhotoboothTemplate {
  return PHOTOBOOTH_TEMPLATES.find((t) => t.id === id) ?? PHOTOBOOTH_TEMPLATES[0];
}
