import React, { useEffect, useState } from 'react';
import { Star, AlertCircle } from 'lucide-react';
import type { GameComponentProps } from './ArcadeGames';
import { playSfx } from './soundSynth';
import { shuffleArray, useSoloGameState } from './gameUtils';

type UnoColor = 'red' | 'yellow' | 'green' | 'blue' | 'wild';
type PlayableColor = 'red' | 'yellow' | 'green' | 'blue';
type UnoValue =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | 'skip'
  | 'reverse'
  | 'draw2'
  | 'wild'
  | 'wild4';

interface UnoCard {
  id: string;
  color: UnoColor;
  value: UnoValue;
}

const COLORS: PlayableColor[] = ['red', 'yellow', 'green', 'blue'];

const COLOR_META: Record<
  PlayableColor,
  { label: string; bg: string; hex: string; ring: string; badge: string; text: string }
> = {
  red: {
    label: 'Merah',
    bg: 'bg-[#E02424]',
    hex: '#E02424',
    ring: 'ring-[#E02424]',
    badge: 'bg-[#E02424] text-white',
    text: 'text-[#E02424]',
  },
  yellow: {
    label: 'Kuning',
    bg: 'bg-[#F0B400]',
    hex: '#F0B400',
    ring: 'ring-[#F0B400]',
    badge: 'bg-[#F0B400] text-[#24231F]',
    text: 'text-[#C28D00]',
  },
  green: {
    label: 'Hijau',
    bg: 'bg-[#22A83B]',
    hex: '#22A83B',
    ring: 'ring-[#22A83B]',
    badge: 'bg-[#22A83B] text-white',
    text: 'text-[#1E8E32]',
  },
  blue: {
    label: 'Biru',
    bg: 'bg-[#1E88E5]',
    hex: '#1E88E5',
    ring: 'ring-[#1E88E5]',
    badge: 'bg-[#1E88E5] text-white',
    text: 'text-[#1673C5]',
  },
};

function cardSymbol(value: UnoValue): string {
  switch (value) {
    case 'skip':
      return '⊘';
    case 'reverse':
      return '⇄';
    case 'draw2':
      return '+2';
    case 'wild':
      return '✦';
    case 'wild4':
      return '+4';
    default:
      return value;
  }
}

function cardLabel(value: UnoValue): string {
  switch (value) {
    case 'skip':
      return 'Lewati';
    case 'reverse':
      return 'Balik';
    case 'draw2':
      return 'Tarik 2';
    case 'wild':
      return 'Warna';
    case 'wild4':
      return 'Wild +4';
    default:
      return value;
  }
}

function canPlayCard(card: UnoCard, topCard: UnoCard, activeColor: PlayableColor): boolean {
  if (card.color === 'wild') return true;
  if (card.color === activeColor) return true;
  if (card.value === topCard.value) return true;
  return false;
}

function cardPoints(card: UnoCard): number {
  if (card.color === 'wild') return 50;
  if (card.value === 'skip' || card.value === 'reverse' || card.value === 'draw2') return 20;
  return Number(card.value) || 0;
}

function buildSoloDeck(seed?: number): UnoCard[] {
  const deck: UnoCard[] = [];
  let seq = 0;
  for (const color of COLORS) {
    deck.push({ id: `s${seq++}`, color, value: '0' });
    const vals: UnoValue[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'reverse', 'draw2'];
    for (const value of vals) {
      deck.push({ id: `s${seq++}`, color, value });
      deck.push({ id: `s${seq++}`, color, value });
    }
  }
  for (let i = 0; i < 4; i++) {
    deck.push({ id: `s${seq++}`, color: 'wild', value: 'wild' });
    deck.push({ id: `s${seq++}`, color: 'wild', value: 'wild4' });
  }
  return shuffleArray(deck, seed);
}

interface SoloState {
  hands: UnoCard[][]; // 0 = human, 1..3 = bots
  drawPile: UnoCard[];
  discardPile: UnoCard[];
  activeColor: PlayableColor;
  turnIdx: number;
  direction: 1 | -1;
  calledSatu: boolean[];
  lastAction: string;
}

const SOLO_BOT_NAMES = ['Bot Barat', 'Bot Tengah', 'Bot Timur'];

function createInitialSoloState(handSize: number, userName: string, seed?: number): SoloState {
  const deck = buildSoloDeck(seed);
  const hands: UnoCard[][] = [
    deck.splice(0, handSize),
    deck.splice(0, handSize),
    deck.splice(0, handSize),
    deck.splice(0, handSize),
  ];
  let firstIdx = deck.findIndex((c) => c.color !== 'wild' && /^[0-9]$/.test(c.value));
  if (firstIdx < 0) firstIdx = 0;
  const [firstCard] = deck.splice(firstIdx, 1);
  const activeColor: PlayableColor = firstCard.color === 'wild' ? 'red' : firstCard.color;
  return {
    hands,
    drawPile: deck,
    discardPile: [firstCard],
    activeColor,
    turnIdx: 0,
    direction: 1,
    calledSatu: [false, false, false, false],
    lastAction: `Kartu dibagikan! Giliran ${userName} memulai.`,
  };
}

/** Iconic 4-Color Diamond Emblem (Red / Yellow / Green / Blue) */
function FourColorDiamond({ className = 'w-9 h-9', label }: { className?: string; label?: string }) {
  return (
    <div className={`relative inline-flex items-center justify-center ${className}`}>
      <svg viewBox="0 0 44 44" className="w-full h-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]" aria-hidden="true">
        <polygon points="22,2 42,22 22,42 2,22" fill="#181A1D" stroke="#FFFFFF" strokeWidth="1.8" />
        {/* Top-left Yellow */}
        <polygon points="22,5 22,22 5,22" fill="#F4C21D" />
        {/* Top-right Green */}
        <polygon points="22,5 39,22 22,22" fill="#29C74A" />
        {/* Bottom-left Red */}
        <polygon points="5,22 22,22 22,39" fill="#E62B2B" />
        {/* Bottom-right Blue */}
        <polygon points="22,22 39,22 22,39" fill="#22A7F0" />
        <line x1="22" y1="5" x2="22" y2="39" stroke="#181A1D" strokeWidth="1.2" />
        <line x1="5" y1="22" x2="39" y2="22" stroke="#181A1D" strokeWidth="1.2" />
      </svg>
      {label && (
        <span className="absolute inset-0 flex items-center justify-center text-sm font-black text-white [text-shadow:0_1.5px_2px_#000,-1px_-1px_0_#000,1px_-1px_0_#000,-1px_1px_0_#000,1px_1px_0_#000]">
          {label}
        </span>
      )}
    </div>
  );
}

/** Crisp Carbon-Black Face-Down Card Back with 4-Color Diamond Emblem */
function UnoCardBack({
  orientation = 'vertical',
  size = 'sm',
  className = '',
}: {
  orientation?: 'vertical' | 'horizontal';
  size?: 'xs' | 'sm' | 'lg';
  className?: string;
}) {
  const dims =
    orientation === 'horizontal'
      ? size === 'xs'
        ? 'w-12 h-8 sm:w-16 sm:h-11 rounded-md'
        : 'w-16 h-11 sm:w-20 sm:h-14 rounded-lg'
      : size === 'lg'
        ? 'w-[74px] h-[112px] sm:w-[88px] sm:h-[132px] rounded-xl'
        : size === 'xs'
          ? 'w-9 h-13 sm:w-11 sm:h-16 rounded-md'
          : 'w-11 h-16 sm:w-14 sm:h-20 rounded-lg';

  const diamondSize =
    size === 'lg' ? 'w-11 h-11 sm:w-13 sm:h-13' : size === 'xs' ? 'w-6 h-6 sm:w-7 sm:h-7' : 'w-8 h-8 sm:w-9 sm:h-9';

  return (
    <div
      style={{
        backgroundImage:
          'repeating-linear-gradient(135deg, #1E2126 0px, #1E2126 4px, #13161A 4px, #13161A 8px)',
      }}
      className={`relative shrink-0 ${dims} border-2 border-white shadow-[0_4px_10px_rgba(0,0,0,0.45)] flex items-center justify-center overflow-hidden select-none ${className}`}
    >
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/15 via-transparent to-black/30" />
      <FourColorDiamond className={diamondSize} />
    </div>
  );
}

/** Crisp Face-Up Card with White Border + Centered Diamond & Bold Numeral */
function UnoCardTile({
  card,
  playable = false,
  disabled = false,
  size = 'md',
  className = '',
  onClick,
}: {
  card: UnoCard;
  playable?: boolean;
  disabled?: boolean;
  size?: 'md' | 'lg';
  className?: string;
  onClick?: () => void;
}) {
  const meta = card.color === 'wild' ? null : COLOR_META[card.color];
  const isWild = meta === null;
  const bgCls = meta ? meta.bg : 'bg-[#1A1D22]';
  const centerTxt = meta ? meta.text : 'text-[#1A1D22]';
  const sym = cardSymbol(card.value);
  const dims =
    size === 'lg'
      ? 'w-[74px] h-[112px] sm:w-[88px] sm:h-[132px] rounded-xl'
      : 'w-[58px] h-[90px] sm:w-[70px] sm:h-[106px] rounded-xl';

  return (
    <button
      type="button"
      disabled={disabled || !onClick}
      onClick={onClick}
      className={`relative shrink-0 ${dims} ${bgCls} border-[2.5px] border-white p-1 select-none text-left transition-all duration-200 shadow-[0_6px_14px_rgba(0,0,0,0.42)] ${
        onClick
          ? playable
            ? 'cursor-pointer ring-2 ring-[#F4C66A] -translate-y-2 hover:-translate-y-5 hover:scale-105 hover:z-40'
            : 'brightness-75 cursor-not-allowed'
          : ''
      } ${className}`}
      aria-label={`Kartu ${meta ? meta.label : 'Wild'} ${cardLabel(card.value)}`}
    >
      {/* Glossy diagonal card sheen */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] bg-gradient-to-br from-white/30 via-transparent to-black/20"
      />
      <div className="w-full h-full rounded-[7px] relative overflow-hidden flex items-center justify-center">
        {/* Top-left corner symbol */}
        <span className="absolute top-0.5 left-1 text-[11px] sm:text-xs font-black text-white leading-none [text-shadow:0_1px_2px_rgba(0,0,0,0.75)]">
          {sym}
        </span>
        {/* Bottom-right corner symbol */}
        <span className="absolute bottom-0.5 right-1 text-[11px] sm:text-xs font-black text-white leading-none rotate-180 [text-shadow:0_1px_2px_rgba(0,0,0,0.75)]">
          {sym}
        </span>

        {/* Center Diamond (matching screenshot aesthetic!) */}
        {isWild ? (
          <FourColorDiamond className={size === 'lg' ? 'w-12 h-12 sm:w-14 sm:h-14' : 'w-10 h-10 sm:w-11 sm:h-11'} label={sym} />
        ) : (
          <div className="relative flex items-center justify-center">
            <div
              className={`${
                size === 'lg' ? 'w-11 h-11 sm:w-13 sm:h-13' : 'w-9 h-9 sm:w-10 sm:h-10'
              } rotate-45 rounded-[5px] bg-white border-[1.5px] border-[#1A1D22]/80 shadow-xs`}
            />
            <span
              className={`absolute ${
                size === 'lg' ? 'text-2xl sm:text-3xl' : 'text-lg sm:text-2xl'
              } font-black ${centerTxt} leading-none [text-shadow:0_1px_0_rgba(0,0,0,0.18)]`}
            >
              {sym}
            </span>
          </div>
        )}
      </div>
    </button>
  );
}

interface OpponentSeat {
  id: string;
  name: string;
  score: number;
  count: number;
  isTurn: boolean;
  calledSatu: boolean;
}

function OpponentCardFan({
  seat,
  side,
  canCatch,
  onCatch,
}: {
  seat: OpponentSeat;
  side: 'top' | 'left' | 'right';
  canCatch: boolean;
  onCatch: (id: string) => void;
}) {
  const maxVisible = side === 'top' ? 9 : 8;
  const shown = Math.min(maxVisible, Math.max(0, seat.count));
  const extra = seat.count - shown;

  if (side === 'top') {
    return (
      <div className="flex flex-col items-center gap-1 min-w-0">
        <div
          className={`flex items-center justify-center px-1.5 py-0.5 rounded-xl transition ${
            seat.isTurn ? 'ring-2 ring-[#F4C66A] bg-[#F4C66A]/18 shadow-[0_0_20px_rgba(244,198,106,0.5)]' : ''
          }`}
        >
          {shown === 0 ? (
            <span className="text-[10px] font-black text-[#F4C66A] px-3 py-2">HABIS! 🏆</span>
          ) : (
            <div className="flex items-center">
              {Array.from({ length: shown }).map((_, i) => (
                <UnoCardBack
                  key={i}
                  orientation="vertical"
                  size="sm"
                  className={i === 0 ? '' : '-ml-5 sm:-ml-6'}
                />
              ))}
              {extra > 0 && (
                <span className="ml-1 rounded-full bg-black/60 border border-white/40 px-1.5 py-0.5 text-[10px] font-black text-white">
                  +{extra}
                </span>
              )}
            </div>
          )}
        </div>
        <div className="flex items-center gap-2 text-[10px] sm:text-[11px] font-extrabold text-white/90">
          <span className="inline-flex items-center gap-0.5 text-[#F4C66A]">
            <Star className="h-3 w-3 fill-current" /> {seat.score}
          </span>
          <span className="inline-flex items-center gap-1 max-w-[115px] truncate">
            {seat.isTurn && <span className="h-2 w-2 rounded-full bg-[#F4C66A] animate-ping shrink-0" />}
            <span className="truncate uppercase tracking-wide">{seat.name}</span>
          </span>
          <span className="rounded-full bg-black/35 px-1.5 py-0.2 text-[9.5px] text-white/85">
            {seat.count}
          </span>
          {seat.count === 1 && seat.calledSatu && (
            <span className="rounded-full bg-[#E02424] border border-white px-1.5 py-0.2 text-[9px] font-black text-white">
              SATU!
            </span>
          )}
          {canCatch && (
            <button
              type="button"
              onClick={() => onCatch(seat.id)}
              className="rounded-full bg-[#F0B400] text-[#24231F] border border-white px-2 py-0.5 text-[9.5px] font-black animate-bounce"
            >
              Tangkap +2!
            </button>
          )}
        </div>
      </div>
    );
  }

  // Left or Right Vertical Seat (cards stacked vertically, name vertical/compact beside it)
  return (
    <div
      className={`flex items-center gap-1.5 sm:gap-2 ${
        side === 'left' ? 'flex-row' : 'flex-row-reverse'
      }`}
    >
      <div
        className={`flex flex-col items-center py-1 px-0.5 rounded-xl transition ${
          seat.isTurn ? 'ring-2 ring-[#F4C66A] bg-[#F4C66A]/18 shadow-[0_0_20px_rgba(244,198,106,0.5)]' : ''
        }`}
      >
        {shown === 0 ? (
          <span className="text-[10px] font-black text-[#F4C66A] px-1.5 py-2">🏆</span>
        ) : (
          Array.from({ length: shown }).map((_, i) => (
            <UnoCardBack
              key={i}
              orientation="horizontal"
              size="xs"
              className={i === 0 ? '' : '-mt-4 sm:-mt-5'}
            />
          ))
        )}
        {extra > 0 && (
          <span className="mt-1 rounded-full bg-black/60 border border-white/40 px-1.5 py-0.5 text-[9.5px] font-black text-white">
            +{extra}
          </span>
        )}
      </div>

      {/* Seat Name, Score & SATU status column */}
      <div className="flex flex-col items-center justify-center gap-1 text-[10px] font-extrabold text-white/90">
        {seat.isTurn && <span className="h-2 w-2 rounded-full bg-[#F4C66A] animate-ping" />}
        <span
          className="uppercase tracking-wider max-h-[110px] truncate text-white/85"
          style={{ writingMode: 'vertical-rl', transform: side === 'left' ? 'none' : 'rotate(180deg)' }}
        >
          {seat.name}
        </span>
        <span className="inline-flex items-center gap-0.5 text-[9.5px] text-[#F4C66A]">
          <Star className="h-2.5 w-2.5 fill-current" />
          {seat.score}
        </span>
        <span className="rounded-full bg-black/35 px-1.5 text-[9px] text-white/90">{seat.count}</span>
        {seat.count === 1 && seat.calledSatu && (
          <span className="rounded-full bg-[#E02424] border border-white px-1.5 py-0.5 text-[8.5px] font-black text-white">
            SATU!
          </span>
        )}
        {canCatch && (
          <button
            type="button"
            onClick={() => onCatch(seat.id)}
            className="rounded-full bg-[#F0B400] text-[#24231F] border border-white px-1.5 py-0.5 text-[9px] font-black animate-bounce"
          >
            +2!
          </button>
        )}
      </div>
    </div>
  );
}

export function KartuSatuGame({
  onFinish,
  mpSession,
  mpSecret,
  sendMpAction,
  currentUserId,
  currentUserName,
  sessionLength = 'medium',
  soloSeed,
}: GameComponentProps) {
  const effectiveLen = mpSession?.sessionLength ?? sessionLength;
  const startHandSize = effectiveLen === 'short' ? 5 : effectiveLen === 'long' ? 9 : 7;

  const [solo, setSolo] = useSoloGameState<SoloState>(
    'kartu-satu:state',
    () => createInitialSoloState(startHandSize, currentUserName, soloSeed),
    !mpSession
  );
  const [pendingWildCard, setPendingWildCard] = useState<UnoCard | null>(null);
  const [finishedSolo, setFinishedSolo] = useState(false);

  // ---- Solo Bot Turn Loop ----
  useEffect(() => {
    if (mpSession || finishedSolo || solo.turnIdx === 0) return;

    const timer = setTimeout(() => {
      setSolo((prev) => {
        if (prev.turnIdx === 0) return prev;
        const botIdx = prev.turnIdx;
        const botName = SOLO_BOT_NAMES[botIdx - 1] ?? `Bot ${botIdx}`;
        const hands = prev.hands.map((h) => [...h]);
        const drawPile = [...prev.drawPile];
        const discardPile = [...prev.discardPile];
        const calledSatu = [...prev.calledSatu];
        const topCard = discardPile[discardPile.length - 1];
        const botHand = hands[botIdx];

        const drawFor = (idx: number, cnt: number) => {
          for (let i = 0; i < cnt; i++) {
            if (drawPile.length === 0 && discardPile.length > 1) {
              const top = discardPile.pop()!;
              drawPile.push(...shuffleArray(discardPile.splice(0, discardPile.length)));
              discardPile.push(top);
            }
            const c = drawPile.shift();
            if (!c) break;
            hands[idx].push(c);
          }
          if (hands[idx].length > 1) calledSatu[idx] = false;
        };

        const nextIdx = (from: number, step: number, dir: 1 | -1) => ((from + step * dir) % 4 + 4) % 4;
        const playerLabel = (idx: number) => (idx === 0 ? currentUserName : SOLO_BOT_NAMES[idx - 1]);

        // Pick best playable card (prefer non-wild first)
        const playable = botHand.filter((c) => canPlayCard(c, topCard, prev.activeColor));
        if (playable.length === 0) {
          drawFor(botIdx, 1);
          const nxt = nextIdx(botIdx, 1, prev.direction);
          playSfx('tick', 0.45);
          return {
            ...prev,
            hands,
            drawPile,
            discardPile,
            calledSatu,
            turnIdx: nxt,
            lastAction: `${botName} menarik 1 kartu. Giliran ${playerLabel(nxt)}.`,
          };
        }

        const chosenCard = playable.find((c) => c.color !== 'wild') ?? playable[0];
        const removeAt = botHand.findIndex((c) => c.id === chosenCard.id);
        botHand.splice(removeAt, 1);
        discardPile.push(chosenCard);

        // Pick most frequent color in bot hand for wilds
        let nextColor: PlayableColor = chosenCard.color === 'wild' ? 'red' : chosenCard.color;
        if (chosenCard.color === 'wild') {
          const counts: Record<PlayableColor, number> = { red: 0, yellow: 0, green: 0, blue: 0 };
          botHand.forEach((c) => {
            if (c.color !== 'wild') counts[c.color] += 1;
          });
          nextColor = COLORS.reduce((best, cur) => (counts[cur] > counts[best] ? cur : best), 'red');
        }

        if (botHand.length === 1) calledSatu[botIdx] = true;

        playSfx('pop', 0.55);

        if (botHand.length === 0) {
          setFinishedSolo(true);
          setTimeout(() => {
            onFinish(80, `${botName} menghabiskan semua kartunya lebih dulu! Coba balas di ronde berikutnya.`, false);
          }, 350);
          return {
            ...prev,
            hands,
            drawPile,
            discardPile,
            activeColor: nextColor,
            calledSatu,
            lastAction: `🏆 ${botName} menang Kartu SATU!`,
          };
        }

        let dir = prev.direction;
        let step = 1;
        let note = '';
        if (chosenCard.value === 'reverse') {
          dir = (dir * -1) as 1 | -1;
          note = ' (Balik arah!)';
        } else if (chosenCard.value === 'skip') {
          const victim = nextIdx(botIdx, 1, dir);
          step = 2;
          note = ` (${playerLabel(victim)} dilewati!)`;
        } else if (chosenCard.value === 'draw2') {
          const victim = nextIdx(botIdx, 1, dir);
          drawFor(victim, 2);
          step = 2;
          note = ` (${playerLabel(victim)} tarik +2!)`;
        } else if (chosenCard.value === 'wild4') {
          const victim = nextIdx(botIdx, 1, dir);
          drawFor(victim, 4);
          step = 2;
          note = ` (${playerLabel(victim)} tarik +4, warna ${COLOR_META[nextColor].label}!)`;
        } else if (chosenCard.value === 'wild') {
          note = ` (Ganti warna ke ${COLOR_META[nextColor].label}!)`;
        }

        const nxt = nextIdx(botIdx, step, dir);
        const satuShout = botHand.length === 1 ? ' 🔥 SATU!' : '';
        return {
          ...prev,
          hands,
          drawPile,
          discardPile,
          activeColor: nextColor,
          direction: dir,
          calledSatu,
          turnIdx: nxt,
          lastAction: `${botName} main ${cardLabel(chosenCard.value)}${note}${satuShout} Giliran ${playerLabel(nxt)}.`,
        };
      });
    }, 800);

    return () => clearTimeout(timer);
  }, [mpSession, finishedSolo, solo.turnIdx, setSolo, currentUserName, onFinish]);

  // ---- Derive Unified View State (MP vs Solo) ----
  const mpState = (mpSession?.state ?? {}) as {
    topCard?: UnoCard;
    activeColor?: PlayableColor;
    direction?: 1 | -1;
    drawCount?: number;
    handCounts?: Record<string, number>;
    calledSatu?: Record<string, boolean>;
    lastAction?: string;
  };

  const myHand: UnoCard[] = mpSession
    ? Array.isArray(mpSecret?.hand)
      ? (mpSecret.hand as UnoCard[])
      : []
    : solo.hands[0];

  const topCard: UnoCard = mpSession
    ? mpState.topCard ?? { id: 'init', color: 'red', value: '1' }
    : solo.discardPile[solo.discardPile.length - 1];

  const activeColor: PlayableColor = mpSession ? mpState.activeColor ?? 'red' : solo.activeColor;
  const direction: 1 | -1 = mpSession ? mpState.direction ?? 1 : solo.direction;
  const drawCount: number = mpSession ? mpState.drawCount ?? 0 : solo.drawPile.length;
  const lastAction: string = mpSession ? mpState.lastAction ?? '' : solo.lastAction;
  const isMyTurn: boolean = mpSession ? mpSession.turnUserId === currentUserId : solo.turnIdx === 0;
  const iCalledSatu: boolean = mpSession ? Boolean(mpState.calledSatu?.[currentUserId]) : solo.calledSatu[0];

  // Order opponents clockwise relative to current user so Left -> Top -> Right matches real turn order!
  const opponents: OpponentSeat[] = (() => {
    if (mpSession) {
      const players = mpSession.players;
      const myIdx = Math.max(0, players.findIndex((p) => p.userId === currentUserId));
      const rotated = [...players.slice(myIdx + 1), ...players.slice(0, myIdx)];
      return rotated.map((p) => ({
        id: p.userId,
        name: p.displayName,
        score: p.score ?? 0,
        count: mpState.handCounts?.[p.userId] ?? 0,
        isTurn: mpSession.turnUserId === p.userId,
        calledSatu: Boolean(mpState.calledSatu?.[p.userId]),
      }));
    }
    return SOLO_BOT_NAMES.map((name, i) => ({
      id: `bot-${i + 1}`,
      name,
      score: 0,
      count: solo.hands[i + 1]?.length ?? 0,
      isTurn: solo.turnIdx === i + 1,
      calledSatu: solo.calledSatu[i + 1],
    }));
  })();

  const myScore = mpSession
    ? mpSession.players.find((p) => p.userId === currentUserId)?.score ?? 0
    : 0;

  // Distribute all opponents cleanly around the 4 sides of the table:
  // 2P -> Top; 3P -> Left + Right; 4P -> Left + Top + Right; 5-10P -> Left + multi-Top + Right
  let leftSeat: OpponentSeat | null = null;
  let rightSeat: OpponentSeat | null = null;
  let topSeats: OpponentSeat[] = [];
  if (opponents.length === 1) {
    topSeats = [opponents[0]];
  } else if (opponents.length === 2) {
    leftSeat = opponents[0];
    rightSeat = opponents[1];
  } else if (opponents.length >= 3) {
    leftSeat = opponents[0];
    rightSeat = opponents[opponents.length - 1];
    topSeats = opponents.slice(1, opponents.length - 1);
  }

  // ---- Play Card Handler ----
  const commitPlayCard = (card: UnoCard, chosenColor?: PlayableColor) => {
    setPendingWildCard(null);
    playSfx(card.color === 'wild' || card.value === 'draw2' ? 'glass' : 'pop', 0.85);

    if (mpSession && sendMpAction) {
      void sendMpAction('play-card', { cardId: card.id, chosenColor });
      return;
    }

    // Solo play
    setSolo((prev) => {
      if (prev.turnIdx !== 0) return prev;
      const hands = prev.hands.map((h) => [...h]);
      const drawPile = [...prev.drawPile];
      const discardPile = [...prev.discardPile];
      const calledSatu = [...prev.calledSatu];
      const idxInHand = hands[0].findIndex((c) => c.id === card.id);
      if (idxInHand < 0) return prev;

      hands[0].splice(idxInHand, 1);
      discardPile.push(card);

      const drawFor = (idx: number, cnt: number) => {
        for (let i = 0; i < cnt; i++) {
          if (drawPile.length === 0 && discardPile.length > 1) {
            const top = discardPile.pop()!;
            drawPile.push(...shuffleArray(discardPile.splice(0, discardPile.length)));
            discardPile.push(top);
          }
          const c = drawPile.shift();
          if (!c) break;
          hands[idx].push(c);
        }
        if (hands[idx].length > 1) calledSatu[idx] = false;
      };

      const nextIdx = (from: number, step: number, dir: 1 | -1) => ((from + step * dir) % 4 + 4) % 4;
      const playerLabel = (idx: number) => (idx === 0 ? currentUserName : SOLO_BOT_NAMES[idx - 1]);
      const nextColor: PlayableColor = card.color === 'wild' ? chosenColor ?? 'red' : card.color;

      if (hands[0].length > 1) calledSatu[0] = false;

      // Check human win!
      if (hands[0].length === 0) {
        const oppPts = hands
          .slice(1)
          .flat()
          .reduce((acc, c) => acc + cardPoints(c), 0);
        const total = 300 + oppPts;
        setFinishedSolo(true);
        setTimeout(() => {
          onFinish(total, `Mantap! Kamu menghabiskan semua kartu SATU lebih dulu! Bonus kartu lawan: +${oppPts}.`, true);
        }, 300);
        return {
          ...prev,
          hands,
          drawPile,
          discardPile,
          activeColor: nextColor,
          calledSatu,
          lastAction: `🏆 ${currentUserName} MENANG Kartu SATU!`,
        };
      }

      let dir = prev.direction;
      let step = 1;
      let note = '';
      if (card.value === 'reverse') {
        dir = (dir * -1) as 1 | -1;
        note = ' (Balik arah!)';
      } else if (card.value === 'skip') {
        const victim = nextIdx(0, 1, dir);
        step = 2;
        note = ` (${playerLabel(victim)} dilewati!)`;
      } else if (card.value === 'draw2') {
        const victim = nextIdx(0, 1, dir);
        drawFor(victim, 2);
        step = 2;
        note = ` (${playerLabel(victim)} tarik +2!)`;
      } else if (card.value === 'wild4') {
        const victim = nextIdx(0, 1, dir);
        drawFor(victim, 4);
        step = 2;
        note = ` (${playerLabel(victim)} tarik +4, warna ${COLOR_META[nextColor].label}!)`;
      } else if (card.value === 'wild') {
        note = ` (Ganti warna ke ${COLOR_META[nextColor].label}!)`;
      }

      const nxt = nextIdx(0, step, dir);
      return {
        ...prev,
        hands,
        drawPile,
        discardPile,
        activeColor: nextColor,
        direction: dir,
        calledSatu,
        turnIdx: nxt,
        lastAction: `Kamu main ${cardLabel(card.value)}${note} Giliran ${playerLabel(nxt)}.`,
      };
    });
  };

  const handleCardClick = (card: UnoCard) => {
    if (!isMyTurn) return;
    if (!canPlayCard(card, topCard, activeColor)) {
      playSfx('wrong', 0.6);
      return;
    }
    if (card.color === 'wild') {
      playSfx('open', 0.7);
      setPendingWildCard(card);
      return;
    }
    commitPlayCard(card);
  };

  const handleDrawCard = () => {
    if (!isMyTurn) return;
    setPendingWildCard(null);
    playSfx('drop', 0.75);

    if (mpSession && sendMpAction) {
      void sendMpAction('draw-card');
      return;
    }

    setSolo((prev) => {
      if (prev.turnIdx !== 0) return prev;
      const hands = prev.hands.map((h) => [...h]);
      const drawPile = [...prev.drawPile];
      const discardPile = [...prev.discardPile];
      const calledSatu = [...prev.calledSatu];
      if (drawPile.length === 0 && discardPile.length > 1) {
        const top = discardPile.pop()!;
        drawPile.push(...shuffleArray(discardPile.splice(0, discardPile.length)));
        discardPile.push(top);
      }
      const drawn = drawPile.shift();
      if (drawn) hands[0].push(drawn);
      calledSatu[0] = false;
      const nxt = ((0 + prev.direction) % 4 + 4) % 4;
      return {
        ...prev,
        hands,
        drawPile,
        discardPile,
        calledSatu,
        turnIdx: nxt,
        lastAction: `Kamu menarik 1 kartu. Giliran ${SOLO_BOT_NAMES[nxt - 1]}.`,
      };
    });
  };

  const handleCallSatu = () => {
    playSfx('win', 0.85);
    if (mpSession && sendMpAction) {
      void sendMpAction('call-satu');
      return;
    }
    setSolo((prev) => {
      const nextCalled = [...prev.calledSatu];
      nextCalled[0] = true;
      return { ...prev, calledSatu: nextCalled, lastAction: `🔥 ${currentUserName} teriak SATU!` };
    });
  };

  const activeColorMeta = COLOR_META[activeColor];
  const hasPlayableCard = isMyTurn && myHand.some((c) => canPlayCard(c, topCard, activeColor));
  const canShoutSatu = myHand.length <= 2 && myHand.length > 0 && !iCalledSatu;

  const handleCatchOpponent = (targetId: string) => {
    playSfx('correct', 0.8);
    void sendMpAction?.('catch-satu', { targetUserId: targetId });
  };

  return (
    <div className="space-y-3">
      {/* ROYAL BLUE 4-SIDED 3D CARD TABLE ARENA (All Players Visible Around Table!) */}
      <div
        className="relative rounded-[2rem] border-[3px] border-[#D9B272] overflow-hidden min-h-[500px] sm:min-h-[560px] flex flex-col justify-between p-2.5 sm:p-4 select-none shadow-[0_10px_0_#0A2247,0_28px_54px_-16px_rgba(10,30,68,0.72),inset_0_2px_10px_rgba(255,255,255,0.22)]"
        style={{
          background:
            'radial-gradient(ellipse 75% 65% at 50% 48%, #2272CC 0%, #144F9B 56%, #0B2D5F 100%)',
        }}
      >
        {/* Subtle felt grain + active-color ambient center glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage: 'radial-gradient(rgba(255,255,255,0.22) 1px, transparent 1px)',
            backgroundSize: '14px 14px',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 sm:w-80 sm:h-80 rounded-full blur-3xl opacity-30 transition-colors duration-500"
          style={{ backgroundColor: activeColorMeta.hex }}
        />

        {/* ===== TOP OPPONENT(S) SEAT ===== */}
        <div className="relative z-10 flex flex-wrap items-start justify-center gap-3 sm:gap-5 pt-0.5 min-h-[76px]">
          {topSeats.map((seat) => (
            <OpponentCardFan
              key={seat.id}
              seat={seat}
              side="top"
              canCatch={Boolean(mpSession && seat.count === 1 && !seat.calledSatu)}
              onCatch={handleCatchOpponent}
            />
          ))}
        </div>

        {/* ===== MIDDLE ROW: LEFT SEAT + CENTER TABLE PILES + RIGHT SEAT ===== */}
        <div className="relative z-10 flex-1 flex items-center justify-between gap-1 sm:gap-3 my-2">
          {/* LEFT SEAT */}
          <div className="shrink-0 flex items-center justify-start">
            {leftSeat && (
              <OpponentCardFan
                seat={leftSeat}
                side="left"
                canCatch={Boolean(mpSession && leftSeat.count === 1 && !leftSeat.calledSatu)}
                onCatch={handleCatchOpponent}
              />
            )}
          </div>

          {/* CENTER ARENA: Curved Direction Arrows + SATU Diamond + Draw Pile + Discard Pile + Active Color Gem */}
          <div className="flex-1 flex flex-col items-center justify-center gap-2.5 min-w-0">
            <div className="relative flex items-center justify-center gap-2 sm:gap-5">
              {/* Left Curved Turn-Direction Arrow */}
              <svg
                viewBox="0 0 36 110"
                className="w-6 h-20 sm:w-9 sm:h-28 text-white/90 shrink-0 transition-transform duration-500 drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
                style={{ transform: direction === 1 ? 'scaleY(1)' : 'scaleY(-1)' }}
                aria-hidden="true"
              >
                <path
                  d="M26 98 C8 74 8 36 24 12"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4.2"
                  strokeLinecap="round"
                />
                <path
                  d="M11 20 L24 10 L29 25"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>

              {/* Center Translucent Diamond Pedestal */}
              <div className="relative flex items-center justify-center gap-2 sm:gap-3 px-2 py-2">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 sm:w-44 sm:h-44 rotate-45 rounded-2xl bg-white/10 border border-white/20 shadow-inner"
                />

                {/* SATU "1" Interactive 4-Color Diamond (Left of Draw Pile) */}
                <button
                  type="button"
                  disabled={!canShoutSatu}
                  onClick={handleCallSatu}
                  title={
                    canShoutSatu
                      ? 'Tekan untuk TERIAK SATU!'
                      : iCalledSatu
                        ? 'Sudah teriak SATU!'
                        : 'Aktif saat sisa 1–2 kartu'
                  }
                  className={`relative z-10 shrink-0 rounded-xl p-0.5 transition-all ${
                    canShoutSatu
                      ? 'cursor-pointer scale-125 animate-bounce ring-2 ring-[#F4C66A] shadow-[0_0_22px_rgba(244,198,106,0.9)]'
                      : iCalledSatu && myHand.length <= 2
                        ? 'scale-110 ring-2 ring-[#29C74A]'
                        : 'opacity-85 cursor-default'
                  }`}
                >
                  <FourColorDiamond className="w-8 h-8 sm:w-10 sm:h-10" label="1" />
                </button>

                {/* DRAW PILE */}
                <button
                  type="button"
                  disabled={!isMyTurn}
                  onClick={handleDrawCard}
                  title={isMyTurn ? 'Klik untuk tarik 1 kartu' : 'Tumpukan kartu'}
                  className={`relative z-10 group transition-transform ${
                    isMyTurn
                      ? !hasPlayableCard
                        ? 'cursor-pointer ring-4 ring-[#F4C66A] rounded-xl scale-105 animate-pulse'
                        : 'cursor-pointer hover:-translate-y-1.5'
                      : 'cursor-not-allowed opacity-90'
                  }`}
                >
                  <UnoCardBack orientation="vertical" size="lg" className="temu-3d-deck-stack" />
                  <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-[#111827]/90 border border-[#F4C66A]/80 px-2 py-0.5 text-[9.5px] font-black text-[#F4C66A] whitespace-nowrap shadow">
                    {isMyTurn ? `Tarik (${drawCount})` : drawCount}
                  </span>
                </button>

                {/* DISCARD TOP CARD */}
                <div className="relative z-10">
                  <UnoCardTile card={topCard} size="lg" />
                </div>

                {/* ACTIVE COLOR DIAMOND GEM (Right of Discard Pile) */}
                <div
                  className="relative z-10 shrink-0 flex flex-col items-center gap-1"
                  title={`Warna aktif: ${activeColorMeta.label}`}
                >
                  <div
                    style={{ backgroundColor: activeColorMeta.hex }}
                    className="w-7 h-7 sm:w-9 sm:h-9 rotate-45 rounded-[6px] border-2 border-white shadow-[0_4px_12px_rgba(0,0,0,0.45),inset_0_2px_4px_rgba(255,255,255,0.45)] transition-colors duration-300"
                  />
                  <span className="mt-1 rounded-full bg-black/45 px-1.5 py-0.5 text-[8.5px] font-extrabold text-white uppercase tracking-wide">
                    {activeColorMeta.label}
                  </span>
                </div>
              </div>

              {/* Right Curved Turn-Direction Arrow */}
              <svg
                viewBox="0 0 36 110"
                className="w-6 h-20 sm:w-9 sm:h-28 text-white/90 shrink-0 transition-transform duration-500 drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
                style={{ transform: direction === 1 ? 'scaleY(1)' : 'scaleY(-1)' }}
                aria-hidden="true"
              >
                <path
                  d="M10 12 C28 36 28 74 12 98"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4.2"
                  strokeLinecap="round"
                />
                <path
                  d="M25 90 L12 100 L7 85"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            {/* Compact Live Action Status Pill */}
            <div className="max-w-sm rounded-full bg-black/35 backdrop-blur-xs border border-white/15 px-3.5 py-1 text-center text-[11px] font-bold text-white/95 shadow-xs">
              {lastAction}
            </div>

            {/* Quick Draw Helper when No Playable Card */}
            {isMyTurn && !hasPlayableCard && (
              <button
                type="button"
                onClick={handleDrawCard}
                className="rounded-full bg-[#F4C66A] hover:bg-[#E5B450] text-[#1A1D22] border-2 border-white px-4 py-1 text-xs font-black inline-flex items-center gap-1.5 shadow-lg animate-bounce"
              >
                <AlertCircle className="h-3.5 w-3.5" /> Tidak ada kartu cocok · Tarik 1 Kartu
              </button>
            )}
          </div>

          {/* RIGHT SEAT */}
          <div className="shrink-0 flex items-center justify-end">
            {rightSeat && (
              <OpponentCardFan
                seat={rightSeat}
                side="right"
                canCatch={Boolean(mpSession && rightSeat.count === 1 && !rightSeat.calledSatu)}
                onCatch={handleCatchOpponent}
              />
            )}
          </div>
        </div>

        {/* ===== WILD COLOR PICKER OVERLAY ===== */}
        {pendingWildCard && (
          <div className="absolute inset-0 z-30 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="w-full max-w-xs rounded-3xl bg-[#FFFDF9] border-2 border-[#D9B272] p-5 text-center space-y-3 shadow-2xl">
              <p className="text-sm font-extrabold text-[#24231F]">
                Pilih Warna Baru ({cardLabel(pendingWildCard.value)})
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => commitPlayCard(pendingWildCard, c)}
                    className={`rounded-2xl py-3 text-xs font-black border-2 border-[#24231F] shadow-sm transition hover:scale-105 ${COLOR_META[c].badge}`}
                  >
                    {COLOR_META[c].label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setPendingWildCard(null)}
                className="text-xs font-bold text-[#6A6357] underline"
              >
                Batal
              </button>
            </div>
          </div>
        )}

        {/* ===== BOTTOM SEAT: YOUR PLAYER BAR + FANNED OVERLAPPING HAND ===== */}
        <div className="relative z-10 flex flex-col items-center gap-1.5 pt-1">
          {/* Player 1 Name + Turn + Score Strip (like screenshot) */}
          <div className="w-full max-w-md flex flex-wrap items-center justify-between gap-2 px-2 text-xs font-extrabold text-white">
            <div className="flex items-center gap-2">
              <span className="uppercase tracking-wider">{currentUserName}</span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                  isMyTurn
                    ? 'bg-[#F4C66A] text-[#1A1D22] shadow-[0_0_12px_rgba(244,198,106,0.75)]'
                    : 'bg-black/35 text-white/80'
                }`}
              >
                {isMyTurn ? '✨ Giliranmu!' : 'Menunggu…'}
              </span>
              {canShoutSatu && (
                <button
                  type="button"
                  onClick={handleCallSatu}
                  className="rounded-full bg-[#E02424] border border-white px-2.5 py-0.5 text-[10px] font-black text-white animate-bounce"
                >
                  TERIAK SATU!
                </button>
              )}
              {iCalledSatu && myHand.length <= 2 && (
                <span className="rounded-full bg-[#22A83B] border border-white/80 px-2 py-0.5 text-[10px] font-black text-white">
                  SATU! 🔥
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 text-[11px]">
              <span className="text-white/80">{myHand.length} kartu</span>
              <span className="inline-flex items-center gap-0.5 text-[#F4C66A]">
                {myScore} <Star className="h-3.5 w-3.5 fill-current" />
              </span>
            </div>
          </div>

          {/* Fanned Overlapping Face-Up Hand */}
          <div className="w-full overflow-x-auto pb-1 pt-4">
            <div className="flex items-end justify-center min-w-max mx-auto px-3">
              {myHand.map((card, i) => {
                const playable = isMyTurn && canPlayCard(card, topCard, activeColor);
                const overlapCls =
                  myHand.length > 10
                    ? i === 0
                      ? ''
                      : '-ml-6 sm:-ml-7'
                    : i === 0
                      ? ''
                      : '-ml-4 sm:-ml-5';
                return (
                  <UnoCardTile
                    key={card.id}
                    card={card}
                    playable={playable}
                    disabled={!playable}
                    className={overlapCls}
                    onClick={() => handleCardClick(card)}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
