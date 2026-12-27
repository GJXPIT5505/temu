import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { AuthoritativeGameEngine } from './gameEngine.ts';
import { PhotoboothRoomEngine } from './photoboothEngine.ts';
import { PHOTOBOOTH_TEMPLATES } from '../shared/photoboothTypes.ts';
import { RateLimiter } from './rateLimiter.ts';
import { createTemuServer, isLiveKitConfigured } from './index.ts';
import { pickFreshDeck } from '../src/games/gameUtils.ts';
import { isAnswerMatch } from '../shared/answerMatch.ts';
import {
  applyChessMove,
  chooseBestChessMove,
  createInitialChessState,
  squareToIndex,
} from '../shared/chessEngine.ts';
import {
  chooseBestBilliardsShot,
  createInitialBilliardsState,
  simulateFullBilliardsShot,
} from '../shared/billiardsEngine.ts';

async function runChecks() {
  console.log('Running TEMU authoritative server self-checks...');

  // 1. Rate limiter, spam protection & memory pruning
  const rl = new RateLimiter();
  assert.equal(rl.checkChatSpam('u1', 'halo teman').allowed, true);
  assert.equal(rl.checkChatSpam('u1', 'halo teman').allowed, false, 'Duplicate rapid message must be blocked');
  assert.equal(rl.checkChatSpam('u1', '').allowed, false, 'Empty message must be rejected');
  assert.equal(rl.prune(-1) >= 1, true, 'Prune must clear idle buckets to prevent memory leaks');
  assert.equal(rl.size(), 0);

  // 2. Authoritative Impostor Nusantara + Host Migration
  const engine = new AuthoritativeGameEngine();
  const s = engine.createSession('impostor-nusantara', {
    userId: 'p1',
    displayName: 'Nadia',
    avatarSeed: 'nadia',
    avatarColor: '#C96B45',
  });
  engine.joinSession(s.code, { userId: 'p2', displayName: 'Bagas', avatarSeed: 'bagas', avatarColor: '#264A3D' });
  engine.joinSession(s.code, { userId: 'p3', displayName: 'Daffa', avatarSeed: 'daffa', avatarColor: '#F4C66A' });

  const startRes = engine.startSession(s.sessionId, 'p1');
  assert.ok(startRes.session, 'Host should start session');
  const sec1 = engine.getSecretForPlayer(s.sessionId, 'p1');
  const sec2 = engine.getSecretForPlayer(s.sessionId, 'p2');
  const sec3 = engine.getSecretForPlayer(s.sessionId, 'p3');
  const impostors = [sec1, sec2, sec3].filter((x) => x.role === 'impostor');
  assert.equal(impostors.length, 1, 'Exactly one player must be impostor');

  // Host migration check
  const left = engine.leaveSession(s.sessionId, 'p1');
  assert.equal(left.session?.hostId, 'p2', 'Host must migrate to next player');

  // 3. Authoritative Quiz sessionLength (short/medium/long), shuffled deck & duplicate rejection
  const qShort = engine.createSession(
    'quiz-nusantara',
    { userId: 'q1', displayName: 'Raka', avatarSeed: 'raka', avatarColor: '#C96B45' },
    'short'
  );
  assert.equal(qShort.maxRounds, 5, 'Short quiz must have 5 stages');

  const qLong = engine.createSession(
    'quiz-nusantara',
    { userId: 'q2', displayName: 'Nadia', avatarSeed: 'nadia', avatarColor: '#264A3D' },
    'long'
  );
  assert.equal(qLong.maxRounds, 14, 'Long quiz must have 14 stages');

  engine.startSession(qShort.sessionId, 'q1');
  const ans = engine.handleAction(qShort.sessionId, 'q1', { type: 'answer', payload: { optionIndex: 0 } });
  assert.ok(ans.session && !ans.error, 'First answer in round must succeed');
  const dup = engine.handleAction(qShort.sessionId, 'q1', { type: 'answer', payload: { optionIndex: 0 } });
  assert.ok(dup.error, 'Duplicate answer in same round must be rejected');

  // Verify persistent Shoe/Bag shuffler serves 0-overlap items across 3 consecutive full games!
  const samplePool = Array.from({ length: 24 }, (_, i) => `item-${i}`);
  const run1 = pickFreshDeck('test-shoe-3x', samplePool, 8);
  const run2 = pickFreshDeck('test-shoe-3x', samplePool, 8);
  const run3 = pickFreshDeck('test-shoe-3x', samplePool, 8);
  const all24 = new Set([...run1, ...run2, ...run3]);
  assert.equal(all24.size, 24, '3 consecutive 8-item games from 24-item pool must have 0 repeats!');

  // Verify MP server replay gives a fresh different word pair
  const impSession = engine.createSession('impostor-nusantara', {
    userId: 'i1',
    displayName: 'A',
    avatarSeed: 'a',
    avatarColor: '#C96B45',
  });
  engine.startSession(impSession.sessionId, 'i1');
  const firstWord = engine.getSecretForPlayer(impSession.sessionId, 'i1').word;
  engine.startSession(impSession.sessionId, 'i1');
  const secondWord = engine.getSecretForPlayer(impSession.sessionId, 'i1').word;
  assert.notEqual(firstWord, secondWord, 'MP Impostor replay must serve a different secret word');

  // 3b. Verify Gambar & Tebak live stroke sync, guessing, scoring, and drawer rotation
  const drawS = engine.createSession('gambar-dan-tebak', {
    userId: 'd1',
    displayName: 'Andi',
    avatarSeed: 'andi',
    avatarColor: '#C96B45',
  });
  engine.joinSession(drawS.code, { userId: 'd2', displayName: 'Budi', avatarSeed: 'budi', avatarColor: '#264A3D' });
  const startedDraw = engine.startSession(drawS.sessionId, 'd1');
  assert.equal(startedDraw.session?.turnUserId, 'd1', 'Player 1 starts as drawer');
  const secretD1 = engine.getSecretForPlayer(drawS.sessionId, 'd1');
  const secretD2 = engine.getSecretForPlayer(drawS.sessionId, 'd2');
  assert.ok(secretD1.drawWord, 'Drawer must see secret drawWord');
  assert.ok(secretD2.wordMask && !secretD2.drawWord, 'Guesser must only see wordMask');

  engine.handleAction(drawS.sessionId, 'd1', {
    type: 'stroke',
    payload: { x1: 10, y1: 10, x2: 40, y2: 40, color: '#24231F', size: 5 },
  });
  const guessOk = engine.handleAction(drawS.sessionId, 'd2', {
    type: 'guess',
    payload: { text: String(secretD1.drawWord) },
  });
  assert.equal(guessOk.session?.state.allGuessed, true, 'All guessers guessed correctly');
  const nextRound = engine.handleAction(drawS.sessionId, 'd1', { type: 'next-round' });
  assert.equal(nextRound.session?.turnUserId, 'd2', 'Drawer role must rotate to player 2');
  assert.equal((nextRound.session?.state.strokes as unknown[]).length, 0, 'Canvas strokes reset on new round');

  // 3c. Verify deterministic seeded deck sync across two clients in the same room
  const syncS = engine.createSession('tebak-emoji', {
    userId: 'm1',
    displayName: 'Ayu',
    avatarSeed: 'ayu',
    avatarColor: '#C96B45',
  });
  engine.joinSession(syncS.code, { userId: 'm2', displayName: 'Bima', avatarSeed: 'bima', avatarColor: '#264A3D' });
  const startedSync = engine.startSession(syncS.sessionId, 'm1');
  const seed = Number(startedSync.session?.state.seed);
  assert.ok(seed > 0, 'Multiplayer session must have a shared deterministic seed');
  const clientADeck = pickFreshDeck('tebak-emoji', samplePool, 6, seed);
  const clientBDeck = pickFreshDeck('tebak-emoji', samplePool, 6, seed);
  assert.deepEqual(clientADeck, clientBDeck, 'Both clients in same MP room must get identical seeded deck');

  const afterAdvance = engine.handleAction(syncS.sessionId, 'm1', {
    type: 'sync-state',
    payload: { answer: 0, scoreDelta: 100, advanceStage: true },
  });
  assert.equal((afterAdvance.session?.state.shared as { stageIdx: number }).stageIdx, 1, 'Shared stage must advance');
  assert.equal(afterAdvance.session?.turnUserId, 'm2', 'Turn must rotate on stage advance');

  // 3d. Verify Kartu SATU (UNO-style) private hands, legal move/draw & turn progression
  const unoS = engine.createSession('kartu-satu', {
    userId: 'u1',
    displayName: 'Budi',
    avatarSeed: 'budi',
    avatarColor: '#C96B45',
  });
  engine.joinSession(unoS.code, { userId: 'u2', displayName: 'Siti', avatarSeed: 'siti', avatarColor: '#264A3D' });
  const startedUno = engine.startSession(unoS.sessionId, 'u1');
  assert.equal(startedUno.session?.turnUserId, 'u1', 'Host starts first in Kartu SATU');
  const hand1 = (engine.getSecretForPlayer(unoS.sessionId, 'u1').hand as { id: string }[]) ?? [];
  const hand2 = (engine.getSecretForPlayer(unoS.sessionId, 'u2').hand as { id: string }[]) ?? [];
  assert.equal(hand1.length, 7, 'Medium Kartu SATU deals 7 cards to player 1');
  assert.equal(hand2.length, 7, 'Medium Kartu SATU deals 7 cards to player 2');
  const wrongTurn = engine.handleAction(unoS.sessionId, 'u2', { type: 'draw-card' });
  assert.ok(wrongTurn.error, 'Out-of-turn player cannot draw card');
  const drawRes = engine.handleAction(unoS.sessionId, 'u1', { type: 'draw-card' });
  assert.equal(drawRes.session?.turnUserId, 'u2', 'Drawing card must pass turn to player 2');
  const hand1After = (engine.getSecretForPlayer(unoS.sessionId, 'u1').hand as { id: string }[]) ?? [];
  assert.equal(hand1After.length, 8, 'Player 1 hand size must increase to 8 after drawing');

  // 3e. Fuzzy Indonesian answer matching (Tebak Kata, Tebak Gambar, Gambar & Tebak)
  assert.equal(isAnswerMatch('layangan', 'LAYANG-LAYANG'), true, 'layangan must match LAYANG-LAYANG');
  assert.equal(isAnswerMatch('layang layang', 'LAYANG-LAYANG'), true, 'layang layang without hyphen must match');
  assert.equal(isAnswerMatch('layang2', 'LAYANG-LAYANG'), true, 'layang2 shorthand must match');
  assert.equal(isAnswerMatch('layanglayang', 'LAYANG-LAYANG'), true, 'layanglayang without spaces must match');
  assert.equal(isAnswerMatch('terang bulan', 'MARTABAK MANIS'), true, 'terang bulan alias must match MARTABAK MANIS');
  assert.equal(isAnswerMatch('es dawet', 'ES CENDOL'), true, 'es dawet alias must match ES CENDOL');
  assert.equal(isAnswerMatch('sendal jepit', 'SANDAL JEPIT'), true, 'sendal jepit spelling variant must match');
  assert.equal(isAnswerMatch('kaki 5', 'KAKI LIMA'), true, 'kaki 5 digit variant must match KAKI LIMA');
  assert.equal(isAnswerMatch('angkringn', 'ANGKRINGAN'), true, 'minor 1-char typo must match');
  assert.equal(isAnswerMatch('teh es', 'ES TEH'), true, 'swapped word order must match');
  assert.equal(isAnswerMatch('nasi', 'NASI PADANG'), false, 'partial generic word must not match');
  assert.equal(isAnswerMatch('batagor', 'SEBLAK'), false, 'unrelated word must not match');
  assert.equal(isAnswerMatch('', 'OJOL'), false, 'empty guess must not match');

  // 3f. Catur Nusantara (Legal chess engine, Fool's Mate checkmate, AI bot & MP server validation)
  let cState = createInitialChessState();
  for (const [f, t] of [
    ['f2', 'f3'],
    ['e7', 'e5'],
    ['g2', 'g4'],
    ['d8', 'h4'],
  ] as const) {
    const r = applyChessMove(cState, squareToIndex(f), squareToIndex(t));
    assert.ok(!('error' in r), `Fool's Mate move ${f}-${t} must be legal`);
    cState = r.state;
  }
  assert.equal(cState.status, 'checkmate', "Fool's Mate must trigger checkmate");
  assert.equal(cState.winner, 'b', "Black must win Fool's Mate");

  const aiStart = createInitialChessState();
  const botMove = chooseBestChessMove(aiStart, 'medium');
  assert.ok(botMove !== null, 'Chess AI must return a legal opening move');
  const afterBot = applyChessMove(aiStart, botMove!.from, botMove!.to, botMove!.promotion ?? 'q');
  assert.ok(!('error' in afterBot), 'Chess AI chosen move must be legal');

  const chessS = engine.createSession('catur-nusantara', {
    userId: 'cw',
    displayName: 'Putih',
    avatarSeed: 'cw',
    avatarColor: '#264A3D',
  });
  engine.joinSession(chessS.code, { userId: 'cb', displayName: 'Hitam', avatarSeed: 'cb', avatarColor: '#C96B45' });
  const startedChess = engine.startSession(chessS.sessionId, 'cw');
  assert.equal(startedChess.session?.turnUserId, 'cw', 'White starts first in Catur Nusantara');
  const blackTooEarly = engine.handleAction(chessS.sessionId, 'cb', {
    type: 'move',
    payload: { from: squareToIndex('e7'), to: squareToIndex('e5') },
  });
  assert.ok(blackTooEarly.error, 'Black must not move on White turn');
  const illegalMove = engine.handleAction(chessS.sessionId, 'cw', {
    type: 'move',
    payload: { from: squareToIndex('e2'), to: squareToIndex('e5') },
  });
  assert.ok(illegalMove.error, 'Pawn jumping 3 squares must be rejected by server');
  const goodOpen = engine.handleAction(chessS.sessionId, 'cw', {
    type: 'move',
    payload: { from: squareToIndex('e2'), to: squareToIndex('e4') },
  });
  assert.equal(goodOpen.session?.turnUserId, 'cb', 'Valid White e2-e4 move must pass turn to Black');

  // 3g. Bilyar Nusantara 3D (Deterministic physics break shot, AI bot, and MP server validation)
  const bInit = createInitialBilliardsState(false);
  assert.equal(bInit.balls.length, 16, 'Standard 8-ball rack must have 16 balls (cue + 15)');
  const bSim = simulateFullBilliardsShot(bInit, 22, 0.2, ['P1', 'P2']);
  assert.ok(!('error' in bSim), 'Break shot simulation must succeed');
  if (!('error' in bSim)) {
    assert.equal(bSim.nextState.shotCount, 1, 'Shot count must increment to 1');
    const movedBalls = bSim.nextState.balls.filter((b, i) => b.x !== bInit.balls[i].x || b.y !== bInit.balls[i].y);
    assert.ok(movedBalls.length >= 4, 'Break shot must scatter multiple rack balls');
  }
  const botPoolShot = chooseBestBilliardsShot(bInit, 'medium');
  assert.ok(Math.hypot(botPoolShot.vx, botPoolShot.vy) >= 4, 'Pool AI must return a valid shot velocity');

  const poolS = engine.createSession('bilyar-nusantara', {
    userId: 'bp1',
    displayName: 'Budi',
    avatarSeed: 'bp1',
    avatarColor: '#264A3D',
  });
  engine.joinSession(poolS.code, { userId: 'bp2', displayName: 'Rina', avatarSeed: 'bp2', avatarColor: '#C96B45' });
  const startedPool = engine.startSession(poolS.sessionId, 'bp1');
  assert.equal(startedPool.session?.turnUserId, 'bp1', 'Player 1 breaks first in Bilyar Nusantara');
  const poolWrongTurn = engine.handleAction(poolS.sessionId, 'bp2', { type: 'shoot', payload: { vx: 18, vy: 0 } });
  assert.ok(poolWrongTurn.error, 'Player 2 must not shoot on Player 1 turn');
  const poolShotRes = engine.handleAction(poolS.sessionId, 'bp1', { type: 'shoot', payload: { vx: 20, vy: 0.1 } });
  assert.ok(!poolShotRes.error && poolShotRes.session, 'Valid server billiards shot must succeed');

  // 3h. Main Bola Kampung 3D (Real-time 1v1 multiplayer input & match score sync)
  const bolaS = engine.createSession('bola-kampung', {
    userId: 'bk1',
    displayName: 'Ronaldo Kampung',
    avatarSeed: 'bk1',
    avatarColor: '#1E824C',
  });
  engine.joinSession(bolaS.code, { userId: 'bk2', displayName: 'Messi Pisang', avatarSeed: 'bk2', avatarColor: '#F4C21D' });
  const startedBola = engine.startSession(bolaS.sessionId, 'bk1');
  assert.equal(startedBola.session?.state.homeUserId, 'bk1', 'Host must be Home team in Bola Kampung');
  const gIn = engine.handleAction(bolaS.sessionId, 'bk2', {
    type: 'guest-input',
    payload: { dx: -1, dy: 0.5, sprint: true, action: 'shoot', seq: 1 },
  });
  const gMove = engine.handleAction(bolaS.sessionId, 'bk2', {
    type: 'guest-input',
    payload: { dx: -0.5, dy: 0, sprint: false, action: null, seq: 2 },
  });
  const giAfterMove = gMove.session?.state.guestInput as { action: string | null; actionSeq: number; seq: number };
  assert.ok(!gIn.error && giAfterMove.seq === 2, 'Guest input must sync');
  assert.equal(giAfterMove.action, 'shoot', 'Movement-only tick must NOT clobber unprocessed Guest button action');
  assert.equal(giAfterMove.actionSeq, 1, 'actionSeq must stay monotonic across movement ticks');

  // Verify late-join friend auto-binds to awayUserId
  const bolaLate = engine.createSession('bola-kampung', {
    userId: 'bkl1',
    displayName: 'Host Late',
    avatarSeed: 'bkl1',
    avatarColor: '#1E824C',
  });
  engine.startSession(bolaLate.sessionId, 'bkl1');
  const lateJoinRes = engine.joinSession(bolaLate.code, {
    userId: 'bkl2',
    displayName: 'Teman Telat',
    avatarSeed: 'bkl2',
    avatarColor: '#F4C21D',
  });
  assert.equal(lateJoinRes.session?.state.awayUserId, 'bkl2', 'Late-joining friend must auto-bind as Away team');
  const syncGoal = engine.handleAction(bolaS.sessionId, 'bk1', {
    type: 'sync-match',
    payload: { homeGoals: 2, awayGoals: 1, finish: true },
  });
  assert.equal(syncGoal.session?.status, 'results', 'Match finish must move Bola Kampung session to results');
  assert.equal(
    syncGoal.session?.players.find((p) => p.userId === 'bk1')?.score,
    350,
    'Home winner (2 goals + 150 win bonus) must score 350'
  );

  // 3i. TemuKuy Photobooth (10 templates, Couple/Group rooms, sync countdown, shot security, collaborative editor)
  assert.ok(PHOTOBOOTH_TEMPLATES.length >= 10, 'Photobooth must provide at least 10 original templates');
  const pbEngine = new PhotoboothRoomEngine();
  const coupleCreate = pbEngine.createRoom(
    { userId: 'pb-u1', displayName: 'Ayu' },
    { mode: 'couple', templateId: 'pink-romance', captureCount: 4 }
  );
  assert.ok(coupleCreate.room && coupleCreate.room.roomCode.length === 6, 'Couple room must generate 6-char room code');
  const pbRoomId = coupleCreate.room!.id;
  const pbCode = coupleCreate.room!.roomCode;

  const coupleJoin = pbEngine.joinRoom(pbCode, { userId: 'pb-u2', displayName: 'Bima' });
  assert.equal(coupleJoin.room?.participants.length, 2, 'Partner must join Couple room');
  const coupleThird = pbEngine.joinRoom(pbCode, { userId: 'pb-u3', displayName: 'Candra' });
  assert.ok(coupleThird.error, 'Couple room must reject a 3rd participant');

  // Camera status + synchronized countdown (non-host rejected!)
  assert.ok(pbEngine.setCameraStatus(pbRoomId, 'pb-u1', 'ready').room);
  assert.ok(pbEngine.setCameraStatus(pbRoomId, 'pb-u2', 'ready').room);
  assert.ok(pbEngine.startSynchronizedCountdown(pbRoomId, 'pb-u2').error, 'Non-host cannot start countdown');
  const cdRes = pbEngine.startSynchronizedCountdown(pbRoomId, 'pb-u1', 0, 3);
  assert.equal(cdRes.room?.status, 'countdown', 'Room must transition to synchronized countdown');
  assert.ok((cdRes.room?.countdownEndsAt ?? 0) > Date.now(), 'Countdown timestamp must be in the future');

  // Input validation on photo upload & collaborative editor sync
  const badShot = pbEngine.submitShot(pbRoomId, 'pb-u1', 0, 'javascript:alert(1)');
  assert.ok(badShot.error, 'Non-image shot payload must be rejected');
  const fakeJpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA==';
  assert.ok(pbEngine.submitShot(pbRoomId, 'pb-u1', 0, fakeJpeg).room);
  assert.ok(pbEngine.submitShot(pbRoomId, 'pb-u2', 0, fakeJpeg).room);
  const proceedRes = pbEngine.proceedToEditor(pbRoomId, 'pb-u1');
  assert.equal(proceedRes.room?.status, 'editing', 'Host can proceed to collaborative Photo Editor');
  const nonMemberEdit = pbEngine.syncEditorState(pbRoomId, 'pb-u3', { caption: 'Hacker' });
  assert.ok(nonMemberEdit.error, 'Non-member must not edit collaborative Photobooth session');
  const partnerEdit = pbEngine.syncEditorState(pbRoomId, 'pb-u2', {
    templateId: 'life4cuts',
    caption: 'Kenangan Indah Kita',
  });
  assert.equal(partnerEdit.room?.editorState.templateId, 'life4cuts', 'Partner edit must sync cleanly');
  assert.equal(partnerEdit.room?.editorState.revision, 1, 'Editor revision must increment');
  assert.ok(pbEngine.closeRoom(pbRoomId, 'pb-u1').ok, 'Host closing room must succeed');
  assert.equal(pbEngine.getRoom(pbRoomId), null, 'Closed room and ephemeral photos must be purged immediately');

  // Group Mode supports 3+ participants
  const grpCreate = pbEngine.createRoom({ userId: 'g1', displayName: 'Dina' }, { mode: 'group', captureCount: 4 });
  assert.ok(grpCreate.room);
  assert.ok(pbEngine.joinRoom(grpCreate.room!.roomCode, { userId: 'g2', displayName: 'Eko' }).room);
  const grpThird = pbEngine.joinRoom(grpCreate.room!.roomCode, { userId: 'g3', displayName: 'Fara' });
  assert.equal(grpThird.room?.participants.length, 3, 'Group mode must allow 3+ participants');

  // 4. Server HTTP check: private room access + honest LiveKit setup + Admin Moderation & Global Ban
  const tmpModerationFile = path.join(os.tmpdir(), `temu-mod-check-${Date.now()}.json`);
  const { httpServer } = createTemuServer({ moderationFilePath: tmpModerationFile });
  await new Promise<void>((resolve) => httpServer.listen(0, resolve));
  const addr = httpServer.address();
  const port = typeof addr === 'object' && addr ? addr.port : 3001;
  const base = `http://127.0.0.1:${port}`;

  try {
    // 4a. Zero dummy NPC rooms on fresh server start
    const initialRooms = await fetch(`${base}/api/rooms?visibility=public`);
    const initialRoomsData = (await initialRooms.json()) as { rooms: unknown[] };
    assert.equal(initialRoomsData.rooms.length, 0, 'Fresh server must have 0 dummy NPC rooms');

    // 4a-bis. Cross-device Username + Password auth & profile sync check
    const regAcc = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'budi_temu',
        password: 'password123',
        displayName: 'Budi Nusantara',
        city: 'Bandung',
        interests: ['Gaming', 'Musik'],
      }),
    });
    assert.equal(regAcc.status, 201, 'Registering new username account must succeed');
    const regData = (await regAcc.json()) as { user: { id: string; displayName: string; city: string } };

    const dupReg = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'budi_temu', password: 'password123', displayName: 'Dup', city: 'Jakarta' }),
    });
    assert.equal(dupReg.status, 409, 'Duplicate username must be rejected');

    const badPass = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'budi_temu', password: 'wrongpassword' }),
    });
    assert.equal(badPass.status, 401, 'Wrong password must be rejected');

    const loginSecondDevice = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'budi_temu', password: 'password123' }),
    });
    assert.equal(loginSecondDevice.status, 200, 'Login on second device must succeed');
    const loginData = (await loginSecondDevice.json()) as { user: { id: string; displayName: string; city: string } };
    assert.equal(loginData.user.id, regData.user.id, 'Second device must receive exact same user ID');
    assert.equal(loginData.user.city, 'Bandung', 'Second device must receive synced profile city');

    const byId = await fetch(`${base}/api/users/${encodeURIComponent(regData.user.id)}`);
    const byIdData = (await byId.json()) as { user: { id: string; displayName: string } | null };
    assert.equal(byIdData.user?.displayName, 'Budi Nusantara', 'GET /api/users/:id must return synced profile');

    // 4b. Real user registration, search, friend request, accept & invite flow
    await fetch(`${base}/api/users/upsert`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'real-1', username: 'pinguin', displayName: 'Pinguin', city: 'Bekasi', interests: ['Gaming'] }),
    });
    await fetch(`${base}/api/users/upsert`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'real-2', username: 'elang', displayName: 'Elang Nusantara', city: 'Jogja', interests: ['Musik'] }),
    });
    const searchRes = await fetch(`${base}/api/users?q=elang`);
    const searchData = (await searchRes.json()) as { users: { id: string }[] };
    assert.equal(searchData.users.some((u) => u.id === 'real-2'), true, 'Friend search must find registered user');

    const reqRes = await fetch(`${base}/api/social/friend-request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fromUserId: 'real-1', toUserId: 'real-2' }),
    });
    assert.equal(reqRes.status, 201);
    const social2 = (await (await fetch(`${base}/api/social/real-2`)).json()) as { friendRequests: { id: string }[] };
    assert.equal(social2.friendRequests.length, 1, 'Receiver must see pending friend request');

    const accRes = await fetch(`${base}/api/social/friend-respond`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requestId: social2.friendRequests[0].id, userId: 'real-2', action: 'accept' }),
    });
    const accData = (await accRes.json()) as { friendIds: string[] };
    assert.equal(accData.friendIds.includes('real-1'), true, 'Accepting request must connect both friends');

    const createRes = await fetch(`${base}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Private Bestie Jogja',
        category: 'Bestie Room',
        capacity: 4,
        isPrivate: true,
        host: { userId: 'host-1', username: 'nadia', displayName: 'Nadia' },
      }),
    });
    assert.equal(createRes.status, 201);
    const { room } = (await createRes.json()) as { room: { id: string; code: string } };

    // Public list must not expose private room
    const listRes = await fetch(`${base}/api/rooms?visibility=public`);
    const listData = (await listRes.json()) as { rooms: { id: string }[] };
    assert.equal(listData.rooms.some((r) => r.id === room.id), false, 'Private room must not appear in public list');

    // Wrong code fails
    const badCode = await fetch(`${base}/api/rooms/join-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'WRONG1', userId: 'guest-2' }),
    });
    assert.equal(badCode.status, 404);

    // Correct code succeeds
    const goodCode = await fetch(`${base}/api/rooms/join-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: room.code, userId: 'guest-2' }),
    });
    assert.equal(goodCode.status, 200);

    // LiveKit token endpoint honestly reports LiveKit configured state matching env
    const lkRes = await fetch(`${base}/api/livekit/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomId: room.id, roomCode: room.code, userId: 'host-1', displayName: 'Nadia' }),
    });
    const lkData = (await lkRes.json()) as { configured: boolean; token?: string };
    assert.equal(lkData.configured, isLiveKitConfigured(), 'Must report LiveKit configured status matching server env');
    if (isLiveKitConfigured()) {
      assert.ok(lkData.token, 'Must return signed LiveKit JWT when configured');
    }

    // 5. Persistent Report + Admin Moderation + Global Ban Enforcement
    const repRes = await fetch(`${base}/api/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reporterId: 'host-1',
        reporterName: 'Nadia',
        targetUserId: 'bad-user-99',
        targetDisplayName: 'Akun Toxic',
        reason: 'Ujaran kebencian',
        details: 'Mengganggu peserta di room',
      }),
    });
    assert.equal(repRes.status, 201);
    assert.equal(fs.existsSync(tmpModerationFile), true, 'Moderation report must persist to disk');

    // Admin endpoint rejects wrong key
    const unauth = await fetch(`${base}/api/admin/overview`, { headers: { 'x-admin-key': 'SALAH' } });
    assert.equal(unauth.status, 401);

    // Admin endpoint accepts valid key & shows flagged account
    const adminKey = process.env.ADMIN_KEY?.trim() || 'TEMU-ADMIN-2026';
    const ovRes = await fetch(`${base}/api/admin/overview`, { headers: { 'x-admin-key': adminKey } });
    assert.equal(ovRes.status, 200);
    const ov = (await ovRes.json()) as { flaggedAccounts: { userId: string }[] };
    assert.equal(ov.flaggedAccounts.some((a) => a.userId === 'bad-user-99'), true);

    // Admin bans bad-user-99 globally -> blocked from creating rooms & joining rooms!
    const banRes = await fetch(`${base}/api/admin/ban`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-key': adminKey },
      body: JSON.stringify({ userId: 'bad-user-99', displayName: 'Akun Toxic', reason: 'Pelanggaran berulang' }),
    });
    assert.equal(banRes.status, 200);

    const blockedCreate = await fetch(`${base}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Room Ilegal',
        category: 'Ngobrol Random',
        capacity: 4,
        host: { userId: 'bad-user-99', username: 'toxic', displayName: 'Akun Toxic' },
      }),
    });
    assert.equal(blockedCreate.status, 403, 'Globally banned account must be blocked from creating rooms');

    // Unban restores access
    const unbanRes = await fetch(`${base}/api/admin/unban`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-key': adminKey },
      body: JSON.stringify({ userId: 'bad-user-99' }),
    });
    assert.equal(unbanRes.status, 200);
  } finally {
    httpServer.close();
    if (fs.existsSync(tmpModerationFile)) fs.unlinkSync(tmpModerationFile);
  }

  console.log('All TEMU authoritative server checks PASSED!');
}

runChecks().catch((err) => {
  console.error('Self-check failed:', err);
  process.exit(1);
});
