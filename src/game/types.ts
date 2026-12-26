import type { ThemeId } from '../themes/themes';
import type { ClubId } from '../data/clubs';

export type PlayerControlType = 'human' | 'ai';
export type DiceMode = 1 | 2;
export type CornerSlot = 0 | 1 | 2 | 3; // 0: Top-Left, 1: Top-Right, 2: Bottom-Right, 3: Bottom-Left

export interface PlayerConfig {
  id: number; // 0..3 index in active players array
  corner: CornerSlot;
  name: string;
  color: string;
  type: PlayerControlType;
  clubId?: ClubId;
}

export interface GameConfig {
  players: PlayerConfig[];
  diceMode: DiceMode;
  safeStars: boolean;
  dangerAlert: boolean;
  theme: ThemeId;
}

export type HorseLocation = 'stable' | 'track' | 'home';

export interface Horse {
  id: string; // e.g., "p0-h1"
  playerId: number;
  index: number; // 1..4 (display number)
  location: HorseLocation;
  /** 0..55 relative progress from player's start cell when location === 'track' */
  progress: number;
  /** 1..6 staircase step when location === 'home' */
  homeStep: number;
  /** 0..3 slot inside stable */
  stableSlot: number;
}

export type TurnPhase = 'awaiting-roll' | 'awaiting-move' | 'finished';

export type MoveKind = 'deploy' | 'track-move' | 'enter-home' | 'climb-home';

export interface MoveOption {
  id: string;
  horseId: string;
  kind: MoveKind;
  /** Which indices of remainingDice this move consumes (e.g., [0], [1], or [0, 1]) */
  diceIndices: number[];
  /** Total step count / value used */
  steps: number;
  /** Resulting location */
  targetLocation: HorseLocation;
  targetProgress: number;
  targetHomeStep: number;
  /** Horse ID of opponent kicked by this move, if any */
  kickedHorseId: string | null;
  /** Sequence of board coordinates for hop animation */
  pathPoints: BoardPointRef[];
}

export interface BoardPointRef {
  kind: 'stable' | 'track' | 'home';
  corner?: CornerSlot;
  stableSlot?: number;
  trackIndex?: number;
  homeStep?: number;
}

export interface PlayerStats {
  kicks: number;
  kicked: number;
  rolls: number;
  sixesOrDoubles: number;
}

export interface GameCoreState {
  config: GameConfig;
  horses: Horse[];
  currentPlayerIndex: number; // index into config.players
  phase: TurnPhase;
  /** Dice values rolled on the current roll (length 1 or 2) */
  dice: number[];
  /** Which dice values are still unused in the current roll */
  remainingDice: number[];
  /** Whether current player earned a bonus roll after completing this roll's moves */
  earnedBonusTurn: boolean;
  /** Winner playerId (index in config.players) or null */
  winnerId: number | null;
  turnNumber: number;
  stats: Record<number, PlayerStats>;
}

export type HistoryActionType = 'start' | 'deploy' | 'move' | 'kick' | 'home' | 'skip' | 'win';

export interface HistoryEntry {
  id: number;
  turnNumber: number;
  timestamp: string;
  playerId: number | null;
  playerName: string;
  playerColor: string;
  dice: number[];
  actionType: HistoryActionType;
  description: string;
  snapshot: GameCoreState;
}

export interface KickEffect {
  id: number;
  trackIndex: number;
  attackerColor: string;
  victimColor: string;
  attackerName: string;
  victimName: string;
  victimHorseLabel: string;
}

export interface CelebrationEffect {
  id: number;
  x: number;
  y: number;
  color: string;
  intensity: 'home' | 'win';
}
