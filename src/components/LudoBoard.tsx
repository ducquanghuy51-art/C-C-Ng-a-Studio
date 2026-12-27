import React, { useMemo, useState } from 'react';
import {
  BOARD_PADDING,
  BOARD_SIZE,
  CELL_SIZE,
  CORNER_HOME_GATE_INDEX,
  CORNER_START_INDEX,
  HOME_STAIRCASE_COORDS,
  INNER_SIZE,
  SAFE_STAR_INDICES,
  STABLE_BOUNDS,
  STABLE_SLOTS,
  TRACK_COORDS,
  getHomeStepPixel,
  getStableSlotPixel,
  getTrackPixel,
  gridFracToPixel,
  gridToPixel,
  resolveBoardPointRef,
  type Point2D,
} from '../game/boardGeometry';
import type {
  CelebrationEffect,
  CornerSlot,
  GameCoreState,
  KickEffect,
  MoveOption,
  PlayerConfig,
} from '../game/types';
import type { ClubId } from '../data/clubs';
import type { ThemeConfig } from '../themes/themes';
import { getPieceColorPalette } from '../utils/color';
import { BoardHorses3DLayer, type RenderedBoardHorseItem } from './BoardHorses3DLayer';
import { HorseHitTargetSvg, HorseSvg } from './HorseSvg';

export interface ActiveHopAnimation {
  horseId: string;
  x: number;
  y: number;
  hopLift: number;
}

export interface ActiveFlybackAnimation {
  horseId: string;
  color: string;
  clubId?: ClubId;
  horseNumber: number;
  playerName: string;
  x: number;
  y: number;
  hopLift: number;
  spinDeg: number;
}

export interface LudoBoardProps {
  state: GameCoreState;
  theme: ThemeConfig;
  legalMoves: MoveOption[];
  dangerHorseIds: Set<string>;
  showDangerAlert: boolean;
  hopAnim: ActiveHopAnimation | null;
  flybackAnim: ActiveFlybackAnimation | null;
  kickEffect: KickEffect | null;
  celebration: CelebrationEffect | null;
  isShaking: boolean;
  onSelectHorseMove: (horseId: string) => void;
  /** Optional filter for currently selected move option in 2-dice mode */
  filteredMoves: MoveOption[];
}

function getStarPolygonPoints(cx: number, cy: number, outerR: number, innerR: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push(`${(cx + Math.cos(angle) * r).toFixed(2)},${(cy + Math.sin(angle) * r).toFixed(2)}`);
  }
  return pts.join(' ');
}

function getGateArrowRotation(corner: CornerSlot): number {
  // Corner 0 (Left gate 0,7) points right (0deg)
  // Corner 1 (Top gate 7,0) points down (90deg)
  // Corner 2 (Right gate 14,7) points left (180deg)
  // Corner 3 (Bottom gate 7,14) points up (270deg)
  switch (corner) {
    case 0:
      return 0;
    case 1:
      return 90;
    case 2:
      return 180;
    case 3:
      return 270;
  }
}

export const LudoBoard: React.FC<LudoBoardProps> = ({
  state,
  theme,
  filteredMoves,
  dangerHorseIds,
  showDangerAlert,
  hopAnim,
  flybackAnim,
  kickEffect,
  celebration,
  isShaking,
  onSelectHorseMove,
}) => {
  const [hoveredHorseId, setHoveredHorseId] = useState<string | null>(null);
  const [svgFallback, setSvgFallback] = useState(false);

  const playerByCorner = useMemo(() => {
    const map = new Map<CornerSlot, PlayerConfig>();
    for (const p of state.config.players) {
      map.set(p.corner, p);
    }
    return map;
  }, [state.config.players]);

  const playerById = useMemo(() => {
    const map = new Map<number, PlayerConfig>();
    for (const p of state.config.players) {
      map.set(p.id, p);
    }
    return map;
  }, [state.config.players]);

  const selectableHorseIds = useMemo(
    () => new Set(filteredMoves.map((m) => m.horseId)),
    [filteredMoves]
  );

  // Target cell highlight when hovering a selectable horse
  const hoveredTarget = useMemo(() => {
    if (!hoveredHorseId) return null;
    const mv = filteredMoves.find((m) => m.horseId === hoveredHorseId);
    if (!mv) return null;
    const lastPt = mv.pathPoints[mv.pathPoints.length - 1];
    if (!lastPt) return null;
    return {
      point: resolveBoardPointRef(lastPt),
      isKick: mv.kickedHorseId !== null,
      isHome: mv.kind === 'enter-home' || mv.kind === 'climb-home',
    };
  }, [hoveredHorseId, filteredMoves]);

  // Compute rendered positions for all horses, sorting so hovered/animating/selectable render on top
  const renderedHorses = useMemo(() => {
    return state.horses
      .map((horse) => {
        const player = playerById.get(horse.playerId)!;
        let pos: Point2D;
        let hopLift = 0;

        if (hopAnim && hopAnim.horseId === horse.id) {
          pos = { x: hopAnim.x, y: hopAnim.y };
          hopLift = hopAnim.hopLift;
        } else if (horse.location === 'stable') {
          pos = getStableSlotPixel(player.corner, horse.stableSlot);
        } else if (horse.location === 'track') {
          const absIdx = (CORNER_START_INDEX[player.corner] + horse.progress) % 56;
          pos = getTrackPixel(absIdx);
        } else {
          pos = getHomeStepPixel(player.corner, horse.homeStep);
        }

        const isSelectable = selectableHorseIds.has(horse.id) && !hopAnim;
        const isDangerous =
          showDangerAlert && horse.location === 'track' && dangerHorseIds.has(horse.id);
        const zPriority =
          hopAnim?.horseId === horse.id
            ? 400
            : hoveredHorseId === horse.id
            ? 300
            : isSelectable
            ? 200
            : Math.round(pos.y);

        return {
          horse,
          player,
          pos,
          hopLift,
          isSelectable,
          isDangerous,
          zPriority,
        };
      })
      .sort((a, b) => a.zPriority - b.zPriority);
  }, [state.horses, playerById, hopAnim, selectableHorseIds, showDangerAlert, dangerHorseIds, hoveredHorseId]);

  const isBoardFieldDark = theme.id === 'cyberpunk-neon';
  const cellRadius = theme.id === 'pastel-minimalist' ? 7 : theme.id === 'cyberpunk-neon' ? 3 : 4;
  const centerPt = gridToPixel(7, 7);
  const kickPoint = kickEffect ? getTrackPixel(kickEffect.trackIndex) : null;

  // Precomputed confetti burst specks
  const confettiPieces = useMemo(() => {
    if (!celebration) return [];
    const count = celebration.intensity === 'win' ? 36 : 18;
    const palette = [celebration.color, '#FBBF24', '#F43F5E', '#38BDF8', '#10B981', '#F8FAFC'];
    return Array.from({ length: count }, (_, i) => {
      const angle = (Math.PI * 2 * i) / count + (i % 3) * 0.14;
      const dist = (celebration.intensity === 'win' ? 140 : 75) + (i % 5) * 26;
      return {
        key: `${celebration.id}-${i}`,
        tx: `${Math.cos(angle) * dist}px`,
        ty: `${Math.sin(angle) * dist}px`,
        rot: `${(i % 2 === 0 ? 1 : -1) * (180 + i * 27)}deg`,
        color: palette[i % palette.length],
        w: 6 + (i % 4) * 2,
        h: 4 + (i % 3) * 2,
      };
    });
  }, [celebration]);

  return (
    <div
      className={`relative w-full max-w-[740px] aspect-square mx-auto select-none ${
        isShaking ? 'animate-board-shake' : ''
      }`}
      data-testid="ludo-board-container"
    >
      <svg
        viewBox={`0 0 ${BOARD_SIZE} ${BOARD_SIZE}`}
        className="w-full h-full rounded-2xl block"
        style={{ boxShadow: theme.boardShadow }}
        role="img"
        aria-label="Bàn cờ Cờ Cá Ngựa 56 ô"
      >
        <defs>
          {/* Theme-specific surface textures */}
          {theme.id === 'royal-wood' && (
            <pattern id="wood-grain" width="120" height="24" patternUnits="userSpaceOnUse">
              <rect width="120" height="24" fill={theme.boardOuterBg} />
              <path
                d="M0 6 Q30 2 60 6 T120 6 M0 16 Q40 20 80 15 T120 17"
                stroke="rgba(255, 224, 178, 0.06)"
                strokeWidth="1.5"
                fill="none"
              />
              <path
                d="M0 11 Q45 8 90 12 T120 10"
                stroke="rgba(0, 0, 0, 0.16)"
                strokeWidth="1.2"
                fill="none"
              />
            </pattern>
          )}

          {theme.id === 'crystal-marble' && (
            <pattern id="marble-veins" width="220" height="220" patternUnits="userSpaceOnUse">
              <rect width="220" height="220" fill={theme.boardOuterBg} />
              <path
                d="M-10 40 C55 20, 110 85, 230 55 M10 170 C70 140, 150 195, 230 140"
                stroke="rgba(100, 116, 139, 0.12)"
                strokeWidth="2.2"
                fill="none"
              />
              <path
                d="M30 -10 C75 75, 135 120, 185 230"
                stroke="rgba(255, 255, 255, 0.45)"
                strokeWidth="1.8"
                fill="none"
              />
            </pattern>
          )}

          {theme.id === 'cyberpunk-neon' && (
            <>
              <pattern id="cyber-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                <rect width="32" height="32" fill={theme.boardOuterBg} />
                <path
                  d="M32 0 L0 0 0 32"
                  fill="none"
                  stroke="rgba(34, 211, 238, 0.08)"
                  strokeWidth="1"
                />
              </pattern>
              <filter id="neon-glow" x="-25%" y="-25%" width="150%" height="150%">
                <feGaussianBlur stdDeviation="2.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </>
          )}

          <radialGradient id="center-crown-grad" cx="40%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="55%" stopColor="#D99B2E" />
            <stop offset="100%" stopColor="#8A5A12" />
          </radialGradient>
        </defs>

        {/* Outer Framed Board Surface */}
        <rect
          x={0}
          y={0}
          width={BOARD_SIZE}
          height={BOARD_SIZE}
          rx={theme.id === 'pastel-minimalist' ? 28 : 20}
          fill={
            theme.id === 'royal-wood'
              ? 'url(#wood-grain)'
              : theme.id === 'crystal-marble'
              ? 'url(#marble-veins)'
              : theme.id === 'cyberpunk-neon'
              ? 'url(#cyber-grid)'
              : theme.boardOuterBg
          }
        />

        {/* Decorative Outer Bevel Frame */}
        <rect
          x={10}
          y={10}
          width={BOARD_SIZE - 20}
          height={BOARD_SIZE - 20}
          rx={theme.id === 'pastel-minimalist' ? 22 : 14}
          fill="none"
          stroke={theme.boardFrameStroke}
          strokeWidth={2}
          opacity={0.75}
          filter={theme.id === 'cyberpunk-neon' ? 'url(#neon-glow)' : undefined}
        />

        {/* Inner Playing Field Canvas */}
        <rect
          x={BOARD_PADDING - 4}
          y={BOARD_PADDING - 4}
          width={INNER_SIZE + 8}
          height={INNER_SIZE + 8}
          rx={10}
          fill={theme.boardInnerBg}
          stroke={theme.boardFrameStroke}
          strokeWidth={1.5}
        />

        {/* 4 Corner Stables */}
        {([0, 1, 2, 3] as CornerSlot[]).map((corner) => {
          const bounds = STABLE_BOUNDS[corner];
          const player = playerByCorner.get(corner);
          const x = BOARD_PADDING + bounds.col * CELL_SIZE;
          const y = BOARD_PADDING + bounds.row * CELL_SIZE;
          const w = bounds.size * CELL_SIZE;
          const h = bounds.size * CELL_SIZE;
          const isCurrentTurn =
            player && state.config.players[state.currentPlayerIndex]?.id === player.id;

          const pPalette = player ? getPieceColorPalette(player.color, isBoardFieldDark) : null;
          const slots = STABLE_SLOTS[corner];

          return (
            <g key={`stable-${corner}`}>
              {/* Outer Stable Frame */}
              <rect
                x={x + 4}
                y={y + 4}
                width={w - 8}
                height={h - 8}
                rx={theme.id === 'pastel-minimalist' ? 20 : 12}
                fill={pPalette ? pPalette.softTint : theme.stableBg}
                stroke={
                  isCurrentTurn
                    ? player!.color
                    : pPalette
                    ? player!.color
                    : theme.stableBorder
                }
                strokeWidth={isCurrentTurn ? 3.5 : 1.8}
                opacity={player ? 1 : 0.4}
              />

              {/* Active Turn Corner Aura */}
              {isCurrentTurn && (
                <rect
                  x={x + 1}
                  y={y + 1}
                  width={w - 2}
                  height={h - 2}
                  rx={theme.id === 'pastel-minimalist' ? 22 : 14}
                  fill="none"
                  stroke={player!.color}
                  strokeWidth={2}
                  opacity={0.55}
                />
              )}

              {/* Inner Sanctuary Pad */}
              <rect
                x={x + 22}
                y={y + 28}
                width={w - 44}
                height={h - 56}
                rx={theme.id === 'pastel-minimalist' ? 16 : 10}
                fill={theme.stableInnerBg}
                stroke={pPalette ? player!.color : theme.stableBorder}
                strokeWidth={1.2}
                strokeOpacity={0.55}
              />

              {/* Stable Corner Player Title */}
              {player ? (
                <g>
                  <text
                    x={x + w / 2}
                    y={y + 18.5}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={isBoardFieldDark ? '#F8FAFC' : '#1F150F'}
                    fontSize="12.5"
                    fontWeight="700"
                    style={{ fontFamily: 'var(--font-sans)' }}
                  >
                    {player.name} {player.type === 'ai' ? '· Máy' : ''}
                  </text>
                  <text
                    x={x + w / 2}
                    y={y + h - 15}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={isBoardFieldDark ? 'rgba(248,250,252,0.75)' : 'rgba(31,21,15,0.72)'}
                    fontSize="10.5"
                    fontWeight="700"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {isCurrentTurn ? 'ĐANG TỚI LƯỢT' : 'CHUỒNG NGỰA'}
                  </text>
                </g>
              ) : (
                <text
                  x={x + w / 2}
                  y={y + h / 2}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={theme.textMuted}
                  fontSize="12"
                  fontWeight="500"
                  opacity={0.65}
                >
                  Trống
                </text>
              )}

              {/* 4 Circular Horse Pedestals inside Stable */}
              {slots.map((slotPt, idx) => {
                const pt = gridFracToPixel(slotPt.x, slotPt.y);
                return (
                  <g key={`pedestal-${corner}-${idx}`}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={22}
                      fill={pPalette ? pPalette.cellTint : 'rgba(128,128,128,0.12)'}
                      stroke={pPalette ? player!.color : theme.stableBorder}
                      strokeWidth={1.5}
                      strokeOpacity={0.65}
                    />
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={16}
                      fill="none"
                      stroke={pPalette ? player!.color : theme.stableBorder}
                      strokeWidth={0.9}
                      strokeDasharray="3 3"
                      strokeOpacity={0.45}
                    />
                  </g>
                );
              })}
            </g>
          );
        })}

        {/* 56 Outer Perimeter Track Cells */}
        {TRACK_COORDS.map((coord, trackIdx) => {
          const x = BOARD_PADDING + coord.col * CELL_SIZE;
          const y = BOARD_PADDING + coord.row * CELL_SIZE;
          const cx = x + CELL_SIZE / 2;
          const cy = y + CELL_SIZE / 2;

          // Check if spawn cell or home gate of an active player
          let spawnPlayer: PlayerConfig | undefined;
          let gatePlayer: PlayerConfig | undefined;
          for (const p of state.config.players) {
            if (CORNER_START_INDEX[p.corner] === trackIdx) spawnPlayer = p;
            if (CORNER_HOME_GATE_INDEX[p.corner] === trackIdx) gatePlayer = p;
          }

          const isSafeStar = state.config.safeStars && SAFE_STAR_INDICES.has(trackIdx);
          const spawnPalette = spawnPlayer
            ? getPieceColorPalette(spawnPlayer.color, isBoardFieldDark)
            : null;
          const gatePalette = gatePlayer
            ? getPieceColorPalette(gatePlayer.color, isBoardFieldDark)
            : null;

          let fill = trackIdx % 2 === 0 ? theme.trackCellFill : theme.trackCellAltFill;
          if (spawnPlayer && spawnPalette) {
            fill = spawnPlayer.color;
          } else if (gatePlayer && gatePalette) {
            fill = gatePalette.cellTint;
          }

          return (
            <g key={`track-${trackIdx}`}>
              <rect
                x={x + 1.4}
                y={y + 1.4}
                width={CELL_SIZE - 2.8}
                height={CELL_SIZE - 2.8}
                rx={cellRadius}
                fill={fill}
                stroke={
                  spawnPlayer
                    ? spawnPalette!.stroke
                    : gatePlayer
                    ? gatePlayer.color
                    : theme.trackCellStroke
                }
                strokeWidth={spawnPlayer || gatePlayer ? 1.7 : 1}
              />

              {/* Subtle track step index on non-special cells */}
              {!spawnPlayer && !gatePlayer && !isSafeStar && (
                <text
                  x={x + CELL_SIZE - 5.5}
                  y={y + CELL_SIZE - 5.5}
                  textAnchor="end"
                  dominantBaseline="auto"
                  fill={theme.textMuted}
                  fontSize="7.5"
                  opacity={0.48}
                  style={{ fontFamily: 'var(--font-mono)', userSelect: 'none' }}
                >
                  {trackIdx + 1}
                </text>
              )}

              {/* Spawn Cell Marker (Start Circle + Crown Dot) */}
              {spawnPlayer && spawnPalette && (
                <g opacity={0.9}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={13}
                    fill="none"
                    stroke={spawnPalette.textOnColor}
                    strokeWidth={1.6}
                    strokeDasharray="3 2"
                  />
                  <text
                    x={cx}
                    y={cy + 0.5}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={spawnPalette.textOnColor}
                    fontSize="9"
                    fontWeight="800"
                    style={{ fontFamily: 'var(--font-sans)', userSelect: 'none' }}
                  >
                    RA
                  </text>
                </g>
              )}

              {/* Home Gate Directional Chevron pointing into Staircase */}
              {gatePlayer && (
                <g
                  transform={`translate(${cx}, ${cy}) rotate(${getGateArrowRotation(
                    gatePlayer.corner
                  )})`}
                >
                  <path
                    d="M -7 -7 L 3 0 L -7 7 M 0 -7 L 10 0 L 0 7"
                    fill="none"
                    stroke={gatePlayer.color}
                    strokeWidth={2.4}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              )}

              {/* Sanctuary Safe Star Emblem */}
              {isSafeStar && (
                <polygon
                  points={getStarPolygonPoints(cx, cy, 13.5, 5.8)}
                  fill={theme.starColor}
                  fillOpacity={0.22}
                  stroke={theme.starColor}
                  strokeWidth={1.6}
                  strokeLinejoin="round"
                />
              )}
            </g>
          );
        })}

        {/* 4 Home Staircases (Numbered 1 to 6 toward the center) */}
        {([0, 1, 2, 3] as CornerSlot[]).map((corner) => {
          const player = playerByCorner.get(corner);
          const steps = HOME_STAIRCASE_COORDS[corner];
          const pPalette = player ? getPieceColorPalette(player.color, isBoardFieldDark) : null;

          return (
            <g key={`staircase-${corner}`}>
              {steps.map((coord, idx) => {
                const stepNum = idx + 1;
                const x = BOARD_PADDING + coord.col * CELL_SIZE;
                const y = BOARD_PADDING + coord.row * CELL_SIZE;
                const cx = x + CELL_SIZE / 2;
                const cy = y + CELL_SIZE / 2;

                // Subtle brightness stepping up toward 6
                const isTargetSlot = stepNum >= 3; // Slots 3,4,5,6 are victory positions

                return (
                  <g key={`home-${corner}-${stepNum}`}>
                    <rect
                      x={x + 1.6}
                      y={y + 1.6}
                      width={CELL_SIZE - 3.2}
                      height={CELL_SIZE - 3.2}
                      rx={cellRadius}
                      fill={player ? player.color : theme.trackCellAltFill}
                      fillOpacity={player ? (isTargetSlot ? 0.94 : 0.68) : 0.45}
                      stroke={pPalette ? pPalette.stroke : theme.trackCellStroke}
                      strokeWidth={isTargetSlot && player ? 1.5 : 1}
                    />
                    <text
                      x={cx}
                      y={cy + 0.5}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill={pPalette ? pPalette.textOnColor : theme.textMuted}
                      fontSize="14.5"
                      fontWeight="700"
                      opacity={player ? 0.92 : 0.45}
                      style={{ fontFamily: 'var(--font-mono)', userSelect: 'none' }}
                    >
                      {stepNum}
                    </text>
                  </g>
                );
              })}
            </g>
          );
        })}

        {/* Center Royal Crown Medallion (7,7) */}
        <g transform={`translate(${centerPt.x}, ${centerPt.y})`}>
          <rect
            x={-CELL_SIZE / 2 + 1.5}
            y={-CELL_SIZE / 2 + 1.5}
            width={CELL_SIZE - 3}
            height={CELL_SIZE - 3}
            rx={8}
            fill={theme.centerBg}
            stroke={theme.centerStroke}
            strokeWidth={2}
          />
          <polygon
            points={getStarPolygonPoints(0, 0, 16, 7)}
            fill="url(#center-crown-grad)"
            stroke="#FFFBEB"
            strokeWidth={1}
          />
          <circle r={4.2} fill="#FFFBEB" opacity={0.9} />
        </g>

        {/* Hovered Move Destination Target Preview Beacon */}
        {hoveredTarget && (
          <g transform={`translate(${hoveredTarget.point.x}, ${hoveredTarget.point.y})`}>
            <circle
              r={21}
              fill={
                hoveredTarget.isKick
                  ? 'rgba(239, 68, 68, 0.28)'
                  : hoveredTarget.isHome
                  ? 'rgba(250, 204, 21, 0.30)'
                  : 'rgba(16, 185, 129, 0.25)'
              }
              stroke={
                hoveredTarget.isKick
                  ? '#EF4444'
                  : hoveredTarget.isHome
                  ? '#FACC15'
                  : '#10B981'
              }
              strokeWidth={2.5}
              strokeDasharray="4 3"
            />
            {hoveredTarget.isKick && (
              <path
                d="M -7 -7 L 7 7 M 7 -7 L -7 7"
                stroke="#EF4444"
                strokeWidth={2.6}
                strokeLinecap="round"
              />
            )}
          </g>
        )}

        {/* Shockwave & Spark Burst on Kick */}
        {kickEffect && kickPoint && (
          <g transform={`translate(${kickPoint.x}, ${kickPoint.y})`} style={{ pointerEvents: 'none' }}>
            <circle
              r={22}
              fill="none"
              stroke={kickEffect.attackerColor}
              strokeWidth={5}
              className="animate-shockwave"
            />
            <circle
              r={16}
              fill="rgba(251, 191, 36, 0.35)"
              stroke="#FBBF24"
              strokeWidth={3}
              className="animate-shockwave"
            />
            {Array.from({ length: 12 }).map((_, i) => {
              const ang = (Math.PI * 2 * i) / 12;
              const x1 = Math.cos(ang) * 10;
              const y1 = Math.sin(ang) * 10;
              const x2 = Math.cos(ang) * 34;
              const y2 = Math.sin(ang) * 34;
              return (
                <line
                  key={`spark-${kickEffect.id}-${i}`}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={i % 2 === 0 ? '#FDE047' : '#FB7185'}
                  strokeWidth={3}
                  strokeLinecap="round"
                  className="animate-shockwave"
                />
              );
            })}
          </g>
        )}

        {/* Interactive SVG Hit Targets & Ground Selection/Danger Rings (1:1 beneath 3D WebGL Horses) */}
        {renderedHorses.map(({ horse, player, pos, isSelectable, isDangerous }) => {
          if (flybackAnim && flybackAnim.horseId === horse.id) {
            return null;
          }
          if (svgFallback) {
            return <HorseSvg key={horse.id} id={horse.id} horseNumber={horse.index}
              color={player.color} clubId={player.clubId} x={pos.x} y={pos.y}
              isBoardDark={theme.isDark} isSelectable={isSelectable} isDangerous={isDangerous}
              playerName={player.name} onSelect={() => onSelectHorseMove(horse.id)} />;
          }
          return (
            <HorseHitTargetSvg
              key={horse.id}
              horseNumber={horse.index}
              x={pos.x}
              y={pos.y}
              isSelectable={isSelectable}
              isDangerous={isDangerous}
              playerName={player.name}
              onSelect={() => {
                setHoveredHorseId(null);
                onSelectHorseMove(horse.id);
              }}
              onHoverStart={() => isSelectable && setHoveredHorseId(horse.id)}
              onHoverEnd={() => setHoveredHorseId((prev) => (prev === horse.id ? null : prev))}
            />
          );
        })}
      </svg>

      {/* Synchronized Three.js WebGL PBR 3D Sculptural Warhorses Layer */}
      {!svgFallback && <BoardHorses3DLayer
        horses={renderedHorses.map<RenderedBoardHorseItem>((item) => ({
          horse: item.horse,
          player: item.player,
          pos: item.pos,
          hopLift: item.hopLift,
          isSelectable: item.isSelectable,
          isHovered: hoveredHorseId === item.horse.id,
          isDangerous: item.isDangerous,
        }))}
        flybackAnim={flybackAnim}
        themeId={theme.id}
        onUnavailable={() => setSvgFallback(true)}
      />}

      {/* Knockout Dramatic Floating Banner */}
      {kickEffect && (
        <div
          key={`banner-${kickEffect.id}`}
          className="pointer-events-none absolute left-1/2 top-1/2 z-30 animate-knockout-banner"
          role="status"
          aria-live="assertive"
        >
          <div
            className="px-6 py-3 rounded-xl text-center border-2 shadow-2xl whitespace-nowrap"
            style={{
              backgroundColor: 'rgba(20, 12, 14, 0.92)',
              borderColor: '#F59E0B',
              boxShadow: '0 14px 36px rgba(220, 38, 38, 0.48)',
            }}
          >
            <div className="font-display text-2xl sm:text-3xl font-extrabold tracking-wide text-amber-300">
              ĐÁ QUÂN! (KNOCKOUT!)
            </div>
            <div className="text-xs sm:text-sm font-medium text-rose-100 mt-0.5">
              {kickEffect.attackerName} đá {kickEffect.victimHorseLabel} của {kickEffect.victimName} về chuồng
            </div>
          </div>
        </div>
      )}

      {/* Confetti Burst Overlay on Home Climb / Victory */}
      {celebration && confettiPieces.length > 0 && (
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl z-20"
          aria-hidden="true"
        >
          {confettiPieces.map((c) => (
            <span
              key={c.key}
              className="absolute block rounded-xs animate-confetti"
              style={
                {
                  left: `${(celebration.x / BOARD_SIZE) * 100}%`,
                  top: `${(celebration.y / BOARD_SIZE) * 100}%`,
                  width: `${c.w}px`,
                  height: `${c.h}px`,
                  backgroundColor: c.color,
                  '--tx': c.tx,
                  '--ty': c.ty,
                  '--rot': c.rot,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}
    </div>
  );
};
