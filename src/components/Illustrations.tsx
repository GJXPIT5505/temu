import React from 'react';

export function TemuLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="inline-flex items-center gap-2 sm:gap-2.5 select-none shrink-0">
      <div className="relative flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-2xl bg-[#264A3D] shadow-[0_6px_14px_-6px_rgba(38,74,61,0.55)] shrink-0">
        <svg viewBox="0 0 36 36" className="h-4 w-4 sm:h-5 sm:w-5" fill="none" aria-hidden="true">
          <circle cx="13.5" cy="17.5" r="6.8" fill="#F4C66A" />
          <circle cx="22.5" cy="17.5" r="6.8" fill="#C96B45" />
          <path d="M18 12.2a6.8 6.8 0 0 0 0 10.6 6.8 6.8 0 0 0 0-10.6Z" fill="#FFF7E8" />
          <circle cx="18" cy="17.5" r="1.8" fill="#264A3D" />
        </svg>
      </div>
      {!compact && (
        <div className="leading-none">
          <span className="block text-[17px] sm:text-[19px] font-extrabold tracking-tight text-[#24231F]">temu</span>
          <span className="hidden sm:block text-[10px] font-medium tracking-wide text-[#6A6357] mt-0.5 whitespace-nowrap">
            teman jauh, serasa dekat
          </span>
        </div>
      )}
    </div>
  );
}

export interface AvatarParts {
  hair: number; // 0..7
  hairColor: number; // 0..5
  expression: number; // 0..5
  accessory: number; // 0..7
  skin: number; // 0..4
}

export const AVATAR_SKIN_TONES = ['#FCE0C8', '#F5CFA8', '#E6B386', '#CE9263', '#A96F46'] as const;
export const AVATAR_HAIR_COLORS = ['#24231F', '#4B2E22', '#8B5A3C', '#2F5D4B', '#D97288', '#4A6C9B'] as const;
export const AVATAR_BG_COLORS = [
  '#C96B45',
  '#264A3D',
  '#F4C66A',
  '#F3C7C7',
  '#E07A5F',
  '#4A6B5D',
  '#7C6CA6',
  '#5B8FB9',
  '#D88A9F',
  '#7A9E7E',
] as const;

export const AVATAR_HAIR_LABELS = [
  'Poni Santuy',
  'Bob Manis',
  'Fluffy Keriting',
  'Cepol Lucu',
  'Jambul Keren',
  'Kuping Kucing',
  'Kuping Beruang',
  'Topi Beanie',
] as const;

export const AVATAR_EXPRESSION_LABELS = [
  'Senyum Manis',
  'Ketawa Ceria',
  'Kedip Wink',
  'Mata Bintang',
  'Santuy Cool',
  'Kucing :3',
] as const;

export const AVATAR_ACCESSORY_LABELS = [
  'Polos',
  'Kacamata Bulat',
  'Headphone',
  'Topi Kuning',
  'Kacamata Hitam',
  'Mahkota Mini',
  'Pita Lucu',
  'Bintang Pipi',
] as const;

export function encodeAvatarSeed(parts: AvatarParts): string {
  return `custom:h=${parts.hair},hc=${parts.hairColor},e=${parts.expression},a=${parts.accessory},s=${parts.skin}`;
}

export function decodeAvatarSeed(seed: string): AvatarParts {
  if (seed.startsWith('custom:')) {
    const map: Record<string, number> = {};
    seed
      .slice(7)
      .split(',')
      .forEach((pair) => {
        const [k, v] = pair.split('=');
        if (k && v !== undefined) map[k] = Number(v) || 0;
      });
    return {
      hair: Math.abs(map.h ?? 0) % AVATAR_HAIR_LABELS.length,
      hairColor: Math.abs(map.hc ?? 0) % AVATAR_HAIR_COLORS.length,
      expression: Math.abs(map.e ?? 0) % AVATAR_EXPRESSION_LABELS.length,
      accessory: Math.abs(map.a ?? 0) % AVATAR_ACCESSORY_LABELS.length,
      skin: Math.abs(map.s ?? 1) % AVATAR_SKIN_TONES.length,
    };
  }
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return {
    hair: hash % AVATAR_HAIR_LABELS.length,
    hairColor: (hash >> 3) % 3, // default natural tones for legacy seeds
    expression: (hash >> 5) % AVATAR_EXPRESSION_LABELS.length,
    accessory: (hash >> 8) % AVATAR_ACCESSORY_LABELS.length,
    skin: (hash >> 11) % AVATAR_SKIN_TONES.length,
  };
}

export const AVATAR_PRESETS: { label: string; seed: string; color: string }[] = [
  { label: 'Mochi Kucing', seed: encodeAvatarSeed({ hair: 5, hairColor: 4, expression: 5, accessory: 6, skin: 0 }), color: '#F3C7C7' },
  { label: 'Gamer Santuy', seed: encodeAvatarSeed({ hair: 4, hairColor: 0, expression: 2, accessory: 2, skin: 1 }), color: '#264A3D' },
  { label: 'Beruang Kopi', seed: encodeAvatarSeed({ hair: 6, hairColor: 1, expression: 1, accessory: 0, skin: 2 }), color: '#F4C66A' },
  { label: 'Cepol Bintang', seed: encodeAvatarSeed({ hair: 3, hairColor: 0, expression: 3, accessory: 7, skin: 1 }), color: '#C96B45' },
  { label: 'Anak Beanie', seed: encodeAvatarSeed({ hair: 7, hairColor: 3, expression: 4, accessory: 1, skin: 2 }), color: '#5B8FB9' },
  { label: 'Bob Ceria', seed: encodeAvatarSeed({ hair: 1, hairColor: 1, expression: 0, accessory: 6, skin: 0 }), color: '#D88A9F' },
  { label: 'Fluffy Cool', seed: encodeAvatarSeed({ hair: 2, hairColor: 0, expression: 4, accessory: 4, skin: 3 }), color: '#7C6CA6' },
  { label: 'Raja Mabar', seed: encodeAvatarSeed({ hair: 0, hairColor: 2, expression: 1, accessory: 5, skin: 1 }), color: '#E07A5F' },
  { label: 'Matcha Wink', seed: encodeAvatarSeed({ hair: 1, hairColor: 3, expression: 2, accessory: 1, skin: 0 }), color: '#7A9E7E' },
  { label: 'Kucing Malam', seed: encodeAvatarSeed({ hair: 5, hairColor: 5, expression: 5, accessory: 2, skin: 1 }), color: '#4A6B5D' },
  { label: 'Topi Senja', seed: encodeAvatarSeed({ hair: 0, hairColor: 1, expression: 0, accessory: 3, skin: 4 }), color: '#C96B45' },
  { label: 'Bintang Cepol', seed: encodeAvatarSeed({ hair: 3, hairColor: 4, expression: 3, accessory: 5, skin: 0 }), color: '#F4C66A' },
];

export const TemuAvatar = React.memo(function TemuAvatar({
  seed,
  color = '#C96B45',
  name,
  size = 44,
  speaking = false,
  className = '',
}: {
  seed: string;
  color?: string;
  name: string;
  size?: number;
  speaking?: boolean;
  className?: string;
}) {
  const parts = decodeAvatarSeed(seed);
  const skin = AVATAR_SKIN_TONES[parts.skin];
  const hair = AVATAR_HAIR_COLORS[parts.hairColor];

  return (
    <div
      style={{ width: size, height: size, backgroundColor: color }}
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full ring-2 ring-[#FFFDF9] overflow-hidden select-none shadow-xs ${
        speaking ? 'speaking-ring ring-[#C96B45]' : ''
      } ${className}`}
      title={name}
    >
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-label={name}>
        {/* Soft background sparkles */}
        <circle cx="11" cy="12" r="2.6" fill="#FFF7E8" fillOpacity="0.28" />
        <circle cx="53" cy="15" r="2.2" fill="#FFF7E8" fillOpacity="0.25" />

        {/* Back hair / ears behind head */}
        {parts.hair === 1 && (
          <path d="M16 32c0-11 7-18 16-18s16 7 16 18v11H16V32Z" fill={hair} />
        )}
        {parts.hair === 2 && (
          <g fill={hair}>
            <circle cx="19" cy="24" r="7.5" />
            <circle cx="45" cy="24" r="7.5" />
            <circle cx="25" cy="17" r="7.5" />
            <circle cx="39" cy="17" r="7.5" />
            <circle cx="32" cy="15" r="8" />
            <circle cx="17" cy="33" r="6" />
            <circle cx="47" cy="33" r="6" />
          </g>
        )}
        {parts.hair === 3 && (
          <g fill={hair} stroke="#24231F" strokeWidth="1.2">
            <circle cx="17" cy="17" r="6.5" />
            <circle cx="47" cy="17" r="6.5" />
          </g>
        )}
        {parts.hair === 5 && (
          <g>
            <path d="M17 24L15 11l11 7Z" fill={hair} stroke="#24231F" strokeWidth="1.4" strokeLinejoin="round" />
            <path d="M47 24l2-13-11 7Z" fill={hair} stroke="#24231F" strokeWidth="1.4" strokeLinejoin="round" />
            <path d="M18.5 21.5L17.5 14.5l6.5 4.2Z" fill="#F3C7C7" />
            <path d="M45.5 21.5l1-7-6.5 4.2Z" fill="#F3C7C7" />
          </g>
        )}
        {parts.hair === 6 && (
          <g>
            <circle cx="19" cy="17" r="6" fill={hair} stroke="#24231F" strokeWidth="1.4" />
            <circle cx="45" cy="17" r="6" fill={hair} stroke="#24231F" strokeWidth="1.4" />
            <circle cx="19" cy="17" r="3" fill="#F3C7C7" />
            <circle cx="45" cy="17" r="3" fill="#F3C7C7" />
          </g>
        )}

        {/* Shoulders / Cozy sweater */}
        <path d="M12 64c2-13 10-18 20-18s18 5 20 18H12Z" fill="#FFFDF9" fillOpacity="0.95" />
        <path d="M26 47c2 2.8 10 2.8 12 0" stroke="#24231F" strokeOpacity="0.18" strokeWidth="1.4" fill="none" />

        {/* Head */}
        <circle cx="32" cy="31" r="14" fill={skin} stroke="#24231F" strokeWidth="1.5" />

        {/* Front hair styles */}
        {(parts.hair === 0 || parts.hair === 3 || parts.hair === 5 || parts.hair === 6) && (
          <path
            d="M17.5 30c0-9.5 6.5-15.5 14.5-15.5S46.5 20.5 46.5 30c-3-4.5-8.5-7-14.5-7s-11.5 2.5-14.5 7Z"
            fill={hair}
          />
        )}
        {parts.hair === 1 && (
          <path d="M17.5 29c1-9 7-14.5 14.5-14.5S45.5 20 46.5 29c-4-3-9-4.5-14.5-4.5S21.5 26 17.5 29Z" fill={hair} />
        )}
        {parts.hair === 2 && (
          <path d="M18 27c2-6 7.5-9.5 14-9.5s12 3.5 14 9.5c-4-2.5-9-3.5-14-3.5s-10 1-14 3.5Z" fill={hair} />
        )}
        {parts.hair === 4 && (
          <path
            d="M17.5 29c0-9 5.5-17 15.5-17 7.5 0 13.5 5 13.5 13.5 0 1.5-.3 3-.8 4-3.5-4-8.5-6.2-14.2-6.2-6 0-10.5 2.2-14 5.7Z"
            fill={hair}
          />
        )}
        {parts.hair === 7 && (
          <g>
            <path d="M17 28c0-9 6.5-15 15-15s15 6 15 15H17Z" fill={hair} stroke="#24231F" strokeWidth="1.4" />
            <rect x="16" y="23.5" width="32" height="5.5" rx="2.75" fill="#F4C66A" stroke="#24231F" strokeWidth="1.3" />
            <circle cx="32" cy="11.5" r="3.2" fill="#FFF7E8" stroke="#24231F" strokeWidth="1.2" />
          </g>
        )}

        {/* Blush */}
        <circle cx="23.2" cy="35.2" r="2.4" fill="#F3A6B2" fillOpacity="0.72" />
        <circle cx="40.8" cy="35.2" r="2.4" fill="#F3A6B2" fillOpacity="0.72" />

        {/* Eyes & Expressions */}
        {parts.expression === 0 && (
          <>
            <circle cx="26.8" cy="31" r="2" fill="#24231F" />
            <circle cx="37.2" cy="31" r="2" fill="#24231F" />
            <circle cx="27.4" cy="30.3" r="0.7" fill="#FFFDF9" />
            <circle cx="37.8" cy="30.3" r="0.7" fill="#FFFDF9" />
            <path d="M27.8 36.8c2 2.2 6.4 2.2 8.4 0" stroke="#24231F" strokeWidth="1.7" strokeLinecap="round" fill="none" />
          </>
        )}
        {parts.expression === 1 && (
          <>
            <path d="M24.2 31.2c1.2-2 4-2 5.2 0" stroke="#24231F" strokeWidth="1.8" strokeLinecap="round" fill="none" />
            <path d="M34.6 31.2c1.2-2 4-2 5.2 0" stroke="#24231F" strokeWidth="1.8" strokeLinecap="round" fill="none" />
            <path d="M27.8 36h8.4a4.2 4.2 0 0 1-8.4 0Z" fill="#FFF7E8" stroke="#24231F" strokeWidth="1.4" />
          </>
        )}
        {parts.expression === 2 && (
          <>
            <circle cx="26.8" cy="31" r="2" fill="#24231F" />
            <circle cx="27.4" cy="30.3" r="0.7" fill="#FFFDF9" />
            <path d="M34.8 31.2c1.2-1.8 3.6-1.8 4.8 0" stroke="#24231F" strokeWidth="1.8" strokeLinecap="round" fill="none" />
            <path d="M28.2 36.6c1.8 2 5.8 2 7.6 0" stroke="#24231F" strokeWidth="1.7" strokeLinecap="round" fill="none" />
          </>
        )}
        {parts.expression === 3 && (
          <>
            <path d="M26.8 28.5l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8.8-1.9Z" fill="#24231F" />
            <path d="M37.2 28.5l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8.8-1.9Z" fill="#24231F" />
            <path d="M28.5 36.2h7a3.5 3.5 0 0 1-7 0Z" fill="#E07A5F" stroke="#24231F" strokeWidth="1.3" />
          </>
        )}
        {parts.expression === 4 && (
          <>
            <line x1="24.2" y1="30.2" x2="29.4" y2="30.2" stroke="#24231F" strokeWidth="1.7" strokeLinecap="round" />
            <line x1="34.6" y1="30.2" x2="39.8" y2="30.2" stroke="#24231F" strokeWidth="1.7" strokeLinecap="round" />
            <circle cx="26.8" cy="31.5" r="1.4" fill="#24231F" />
            <circle cx="37.2" cy="31.5" r="1.4" fill="#24231F" />
            <path d="M28.8 37c2.4.8 5.2.3 6.8-1" stroke="#24231F" strokeWidth="1.7" strokeLinecap="round" fill="none" />
          </>
        )}
        {parts.expression === 5 && (
          <>
            <circle cx="26.8" cy="31" r="2" fill="#24231F" />
            <circle cx="37.2" cy="31" r="2" fill="#24231F" />
            <circle cx="27.4" cy="30.3" r="0.7" fill="#FFFDF9" />
            <circle cx="37.8" cy="30.3" r="0.7" fill="#FFFDF9" />
            <path
              d="M27.5 36.2c1 1.6 3.5 1.6 4.5 0 1 1.6 3.5 1.6 4.5 0"
              stroke="#24231F"
              strokeWidth="1.6"
              strokeLinecap="round"
              fill="none"
            />
          </>
        )}

        {/* Accessories */}
        {parts.accessory === 1 && (
          <g stroke="#24231F" strokeWidth="1.4" fill="none">
            <circle cx="26.8" cy="31" r="4.4" />
            <circle cx="37.2" cy="31" r="4.4" />
            <line x1="31.2" y1="31" x2="32.8" y2="31" />
          </g>
        )}
        {parts.accessory === 2 && (
          <g>
            <path d="M16 31a16 16 0 0 1 32 0" stroke="#F4C66A" strokeWidth="3" fill="none" />
            <rect x="13" y="27" width="5" height="10" rx="2.5" fill="#264A3D" stroke="#24231F" strokeWidth="1.3" />
            <rect x="46" y="27" width="5" height="10" rx="2.5" fill="#264A3D" stroke="#24231F" strokeWidth="1.3" />
          </g>
        )}
        {parts.accessory === 3 && (
          <path d="M18 24c4-7 24-7 28 0-8-2-20-2-28 0Z" fill="#F4C66A" stroke="#24231F" strokeWidth="1.4" />
        )}
        {parts.accessory === 4 && (
          <g>
            <rect x="21.5" y="27.5" width="9.5" height="6.2" rx="2" fill="#24231F" />
            <rect x="33" y="27.5" width="9.5" height="6.2" rx="2" fill="#24231F" />
            <line x1="31" y1="30" x2="33" y2="30" stroke="#24231F" strokeWidth="1.6" />
            <line x1="23.5" y1="29.5" x2="26" y2="29.5" stroke="#FFF7E8" strokeWidth="1" strokeLinecap="round" />
            <line x1="35" y1="29.5" x2="37.5" y2="29.5" stroke="#FFF7E8" strokeWidth="1" strokeLinecap="round" />
          </g>
        )}
        {parts.accessory === 5 && (
          <path
            d="M24 18l2-6 6 4 6-4 2 6H24Z"
            fill="#F4C66A"
            stroke="#24231F"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
        )}
        {parts.accessory === 6 && (
          <g transform="translate(40, 17) rotate(18)">
            <ellipse cx="-3.2" cy="0" rx="3.4" ry="2.2" fill="#F3C7C7" stroke="#24231F" strokeWidth="1.1" />
            <ellipse cx="3.2" cy="0" rx="3.4" ry="2.2" fill="#F3C7C7" stroke="#24231F" strokeWidth="1.1" />
            <circle cx="0" cy="0" r="1.5" fill="#C96B45" />
          </g>
        )}
        {parts.accessory === 7 && (
          <path
            d="M41.5 34l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6.6-1.4Z"
            fill="#F4C66A"
            stroke="#24231F"
            strokeWidth="0.6"
          />
        )}
      </svg>
    </div>
  );
});

export function VoiceWaveAnimation({ active = true, color = '#C96B45' }: { active?: boolean; color?: string }) {
  const heights = [10, 20, 14, 24, 12, 18, 9];
  return (
    <div className="inline-flex items-end gap-[3px] h-5" aria-hidden="true">
      {heights.map((h, i) => (
        <span
          key={i}
          style={{
            height: `${h}px`,
            backgroundColor: color,
            animationDelay: `${i * 0.11}s`,
          }}
          className={`w-[3px] rounded-full ${active ? 'voice-bar' : 'opacity-30 scale-y-40'}`}
        />
      ))}
    </div>
  );
}

/**
 * Editorial Hand-Crafted Hero Showcase featuring bespoke gouache artwork
 * seamlessly integrated into the #FFF7E8 cream canvas with gentle floating live hangout notes.
 */
export function HeroNusantaraIllustration() {
  return (
    <div className="relative mx-auto max-w-4xl">
      {/* Main soft paper stage */}
      <div className="relative rounded-[2.25rem] bg-[#FFFDF9] border border-[#24231F]/8 shadow-[0_28px_70px_-32px_rgba(58,42,24,0.22)] p-3 sm:p-5 overflow-hidden">
        <div className="relative rounded-[1.75rem] bg-[#FFF7E8] overflow-hidden">
          <img
            src="/illustrations/hero-hangout.jpg"
            alt="Ilustrasi empat sahabat muda Indonesia dari berbagai kota terhubung di peta Nusantara melalui voice chat dan game di TEMU"
            className="w-full h-auto object-cover block mix-blend-multiply"
          />
        </div>

        {/* Floating delicate live hangout strip — warm, unhurried, non-cluttered */}
        <div className="mt-3 sm:mt-4 flex flex-wrap items-center justify-between gap-3 px-2 sm:px-3 py-1.5">
          <div className="flex items-center gap-3">
            <div className="flex -space-x-2">
              <TemuAvatar seed="nadia" color="#C96B45" name="Nadia" size={32} speaking />
              <TemuAvatar seed="bagas" color="#264A3D" name="Bagas" size={32} />
              <TemuAvatar seed="daffa" color="#F4C66A" name="Daffa" size={32} />
            </div>
            <div className="text-left">
              <div className="text-xs font-bold text-[#24231F]">Angkringan Tugu · Jogja, Bandung, Makassar</div>
              <div className="text-[11px] text-[#6A6357]">Nadia lagi cerita sambil main Impostor Nusantara</div>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-full bg-[#FFF7E8] border border-[#24231F]/8 px-3.5 py-1.5">
            <span className="h-2 w-2 rounded-full bg-[#264A3D] animate-pulse" />
            <span className="text-[11px] font-semibold text-[#264A3D]">Open Mic</span>
            <VoiceWaveAnimation active color="#C96B45" />
          </div>
        </div>
      </div>
    </div>
  );
}
