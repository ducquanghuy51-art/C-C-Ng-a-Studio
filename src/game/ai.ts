import { SAFE_STAR_INDICES, TRACK_LENGTH, getAbsoluteTrackIndex } from './boardGeometry';
import {
  applyMove,
  checkWinner,
  getCurrentPlayer,
  getDangerousHorseIds,
  getLegalMoves,
} from './engine';
import type { GameCoreState, MoveOption } from './types';

function scoreMove(state: GameCoreState, move: MoveOption, dangerBefore: Set<string>): number {
  const player = getCurrentPlayer(state);
  const horse = state.horses.find((h) => h.id === move.horseId);
  if (!horse) return -9999;

  let score = 0;

  // Simulate post-move state
  const { nextState, kickedHorse } = applyMove(state, move);

  // 1. Instant Victory
  if (checkWinner(nextState) === player.id) {
    return 10000;
  }

  // 2. Home staircase entry / climbing
  if (move.kind === 'enter-home' || move.kind === 'climb-home') {
    score += 240 + move.targetHomeStep * 28;
    // Extra incentive to push horses cleanly to steps 6, 5, 4, 3 so they don't clog steps 1-2
    if (move.targetHomeStep >= 5) score += 45;
  }

  // 3. Kicking opponent horse (higher reward if opponent was far along)
  if (kickedHorse) {
    const victimProgress = Math.max(0, kickedHorse.progress);
    score += 210 + victimProgress * 3.2;
  }

  // 4. Escaping danger
  const dangerAfter = getDangerousHorseIds(nextState);
  const wasInDanger = dangerBefore.has(horse.id);
  const isNowInDanger = dangerAfter.has(horse.id);

  if (wasInDanger && !isNowInDanger) {
    score += 125 + Math.max(0, horse.progress) * 1.1;
  }
  if (!wasInDanger && isNowInDanger) {
    score -= 95 + Math.max(0, move.targetProgress) * 0.8;
  }

  // 5. Deploying a horse from stable
  if (move.kind === 'deploy') {
    const activeOnTrack = state.horses.filter(
      (h) => h.playerId === player.id && h.location === 'track'
    ).length;
    score += activeOnTrack < 2 ? 145 : activeOnTrack === 2 ? 105 : 75;
  }

  // 6. Track advancement & landing on safe star / home gate
  if (move.kind === 'track-move') {
    score += move.steps * 5 + move.targetProgress * 1.45;
    if (move.targetProgress === TRACK_LENGTH - 1) {
      // Reached home gate!
      score += 110;
    }
    const destAbs = getAbsoluteTrackIndex(player.corner, move.targetProgress);
    if (state.config.safeStars && SAFE_STAR_INDICES.has(destAbs)) {
      score += 55;
    }
  }

  // 7. In 2-dice split mode, look ahead 1 move for remaining die value
  if (nextState.phase === 'awaiting-move' && nextState.remainingDice.length > 0) {
    const followUps = getLegalMoves(nextState);
    if (followUps.length > 0) {
      const followDanger = getDangerousHorseIds(nextState);
      let bestFollow = -9999;
      for (const fm of followUps) {
        const fScore = scoreSingleStepShallow(nextState, fm, followDanger);
        if (fScore > bestFollow) bestFollow = fScore;
      }
      score += bestFollow * 0.72;
    }
  }

  return score;
}

function scoreSingleStepShallow(
  state: GameCoreState,
  move: MoveOption,
  dangerBefore: Set<string>
): number {
  let score = 0;
  if (move.kind === 'enter-home' || move.kind === 'climb-home') {
    score += 220 + move.targetHomeStep * 25;
  }
  if (move.kickedHorseId) {
    score += 210;
  }
  if (move.kind === 'deploy') {
    score += 115;
  }
  if (move.kind === 'track-move') {
    score += move.steps * 5 + move.targetProgress * 1.3;
    if (move.targetProgress === TRACK_LENGTH - 1) score += 100;
  }
  if (dangerBefore.has(move.horseId)) {
    score += 65;
  }
  return score;
}

/**
 * Selects the strategically strongest legal move for the active AI player.
 */
export function chooseBestAiMove(state: GameCoreState): MoveOption | null {
  const moves = getLegalMoves(state);
  if (moves.length === 0) return null;
  if (moves.length === 1) return moves[0];

  const dangerBefore = getDangerousHorseIds(state);
  let bestMove = moves[0];
  let bestScore = -Infinity;

  for (const move of moves) {
    const s = scoreMove(state, move, dangerBefore);
    if (s > bestScore) {
      bestScore = s;
      bestMove = move;
    }
  }

  return bestMove;
}
