import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CORNER_HOME_GATE_INDEX,
  CORNER_START_INDEX,
  HOME_STAIRCASE_COORDS,
  SAFE_STAR_INDICES,
  TRACK_COORDS,
  TRACK_LENGTH,
  getAbsoluteTrackIndex,
} from './boardGeometry';
import {
  applyMove,
  applyRoll,
  checkWinner,
  createInitialGameState,
  createInitialTimeline,
  getDangerousHorseIds,
  getLegalMoves,
  jumpTimeline,
  pushTimelineEntry,
  redoTimeline,
  undoTimeline,
} from './engine';
import { chooseBestAiMove } from './ai';
import { colorDistance, findSimilarColorPairs, getPieceColorPalette } from '../utils/color';
import type { GameConfig } from './types';

function makeConfig(overrides: Partial<GameConfig> = {}): GameConfig {
  return {
    players: [
      { id: 0, corner: 0, name: 'Đỏ', color: '#C81E32', type: 'human' },
      { id: 1, corner: 1, name: 'Xanh', color: '#1D56B8', type: 'ai' },
      { id: 2, corner: 2, name: 'Vàng', color: '#D49A1A', type: 'ai' },
      { id: 3, corner: 3, name: 'Lục', color: '#138A5C', type: 'ai' },
    ],
    diceMode: 1,
    safeStars: false,
    dangerAlert: true,
    theme: 'royal-wood',
    ...overrides,
  };
}

test('Board geometry has 56 unique outer track cells and zero overlap with staircases or center', () => {
  assert.equal(TRACK_COORDS.length, 56);
  assert.equal(TRACK_LENGTH, 56);

  const used = new Set<string>();
  for (const c of TRACK_COORDS) {
    const key = `${c.col},${c.row}`;
    assert.equal(used.has(key), false, `Duplicate track coord ${key}`);
    used.add(key);
  }
  // Staircases must not overlap track or center (7,7)
  used.add('7,7');
  for (const corner of [0, 1, 2, 3] as const) {
    assert.equal(HOME_STAIRCASE_COORDS[corner].length, 6);
    for (const sc of HOME_STAIRCASE_COORDS[corner]) {
      const key = `${sc.col},${sc.row}`;
      assert.equal(used.has(key), false, `Staircase overlaps ${key}`);
      used.add(key);
    }
    // Progress 55 lands exactly on CORNER_HOME_GATE_INDEX
    assert.equal(getAbsoluteTrackIndex(corner, 55), CORNER_HOME_GATE_INDEX[corner]);
    assert.equal(getAbsoluteTrackIndex(corner, 0), CORNER_START_INDEX[corner]);
  }
});

test('1-dice mode: deploy allowed on 1 or 6, extra roll granted only on 6', () => {
  const base = createInitialGameState(makeConfig({ diceMode: 1 }));

  // Roll 3 -> no legal moves, auto-skips to player 1
  const r3 = applyRoll(base, [3]);
  assert.equal(r3.autoSkipped, true);
  assert.equal(r3.nextState.currentPlayerIndex, 1);

  // Roll 1 -> deploy legal, no bonus turn
  const r1 = applyRoll(base, [1]);
  assert.equal(r1.autoSkipped, false);
  assert.equal(r1.legalMoves.length, 4);
  const m1 = applyMove(r1.nextState, r1.legalMoves[0]);
  assert.equal(m1.movedHorse.location, 'track');
  assert.equal(m1.movedHorse.progress, 0);
  assert.equal(m1.bonusTurnGranted, false);
  assert.equal(m1.nextState.currentPlayerIndex, 1);

  // Roll 6 -> deploy legal, bonus turn granted
  const r6 = applyRoll(base, [6]);
  assert.equal(r6.legalMoves.length, 4);
  const m6 = applyMove(r6.nextState, r6.legalMoves[0]);
  assert.equal(m6.bonusTurnGranted, true);
  assert.equal(m6.nextState.currentPlayerIndex, 0);
  assert.equal(m6.nextState.phase, 'awaiting-roll');
});

test('Blocking rule prevents jumping over any horse, while landing on enemy kicks them', () => {
  const state = createInitialGameState(makeConfig({ diceMode: 1, safeStars: false }));
  // Place Player 0 Horse #1 at progress 2 (abs 2)
  const p0h1 = state.horses.find((h) => h.id === 'p0-h1')!;
  p0h1.location = 'track';
  p0h1.progress = 2;

  // Place Player 1 Horse #1 at abs 5 (which is player 1 start=14, so progress = (5 - 14 + 56) = 47)
  const p1h1 = state.horses.find((h) => h.id === 'p1-h1')!;
  p1h1.location = 'track';
  p1h1.progress = 47; // (14 + 47) % 56 = 5

  // Roll 5 -> tries to jump from 2 to 7 over enemy at 5 -> BLOCKED!
  const r5 = applyRoll(state, [5]);
  assert.equal(r5.legalMoves.some((m) => m.horseId === 'p0-h1'), false);

  // Roll 3 -> lands EXACTLY on abs 5 -> KICK!
  const r3 = applyRoll(state, [3]);
  const kickMove = r3.legalMoves.find((m) => m.horseId === 'p0-h1');
  assert.ok(kickMove);
  assert.equal(kickMove.kickedHorseId, 'p1-h1');

  const res = applyMove(r3.nextState, kickMove);
  assert.equal(res.actionType, 'kick');
  assert.equal(res.kickedHorse?.id, 'p1-h1');
  const kickedAfter = res.nextState.horses.find((h) => h.id === 'p1-h1')!;
  assert.equal(kickedAfter.location, 'stable');
  assert.equal(res.nextState.stats[0].kicks, 1);
  assert.equal(res.nextState.stats[1].kicked, 1);
});

test('Safe Stars rule protects horses on star tiles from being kicked', () => {
  const starIdx = Array.from(SAFE_STAR_INDICES)[0]; // 9
  const state = createInitialGameState(makeConfig({ diceMode: 1, safeStars: true }));
  const p0h1 = state.horses.find((h) => h.id === 'p0-h1')!;
  p0h1.location = 'track';
  p0h1.progress = starIdx - 3; // 6

  const p1h1 = state.horses.find((h) => h.id === 'p1-h1')!;
  p1h1.location = 'track';
  p1h1.progress = (starIdx - CORNER_START_INDEX[1] + TRACK_LENGTH) % TRACK_LENGTH; // abs 9

  // Rolling 3 would land on starIdx (9) where p1-h1 is safe -> blocked
  const r3 = applyRoll(state, [3]);
  assert.equal(r3.legalMoves.some((m) => m.horseId === 'p0-h1'), false);

  // Danger detection also respects Safe Stars
  const danger = getDangerousHorseIds(state);
  assert.equal(danger.has('p1-h1'), false);
});

test('Danger alert flags horses 1-6 steps ahead of an unblocked opponent', () => {
  const state = createInitialGameState(makeConfig({ diceMode: 1, safeStars: false }));
  const p0h1 = state.horses.find((h) => h.id === 'p0-h1')!;
  p0h1.location = 'track';
  p0h1.progress = 10; // abs 10

  const p1h1 = state.horses.find((h) => h.id === 'p1-h1')!;
  p1h1.location = 'track';
  p1h1.progress = 52; // abs (14 + 52) % 56 = 10? wait: (14+52)=66%56=10. Put at abs 6 -> progress 48
  p1h1.progress = 48; // (14 + 48) % 56 = 6 -> 4 steps behind p0h1!

  const danger = getDangerousHorseIds(state);
  assert.equal(danger.has('p0-h1'), true);
  assert.equal(danger.has('p1-h1'), false);
});

test('Home gate entry, staircase climbing, and exact {3,4,5,6} victory detection', () => {
  const state = createInitialGameState(makeConfig({ diceMode: 1 }));
  // Place 3 horses of player 0 on steps 6, 5, 4
  const h1 = state.horses.find((h) => h.id === 'p0-h1')!;
  const h2 = state.horses.find((h) => h.id === 'p0-h2')!;
  const h3 = state.horses.find((h) => h.id === 'p0-h3')!;
  const h4 = state.horses.find((h) => h.id === 'p0-h4')!;

  h1.location = 'home'; h1.homeStep = 6;
  h2.location = 'home'; h2.homeStep = 5;
  h3.location = 'home'; h3.homeStep = 4;
  h4.location = 'track'; h4.progress = 55; // at home gate

  // Roll 5 -> cannot enter step 5 (blocked by step 4 and 5)
  const r5 = applyRoll(state, [5]);
  assert.equal(r5.legalMoves.some((m) => m.horseId === 'p0-h4'), false);

  // Roll 3 -> enters step 3 -> fills {3,4,5,6} -> WIN!
  const r3 = applyRoll(state, [3]);
  const enter3 = r3.legalMoves.find((m) => m.horseId === 'p0-h4');
  assert.ok(enter3);
  assert.equal(enter3.kind, 'enter-home');
  assert.equal(enter3.targetHomeStep, 3);

  const winRes = applyMove(r3.nextState, enter3);
  assert.equal(winRes.actionType, 'win');
  assert.equal(checkWinner(winRes.nextState), 0);
  assert.equal(winRes.nextState.phase, 'finished');
});

test('2-dice mode supports double/1-6 deploy and split or combined moves', () => {
  const state = createInitialGameState(makeConfig({ diceMode: 2 }));
  // Roll 1-6 -> can deploy from stable AND gets bonus turn
  const r16 = applyRoll(state, [1, 6]);
  assert.equal(r16.nextState.earnedBonusTurn, true);
  assert.equal(r16.legalMoves.some((m) => m.kind === 'deploy'), true);

  // Deploy horse 1
  const afterDeploy = applyMove(r16.nextState, r16.legalMoves[0]).nextState;
  assert.equal(afterDeploy.currentPlayerIndex, 0); // bonus turn!

  // Now roll [2, 4] -> offers combined move (6) AND split moves (2) and (4)
  const r24 = applyRoll(afterDeploy, [2, 4]);
  const h1Moves = r24.legalMoves.filter((m) => m.horseId === 'p0-h1');
  const stepsSet = new Set(h1Moves.map((m) => m.steps));
  assert.equal(stepsSet.has(6), true); // combined
  assert.equal(stepsSet.has(2), true); // split die 0
  assert.equal(stepsSet.has(4), true); // split die 1

  // Execute split move of 2 -> remainingDice should be [4] and turn stays on player 0
  const split2 = h1Moves.find((m) => m.steps === 2)!;
  const afterSplit = applyMove(r24.nextState, split2);
  assert.equal(afterSplit.turnEnded, false);
  assert.deepEqual(afterSplit.nextState.remainingDice, [4]);
  assert.equal(afterSplit.remainingMoves.length > 0, true);
});

test('AI bot prioritizes winning move and kicking opponent over plain advance', () => {
  const state = createInitialGameState(makeConfig({ diceMode: 1 }));
  // Make player 0 an AI for test
  state.config.players[0].type = 'ai';
  const p0h1 = state.horses.find((h) => h.id === 'p0-h1')!;
  p0h1.location = 'track';
  p0h1.progress = 2; // abs 2

  const p0h2 = state.horses.find((h) => h.id === 'p0-h2')!;
  p0h2.location = 'track';
  p0h2.progress = 20; // abs 20

  // Enemy at abs 5 (3 steps ahead of p0-h1)
  const p1h1 = state.horses.find((h) => h.id === 'p1-h1')!;
  p1h1.location = 'track';
  p1h1.progress = 47; // abs 5

  const r3 = applyRoll(state, [3]);
  const chosen = chooseBestAiMove(r3.nextState);
  assert.ok(chosen);
  assert.equal(chosen.horseId, 'p0-h1');
  assert.equal(chosen.kickedHorseId, 'p1-h1');
});

test('Time-travel timeline supports undo, redo, direct jump, and branching on new move', () => {
  const s0 = createInitialGameState(makeConfig({ diceMode: 1 }));
  let tl = createInitialTimeline(s0, '10:00:00');

  const r1 = applyRoll(s0, [6]);
  const m1 = applyMove(r1.nextState, r1.legalMoves[0]);
  tl = pushTimelineEntry(
    tl,
    {
      turnNumber: 1,
      timestamp: '10:00:05',
      playerId: 0,
      playerName: 'Đỏ',
      playerColor: '#C81E32',
      dice: [6],
      actionType: m1.actionType,
      description: m1.logText,
    },
    m1.nextState
  );

  const r2 = applyRoll(m1.nextState, [4]);
  const m2 = applyMove(r2.nextState, r2.legalMoves[0]);
  tl = pushTimelineEntry(
    tl,
    {
      turnNumber: 2,
      timestamp: '10:00:10',
      playerId: 0,
      playerName: 'Đỏ',
      playerColor: '#C81E32',
      dice: [4],
      actionType: m2.actionType,
      description: m2.logText,
    },
    m2.nextState
  );

  assert.equal(tl.entries.length, 3);
  assert.equal(tl.cursor, 2);

  // Undo twice back to start
  tl = undoTimeline(tl);
  assert.equal(tl.cursor, 1);
  assert.equal(tl.entries[tl.cursor].snapshot.horses.find((h) => h.id === 'p0-h1')!.progress, 0);

  tl = undoTimeline(tl);
  assert.equal(tl.cursor, 0);
  assert.equal(tl.entries[tl.cursor].snapshot.horses.find((h) => h.id === 'p0-h1')!.location, 'stable');

  // Redo to cursor 2
  tl = redoTimeline(redoTimeline(tl));
  assert.equal(tl.cursor, 2);
  assert.equal(tl.entries[tl.cursor].snapshot.horses.find((h) => h.id === 'p0-h1')!.progress, 4);

  // Direct jump to cursor 1 and branch with a new move
  tl = jumpTimeline(tl, 1);
  const rAlt = applyRoll(tl.entries[1].snapshot, [2]);
  const mAlt = applyMove(rAlt.nextState, rAlt.legalMoves[0]);
  tl = pushTimelineEntry(
    tl,
    {
      turnNumber: 2,
      timestamp: '10:00:20',
      playerId: 0,
      playerName: 'Đỏ',
      playerColor: '#C81E32',
      dice: [2],
      actionType: mAlt.actionType,
      description: mAlt.logText,
    },
    mAlt.nextState
  );

  assert.equal(tl.entries.length, 3);
  assert.equal(tl.entries[2].snapshot.horses.find((h) => h.id === 'p0-h1')!.progress, 2);
});

test('Color utilities detect similar colors and compute high-contrast strokes', () => {
  assert.ok(colorDistance('#C81E32', '#CC2236') < 30);
  assert.ok(colorDistance('#C81E32', '#1D56B8') > 200);

  const pairs = findSimilarColorPairs([
    { id: 0, name: 'A', color: '#C81E32' },
    { id: 1, name: 'B', color: '#CA2538' },
    { id: 2, name: 'C', color: '#138A5C' },
  ]);
  assert.deepEqual(pairs, [[0, 1]]);

  const darkPieceOnDarkBoard = getPieceColorPalette('#272B36', true);
  assert.equal(darkPieceOnDarkBoard.stroke, '#E2E8F0');
  const lightPieceOnLightBoard = getPieceColorPalette('#EAECEF', false);
  assert.equal(lightPieceOnLightBoard.stroke, '#334155');
});
