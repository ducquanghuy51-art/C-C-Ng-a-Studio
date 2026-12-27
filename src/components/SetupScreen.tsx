import React, { useMemo, useState } from 'react';
import {
  Bot,
  User,
  Palette,
  Play,
  ShieldAlert,
  Star,
  AlertTriangle,
  Dices,
  Shield,
} from 'lucide-react';
import { CLUB_MAP, type FootballClub } from '../data/clubs';
import type { CornerSlot, DiceMode, GameConfig, PlayerConfig } from '../game/types';
import type { MatchRecord } from '../game/storage';
import { THEME_LIST, THEMES, type ThemeId } from '../themes/themes';
import { DEFAULT_PLAYER_COLORS, findSimilarColorPairs } from '../utils/color';
import { ClubCrestIcon } from './ClubCrestSvg';
import { ClubPickerPopover } from './ClubPickerPopover';
import { ColorPickerPopover } from './ColorPickerPopover';
import { MiniHorsePreview } from './HorseSvg';
import { SetupDialog } from './SetupDialog';

export interface SetupScreenProps {
  initialConfig: GameConfig;
  onStartGame: (config: GameConfig) => void;
  onThemePreviewChange: (themeId: ThemeId) => void;
  onResume?: () => void;
  records?: MatchRecord[];
}

const DEFAULT_NAMES = ['Đội Đỏ', 'Đội Xanh', 'Đội Vàng', 'Đội Lục'];

function getCornersForCount(count: 2 | 3 | 4): CornerSlot[] {
  if (count === 2) return [0, 2]; // Diagonal opposite corners for fair 2-player match
  if (count === 3) return [0, 1, 2];
  return [0, 1, 2, 3];
}

export const SetupScreen: React.FC<SetupScreenProps> = ({
  initialConfig,
  onStartGame,
  onThemePreviewChange,
  onResume,
  records = [],
}) => {
  const [themeId, setThemeId] = useState<ThemeId>(initialConfig.theme);
  const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(
    (initialConfig.players.length as 2 | 3 | 4) || 4
  );
  const [diceMode, setDiceMode] = useState<DiceMode>(initialConfig.diceMode);
  const [safeStars, setSafeStars] = useState<boolean>(initialConfig.safeStars);
  const [dangerAlert, setDangerAlert] = useState<boolean>(initialConfig.dangerAlert);

  // Maintain 4 player drafts so switching 4 -> 2 -> 4 preserves customizations
  const [playerDrafts, setPlayerDrafts] = useState<PlayerConfig[]>(() => {
    return [0, 1, 2, 3].map((i) => {
      const existing = initialConfig.players[i];
      if (existing) return { ...existing };
      return {
        id: i,
        corner: i as CornerSlot,
        name: DEFAULT_NAMES[i],
        color: DEFAULT_PLAYER_COLORS[i],
        clubId: 'none',
        type: i === 0 ? 'human' : 'ai',
      };
    });
  });

  const [openPopover, setOpenPopover] = useState<{
    idx: number;
    kind: 'color' | 'club';
  } | null>(null);

  const theme = THEMES[themeId];

  const activePlayers = useMemo(() => {
    const corners = getCornersForCount(playerCount);
    return corners.map((corner, idx) => ({
      ...playerDrafts[idx],
      id: idx,
      corner,
    }));
  }, [playerCount, playerDrafts]);

  const similarPairs = useMemo(
    () => findSimilarColorPairs(activePlayers),
    [activePlayers]
  );

  const similarIdSet = useMemo(() => {
    const set = new Set<number>();
    for (const [a, b] of similarPairs) {
      set.add(a);
      set.add(b);
    }
    return set;
  }, [similarPairs]);

  const handleSelectTheme = (id: ThemeId) => {
    setThemeId(id);
    onThemePreviewChange(id);
  };

  const updatePlayer = (idx: number, patch: Partial<PlayerConfig>) => {
    setPlayerDrafts((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, ...patch } : p))
    );
  };

  const handleStart = () => {
    onStartGame({
      players: activePlayers.map((p, i) => ({
        ...p,
        name: p.name.trim() || DEFAULT_NAMES[i],
      })),
      diceMode,
      safeStars,
      dangerAlert,
      theme: themeId,
    });
  };

  return (
    <div
      data-setup-shell
      className="min-h-screen w-full transition-colors duration-300 flex flex-col justify-between px-4 py-6 sm:px-8 sm:py-8"
      style={{ backgroundColor: theme.appBg, color: theme.textPrimary }}
    >
      <main data-setup-main className="max-w-6xl w-full mx-auto flex-1 flex flex-col justify-center gap-6 lg:gap-8">
        {/* Top Row: Bespoke Royal SVG Crest Lockup + Single-Row Aligned Theme Bar */}
        <header data-setup-header className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            {/* Custom Inline SVG Royal Horse Emblem */}
            <svg
              width={54}
              height={54}
              viewBox="0 0 64 64"
              aria-hidden="true"
              className="shrink-0"
            >
              <defs>
                <linearGradient id="crest-gold" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FDE68A" />
                  <stop offset="50%" stopColor={theme.accent} />
                  <stop offset="100%" stopColor="#854D0E" />
                </linearGradient>
              </defs>
              <rect
                x={3}
                y={3}
                width={58}
                height={58}
                rx={16}
                fill={theme.panelBg}
                stroke="url(#crest-gold)"
                strokeWidth={2.5}
              />
              <path
                d="M21 47 C21 39, 23 31, 26 24 C23.5 22, 24 16.5, 28 13 L26.5 8.5 L32 11.2 C36.5 9.8, 41.5 11.8, 44.5 15.8 C48 20, 49.2 24.4, 46.5 27.2 C44 29.6, 39.5 28.4, 37.2 26.2 C36.8 29.8, 39.6 33.4, 41.8 37.6 C43.5 41, 44.5 44.2, 44.5 47 Z"
                fill="url(#crest-gold)"
                stroke={theme.textPrimary}
                strokeWidth={1.3}
                strokeLinejoin="round"
              />
              <rect x={18} y={47} width={28} height={5} rx={2.5} fill="url(#crest-gold)" />
            </svg>

            <div className="min-w-0">
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
                Cờ Cá Ngựa Studio
              </h1>
              <p className="text-xs sm:text-sm mt-0.5 truncate" style={{ color: theme.textSecondary }}>
                Royal Ludo · Ngựa 3D &amp; Xúc xắc 3D · 56 ô chuẩn Việt Nam
              </p>
            </div>
          </div>

          {/* Unified Single-Row 4-Theme Segmented Bar (2x2 clean grid only on tiny phones) */}
          <div
            className="grid grid-cols-2 sm:inline-flex sm:flex-nowrap items-center gap-1 p-1 rounded-xl border shrink-0 self-start xl:self-center"
            style={{
              backgroundColor: theme.panelBg,
              borderColor: theme.panelBorder,
            }}
            role="group"
            aria-label="Chọn giao diện bàn cờ"
          >
            {THEME_LIST.map((t) => {
              const active = t.id === themeId;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleSelectTheme(t.id)}
                  aria-pressed={active}
                  aria-label={t.name}
                  title={t.name}
                  className="px-3 py-2 rounded-lg text-left transition-all cursor-pointer flex items-center justify-center sm:justify-start gap-2 shrink-0"
                  style={{
                    backgroundColor: active ? theme.panelBgSubtle : 'transparent',
                    boxShadow: active ? `inset 0 0 0 1.5px ${theme.accent}` : 'none',
                  }}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-sm shrink-0 border"
                    style={{
                      backgroundColor: t.boardOuterBg,
                      borderColor: t.boardFrameStroke,
                    }}
                    aria-hidden="true"
                  />
                  <span
                    className="text-xs font-semibold whitespace-nowrap"
                    style={{ color: active ? theme.textPrimary : theme.textSecondary }}
                  >
                    {t.name}
                  </span>
                </button>
              );
            })}
          </div>
        </header>

        {(onResume || records.length > 0) && (
          <section data-setup-resume className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4"
            style={{ backgroundColor: theme.panelBg, borderColor: theme.panelBorder }}>
            <div>
              <h2 className="font-semibold">Hành trình của bạn</h2>
              <p className="text-sm" style={{ color: theme.textSecondary }}>
                {records.length > 0 ? `${records.length} ván đã hoàn thành · Gần nhất: ${records[0].winner}` : 'Có ván đã lưu trên thiết bị.'}
              </p>
            </div>
            {onResume && <button type="button" onClick={onResume}
              className="rounded-xl px-5 py-3 font-bold" style={{ backgroundColor: theme.accent, color: theme.accentText }}>
              Tiếp tục ván
            </button>}
            {records.length > 0 && <details className="w-full text-sm" style={{ color: theme.textSecondary }}>
              <summary className="cursor-pointer font-semibold">Kỷ lục &amp; kết quả gần đây</summary>
              <p className="mt-2">Ít lượt nhất · {Math.min(...records.map(r => r.turns))} lượt</p>
              <ul className="mt-1 space-y-1">
                {records.slice(0, 5).map(r => <li key={r.id}>{r.winner} · {r.turns} lượt · {new Date(r.date).toLocaleDateString('vi-VN')}</li>)}
              </ul>
            </details>}
          </section>
        )}

        {/* Main 2-Column Studio Stage */}
        <div data-setup-grid className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column (7 cols): Players & Custom Color Studio */}
          <section
            data-setup-players
            className="lg:col-span-7 rounded-2xl border p-5 space-y-5"
            style={{
              backgroundColor: theme.panelBg,
              borderColor: theme.panelBorder,
            }}
            aria-label="Cấu hình người chơi và màu sắc"
          >
            <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-bold">Đội quân &amp; Sắc màu</h2>
                <p className="text-xs mt-0.5" style={{ color: theme.textMuted }}>
                  Đổi tên, chọn Người/Máy AI và phối màu riêng cho từng chuồng ngựa
                </p>
              </div>

              {/* Player Count Segmented Control */}
              <div
                className="flex items-center gap-1 p-1 rounded-xl border shrink-0"
                style={{
                  backgroundColor: theme.panelBgSubtle,
                  borderColor: theme.panelBorder,
                }}
                role="group"
                aria-label="Số lượng người chơi"
              >
                {([2, 3, 4] as const).map((cnt) => {
                  const selected = playerCount === cnt;
                  return (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => {
                        setPlayerCount(cnt);
                        setOpenPopover(null);
                      }}
                      aria-pressed={selected}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      style={{
                        backgroundColor: selected ? theme.accent : 'transparent',
                        color: selected ? theme.accentText : theme.textSecondary,
                      }}
                    >
                      {cnt} Bên
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Global Color Similarity Warning */}
            {similarPairs.length > 0 && (
              <div
                className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium"
                style={{
                  backgroundColor: 'rgba(245, 158, 11, 0.14)',
                  color: theme.isDark ? '#FCD34D' : '#92400E',
                  border: '1px solid rgba(245, 158, 11, 0.35)',
                }}
                role="alert"
              >
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  Có {similarPairs.length} cặp người chơi đang chọn màu khá tương đồng — bạn nên chỉnh sắc độ khác biệt để dễ nhận diện trên bàn cờ.
                </span>
              </div>
            )}

            {/* Player Rows */}
            <div data-setup-player-list className="space-y-3">
              {activePlayers.map((player, idx) => {
                const isColorOpen =
                  openPopover?.idx === idx && openPopover.kind === 'color';
                const isClubOpen =
                  openPopover?.idx === idx && openPopover.kind === 'club';
                const hasWarning = similarIdSet.has(player.id);
                const selectedClub =
                  CLUB_MAP[player.clubId ?? 'none'] ?? CLUB_MAP.none;
                const cornerLabel =
                  player.corner === 0
                    ? 'Góc Trên-Trái'
                    : player.corner === 1
                    ? 'Góc Trên-Phải'
                    : player.corner === 2
                    ? 'Góc Dưới-Phải'
                    : 'Góc Dưới-Trái';

                const handlePickClub = (club: FootballClub) => {
                  if (club.id === 'none') {
                    const prevClub = CLUB_MAP[player.clubId ?? 'none'];
                    const shouldRestoreName =
                      prevClub && player.name === prevClub.shortName;
                    updatePlayer(idx, {
                      clubId: 'none',
                      ...(shouldRestoreName
                        ? {
                            name: DEFAULT_NAMES[idx],
                            color: DEFAULT_PLAYER_COLORS[idx],
                          }
                        : {}),
                    });
                  } else {
                    updatePlayer(idx, {
                      clubId: club.id,
                      name: club.shortName,
                      color: club.primaryColor,
                    });
                  }
                };

                return (
                  <div key={player.id}>
                    <div
                      data-setup-player-row
                      className="p-3 rounded-xl border flex flex-wrap sm:flex-nowrap items-center gap-2.5 transition-colors"
                      style={{
                        backgroundColor: theme.panelBgSubtle,
                        borderColor: hasWarning
                          ? '#F59E0B'
                          : isColorOpen || isClubOpen
                          ? theme.accent
                          : theme.panelBorder,
                      }}
                    >
                      <div data-player-tools>
                      {/* Horse Preview + Color Swatch Trigger */}
                      <button
                        type="button"
                        onClick={() =>
                          setOpenPopover(
                            isColorOpen ? null : { idx, kind: 'color' }
                          )
                        }
                        aria-label={`Đổi màu sắc cho ${player.name}`}
                        aria-expanded={isColorOpen}
                        title="Đổi màu sắc quân ngựa"
                        className="flex items-center gap-1.5 px-2 py-1 rounded-lg border transition-transform hover:scale-[1.02] cursor-pointer shrink-0"
                        style={{
                          backgroundColor: theme.panelBg,
                          borderColor: isColorOpen
                            ? theme.accent
                            : theme.panelBorder,
                        }}
                      >
                        <MiniHorsePreview
                          color={player.color}
                          clubId={player.clubId}
                          isDark={theme.isDark}
                          themeId={theme.id}
                          size={38}
                          number={idx + 1}
                        />
                        <Palette className="w-3.5 h-3.5" style={{ color: theme.textMuted }} />
                      </button>

                      {/* Football Club Crest Selector Trigger */}
                      <button
                        type="button"
                        onClick={() =>
                          setOpenPopover(
                            isClubOpen ? null : { idx, kind: 'club' }
                          )
                        }
                        aria-label={`Chọn logo đội bóng cho ${player.name}`}
                        aria-expanded={isClubOpen}
                        title="Chọn logo CLB bóng đá Châu Âu"
                        className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                        style={{
                          backgroundColor: isClubOpen
                            ? theme.accent
                            : theme.panelBg,
                          borderColor: isClubOpen
                            ? theme.accent
                            : theme.panelBorder,
                          color: isClubOpen
                            ? theme.accentText
                            : theme.textPrimary,
                        }}
                      >
                        <ClubCrestIcon
                          clubId={selectedClub.id}
                          size={20}
                          uid={`btn-${idx}-${selectedClub.id}`}
                        />
                        <span className="hidden sm:inline max-w-[74px] truncate">
                          {selectedClub.id === 'none' ? 'Chọn CLB' : selectedClub.shortName}
                        </span>
                        <Shield className="w-3 h-3 opacity-65 sm:hidden" />
                      </button>
                      </div>

                      {/* Name Input + Corner Label */}
                      <div data-player-name className="flex-1 min-w-[110px]">
                        <input
                          type="text"
                          value={playerDrafts[idx].name}
                          onChange={(e) => updatePlayer(idx, { name: e.target.value })}
                          maxLength={18}
                          aria-label={`Tên người chơi ${idx + 1}`}
                          className="w-full bg-transparent text-sm font-semibold focus:outline-none border-b border-transparent focus:border-current pb-0.5"
                          style={{ color: theme.textPrimary }}
                        />
                        <div className="text-[11px] flex items-center gap-1.5" style={{ color: theme.textMuted }}>
                          <span className="truncate">{cornerLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">{player.color}</span>
                        </div>
                      </div>

                      {/* Human vs AI Toggle */}
                      <div data-player-mode
                        className="flex items-center gap-1 p-1 rounded-lg border shrink-0"
                        style={{
                          backgroundColor: theme.panelBg,
                          borderColor: theme.panelBorder,
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => updatePlayer(idx, { type: 'human' })}
                          aria-pressed={player.type === 'human'}
                          aria-label={`${player.name} là Người chơi`}
                          className="px-2 py-1 rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          style={{
                            backgroundColor:
                              player.type === 'human' ? theme.accent : 'transparent',
                            color:
                              player.type === 'human'
                                ? theme.accentText
                                : theme.textSecondary,
                          }}
                        >
                          <User className="w-3.5 h-3.5" />
                          <span>Người</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => updatePlayer(idx, { type: 'ai' })}
                          aria-pressed={player.type === 'ai'}
                          aria-label={`${player.name} là Máy AI`}
                          className="px-2 py-1 rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          style={{
                            backgroundColor:
                              player.type === 'ai' ? theme.accent : 'transparent',
                            color:
                              player.type === 'ai' ? theme.accentText : theme.textSecondary,
                          }}
                        >
                          <Bot className="w-3.5 h-3.5" />
                          <span>Máy AI</span>
                        </button>
                      </div>
                    </div>

                    {/* Pickers use the top layer so the setup layout stays still. */}
                    {isColorOpen && (
                      <SetupDialog label={`Màu của ${player.name}`} background={theme.appBg} onClose={() => setOpenPopover(null)}>
                      <ColorPickerPopover
                        playerName={player.name}
                        color={player.color}
                        theme={theme}
                        hasSimilarWarning={hasWarning}
                        onChange={(hex) => updatePlayer(idx, { color: hex })}
                        onClose={() => setOpenPopover(null)}
                      />
                      </SetupDialog>
                    )}

                    {/* Club picker */}
                    {isClubOpen && (
                      <SetupDialog label={`Câu lạc bộ của ${player.name}`} background={theme.appBg} onClose={() => setOpenPopover(null)}>
                      <ClubPickerPopover
                        playerName={player.name}
                        selectedClubId={player.clubId}
                        theme={theme}
                        onSelectClub={handlePickClub}
                        onClose={() => setOpenPopover(null)}
                      />
                      </SetupDialog>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Right Column (5 cols): Live Board Miniature + Rules + Primary Start CTA */}
          <section
            data-setup-rules
            className="lg:col-span-5 rounded-2xl border p-5 space-y-5"
            style={{
              backgroundColor: theme.panelBg,
              borderColor: theme.panelBorder,
            }}
            aria-label="Luật chơi và bắt đầu ván đấu"
          >
            {/* Live Miniature Preview of the Board Theme & Selected Colors */}
            <div className="flex items-center gap-4">
              <svg
                width={96}
                height={96}
                viewBox="0 0 120 120"
                className="rounded-xl shrink-0"
                style={{
                  boxShadow: theme.boardShadow,
                  border: `1.5px solid ${theme.boardFrameStroke}`,
                }}
                aria-hidden="true"
              >
                <rect width={120} height={120} rx={10} fill={theme.boardOuterBg} />
                <rect x={8} y={8} width={104} height={104} rx={6} fill={theme.boardInnerBg} />
                {/* 4 mini corner stables colored dynamically */}
                {([0, 1, 2, 3] as CornerSlot[]).map((c) => {
                  const p = activePlayers.find((ap) => ap.corner === c);
                  const sx = c === 0 || c === 3 ? 12 : 68;
                  const sy = c === 0 || c === 1 ? 12 : 68;
                  return (
                    <rect
                      key={c}
                      x={sx}
                      y={sy}
                      width={40}
                      height={40}
                      rx={5}
                      fill={p ? p.color : theme.stableBg}
                      fillOpacity={p ? 0.85 : 0.35}
                      stroke={theme.boardFrameStroke}
                      strokeWidth={1}
                    />
                  );
                })}
                {/* Center Royal Star */}
                <rect
                  x={52}
                  y={52}
                  width={16}
                  height={16}
                  rx={3}
                  fill={theme.centerBg}
                  stroke={theme.centerStroke}
                  strokeWidth={1.2}
                />
                <circle cx={60} cy={60} r={4} fill="#FBBF24" />
              </svg>

              <div className="min-w-0">
                <div className="text-sm font-bold">{theme.name}</div>
                <p className="text-xs mt-1 leading-relaxed" style={{ color: theme.textSecondary }}>
                  {theme.subtitle}. Đầy đủ 56 ô đường đua, 4 cầu thang 1–6, luật cản đường &amp; đá quân chuẩn Việt Nam.
                </p>
              </div>
            </div>

            {/* Dice Mode Selection */}
            <div className="space-y-2 pt-2 border-t" style={{ borderColor: theme.panelBorder }}>
              <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: theme.textSecondary }}>
                <Dices className="w-3.5 h-3.5" style={{ color: theme.accent }} />
                <span>Chế độ Xúc xắc</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDiceMode(1)}
                  aria-pressed={diceMode === 1}
                  className="p-3 rounded-xl border text-left transition-colors cursor-pointer"
                  style={{
                    backgroundColor:
                      diceMode === 1 ? theme.panelBgSubtle : 'transparent',
                    borderColor: diceMode === 1 ? theme.accent : theme.panelBorder,
                  }}
                >
                  <div className="text-xs font-bold">1 Xúc xắc (Chuẩn)</div>
                  <div className="text-[11px] mt-0.5" style={{ color: theme.textMuted }}>
                    Ra quân khi 1 hoặc 6 · Thưởng lượt khi tung 6
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setDiceMode(2)}
                  aria-pressed={diceMode === 2}
                  className="p-3 rounded-xl border text-left transition-colors cursor-pointer"
                  style={{
                    backgroundColor:
                      diceMode === 2 ? theme.panelBgSubtle : 'transparent',
                    borderColor: diceMode === 2 ? theme.accent : theme.panelBorder,
                  }}
                >
                  <div className="text-xs font-bold">2 Xúc xắc (Kịch tính)</div>
                  <div className="text-[11px] mt-0.5" style={{ color: theme.textMuted }}>
                    Ra quân cặp đôi / 1-6 · Tách hoặc gộp nước đi
                  </div>
                </button>
              </div>
            </div>

            {/* Extended Rule Toggles */}
            <div className="space-y-2.5 pt-2 border-t" style={{ borderColor: theme.panelBorder }}>
              <button
                type="button"
                role="switch"
                aria-checked={safeStars}
                onClick={() => setSafeStars((v) => !v)}
                className="w-full p-3 rounded-xl border flex items-center justify-between gap-3 text-left cursor-pointer"
                style={{
                  backgroundColor: theme.panelBgSubtle,
                  borderColor: safeStars ? theme.accent : theme.panelBorder,
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Star className="w-4 h-4 shrink-0" style={{ color: theme.accent }} />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold">Ô Sao An Toàn (Mở rộng)</div>
                    <div className="text-[11px]" style={{ color: theme.textMuted }}>
                      4 ô sao trên đường đua bảo vệ ngựa khỏi bị đá
                    </div>
                  </div>
                </div>
                <span
                  className="text-xs font-bold font-mono-num shrink-0"
                  style={{ color: safeStars ? theme.accent : theme.textMuted }}
                >
                  {safeStars ? 'BẬT' : 'TẮT'}
                </span>
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={dangerAlert}
                onClick={() => setDangerAlert((v) => !v)}
                className="w-full p-3 rounded-xl border flex items-center justify-between gap-3 text-left cursor-pointer"
                style={{
                  backgroundColor: theme.panelBgSubtle,
                  borderColor: dangerAlert ? theme.accent : theme.panelBorder,
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <ShieldAlert className="w-4 h-4 shrink-0" style={{ color: '#EF4444' }} />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold">Cảnh báo nguy hiểm</div>
                    <div className="text-[11px]" style={{ color: theme.textMuted }}>
                      Nhấp nháy viền đỏ khi đối thủ áp sát 1–6 ô phía sau
                    </div>
                  </div>
                </div>
                <span
                  className="text-xs font-bold font-mono-num shrink-0"
                  style={{ color: dangerAlert ? theme.accent : theme.textMuted }}
                >
                  {dangerAlert ? 'BẬT' : 'TẮT'}
                </span>
              </button>
            </div>

          </section>
        </div>
        <div data-setup-start>
            <button
              type="button"
              data-start="true"
              onClick={handleStart}
              className="w-full py-3.5 px-6 rounded-xl font-bold text-base flex items-center justify-center gap-2.5 transition-transform active:scale-[0.98] shadow-lg cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: theme.accent,
                color: theme.accentText,
              }}
            >
              <Play className="w-5 h-5 fill-current" />
              <span>Bắt đầu ván đấu</span>
            </button>
        </div>
      </main>

      {/* Clean Single-Line Flat Control Hint in Bottom Safe Margin */}
      <footer
        data-setup-shortcuts
        className="max-w-6xl w-full mx-auto pt-4 text-center text-xs"
        style={{ color: theme.textMuted }}
      >
        Space / Enter Bắt đầu &amp; Tung xúc xắc · Ctrl+Z Đi lại · Esc Tạm dừng · M Tắt tiếng
      </footer>
    </div>
  );
};
