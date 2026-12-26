import React, { useState } from 'react';
import { X, Shield } from 'lucide-react';
import {
  FOOTBALL_CLUBS,
  type ClubId,
  type ClubLeague,
  type FootballClub,
} from '../data/clubs';
import type { ThemeConfig } from '../themes/themes';
import { ClubCrestIcon } from './ClubCrestSvg';

export interface ClubPickerPopoverProps {
  playerName: string;
  selectedClubId?: ClubId;
  theme: ThemeConfig;
  onSelectClub: (club: FootballClub) => void;
  onClose: () => void;
}

const LEAGUE_TABS: { id: ClubLeague; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'premier-league', label: 'Ngoại Hạng Anh' },
  { id: 'la-liga', label: 'La Liga' },
  { id: 'europe', label: 'Châu Âu' },
];

export const ClubPickerPopover: React.FC<ClubPickerPopoverProps> = ({
  playerName,
  selectedClubId = 'none',
  theme,
  onSelectClub,
  onClose,
}) => {
  const [leagueFilter, setLeagueFilter] = useState<ClubLeague>('all');

  const visibleClubs = FOOTBALL_CLUBS.filter((club) => {
    if (leagueFilter === 'all') return true;
    return club.league === 'classic' || club.league === leagueFilter;
  });

  return (
    <div
      className="mt-2.5 p-3.5 rounded-xl border shadow-xl space-y-3"
      style={{
        backgroundColor: theme.panelBg,
        borderColor: theme.panelBorder,
        color: theme.textPrimary,
      }}
      role="region"
      aria-label={`Chọn logo câu lạc bộ cho ${playerName}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold">
          <Shield className="w-3.5 h-3.5" style={{ color: theme.accent }} />
          <span>Chọn Logo Đội Bóng · {playerName}</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-md opacity-70 hover:opacity-100 transition-opacity cursor-pointer"
          aria-label="Đóng bảng chọn câu lạc bộ"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* League Filter Tabs */}
      <div
        className="flex flex-wrap items-center gap-1 p-1 rounded-lg border"
        style={{
          backgroundColor: theme.panelBgSubtle,
          borderColor: theme.panelBorder,
        }}
        role="tablist"
        aria-label="Lọc theo giải đấu"
      >
        {LEAGUE_TABS.map((tab) => {
          const active = leagueFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setLeagueFilter(tab.id)}
              className="px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: active ? theme.accent : 'transparent',
                color: active ? theme.accentText : theme.textSecondary,
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Club Emblem Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 max-h-[216px] overflow-y-auto studio-scroll pr-0.5">
        {visibleClubs.map((club) => {
          const isSelected = selectedClubId === club.id;
          return (
            <button
              key={club.id}
              type="button"
              onClick={() => {
                onSelectClub(club);
                onClose();
              }}
              aria-pressed={isSelected}
              className="flex items-center gap-2 px-2 py-2 rounded-lg border text-left transition-all cursor-pointer"
              style={{
                backgroundColor: isSelected
                  ? theme.panelBgSubtle
                  : 'transparent',
                borderColor: isSelected ? theme.accent : theme.panelBorder,
                boxShadow: isSelected ? `0 0 0 1px ${theme.accent}` : 'none',
              }}
            >
              <ClubCrestIcon
                clubId={club.id}
                size={26}
                uid={`pick-${club.id}`}
              />
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-bold truncate">
                  {club.shortName}
                </div>
                <div
                  className="text-[10px] truncate"
                  style={{ color: theme.textMuted }}
                >
                  {club.leagueLabel}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
