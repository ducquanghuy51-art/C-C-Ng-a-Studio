import type { BoardPointRef, CornerSlot } from './types';

export interface GridCoord {
  col: number; // 0..14
  row: number; // 0..14
}

export interface Point2D {
  x: number;
  y: number;
}

export const BOARD_SIZE = 800;
export const BOARD_PADDING = 28;
export const INNER_SIZE = BOARD_SIZE - BOARD_PADDING * 2; // 744
export const GRID_DIM = 15;
export const CELL_SIZE = INNER_SIZE / GRID_DIM; // 49.6

/**
 * 56-cell clockwise Vietnamese Cờ Cá Ngựa outer perimeter track on a 15×15 grid.
 * Index 0 is Top-Left corner's spawn cell (0,6); index 55 is Top-Left's home gate (0,7).
 */
export const TRACK_COORDS: GridCoord[] = [
  // 0..6: Left arm top row heading right to inner corner (6,6)
  { col: 0, row: 6 },
  { col: 1, row: 6 },
  { col: 2, row: 6 },
  { col: 3, row: 6 },
  { col: 4, row: 6 },
  { col: 5, row: 6 },
  { col: 6, row: 6 },
  // 7..12: Top arm left col heading up
  { col: 6, row: 5 },
  { col: 6, row: 4 },
  { col: 6, row: 3 },
  { col: 6, row: 2 },
  { col: 6, row: 1 },
  { col: 6, row: 0 },
  // 13: Top arm center tip (Corner 1 Home Gate)
  { col: 7, row: 0 },
  // 14..20: Top arm right col heading down to inner corner (8,6) (14 = Corner 1 Spawn)
  { col: 8, row: 0 },
  { col: 8, row: 1 },
  { col: 8, row: 2 },
  { col: 8, row: 3 },
  { col: 8, row: 4 },
  { col: 8, row: 5 },
  { col: 8, row: 6 },
  // 21..26: Right arm top row heading right
  { col: 9, row: 6 },
  { col: 10, row: 6 },
  { col: 11, row: 6 },
  { col: 12, row: 6 },
  { col: 13, row: 6 },
  { col: 14, row: 6 },
  // 27: Right arm center tip (Corner 2 Home Gate)
  { col: 14, row: 7 },
  // 28..34: Right arm bottom row heading left to inner corner (8,8) (28 = Corner 2 Spawn)
  { col: 14, row: 8 },
  { col: 13, row: 8 },
  { col: 12, row: 8 },
  { col: 11, row: 8 },
  { col: 10, row: 8 },
  { col: 9, row: 8 },
  { col: 8, row: 8 },
  // 35..40: Bottom arm right col heading down
  { col: 8, row: 9 },
  { col: 8, row: 10 },
  { col: 8, row: 11 },
  { col: 8, row: 12 },
  { col: 8, row: 13 },
  { col: 8, row: 14 },
  // 41: Bottom arm center tip (Corner 3 Home Gate)
  { col: 7, row: 14 },
  // 42..48: Bottom arm left col heading up to inner corner (6,8) (42 = Corner 3 Spawn)
  { col: 6, row: 14 },
  { col: 6, row: 13 },
  { col: 6, row: 12 },
  { col: 6, row: 11 },
  { col: 6, row: 10 },
  { col: 6, row: 9 },
  { col: 6, row: 8 },
  // 49..54: Left arm bottom row heading left
  { col: 5, row: 8 },
  { col: 4, row: 8 },
  { col: 3, row: 8 },
  { col: 2, row: 8 },
  { col: 1, row: 8 },
  { col: 0, row: 8 },
  // 55: Left arm center tip (Corner 0 Home Gate)
  { col: 0, row: 7 },
];

export const TRACK_LENGTH = 56;

/** Start (spawn) absolute track index per corner */
export const CORNER_START_INDEX: Record<CornerSlot, number> = {
  0: 0,  // Top-Left spawns at (0,6)
  1: 14, // Top-Right spawns at (8,0)
  2: 28, // Bottom-Right spawns at (14,8)
  3: 42, // Bottom-Left spawns at (6,14)
};

/** Home gate absolute track index per corner (progress === 55) */
export const CORNER_HOME_GATE_INDEX: Record<CornerSlot, number> = {
  0: 55, // (0,7) -> enters Left staircase
  1: 13, // (7,0) -> enters Top staircase
  2: 27, // (14,7) -> enters Right staircase
  3: 41, // (7,14) -> enters Bottom staircase
};

/**
 * 4 symmetric sanctuary Star cells (mid-arm safe havens when Safe Stars rule is ON).
 * Located 9 steps past each start tile.
 */
export const SAFE_STAR_INDICES = new Set<number>([9, 23, 37, 51]);

/**
 * Home staircase coordinates for each corner, steps 1..6 (index 0 = step 1, index 5 = step 6).
 */
export const HOME_STAIRCASE_COORDS: Record<CornerSlot, GridCoord[]> = {
  // Corner 0 (Top-Left): Left staircase going right toward center (7,7)
  0: [
    { col: 1, row: 7 },
    { col: 2, row: 7 },
    { col: 3, row: 7 },
    { col: 4, row: 7 },
    { col: 5, row: 7 },
    { col: 6, row: 7 },
  ],
  // Corner 1 (Top-Right): Top staircase going down toward center (7,7)
  1: [
    { col: 7, row: 1 },
    { col: 7, row: 2 },
    { col: 7, row: 3 },
    { col: 7, row: 4 },
    { col: 7, row: 5 },
    { col: 7, row: 6 },
  ],
  // Corner 2 (Bottom-Right): Right staircase going left toward center (7,7)
  2: [
    { col: 13, row: 7 },
    { col: 12, row: 7 },
    { col: 11, row: 7 },
    { col: 10, row: 7 },
    { col: 9, row: 7 },
    { col: 8, row: 7 },
  ],
  // Corner 3 (Bottom-Left): Bottom staircase going up toward center (7,7)
  3: [
    { col: 7, row: 13 },
    { col: 7, row: 12 },
    { col: 7, row: 11 },
    { col: 7, row: 10 },
    { col: 7, row: 9 },
    { col: 7, row: 8 },
  ],
};

/** Corner stable bounding box in grid coordinates */
export const STABLE_BOUNDS: Record<CornerSlot, { col: number; row: number; size: number }> = {
  0: { col: 0, row: 0, size: 6 },
  1: { col: 9, row: 0, size: 6 },
  2: { col: 9, row: 9, size: 6 },
  3: { col: 0, row: 9, size: 6 },
};

/** 4 horse slot positions inside each 6×6 corner stable (in fractional grid coordinates) */
export const STABLE_SLOTS: Record<CornerSlot, Point2D[]> = {
  0: [
    { x: 1.9, y: 1.95 },
    { x: 4.1, y: 1.95 },
    { x: 1.9, y: 4.05 },
    { x: 4.1, y: 4.05 },
  ],
  1: [
    { x: 10.9, y: 1.95 },
    { x: 13.1, y: 1.95 },
    { x: 10.9, y: 4.05 },
    { x: 13.1, y: 4.05 },
  ],
  2: [
    { x: 10.9, y: 10.95 },
    { x: 13.1, y: 10.95 },
    { x: 10.9, y: 13.05 },
    { x: 13.1, y: 13.05 },
  ],
  3: [
    { x: 1.9, y: 10.95 },
    { x: 4.1, y: 10.95 },
    { x: 1.9, y: 13.05 },
    { x: 4.1, y: 13.05 },
  ],
};

export function gridToPixel(col: number, row: number): Point2D {
  return {
    x: BOARD_PADDING + (col + 0.5) * CELL_SIZE,
    y: BOARD_PADDING + (row + 0.5) * CELL_SIZE,
  };
}

export function gridFracToPixel(colFrac: number, rowFrac: number): Point2D {
  return {
    x: BOARD_PADDING + colFrac * CELL_SIZE,
    y: BOARD_PADDING + rowFrac * CELL_SIZE,
  };
}

export function getAbsoluteTrackIndex(corner: CornerSlot, progress: number): number {
  return (CORNER_START_INDEX[corner] + progress) % TRACK_LENGTH;
}

export function getTrackPixel(trackIndex: number): Point2D {
  const c = TRACK_COORDS[((trackIndex % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH];
  return gridToPixel(c.col, c.row);
}

export function getHomeStepPixel(corner: CornerSlot, homeStep: number): Point2D {
  const c = HOME_STAIRCASE_COORDS[corner][Math.max(0, Math.min(5, homeStep - 1))];
  return gridToPixel(c.col, c.row);
}

export function getStableSlotPixel(corner: CornerSlot, stableSlot: number): Point2D {
  const pt = STABLE_SLOTS[corner][Math.max(0, Math.min(3, stableSlot))];
  return gridFracToPixel(pt.x, pt.y);
}

export function resolveBoardPointRef(ref: BoardPointRef): Point2D {
  if (ref.kind === 'track' && ref.trackIndex !== undefined) {
    return getTrackPixel(ref.trackIndex);
  }
  if (ref.kind === 'home' && ref.corner !== undefined && ref.homeStep !== undefined) {
    return getHomeStepPixel(ref.corner, ref.homeStep);
  }
  if (ref.kind === 'stable' && ref.corner !== undefined && ref.stableSlot !== undefined) {
    return getStableSlotPixel(ref.corner, ref.stableSlot);
  }
  return gridToPixel(7, 7);
}
