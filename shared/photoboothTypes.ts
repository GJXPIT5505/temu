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

export type StripLayoutId = '1x4' | '2x2' | '1x6' | '2x3' | 'custom';

export type PhotoboothTemplateId =
  | 'classic'
  | 'life4cuts'
  | 'vintage-film'
  | 'pink-romance'
  | 'newspaper'
  | 'birthday-party'
  | 'christmas'
  | 'retro-camera'
  | 'minimalist-white'
  | 'cute-pastel';

export type FilterPresetId = 'none' | 'grayscale' | 'bw' | 'vintage' | 'warm' | 'cool';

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
    | 'film'
    | 'romance'
    | 'news'
    | 'confetti'
    | 'christmas'
    | 'retro'
    | 'minimal'
    | 'pastel';
  photoRadius: number;
}

export const PHOTOBOOTH_TEMPLATES: PhotoboothTemplate[] = [
  {
    id: 'classic',
    name: 'Classic Photobooth',
    tagline: 'Strip hitam-krem ikonik mesin booth mall',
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
    id: 'vintage-film',
    name: 'Vintage Film',
    tagline: 'Rol film analog 35mm lengkap dengan sprocket holes',
    badge: '35mm',
    defaultLayout: '1x4',
    bgColor: '#161412',
    bgSecondary: '#241F1B',
    frameColor: '#E8D8B9',
    borderColor: '#D98C3F',
    accentColor: '#F2A950',
    textColor: '#F5DFB8',
    fontStyle: 'mono',
    headerText: 'KODAK-STYLE · TEMU 400',
    footerText: 'EXP 01–04 · 35MM ANALOG',
    ornamentStyle: 'film',
    photoRadius: 4,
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
    name: 'Birthday Party',
    tagline: 'Penuh konfeti warna-warni untuk perayaan ulang tahun',
    badge: 'Festive',
    defaultLayout: '2x2',
    bgColor: '#FFF2CC',
    bgSecondary: '#FFE39E',
    frameColor: '#FFFFFF',
    borderColor: '#FF6B6B',
    accentColor: '#FF6B6B',
    textColor: '#3B2314',
    fontStyle: 'display',
    headerText: 'HAPPY BIRTHDAY!',
    footerText: 'Make a Wish · TemuKuy Party',
    ornamentStyle: 'confetti',
    photoRadius: 18,
  },
  {
    id: 'christmas',
    name: 'Christmas',
    tagline: 'Nuansa hijau pinus, merah hangat & keping salju',
    badge: 'Seasonal',
    defaultLayout: '2x2',
    bgColor: '#1B4332',
    bgSecondary: '#264A3D',
    frameColor: '#FFFDF7',
    borderColor: '#C81E2B',
    accentColor: '#F4C66A',
    textColor: '#FFF7E8',
    fontStyle: 'serif',
    headerText: 'Merry & Bright',
    footerText: 'Season Greetings · TemuKuy',
    ornamentStyle: 'christmas',
    photoRadius: 14,
  },
  {
    id: 'retro-camera',
    name: 'Retro Camera',
    tagline: 'Viewfinder kamera jadul dengan timestamp oranye',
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

export const STRIP_LAYOUTS: { id: StripLayoutId; label: string; desc: string; cols: number; rows: number; maxPhotos: number }[] = [
  { id: '1x4', label: '1×4 Strip', desc: 'Strip vertikal klasik 4 foto', cols: 1, rows: 4, maxPhotos: 4 },
  { id: '2x2', label: '2×2 Grid', desc: 'Kotak simetris 4 foto', cols: 2, rows: 2, maxPhotos: 4 },
  { id: '1x6', label: '1×6 Long', desc: 'Strip panjang 6 pose', cols: 1, rows: 6, maxPhotos: 6 },
  { id: '2x3', label: '2×3 Grid', desc: 'Grid poster 6 foto', cols: 2, rows: 3, maxPhotos: 6 },
  { id: 'custom', label: 'Custom Hero', desc: '1 foto besar + 3 mini', cols: 3, rows: 2, maxPhotos: 4 },
];

export const FILTER_PRESETS: { id: FilterPresetId; label: string }[] = [
  { id: 'none', label: 'Original' },
  { id: 'warm', label: 'Warm' },
  { id: 'cool', label: 'Cool' },
  { id: 'vintage', label: 'Vintage' },
  { id: 'grayscale', label: 'Grayscale' },
  { id: 'bw', label: 'B&W Crisp' },
];

export const PHOTOBOOTH_STICKERS: string[] = [
  '💖', '✨', '🌸', '🎀', '🦋', '⭐', '🔥', '🎉',
  '🎂', '🎄', '❄️', '🍓', '🧸', '👑', '📸', '✌️',
  '🫶', '🥰', '😎', '🥳', '🌈', '☕', '💌', '🎵',
];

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
  x: number; // normalized 0..1 of strip width
  y: number; // normalized 0..1 of strip height
  scale: number; // 0.5..2.5
  rotation: number; // degrees
}

export interface TextOverlayItem {
  id: string;
  text: string;
  x: number; // 0..1
  y: number; // 0..1
  color: string;
  size: number; // 16..64
  bold?: boolean;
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
  captureCount: 4 | 6;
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
