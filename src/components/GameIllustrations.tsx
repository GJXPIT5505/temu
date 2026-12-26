import React from 'react';
import type { GameId } from '../../shared/types';

// Reusable cute kawaii-editorial face helper for consistent charming hand-crafted style
function CuteFace({
  cx,
  cy,
  scale = 1,
  mood = 'happy',
}: {
  cx: number;
  cy: number;
  scale?: number;
  mood?: 'happy' | 'wink' | 'surprised' | 'nervous' | 'sing' | 'cool';
}) {
  return (
    <g transform={`translate(${cx}, ${cy}) scale(${scale})`}>
      {/* Rosy blush cheeks */}
      <ellipse cx="-10" cy="3.5" rx="3.8" ry="2.2" fill="#F3C7C7" opacity="0.9" />
      <ellipse cx="10" cy="3.5" rx="3.8" ry="2.2" fill="#F3C7C7" opacity="0.9" />
      {/* Eyes */}
      {mood === 'wink' ? (
        <>
          <circle cx="-6.5" cy="-1.5" r="2.2" fill="#24231F" />
          <path d="M4 -1.5 Q6.5 -4 9 -1.5" stroke="#24231F" strokeWidth="2" strokeLinecap="round" fill="none" />
        </>
      ) : mood === 'cool' ? (
        <>
          <rect x="-11.5" y="-5" width="9.5" height="6" rx="2.5" fill="#24231F" />
          <rect x="2" y="-5" width="9.5" height="6" rx="2.5" fill="#24231F" />
          <line x1="-2" y1="-2" x2="2" y2="-2" stroke="#24231F" strokeWidth="2" />
        </>
      ) : (
        <>
          <circle cx="-6.5" cy="-1.5" r="2.3" fill="#24231F" />
          <circle cx="-5.8" cy="-2.2" r="0.7" fill="#FFF7E8" />
          <circle cx="6.5" cy="-1.5" r="2.3" fill="#24231F" />
          <circle cx="7.2" cy="-2.2" r="0.7" fill="#FFF7E8" />
        </>
      )}
      {/* Mouth */}
      {mood === 'surprised' ? (
        <circle cx="0" cy="4.5" r="2.5" fill="#C96B45" stroke="#24231F" strokeWidth="1.5" />
      ) : mood === 'nervous' ? (
        <>
          <path d="M-4 4.5 Q-2 2.8 0 4.5 Q2 6.2 4 4.5" stroke="#24231F" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <path d="M13 -8 Q15 -4 13 -2 Q11 -4 13 -8 Z" fill="#93C5FD" stroke="#24231F" strokeWidth="1.2" />
        </>
      ) : mood === 'sing' ? (
        <ellipse cx="0" cy="4.5" rx="3.4" ry="3.8" fill="#C96B45" stroke="#24231F" strokeWidth="1.6" />
      ) : (
        <path d="M-4 3 Q0 7 4 3" stroke="#24231F" strokeWidth="1.9" strokeLinecap="round" fill="none" />
      )}
    </g>
  );
}

const BG_TINTS: Record<string, string> = {
  terracotta: 'linear-gradient(155deg, #FFF3EB 0%, #FBD9C9 100%)',
  forest: 'linear-gradient(155deg, #F0FAF4 0%, #CBEAD7 100%)',
  yellow: 'linear-gradient(155deg, #FFFBEF 0%, #FCE7AD 100%)',
  pink: 'linear-gradient(155deg, #FFF3F6 0%, #FAD6DF 100%)',
};

export const GameIllustration = React.memo(function GameIllustration({
  gameId,
  accent = 'yellow',
  compact = false,
  className = '',
}: {
  gameId: GameId;
  accent?: 'terracotta' | 'forest' | 'yellow' | 'pink';
  compact?: boolean;
  className?: string;
}) {
  const bg = BG_TINTS[accent] ?? BG_TINTS.yellow;

  const renderArt = () => {
    switch (gameId) {
      // 000. MAIN BOLA KAMPUNG 3D — Kampung grass field, Sandal Swallow goalposts, soccer ball & chicken!
      case 'bola-kampung':
        return (
          <g>
            {/* Afternoon Golden Sky + Lush Kampung Pitch */}
            <rect x="10" y="12" width="140" height="90" rx="16" fill="#7DD3FC" stroke="#24231F" strokeWidth="2.2" />
            <rect x="10" y="54" width="140" height="48" rx="12" fill="#398A3F" stroke="#24231F" strokeWidth="2.2" />
            {/* Mini Red-Yellow Warmindo Roof in Background */}
            <rect x="24" y="34" width="38" height="22" rx="4" fill="#FACC15" stroke="#24231F" strokeWidth="1.6" />
            <rect x="21" y="28" width="44" height="9" rx="3" fill="#C81E2B" stroke="#24231F" strokeWidth="1.6" />
            {/* Iconic Sandal Swallow Goalposts (Blue & Red Flip-Flops!) */}
            <rect x="114" y="42" width="11" height="26" rx="5.5" fill="#FFFFFF" stroke="#24231F" strokeWidth="1.8" />
            <path d="M116 58 L119.5 48 L123 58" fill="none" stroke="#1D4ED8" strokeWidth="2.2" strokeLinecap="round" />
            <rect x="132" y="48" width="11" height="26" rx="5.5" fill="#FFFFFF" stroke="#24231F" strokeWidth="1.8" />
            <path d="M134 64 L137.5 54 L141 64" fill="none" stroke="#DC2626" strokeWidth="2.2" strokeLinecap="round" />
            {/* Blazing Jurus Fire Trail */}
            <path d="M36 76 Q58 62 76 68" stroke="#F59E0B" strokeWidth="7" strokeLinecap="round" opacity="0.7" />
            {/* Classic Hex Soccer Ball with Cute Wink */}
            <circle cx="80" cy="68" r="16" fill="#FFFDF8" stroke="#24231F" strokeWidth="2.2" />
            <circle cx="71" cy="59" r="3.2" fill="#24231F" />
            <circle cx="89" cy="60" r="3.2" fill="#24231F" />
            <CuteFace cx={80} cy={70} scale={0.78} mood="wink" />
            {/* Tiny Kampung Chicken spectator */}
            <circle cx="42" cy="84" r="6" fill="#FFFDF8" stroke="#24231F" strokeWidth="1.6" />
            <path d="M40 77 L42 74 L44 77" fill="#DC2626" />
          </g>
        );

      // 00. BILYAR NUSANTARA 3D — Emerald pool table, 8-ball, glossy balls & wooden cue stick
      case 'bilyar-nusantara':
        return (
          <g>
            {/* 3D Wood Pool Table Frame */}
            <rect x="16" y="22" width="128" height="72" rx="14" fill="#5C361B" stroke="#24231F" strokeWidth="2.4" />
            <rect x="24" y="30" width="112" height="56" rx="8" fill="#1F6D4D" stroke="#D9B272" strokeWidth="1.6" />
            {/* 6 Corner/Side Pockets */}
            {[
              [26, 32],
              [80, 30],
              [134, 32],
              [26, 84],
              [80, 86],
              [134, 84],
            ].map(([px, py]) => (
              <circle key={`${px}-${py}`} cx={px} cy={py} r="5" fill="#18181B" stroke="#F4C66A" strokeWidth="1" />
            ))}
            {/* Cue Stick angled */}
            <line x1="20" y1="88" x2="62" y2="63" stroke="#E5B975" strokeWidth="5" strokeLinecap="round" />
            <line x1="20" y1="88" x2="38" y2="77" stroke="#3B2314" strokeWidth="5.4" strokeLinecap="round" />
            {/* White Cue Ball */}
            <circle cx="72" cy="58" r="10" fill="#FFFDF8" stroke="#24231F" strokeWidth="2" />
            <circle cx="69" cy="54" r="2.5" fill="#FFFFFF" />
            {/* Hero 8-Ball with Cute Face */}
            <circle cx="102" cy="55" r="14" fill="#24231F" stroke="#F4C66A" strokeWidth="1.8" />
            <circle cx="102" cy="52" r="6.5" fill="#FFFDF8" />
            <text x="102" y="55" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#24231F">8</text>
            {/* Colored Accent Balls */}
            <circle cx="118" cy="70" r="8" fill="#DC2626" stroke="#24231F" strokeWidth="1.8" />
            <circle cx="117" cy="43" r="8" fill="#F4C21D" stroke="#24231F" strokeWidth="1.8" />
          </g>
        );

      // 0a. CATUR NUSANTARA — Luxury 3D chessboard corner + royal King & cute Knight
      case 'catur-nusantara':
        return (
          <g>
            {/* 3D Tilted Chessboard Base */}
            <polygon points="22,72 80,44 138,72 80,100" fill="#4E341E" stroke="#24231F" strokeWidth="2.2" strokeLinejoin="round" />
            <polygon points="22,72 80,100 80,106 22,78" fill="#2E1E10" stroke="#24231F" strokeWidth="1.8" strokeLinejoin="round" />
            <polygon points="138,72 80,100 80,106 138,78" fill="#1F1309" stroke="#24231F" strokeWidth="1.8" strokeLinejoin="round" />
            {/* Checkered top tiles */}
            <polygon points="80,48 106,61 80,74 54,61" fill="#FFF7E8" />
            <polygon points="54,61 80,74 54,87 28,74" fill="#264A3D" />
            <polygon points="106,61 132,74 106,87 80,74" fill="#264A3D" />
            <polygon points="80,74 106,87 80,98 54,87" fill="#FFF7E8" />
            {/* White King (Left) */}
            <g transform="translate(56, 36)">
              <ellipse cx="0" cy="36" rx="14" ry="5" fill="#FFFDF8" stroke="#24231F" strokeWidth="2" />
              <path d="M-10 35 L-7 16 H7 L10 35 Z" fill="#FFFDF8" stroke="#24231F" strokeWidth="2" />
              <circle cx="0" cy="12" r="9" fill="#FFFDF8" stroke="#24231F" strokeWidth="2" />
              <path d="M0 -4 V4 M-4 0 H4" stroke="#D9962B" strokeWidth="2.8" strokeLinecap="round" />
              <CuteFace cx={0} cy={13} scale={0.62} mood="happy" />
            </g>
            {/* Dark Emerald/Gold Queen-Knight (Right) */}
            <g transform="translate(103, 40)">
              <ellipse cx="0" cy="34" rx="13" ry="4.5" fill="#24231F" stroke="#F4C66A" strokeWidth="1.6" />
              <path d="M-9 33 L-6 15 H6 L9 33 Z" fill="#24231F" stroke="#F4C66A" strokeWidth="1.6" />
              <polygon points="-10,15 -13,4 -4,10 0,1 4,10 13,4 10,15" fill="#264A3D" stroke="#F4C66A" strokeWidth="1.6" strokeLinejoin="round" />
              <circle cx="0" cy="0" r="2.4" fill="#F4C66A" />
              <circle cx="-4" cy="21" r="1.6" fill="#F4C66A" />
              <circle cx="4" cy="21" r="1.6" fill="#F4C66A" />
              <path d="M-3 25 Q0 28 3 25" stroke="#F4C66A" strokeWidth="1.5" fill="none" strokeLinecap="round" />
            </g>
          </g>
        );

      // 0. KARTU SATU — Fanned colorful UNO-style cards with cute face & +4 sparkle
      case 'kartu-satu':
        return (
          <g>
            <circle cx="80" cy="60" r="44" fill="#F4C66A" opacity="0.28" />
            {/* Left Blue Card */}
            <g transform="translate(26, 26) rotate(-18 22 32)">
              <rect width="46" height="66" rx="10" fill="#2563EB" stroke="#24231F" strokeWidth="2.2" />
              <rect x="4" y="4" width="38" height="58" rx="7" fill="none" stroke="#FFF7E8" strokeWidth="1.4" opacity="0.85" />
              <text x="23" y="42" textAnchor="middle" fontSize="20" fontWeight="900" fill="#FFF7E8">+2</text>
            </g>
            {/* Right Green Card */}
            <g transform="translate(88, 26) rotate(18 22 32)">
              <rect width="46" height="66" rx="10" fill="#228B5B" stroke="#24231F" strokeWidth="2.2" />
              <rect x="4" y="4" width="38" height="58" rx="7" fill="none" stroke="#FFF7E8" strokeWidth="1.4" opacity="0.85" />
              <text x="23" y="42" textAnchor="middle" fontSize="20" fontWeight="900" fill="#FFF7E8">⇄</text>
            </g>
            {/* Center Hero Red Card */}
            <g transform="translate(56, 18)">
              <rect width="48" height="72" rx="11" fill="#DC3545" stroke="#24231F" strokeWidth="2.4" />
              <ellipse cx="24" cy="36" rx="17" ry="25" transform="rotate(-18 24 36)" fill="#FFF7E8" opacity="0.94" />
              <text x="24" y="34" textAnchor="middle" fontSize="14" fontWeight="900" fill="#DC3545">1</text>
              <CuteFace cx={24} cy={47} scale={0.78} mood="wink" />
            </g>
            {/* Wild +4 mini badge */}
            <g transform="translate(110, 14) rotate(8)">
              <rect width="30" height="22" rx="7" fill="#24231F" stroke="#F4C66A" strokeWidth="1.6" />
              <text x="15" y="15" textAnchor="middle" fontSize="11" fontWeight="900" fill="#F4C66A">+4</text>
            </g>
          </g>
        );

      // 1. TEBAK KATA — Cute smiling speech bubble & tiny floating letter tiles
      case 'tebak-kata':
        return (
          <g>
            <circle cx="34" cy="30" r="14" fill="#F4C66A" opacity="0.45" />
            <rect x="26" y="26" width="84" height="58" rx="22" fill="#FFFDF8" stroke="#24231F" strokeWidth="2.2" />
            <path d="M52 84 L42 98 L68 84 Z" fill="#FFFDF8" stroke="#24231F" strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M50 82 L68 82" stroke="#FFFDF8" strokeWidth="3.5" />
            <CuteFace cx={68} cy={55} scale={1.15} mood="wink" />
            {/* Cute letter tiles */}
            <g transform="translate(106, 20) rotate(10)">
              <rect width="26" height="26" rx="7" fill="#F4C66A" stroke="#24231F" strokeWidth="2" />
              <text x="13" y="18" textAnchor="middle" fontSize="14" fontWeight="800" fill="#24231F">A</text>
            </g>
            <g transform="translate(114, 56) rotate(-8)">
              <rect width="26" height="26" rx="7" fill="#C96B45" stroke="#24231F" strokeWidth="2" />
              <text x="13" y="18" textAnchor="middle" fontSize="14" fontWeight="800" fill="#FFF7E8">?</text>
            </g>
          </g>
        );

      // 2. SIAPA AKU? — Adorable little ghost/character with sticky note on forehead
      case 'siapa-aku':
        return (
          <g>
            <ellipse cx="80" cy="98" rx="34" ry="7" fill="#264A3D" opacity="0.12" />
            <path
              d="M46 92 C46 50, 52 34, 80 34 C108 34, 114 50, 114 92 C106 86, 98 95, 90 89 C82 95, 76 86, 68 92 C60 86, 52 95, 46 92 Z"
              fill="#FFFDF8"
              stroke="#24231F"
              strokeWidth="2.2"
            />
            {/* Yellow sticky note on forehead */}
            <g transform="translate(62, 26) rotate(-6)">
              <rect width="34" height="22" rx="4" fill="#F4C66A" stroke="#24231F" strokeWidth="2" />
              <text x="17" y="16" textAnchor="middle" fontSize="14" fontWeight="800" fill="#24231F">?</text>
            </g>
            <CuteFace cx={80} cy={66} scale={1.1} mood="surprised" />
            <circle cx="34" cy="44" r="4" fill="#F3C7C7" />
            <circle cx="128" cy="36" r="5" fill="#F4C66A" />
          </g>
        );

      // 3. TRUTH OR DARE — Twin playful tilted playing cards (Heart & Sparkle Flame)
      case 'truth-or-dare':
        return (
          <g>
            <g transform="translate(32, 24) rotate(-11)">
              <rect width="50" height="68" rx="12" fill="#264A3D" stroke="#24231F" strokeWidth="2.2" />
              <circle cx="25" cy="34" r="14" fill="#FFF7E8" />
              <CuteFace cx={25} cy={34} scale={0.72} mood="happy" />
            </g>
            <g transform="translate(76, 20) rotate(9)">
              <rect width="50" height="68" rx="12" fill="#C96B45" stroke="#24231F" strokeWidth="2.2" />
              <circle cx="25" cy="34" r="14" fill="#F4C66A" />
              <CuteFace cx={25} cy={34} scale={0.72} mood="wink" />
            </g>
            <path d="M80 12 L82 18 L88 20 L82 22 L80 28 L78 22 L72 20 L78 18 Z" fill="#F4C66A" stroke="#24231F" strokeWidth="1.4" />
          </g>
        );

      // 4. IMPOSTOR NUSANTARA — Three cute blob buddies, one sweating wearing fake mustache
      case 'impostor-nusantara':
        return (
          <g>
            {/* Left warga */}
            <path d="M22 92 C22 60, 26 48, 44 48 C62 48, 66 60, 66 92 Z" fill="#264A3D" stroke="#24231F" strokeWidth="2" />
            <circle cx="44" cy="66" r="12" fill="#FFF7E8" />
            <CuteFace cx={44} cy={66} scale={0.7} mood="happy" />
            {/* Right warga */}
            <path d="M94 92 C94 60, 98 48, 116 48 C134 48, 138 60, 138 92 Z" fill="#F4C66A" stroke="#24231F" strokeWidth="2" />
            <circle cx="116" cy="66" r="12" fill="#FFF7E8" />
            <CuteFace cx={116} cy={66} scale={0.7} mood="happy" />
            {/* Center Impostor with detective hat & sweat drop */}
            <path d="M56 96 C56 54, 62 40, 80 40 C98 40, 104 54, 104 96 Z" fill="#C96B45" stroke="#24231F" strokeWidth="2.2" />
            <ellipse cx="80" cy="40" rx="22" ry="5" fill="#24231F" />
            <path d="M66 40 C68 24, 92 24, 94 40 Z" fill="#24231F" />
            <circle cx="80" cy="64" r="14" fill="#FFF7E8" />
            <CuteFace cx={80} cy={64} scale={0.85} mood="nervous" />
          </g>
        );

      // 5. SAMBUNG KATA — Adorable round cartoon time-bomb with sparkling fuse & happy face
      case 'sambung-kata':
        return (
          <g>
            <path d="M84 32 C92 18, 106 16, 114 24" stroke="#24231F" strokeWidth="2.4" strokeLinecap="round" fill="none" />
            {/* Spark */}
            <path d="M116 14 L119 21 L126 23 L119 26 L116 33 L113 26 L106 23 L113 21 Z" fill="#F4C66A" stroke="#24231F" strokeWidth="1.5" />
            <rect x="70" y="29" width="20" height="10" rx="4" fill="#C96B45" stroke="#24231F" strokeWidth="2" />
            <circle cx="80" cy="66" r="30" fill="#264A3D" stroke="#24231F" strokeWidth="2.2" />
            <path d="M62 49 A22 22 0 0 1 76 42" stroke="#FFF7E8" strokeWidth="2.5" strokeLinecap="round" opacity="0.5" fill="none" />
            <circle cx="80" cy="68" r="18" fill="#FFF7E8" />
            <CuteFace cx={80} cy={68} scale={0.95} mood="surprised" />
          </g>
        );

      // 6. GAMBAR & TEBAK — Smiling sketchbook + cute dancing paintbrush
      case 'gambar-dan-tebak':
        return (
          <g>
            <rect x="30" y="24" width="76" height="68" rx="12" fill="#FFFDF8" stroke="#24231F" strokeWidth="2.2" />
            {/* Spiral binding */}
            {[36, 48, 60, 72, 84].map((x) => (
              <circle key={x} cx={x} cy="24" r="3.2" fill="#F4C66A" stroke="#24231F" strokeWidth="1.5" />
            ))}
            {/* Cute doodle sun & hills inside sketchbook */}
            <path d="M40 76 Q56 54 72 72 Q84 58 96 76 Z" fill="#264A3D" opacity="0.22" />
            <circle cx="54" cy="46" r="8" fill="#F4C66A" />
            <CuteFace cx={70} cy={62} scale={0.85} mood="happy" />
            {/* Paintbrush character */}
            <g transform="translate(114, 34) rotate(22)">
              <rect x="-5" y="14" width="10" height="44" rx="5" fill="#C96B45" stroke="#24231F" strokeWidth="2" />
              <rect x="-6" y="8" width="12" height="9" rx="2" fill="#F4C66A" stroke="#24231F" strokeWidth="1.8" />
              <path d="M-6 8 C-7 -4, 0 -10, 6 -6 C8 0, 7 5, 6 8 Z" fill="#264A3D" stroke="#24231F" strokeWidth="1.8" />
            </g>
          </g>
        );

      // 7. KATA TERLARANG — Cute blushing alarm buzzer character with "shhh" sparkle
      case 'kata-terlarang':
        return (
          <g>
            <rect x="38" y="76" width="84" height="18" rx="9" fill="#24231F" />
            <path d="M46 76 C46 42, 114 42, 114 76 Z" fill="#C96B45" stroke="#24231F" strokeWidth="2.2" />
            <circle cx="80" cy="60" r="15" fill="#FFF7E8" />
            <CuteFace cx={80} cy={60} scale={0.85} mood="surprised" />
            {/* Sound pop lines */}
            <line x1="80" y1="22" x2="80" y2="32" stroke="#F4C66A" strokeWidth="3" strokeLinecap="round" />
            <line x1="54" y1="28" x2="60" y2="36" stroke="#F4C66A" strokeWidth="3" strokeLinecap="round" />
            <line x1="106" y1="28" x2="100" y2="36" stroke="#F4C66A" strokeWidth="3" strokeLinecap="round" />
          </g>
        );

      // 8. RANKING TEMAN — Cute golden trophy & 1-2-3 mini podium
      case 'ranking-teman':
        return (
          <g>
            <rect x="28" y="64" width="32" height="30" rx="6" fill="#F3C7C7" stroke="#24231F" strokeWidth="2" />
            <rect x="62" y="48" width="36" height="46" rx="6" fill="#F4C66A" stroke="#24231F" strokeWidth="2.2" />
            <rect x="100" y="72" width="32" height="22" rx="6" fill="#264A3D" stroke="#24231F" strokeWidth="2" />
            <text x="44" y="83" textAnchor="middle" fontSize="13" fontWeight="800" fill="#24231F">2</text>
            <text x="80" y="75" textAnchor="middle" fontSize="15" fontWeight="800" fill="#24231F">1</text>
            <text x="116" y="87" textAnchor="middle" fontSize="12" fontWeight="800" fill="#FFF7E8">3</text>
            {/* Cute star mascot on top of #1 */}
            <circle cx="80" cy="31" r="15" fill="#FFFDF8" stroke="#24231F" strokeWidth="2" />
            <CuteFace cx={80} cy={31} scale={0.78} mood="happy" />
          </g>
        );

      // 9. TEBAK EMOJI — Trio of squishy joyful emoji dumplings
      case 'tebak-emoji':
        return (
          <g>
            <circle cx="48" cy="64" r="22" fill="#F3C7C7" stroke="#24231F" strokeWidth="2" />
            <CuteFace cx={48} cy={64} scale={0.85} mood="wink" />
            <circle cx="112" cy="64" r="22" fill="#264A3D" stroke="#24231F" strokeWidth="2" />
            <circle cx="112" cy="64" r="14" fill="#FFF7E8" />
            <CuteFace cx={112} cy={64} scale={0.7} mood="surprised" />
            <circle cx="80" cy="52" r="26" fill="#F4C66A" stroke="#24231F" strokeWidth="2.2" />
            <CuteFace cx={80} cy={52} scale={1.05} mood="happy" />
          </g>
        );

      // 10. WOULD YOU RATHER — Cute balance scale holding a coffee cup & noodle bowl
      case 'would-you-rather':
        return (
          <g>
            <line x1="80" y1="30" x2="80" y2="88" stroke="#24231F" strokeWidth="3" strokeLinecap="round" />
            <rect x="60" y="86" width="40" height="8" rx="4" fill="#264A3D" stroke="#24231F" strokeWidth="2" />
            <line x1="34" y1="42" x2="126" y2="34" stroke="#24231F" strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="80" cy="38" r="7" fill="#F4C66A" stroke="#24231F" strokeWidth="2" />
            {/* Left cute option */}
            <circle cx="40" cy="64" r="18" fill="#C96B45" stroke="#24231F" strokeWidth="2" />
            <CuteFace cx={40} cy={64} scale={0.78} mood="happy" />
            {/* Right cute option */}
            <circle cx="120" cy="56" r="18" fill="#F4C66A" stroke="#24231F" strokeWidth="2" />
            <CuteFace cx={120} cy={56} scale={0.78} mood="wink" />
          </g>
        );

      // 11. BALAP KELERENG — Glossy cute striped glass marbles racing with speed lines
      case 'balap-kelereng':
        return (
          <g>
            <path d="M18 84 Q80 72 142 84" stroke="#C96B45" strokeWidth="3" strokeDasharray="6 5" fill="none" />
            {/* Back marble */}
            <circle cx="48" cy="62" r="19" fill="#264A3D" stroke="#24231F" strokeWidth="2" />
            <path d="M36 52 Q48 64 58 74" stroke="#F4C66A" strokeWidth="4" strokeLinecap="round" fill="none" />
            <CuteFace cx={48} cy={62} scale={0.72} mood="happy" />
            {/* Lead racing marble with cool shades */}
            <line x1="68" y1="44" x2="82" y2="44" stroke="#C96B45" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="62" y1="54" x2="78" y2="54" stroke="#F4C66A" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="104" cy="54" r="24" fill="#F4C66A" stroke="#24231F" strokeWidth="2.2" />
            <path d="M88 42 Q104 54 118 68" stroke="#C96B45" strokeWidth="5" strokeLinecap="round" opacity="0.55" fill="none" />
            <CuteFace cx={104} cy={54} scale={0.95} mood="cool" />
          </g>
        );

      // 12. TANGKAP CILOK — Cute smiling cilok balls jumping into classic white bowl!
      case 'tangkap-cilok':
        return (
          <g>
            {/* Falling cute cilok & tahu */}
            <circle cx="56" cy="30" r="12" fill="#FFFDF8" stroke="#24231F" strokeWidth="2" />
            <CuteFace cx={56} cy={30} scale={0.55} mood="happy" />
            <circle cx="100" cy="24" r="11" fill="#F4C66A" stroke="#24231F" strokeWidth="2" />
            <CuteFace cx={100} cy={24} scale={0.52} mood="wink" />
            <circle cx="78" cy="48" r="13" fill="#FFFDF8" stroke="#24231F" strokeWidth="2" />
            <path d="M68 42 Q78 48 88 42" stroke="#C96B45" strokeWidth="3.5" strokeLinecap="round" fill="none" />
            <CuteFace cx={78} cy={49} scale={0.58} mood="surprised" />
            {/* Classic Bowl */}
            <path d="M36 62 H124 C122 86, 106 94, 80 94 C54 94, 38 86, 36 62 Z" fill="#C96B45" stroke="#24231F" strokeWidth="2.2" />
            <path d="M44 70 H116" stroke="#F4C66A" strokeWidth="3" strokeLinecap="round" />
            <rect x="64" y="92" width="32" height="6" rx="3" fill="#FFFDF8" stroke="#24231F" strokeWidth="2" />
          </g>
        );

      // 13. TEBAK LAGU — Cozy smiling cassette tape with floating notes
      case 'tebak-lagu':
        return (
          <g>
            <rect x="30" y="34" width="96" height="60" rx="14" fill="#F4C66A" stroke="#24231F" strokeWidth="2.2" />
            <rect x="42" y="44" width="72" height="30" rx="8" fill="#FFFDF8" stroke="#24231F" strokeWidth="1.8" />
            <circle cx="60" cy="59" r="8" fill="#264A3D" stroke="#24231F" strokeWidth="1.8" />
            <circle cx="96" cy="59" r="8" fill="#264A3D" stroke="#24231F" strokeWidth="1.8" />
            <path d="M72 64 Q78 69 84 64" stroke="#24231F" strokeWidth="2" strokeLinecap="round" fill="none" />
            <circle cx="66" cy="66" r="2.6" fill="#F3C7C7" />
            <circle cx="90" cy="66" r="2.6" fill="#F3C7C7" />
            {/* Musical note */}
            <path d="M128 24 V42 M128 24 L140 20 V38" stroke="#C96B45" strokeWidth="2.6" strokeLinecap="round" fill="none" />
            <circle cx="124" cy="42" r="4" fill="#C96B45" />
            <circle cx="136" cy="38" r="4" fill="#C96B45" />
          </g>
        );

      // 14. TAP SECEPATNYA — Cute bouncy red arcade button with sparkles
      case 'tap-secepatnya':
        return (
          <g>
            <ellipse cx="80" cy="84" rx="44" ry="12" fill="#264A3D" stroke="#24231F" strokeWidth="2.2" />
            <path d="M48 80 V58 C48 44, 112 44, 112 58 V80 Z" fill="#C96B45" stroke="#24231F" strokeWidth="2.2" />
            <ellipse cx="80" cy="58" rx="32" ry="11" fill="#E3825D" stroke="#24231F" strokeWidth="2" />
            <CuteFace cx={80} cy={70} scale={0.85} mood="happy" />
            <path d="M80 18 L84 30 L74 30 L80 42" stroke="#F4C66A" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </g>
        );

      // 15. BALAP BECAK — Adorable pastel Indonesian becak with smiling canopy
      case 'balap-becak':
        return (
          <g>
            <line x1="20" y1="92" x2="140" y2="92" stroke="#24231F" strokeWidth="2" strokeDasharray="5 5" opacity="0.35" />
            {/* Canopy */}
            <path d="M44 58 C46 28, 96 28, 102 58 Z" fill="#C96B45" stroke="#24231F" strokeWidth="2.2" />
            {/* Cabin */}
            <rect x="44" y="56" width="60" height="24" rx="8" fill="#F4C66A" stroke="#24231F" strokeWidth="2.2" />
            <CuteFace cx={74} cy={67} scale={0.85} mood="happy" />
            {/* Wheels */}
            <circle cx="52" cy="84" r="11" fill="#FFFDF8" stroke="#24231F" strokeWidth="2.4" />
            <circle cx="52" cy="84" r="3" fill="#264A3D" />
            <circle cx="108" cy="84" r="11" fill="#FFFDF8" stroke="#24231F" strokeWidth="2.4" />
            <circle cx="108" cy="84" r="3" fill="#264A3D" />
            {/* Handlebar */}
            <path d="M104 60 L122 50 L126 56" stroke="#24231F" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          </g>
        );

      // 16. MEMORY CARD — Cute flipping batik-diamond playing cards
      case 'memory-card':
        return (
          <g>
            <g transform="translate(30, 26) rotate(-8)">
              <rect width="46" height="62" rx="10" fill="#264A3D" stroke="#24231F" strokeWidth="2" />
              <path d="M23 18 L32 31 L23 44 L14 31 Z" fill="#F4C66A" />
            </g>
            <g transform="translate(82, 22) rotate(7)">
              <rect width="46" height="62" rx="10" fill="#FFFDF8" stroke="#24231F" strokeWidth="2.2" />
              <circle cx="23" cy="31" r="13" fill="#F3C7C7" />
              <CuteFace cx={23} cy={31} scale={0.72} mood="happy" />
            </g>
          </g>
        );

      // 17. SUIT ONLINE — Cute smiling elephant, ant & peace-sign hand trio!
      case 'suit-online':
        return (
          <g>
            {/* Cute mini elephant head (Gajah) */}
            <circle cx="48" cy="58" r="20" fill="#F3C7C7" stroke="#24231F" strokeWidth="2" />
            <circle cx="30" cy="54" r="10" fill="#F3C7C7" stroke="#24231F" strokeWidth="2" />
            <CuteFace cx={49} cy={58} scale={0.75} mood="happy" />
            {/* VS badge */}
            <circle cx="80" cy="58" r="12" fill="#F4C66A" stroke="#24231F" strokeWidth="2" />
            <text x="80" y="62" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#24231F">VS</text>
            {/* Cute ant/semut buddy */}
            <circle cx="112" cy="58" r="20" fill="#264A3D" stroke="#24231F" strokeWidth="2" />
            <circle cx="112" cy="58" r="13" fill="#FFFDF8" />
            <CuteFace cx={112} cy={58} scale={0.7} mood="wink" />
          </g>
        );

      // 18. TEBAK GAMBAR — Cute magnifying glass peeking at a smiling puzzle piece
      case 'tebak-gambar':
        return (
          <g>
            <rect x="34" y="28" width="54" height="54" rx="14" fill="#F4C66A" stroke="#24231F" strokeWidth="2.2" />
            <CuteFace cx={61} cy={55} scale={0.95} mood="surprised" />
            {/* Magnifying glass */}
            <circle cx="102" cy="50" r="22" fill="#FFFDF8" fillOpacity="0.88" stroke="#24231F" strokeWidth="2.4" />
            <circle cx="102" cy="50" r="15" fill="#F3C7C7" opacity="0.45" />
            <line x1="118" y1="66" x2="134" y2="84" stroke="#C96B45" strokeWidth="7" strokeLinecap="round" />
            <line x1="118" y1="66" x2="134" y2="84" stroke="#24231F" strokeWidth="2" strokeLinecap="round" />
          </g>
        );

      // 19. CERITA BERANTAI — Cute open storybook with smiling pencil jumping out
      case 'cerita-berantai':
        return (
          <g>
            <path d="M26 38 Q53 30 80 42 Q107 30 134 38 V84 Q107 76 80 86 Q53 76 26 84 Z" fill="#FFFDF8" stroke="#24231F" strokeWidth="2.2" />
            <line x1="80" y1="42" x2="80" y2="86" stroke="#24231F" strokeWidth="1.8" />
            <line x1="38" y1="54" x2="68" y2="54" stroke="#C96B45" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="38" y1="64" x2="64" y2="64" stroke="#24231F" strokeWidth="2" strokeLinecap="round" opacity="0.35" />
            <CuteFace cx={107} cy={60} scale={0.85} mood="happy" />
            <circle cx="80" cy="24" r="7" fill="#F4C66A" stroke="#24231F" strokeWidth="1.8" />
          </g>
        );

      // 20. DEBAT RECEH — Cute megaphone shouting a tiny bowl of bubur!
      case 'debat-receh':
        return (
          <g>
            <path d="M36 52 L92 30 V82 L36 66 Z" fill="#C96B45" stroke="#24231F" strokeWidth="2.2" strokeLinejoin="round" />
            <rect x="28" y="50" width="12" height="18" rx="4" fill="#264A3D" stroke="#24231F" strokeWidth="2" />
            <path d="M44 68 L50 86 H60 L54 68 Z" fill="#24231F" />
            <circle cx="68" cy="57" r="12" fill="#FFFDF8" />
            <CuteFace cx={68} cy={57} scale={0.65} mood="sing" />
            <path d="M106 42 Q118 56 106 70" stroke="#F4C66A" strokeWidth="3.5" strokeLinecap="round" fill="none" />
            <path d="M118 34 Q134 56 118 78" stroke="#264A3D" strokeWidth="3" strokeLinecap="round" fill="none" />
          </g>
        );

      // 21. HOT SEAT — Cozy cushioned chair with cute flame halo
      case 'hot-seat':
        return (
          <g>
            <rect x="46" y="28" width="68" height="44" rx="18" fill="#C96B45" stroke="#24231F" strokeWidth="2.2" />
            <rect x="38" y="64" width="84" height="18" rx="9" fill="#F4C66A" stroke="#24231F" strokeWidth="2.2" />
            <line x1="52" y1="82" x2="48" y2="96" stroke="#24231F" strokeWidth="3" strokeLinecap="round" />
            <line x1="108" y1="82" x2="112" y2="96" stroke="#24231F" strokeWidth="3" strokeLinecap="round" />
            <circle cx="80" cy="49" r="15" fill="#FFFDF8" />
            <CuteFace cx={80} cy={49} scale={0.82} mood="surprised" />
          </g>
        );

      // 22. TEBAK SUARA — Adorable headphones hugging a smiling soundwave puff
      case 'tebak-suara':
        return (
          <g>
            <path d="M42 62 A38 38 0 0 1 118 62" stroke="#264A3D" strokeWidth="7" strokeLinecap="round" fill="none" />
            <rect x="34" y="54" width="16" height="28" rx="8" fill="#C96B45" stroke="#24231F" strokeWidth="2" />
            <rect x="110" y="54" width="16" height="28" rx="8" fill="#C96B45" stroke="#24231F" strokeWidth="2" />
            <circle cx="80" cy="64" r="22" fill="#F4C66A" stroke="#24231F" strokeWidth="2.2" />
            <CuteFace cx={80} cy={64} scale={0.95} mood="happy" />
          </g>
        );

      // 23. SI PALING... — Cute golden crown floating over a proud smiling buddy
      case 'si-paling':
        return (
          <g>
            <path d="M54 44 L60 24 L74 36 L80 20 L86 36 L100 24 L106 44 Z" fill="#F4C66A" stroke="#24231F" strokeWidth="2.2" strokeLinejoin="round" />
            <circle cx="80" cy="68" r="24" fill="#FFFDF8" stroke="#24231F" strokeWidth="2.2" />
            <CuteFace cx={80} cy={68} scale={1.05} mood="cool" />
          </g>
        );

      // 24. MISI RAHASIA — Cute wax-sealed secret envelope with peeking eyes
      case 'misi-rahasia':
        return (
          <g>
            <rect x="30" y="34" width="100" height="60" rx="14" fill="#FFFDF8" stroke="#24231F" strokeWidth="2.2" />
            <path d="M32 38 L80 68 L128 38" stroke="#24231F" strokeWidth="2.2" fill="none" strokeLinejoin="round" />
            <circle cx="80" cy="66" r="14" fill="#C96B45" stroke="#24231F" strokeWidth="2" />
            <CuteFace cx={80} cy={66} scale={0.72} mood="wink" />
          </g>
        );

      // 25. ANGKRINGAN DEEP TALK — Steaming cute wedang jahe mug under crescent moon
      case 'angkringan-deep-talk':
        return (
          <g>
            {/* Crescent moon */}
            <path d="M114 20 A12 12 0 1 0 128 36 A9 9 0 1 1 114 20 Z" fill="#F4C66A" stroke="#24231F" strokeWidth="1.6" />
            {/* Steam */}
            <path d="M68 28 Q64 22 68 16" stroke="#C96B45" strokeWidth="2.2" strokeLinecap="round" fill="none" />
            <path d="M84 26 Q80 20 84 14" stroke="#C96B45" strokeWidth="2.2" strokeLinecap="round" fill="none" />
            {/* Mug handle */}
            <path d="M104 54 C118 54, 118 76, 104 76" stroke="#24231F" strokeWidth="2.4" fill="none" />
            {/* Mug body */}
            <rect x="46" y="42" width="58" height="48" rx="16" fill="#264A3D" stroke="#24231F" strokeWidth="2.2" />
            <circle cx="75" cy="66" r="15" fill="#FFF7E8" />
            <CuteFace cx={75} cy={66} scale={0.82} mood="happy" />
          </g>
        );

      // 26. KARAOKE ROOM — Happy singing studio microphone with hearts & music notes
      case 'karaoke-room':
        return (
          <g>
            <rect x="62" y="20" width="36" height="48" rx="18" fill="#F3C7C7" stroke="#24231F" strokeWidth="2.2" />
            <line x1="62" y1="42" x2="98" y2="42" stroke="#24231F" strokeWidth="1.6" opacity="0.35" />
            <CuteFace cx={80} cy={46} scale={0.9} mood="sing" />
            <path d="M52 54 A28 28 0 0 0 108 54" stroke="#24231F" strokeWidth="2.4" fill="none" strokeLinecap="round" />
            <line x1="80" y1="82" x2="80" y2="94" stroke="#24231F" strokeWidth="3" strokeLinecap="round" />
            <line x1="66" y1="94" x2="94" y2="94" stroke="#24231F" strokeWidth="3" strokeLinecap="round" />
            <circle cx="38" cy="36" r="5" fill="#F4C66A" />
            <circle cx="122" cy="30" r="4" fill="#C96B45" />
          </g>
        );

      // 27. QUIZ NUSANTARA — Cute miniature Borobudur stupa with smart round glasses!
      case 'quiz-nusantara':
        return (
          <g>
            <rect x="34" y="78" width="92" height="14" rx="6" fill="#C96B45" stroke="#24231F" strokeWidth="2" />
            <path d="M48 78 C48 44, 112 44, 112 78 Z" fill="#F4C66A" stroke="#24231F" strokeWidth="2.2" />
            <rect x="75" y="22" width="10" height="24" rx="5" fill="#264A3D" stroke="#24231F" strokeWidth="2" />
            <circle cx="80" cy="64" r="14" fill="#FFFDF8" />
            <CuteFace cx={80} cy={64} scale={0.78} mood="happy" />
          </g>
        );

      // 28. TEBAK DAERAH — Cute smiling location pin floating above green island
      case 'tebak-daerah':
        return (
          <g>
            <ellipse cx="80" cy="88" rx="44" ry="10" fill="#264A3D" stroke="#24231F" strokeWidth="2" />
            <path
              d="M80 20 C62 20, 50 34, 50 50 C50 68, 80 86, 80 86 C80 86, 110 68, 110 50 C110 34, 98 20, 80 20 Z"
              fill="#C96B45"
              stroke="#24231F"
              strokeWidth="2.2"
            />
            <circle cx="80" cy="49" r="16" fill="#FFFDF8" />
            <CuteFace cx={80} cy={49} scale={0.85} mood="wink" />
          </g>
        );

      // 29. VIRTUAL NONGKRONG — Warm hanging rattan lantern + iced coffee cup
      case 'virtual-nongkrong':
        return (
          <g>
            <line x1="56" y1="10" x2="56" y2="26" stroke="#24231F" strokeWidth="2" />
            <ellipse cx="56" cy="48" rx="22" ry="20" fill="#F4C66A" stroke="#24231F" strokeWidth="2.2" />
            <CuteFace cx={56} cy={48} scale={0.85} mood="happy" />
            {/* Iced coffee buddy */}
            <path d="M92 48 H126 L121 90 H97 Z" fill="#FFFDF8" stroke="#24231F" strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M94 62 H124 L121 90 H97 Z" fill="#C96B45" opacity="0.85" />
            <line x1="112" y1="30" x2="108" y2="48" stroke="#264A3D" strokeWidth="3.5" strokeLinecap="round" />
            <CuteFace cx={109} cy={74} scale={0.68} mood="wink" />
          </g>
        );

      // 30. BIKIN CERITA BARENG — Cute compass & glowing star scroll
      case 'bikin-cerita-bareng':
      default:
        return (
          <g>
            <rect x="34" y="24" width="92" height="68" rx="16" fill="#FFFDF8" stroke="#24231F" strokeWidth="2.2" />
            <circle cx="80" cy="58" r="22" fill="#F4C66A" stroke="#24231F" strokeWidth="2" />
            <path d="M80 40 L85 55 L80 76 L75 55 Z" fill="#C96B45" opacity="0.35" />
            <CuteFace cx={80} cy={58} scale={0.9} mood="happy" />
            <circle cx="46" cy="36" r="4" fill="#264A3D" />
            <circle cx="114" cy="80" r="4" fill="#F3C7C7" />
          </g>
        );
    }
  };

  return (
    <div
      style={{ background: bg }}
      className={`temu-3d-thumb relative w-full ${
        compact ? 'aspect-square rounded-xl' : 'aspect-[4/3] rounded-[18px]'
      } overflow-hidden flex items-center justify-center border border-[#FFFDF9]/80 transition-transform duration-300 group-hover:scale-[1.03] ${className}`}
    >
      {/* Soft sky/paper sheen & floating clouds/sparkles for rich mini-game thumbnail feel */}
      <svg
        viewBox="0 0 160 114"
        className="w-full h-full"
        role="img"
        aria-hidden="true"
      >
        <circle cx="24" cy="20" r="14" fill="#FFFFFF" opacity="0.45" />
        <circle cx="138" cy="24" r="10" fill="#FFFFFF" opacity="0.4" />
        <ellipse cx="80" cy="102" rx="58" ry="10" fill="#FFFFFF" opacity="0.38" />
        <circle cx="18" cy="18" r="2.2" fill="#24231F" opacity="0.08" />
        <circle cx="142" cy="94" r="2.5" fill="#24231F" opacity="0.08" />
        <g transform="translate(0, 3)">{renderArt()}</g>
      </svg>
    </div>
  );
});
