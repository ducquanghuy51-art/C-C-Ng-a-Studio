import React from 'react';
import { Trophy, RotateCcw, Settings2, Play } from 'lucide-react';
import type { GameCoreState } from '../game/types';
import type { ThemeConfig } from '../themes/themes';
import { MiniHorsePreview } from './HorseSvg';

export interface PauseModalProps {
  theme: ThemeConfig;
  turnNumber: number;
  onResume: () => void;
  onRestart: () => void;
  onReturnSetup: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  theme,
  turnNumber,
  onResume,
  onRestart,
  onReturnSetup,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(6, 8, 14, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-modal-title"
    >
      <div
        className="w-full max-w-sm rounded-2xl border p-6 shadow-2xl space-y-5"
        style={{
          backgroundColor: theme.panelBg,
          borderColor: theme.panelBorder,
          color: theme.textPrimary,
        }}
      >
        <div className="text-center space-y-1">
          <h2 id="pause-modal-title" className="font-display text-2xl font-bold">
            Tạm dừng ván đấu
          </h2>
          <p className="text-xs font-mono-num" style={{ color: theme.textMuted }}>
            Lượt hiện tại: #{turnNumber}
          </p>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onResume}
            data-testid="resume-game-btn"
            className="w-full py-3.5 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shadow-md"
            style={{ backgroundColor: theme.accent, color: theme.accentText }}
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Tiếp tục</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 px-4 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 border cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: theme.panelBgSubtle,
              borderColor: theme.panelBorder,
              color: theme.textPrimary,
            }}
          >
            <RotateCcw className="w-4 h-4" />
            <span>Chơi lại từ đầu</span>
          </button>

          <button
            type="button"
            onClick={onReturnSetup}
            className="w-full py-2.5 px-4 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 border cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: 'transparent',
              borderColor: theme.panelBorder,
              color: theme.textSecondary,
            }}
          >
            <Settings2 className="w-4 h-4" />
            <span>Chơi ván mới</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export interface VictoryModalProps {
  theme: ThemeConfig;
  state: GameCoreState;
  onRestart: () => void;
  onReturnSetup: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  theme,
  state,
  onRestart,
  onReturnSetup,
}) => {
  const winner = state.config.players.find((p) => p.id === state.winnerId);
  if (!winner) return null;
  const winnerStats = state.stats[winner.id];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(6, 8, 14, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="victory-modal-title"
    >
      <div
        className="w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-6 text-center"
        style={{
          backgroundColor: theme.panelBg,
          borderColor: theme.accent,
          color: theme.textPrimary,
        }}
      >
        <div className="flex flex-col items-center gap-3">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center border"
            style={{
              backgroundColor: theme.panelBgSubtle,
              borderColor: theme.accent,
            }}
          >
            <Trophy className="w-8 h-8" style={{ color: '#F59E0B' }} />
          </div>
          <div className="flex items-center justify-center gap-2">
            <MiniHorsePreview
              color={winner.color}
              clubId={winner.clubId}
              isDark={theme.isDark}
              themeId={theme.id}
              size={48}
              number={6}
            />
            <h2 id="victory-modal-title" className="font-display text-3xl font-extrabold">
              {winner.name} Chiến Thắng!
            </h2>
          </div>
          <p className="text-sm" style={{ color: theme.textSecondary }}>
            Cả 4 quân ngựa đã xuất sắc chiếm trọn các bậc 6 · 5 · 4 · 3 trong chuồng hoàng gia.
          </p>
        </div>

        {/* Mastery Stats */}
        <div className="grid grid-cols-3 gap-2.5">
          <div
            className="rounded-xl p-3 border"
            style={{ backgroundColor: theme.panelBgSubtle, borderColor: theme.panelBorder }}
          >
            <div className="text-[11px]" style={{ color: theme.textMuted }}>
              Tổng lượt
            </div>
            <div className="text-xl font-bold font-mono-num mt-0.5">{state.turnNumber}</div>
          </div>
          <div
            className="rounded-xl p-3 border"
            style={{ backgroundColor: theme.panelBgSubtle, borderColor: theme.panelBorder }}
          >
            <div className="text-[11px]" style={{ color: theme.textMuted }}>
              Số lần đá quân
            </div>
            <div className="text-xl font-bold font-mono-num mt-0.5">
              {winnerStats?.kicks ?? 0}
            </div>
          </div>
          <div
            className="rounded-xl p-3 border"
            style={{ backgroundColor: theme.panelBgSubtle, borderColor: theme.panelBorder }}
          >
            <div className="text-[11px]" style={{ color: theme.textMuted }}>
              Lần tung thưởng
            </div>
            <div className="text-xl font-bold font-mono-num mt-0.5">
              {winnerStats?.sixesOrDoubles ?? 0}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onRestart}
            className="flex-1 py-3 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: theme.accent, color: theme.accentText }}
          >
            <RotateCcw className="w-4 h-4" />
            <span>Chơi lại ngay</span>
          </button>
          <button
            type="button"
            onClick={onReturnSetup}
            className="flex-1 py-3 px-4 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 border cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: theme.panelBgSubtle,
              borderColor: theme.panelBorder,
              color: theme.textPrimary,
            }}
          >
            <Settings2 className="w-4 h-4" />
            <span>Tùy chỉnh mới</span>
          </button>
        </div>
      </div>
    </div>
  );
};
