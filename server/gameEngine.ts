import crypto from 'node:crypto';
import type { AuthoritativeGameSession, GameId, GamePlayerState, SessionLength } from '../shared/types.ts';
import { isAnswerMatch } from '../shared/answerMatch.ts';
import { applyChessMove, createInitialChessState, type ChessState } from '../shared/chessEngine.ts';
import {
  createInitialBilliardsState,
  simulateFullBilliardsShot,
  type BilliardsState,
  type ShotPlayback,
} from '../shared/billiardsEngine.ts';
import { DRAW_WORDS_ID, IMPOSTOR_PAIRS_ID, QUIZ_NUSANTARA_POOL } from '../src/games/gameDecks.ts';

export type UnoColor = 'red' | 'yellow' | 'green' | 'blue' | 'wild';
export type UnoValue =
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

export interface UnoCard {
  id: string;
  color: UnoColor;
  value: UnoValue;
}

const UNO_COLORS: ('red' | 'yellow' | 'green' | 'blue')[] = ['red', 'yellow', 'green', 'blue'];

function createUnoDeckServer(): UnoCard[] {
  const deck: UnoCard[] = [];
  let seq = 0;
  for (const color of UNO_COLORS) {
    deck.push({ id: `c${seq++}`, color, value: '0' });
    const vals: UnoValue[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'reverse', 'draw2'];
    for (const value of vals) {
      deck.push({ id: `c${seq++}`, color, value });
      deck.push({ id: `c${seq++}`, color, value });
    }
  }
  for (let i = 0; i < 4; i++) {
    deck.push({ id: `c${seq++}`, color: 'wild', value: 'wild' });
    deck.push({ id: `c${seq++}`, color: 'wild', value: 'wild4' });
  }
  return shuffleServer(deck);
}

function canPlayUnoCard(card: UnoCard, topCard: UnoCard, activeColor: 'red' | 'yellow' | 'green' | 'blue'): boolean {
  if (card.color === 'wild') return true;
  if (card.color === activeColor) return true;
  if (card.value === topCard.value) return true;
  return false;
}

function unoCardPoints(card: UnoCard): number {
  if (card.color === 'wild') return 50;
  if (card.value === 'skip' || card.value === 'reverse' || card.value === 'draw2') return 20;
  return Number(card.value) || 0;
}

function shuffleServer<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export const SERVER_QUIZ_DECK = QUIZ_NUSANTARA_POOL.map((item) => ({
  q: item.q,
  options: item.options,
  answerIndex: item.answer,
  fact: item.fact,
}));

function genCode(len = 6): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars[crypto.randomInt(0, chars.length)];
  }
  return out;
}

interface InternalSession {
  pub: AuthoritativeGameSession;
  secrets: Record<string, unknown>; // never broadcast verbatim to clients
  lastBoostAt: Map<string, number>;
  lastActivityAt: number;
  usedItemKeys: Set<string>;
}

export class AuthoritativeGameEngine {
  private sessions = new Map<string, InternalSession>();
  private codeToId = new Map<string, string>();

  createSession(
    gameId: GameId,
    host: Pick<GamePlayerState, 'userId' | 'displayName' | 'avatarSeed' | 'avatarColor'>,
    sessionLength: SessionLength = 'medium'
  ): AuthoritativeGameSession {
    const sessionId = `gs-${crypto.randomUUID().slice(0, 8)}`;
    let code = genCode(6);
    while (this.codeToId.has(code)) code = genCode(6);

    const maxRounds =
      gameId === 'quiz-nusantara'
        ? sessionLength === 'short'
          ? 5
          : sessionLength === 'long'
          ? 14
          : 8
        : gameId === 'suit-online'
        ? sessionLength === 'short'
          ? 3
          : sessionLength === 'long'
          ? 9
          : 5
        : sessionLength === 'short'
        ? 3
        : sessionLength === 'long'
        ? 8
        : 5;

    const pub: AuthoritativeGameSession = {
      sessionId,
      code,
      gameId,
      hostId: host.userId,
      sessionLength,
      status: 'lobby',
      round: 0,
      maxRounds,
      players: [
        {
          ...host,
          score: 0,
          ready: true,
          connected: true,
        },
      ],
      state: {},
      createdAt: Date.now(),
    };

    this.sessions.set(sessionId, {
      pub,
      secrets: {},
      lastBoostAt: new Map(),
      lastActivityAt: Date.now(),
      usedItemKeys: new Set<string>(),
    });
    this.codeToId.set(code, sessionId);
    return this.getSanitizedSession(sessionId)!;
  }

  pruneIdleSessions(maxIdleMs = 45 * 60_000): number {
    const now = Date.now();
    let removed = 0;
    for (const [id, s] of this.sessions.entries()) {
      const allDisconnected = s.pub.players.length > 0 && s.pub.players.every((p) => !p.connected);
      const expired =
        now - s.lastActivityAt > maxIdleMs ||
        s.pub.players.length === 0 ||
        (allDisconnected && now - s.lastActivityAt > 90_000);
      if (expired) {
        this.codeToId.delete(s.pub.code);
        this.sessions.delete(id);
        removed++;
      }
    }
    return removed;
  }

  listOpenSessions(gameId?: GameId): AuthoritativeGameSession[] {
    const list: AuthoritativeGameSession[] = [];
    for (const s of this.sessions.values()) {
      if (s.pub.status === 'lobby' && (!gameId || s.pub.gameId === gameId)) {
        list.push(this.getSanitizedSession(s.pub.sessionId)!);
      }
    }
    return list.sort((a, b) => b.createdAt - a.createdAt);
  }

  findByCode(code: string): string | undefined {
    return this.codeToId.get(code.trim().toUpperCase());
  }

  getSanitizedSession(sessionId: string): AuthoritativeGameSession | null {
    const internal = this.sessions.get(sessionId);
    if (!internal) return null;
    return structuredClone(internal.pub);
  }

  getSecretForPlayer(sessionId: string, userId: string): Record<string, unknown> {
    const internal = this.sessions.get(sessionId);
    if (!internal) return {};
    if (internal.pub.gameId === 'impostor-nusantara') {
      const roles = (internal.secrets.roles as Record<string, { role: string; word: string }>) ?? {};
      return roles[userId] ?? {};
    }
    if (internal.pub.gameId === 'gambar-dan-tebak') {
      if (internal.pub.turnUserId === userId) {
        return { drawWord: internal.secrets.drawWord };
      }
      const word = String(internal.secrets.drawWord ?? '');
      const mask = word
        .split('')
        .map((ch) => (ch === ' ' ? '  ' : '_'))
        .join(' ');
      return { wordMask: mask };
    }
    if (internal.pub.gameId === 'kartu-satu') {
      const hands = (internal.secrets.hands as Record<string, UnoCard[]>) ?? {};
      return { hand: hands[userId] ?? [] };
    }
    return {};
  }

  joinSession(
    sessionIdOrCode: string,
    player: Pick<GamePlayerState, 'userId' | 'displayName' | 'avatarSeed' | 'avatarColor'>
  ): { session?: AuthoritativeGameSession; error?: string } {
    const id = this.sessions.has(sessionIdOrCode) ? sessionIdOrCode : this.findByCode(sessionIdOrCode);
    if (!id) return { error: 'Sesi game tidak ditemukan. Periksa kode room game.' };

    const internal = this.sessions.get(id)!;
    internal.lastActivityAt = Date.now();
    const existing = internal.pub.players.find((p) => p.userId === player.userId);
    if (existing) {
      existing.connected = true;
      existing.displayName = player.displayName;
      return { session: this.getSanitizedSession(id)! };
    }

    if (internal.pub.players.length >= 12) {
      return { error: 'Sesi game sudah penuh (maks 12 pemain).' };
    }

    internal.pub.players.push({
      ...player,
      score: 0,
      ready: true,
      connected: true,
    });

    // Allow a friend joining late via invite link to immediately take the Away slot in Bola Kampung 1v1
    if (internal.pub.gameId === 'bola-kampung' && internal.pub.status === 'playing' && internal.pub.state) {
      const st = internal.pub.state as { homeUserId?: string; awayUserId?: string | null };
      if (!st.awayUserId && st.homeUserId && st.homeUserId !== player.userId) {
        st.awayUserId = player.userId;
      }
    }

    return { session: this.getSanitizedSession(id)! };
  }

  disconnectPlayer(sessionId: string, userId: string): AuthoritativeGameSession | null {
    const internal = this.sessions.get(sessionId);
    if (!internal) return null;
    const p = internal.pub.players.find((x) => x.userId === userId);
    if (p) {
      p.connected = false;
      internal.lastActivityAt = Date.now();
    }
    return this.getSanitizedSession(sessionId);
  }

  leaveSession(sessionId: string, userId: string): { session: AuthoritativeGameSession | null; deleted: boolean } {
    const internal = this.sessions.get(sessionId);
    if (!internal) return { session: null, deleted: true };

    internal.pub.players = internal.pub.players.filter((p) => p.userId !== userId);
    if (internal.pub.players.length === 0) {
      this.codeToId.delete(internal.pub.code);
      this.sessions.delete(sessionId);
      return { session: null, deleted: true };
    }

    // Host migration
    if (internal.pub.hostId === userId) {
      internal.pub.hostId = internal.pub.players[0].userId;
    }

    // If active turn player left, pass turn cleanly to next player
    if (internal.pub.turnUserId === userId) {
      internal.pub.turnUserId = internal.pub.players[0].userId;
      if (internal.pub.gameId === 'gambar-dan-tebak' && internal.pub.state) {
        internal.pub.state.drawerId = internal.pub.players[0].userId;
        internal.pub.state.drawerName = internal.pub.players[0].displayName;
      }
    }

    return { session: this.getSanitizedSession(sessionId), deleted: false };
  }

  startSession(sessionId: string, requesterId: string): { session?: AuthoritativeGameSession; error?: string } {
    const internal = this.sessions.get(sessionId);
    if (!internal) return { error: 'Sesi tidak ditemukan.' };
    if (internal.pub.hostId !== requesterId) return { error: 'Hanya host yang dapat memulai game.' };

    internal.lastActivityAt = Date.now();
    internal.pub.status = 'playing';
    internal.pub.round = 1;
    internal.pub.players.forEach((p) => {
      p.score = 0;
    });

    const gameId = internal.pub.gameId;
    const seed = crypto.randomInt(1, 2_000_000_000);

    if (gameId === 'impostor-nusantara') {
      const freshPairs = IMPOSTOR_PAIRS_ID.filter((p) => !internal.usedItemKeys.has(p[0]));
      const pool = freshPairs.length > 0 ? freshPairs : IMPOSTOR_PAIRS_ID;
      if (freshPairs.length === 0) internal.usedItemKeys.clear();
      const [citizenWord, impostorWord] = pool[crypto.randomInt(0, pool.length)];
      internal.usedItemKeys.add(citizenWord);
      const players = internal.pub.players;
      const impostorIdx = crypto.randomInt(0, players.length);
      const impostorId = players[impostorIdx].userId;
      const roles: Record<string, { role: 'impostor' | 'warga'; word: string }> = {};
      players.forEach((p) => {
        roles[p.userId] =
          p.userId === impostorId
            ? { role: 'impostor', word: impostorWord }
            : { role: 'warga', word: citizenWord };
      });
      internal.secrets = { impostorId, citizenWord, impostorWord, roles };
      internal.pub.turnUserId = players[0].userId;
      internal.pub.state = {
        seed,
        phase: 'clues', // clues -> vote -> reveal
        clues: [] as { userId: string; displayName: string; clue: string }[],
        votes: {} as Record<string, string>,
        reveal: null,
      };
    } else if (gameId === 'gambar-dan-tebak') {
      // Ensure at least 1 turn per player if group is larger than default maxRounds
      const minTurns = Math.max(internal.pub.maxRounds, internal.pub.players.length);
      internal.pub.maxRounds = minTurns;
      const freshWords = DRAW_WORDS_ID.filter((w) => !internal.usedItemKeys.has(w));
      const wordDeck = shuffleServer(freshWords.length >= minTurns ? freshWords : DRAW_WORDS_ID);
      if (freshWords.length < minTurns) internal.usedItemKeys.clear();
      const word = wordDeck[0];
      internal.usedItemKeys.add(word);
      const firstDrawer = internal.pub.players[0];
      internal.secrets = { drawWord: word, wordDeck, guessedBy: new Set<string>() };
      internal.pub.turnUserId = firstDrawer.userId;
      internal.pub.timerEndsAt = Date.now() + 75_000;
      internal.pub.state = {
        seed,
        drawerId: firstDrawer.userId,
        drawerName: firstDrawer.displayName,
        wordLength: word.length,
        guessedUserIds: [] as string[],
        allGuessed: false,
        lastWordReveal: null as string | null,
        guesses: [] as { id: string; userId: string; displayName: string; text: string; correct: boolean }[],
        strokes: [] as unknown[],
      };
    } else if (gameId === 'quiz-nusantara') {
      const freshQuiz = SERVER_QUIZ_DECK.filter((q) => !internal.usedItemKeys.has(q.q));
      const basePool = freshQuiz.length >= internal.pub.maxRounds ? freshQuiz : SERVER_QUIZ_DECK;
      if (freshQuiz.length < internal.pub.maxRounds) internal.usedItemKeys.clear();
      const shuffledDeck = shuffleServer(basePool).slice(0, internal.pub.maxRounds);
      shuffledDeck.forEach((q) => internal.usedItemKeys.add(q.q));
      internal.secrets = { answeredThisRound: new Set<string>(), quizDeck: shuffledDeck };
      internal.pub.timerEndsAt = Date.now() + 20_000;
      const q = shuffledDeck[0];
      internal.pub.state = {
        seed,
        questionIndex: 0,
        totalQuestions: shuffledDeck.length,
        question: q.q,
        options: q.options,
        answeredCount: 0,
        answeredUserIds: [] as string[],
        lastReveal: null,
      };
    } else if (gameId === 'balap-kelereng') {
      const positions: Record<string, number> = {};
      internal.pub.players.forEach((p) => {
        positions[p.userId] = 0;
      });
      internal.pub.state = {
        seed,
        positions,
        finishOrder: [] as string[],
        startedAt: Date.now(),
      };
    } else if (gameId === 'suit-online') {
      internal.secrets = { moves: {} as Record<string, string> };
      internal.pub.state = {
        seed,
        variant: 'nusantara',
        lockedUserIds: [] as string[],
        lastOutcome: null,
      };
    } else if (gameId === 'kartu-satu') {
      const deck = createUnoDeckServer();
      const handSize = internal.pub.sessionLength === 'short' ? 5 : internal.pub.sessionLength === 'long' ? 9 : 7;
      const hands: Record<string, UnoCard[]> = {};
      const handCounts: Record<string, number> = {};
      for (const p of internal.pub.players) {
        hands[p.userId] = deck.splice(0, handSize);
        handCounts[p.userId] = hands[p.userId].length;
      }
      // First discard card should be a regular numbered card
      let firstIdx = deck.findIndex((c) => c.color !== 'wild' && /^[0-9]$/.test(c.value));
      if (firstIdx < 0) firstIdx = 0;
      const [firstCard] = deck.splice(firstIdx, 1);
      const activeColor: 'red' | 'yellow' | 'green' | 'blue' =
        firstCard.color === 'wild' ? UNO_COLORS[crypto.randomInt(0, 4)] : firstCard.color;
      internal.secrets = {
        hands,
        drawPile: deck,
        discardPile: [firstCard],
      };
      internal.pub.turnUserId = internal.pub.players[0].userId;
      internal.pub.state = {
        seed,
        topCard: firstCard,
        activeColor,
        direction: 1 as 1 | -1,
        turnIndex: 0,
        drawCount: deck.length,
        handCounts,
        calledSatu: {} as Record<string, boolean>,
        lastAction: `Kartu dibagikan! Giliran ${internal.pub.players[0].displayName}.`,
        winnerId: null as string | null,
      };
    } else if (gameId === 'catur-nusantara') {
      const whiteUserId = internal.pub.players[0].userId;
      const blackUserId = internal.pub.players[1]?.userId ?? null;
      const chess = createInitialChessState();
      internal.pub.turnUserId = whiteUserId;
      internal.pub.state = {
        seed,
        whiteUserId,
        blackUserId,
        chess,
        drawOfferBy: null as string | null,
      };
    } else if (gameId === 'bilyar-nusantara') {
      const p0Id = internal.pub.players[0].userId;
      const p1Id = internal.pub.players[1]?.userId ?? null;
      const compact = internal.pub.sessionLength === 'short';
      const billiards = createInitialBilliardsState(compact);
      internal.pub.turnUserId = p0Id;
      internal.pub.state = {
        seed,
        playerIds: [p0Id, p1Id] as [string, string | null],
        billiards,
        lastShot: null as ShotPlayback | null,
        shotSeq: 0,
      };
    } else if (gameId === 'bola-kampung') {
      const homeUserId = internal.pub.players[0].userId;
      const awayUserId = internal.pub.players[1]?.userId ?? null;
      const durationSec =
        internal.pub.sessionLength === 'short' ? 90 : internal.pub.sessionLength === 'long' ? 210 : 140;
      internal.pub.turnUserId = homeUserId;
      internal.pub.state = {
        seed,
        homeUserId,
        awayUserId,
        homeTeamId: 'semangka',
        awayTeamId: 'pisang',
        goalStyle: 'sandal-swallow',
        weather: 'cerah',
        durationSec,
        scores: [0, 0] as [number, number],
        guestInput: {
          dx: 0,
          dy: 0,
          sprint: false,
          action: null as string | null,
          actionSeq: 0,
          seq: 0,
        },
        snapshot: null as Record<string, unknown> | null,
      };
    } else {
      internal.pub.turnUserId = internal.pub.players[0].userId;
      internal.pub.state = {
        seed,
        roundPromptIndex: 0,
        submissions: [] as { userId: string; displayName: string; payload: unknown }[],
        shared: {
          stageIdx: 0,
          turnIdx: 0,
          answers: {} as Record<string, unknown>,
          votes: {} as Record<string, string>,
          entries: [] as { id: string; userId: string; displayName: string; text: string; tag?: string }[],
          data: {} as Record<string, unknown>,
        },
      };
    }

    return { session: this.getSanitizedSession(sessionId)! };
  }

  private advanceGambarRound(internal: InternalSession): void {
    const prevWord = String(internal.secrets.drawWord ?? '');
    if (internal.pub.round >= internal.pub.maxRounds) {
      internal.pub.status = 'results';
      return;
    }
    internal.pub.round += 1;
    const nextDrawer = internal.pub.players[(internal.pub.round - 1) % internal.pub.players.length];
    const wordDeck = (internal.secrets.wordDeck as string[]) ?? shuffleServer(DRAW_WORDS_ID);
    const word = wordDeck[(internal.pub.round - 1) % wordDeck.length];
    internal.usedItemKeys.add(word);
    internal.secrets = { drawWord: word, wordDeck, guessedBy: new Set<string>() };
    internal.pub.turnUserId = nextDrawer.userId;
    internal.pub.timerEndsAt = Date.now() + 75_000;
    internal.pub.state = {
      seed: internal.pub.state.seed,
      drawerId: nextDrawer.userId,
      drawerName: nextDrawer.displayName,
      wordLength: word.length,
      guessedUserIds: [] as string[],
      allGuessed: false,
      lastWordReveal: prevWord || null,
      guesses: [],
      strokes: [],
    };
  }

  handleAction(
    sessionId: string,
    userId: string,
    action: { type: string; payload?: Record<string, unknown> }
  ): { session?: AuthoritativeGameSession; error?: string; feedback?: string; secretsUpdated?: boolean } {
    const internal = this.sessions.get(sessionId);
    if (!internal) return { error: 'Sesi tidak ditemukan.' };
    internal.lastActivityAt = Date.now();
    const player = internal.pub.players.find((p) => p.userId === userId);
    if (!player) return { error: 'Kamu bukan peserta sesi ini.' };

    const gameId = internal.pub.gameId;

    // 1. IMPOSTOR NUSANTARA
    if (gameId === 'impostor-nusantara') {
      const st = internal.pub.state as {
        phase: 'clues' | 'vote' | 'reveal';
        clues: { userId: string; displayName: string; clue: string }[];
        votes: Record<string, string>;
        reveal: unknown;
      };
      if (action.type === 'submit-clue' && st.phase === 'clues') {
        const clue = String(action.payload?.clue ?? '').trim().slice(0, 120);
        if (!clue) return { error: 'Clue tidak boleh kosong.' };
        if (st.clues.some((c) => c.userId === userId)) return { error: 'Kamu sudah memberi clue di babak ini.' };
        st.clues.push({ userId, displayName: player.displayName, clue });
        if (st.clues.length >= internal.pub.players.length) {
          st.phase = 'vote';
        }
        return { session: this.getSanitizedSession(sessionId)! };
      }
      if (action.type === 'cast-vote' && st.phase === 'vote') {
        const targetId = String(action.payload?.targetId ?? '');
        if (!internal.pub.players.some((p) => p.userId === targetId)) return { error: 'Target voting tidak valid.' };
        st.votes[userId] = targetId;
        if (Object.keys(st.votes).length >= internal.pub.players.length) {
          const counts = new Map<string, number>();
          Object.values(st.votes).forEach((t) => counts.set(t, (counts.get(t) ?? 0) + 1));
          let topTarget = '';
          let topCount = -1;
          for (const [k, v] of counts.entries()) {
            if (v > topCount) {
              topCount = v;
              topTarget = k;
            }
          }
          const impostorId = String(internal.secrets.impostorId);
          const wargaWon = topTarget === impostorId;
          internal.pub.players.forEach((p) => {
            if (wargaWon && p.userId !== impostorId) p.score += 150;
            if (!wargaWon && p.userId === impostorId) p.score += 250;
          });
          st.phase = 'reveal';
          st.reveal = {
            impostorId,
            impostorName: internal.pub.players.find((p) => p.userId === impostorId)?.displayName ?? 'Impostor',
            votedOutId: topTarget,
            wargaWon,
            citizenWord: internal.secrets.citizenWord,
            impostorWord: internal.secrets.impostorWord,
          };
          internal.pub.status = 'results';
        }
        return { session: this.getSanitizedSession(sessionId)! };
      }
    }

    // 2. GAMBAR & TEBAK (Live strokes + live guess feed + automatic drawer rotation)
    if (gameId === 'gambar-dan-tebak') {
      const st = internal.pub.state as {
        drawerId: string;
        drawerName: string;
        wordLength: number;
        guessedUserIds: string[];
        allGuessed: boolean;
        lastWordReveal: string | null;
        guesses: { id: string; userId: string; displayName: string; text: string; correct: boolean }[];
        strokes: unknown[];
      };
      if (action.type === 'stroke' && st.drawerId === userId) {
        if (st.strokes.length < 1500) st.strokes.push(action.payload);
        return { session: this.getSanitizedSession(sessionId)! };
      }
      if (action.type === 'clear-canvas' && st.drawerId === userId) {
        st.strokes = [];
        return { session: this.getSanitizedSession(sessionId)! };
      }
      if (action.type === 'guess' && st.drawerId !== userId) {
        const guess = String(action.payload?.text ?? '').trim();
        if (!guess) return { error: 'Tebakan kosong.' };
        const answer = String(internal.secrets.drawWord ?? '').trim();
        const guessedSet = internal.secrets.guessedBy as Set<string>;
        if (guessedSet.has(userId)) return { error: 'Kamu sudah menebak benar!' };
        const correct = isAnswerMatch(guess, answer);
        st.guesses.push({
          id: `g-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          userId,
          displayName: player.displayName,
          text: correct ? 'Menebak BENAR! 🎉' : guess.slice(0, 60),
          correct,
        });
        if (st.guesses.length > 60) st.guesses.shift();
        if (correct) {
          guessedSet.add(userId);
          st.guessedUserIds = Array.from(guessedSet);
          player.score += 120;
          const drawer = internal.pub.players.find((p) => p.userId === st.drawerId);
          if (drawer) drawer.score += 60;
          const totalGuessers = Math.max(1, internal.pub.players.length - 1);
          if (guessedSet.size >= totalGuessers) {
            st.allGuessed = true;
          }
        }
        return { session: this.getSanitizedSession(sessionId)!, feedback: correct ? 'Tebakan tepat! +120' : undefined };
      }
      if (action.type === 'next-round' && (internal.pub.hostId === userId || st.drawerId === userId)) {
        this.advanceGambarRound(internal);
        return { session: this.getSanitizedSession(sessionId)!, secretsUpdated: true };
      }
    }

    // 3. QUIZ NUSANTARA
    if (gameId === 'quiz-nusantara') {
      const st = internal.pub.state as {
        questionIndex: number;
        totalQuestions?: number;
        question: string;
        options: string[];
        answeredCount: number;
        answeredUserIds: string[];
        lastReveal: unknown;
      };
      const deck = (internal.secrets.quizDeck as typeof SERVER_QUIZ_DECK) ?? SERVER_QUIZ_DECK;
      if (action.type === 'answer') {
        const answered = internal.secrets.answeredThisRound as Set<string>;
        if (answered.has(userId)) return { error: 'Kamu sudah menjawab soal ini.' };
        const idx = Number(action.payload?.optionIndex);
        const q = deck[st.questionIndex];
        if (!q || idx < 0 || idx > 3) return { error: 'Pilihan tidak valid.' };

        answered.add(userId);
        st.answeredCount = answered.size;
        st.answeredUserIds = Array.from(answered);
        const isCorrect = idx === q.answerIndex;
        if (isCorrect) {
          const remainingMs = Math.max(0, (internal.pub.timerEndsAt ?? Date.now()) - Date.now());
          const speedBonus = Math.min(100, Math.round(remainingMs / 200));
          player.score += 100 + speedBonus;
        }
        if (answered.size >= internal.pub.players.length) {
          st.lastReveal = { answerIndex: q.answerIndex, fact: q.fact };
        }
        return {
          session: this.getSanitizedSession(sessionId)!,
          feedback: isCorrect ? 'Benar!' : `Belum tepat — jawaban: ${q.options[q.answerIndex]}`,
        };
      }
      if (action.type === 'next-question' && internal.pub.hostId === userId) {
        const nextIdx = st.questionIndex + 1;
        if (nextIdx >= deck.length) {
          internal.pub.status = 'results';
          return { session: this.getSanitizedSession(sessionId)! };
        }
        internal.pub.round = nextIdx + 1;
        internal.secrets.answeredThisRound = new Set<string>();
        internal.pub.timerEndsAt = Date.now() + 20_000;
        const nq = deck[nextIdx];
        internal.pub.state = {
          seed: internal.pub.state.seed,
          questionIndex: nextIdx,
          totalQuestions: deck.length,
          question: nq.q,
          options: nq.options,
          answeredCount: 0,
          answeredUserIds: [],
          lastReveal: null,
        };
        return { session: this.getSanitizedSession(sessionId)! };
      }
    }

    // 4. BALAP KELERENG (authoritative boost validation)
    if (gameId === 'balap-kelereng' && action.type === 'boost') {
      const now = Date.now();
      const last = internal.lastBoostAt.get(userId) ?? 0;
      if (now - last < 110) {
        return { session: this.getSanitizedSession(sessionId)! };
      }
      internal.lastBoostAt.set(userId, now);
      const st = internal.pub.state as {
        positions: Record<string, number>;
        finishOrder: string[];
      };
      if (st.finishOrder.includes(userId)) return { session: this.getSanitizedSession(sessionId)! };
      const step = action.payload?.perfect ? 8 : 4;
      st.positions[userId] = Math.min(100, (st.positions[userId] ?? 0) + step);
      if (st.positions[userId] >= 100) {
        st.finishOrder.push(userId);
        const rank = st.finishOrder.length;
        player.score += Math.max(50, 300 - (rank - 1) * 70);
        if (st.finishOrder.length >= internal.pub.players.length) {
          internal.pub.status = 'results';
        }
      }
      return { session: this.getSanitizedSession(sessionId)! };
    }

    // 5. SUIT ONLINE
    if (gameId === 'suit-online') {
      if (action.type === 'set-variant') {
        const variant = action.payload?.variant === 'klasik' ? 'klasik' : 'nusantara';
        internal.pub.state.variant = variant;
        return { session: this.getSanitizedSession(sessionId)! };
      }
      if (action.type === 'pick-move') {
        const move = String(action.payload?.move ?? '');
        if (!['gajah', 'manusia', 'semut', 'batu', 'gunting', 'kertas'].includes(move)) {
          return { error: 'Pilihan suit tidak valid.' };
        }
        const moves = internal.secrets.moves as Record<string, string>;
        moves[userId] = move;
        const st = internal.pub.state as { lockedUserIds: string[]; lastOutcome: unknown };
        st.lockedUserIds = Object.keys(moves);
        if (st.lockedUserIds.length >= internal.pub.players.length) {
          const entries = Object.entries(moves);
          if (entries.length >= 2) {
            const [u1, m1] = entries[0];
            const [u2, m2] = entries[1];
            const beats: Record<string, string> = {
              gajah: 'manusia',
              manusia: 'semut',
              semut: 'gajah',
              batu: 'gunting',
              gunting: 'kertas',
              kertas: 'batu',
            };
            let winnerId: string | null = null;
            if (beats[m1] === m2) winnerId = u1;
            else if (beats[m2] === m1) winnerId = u2;
            if (winnerId) {
              const w = internal.pub.players.find((p) => p.userId === winnerId);
              if (w) w.score += 100;
            }
            st.lastOutcome = { moves: { ...moves }, winnerId, round: internal.pub.round };
          }
          internal.secrets.moves = {};
          st.lockedUserIds = [];
          if (internal.pub.round >= internal.pub.maxRounds) {
            internal.pub.status = 'results';
          } else {
            internal.pub.round += 1;
          }
        }
        return { session: this.getSanitizedSession(sessionId)! };
      }
    }

    // 5b. KARTU SATU (Authoritative UNO-style Card Game)
    if (gameId === 'kartu-satu') {
      const hands = internal.secrets.hands as Record<string, UnoCard[]>;
      const drawPile = internal.secrets.drawPile as UnoCard[];
      const discardPile = internal.secrets.discardPile as UnoCard[];
      const st = internal.pub.state as {
        topCard: UnoCard;
        activeColor: 'red' | 'yellow' | 'green' | 'blue';
        direction: 1 | -1;
        turnIndex: number;
        drawCount: number;
        handCounts: Record<string, number>;
        calledSatu: Record<string, boolean>;
        lastAction: string;
        winnerId: string | null;
      };
      const players = internal.pub.players;
      const n = players.length;

      const drawCardsFor = (targetUserId: string, count: number): UnoCard[] => {
        const drawn: UnoCard[] = [];
        for (let i = 0; i < count; i++) {
          if (drawPile.length === 0 && discardPile.length > 1) {
            const top = discardPile.pop()!;
            const reshuffled = shuffleServer(discardPile.splice(0, discardPile.length));
            drawPile.push(...reshuffled);
            discardPile.push(top);
          }
          const card = drawPile.shift();
          if (!card) break;
          hands[targetUserId] = hands[targetUserId] ?? [];
          hands[targetUserId].push(card);
          drawn.push(card);
        }
        st.drawCount = drawPile.length;
        st.handCounts[targetUserId] = (hands[targetUserId] ?? []).length;
        if (st.handCounts[targetUserId] > 1) st.calledSatu[targetUserId] = false;
        return drawn;
      };

      const nextIndex = (from: number, step: number, dir: 1 | -1) => ((from + step * dir) % n + n) % n;

      if (action.type === 'call-satu') {
        const myHand = hands[userId] ?? [];
        if (myHand.length <= 2) {
          st.calledSatu[userId] = true;
          st.lastAction = `🔥 ${player.displayName} teriak SATU!`;
        }
        return { session: this.getSanitizedSession(sessionId)! };
      }

      if (action.type === 'catch-satu') {
        const targetId = String(action.payload?.targetUserId ?? '');
        const targetPlayer = players.find((p) => p.userId === targetId);
        const targetHand = hands[targetId] ?? [];
        if (targetPlayer && targetId !== userId && targetHand.length === 1 && !st.calledSatu[targetId]) {
          drawCardsFor(targetId, 2);
          st.lastAction = `😱 ${player.displayName} menangkap ${targetPlayer.displayName} lupa teriak SATU! (+2 kartu)`;
          return { session: this.getSanitizedSession(sessionId)!, secretsUpdated: true };
        }
        return { session: this.getSanitizedSession(sessionId)! };
      }

      if (internal.pub.turnUserId !== userId) {
        return { error: 'Bukan giliranmu saat ini.' };
      }

      if (action.type === 'draw-card') {
        drawCardsFor(userId, 1);
        const nxt = nextIndex(st.turnIndex, 1, st.direction);
        st.turnIndex = nxt;
        internal.pub.turnUserId = players[nxt].userId;
        st.lastAction = `${player.displayName} menarik 1 kartu. Giliran ${players[nxt].displayName}.`;
        return { session: this.getSanitizedSession(sessionId)!, secretsUpdated: true };
      }

      if (action.type === 'play-card') {
        const cardId = String(action.payload?.cardId ?? '');
        const myHand = hands[userId] ?? [];
        const cardIdx = myHand.findIndex((c) => c.id === cardId);
        if (cardIdx < 0) return { error: 'Kartu tidak ada di tanganmu.' };
        const card = myHand[cardIdx];
        if (!canPlayUnoCard(card, st.topCard, st.activeColor)) {
          return { error: 'Kartu tidak cocok dengan warna atau angka/simbol di meja.' };
        }

        myHand.splice(cardIdx, 1);
        discardPile.push(card);
        st.topCard = card;
        st.handCounts[userId] = myHand.length;

        const chosen = String(action.payload?.chosenColor ?? '');
        const validChosen: 'red' | 'yellow' | 'green' | 'blue' =
          chosen === 'red' || chosen === 'yellow' || chosen === 'green' || chosen === 'blue'
            ? chosen
            : 'red';
        st.activeColor = card.color === 'wild' ? validChosen : card.color;

        if (myHand.length > 1) st.calledSatu[userId] = false;

        // Check win!
        if (myHand.length === 0) {
          let oppPts = 0;
          for (const p of players) {
            if (p.userId !== userId) {
              oppPts += (hands[p.userId] ?? []).reduce((acc, c) => acc + unoCardPoints(c), 0);
            }
          }
          player.score += 300 + oppPts;
          st.winnerId = userId;
          st.lastAction = `🏆 ${player.displayName} menghabiskan semua kartu dan MENANG Kartu SATU!`;
          internal.pub.status = 'results';
          return { session: this.getSanitizedSession(sessionId)!, secretsUpdated: true };
        }

        let dir = st.direction;
        let step = 1;
        let effectMsg = '';

        if (card.value === 'reverse') {
          if (n === 2) {
            step = 2; // 2-player Reverse acts like Skip
            effectMsg = ' (Balik Arah — main lagi!)';
          } else {
            dir = (dir * -1) as 1 | -1;
            effectMsg = ' (Arah dibalik!)';
          }
        } else if (card.value === 'skip') {
          const skipped = players[nextIndex(st.turnIndex, 1, dir)];
          step = 2;
          effectMsg = ` (${skipped.displayName} dilewati!)`;
        } else if (card.value === 'draw2') {
          const victim = players[nextIndex(st.turnIndex, 1, dir)];
          drawCardsFor(victim.userId, 2);
          step = 2;
          effectMsg = ` (${victim.displayName} tarik +2 kartu!)`;
        } else if (card.value === 'wild4') {
          const victim = players[nextIndex(st.turnIndex, 1, dir)];
          drawCardsFor(victim.userId, 4);
          step = 2;
          effectMsg = ` (${victim.displayName} tarik +4 kartu!)`;
        } else if (card.value === 'wild') {
          effectMsg = ` (Ganti warna!)`;
        }

        st.direction = dir;
        const nxt = nextIndex(st.turnIndex, step, dir);
        st.turnIndex = nxt;
        internal.pub.turnUserId = players[nxt].userId;
        st.lastAction = `${player.displayName} main kartu${effectMsg} Giliran ${players[nxt].displayName}.`;
        return { session: this.getSanitizedSession(sessionId)!, secretsUpdated: true };
      }
    }

    // 5c. CATUR NUSANTARA (Authoritative 100% Legal Chess Engine)
    if (gameId === 'catur-nusantara') {
      const st = internal.pub.state as {
        whiteUserId: string;
        blackUserId: string | null;
        chess: ChessState;
        drawOfferBy: string | null;
      };
      const isWhitePlayer = userId === st.whiteUserId;
      const isBlackPlayer = st.blackUserId ? userId === st.blackUserId : isWhitePlayer;

      if (action.type === 'resign') {
        if (!isWhitePlayer && !isBlackPlayer) {
          return { error: 'Hanya pemain aktif yang bisa menyerah.' };
        }
        const winnerColor = isWhitePlayer && (!isBlackPlayer || st.chess.turn === 'w') ? 'b' : 'w';
        const winnerId = winnerColor === 'w' ? st.whiteUserId : st.blackUserId;
        st.chess = {
          ...st.chess,
          status: 'checkmate',
          winner: winnerColor,
          statusReason: `${player.displayName} menyerah! ${winnerColor === 'w' ? 'Putih' : 'Hitam'} menang.`,
        };
        if (winnerId) {
          const wp = internal.pub.players.find((p) => p.userId === winnerId);
          if (wp) wp.score += 250;
        }
        internal.pub.status = 'results';
        return { session: this.getSanitizedSession(sessionId)! };
      }

      if (action.type === 'offer-draw') {
        if (!isWhitePlayer && !isBlackPlayer) return { error: 'Penonton tidak bisa menawarkan seri.' };
        if (st.drawOfferBy && st.drawOfferBy !== userId) {
          st.chess = {
            ...st.chess,
            status: 'draw',
            winner: 'draw',
            statusReason: 'SERI disepakati bersama oleh kedua pemain!',
          };
          internal.pub.players.forEach((p) => {
            if (p.userId === st.whiteUserId || p.userId === st.blackUserId) p.score += 150;
          });
          internal.pub.status = 'results';
        } else {
          st.drawOfferBy = userId;
        }
        return { session: this.getSanitizedSession(sessionId)! };
      }

      if (action.type === 'move') {
        const expectedUserId = st.chess.turn === 'w' ? st.whiteUserId : st.blackUserId ?? st.whiteUserId;
        if (userId !== expectedUserId) {
          return { error: 'Bukan giliranmu melangkah.' };
        }
        const from = Number(action.payload?.from);
        const to = Number(action.payload?.to);
        const rawPromo = String(action.payload?.promotion ?? 'q');
        const promotion: 'q' | 'r' | 'b' | 'n' =
          rawPromo === 'r' || rawPromo === 'b' || rawPromo === 'n' ? rawPromo : 'q';
        if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || from > 63 || to < 0 || to > 63) {
          return { error: 'Koordinat langkah tidak valid.' };
        }
        const res = applyChessMove(st.chess, from, to, promotion);
        if ('error' in res) return { error: res.error };

        st.chess = res.state;
        st.drawOfferBy = null;
        internal.pub.round = st.chess.fullmoveNumber;
        internal.pub.turnUserId = st.chess.turn === 'w' ? st.whiteUserId : st.blackUserId ?? st.whiteUserId;

        if (st.chess.status === 'checkmate' || st.chess.status === 'stalemate' || st.chess.status === 'draw') {
          if (st.chess.winner === 'draw') {
            internal.pub.players.forEach((p) => {
              if (p.userId === st.whiteUserId || p.userId === st.blackUserId) p.score += 150;
            });
          } else {
            const winId = st.chess.winner === 'w' ? st.whiteUserId : st.blackUserId;
            const loseId = st.chess.winner === 'w' ? st.blackUserId : st.whiteUserId;
            const wp = internal.pub.players.find((p) => p.userId === winId);
            const lp = internal.pub.players.find((p) => p.userId === loseId);
            if (wp) wp.score += 300;
            if (lp && lp.userId !== wp?.userId) lp.score += 50;
          }
          internal.pub.status = 'results';
        }
        return { session: this.getSanitizedSession(sessionId)! };
      }
    }

    // 5d. BILYAR NUSANTARA 3D (Authoritative Deterministic 8-Ball Physics)
    if (gameId === 'bilyar-nusantara') {
      const st = internal.pub.state as {
        playerIds: [string, string | null];
        billiards: BilliardsState;
        lastShot: ShotPlayback | null;
        shotSeq: number;
      };
      const [p0Id, p1Id] = st.playerIds;
      const p0Name = internal.pub.players.find((p) => p.userId === p0Id)?.displayName ?? 'Pemain 1';
      const p1Name = p1Id
        ? internal.pub.players.find((p) => p.userId === p1Id)?.displayName ?? 'Pemain 2'
        : 'Latihan';

      if (action.type === 'resign') {
        if (userId !== p0Id && userId !== p1Id) return { error: 'Penonton tidak bisa menyerah.' };
        const winnerIdx: 0 | 1 = userId === p0Id && p1Id ? 1 : 0;
        const winId = winnerIdx === 0 ? p0Id : p1Id;
        st.billiards = {
          ...st.billiards,
          status: 'finished',
          winner: winnerIdx,
          lastMessage: `${player.displayName} menyerah! ${winnerIdx === 0 ? p0Name : p1Name} menang.`,
        };
        if (winId) {
          const wp = internal.pub.players.find((p) => p.userId === winId);
          if (wp) wp.score += 250;
        }
        internal.pub.status = 'results';
        return { session: this.getSanitizedSession(sessionId)! };
      }

      if (action.type === 'shoot') {
        const expectedId = st.billiards.turn === 0 ? p0Id : p1Id ?? p0Id;
        if (userId !== expectedId) {
          return { error: 'Bukan giliranmu menyodok.' };
        }
        const vx = Number(action.payload?.vx);
        const vy = Number(action.payload?.vy);
        if (!Number.isFinite(vx) || !Number.isFinite(vy)) {
          return { error: 'Vektor sodokan tidak valid.' };
        }
        const sim = simulateFullBilliardsShot(st.billiards, vx, vy, [p0Name, p1Name]);
        if ('error' in sim) return { error: sim.error };

        st.shotSeq += 1;
        st.lastShot = {
          shotId: st.shotSeq,
          shooter: st.billiards.turn,
          vx: sim.vx,
          vy: sim.vy,
          startBalls: sim.startBalls,
        };
        st.billiards = sim.nextState;
        internal.pub.round = st.billiards.shotCount;
        internal.pub.turnUserId = st.billiards.turn === 0 ? p0Id : p1Id ?? p0Id;

        // Sync live player scores from authoritative billiards scores
        const p0 = internal.pub.players.find((p) => p.userId === p0Id);
        const p1 = p1Id ? internal.pub.players.find((p) => p.userId === p1Id) : undefined;
        if (p0) p0.score = st.billiards.scores[0];
        if (p1 && p1.userId !== p0?.userId) p1.score = st.billiards.scores[1];

        if (st.billiards.status === 'finished') {
          internal.pub.status = 'results';
        }
        return { session: this.getSanitizedSession(sessionId)! };
      }
    }

    // 5e. MAIN BOLA KAMPUNG 3D (Real-Time 1v1 Host-Authoritative Sync)
    if (gameId === 'bola-kampung') {
      const st = internal.pub.state as {
        homeUserId: string;
        awayUserId: string | null;
        homeTeamId: string;
        awayTeamId: string;
        goalStyle: string;
        weather: string;
        durationSec: number;
        scores: [number, number];
        guestInput: {
          dx: number;
          dy: number;
          sprint: boolean;
          action: string | null;
          actionSeq: number;
          seq: number;
        };
        snapshot: Record<string, unknown> | null;
      };

      if (action.type === 'guest-input' && userId === st.awayUserId) {
        const p = action.payload ?? {};
        const dx = Math.max(-1, Math.min(1, Number(p.dx ?? 0) || 0));
        const dy = Math.max(-1, Math.min(1, Number(p.dy ?? 0) || 0));
        const incomingAction = typeof p.action === 'string' && p.action.trim() ? p.action.slice(0, 20) : null;
        // Preserve last discrete action + monotonic actionSeq so movement-only ticks never clobber button presses
        const nextAction = incomingAction ?? st.guestInput.action;
        const nextActionSeq = incomingAction ? (st.guestInput.actionSeq ?? 0) + 1 : st.guestInput.actionSeq ?? 0;
        st.guestInput = {
          dx,
          dy,
          sprint: Boolean(p.sprint),
          action: nextAction,
          actionSeq: nextActionSeq,
          seq: Number(p.seq ?? st.guestInput.seq + 1),
        };
        return { session: this.getSanitizedSession(sessionId)! };
      }

      if (action.type === 'sync-match' && userId === st.homeUserId) {
        const p = action.payload ?? {};
        const homeGoals = Math.max(0, Math.min(50, Math.floor(Number(p.homeGoals ?? st.scores[0]) || 0)));
        const awayGoals = Math.max(0, Math.min(50, Math.floor(Number(p.awayGoals ?? st.scores[1]) || 0)));
        st.scores = [homeGoals, awayGoals];
        if (p.snapshot && typeof p.snapshot === 'object') {
          st.snapshot = p.snapshot as Record<string, unknown>;
        }
        const homeP = internal.pub.players.find((pl) => pl.userId === st.homeUserId);
        const awayP = st.awayUserId ? internal.pub.players.find((pl) => pl.userId === st.awayUserId) : undefined;
        if (homeP) homeP.score = homeGoals * 100;
        if (awayP && awayP.userId !== homeP?.userId) awayP.score = awayGoals * 100;
        if (p.finish) {
          if (homeP && homeGoals > awayGoals) homeP.score += 150;
          if (awayP && awayGoals > homeGoals) awayP.score += 150;
          internal.pub.status = 'results';
        }
        return { session: this.getSanitizedSession(sessionId)! };
      }
    }

    // 6. UNIVERSAL SYNCHRONIZED GROUP STATE FOR ALL OTHER MULTIPLAYER GAMES
    if (action.type === 'sync-state') {
      const p = action.payload ?? {};
      const shared = (internal.pub.state.shared ?? {
        stageIdx: 0,
        turnIdx: 0,
        answers: {},
        votes: {},
        entries: [],
        data: {},
      }) as {
        stageIdx: number;
        turnIdx: number;
        answers: Record<string, unknown>;
        votes: Record<string, string>;
        entries: { id: string; userId: string; displayName: string; text: string; tag?: string }[];
        data: Record<string, unknown>;
      };

      if (typeof p.scoreDelta === 'number' && Number.isFinite(p.scoreDelta)) {
        const clamped = Math.max(-200, Math.min(500, Math.round(p.scoreDelta)));
        player.score = Math.max(0, player.score + clamped);
      }

      if (p.patch && typeof p.patch === 'object') {
        shared.data = { ...shared.data, ...(p.patch as Record<string, unknown>) };
      }

      if (p.appendEntry && typeof p.appendEntry === 'object') {
        const e = p.appendEntry as { text?: string; tag?: string };
        shared.entries = [
          ...(shared.entries ?? []).slice(-120),
          {
            id: `e-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            userId,
            displayName: player.displayName,
            text: String(e.text ?? '').slice(0, 300),
            tag: e.tag ? String(e.tag).slice(0, 40) : undefined,
          },
        ];
      }

      if (p.clearEntries) {
        shared.entries = [];
      }

      if (p.answer !== undefined) {
        shared.answers = { ...(shared.answers ?? {}), [userId]: p.answer };
      }

      if (typeof p.vote === 'string') {
        shared.votes = { ...(shared.votes ?? {}), [userId]: p.vote };
      }

      if (p.rotateTurn) {
        shared.turnIdx = (shared.turnIdx ?? 0) + 1;
        internal.pub.turnUserId = internal.pub.players[shared.turnIdx % internal.pub.players.length]?.userId;
      }

      if (p.advanceStage) {
        shared.stageIdx = (shared.stageIdx ?? 0) + 1;
        internal.pub.round = shared.stageIdx + 1;
        shared.answers = {};
        shared.votes = {};
        if (p.rotateOnAdvance !== false) {
          shared.turnIdx = (shared.turnIdx ?? 0) + 1;
          internal.pub.turnUserId = internal.pub.players[shared.turnIdx % internal.pub.players.length]?.userId;
        }
        if (p.resetData && typeof p.resetData === 'object') {
          shared.data = { ...(p.resetData as Record<string, unknown>) };
        }
      }

      if (typeof p.setStageIdx === 'number') {
        shared.stageIdx = Math.max(0, Math.floor(p.setStageIdx));
        internal.pub.round = shared.stageIdx + 1;
        shared.answers = {};
        shared.votes = {};
      }

      internal.pub.state.shared = shared;

      if (p.finish) {
        internal.pub.status = 'results';
      }

      return { session: this.getSanitizedSession(sessionId)! };
    }

    // Live non-terminating score sync (for arcade multiplayer leaderboard)
    if (action.type === 'sync-score') {
      const rawScore = Number(action.payload?.score ?? 0);
      if (Number.isFinite(rawScore) && rawScore >= 0 && rawScore <= 10000) {
        player.score = Math.round(rawScore);
      }
      return { session: this.getSanitizedSession(sessionId)! };
    }

    // 7. GENERIC VALIDATED SCORE / SUBMISSION FOR ALL OTHER MULTIPLAYER GAMES
    if (action.type === 'submit-score') {
      const rawScore = Number(action.payload?.score ?? 0);
      if (!Number.isFinite(rawScore) || rawScore < 0 || rawScore > 10000) {
        return { error: 'Skor tidak lolos validasi server.' };
      }
      player.score = Math.round(rawScore);
      if (action.payload?.finish) {
        internal.pub.status = 'results';
      }
      return { session: this.getSanitizedSession(sessionId)! };
    }

    if (action.type === 'sync-submission') {
      const st = internal.pub.state as {
        roundPromptIndex: number;
        submissions: { userId: string; displayName: string; payload: unknown }[];
      };
      st.submissions = st.submissions ?? [];
      st.submissions.push({ userId, displayName: player.displayName, payload: action.payload });
      player.score += 50;
      return { session: this.getSanitizedSession(sessionId)! };
    }

    return { session: this.getSanitizedSession(sessionId)! };
  }
}
