import React, { useState } from 'react';
import { Shuffle } from 'lucide-react';
import {
  AVATAR_ACCESSORY_LABELS,
  AVATAR_BG_COLORS,
  AVATAR_EXPRESSION_LABELS,
  AVATAR_HAIR_COLORS,
  AVATAR_HAIR_LABELS,
  AVATAR_PRESETS,
  AVATAR_SKIN_TONES,
  decodeAvatarSeed,
  encodeAvatarSeed,
  TemuAvatar,
  type AvatarParts,
} from './Illustrations';

type CustomTab = 'preset' | 'hair' | 'expression' | 'accessory' | 'color';

export function AvatarCustomizer({
  seed,
  color,
  name,
  onChange,
  compact = false,
}: {
  seed: string;
  color: string;
  name: string;
  onChange: (nextSeed: string, nextColor: string) => void;
  compact?: boolean;
}) {
  const [tab, setTab] = useState<CustomTab>('preset');
  const parts = decodeAvatarSeed(seed);

  const updatePart = (patch: Partial<AvatarParts>) => {
    onChange(encodeAvatarSeed({ ...parts, ...patch }), color);
  };

  const randomize = () => {
    const nextParts: AvatarParts = {
      hair: Math.floor(Math.random() * AVATAR_HAIR_LABELS.length),
      hairColor: Math.floor(Math.random() * AVATAR_HAIR_COLORS.length),
      expression: Math.floor(Math.random() * AVATAR_EXPRESSION_LABELS.length),
      accessory: Math.floor(Math.random() * AVATAR_ACCESSORY_LABELS.length),
      skin: Math.floor(Math.random() * AVATAR_SKIN_TONES.length),
    };
    const nextColor = AVATAR_BG_COLORS[Math.floor(Math.random() * AVATAR_BG_COLORS.length)];
    onChange(encodeAvatarSeed(nextParts), nextColor);
  };

  return (
    <div className="rounded-2xl bg-[#FFFBEF] border border-[#24231F]/12 p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <TemuAvatar seed={seed} color={color} name={name || 'Avatar TEMU'} size={compact ? 54 : 68} />
          <div>
            <div className="text-xs font-extrabold text-[#24231F]">Kustomisasi Avatar Lucu</div>
            <div className="text-[11px] text-[#6A6357]">
              Pilih karakter siap pakai atau racik gaya sendiri!
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={randomize}
          className="temu-btn-secondary rounded-xl px-3 py-1.5 text-[11px] font-bold inline-flex items-center gap-1.5 shrink-0"
        >
          <Shuffle className="h-3.5 w-3.5" /> Acak
        </button>
      </div>

      {/* Category tabs */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: 'preset', label: 'Karakter Siap Pilih' },
            { id: 'hair', label: 'Rambut & Kuping' },
            { id: 'expression', label: 'Ekspresi' },
            { id: 'accessory', label: 'Aksesoris' },
            { id: 'color', label: 'Warna' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
              tab === t.id
                ? 'bg-[#264A3D] text-[#FFFDF9] border-[#264A3D]'
                : 'bg-white text-[#5C574D] border-[#24231F]/12 hover:border-[#C96B45]/40'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab panels */}
      {tab === 'preset' && (
        <div className={`grid ${compact ? 'grid-cols-4 sm:grid-cols-6' : 'grid-cols-4 sm:grid-cols-6'} gap-2`}>
          {AVATAR_PRESETS.map((p) => {
            const selected = seed === p.seed && color === p.color;
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => onChange(p.seed, p.color)}
                className={`flex flex-col items-center gap-1 rounded-xl p-1.5 border transition ${
                  selected
                    ? 'bg-[#F4C66A]/45 border-[#24231F] scale-[1.03]'
                    : 'bg-white border-[#24231F]/10 hover:border-[#C96B45]/50'
                }`}
              >
                <TemuAvatar seed={p.seed} color={p.color} name={p.label} size={compact ? 38 : 44} />
                <span className="text-[10px] font-bold text-[#24231F] truncate w-full text-center">{p.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {tab === 'hair' && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {AVATAR_HAIR_LABELS.map((label, idx) => (
              <button
                key={label}
                type="button"
                onClick={() => updatePart({ hair: idx })}
                className={`flex items-center gap-2 rounded-xl p-1.5 border text-left transition ${
                  parts.hair === idx
                    ? 'bg-[#F4C66A]/45 border-[#24231F]'
                    : 'bg-white border-[#24231F]/10 hover:border-[#C96B45]/40'
                }`}
              >
                <TemuAvatar
                  seed={encodeAvatarSeed({ ...parts, hair: idx })}
                  color={color}
                  name={label}
                  size={30}
                />
                <span className="text-[11px] font-bold truncate">{label}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-[#6A6357]">Warna Rambut:</span>
            <div className="flex gap-1.5">
              {AVATAR_HAIR_COLORS.map((hc, idx) => (
                <button
                  key={hc}
                  type="button"
                  onClick={() => updatePart({ hairColor: idx })}
                  style={{ backgroundColor: hc }}
                  className={`h-6 w-6 rounded-full border-2 ${
                    parts.hairColor === idx ? 'border-[#C96B45] scale-110' : 'border-white'
                  }`}
                  aria-label={`Warna rambut ${idx + 1}`}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'expression' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
          {AVATAR_EXPRESSION_LABELS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => updatePart({ expression: idx })}
              className={`flex items-center gap-2 rounded-xl p-1.5 border text-left transition ${
                parts.expression === idx
                  ? 'bg-[#F4C66A]/45 border-[#24231F]'
                  : 'bg-white border-[#24231F]/10 hover:border-[#C96B45]/40'
              }`}
            >
              <TemuAvatar
                seed={encodeAvatarSeed({ ...parts, expression: idx })}
                color={color}
                name={label}
                size={30}
              />
              <span className="text-[11px] font-bold truncate">{label}</span>
            </button>
          ))}
        </div>
      )}

      {tab === 'accessory' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {AVATAR_ACCESSORY_LABELS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => updatePart({ accessory: idx })}
              className={`flex items-center gap-2 rounded-xl p-1.5 border text-left transition ${
                parts.accessory === idx
                  ? 'bg-[#F4C66A]/45 border-[#24231F]'
                  : 'bg-white border-[#24231F]/10 hover:border-[#C96B45]/40'
              }`}
            >
              <TemuAvatar
                seed={encodeAvatarSeed({ ...parts, accessory: idx })}
                color={color}
                name={label}
                size={30}
              />
              <span className="text-[11px] font-bold truncate">{label}</span>
            </button>
          ))}
        </div>
      )}

      {tab === 'color' && (
        <div className="space-y-2.5">
          <div>
            <div className="text-[11px] font-bold text-[#6A6357] mb-1.5">Warna Latar</div>
            <div className="flex flex-wrap gap-2">
              {AVATAR_BG_COLORS.map((bg) => (
                <button
                  key={bg}
                  type="button"
                  onClick={() => onChange(seed, bg)}
                  style={{ backgroundColor: bg }}
                  className={`h-7 w-7 rounded-full border-2 transition ${
                    color === bg ? 'border-[#24231F] scale-110' : 'border-white'
                  }`}
                  aria-label={`Warna latar ${bg}`}
                />
              ))}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-bold text-[#6A6357] mb-1.5">Warna Kulit</div>
            <div className="flex flex-wrap gap-2">
              {AVATAR_SKIN_TONES.map((sk, idx) => (
                <button
                  key={sk}
                  type="button"
                  onClick={() => updatePart({ skin: idx })}
                  style={{ backgroundColor: sk }}
                  className={`h-7 w-7 rounded-full border-2 transition ${
                    parts.skin === idx ? 'border-[#24231F] scale-110' : 'border-white'
                  }`}
                  aria-label={`Warna kulit ${idx + 1}`}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
