import React, { useEffect, useState } from 'react';
import { RotateCw, RotateCcw, Flame, AlertCircle, Layers } from 'lucide-react';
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
  { label: string; bg: string; ring: string; badge: string; text: string }
> = {
  red: {
    label: 'Merah',
    bg: 'bg-[#DC3545]',
    ring: 'ring-[#DC3545]',
    badge: 'bg-[#DC3545] text-white',
    text: 'text-[#DC3545]',
  },
  yellow: {
    label: 'Kuning',
    bg: 'bg-[#E5A91A]',
    ring: 'ring-[#E5A91A]',
    badge: 'bg-[#E5A91A] text-[#24231F]',
    text: 'text-[#B8820D]',
  },
  green: {
    label: 'Hijau',
    bg: 'bg-[#228B5B]',
    ring: 'ring-[#228B5B]',
    badge: 'bg-[#228B5B] text-white',
    text: 'text-[#228B5B]',
  },
  blue: {
    label: 'Biru',
    bg: 'bg-[#2563EB]',
    ring: 'ring-[#2563EB]',
    badge: 'bg-[#2563EB] text-white',
    text: 'text-[#2563EB]',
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

function UnoCardTile({
  card,
  playable = false,
  disabled = false,
  size = 'md',
  onClick,
}: {
  card: UnoCard;
  playable?: boolean;
  disabled?: boolean;
  size?: 'md' | 'lg';
  onClick?: () => void;
}) {
  const meta = card.color === 'wild' ? null : COLOR_META[card.color];
  const isWild = meta === null;
  const bgCls = meta ? meta.bg : 'bg-[#24231F]';
  const centerTxt = meta ? meta.text : 'text-[#24231F]';
  const sym = cardSymbol(card.value);
  const dims = size === 'lg' ? 'w-24 h-36 sm:w-28 sm:h-40 rounded-2xl' : 'w-[68px] h-[102px] sm:w-[78px] sm:h-[116px] rounded-xl';

  return (
    <button
      type="button"
      disabled={disabled || !onClick}
      onClick={onClick}
      className={`temu-3d-uno-card relative shrink-0 ${dims} ${bgCls} border-2 border-[#24231F] p-1.5 select-none text-left transition-all duration-200 ${
        onClick
          ? playable
            ? 'temu-3d-uno-card-playable cursor-pointer ring-2 ring-[#F4C66A] -translate-y-1.5'
            : 'opacity-55 cursor-not-allowed'
          : ''
      }`}
      aria-label={`Kartu ${meta ? meta.label : 'Wild'} ${cardLabel(card.value)}`}
    >
      {/* Glossy 3D plastic card light sheen */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] bg-gradient-to-br from-white/35 via-transparent to-black/15"
      />
      {/* Inner cream border */}
      <div className="w-full h-full rounded-[9px] border border-[#FFFDF9]/75 relative overflow-hidden flex items-center justify-center">
        {/* Corner top-left */}
        <span className="absolute top-1 left-1.5 text-[11px] font-black text-[#FFFDF9] leading-none drop-shadow-xs">
          {sym}
        </span>
        {/* Corner bottom-right */}
        <span className="absolute bottom-1 right-1.5 text-[11px] font-black text-[#FFFDF9] leading-none rotate-180 drop-shadow-xs">
          {sym}
        </span>

        {/* Center oval */}
        <div className="w-[74%] h-[68%] rounded-full bg-[#FFFDF9]/95 -rotate-12 flex flex-col items-center justify-center shadow-xs">
          {isWild ? (
            <div className="flex flex-col items-center">
              <div className="grid grid-cols-2 gap-0.5 mb-0.5 rotate-12">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#DC3545]" />
                <span className="h-2.5 w-2.5 rounded-xs bg-[#E5A91A]" />
                <span className="h-2.5 w-2.5 rounded-xs bg-[#228B5B]" />
                <span className="h-2.5 w-2.5 rounded-xs bg-[#2563EB]" />
              </div>
              <span className="text-sm sm:text-base font-black text-[#24231F] leading-none rotate-12">{sym}</span>
            </div>
          ) : (
            <span className={`${size === 'lg' ? 'text-3xl' : 'text-xl sm:text-2xl'} font-black ${centerTxt} rotate-12 leading-none`}>
              {sym}
            </span>
          )}
        </div>
      </div>
    </button>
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

  const opponents = mpSession
    ? mpSession.players
        .filter((p) => p.userId !== currentUserId)
        .map((p) => ({
          id: p.userId,
          name: p.displayName,
          count: mpState.handCounts?.[p.userId] ?? 0,
          isTurn: mpSession.turnUserId === p.userId,
          calledSatu: Boolean(mpState.calledSatu?.[p.userId]),
        }))
    : SOLO_BOT_NAMES.map((name, i) => ({
        id: `bot-${i + 1}`,
        name,
        count: solo.hands[i + 1]?.length ?? 0,
        isTurn: solo.turnIdx === i + 1,
        calledSatu: solo.calledSatu[i + 1],
      }));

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

  return (
    <div className="space-y-4">
      {/* Opponents Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {opponents.map((opp) => (
          <div
            key={opp.id}
            className={`rounded-2xl px-3 py-2.5 border transition flex items-center justify-between gap-2 ${
              opp.isTurn
                ? 'bg-[#FDF4DC] border-[#D9962B] shadow-xs'
                : 'bg-[#FFF7E8] border-[#24231F]/10'
            }`}
          >
            <div className="min-w-0">
              <div className="text-xs font-extrabold truncate flex items-center gap-1">
                {opp.isTurn && <span className="h-2 w-2 rounded-full bg-[#C96B45] animate-pulse shrink-0" />}
                <span className="truncate">{opp.name}</span>
              </div>
              <div className="text-[11px] font-semibold text-[#6A6357] inline-flex items-center gap-1">
                <Layers className="h-3 w-3" /> {opp.count} kartu
              </div>
            </div>

            {opp.count === 1 && opp.calledSatu && (
              <span className="rounded-full bg-[#DC3545] text-white px-2 py-0.5 text-[10px] font-black shrink-0">
                SATU!
              </span>
            )}
            {mpSession && opp.count === 1 && !opp.calledSatu && (
              <button
                type="button"
                onClick={() => {
                  playSfx('correct', 0.8);
                  void sendMpAction?.('catch-satu', { targetUserId: opp.id });
                }}
                className="rounded-full bg-[#C96B45] text-white px-2.5 py-1 text-[10px] font-extrabold shrink-0 animate-bounce"
              >
                Tangkap +2!
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Center 3D Luxury Velvet Lounge Table: Stacked 3D Deck + Angled 3D Discard */}
      <div className="temu-3d-uno-table rounded-[2rem] text-[#FFFDF9] p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-extrabold shadow-sm ${activeColorMeta.badge}`}>
            Warna Aktif: {activeColorMeta.label}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#FFFDF9]/15 border border-[#FFFDF9]/15 px-3 py-1">
            {direction === 1 ? <RotateCw className="h-3.5 w-3.5" /> : <RotateCcw className="h-3.5 w-3.5" />}
            {direction === 1 ? 'Searah' : 'Balik Arah'}
          </span>
        </div>

        <div className="flex items-center justify-center gap-6 sm:gap-10 py-3" style={{ perspective: '900px' }}>
          {/* Stacked 3D Draw Pile */}
          <button
            type="button"
            disabled={!isMyTurn}
            onClick={handleDrawCard}
            style={{ transform: 'rotateX(12deg) rotateY(8deg)' }}
            className={`temu-3d-deck-stack relative w-24 h-36 sm:w-28 sm:h-40 rounded-2xl bg-gradient-to-b from-[#253830] to-[#131F1A] border-2 border-[#F4C66A] flex flex-col items-center justify-center gap-1.5 transition-all duration-200 ${
              isMyTurn
                ? !hasPlayableCard
                  ? 'cursor-pointer ring-4 ring-[#F4C66A]/80 scale-105 animate-pulse'
                  : 'cursor-pointer hover:-translate-y-2 hover:scale-[1.03]'
                : 'opacity-75 cursor-not-allowed'
            }`}
          >
            <div className="w-14 h-20 rounded-xl bg-gradient-to-br from-[#DC7E57] to-[#A64823] border border-[#FFFDF9]/75 -rotate-12 flex items-center justify-center shadow-md">
              <span className="text-xs font-black text-[#FFFDF9] rotate-12 tracking-wider">SATU</span>
            </div>
            <span className="text-[11px] font-extrabold text-[#F4C66A]">
              {isMyTurn ? 'Tarik Kartu' : 'Tumpukan'} ({drawCount})
            </span>
          </button>

          {/* Angled 3D Discard Top Card with Stacked Depth Beneath */}
          <div className="flex flex-col items-center gap-2">
            <div className="relative" style={{ transform: 'rotateX(10deg) rotateZ(-3deg)' }}>
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-2xl bg-[#FFFDF9]/20 border border-[#FFFDF9]/25 rotate-6 translate-x-1.5 translate-y-1.5"
              />
              <UnoCardTile card={topCard} size="lg" />
            </div>
            <span className="text-[10px] font-bold text-[#F4C66A]/90 uppercase tracking-wider">Kartu Meja</span>
          </div>
        </div>

        {/* Live Action Status Bar */}
        <div className="rounded-2xl bg-[#FFFDF9]/12 px-3.5 py-2 text-center text-xs font-semibold text-[#FFFDF9]">
          {lastAction}
        </div>
      </div>

      {/* Wild Color Picker Modal/Bar */}
      {pendingWildCard && (
        <div className="rounded-2xl bg-[#FFFBEF] border-2 border-[#F4C66A] p-4 text-center space-y-2.5">
          <p className="text-xs font-extrabold text-[#24231F]">
            Pilih Warna Baru untuk {cardLabel(pendingWildCard.value)}:
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => commitPlayCard(pendingWildCard, c)}
                className={`rounded-xl py-2.5 text-xs font-extrabold border-2 border-[#24231F] transition hover:scale-105 ${COLOR_META[c].badge}`}
              >
                {COLOR_META[c].label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setPendingWildCard(null)}
            className="text-[11px] font-bold text-[#6A6357] underline"
          >
            Batal pilih kartu
          </button>
        </div>
      )}

      {/* Player Hand Controls Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full px-3.5 py-1 text-xs font-extrabold ${
              isMyTurn ? 'bg-[#C96B45] text-[#FFFDF9]' : 'bg-[#F5E9D6] text-[#6A6357]'
            }`}
          >
            {isMyTurn ? '✨ Giliranmu!' : 'Menunggu giliran lawan…'}
          </span>
          <span className="text-xs font-bold text-[#6A6357]">Kartumu: {myHand.length}</span>
        </div>

        <div className="flex items-center gap-2">
          {myHand.length <= 2 && myHand.length > 0 && !iCalledSatu && (
            <button
              type="button"
              onClick={handleCallSatu}
              className="rounded-full bg-[#DC3545] hover:bg-[#B91C1C] text-white border-2 border-[#24231F] px-4 py-1.5 text-xs font-black inline-flex items-center gap-1 shadow-md animate-bounce"
            >
              <Flame className="h-3.5 w-3.5" /> TERIAK SATU!
            </button>
          )}
          {iCalledSatu && myHand.length <= 2 && (
            <span className="rounded-full bg-[#E9F2EC] text-[#264A3D] px-3 py-1 text-xs font-extrabold">
              🔥 Sudah teriak SATU!
            </span>
          )}
          {isMyTurn && !hasPlayableCard && (
            <button
              type="button"
              onClick={handleDrawCard}
              className="temu-btn-primary rounded-full px-3.5 py-1.5 text-xs font-extrabold inline-flex items-center gap-1"
            >
              <AlertCircle className="h-3.5 w-3.5" /> Tidak cocok · Tarik 1 Kartu
            </button>
          )}
        </div>
      </div>

      {/* Player Hand Cards (Responsive wrap + touch-friendly!) */}
      <div className="rounded-3xl bg-[#FFF7E8] border border-[#24231F]/12 p-3.5 sm:p-4">
        <div className="flex flex-wrap justify-center gap-2 sm:gap-2.5 pt-2">
          {myHand.map((card) => {
            const playable = isMyTurn && canPlayCard(card, topCard, activeColor);
            return (
              <UnoCardTile
                key={card.id}
                card={card}
                playable={playable}
                disabled={!playable}
                onClick={() => handleCardClick(card)}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
