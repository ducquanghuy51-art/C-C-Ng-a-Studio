import React, { useEffect, useRef } from 'react';
import { Undo2, Redo2, History, RotateCcw } from 'lucide-react';
import type { HistoryEntry } from '../game/types';
import type { ThemeConfig } from '../themes/themes';

export interface HistoryPanelProps {
  theme: ThemeConfig;
  entries: HistoryEntry[];
  cursor: number;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onJumpTo: (index: number) => void;
}

export const HistoryPanel: React.FC<HistoryPanelProps> = ({
  theme,
  entries,
  cursor,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onJumpTo,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const activeItemRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (cursor === entries.length - 1 && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
    } else if (activeItemRef.current && scrollContainerRef.current) {
      const container = scrollContainerRef.current;
      const item = activeItemRef.current;
      const top = item.offsetTop - container.offsetTop;
      if (top < container.scrollTop || top + item.offsetHeight > container.scrollTop + container.clientHeight) {
        container.scrollTo({ top: Math.max(0, top - 4), behavior: 'smooth' });
      }
    }
  }, [entries.length, cursor]);

  const isViewingPast = cursor < entries.length - 1;

  return (
    <aside
      data-history-panel
      className="rounded-2xl border flex flex-col overflow-hidden"
      style={{
        backgroundColor: theme.panelBg,
        borderColor: theme.panelBorder,
      }}
      aria-label="Lịch sử nước đi và tua ngược thời gian"
    >
      {/* Header + Undo / Redo Toolbar */}
      <div
        data-history-header
        className="px-4 py-3 border-b space-y-2.5 shrink-0"
        style={{ borderColor: theme.panelBorder }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <History className="w-4 h-4 shrink-0" style={{ color: theme.accent }} />
            <h2
              className="text-sm font-bold whitespace-nowrap"
              style={{ color: theme.textPrimary }}
            >
              Lịch sử nước đi
            </h2>
          </div>
          <span
            className="text-xs font-mono-num shrink-0"
            style={{ color: theme.textMuted }}
            data-testid="history-count"
          >
            Mốc {cursor}/{entries.length - 1}
          </span>
        </div>

        <div className="history-actions">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Đi lại (Ctrl+Z)"
            aria-label="Đi lại (Undo)"
            className="py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed whitespace-nowrap"
            style={{
              backgroundColor: theme.panelBgSubtle,
              color: theme.textPrimary,
              border: `1px solid ${theme.panelBorder}`,
            }}
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>Đi lại</span>
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Đi tiếp (Ctrl+Y)"
            aria-label="Đi tiếp (Redo)"
            className="py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed whitespace-nowrap"
            style={{
              backgroundColor: theme.panelBgSubtle,
              color: theme.textPrimary,
              border: `1px solid ${theme.panelBorder}`,
            }}
          >
            <Redo2 className="w-3.5 h-3.5" />
            <span>Đi tiếp</span>
          </button>
        </div>
      </div>

      {/* Time-travel indicator when viewing a historical state */}
      {isViewingPast && (
        <div
          className="px-4 py-2 text-xs flex items-center justify-between gap-2 border-b shrink-0"
          style={{
            backgroundColor: 'rgba(245, 158, 11, 0.14)',
            borderColor: theme.panelBorder,
            color: theme.isDark ? '#FCD34D' : '#92400E',
          }}
        >
          <span className="flex items-center gap-1.5">
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            Đang ở mốc #{cursor} — đi nước mới sẽ tạo nhánh từ đây
          </span>
        </div>
      )}

      {/* Chronological Timeline List */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto studio-scroll divide-y p-2 space-y-1"
        style={{ borderColor: theme.panelBorder }}
        data-testid="history-list"
      >
        {entries.map((entry, idx) => {
          const isCurrent = idx === cursor;
          const isFutureBranch = idx > cursor;
          const isKick = entry.actionType === 'kick';
          const isWin = entry.actionType === 'win';

          return (
            <button
              data-history-entry
              key={`${entry.id}-${idx}`}
              ref={isCurrent ? activeItemRef : null}
              type="button"
              onClick={() => onJumpTo(idx)}
              aria-current={isCurrent ? 'step' : undefined}
              aria-label={`Tua về bước ${idx}: ${entry.description}`}
              title={entry.description}
              className="w-full text-left px-3 py-2.5 rounded-xl transition-all cursor-pointer block border"
              style={{
                backgroundColor: isCurrent
                  ? theme.panelBgSubtle
                  : 'transparent',
                borderColor: isCurrent
                  ? theme.accent
                  : 'transparent',
                opacity: isFutureBranch ? 0.48 : 1,
              }}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: entry.playerColor }}
                    aria-hidden="true"
                  />
                  <span
                    className="text-xs font-semibold truncate"
                    style={{ color: theme.textPrimary }}
                  >
                    #{idx} · {entry.playerName}
                  </span>
                  {entry.dice.length > 0 && (
                    <span
                      className="text-xs font-mono-num font-bold shrink-0"
                      style={{ color: theme.accent }}
                    >
                      [{entry.dice.join('-')}]
                    </span>
                  )}
                </div>
                <span
                  className="text-[11px] font-mono-num shrink-0"
                  style={{ color: theme.textMuted }}
                >
                  {entry.timestamp}
                </span>
              </div>

              <div
                className="text-xs leading-snug"
                style={{
                  color: isKick
                    ? theme.isDark
                      ? '#FCA5A5'
                      : '#B91C1C'
                    : isWin
                    ? theme.isDark
                      ? '#FDE047'
                      : '#B45309'
                    : theme.textSecondary,
                  fontWeight: isKick || isWin ? 600 : 400,
                }}
              >
                {entry.description}
              </div>
            </button>
          );
        })}
      </div>

      {/* Footer Hint */}
      <div
        data-history-hint
        className="px-4 py-2 border-t text-[11px] shrink-0"
        style={{ borderColor: theme.panelBorder, color: theme.textMuted }}
      >
        Nhấp vào bất kỳ mốc nào để tua ngược bàn cờ về đúng thời điểm đó.
      </div>
    </aside>
  );
};
