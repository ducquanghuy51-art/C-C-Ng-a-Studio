import {
  CORNER_START_INDEX,
  SAFE_STAR_INDICES,
  TRACK_LENGTH,
  getAbsoluteTrackIndex,
} from './boardGeometry';
import type {
  BoardPointRef,
  CornerSlot,
  DiceMode,
  GameConfig,
  GameCoreState,
  HistoryActionType,
  HistoryEntry,
  Horse,
  MoveOption,
  PlayerConfig,
  PlayerStats,
} from './types';

export function cloneState(state: GameCoreState): GameCoreState {
  return {
    config: {
      ...state.config,
      players: state.config.players.map((p) => ({ ...p })),
    },
    horses: state.horses.map((h) => ({ ...h })),
    currentPlayerIndex: state.currentPlayerIndex,
    phase: state.phase,
    dice: [...state.dice],
    remainingDice: [...state.remainingDice],
    earnedBonusTurn: state.earnedBonusTurn,
    winnerId: state.winnerId,
    turnNumber: state.turnNumber,
    stats: Object.fromEntries(
      Object.entries(state.stats).map(([k, v]) => [Number(k), { ...v }])
    ),
  };
}

export function createInitialGameState(config: GameConfig): GameCoreState {
  const horses: Horse[] = [];
  const stats: Record<number, PlayerStats> = {};

  for (const player of config.players) {
    stats[player.id] = {
      kicks: 0,
      kicked: 0,
      rolls: 0,
      sixesOrDoubles: 0,
    };
    for (let i = 0; i < 4; i++) {
      horses.push({
        id: `p${player.id}-h${i + 1}`,
        playerId: player.id,
        index: i + 1,
        location: 'stable',
        progress: -1,
        homeStep: 0,
        stableSlot: i,
      });
    }
  }

  return {
    config: {
      ...config,
      players: config.players.map((p) => ({ ...p })),
    },
    horses,
    currentPlayerIndex: 0,
    phase: 'awaiting-roll',
    dice: [],
    remainingDice: [],
    earnedBonusTurn: false,
    winnerId: null,
    turnNumber: 1,
    stats,
  };
}

export function getPlayerById(state: GameCoreState, playerId: number): PlayerConfig {
  const found = state.config.players.find((p) => p.id === playerId);
  if (!found) {
    throw new Error(`Unknown playerId: ${playerId}`);
  }
  return found;
}

export function getCurrentPlayer(state: GameCoreState): PlayerConfig {
  return state.config.players[state.currentPlayerIndex];
}

export function rollDiceValues(diceMode: DiceMode, rng: () => number = Math.random): number[] {
  const rollOne = () => Math.floor(rng() * 6) + 1;
  return diceMode === 2 ? [rollOne(), rollOne()] : [rollOne()];
}

export function isTwoDiceDeployRoll(dice: number[]): boolean {
  if (dice.length !== 2) return false;
  const [a, b] = dice;
  return a === b || (a === 1 && b === 6) || (a === 6 && b === 1);
}

export function isBonusRoll(diceMode: DiceMode, dice: number[]): boolean {
  if (diceMode === 1) {
    return dice.length === 1 && dice[0] === 6;
  }
  return isTwoDiceDeployRoll(dice);
}

/** Map absolute track index -> Horse currently occupying that square */
export function buildTrackOccupancy(state: GameCoreState): Map<number, Horse> {
  const map = new Map<number, Horse>();
  for (const horse of state.horses) {
    if (horse.location === 'track') {
      const player = getPlayerById(state, horse.playerId);
      const absIdx = getAbsoluteTrackIndex(player.corner, horse.progress);
      map.set(absIdx, horse);
    }
  }
  return map;
}

/** Check if a player has a horse on a given home staircase step (1..6) */
function getHomeStepOccupant(state: GameCoreState, playerId: number, step: number): Horse | undefined {
  return state.horses.find(
    (h) => h.playerId === playerId && h.location === 'home' && h.homeStep === step
  );
}

function isStaircaseRangeClear(
  state: GameCoreState,
  playerId: number,
  fromStepExclusive: number,
  toStepInclusive: number
): boolean {
  for (let s = fromStepExclusive + 1; s <= toStepInclusive; s++) {
    if (getHomeStepOccupant(state, playerId, s)) {
      return false;
    }
  }
  return true;
}

function isTrackPathClear(
  occupancy: Map<number, Horse>,
  corner: CornerSlot,
  fromProgress: number,
  steps: number
): boolean {
  for (let s = 1; s < steps; s++) {
    const absIdx = getAbsoluteTrackIndex(corner, fromProgress + s);
    if (occupancy.has(absIdx)) {
      return false;
    }
  }
  return true;
}

/**
 * Generates legal moves for a single horse given a step value and the dice indices consumed.
 */
function evaluateHorseMove(
  state: GameCoreState,
  player: PlayerConfig,
  horse: Horse,
  steps: number,
  diceIndices: number[],
  allowDeploy: boolean,
  occupancy: Map<number, Horse>
): MoveOption | null {
  // 1. Deploy from stable
  if (horse.location === 'stable') {
    if (!allowDeploy) return null;
    const spawnIdx = CORNER_START_INDEX[player.corner];
    const occupant = occupancy.get(spawnIdx);
    if (occupant && occupant.playerId === player.id) {
      // Blocked by own horse on spawn cell
      return null;
    }
    const kickedHorseId = occupant && occupant.playerId !== player.id ? occupant.id : null;
    return {
      id: `deploy-${horse.id}-${diceIndices.join('+')}`,
      horseId: horse.id,
      kind: 'deploy',
      diceIndices,
      steps,
      targetLocation: 'track',
      targetProgress: 0,
      targetHomeStep: 0,
      kickedHorseId,
      pathPoints: [
        { kind: 'stable', corner: player.corner, stableSlot: horse.stableSlot },
        { kind: 'track', trackIndex: spawnIdx },
      ],
    };
  }

  // 2. On outer track (progress 0..55)
  if (horse.location === 'track') {
    // At home gate (progress === 55): can enter staircase step `steps` if 1 <= steps <= 6
    if (horse.progress === TRACK_LENGTH - 1) {
      if (steps < 1 || steps > 6) return null;
      if (!isStaircaseRangeClear(state, player.id, 0, steps)) return null;

      const pathPoints: BoardPointRef[] = [
        { kind: 'track', trackIndex: getAbsoluteTrackIndex(player.corner, horse.progress) },
      ];
      for (let s = 1; s <= steps; s++) {
        pathPoints.push({ kind: 'home', corner: player.corner, homeStep: s });
      }

      return {
        id: `enter-${horse.id}-s${steps}-${diceIndices.join('+')}`,
        horseId: horse.id,
        kind: 'enter-home',
        diceIndices,
        steps,
        targetLocation: 'home',
        targetProgress: TRACK_LENGTH,
        targetHomeStep: steps,
        kickedHorseId: null,
        pathPoints,
      };
    }

    // Standard track advance: must not overshoot home gate (progress + steps <= 55)
    const targetProgress = horse.progress + steps;
    if (targetProgress > TRACK_LENGTH - 1) return null;

    // Blocking rule: cannot jump over any horse on intermediate cells
    if (!isTrackPathClear(occupancy, player.corner, horse.progress, steps)) {
      return null;
    }

    const destAbsIdx = getAbsoluteTrackIndex(player.corner, targetProgress);
    const occupant = occupancy.get(destAbsIdx);

    if (occupant) {
      if (occupant.playerId === player.id) {
        // Cannot land on own horse
        return null;
      }
      // Opponent horse on destination: if Safe Stars rule is ON and dest is a sanctuary star, blocked
      if (state.config.safeStars && SAFE_STAR_INDICES.has(destAbsIdx)) {
        return null;
      }
    }

    const pathPoints: BoardPointRef[] = [];
    for (let s = 0; s <= steps; s++) {
      pathPoints.push({
        kind: 'track',
        trackIndex: getAbsoluteTrackIndex(player.corner, horse.progress + s),
      });
    }

    return {
      id: `move-${horse.id}-p${targetProgress}-${diceIndices.join('+')}`,
      horseId: horse.id,
      kind: 'track-move',
      diceIndices,
      steps,
      targetLocation: 'track',
      targetProgress,
      targetHomeStep: 0,
      kickedHorseId: occupant ? occupant.id : null,
      pathPoints,
    };
  }

  // 3. Inside home staircase (homeStep 1..6)
  if (horse.location === 'home') {
    if (horse.homeStep >= 6) return null;
    if (steps < 1 || steps > 6) return null;

    let targetStep: number | null = null;
    // Authentic Vietnamese staircase climb:
    // - Rolling exact higher step `d > homeStep` jumps up to `d` if intermediate steps are clear
    // - Rolling `1` nudges up 1 step (`homeStep + 1`) if clear
    if (steps > horse.homeStep && steps <= 6) {
      if (isStaircaseRangeClear(state, player.id, horse.homeStep, steps)) {
        targetStep = steps;
      }
    } else if (steps === 1 && horse.homeStep < 6) {
      if (isStaircaseRangeClear(state, player.id, horse.homeStep, horse.homeStep + 1)) {
        targetStep = horse.homeStep + 1;
      }
    }

    if (targetStep === null) return null;

    const pathPoints: BoardPointRef[] = [];
    for (let s = horse.homeStep; s <= targetStep; s++) {
      pathPoints.push({ kind: 'home', corner: player.corner, homeStep: s });
    }

    return {
      id: `climb-${horse.id}-s${targetStep}-${diceIndices.join('+')}`,
      horseId: horse.id,
      kind: 'climb-home',
      diceIndices,
      steps,
      targetLocation: 'home',
      targetProgress: TRACK_LENGTH,
      targetHomeStep: targetStep,
      kickedHorseId: null,
      pathPoints,
    };
  }

  return null;
}

/**
 * Computes all legal MoveOptions for the current player given state.remainingDice.
 */
export function getLegalMoves(state: GameCoreState): MoveOption[] {
  if (state.phase !== 'awaiting-move' || state.remainingDice.length === 0) {
    return [];
  }

  const player = getCurrentPlayer(state);
  const playerHorses = state.horses.filter((h) => h.playerId === player.id);
  const occupancy = buildTrackOccupancy(state);
  const moves: MoveOption[] = [];

  if (state.config.diceMode === 1) {
    const dieVal = state.remainingDice[0];
    const allowDeploy = dieVal === 1 || dieVal === 6;

    for (const horse of playerHorses) {
      const mv = evaluateHorseMove(state, player, horse, dieVal, [0], allowDeploy, occupancy);
      if (mv) moves.push(mv);
    }
    return moves;
  }

  // 2-Dice Mode
  if (state.remainingDice.length === 2) {
    const [d0, d1] = state.remainingDice;
    const canDeployPair = isTwoDiceDeployRoll(state.remainingDice);

    // Option A: Deploy from stable using both dice (when double or 1-6)
    if (canDeployPair) {
      for (const horse of playerHorses) {
        if (horse.location === 'stable') {
          const mv = evaluateHorseMove(state, player, horse, d0 + d1, [0, 1], true, occupancy);
          if (mv) moves.push(mv);
        }
      }
    }

    // Option B: Combined move (sum d0 + d1) using both dice [0, 1]
    const sum = d0 + d1;
    for (const horse of playerHorses) {
      if (horse.location !== 'stable') {
        const mv = evaluateHorseMove(state, player, horse, sum, [0, 1], false, occupancy);
        if (mv) moves.push(mv);
      }
    }

    // Option C: Split move using die [0]
    for (const horse of playerHorses) {
      if (horse.location !== 'stable') {
        const mv = evaluateHorseMove(state, player, horse, d0, [0], false, occupancy);
        if (mv) moves.push(mv);
      }
    }

    // Option D: Split move using die [1] (only if d1 !== d0 to avoid exact duplicates)
    if (d1 !== d0) {
      for (const horse of playerHorses) {
        if (horse.location !== 'stable') {
          const mv = evaluateHorseMove(state, player, horse, d1, [1], false, occupancy);
          if (mv) moves.push(mv);
        }
      }
    }

    return moves;
  }

  // 2-Dice Mode with 1 die remaining (after first split move)
  const lastDie = state.remainingDice[0];
  for (const horse of playerHorses) {
    if (horse.location !== 'stable') {
      const mv = evaluateHorseMove(state, player, horse, lastDie, [0], false, occupancy);
      if (mv) moves.push(mv);
    }
  }
  return moves;
}

/**
 * Checks if any player has filled staircase steps {3, 4, 5, 6} with all 4 horses.
 */
export function checkWinner(state: GameCoreState): number | null {
  for (const player of state.config.players) {
    const homeSteps = state.horses
      .filter((h) => h.playerId === player.id && h.location === 'home')
      .map((h) => h.homeStep)
      .sort((a, b) => a - b);
    if (
      homeSteps.length === 4 &&
      homeSteps[0] === 3 &&
      homeSteps[1] === 4 &&
      homeSteps[2] === 5 &&
      homeSteps[3] === 6
    ) {
      return player.id;
    }
  }
  return null;
}

export interface RollResult {
  nextState: GameCoreState;
  legalMoves: MoveOption[];
  autoSkipped: boolean;
  logText: string;
}

export function applyRoll(state: GameCoreState, dice: number[]): RollResult {
  const next = cloneState(state);
  const player = getCurrentPlayer(next);
  const bonus = isBonusRoll(next.config.diceMode, dice);

  next.dice = [...dice];
  next.remainingDice = [...dice];
  next.earnedBonusTurn = bonus;
  next.phase = 'awaiting-move';

  const st = next.stats[player.id];
  if (st) {
    st.rolls += 1;
    if (bonus) st.sixesOrDoubles += 1;
  }

  const legalMoves = getLegalMoves(next);
  const diceLabel = dice.length === 2 ? `[${dice[0]}-${dice[1]}]` : `[${dice[0]}]`;

  if (legalMoves.length === 0) {
    // No legal moves: auto-skip turn (even on bonus roll? In Ludo, if you roll 6/double and can't move at all,
    // pass turn so the game never stalls — or if 6 with all blocked, pass turn cleanly)
    next.remainingDice = [];
    next.earnedBonusTurn = false;
    next.phase = 'awaiting-roll';
    next.currentPlayerIndex = (next.currentPlayerIndex + 1) % next.config.players.length;
    next.turnNumber += 1;
    return {
      nextState: next,
      legalMoves: [],
      autoSkipped: true,
      logText: `${player.name} tung ${diceLabel} — Không có nước đi hợp lệ (mất lượt)`,
    };
  }

  return {
    nextState: next,
    legalMoves,
    autoSkipped: false,
    logText: `${player.name} tung ${diceLabel}`,
  };
}

export interface ApplyMoveResult {
  nextState: GameCoreState;
  kickedHorse: Horse | null;
  kickedPlayer: PlayerConfig | null;
  movedHorse: Horse;
  actionType: HistoryActionType;
  logText: string;
  turnEnded: boolean;
  bonusTurnGranted: boolean;
  remainingMoves: MoveOption[];
}

export function applyMove(state: GameCoreState, move: MoveOption): ApplyMoveResult {
  const next = cloneState(state);
  const player = getCurrentPlayer(next);
  const horse = next.horses.find((h) => h.id === move.horseId);
  if (!horse) {
    throw new Error(`Horse not found: ${move.horseId}`);
  }

  const oldProgress = horse.progress;
  const oldAbsTrack =
    horse.location === 'track' ? getAbsoluteTrackIndex(player.corner, oldProgress) : -1;
  const oldHomeStep = horse.homeStep;

  // Handle kicked opponent horse
  let kickedHorse: Horse | null = null;
  let kickedPlayer: PlayerConfig | null = null;
  if (move.kickedHorseId) {
    const victim = next.horses.find((h) => h.id === move.kickedHorseId);
    if (victim) {
      kickedHorse = { ...victim };
      kickedPlayer = getPlayerById(next, victim.playerId);
      victim.location = 'stable';
      victim.progress = -1;
      victim.homeStep = 0;

      if (next.stats[player.id]) next.stats[player.id].kicks += 1;
      if (next.stats[victim.playerId]) next.stats[victim.playerId].kicked += 1;
    }
  }

  // Update moving horse
  horse.location = move.targetLocation;
  horse.progress = move.targetProgress;
  horse.homeStep = move.targetHomeStep;

  // Consume used dice
  const usedSet = new Set(move.diceIndices);
  next.remainingDice = next.remainingDice.filter((_, idx) => !usedSet.has(idx));

  // Build descriptive Vietnamese move log
  const diceLabel =
    state.dice.length === 2 ? `[${state.dice[0]}-${state.dice[1]}]` : `[${state.dice[0]}]`;
  let actionType: HistoryActionType = 'move';
  let logText = '';

  if (move.kind === 'deploy') {
    actionType = kickedHorse ? 'kick' : 'deploy';
    logText = `${player.name} tung ${diceLabel} — Ra quân Ngựa #${horse.index}`;
    if (kickedHorse && kickedPlayer) {
      logText += ` (Đá Ngựa #${kickedHorse.index} của ${kickedPlayer.name}!)`;
    }
  } else if (move.kind === 'track-move') {
    const newAbsTrack = getAbsoluteTrackIndex(player.corner, horse.progress);
    actionType = kickedHorse ? 'kick' : 'move';
    logText = `${player.name} tung ${diceLabel} — Ngựa #${horse.index} đi ô ${oldAbsTrack + 1} → ${newAbsTrack + 1}`;
    if (kickedHorse && kickedPlayer) {
      logText += ` (Đá Ngựa #${kickedHorse.index} của ${kickedPlayer.name}!)`;
    }
  } else if (move.kind === 'enter-home') {
    actionType = 'home';
    logText = `${player.name} tung ${diceLabel} — Ngựa #${horse.index} lên chuồng bậc ${horse.homeStep}`;
  } else {
    actionType = 'home';
    logText = `${player.name} tung ${diceLabel} — Ngựa #${horse.index} leo chuồng bậc ${oldHomeStep} → ${horse.homeStep}`;
  }

  // Check victory
  const winnerId = checkWinner(next);
  if (winnerId !== null) {
    next.winnerId = winnerId;
    next.phase = 'finished';
    next.remainingDice = [];
    next.earnedBonusTurn = false;
    return {
      nextState: next,
      kickedHorse,
      kickedPlayer,
      movedHorse: { ...horse },
      actionType: 'win',
      logText: `${logText} — ${player.name} CHIẾN THẮNG!`,
      turnEnded: true,
      bonusTurnGranted: false,
      remainingMoves: [],
    };
  }

  // Check if there are remaining dice in 2-dice split mode
  let remainingMoves: MoveOption[] = [];
  if (next.remainingDice.length > 0) {
    remainingMoves = getLegalMoves(next);
    if (remainingMoves.length > 0) {
      return {
        nextState: next,
        kickedHorse,
        kickedPlayer,
        movedHorse: { ...horse },
        actionType,
        logText,
        turnEnded: false,
        bonusTurnGranted: false,
        remainingMoves,
      };
    }
    // Second split die has no legal moves -> conclude roll
    next.remainingDice = [];
  }

  // Roll completed: bonus turn or pass to next player
  if (next.earnedBonusTurn) {
    next.earnedBonusTurn = false;
    next.phase = 'awaiting-roll';
    next.turnNumber += 1;
    return {
      nextState: next,
      kickedHorse,
      kickedPlayer,
      movedHorse: { ...horse },
      actionType,
      logText: `${logText} · Thưởng lượt`,
      turnEnded: true,
      bonusTurnGranted: true,
      remainingMoves: [],
    };
  }

  next.phase = 'awaiting-roll';
  next.currentPlayerIndex = (next.currentPlayerIndex + 1) % next.config.players.length;
  next.turnNumber += 1;

  return {
    nextState: next,
    kickedHorse,
    kickedPlayer,
    movedHorse: { ...horse },
    actionType,
    logText,
    turnEnded: true,
    bonusTurnGranted: false,
    remainingMoves: [],
  };
}

/**
 * Returns Set of Horse IDs currently on the track that are threatened by an opponent
 * 1..6 tiles behind them (with no blocking horse in between and not protected by a Safe Star).
 */
export function getDangerousHorseIds(state: GameCoreState): Set<string> {
  const threatened = new Set<string>();
  const occupancy = buildTrackOccupancy(state);

  for (const target of state.horses) {
    if (target.location !== 'track') continue;
    const targetPlayer = getPlayerById(state, target.playerId);
    const targetAbs = getAbsoluteTrackIndex(targetPlayer.corner, target.progress);

    // Safe star sanctuary protects from kicking
    if (state.config.safeStars && SAFE_STAR_INDICES.has(targetAbs)) {
      continue;
    }

    for (const attacker of state.horses) {
      if (attacker.playerId === target.playerId || attacker.location !== 'track') continue;
      const attackerPlayer = getPlayerById(state, attacker.playerId);
      const attackerAbs = getAbsoluteTrackIndex(attackerPlayer.corner, attacker.progress);

      // Clockwise distance from attacker to target
      const dist = (targetAbs - attackerAbs + TRACK_LENGTH) % TRACK_LENGTH;
      if (dist < 1 || dist > 6) continue;

      // Attacker must not overshoot their own home gate to reach target
      if (attacker.progress + dist > TRACK_LENGTH - 1) continue;

      // No blocking horse in between
      if (isTrackPathClear(occupancy, attackerPlayer.corner, attacker.progress, dist)) {
        threatened.add(target.id);
        break;
      }
    }
  }

  return threatened;
}

/** Format timestamp HH:MM:SS */
export function formatTimeStamp(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export interface TimelineState {
  entries: HistoryEntry[];
  cursor: number;
}

export function createInitialTimeline(
  initialState: GameCoreState,
  timestamp: string = formatTimeStamp()
): TimelineState {
  const firstPlayer = getCurrentPlayer(initialState);
  const entry: HistoryEntry = {
    id: 0,
    turnNumber: 0,
    timestamp,
    playerId: firstPlayer.id,
    playerName: firstPlayer.name,
    playerColor: firstPlayer.color,
    dice: [],
    actionType: 'start',
    description: `Khởi tạo ván đấu (${initialState.config.players.length} bên · ${initialState.config.diceMode} xúc xắc)`,
    snapshot: cloneState(initialState),
  };
  return { entries: [entry], cursor: 0 };
}

export function pushTimelineEntry(
  timeline: TimelineState,
  payload: Omit<HistoryEntry, 'id' | 'snapshot'>,
  snapshot: GameCoreState
): TimelineState {
  const truncated = timeline.entries.slice(0, timeline.cursor + 1);
  const nextId = truncated.length > 0 ? truncated[truncated.length - 1].id + 1 : 0;
  const entry: HistoryEntry = {
    ...payload,
    id: nextId,
    snapshot: cloneState(snapshot),
  };
  return {
    entries: [...truncated, entry],
    cursor: truncated.length,
  };
}

export function undoTimeline(timeline: TimelineState): TimelineState {
  if (timeline.cursor <= 0) return timeline;
  return { ...timeline, cursor: timeline.cursor - 1 };
}

export function redoTimeline(timeline: TimelineState): TimelineState {
  if (timeline.cursor >= timeline.entries.length - 1) return timeline;
  return { ...timeline, cursor: timeline.cursor + 1 };
}

export function jumpTimeline(timeline: TimelineState, targetIndex: number): TimelineState {
  if (targetIndex < 0 || targetIndex >= timeline.entries.length) return timeline;
  return { ...timeline, cursor: targetIndex };
}
