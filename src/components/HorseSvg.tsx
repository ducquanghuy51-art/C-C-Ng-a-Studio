import React, { useEffect, useMemo, useState } from 'react';
import type { ClubId } from '../data/clubs';
import type { ThemeId } from '../themes/themes';
import { getPieceColorPalette } from '../utils/color';
import { isClubCrestImageReady, subscribeClubCrestLoaded } from '../utils/horse3dModel';
import { renderHorse3DSnapshot } from '../utils/horse3dSnapshot';
import { ClubCrestArtwork } from './ClubCrestSvg';

export interface HorseSvgProps {
  id: string;
  color: string;
  clubId?: ClubId;
  horseNumber: number;
  x: number;
  y: number;
  size?: number;
  isBoardDark: boolean;
  isSelectable?: boolean;
  isHovered?: boolean;
  isDangerous?: boolean;
  hopLift?: number; // 0..1 parabolic hop elevation
  spinDeg?: number; // optional rotation when kicked flying back
  playerName: string;
  onSelect?: () => void;
  onHoverStart?: () => void;
  onHoverEnd?: () => void;
}

/**
 * Sculpted 3D-shaded SVG Vietnamese Cờ Cá Ngựa piece.
 * When `clubId` is selected (e.g. Man Utd, Real Madrid, Barcelona, Atlético, PSG...),
 * the horse proudly wears the European club crest emblem crowning its head ("ngựa đội logo")
 * while keeping its crisp sculpted team-colored body and pedestal number medallion.
 */
export const HorseSvg: React.FC<HorseSvgProps> = ({
  id,
  color,
  clubId,
  horseNumber,
  x,
  y,
  size = 44,
  isBoardDark,
  isSelectable = false,
  isHovered = false,
  isDangerous = false,
  hopLift = 0,
  spinDeg = 0,
  playerName,
  onSelect,
  onHoverStart,
  onHoverEnd,
}) => {
  const palette = getPieceColorPalette(color, isBoardDark);
  const gradId = `horse-grad-${id}`;
  const baseGradId = `horse-base-${id}`;
  const scale = size / 44;
  const hasClub = Boolean(clubId && clubId !== 'none');

  // Parabolic vertical hop lift + subtle hover lift
  const liftY = hopLift * 18 + (isHovered && isSelectable ? 3.5 : 0);
  const shadowScale = Math.max(0.55, 1 - hopLift * 0.35);
  const shadowOpacity = Math.max(0.18, 0.42 - hopLift * 0.2);

  const handleKeyDown = (e: React.KeyboardEvent<SVGGElement>) => {
    if (isSelectable && onSelect && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      onSelect();
    }
  };

  return (
    <g
      transform={`translate(${x}, ${y})`}
      role={isSelectable ? 'button' : undefined}
      tabIndex={isSelectable ? 0 : undefined}
      aria-label={
        isSelectable
          ? `Chọn Ngựa #${horseNumber} của ${playerName}`
          : `Ngựa #${horseNumber} của ${playerName}`
      }
      onClick={isSelectable ? onSelect : undefined}
      onKeyDown={handleKeyDown}
      onMouseEnter={onHoverStart}
      onMouseLeave={onHoverEnd}
      style={{
        cursor: isSelectable ? 'pointer' : 'default',
        outline: 'none',
      }}
    >
      <defs>
        <linearGradient id={gradId} x1="15%" y1="5%" x2="88%" y2="92%">
          <stop offset="0%" stopColor={palette.highlight} />
          <stop offset="48%" stopColor={palette.base} />
          <stop offset="100%" stopColor={palette.shadow} />
        </linearGradient>
        <linearGradient id={baseGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={palette.highlight} />
          <stop offset="55%" stopColor={palette.base} />
          <stop offset="100%" stopColor={palette.shadow} />
        </linearGradient>
      </defs>

      {/* Selectable outer glowing pulse ring */}
      {isSelectable && (
        <g>
          <circle
            r={23 * scale}
            fill="none"
            stroke="#FBBF24"
            strokeWidth={3}
            className="animate-selectable-ring"
          />
          <circle
            r={20.5 * scale}
            fill="rgba(251, 191, 36, 0.18)"
            stroke="#FEF08A"
            strokeWidth={1.5}
          />
        </g>
      )}

      {/* Danger Alert pulsing crimson ring when threatened 1-6 tiles behind */}
      {isDangerous && !isSelectable && (
        <circle
          r={22 * scale}
          fill="none"
          stroke="#EF4444"
          strokeWidth={2.5}
          strokeDasharray="5 3"
          className="animate-danger-ring"
        />
      )}

      {/* Ground elliptical drop shadow */}
      <ellipse
        cx={0}
        cy={15 * scale}
        rx={14.5 * scale * shadowScale}
        ry={5.6 * scale * shadowScale}
        fill="#000000"
        opacity={shadowOpacity}
      />

      {/* Sculpted piece body (lifted vertically during hop) */}
      <g
        transform={`translate(0, ${-liftY}) rotate(${spinDeg}) scale(${
          scale * (isHovered && isSelectable ? 1.09 : 1)
        })`}
      >
        {/* Pedestal Base (3D rim) */}
        <ellipse
          cx={0}
          cy={13.4}
          rx={14.5}
          ry={5.6}
          fill={palette.shadow}
          stroke={palette.stroke}
          strokeWidth={1.7}
        />
        <ellipse
          cx={0}
          cy={11.2}
          rx={13.2}
          ry={4.6}
          fill={`url(#${baseGradId})`}
          stroke={palette.stroke}
          strokeWidth={1.35}
        />

        {/* Horse / Knight Sculpted Silhouette (slightly tucked when crowned by club emblem) */}
        <g transform={hasClub ? 'translate(0, 2.2) scale(0.92)' : 'translate(0, 0.5)'}>
          <path
            d="M -9.2 9.5
               C -9.2 4.2, -7.8 -1.2, -5.8 -6.4
               C -7.6 -8.0, -7.2 -12.6, -4.4 -15.4
               L -5.8 -19.2
               L -1.2 -17.0
               C 2.2 -18.2, 6.2 -16.8, 8.6 -13.6
               C 11.4 -10.2, 12.6 -6.8, 10.6 -4.6
               C 8.8 -2.8, 5.4 -3.6, 3.6 -5.4
               C 3.2 -2.6, 5.2 0.2, 6.8 3.2
               C 8.2 5.8, 9.2 7.8, 9.2 9.5
               Z"
            fill={`url(#${gradId})`}
            stroke={palette.stroke}
            strokeWidth={1.8}
            strokeLinejoin="round"
          />

          {/* Crest Mane Highlight Ridge */}
          <path
            d="M -4.2 -14.2 C -6.0 -10.4, -5.8 -5.4, -4.4 0.8 C -3.8 3.6, -3.5 6.0, -4.0 8.2"
            fill="none"
            stroke={palette.innerDetail}
            strokeWidth={1.5}
            strokeLinecap="round"
          />

          {/* Sculpted Specular Eye & Bridle Detail (shown clearly on classic horse) */}
          {!hasClub && (
            <>
              <circle cx={4.0} cy={-11.4} r={1.35} fill={palette.textOnColor} opacity={0.92} />
              <path
                d="M 5.4 -7.4 Q 7.8 -6.6 9.2 -7.2"
                fill="none"
                stroke={palette.innerDetail}
                strokeWidth={1.1}
                strokeLinecap="round"
              />
            </>
          )}
        </g>

        {/* European Football Club Crest worn proudly atop the horse's head ("ngựa đội logo") */}
        {hasClub && clubId && (
          <g transform="translate(0, -11.5)">
            {/* Subtle contact shadow onto horse crown */}
            <ellipse cx={0} cy={9.4} rx={7.2} ry={2.4} fill="rgba(0,0,0,0.34)" />
            {/* Gleaming Metallic Halo Rim Backing */}
            <circle
              r={10.8}
              fill={isBoardDark ? '#0F172A' : '#FFFFFF'}
              stroke={palette.stroke}
              strokeWidth={1.2}
            />
            <g transform="scale(0.64)">
              <ClubCrestArtwork clubId={clubId} uid={id} />
            </g>
          </g>
        )}

        {/* Pedestal Number Medallion */}
        <circle
          cx={0}
          cy={hasClub ? 6.8 : 5.2}
          r={hasClub ? 4.9 : 5.3}
          fill={palette.shadow}
          stroke={palette.innerDetail}
          strokeWidth={0.95}
        />
        <text
          x={0}
          y={hasClub ? 7.1 : 5.6}
          textAnchor="middle"
          dominantBaseline="central"
          fill={palette.textOnColor}
          fontSize={hasClub ? '8' : '8.5'}
          fontWeight="700"
          style={{ fontFamily: 'var(--font-mono)', pointerEvents: 'none', userSelect: 'none' }}
        >
          {horseNumber}
        </text>
      </g>

      {/* Compact Danger Warning Badge at top-right */}
      {isDangerous && (
        <g transform={`translate(${15 * scale}, ${-17 * scale})`}>
          <circle r={7.5} fill="#DC2626" stroke="#FFFFFF" strokeWidth={1.6} />
          <text
            x={0}
            y={0.5}
            textAnchor="middle"
            dominantBaseline="central"
            fill="#FFFFFF"
            fontSize="9.5"
            fontWeight="800"
            style={{ pointerEvents: 'none', userSelect: 'none' }}
          >
            !
          </text>
        </g>
      )}

      {/* Generous invisible hit area for effortless clicking/tapping */}
      {isSelectable && <circle r={24 * scale} fill="transparent" />}
    </g>
  );
};

/**
 * Lightweight interactive SVG hitbox & ground-ring overlay aligned 1:1 beneath the
 * transparent Three.js 3D horse layer so mouse clicks, hover destination previews,
 * keyboard Tab/Enter, and screen-reader labels work with zero latency.
 */
export const HorseHitTargetSvg: React.FC<{
  horseNumber: number;
  x: number;
  y: number;
  isSelectable?: boolean;
  isDangerous?: boolean;
  playerName: string;
  onSelect?: () => void;
  onHoverStart?: () => void;
  onHoverEnd?: () => void;
}> = ({
  horseNumber,
  x,
  y,
  isSelectable = false,
  isDangerous = false,
  playerName,
  onSelect,
  onHoverStart,
  onHoverEnd,
}) => {
  const handleKeyDown = (e: React.KeyboardEvent<SVGGElement>) => {
    if (isSelectable && onSelect && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      onSelect();
    }
  };

  return (
    <g
      transform={`translate(${x}, ${y})`}
      role={isSelectable ? 'button' : undefined}
      tabIndex={isSelectable ? 0 : undefined}
      aria-label={
        isSelectable
          ? `Chọn Ngựa #${horseNumber} của ${playerName}`
          : `Ngựa #${horseNumber} của ${playerName}`
      }
      onClick={isSelectable ? onSelect : undefined}
      onKeyDown={handleKeyDown}
      onMouseEnter={onHoverStart}
      onMouseLeave={onHoverEnd}
      style={{
        cursor: isSelectable ? 'pointer' : 'default',
        outline: 'none',
      }}
    >
      {isSelectable && (
        <circle
          cy={2}
          r={23}
          fill="rgba(251, 191, 36, 0.14)"
          stroke="#FBBF24"
          strokeWidth={2.6}
          className="animate-selectable-ring"
        />
      )}

      {isDangerous && !isSelectable && (
        <circle
          cy={2}
          r={22}
          fill="rgba(239, 68, 68, 0.08)"
          stroke="#EF4444"
          strokeWidth={2.2}
          strokeDasharray="5 3"
          className="animate-danger-ring"
        />
      )}

      {/* Generous invisible hit area covering both pedestal and upright 3D horse crown */}
      <ellipse cx={0} cy={-8} rx={22} ry={28} fill="transparent" />
    </g>
  );
};

/** Small standalone 3D Studio-Rendered Horse Preview used in setup, scoreboard & modals */
export const MiniHorsePreview: React.FC<{
  color: string;
  clubId?: ClubId;
  isDark?: boolean;
  themeId?: ThemeId;
  size?: number;
  number?: number;
}> = ({ color, clubId, isDark = false, themeId, size = 38, number = 1 }) => {
  const effectiveTheme: ThemeId = themeId ?? (isDark ? 'cyberpunk-neon' : 'royal-wood');
  const [crestRev, setCrestRev] = useState(0);

  useEffect(() => {
    if (!clubId || clubId === 'none' || isClubCrestImageReady(clubId)) return;
    return subscribeClubCrestLoaded((loadedId) => {
      if (loadedId === clubId) {
        setCrestRev((v) => v + 1);
      }
    });
  }, [clubId]);

  const snapshotUrl = useMemo(
    () =>
      typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches ? null : renderHorse3DSnapshot({
        color,
        clubId: clubId ?? 'none',
        number,
        themeId: effectiveTheme,
      }),
    [color, clubId, number, effectiveTheme, crestRev]
  );

  if (snapshotUrl) {
    return (
      <img
        src={snapshotUrl}
        width={size}
        height={size}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="shrink-0 object-contain select-none drop-shadow-sm"
        data-testid="horse-3d-preview"
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="-24 -27 48 48"
      aria-hidden="true"
      className="shrink-0 overflow-visible"
    >
      <HorseSvg
        id={`preview-${color.replace('#', '')}-${clubId ?? 'none'}-${number}`}
        color={color}
        clubId={clubId}
        horseNumber={number}
        x={0}
        y={1}
        size={40}
        isBoardDark={isDark}
        playerName=""
      />
    </svg>
  );
};
