import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Crown, RotateCcw, Flag, Handshake, Box, FlipVertical2, Sparkles } from 'lucide-react';
import type { GameComponentProps } from './ArcadeGames';
import { playSfx, playTone } from './soundSynth';
import { useSoloGameState } from './gameUtils';
import {
  applyChessMove,
  chooseBestChessMove,
  createInitialChessState,
  findKingSquare,
  getLegalMovesForSquare,
  materialScore,
  type ChessColor,
  type ChessMove,
  type ChessPiece,
  type ChessPieceType,
  type ChessState,
} from '../../shared/chessEngine';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

const PIECE_NAMES_ID: Record<ChessPieceType, string> = {
  p: 'Pion',
  n: 'Kuda',
  b: 'Gajah',
  r: 'Benteng',
  q: 'Menteri',
  k: 'Raja',
};

const CAPTURED_GLYPH: Record<ChessColor, Record<ChessPieceType, string>> = {
  w: { p: '♙', n: '♘', b: '♗', r: '♖', q: '♕', k: '♔' },
  b: { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' },
};

/**
 * Custom 3D-shaded Staunton Chess Piece SVG (ceramic ivory-gold for White,
 * deep obsidian-emerald with antique gold trim for Black).
 * Renders crisp & identical across iOS, Android, macOS, and Windows!
 */
function ChessPieceSvg({
  piece,
  size = 'board',
}: {
  piece: ChessPiece;
  size?: 'board' | 'picker';
}) {
  const isWhite = piece.color === 'w';
  const gid = `cp-${piece.color}-${piece.type}-${size}`;
  const fillLight = isWhite ? '#FFFFFF' : '#4A4640';
  const fillMid = isWhite ? '#F6ECD8' : '#25231F';
  const fillDark = isWhite ? '#CEBA96' : '#11100E';
  const stroke = isWhite ? '#5C4326' : '#EBC878';
  const accent = isWhite ? '#D9962B' : '#F4C66A';

  return (
    <svg
      viewBox="0 0 48 48"
      className={size === 'picker' ? 'w-11 h-11' : 'w-[82%] h-[82%] select-none pointer-events-none'}
      style={{
        filter: isWhite
          ? 'drop-shadow(0 4px 3px rgba(32, 22, 10, 0.45))'
          : 'drop-shadow(0 4px 3px rgba(0, 0, 0, 0.6))',
      }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gid} x1="18%" y1="10%" x2="88%" y2="95%">
          <stop offset="0%" stopColor={fillLight} />
          <stop offset="52%" stopColor={fillMid} />
          <stop offset="100%" stopColor={fillDark} />
        </linearGradient>
      </defs>

      {/* Shared sculpted 3D pedestal base */}
      <ellipse cx="24" cy="41.5" rx="14" ry="3.2" fill={`url(#${gid})`} stroke={stroke} strokeWidth="1.5" />
      <rect x="12" y="37" width="24" height="4.2" rx="2" fill={`url(#${gid})`} stroke={stroke} strokeWidth="1.4" />

      {piece.type === 'p' && (
        <g>
          <path
            d="M16 37 C17 30 20 27 20 23 H28 C28 27 31 30 32 37 Z"
            fill={`url(#${gid})`}
            stroke={stroke}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <ellipse cx="24" cy="23" rx="6" ry="2.1" fill={accent} stroke={stroke} strokeWidth="1.1" />
          <circle cx="24" cy="15.5" r="6.5" fill={`url(#${gid})`} stroke={stroke} strokeWidth="1.5" />
          <circle cx="21.8" cy="13.2" r="2" fill="#FFFFFF" opacity={isWhite ? '0.8' : '0.28'} />
        </g>
      )}

      {piece.type === 'r' && (
        <g>
          <path
            d="M15 37 L17 20 H31 L33 37 Z"
            fill={`url(#${gid})`}
            stroke={stroke}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M13 20 V11 H17.5 V14.5 H21.5 V11 H26.5 V14.5 H30.5 V11 H35 V20 Z"
            fill={`url(#${gid})`}
            stroke={stroke}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <line x1="15.5" y1="20" x2="32.5" y2="20" stroke={accent} strokeWidth="1.8" />
        </g>
      )}

      {piece.type === 'n' && (
        <g>
          <path
            d="M15 37 C15 28 19 25 20 21 C17 22 14 23 12 20 C11 18 13 14 17 11 C18 8.5 21 7.5 23 8.5 L25 6.5 L27 9.5 C32 11 35 16.5 34 24 C33.5 29 33 33 34 37 Z"
            fill={`url(#${gid})`}
            stroke={stroke}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <circle cx="20.5" cy="14" r="1.4" fill={accent} />
          <path d="M27 12 C30 15 31 20 30 27" fill="none" stroke={accent} strokeWidth="1.4" strokeLinecap="round" />
        </g>
      )}

      {piece.type === 'b' && (
        <g>
          <path
            d="M16 37 C17.5 30 19.5 27 20 23 H28 C28.5 27 30.5 30 32 37 Z"
            fill={`url(#${gid})`}
            stroke={stroke}
            strokeWidth="1.5"
          />
          <path
            d="M24 9 C18.5 13 17 19.5 19.5 23.5 H28.5 C31 19.5 29.5 13 24 9 Z"
            fill={`url(#${gid})`}
            stroke={stroke}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <circle cx="24" cy="7.5" r="2.3" fill={accent} stroke={stroke} strokeWidth="1.1" />
          <line x1="21.5" y1="15.5" x2="26.5" y2="19.5" stroke={accent} strokeWidth="1.7" strokeLinecap="round" />
        </g>
      )}

      {piece.type === 'q' && (
        <g>
          <path
            d="M15 37 L18 24 H30 L33 37 Z"
            fill={`url(#${gid})`}
            stroke={stroke}
            strokeWidth="1.5"
          />
          <path
            d="M15 24 L11 12 L18.5 19 L24 9.5 L29.5 19 L37 12 L33 24 Z"
            fill={`url(#${gid})`}
            stroke={stroke}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {[11, 24, 37].map((cx, i) => (
            <circle key={cx} cx={cx} cy={i === 1 ? 8.5 : 11} r="2.1" fill={accent} stroke={stroke} strokeWidth="1" />
          ))}
          <line x1="16" y1="24.5" x2="32" y2="24.5" stroke={accent} strokeWidth="1.8" />
        </g>
      )}

      {piece.type === 'k' && (
        <g>
          <path
            d="M15 37 L17.5 24 H30.5 L33 37 Z"
            fill={`url(#${gid})`}
            stroke={stroke}
            strokeWidth="1.5"
          />
          <path
            d="M17 24 C13 19 14 12.5 19.5 13 C22 13.3 23.5 15 24 16.5 C24.5 15 26 13.3 28.5 13 C34 12.5 35 19 31 24 Z"
            fill={`url(#${gid})`}
            stroke={stroke}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Royal Crown Cross */}
          <path d="M24 5 V13 M20.5 8.5 H27.5" stroke={accent} strokeWidth="2.6" strokeLinecap="round" />
          <line x1="16" y1="24.5" x2="32" y2="24.5" stroke={accent} strokeWidth="1.8" />
        </g>
      )}
    </svg>
  );
}

interface SoloChessBundle {
  state: ChessState;
  undoStack: ChessState[];
}

export function CaturNusantaraGame({
  onFinish,
  onScoreUpdate,
  sessionLength = 'medium',
  mpSession,
  sendMpAction,
  currentUserId,
  currentUserName,
}: GameComponentProps) {
  const effectiveLen = mpSession?.sessionLength ?? sessionLength;
  const aiDifficulty: 'easy' | 'medium' | 'hard' =
    effectiveLen === 'short' ? 'easy' : effectiveLen === 'long' ? 'hard' : 'medium';
  const aiLabel =
    aiDifficulty === 'easy' ? 'Bot Santai' : aiDifficulty === 'hard' ? 'Bot Master' : 'Bot Menantang';

  const [solo, setSolo] = useSoloGameState<SoloChessBundle>(
    'catur-nusantara:state',
    () => ({ state: createInitialChessState(), undoStack: [] }),
    !mpSession
  );

  const [selectedSq, setSelectedSq] = useState<number | null>(null);
  const [pendingPromo, setPendingPromo] = useState<{ from: number; to: number } | null>(null);
  const [is3DView, setIs3DView] = useState(true);
  const [manualFlip, setManualFlip] = useState(false);
  const [botThinking, setBotThinking] = useState(false);
  const [localError, setLocalError] = useState('');
  const finishedReportedRef = useRef(false);

  // Resolve authoritative MP state vs Solo state
  const mpState = mpSession?.state as
    | {
        whiteUserId?: string;
        blackUserId?: string | null;
        chess?: ChessState;
        drawOfferBy?: string | null;
      }
    | undefined;

  const chess: ChessState = mpSession && mpState?.chess ? mpState.chess : solo.state;

  const whiteUserId = mpSession ? mpState?.whiteUserId ?? mpSession.players[0]?.userId : currentUserId;
  const blackUserId = mpSession ? mpState?.blackUserId ?? null : 'bot-ai';
  const isTwoPlayerMp = Boolean(mpSession && blackUserId && blackUserId !== whiteUserId);

  const myColor: ChessColor | 'spectator' = !mpSession
    ? 'w'
    : currentUserId === whiteUserId
      ? 'w'
      : currentUserId === blackUserId
        ? 'b'
        : 'spectator';

  const whiteName = mpSession
    ? mpSession.players.find((p) => p.userId === whiteUserId)?.displayName ?? 'Putih'
    : currentUserName;
  const blackName = mpSession
    ? mpSession.players.find((p) => p.userId === blackUserId)?.displayName ?? 'Mode Latihan (2 Sisi)'
    : aiLabel;

  const isGameOver = chess.status === 'checkmate' || chess.status === 'stalemate' || chess.status === 'draw';

  const canIMoveNow = !isGameOver && (
    !mpSession
      ? chess.turn === 'w' && !botThinking
      : isTwoPlayerMp
        ? myColor === chess.turn
        : currentUserId === whiteUserId
  );

  const boardFlipped = (myColor === 'b') !== manualFlip;

  const legalMovesForSelected = useMemo<ChessMove[]>(() => {
    if (selectedSq === null || !canIMoveNow) return [];
    return getLegalMovesForSquare(chess, selectedSq);
  }, [chess, selectedSq, canIMoveNow]);

  const legalTargetMap = useMemo(() => {
    const map = new Map<number, ChessMove[]>();
    for (const mv of legalMovesForSelected) {
      const list = map.get(mv.to) ?? [];
      list.push(mv);
      map.set(mv.to, list);
    }
    return map;
  }, [legalMovesForSelected]);

  const checkedKingSq = useMemo(() => {
    if (chess.status !== 'check' && chess.status !== 'checkmate') return -1;
    return findKingSquare(chess.board, chess.turn);
  }, [chess.board, chess.status, chess.turn]);

  // Clear selection when turn or board changes
  useEffect(() => {
    setSelectedSq(null);
    setPendingPromo(null);
  }, [chess.history.length]);

  // Solo AI Bot Turn
  useEffect(() => {
    if (mpSession || isGameOver || chess.turn !== 'b') return;
    setBotThinking(true);
    const timer = window.setTimeout(() => {
      const best = chooseBestChessMove(solo.state, aiDifficulty);
      if (best) {
        const res = applyChessMove(solo.state, best.from, best.to, best.promotion ?? 'q');
        if (!('error' in res)) {
          playSfx(
            res.state.status === 'checkmate'
              ? 'wrong'
              : res.state.status === 'check'
                ? 'glass'
                : best.isCapture
                  ? 'pop2'
                  : 'drop',
            0.8
          );
          setSolo((prev) => ({
            state: res.state,
            undoStack: prev.undoStack,
          }));
        }
      }
      setBotThinking(false);
    }, 520);
    return () => window.clearTimeout(timer);
  }, [mpSession, isGameOver, chess.turn, solo.state, aiDifficulty, setSolo]);

  // Report Solo game completion to Arena Results screen cleanly
  useEffect(() => {
    if (mpSession || !isGameOver || finishedReportedRef.current) return;
    finishedReportedRef.current = true;
    const t = window.setTimeout(() => {
      const won = chess.winner === 'w';
      const score =
        chess.winner === 'w'
          ? 300 + Math.max(0, 60 - chess.fullmoveNumber) * 3
          : chess.winner === 'draw'
            ? 160
            : 80 + materialScore(chess.capturedByWhite) * 5;
      onFinish(score, chess.statusReason, won);
    }, 1500);
    return () => window.clearTimeout(t);
  }, [mpSession, isGameOver, chess.winner, chess.fullmoveNumber, chess.capturedByWhite, chess.statusReason, onFinish]);

  const commitMove = (from: number, to: number, promotion: 'q' | 'r' | 'b' | 'n' = 'q') => {
    setLocalError('');
    setPendingPromo(null);
    setSelectedSq(null);

    if (mpSession && sendMpAction) {
      playSfx('drop', 0.8);
      void sendMpAction('move', { from, to, promotion });
      return;
    }

    const res = applyChessMove(solo.state, from, to, promotion);
    if ('error' in res) {
      setLocalError(res.error);
      playTone(200, 0.12, 'sawtooth');
      return;
    }
    playSfx(
      res.state.status === 'checkmate'
        ? 'win'
        : res.state.status === 'check'
          ? 'glass'
          : res.move.isCapture
            ? 'pop2'
            : 'drop',
      0.85
    );
    onScoreUpdate?.(materialScore(res.state.capturedByWhite) * 15);
    setSolo((prev) => ({
      state: res.state,
      undoStack: [...prev.undoStack.slice(-24), prev.state],
    }));
  };

  const handleSquareClick = (sq: number) => {
    if (!canIMoveNow) return;
    setLocalError('');
    const piece = chess.board[sq];

    // If clicking a valid destination for currently selected piece
    if (selectedSq !== null && legalTargetMap.has(sq)) {
      const options = legalTargetMap.get(sq)!;
      if (options.some((m) => Boolean(m.promotion))) {
        setPendingPromo({ from: selectedSq, to: sq });
        playSfx('pop', 0.65);
        return;
      }
      commitMove(selectedSq, sq);
      return;
    }

    // Select own piece (or active turn piece if 1-player MP practice)
    if (piece && piece.color === chess.turn) {
      if (selectedSq === sq) {
        setSelectedSq(null);
      } else {
        setSelectedSq(sq);
        playSfx('tick', 0.5);
      }
      return;
    }

    setSelectedSq(null);
  };

  const handleUndoSolo = () => {
    if (mpSession || botThinking || solo.undoStack.length === 0) return;
    playSfx('click', 0.6);
    setSelectedSq(null);
    setSolo((prev) => {
      const copy = [...prev.undoStack];
      const prevState = copy.pop()!;
      return { state: prevState, undoStack: copy };
    });
  };

  const handleResign = () => {
    if (isGameOver) return;
    playSfx('wrong', 0.75);
    if (mpSession && sendMpAction) {
      void sendMpAction('resign');
      return;
    }
    finishedReportedRef.current = true;
    onFinish(60 + materialScore(chess.capturedByWhite) * 5, 'Kamu menyerah. Coba strategi pembukaan baru di ronde berikutnya!', false);
  };

  const whiteMat = materialScore(chess.capturedByWhite);
  const blackMat = materialScore(chess.capturedByBlack);
  const matDiff = whiteMat - blackMat;

  const topColor: ChessColor = boardFlipped ? 'w' : 'b';
  const bottomColor: ChessColor = boardFlipped ? 'b' : 'w';

  const renderPlayerStrip = (color: ChessColor) => {
    const name = color === 'w' ? whiteName : blackName;
    const isActiveTurn = !isGameOver && chess.turn === color;
    const captured = color === 'w' ? chess.capturedByWhite : chess.capturedByBlack;
    const enemyColor: ChessColor = color === 'w' ? 'b' : 'w';
    const advantage = color === 'w' ? matDiff : -matDiff;

    return (
      <div
        className={`rounded-2xl px-3.5 py-2.5 border transition flex flex-wrap items-center justify-between gap-2 ${
          isActiveTurn
            ? 'bg-gradient-to-r from-[#FDF4DC] to-[#FFFDF8] border-[#D9962B] shadow-[0_3px_0_rgba(182,122,25,0.25)]'
            : 'bg-[#FFF7E8] border-[#24231F]/10'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`h-4 w-4 rounded-full border shrink-0 shadow-xs ${
              color === 'w'
                ? 'bg-gradient-to-b from-white to-[#E5D4B3] border-[#5C4326]'
                : 'bg-gradient-to-b from-[#3A3833] to-[#11100E] border-[#EBC878]'
            }`}
          />
          <span className="text-xs font-extrabold truncate text-[#24231F]">{name}</span>
          <span className="text-[10px] font-bold text-[#6A6357] uppercase">
            ({color === 'w' ? 'Putih' : 'Hitam'})
          </span>
          {isActiveTurn && (
            <span className="rounded-full bg-[#264A3D] text-[#FFFDF9] px-2 py-0.5 text-[10px] font-extrabold animate-pulse">
              {color === 'b' && !mpSession && botThinking ? 'Berpikir…' : 'Giliran'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-sm leading-none">
          <span className="tracking-tight text-[#24231F]/80">
            {captured.map((t, i) => (
              <span key={`${t}-${i}`}>{CAPTURED_GLYPH[enemyColor][t]}</span>
            ))}
          </span>
          {advantage > 0 && (
            <span className="rounded-full bg-[#E9F2EC] text-[#264A3D] px-2 py-0.5 text-[10px] font-black">
              +{advantage}
            </span>
          )}
        </div>
      </div>
    );
  };

  // Generate display order of 64 squares based on board orientation
  const displaySquares = useMemo(() => {
    const arr: number[] = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const boardR = boardFlipped ? 7 - r : r;
        const boardC = boardFlipped ? 7 - c : c;
        arr.push(boardR * 8 + boardC);
      }
    }
    return arr;
  }, [boardFlipped]);

  const drawOfferBy = mpState?.drawOfferBy ?? null;

  return (
    <div className="space-y-4">
      {/* Status Banner + 3D View Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-3.5 py-1 border ${
              chess.status === 'check' || chess.status === 'checkmate'
                ? 'bg-[#FCE8E6] border-[#DC3545]/50 text-[#B91C1C]'
                : 'bg-[#FDF4DC] border-[#F2DC9B] text-[#24231F]'
            }`}
          >
            {chess.statusReason}
          </span>
          {!mpSession && (
            <span className="rounded-full bg-[#E9F2EC] text-[#264A3D] px-3 py-1">
              <Sparkles className="h-3 w-3 inline mr-1" />
              {aiLabel}
            </span>
          )}
          {myColor === 'spectator' && (
            <span className="rounded-full bg-[#24231F] text-[#FFFDF9] px-3 py-1">Mode Penonton</span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              playSfx('tick', 0.45);
              setIs3DView((v) => !v);
            }}
            className={`rounded-full px-3 py-1 text-[11px] font-extrabold border inline-flex items-center gap-1 transition ${
              is3DView
                ? 'bg-[#264A3D] text-[#FFFDF9] border-[#264A3D]'
                : 'bg-white text-[#24231F] border-[#24231F]/15'
            }`}
          >
            <Box className="h-3 w-3" /> {is3DView ? 'Papan 3D' : '2D Atas'}
          </button>
          <button
            type="button"
            onClick={() => {
              playSfx('tick', 0.45);
              setManualFlip((f) => !f);
            }}
            className="rounded-full bg-white hover:bg-[#FFF7E8] text-[#24231F] border border-[#24231F]/15 px-3 py-1 text-[11px] font-bold inline-flex items-center gap-1"
            title="Putar Papan"
          >
            <FlipVertical2 className="h-3 w-3" /> Putar
          </button>
        </div>
      </div>

      {/* Main Split: 3D Chessboard + Move History & Actions */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        <div className="md:col-span-8 space-y-2.5">
          {renderPlayerStrip(topColor)}

          {/* SCULPTED 3D ROSEWOOD & GOLD CHESSBOARD */}
          <div
            className="mx-auto w-full max-w-[490px] py-1"
            style={{ perspective: '1050px' }}
          >
            <div
              className="rounded-[1.6rem] bg-gradient-to-b from-[#785334] via-[#4F351E] to-[#2E1E10] border-2 border-[#D9B272] p-2.5 sm:p-3.5 transition-transform duration-500 ease-out shadow-[0_12px_0_#1D1209,0_30px_54px_-16px_rgba(24,14,6,0.68),inset_0_2px_2px_rgba(255,240,205,0.38)]"
              style={{
                transform: is3DView ? 'rotateX(10deg)' : 'rotateX(0deg)',
                transformStyle: 'preserve-3d',
              }}
            >
              <div className="grid grid-cols-8 grid-rows-8 w-full aspect-square rounded-xl overflow-hidden border-2 border-[#26180C] shadow-[inset_0_4px_12px_rgba(0,0,0,0.45)]">
                {displaySquares.map((sq, displayIdx) => {
                  const r = Math.floor(sq / 8);
                  const c = sq % 8;
                  const isLight = (r + c) % 2 === 0;
                  const piece = chess.board[sq];
                  const isSelected = selectedSq === sq;
                  const isLastMove = chess.lastMove && (chess.lastMove.from === sq || chess.lastMove.to === sq);
                  const isLegalTarget = legalTargetMap.has(sq);
                  const isCaptureTarget = isLegalTarget && (Boolean(piece) || legalTargetMap.get(sq)?.some((m) => m.isEnPassant));
                  const isCheckedKing = sq === checkedKingSq;

                  const dispRow = Math.floor(displayIdx / 8);
                  const dispCol = displayIdx % 8;
                  const showRank = dispCol === 0;
                  const showFile = dispRow === 7;

                  let sqBg = isLight
                    ? 'bg-gradient-to-br from-[#FFF8E8] to-[#EFE0BE]'
                    : 'bg-gradient-to-br from-[#42705B] to-[#2A4E3F]';
                  if (isSelected) {
                    sqBg = 'bg-gradient-to-br from-[#FFE484] to-[#E5A91A]';
                  } else if (isCheckedKing) {
                    sqBg = 'bg-gradient-to-br from-[#FF7B7B] to-[#C82333]';
                  } else if (isLastMove) {
                    sqBg = isLight
                      ? 'bg-gradient-to-br from-[#F9E7A8] to-[#EBD07C]'
                      : 'bg-gradient-to-br from-[#648D52] to-[#4A703E]';
                  }

                  return (
                    <button
                      key={sq}
                      type="button"
                      onClick={() => handleSquareClick(sq)}
                      className={`relative w-full h-full aspect-square min-w-0 min-h-0 flex items-center justify-center p-0 border-0 rounded-none! shadow-none! select-none touch-manipulation transition-colors ${sqBg} ${
                        canIMoveNow && ((piece && piece.color === chess.turn) || isLegalTarget)
                          ? 'cursor-pointer'
                          : 'cursor-default'
                      }`}
                      style={{ transform: 'none', boxShadow: 'none' }}
                      aria-label={`Petak ${FILES[c]}${8 - r}${piece ? ` ${PIECE_NAMES_ID[piece.type]}` : ''}`}
                    >
                      {/* Coordinate labels */}
                      {showRank && (
                        <span
                          className={`pointer-events-none absolute top-0.5 left-1 text-[8px] sm:text-[9px] font-black leading-none ${
                            isLight ? 'text-[#5C4326]/70' : 'text-[#FFF7E8]/70'
                          }`}
                        >
                          {8 - r}
                        </span>
                      )}
                      {showFile && (
                        <span
                          className={`pointer-events-none absolute bottom-0.5 right-1 text-[8px] sm:text-[9px] font-black leading-none ${
                            isLight ? 'text-[#5C4326]/70' : 'text-[#FFF7E8]/70'
                          }`}
                        >
                          {FILES[c]}
                        </span>
                      )}

                      {/* Legal quiet move 3D dot */}
                      {isLegalTarget && !isCaptureTarget && (
                        <span className="pointer-events-none h-3 w-3 sm:h-3.5 sm:w-3.5 rounded-full bg-[#264A3D]/65 border border-[#FFFDF9]/80 shadow-sm" />
                      )}

                      {/* Legal capture ring */}
                      {isCaptureTarget && (
                        <span className="pointer-events-none absolute inset-1 rounded-full border-[3px] border-[#C96B45] shadow-[0_0_8px_rgba(201,107,69,0.75)]" />
                      )}

                      {/* 3D Upright Standing Chess Piece */}
                      {piece && (
                        <div
                          className="w-full h-full flex items-center justify-center transition-transform duration-200"
                          style={{
                            transform: isSelected
                              ? is3DView
                                ? 'rotateX(-10deg) translateY(-5px) scale(1.12)'
                                : 'translateY(-4px) scale(1.1)'
                              : is3DView
                                ? 'rotateX(-10deg) translateY(-1.5px)'
                                : 'none',
                          }}
                        >
                          <ChessPieceSvg piece={piece} />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {renderPlayerStrip(bottomColor)}
        </div>

        {/* Right Panel: Move History, Promotion & Match Controls */}
        <div className="md:col-span-4 space-y-3">
          {/* Promotion Picker */}
          {pendingPromo && (
            <div className="rounded-2xl bg-[#FFFBEF] border-2 border-[#D9962B] p-3.5 text-center space-y-2 shadow-md">
              <p className="text-xs font-extrabold text-[#24231F]">Promosi Pion! Pilih Bidak Baru:</p>
              <div className="grid grid-cols-4 gap-1.5">
                {(['q', 'r', 'b', 'n'] as const).map((pt) => (
                  <button
                    key={pt}
                    type="button"
                    onClick={() => commitMove(pendingPromo.from, pendingPromo.to, pt)}
                    className="rounded-xl bg-white hover:bg-[#FDF4DC] border border-[#24231F]/15 p-1.5 flex flex-col items-center gap-0.5 transition"
                  >
                    <ChessPieceSvg piece={{ color: chess.turn, type: pt }} size="picker" />
                    <span className="text-[10px] font-extrabold text-[#24231F]">{PIECE_NAMES_ID[pt]}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Draw Offer Notification in MP */}
          {mpSession && drawOfferBy && drawOfferBy !== currentUserId && myColor !== 'spectator' && !isGameOver && (
            <div className="rounded-2xl bg-[#FDF4DC] border-2 border-[#D9962B] p-3 text-center space-y-2">
              <p className="text-xs font-extrabold text-[#24231F]">Lawan menawarkan hasil SERI!</p>
              <button
                type="button"
                onClick={() => void sendMpAction?.('offer-draw')}
                className="temu-btn-primary rounded-full px-4 py-1.5 text-xs font-extrabold"
              >
                Setujui Seri (Handshake)
              </button>
            </div>
          )}

          {localError && <p className="text-xs font-bold text-[#C96B45]">{localError}</p>}

          {/* Move Notation History */}
          <div className="rounded-2xl bg-[#FFF7E8] border border-[#24231F]/12 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs font-extrabold text-[#264A3D]">
              <span className="inline-flex items-center gap-1">
                <Crown className="h-3.5 w-3.5 text-[#D9962B]" /> Catatan Langkah
              </span>
              <span className="text-[11px] text-[#6A6357]">Ronde #{chess.fullmoveNumber}</span>
            </div>
            <div className="max-h-48 overflow-y-auto pr-1 space-y-1 text-xs">
              {chess.history.length === 0 ? (
                <p className="text-[11px] text-[#6A6357]">
                  Belum ada langkah. Ketuk bidak Putih untuk memulai!
                </p>
              ) : (
                Array.from({ length: Math.ceil(chess.history.length / 2) }).map((_, pairIdx) => (
                  <div
                    key={pairIdx}
                    className="grid grid-cols-12 items-center rounded-lg bg-white/80 px-2 py-1 font-bold"
                  >
                    <span className="col-span-2 text-[#6A6357] text-[10px]">{pairIdx + 1}.</span>
                    <span className="col-span-5 text-[#24231F]">{chess.history[pairIdx * 2]}</span>
                    <span className="col-span-5 text-[#264A3D]">{chess.history[pairIdx * 2 + 1] ?? ''}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Match Controls */}
          <div className="flex flex-wrap gap-2">
            {!mpSession && (
              <button
                type="button"
                disabled={solo.undoStack.length === 0 || botThinking || isGameOver}
                onClick={handleUndoSolo}
                className="flex-1 temu-btn-secondary rounded-full px-3.5 py-2 text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-45"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Undo
              </button>
            )}
            {mpSession && isTwoPlayerMp && myColor !== 'spectator' && !isGameOver && (
              <button
                type="button"
                onClick={() => void sendMpAction?.('offer-draw')}
                className="flex-1 temu-btn-secondary rounded-full px-3.5 py-2 text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <Handshake className="h-3.5 w-3.5 text-[#264A3D]" />
                {drawOfferBy === currentUserId ? 'Seri Ditawarkan…' : 'Tawar Seri'}
              </button>
            )}
            {myColor !== 'spectator' && !isGameOver && (
              <button
                type="button"
                onClick={handleResign}
                className="flex-1 rounded-full bg-[#FCE8E6] hover:bg-[#F7D0CC] text-[#A83226] border border-[#C96B45]/35 px-3.5 py-2 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition"
              >
                <Flag className="h-3.5 w-3.5" /> Menyerah
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
