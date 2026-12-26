import React from 'react';
import { CLUB_MAP, getClubLogoUrl, type ClubId } from '../data/clubs';

export interface ClubCrestContentProps {
  clubId: ClubId;
  uid: string;
}

const DARK_INK_CLUBS = new Set<ClubId>(['juventus', 'tottenham']);

/**
 * SVG-embedded official European football club crest inside [-16..16, -16..16] box
 * (used cleanly inside SVG fallback pieces when WebGL is unavailable).
 */
export const ClubCrestArtwork: React.FC<ClubCrestContentProps> = ({ clubId }) => {
  const logoUrl = getClubLogoUrl(clubId);
  if (!logoUrl) return null;

  return (
    <g>
      <circle r={15.2} fill="#FFFFFF" stroke="#E2E8F0" strokeWidth={1.2} />
      <image
        href={logoUrl}
        x={-12.6}
        y={-12.6}
        width={25.2}
        height={25.2}
        preserveAspectRatio="xMidYMid meet"
      />
    </g>
  );
};

/** Official Football Club Crest Icon for SetupScreen, Club Picker & Scoreboard */
export const ClubCrestIcon: React.FC<{
  clubId: ClubId;
  size?: number;
  uid?: string;
}> = ({ clubId, size = 28 }) => {
  const logoUrl = getClubLogoUrl(clubId);
  if (!logoUrl) {
    return (
      <svg width={size} height={size} viewBox="-18 -18 36 36" aria-hidden="true" className="shrink-0">
        <circle
          r={14.5}
          fill="rgba(148,163,184,0.18)"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeDasharray="3 2"
        />
        <path
          d="M -4.5 7 C -4.5 2.5, -3.5 -2, -1.5 -5.5 L -2.5 -8.5 L 1 -7 C 4.5 -7.5, 7 -4.5, 5.5 -1.5 C 4 0, 2 -0.5, 1 -1.5 C 1 1, 3.5 3.5, 5 7 Z"
          fill="currentColor"
        />
      </svg>
    );
  }

  const club = CLUB_MAP[clubId];
  const needsLightPill = DARK_INK_CLUBS.has(clubId);

  if (needsLightPill) {
    return (
      <span
        className="inline-flex items-center justify-center rounded-full bg-white/95 shrink-0 p-[2px]"
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        <img
          src={logoUrl}
          alt={club?.name ?? clubId}
          width={size - 4}
          height={size - 4}
          draggable={false}
          className="w-full h-full object-contain select-none"
          data-testid={`club-crest-img-${clubId}`}
        />
      </span>
    );
  }

  return (
    <img
      src={logoUrl}
      alt={club?.name ?? clubId}
      width={size}
      height={size}
      draggable={false}
      aria-hidden="true"
      className="shrink-0 object-contain select-none drop-shadow-xs"
      data-testid={`club-crest-img-${clubId}`}
    />
  );
};
