// Complete, zero-dependency, 100% legal Chess Engine & Alpha-Beta AI Bot.
// Shared between Solo frontend (React) and Authoritative Multiplayer (Node + Cloudflare Worker).

export type ChessColor = 'w' | 'b';
export type ChessPieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

export interface ChessPiece {
  color: ChessColor;
  type: ChessPieceType;
}

export interface ChessCastling {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

export interface ChessMove {
  from: number;
  to: number;
  promotion?: 'q' | 'r' | 'b' | 'n';
  isCapture?: boolean;
  isEnPassant?: boolean;
  isCastle?: 'K' | 'Q';
}

export interface ChessState {
  board: (ChessPiece | null)[];
  turn: ChessColor;
  castling: ChessCastling;
  enPassant: number | null;
  halfmoveClock: number;
  fullmoveNumber: number;
  lastMove: { from: number; to: number } | null;
  capturedByWhite: ChessPieceType[];
  capturedByBlack: ChessPieceType[];
  history: string[];
  status: 'playing' | 'check' | 'checkmate' | 'stalemate' | 'draw';
  winner: ChessColor | 'draw' | null;
  statusReason: string;
}

const FILES = 'abcdefgh';

export function indexToSquare(idx: number): string {
  const r = Math.floor(idx / 8);
  const c = idx % 8;
  return `${FILES[c]}${8 - r}`;
}

export function squareToIndex(sq: string): number {
  if (sq.length !== 2) return -1;
  const c = FILES.indexOf(sq[0].toLowerCase());
  const rank = Number(sq[1]);
  if (c < 0 || !Number.isInteger(rank) || rank < 1 || rank > 8) return -1;
  return (8 - rank) * 8 + c;
}

export function createInitialChessState(): ChessState {
  const board: (ChessPiece | null)[] = new Array(64).fill(null);
  const backRank: ChessPieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  for (let c = 0; c < 8; c++) {
    board[c] = { color: 'b', type: backRank[c] };
    board[8 + c] = { color: 'b', type: 'p' };
    board[48 + c] = { color: 'w', type: 'p' };
    board[56 + c] = { color: 'w', type: backRank[c] };
  }
  return {
    board,
    turn: 'w',
    castling: { wK: true, wQ: true, bK: true, bQ: true },
    enPassant: null,
    halfmoveClock: 0,
    fullmoveNumber: 1,
    lastMove: null,
    capturedByWhite: [],
    capturedByBlack: [],
    history: [],
    status: 'playing',
    winner: null,
    statusReason: 'Giliran Putih memulai langkah pertama.',
  };
}

export function oppositeColor(c: ChessColor): ChessColor {
  return c === 'w' ? 'b' : 'w';
}

export function findKingSquare(board: (ChessPiece | null)[], color: ChessColor): number {
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (p && p.color === color && p.type === 'k') return i;
  }
  return -1;
}

const KNIGHT_OFFSETS: readonly [number, number][] = [
  [-2, -1],
  [-2, 1],
  [-1, -2],
  [-1, 2],
  [1, -2],
  [1, 2],
  [2, -1],
  [2, 1],
];

const KING_OFFSETS: readonly [number, number][] = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

const BISHOP_DIRS: readonly [number, number][] = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

const ROOK_DIRS: readonly [number, number][] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

export function isSquareAttacked(
  board: (ChessPiece | null)[],
  sq: number,
  byColor: ChessColor
): boolean {
  const r = Math.floor(sq / 8);
  const c = sq % 8;

  // 1. Pawn attacks (a white pawn attacks upward r-1, so sq is attacked by white pawn at r+1)
  const pawnRow = byColor === 'w' ? r + 1 : r - 1;
  if (pawnRow >= 0 && pawnRow < 8) {
    for (const dc of [-1, 1]) {
      const pc = c + dc;
      if (pc >= 0 && pc < 8) {
        const p = board[pawnRow * 8 + pc];
        if (p && p.color === byColor && p.type === 'p') return true;
      }
    }
  }

  // 2. Knight attacks
  for (const [dr, dc] of KNIGHT_OFFSETS) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[nr * 8 + nc];
      if (p && p.color === byColor && p.type === 'n') return true;
    }
  }

  // 3. King attacks
  for (const [dr, dc] of KING_OFFSETS) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[nr * 8 + nc];
      if (p && p.color === byColor && p.type === 'k') return true;
    }
  }

  // 4. Diagonal sliders (Bishop / Queen)
  for (const [dr, dc] of BISHOP_DIRS) {
    let nr = r + dr;
    let nc = c + dc;
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[nr * 8 + nc];
      if (p) {
        if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  // 5. Orthogonal sliders (Rook / Queen)
  for (const [dr, dc] of ROOK_DIRS) {
    let nr = r + dr;
    let nc = c + dc;
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[nr * 8 + nc];
      if (p) {
        if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  return false;
}

export function isInCheck(board: (ChessPiece | null)[], color: ChessColor): boolean {
  const kSq = findKingSquare(board, color);
  if (kSq < 0) return false;
  return isSquareAttacked(board, kSq, oppositeColor(color));
}

function generatePseudoMovesFrom(state: ChessState, from: number): ChessMove[] {
  const p = state.board[from];
  if (!p || p.color !== state.turn) return [];
  const moves: ChessMove[] = [];
  const r = Math.floor(from / 8);
  const c = from % 8;
  const enemy = oppositeColor(p.color);

  if (p.type === 'p') {
    const dir = p.color === 'w' ? -1 : 1;
    const startRow = p.color === 'w' ? 6 : 1;
    const promoRow = p.color === 'w' ? 0 : 7;

    const pushPawn = (to: number, isCapture = false, isEnPassant = false) => {
      const tr = Math.floor(to / 8);
      if (tr === promoRow) {
        for (const promo of ['q', 'r', 'b', 'n'] as const) {
          moves.push({ from, to, promotion: promo, isCapture, isEnPassant });
        }
      } else {
        moves.push({ from, to, isCapture, isEnPassant });
      }
    };

    // Single push
    const oneRow = r + dir;
    if (oneRow >= 0 && oneRow < 8) {
      const oneSq = oneRow * 8 + c;
      if (!state.board[oneSq]) {
        pushPawn(oneSq);
        // Double push from start rank
        if (r === startRow) {
          const twoSq = (r + dir * 2) * 8 + c;
          if (!state.board[twoSq]) {
            moves.push({ from, to: twoSq });
          }
        }
      }
      // Diagonal captures & En Passant
      for (const dc of [-1, 1]) {
        const nc = c + dc;
        if (nc < 0 || nc >= 8) continue;
        const capSq = oneRow * 8 + nc;
        const target = state.board[capSq];
        if (target && target.color === enemy) {
          pushPawn(capSq, true);
        } else if (state.enPassant !== null && capSq === state.enPassant) {
          pushPawn(capSq, true, true);
        }
      }
    }
    return moves;
  }

  if (p.type === 'n') {
    for (const [dr, dc] of KNIGHT_OFFSETS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
      const to = nr * 8 + nc;
      const target = state.board[to];
      if (!target || target.color === enemy) {
        moves.push({ from, to, isCapture: Boolean(target) });
      }
    }
    return moves;
  }

  if (p.type === 'b' || p.type === 'r' || p.type === 'q') {
    const dirs =
      p.type === 'b' ? BISHOP_DIRS : p.type === 'r' ? ROOK_DIRS : [...BISHOP_DIRS, ...ROOK_DIRS];
    for (const [dr, dc] of dirs) {
      let nr = r + dr;
      let nc = c + dc;
      while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const to = nr * 8 + nc;
        const target = state.board[to];
        if (!target) {
          moves.push({ from, to });
        } else {
          if (target.color === enemy) moves.push({ from, to, isCapture: true });
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
    return moves;
  }

  if (p.type === 'k') {
    for (const [dr, dc] of KING_OFFSETS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
      const to = nr * 8 + nc;
      const target = state.board[to];
      if (!target || target.color === enemy) {
        moves.push({ from, to, isCapture: Boolean(target) });
      }
    }

    // Castling
    if (p.color === 'w' && from === 60 && !isSquareAttacked(state.board, 60, 'b')) {
      if (
        state.castling.wK &&
        !state.board[61] &&
        !state.board[62] &&
        state.board[63]?.color === 'w' &&
        state.board[63]?.type === 'r' &&
        !isSquareAttacked(state.board, 61, 'b') &&
        !isSquareAttacked(state.board, 62, 'b')
      ) {
        moves.push({ from: 60, to: 62, isCastle: 'K' });
      }
      if (
        state.castling.wQ &&
        !state.board[59] &&
        !state.board[58] &&
        !state.board[57] &&
        state.board[56]?.color === 'w' &&
        state.board[56]?.type === 'r' &&
        !isSquareAttacked(state.board, 59, 'b') &&
        !isSquareAttacked(state.board, 58, 'b')
      ) {
        moves.push({ from: 60, to: 58, isCastle: 'Q' });
      }
    } else if (p.color === 'b' && from === 4 && !isSquareAttacked(state.board, 4, 'w')) {
      if (
        state.castling.bK &&
        !state.board[5] &&
        !state.board[6] &&
        state.board[7]?.color === 'b' &&
        state.board[7]?.type === 'r' &&
        !isSquareAttacked(state.board, 5, 'w') &&
        !isSquareAttacked(state.board, 6, 'w')
      ) {
        moves.push({ from: 4, to: 6, isCastle: 'K' });
      }
      if (
        state.castling.bQ &&
        !state.board[3] &&
        !state.board[2] &&
        !state.board[1] &&
        state.board[0]?.color === 'b' &&
        state.board[0]?.type === 'r' &&
        !isSquareAttacked(state.board, 3, 'w') &&
        !isSquareAttacked(state.board, 2, 'w')
      ) {
        moves.push({ from: 4, to: 2, isCastle: 'Q' });
      }
    }
  }

  return moves;
}

function applyMoveOnBoardOnly(board: (ChessPiece | null)[], mv: ChessMove): (ChessPiece | null)[] {
  const next = board.slice();
  const moving = next[mv.from];
  if (!moving) return next;

  next[mv.from] = null;
  if (mv.isEnPassant) {
    const capRow = moving.color === 'w' ? Math.floor(mv.to / 8) + 1 : Math.floor(mv.to / 8) - 1;
    next[capRow * 8 + (mv.to % 8)] = null;
  }
  if (mv.isCastle === 'K') {
    const r = Math.floor(mv.from / 8);
    next[r * 8 + 5] = next[r * 8 + 7];
    next[r * 8 + 7] = null;
  } else if (mv.isCastle === 'Q') {
    const r = Math.floor(mv.from / 8);
    next[r * 8 + 3] = next[r * 8 + 0];
    next[r * 8 + 0] = null;
  }

  next[mv.to] = mv.promotion ? { color: moving.color, type: mv.promotion } : moving;
  return next;
}

export function getLegalMovesForSquare(state: ChessState, from: number): ChessMove[] {
  const pseudo = generatePseudoMovesFrom(state, from);
  return pseudo.filter((mv) => {
    const nextBoard = applyMoveOnBoardOnly(state.board, mv);
    return !isInCheck(nextBoard, state.turn);
  });
}

export function getAllLegalMoves(state: ChessState): ChessMove[] {
  const all: ChessMove[] = [];
  for (let i = 0; i < 64; i++) {
    const p = state.board[i];
    if (p && p.color === state.turn) {
      all.push(...getLegalMovesForSquare(state, i));
    }
  }
  return all;
}

function isInsufficientMaterial(board: (ChessPiece | null)[]): boolean {
  const pieces: ChessPiece[] = [];
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (p && p.type !== 'k') pieces.push(p);
  }
  if (pieces.length === 0) return true;
  if (pieces.length === 1 && (pieces[0].type === 'b' || pieces[0].type === 'n')) return true;
  return false;
}

const PIECE_SAN: Record<ChessPieceType, string> = {
  p: '',
  n: 'N',
  b: 'B',
  r: 'R',
  q: 'Q',
  k: 'K',
};

export function applyChessMove(
  state: ChessState,
  from: number,
  to: number,
  promotion: 'q' | 'r' | 'b' | 'n' = 'q'
): { state: ChessState; move: ChessMove } | { error: string } {
  if (state.status === 'checkmate' || state.status === 'stalemate' || state.status === 'draw') {
    return { error: 'Permainan catur sudah selesai.' };
  }
  const legal = getLegalMovesForSquare(state, from);
  const chosen =
    legal.find((m) => m.to === to && (!m.promotion || m.promotion === promotion)) ??
    legal.find((m) => m.to === to);
  if (!chosen) {
    return { error: 'Langkah tidak legal.' };
  }

  const moving = state.board[from]!;
  const capturedTarget = chosen.isEnPassant
    ? ({ color: oppositeColor(moving.color), type: 'p' } as ChessPiece)
    : state.board[to];

  const nextBoard = applyMoveOnBoardOnly(state.board, chosen);

  // Update castling rights
  const castling: ChessCastling = { ...state.castling };
  if (moving.type === 'k') {
    if (moving.color === 'w') {
      castling.wK = false;
      castling.wQ = false;
    } else {
      castling.bK = false;
      castling.bQ = false;
    }
  }
  if (from === 63 || to === 63) castling.wK = false;
  if (from === 56 || to === 56) castling.wQ = false;
  if (from === 7 || to === 7) castling.bK = false;
  if (from === 0 || to === 0) castling.bQ = false;

  // Update En Passant target square
  let enPassant: number | null = null;
  if (moving.type === 'p' && Math.abs(Math.floor(to / 8) - Math.floor(from / 8)) === 2) {
    enPassant = ((Math.floor(from / 8) + Math.floor(to / 8)) / 2) * 8 + (from % 8);
  }

  const nextTurn = oppositeColor(state.turn);
  const halfmoveClock = moving.type === 'p' || capturedTarget ? 0 : state.halfmoveClock + 1;
  const fullmoveNumber = state.turn === 'b' ? state.fullmoveNumber + 1 : state.fullmoveNumber;

  const capturedByWhite = [...state.capturedByWhite];
  const capturedByBlack = [...state.capturedByBlack];
  if (capturedTarget) {
    if (moving.color === 'w') capturedByWhite.push(capturedTarget.type);
    else capturedByBlack.push(capturedTarget.type);
  }

  const provisional: ChessState = {
    board: nextBoard,
    turn: nextTurn,
    castling,
    enPassant,
    halfmoveClock,
    fullmoveNumber,
    lastMove: { from, to },
    capturedByWhite,
    capturedByBlack,
    history: state.history,
    status: 'playing',
    winner: null,
    statusReason: '',
  };

  const nextInCheck = isInCheck(nextBoard, nextTurn);
  const nextMoves = getAllLegalMoves(provisional);

  let status: ChessState['status'] = 'playing';
  let winner: ChessState['winner'] = null;
  let statusReason = `Giliran ${nextTurn === 'w' ? 'Putih' : 'Hitam'}.`;
  let suffix = '';

  if (nextMoves.length === 0) {
    if (nextInCheck) {
      status = 'checkmate';
      winner = state.turn;
      statusReason = `SKAKMAT! ${state.turn === 'w' ? 'Putih' : 'Hitam'} menang mutlak!`;
      suffix = '#';
    } else {
      status = 'stalemate';
      winner = 'draw';
      statusReason = 'REMIS (Stalemate)! Tidak ada langkah legal tersisa.';
    }
  } else if (isInsufficientMaterial(nextBoard)) {
    status = 'draw';
    winner = 'draw';
    statusReason = 'SERI! Bidak tersisa tidak cukup untuk skakmat.';
  } else if (halfmoveClock >= 100) {
    status = 'draw';
    winner = 'draw';
    statusReason = 'SERI! Aturan 50 langkah tanpa makan bidak atau gerak pion.';
  } else if (nextInCheck) {
    status = 'check';
    statusReason = `SKAK! Raja ${nextTurn === 'w' ? 'Putih' : 'Hitam'} dalam ancaman!`;
    suffix = '+';
  }

  // Build clean algebraic notation
  let san = '';
  if (chosen.isCastle === 'K') san = 'O-O';
  else if (chosen.isCastle === 'Q') san = 'O-O-O';
  else {
    const prefix =
      moving.type === 'p' ? (capturedTarget ? FILES[from % 8] : '') : PIECE_SAN[moving.type];
    const cap = capturedTarget ? 'x' : '';
    const promo = chosen.promotion ? `=${chosen.promotion.toUpperCase()}` : '';
    san = `${prefix}${cap}${indexToSquare(to)}${promo}`;
  }
  san += suffix;

  return {
    move: chosen,
    state: {
      ...provisional,
      history: [...state.history, san],
      status,
      winner,
      statusReason,
    },
  };
}

// ============================================================================
// FAST ALPHA-BETA CHESS AI BOT (For Solo Mode: Easy / Medium / Hard)
// ============================================================================

const PIECE_VALUES: Record<ChessPieceType, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

// Positional bonus for center control & development (from White's perspective, mirrored for Black)
const PAWN_PST = [
  0, 0, 0, 0, 0, 0, 0, 0,
  50, 50, 50, 50, 50, 50, 50, 50,
  12, 12, 22, 32, 32, 22, 12, 12,
  6, 6, 12, 26, 26, 12, 6, 6,
  0, 0, 4, 22, 22, 4, 0, 0,
  4, -4, -8, 0, 0, -8, -4, 4,
  4, 10, 10, -20, -20, 10, 10, 4,
  0, 0, 0, 0, 0, 0, 0, 0,
];

const KNIGHT_PST = [
  -45, -35, -25, -25, -25, -25, -35, -45,
  -35, -15, 0, 4, 4, 0, -15, -35,
  -25, 4, 12, 16, 16, 12, 4, -25,
  -25, 6, 16, 22, 22, 16, 6, -25,
  -25, 4, 16, 22, 22, 16, 4, -25,
  -25, 6, 12, 16, 16, 12, 6, -25,
  -35, -15, 0, 6, 6, 0, -15, -35,
  -45, -35, -25, -25, -25, -25, -35, -45,
];

const CENTER_PST = [
  -15, -10, -10, -8, -8, -10, -10, -15,
  -10, 4, 4, 4, 4, 4, 4, -10,
  -10, 4, 10, 12, 12, 10, 4, -10,
  -8, 6, 12, 16, 16, 12, 6, -8,
  -8, 6, 12, 16, 16, 12, 6, -8,
  -10, 6, 10, 12, 12, 10, 6, -10,
  -10, 6, 4, 4, 4, 4, 6, -10,
  -15, -10, -10, -8, -8, -10, -10, -15,
];

function evaluateBoard(state: ChessState): number {
  if (state.status === 'checkmate') {
    return state.winner === 'w' ? 99999 : -99999;
  }
  if (state.status === 'stalemate' || state.status === 'draw') return 0;

  let score = 0;
  for (let i = 0; i < 64; i++) {
    const p = state.board[i];
    if (!p) continue;
    const pstIdx = p.color === 'w' ? i : (7 - Math.floor(i / 8)) * 8 + (i % 8);
    let posBonus = 0;
    if (p.type === 'p') posBonus = PAWN_PST[pstIdx];
    else if (p.type === 'n') posBonus = KNIGHT_PST[pstIdx];
    else if (p.type === 'b' || p.type === 'q') posBonus = CENTER_PST[pstIdx];
    else if (p.type === 'k') {
      // Encourage castled king corners in opening/middlegame
      const c = i % 8;
      posBonus = c <= 2 || c >= 6 ? 18 : -10;
    }
    const val = PIECE_VALUES[p.type] + posBonus;
    score += p.color === 'w' ? val : -val;
  }
  return score;
}

function orderMoves(state: ChessState, moves: ChessMove[]): ChessMove[] {
  return [...moves].sort((a, b) => {
    const scoreOf = (m: ChessMove) => {
      let s = 0;
      const cap = state.board[m.to];
      const mover = state.board[m.from];
      if (cap) s += PIECE_VALUES[cap.type] * 10 - (mover ? PIECE_VALUES[mover.type] : 0);
      if (m.promotion) s += 800;
      if (m.isCastle) s += 60;
      return s;
    };
    return scoreOf(b) - scoreOf(a);
  });
}

function alphabeta(
  state: ChessState,
  depth: number,
  alpha: number,
  beta: number,
  maximizingWhite: boolean
): number {
  if (depth === 0 || state.status === 'checkmate' || state.status === 'stalemate' || state.status === 'draw') {
    return evaluateBoard(state);
  }
  const moves = orderMoves(state, getAllLegalMoves(state));
  if (moves.length === 0) return evaluateBoard(state);

  if (maximizingWhite) {
    let best = -Infinity;
    for (const mv of moves) {
      const res = applyChessMove(state, mv.from, mv.to, mv.promotion ?? 'q');
      if ('error' in res) continue;
      const val = alphabeta(res.state, depth - 1, alpha, beta, false);
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const mv of moves) {
      const res = applyChessMove(state, mv.from, mv.to, mv.promotion ?? 'q');
      if ('error' in res) continue;
      const val = alphabeta(res.state, depth - 1, alpha, beta, true);
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
    return best;
  }
}

export function chooseBestChessMove(
  state: ChessState,
  difficulty: 'easy' | 'medium' | 'hard' = 'medium'
): ChessMove | null {
  const moves = orderMoves(state, getAllLegalMoves(state));
  if (moves.length === 0) return null;

  const isWhite = state.turn === 'w';
  const depth = difficulty === 'easy' ? 1 : difficulty === 'hard' ? 3 : 2;
  const scored: { move: ChessMove; val: number }[] = [];

  for (const mv of moves) {
    const res = applyChessMove(state, mv.from, mv.to, mv.promotion ?? 'q');
    if ('error' in res) continue;
    const val = alphabeta(res.state, depth - 1, -Infinity, Infinity, !isWhite);
    // Tiny jitter breaks identical-value ties naturally
    scored.push({ move: mv, val: val + (Math.random() - 0.5) * 4 });
  }

  if (scored.length === 0) return moves[0];
  scored.sort((a, b) => (isWhite ? b.val - a.val : a.val - b.val));

  if (difficulty === 'easy' && scored.length > 2 && Math.random() < 0.35) {
    return scored[Math.floor(Math.random() * Math.min(3, scored.length))].move;
  }
  return scored[0].move;
}

export function materialScore(captured: ChessPieceType[]): number {
  const pts: Record<ChessPieceType, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  return captured.reduce((acc, t) => acc + pts[t], 0);
}
