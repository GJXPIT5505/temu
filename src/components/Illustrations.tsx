import React from 'react';

export function TemuLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div className="relative flex h-9 w-9 items-center justify-center rounded-2xl bg-[#264A3D] shadow-[0_6px_14px_-6px_rgba(38,74,61,0.55)]">
        <svg viewBox="0 0 36 36" className="h-5 w-5" fill="none" aria-hidden="true">
          <circle cx="13.5" cy="17.5" r="6.8" fill="#F4C66A" />
          <circle cx="22.5" cy="17.5" r="6.8" fill="#C96B45" />
          <path d="M18 12.2a6.8 6.8 0 0 0 0 10.6 6.8 6.8 0 0 0 0-10.6Z" fill="#FFF7E8" />
          <circle cx="18" cy="17.5" r="1.8" fill="#264A3D" />
        </svg>
      </div>
      {!compact && (
        <div className="leading-none">
          <span className="block text-[19px] font-extrabold tracking-tight text-[#24231F]">temu</span>
          <span className="block text-[10px] font-medium tracking-wide text-[#6A6357] mt-0.5">
            teman jauh, serasa dekat
          </span>
        </div>
      )}
    </div>
  );
}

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
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const skinTones = ['#F5CFA8', '#E9B78B', '#D99E72', '#C6865A', '#F1C6A0'];
  const hairColors = ['#24231F', '#3A281E', '#2A2522', '#4A2C2A'];
  const accessory = hash % 4;
  const skin = skinTones[hash % skinTones.length];
  const hair = hairColors[(hash >> 3) % hairColors.length];
  const smileType = (hash >> 5) % 2;

  return (
    <div
      style={{ width: size, height: size, backgroundColor: color }}
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full ring-2 ring-[#FFFDF9] overflow-hidden select-none shadow-xs ${
        speaking ? 'speaking-ring ring-[#C96B45]' : ''
      } ${className}`}
      title={name}
    >
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-label={name}>
        <circle cx="12" cy="12" r="3" fill="#FFF7E8" fillOpacity="0.22" />
        <circle cx="52" cy="16" r="2.5" fill="#FFF7E8" fillOpacity="0.22" />
        <path d="M12 64c2-13 10-18 20-18s18 5 20 18H12Z" fill="#FFFDF9" fillOpacity="0.94" />
        <circle cx="32" cy="30" r="14" fill={skin} stroke="#24231F" strokeWidth="1.6" />
        <path
          d="M17.5 29c0-9.5 6.5-15.5 14.5-15.5S46.5 19.5 46.5 29c-3-4.5-8.5-7-14.5-7s-11.5 2.5-14.5 7Z"
          fill={hair}
        />
        {accessory === 2 && (
          <g>
            <path d="M16 30a16 16 0 0 1 32 0" stroke="#F4C66A" strokeWidth="3.2" fill="none" />
            <rect x="13" y="26" width="5" height="10" rx="2.5" fill="#264A3D" stroke="#24231F" strokeWidth="1.3" />
            <rect x="46" y="26" width="5" height="10" rx="2.5" fill="#264A3D" stroke="#24231F" strokeWidth="1.3" />
          </g>
        )}
        {accessory === 3 && (
          <path d="M18 23c4-7 24-7 28 0-8-2-20-2-28 0Z" fill="#F4C66A" stroke="#24231F" strokeWidth="1.4" />
        )}
        <circle cx="27" cy="30" r="1.9" fill="#24231F" />
        <circle cx="37" cy="30" r="1.9" fill="#24231F" />
        {accessory === 1 && (
          <g stroke="#24231F" strokeWidth="1.4" fill="none">
            <rect x="22.5" y="26.5" width="8.5" height="6.5" rx="2" />
            <rect x="33" y="26.5" width="8.5" height="6.5" rx="2" />
            <line x1="31" y1="29.5" x2="33" y2="29.5" />
          </g>
        )}
        <circle cx="23.5" cy="34.5" r="2.2" fill="#F3C7C7" fillOpacity="0.88" />
        <circle cx="40.5" cy="34.5" r="2.2" fill="#F3C7C7" fillOpacity="0.88" />
        {smileType === 0 ? (
          <path d="M27.8 36.2c2 2.2 6.4 2.2 8.4 0" stroke="#24231F" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        ) : (
          <path d="M28.5 36h7a3.5 3.5 0 0 1-7 0Z" fill="#FFF7E8" stroke="#24231F" strokeWidth="1.4" />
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
