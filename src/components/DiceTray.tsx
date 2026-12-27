import React from 'react';
import { Dices, Play } from 'lucide-react';
import type { DiceMode, MoveOption, PlayerConfig, TurnPhase } from '../game/types';
import type { ThemeConfig } from '../themes/themes';
import { Dice3DStage } from './Dice3DStage';

export type TwoDiceFilterMode = 'auto' | 'combine' | 'die0' | 'die1' | 'deploy';

export interface DiceTrayProps {
  theme: ThemeConfig;
  diceMode: DiceMode;
  diceValues: number[];
  remainingDice: number[];
  rollSequenceId: number;
  isRolling: boolean;
  phase: TurnPhase;
  currentPlayer: PlayerConfig;
  statusMessage: string;
  legalMoves: MoveOption[];
  selectableMoves: MoveOption[];
  twoDiceFilter: TwoDiceFilterMode;
  aiPausedForHistory: boolean;
  isPaused?: boolean;
  onChangeTwoDiceFilter: (mode: TwoDiceFilterMode) => void;
  onRoll: () => void;
  onSelectHorse: (horseId: string) => void;
  onResumeAi: () => void;
  onDiceBounce?: (intensity: number, kind: 'floor' | 'wall' | 'die') => void;
  onDiceSettled?: (rollSeqId: number) => void;
}

export const DiceTray: React.FC<DiceTrayProps> = ({
  theme,
  diceMode,
  diceValues,
  remainingDice,
  rollSequenceId,
  isRolling,
  phase,
  currentPlayer,
  statusMessage,
  legalMoves,
  selectableMoves,
  twoDiceFilter,
  aiPausedForHistory,
  isPaused = false,
  onChangeTwoDiceFilter,
  onRoll,
  onSelectHorse,
  onResumeAi,
  onDiceBounce,
  onDiceSettled,
}) => {
  const displayValues =
    diceValues.length > 0 ? diceValues : diceMode === 2 ? [1, 6] : [6];

  const canHumanRoll =
    !isPaused && phase === 'awaiting-roll' && currentPlayer.type === 'human' && !isRolling;

  // Determine available 2-dice choice chips when human has 2 remaining dice
  const showTwoDiceSelector =
    !isPaused &&
    diceMode === 2 &&
    phase === 'awaiting-move' &&
    currentPlayer.type === 'human' &&
    remainingDice.length === 2 &&
    !isRolling;

  const hasDeployMove = legalMoves.some((m) => m.kind === 'deploy');
  const hasCombineMove = legalMoves.some(
    (m) => m.kind !== 'deploy' && m.diceIndices.length === 2
  );
  const hasDie0Move = legalMoves.some(
    (m) => m.diceIndices.length === 1 && m.diceIndices[0] === 0
  );
  const hasDie1Move = legalMoves.some(
    (m) => m.diceIndices.length === 1 && m.diceIndices[0] === 1
  );

  // Track whether each displayed die is already consumed (when 1 of 2 dice left)
  const isDieUsed = (idx: number): boolean => {
    if (phase !== 'awaiting-move' || diceValues.length !== 2) return false;
    if (remainingDice.length === 2) return false;
    if (remainingDice.length === 0) return true;
    const leftVal = remainingDice[0];
    if (diceValues[0] === diceValues[1]) {
      return idx === 0;
    }
    return diceValues[idx] !== leftVal;
  };

  const usedFlags = displayValues.map((_, idx) => isDieUsed(idx));

  return (
    <section
      data-dice-panel
      className="rounded-2xl border p-4 space-y-3"
      style={{
        backgroundColor: theme.panelBg,
        borderColor: theme.panelBorder,
      }}
      aria-label="Khu vực tung xúc xắc"
    >
      {/* Current Turn Header */}
      <div data-dice-header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="w-3.5 h-3.5 rounded-full shrink-0 border"
            style={{
              backgroundColor: currentPlayer.color,
              borderColor: theme.textPrimary,
            }}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <div className="text-xs" style={{ color: theme.textMuted }}>
              Lượt hiện tại
            </div>
            <div
              className="text-sm font-bold truncate"
              style={{ color: theme.textPrimary }}
              data-testid="current-turn-player"
            >
              {currentPlayer.name} {currentPlayer.type === 'ai' ? '· Máy AI' : ''}
            </div>
          </div>
        </div>
        <div
          className="text-xs font-mono-num shrink-0"
          style={{ color: theme.textSecondary }}
        >
          {diceMode === 2 ? '2 Xúc xắc 3D' : '1 Xúc xắc 3D'}
        </div>
      </div>

      {/* Three.js WebGL PBR 3D Dice Studio Viewport (Zero backdrop-filter overlays) */}
      <div
        data-dice-stage
        className="rounded-xl border overflow-hidden"
        style={{
          borderColor: theme.panelBorder,
        }}
      >
        <Dice3DStage
          values={displayValues}
          usedFlags={usedFlags}
          rollSequenceId={rollSequenceId}
          isRolling={isRolling}
          themeId={theme.id}
          onBounce={onDiceBounce}
          onRollSettled={onDiceSettled}
        />
      </div>

      {/* Crisp Settled Top-Face Readout Bar */}
      <div
        data-dice-readout
        className="flex items-center justify-between px-1 text-xs font-mono-num min-h-[18px]"
        style={{ color: theme.textMuted }}
      >
        <span>Mặt trên xúc xắc</span>
        <span
          className="font-bold"
          style={{ color: theme.textPrimary }}
          data-testid="dice-result-readout"
        >
          {isRolling
            ? 'Đang lăn...'
            : diceValues.length > 0
            ? `${diceValues.join(' + ')}${
                diceValues.length === 2 ? ` = ${diceValues[0] + diceValues[1]}` : ''
              }`
            : 'Sẵn sàng'}
        </span>
      </div>

      {/* Live Status Message */}
      <p
        data-dice-status
        className="text-xs leading-relaxed text-center min-h-[32px] flex items-center justify-center"
        style={{ color: theme.textSecondary }}
        aria-live="polite"
        data-testid="turn-status-text"
      >
        {isPaused ? 'Ván đấu đang tạm dừng — Nhấn "Tiếp tục" ở thanh trên để chơi tiếp.' : statusMessage}
      </p>

      {/* 2-Dice Split / Combine / Deploy Choice Controls */}
      {showTwoDiceSelector && (
        <div className="space-y-1.5">
          <div className="text-xs font-medium" style={{ color: theme.textMuted }}>
            Chọn cách đi xúc xắc
          </div>
          <div className="flex flex-wrap gap-1.5">
            {hasDeployMove && (
              <button
                type="button"
                onClick={() => onChangeTwoDiceFilter('deploy')}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor:
                    twoDiceFilter === 'deploy' ? theme.accent : theme.panelBgSubtle,
                  color:
                    twoDiceFilter === 'deploy' ? theme.accentText : theme.textPrimary,
                  border: `1px solid ${theme.panelBorder}`,
                }}
              >
                Ra quân
              </button>
            )}
            {hasCombineMove && (
              <button
                type="button"
                onClick={() => onChangeTwoDiceFilter('combine')}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap font-mono-num"
                style={{
                  backgroundColor:
                    twoDiceFilter === 'combine' ? theme.accent : theme.panelBgSubtle,
                  color:
                    twoDiceFilter === 'combine' ? theme.accentText : theme.textPrimary,
                  border: `1px solid ${theme.panelBorder}`,
                }}
              >
                Gộp [{remainingDice[0] + remainingDice[1]}]
              </button>
            )}
            {hasDie0Move && (
              <button
                type="button"
                onClick={() => onChangeTwoDiceFilter('die0')}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap font-mono-num"
                style={{
                  backgroundColor:
                    twoDiceFilter === 'die0' ? theme.accent : theme.panelBgSubtle,
                  color:
                    twoDiceFilter === 'die0' ? theme.accentText : theme.textPrimary,
                  border: `1px solid ${theme.panelBorder}`,
                }}
              >
                Tách [{remainingDice[0]}]
              </button>
            )}
            {hasDie1Move && remainingDice[1] !== remainingDice[0] && (
              <button
                type="button"
                onClick={() => onChangeTwoDiceFilter('die1')}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap font-mono-num"
                style={{
                  backgroundColor:
                    twoDiceFilter === 'die1' ? theme.accent : theme.panelBgSubtle,
                  color:
                    twoDiceFilter === 'die1' ? theme.accentText : theme.textPrimary,
                  border: `1px solid ${theme.panelBorder}`,
                }}
              >
                Tách [{remainingDice[1]}]
              </button>
            )}
          </div>
        </div>
      )}

      {/* Primary Action Button */}
      {!isPaused && !isRolling && phase === 'awaiting-move' && currentPlayer.type === 'human' && selectableMoves.length > 0 && (
        <div data-dice-choices className="space-y-2">
          <p className="text-sm font-semibold" style={{ color: theme.textSecondary }}>Chọn quân ngựa</p>
          <div className="grid grid-cols-2 gap-2">
            {selectableMoves.map(move => {
              const horseNumber = Number(move.horseId.split('-h')[1]);
              return <button key={move.id} type="button" onClick={() => onSelectHorse(move.horseId)}
                className="min-h-11 rounded-xl border px-3 py-2 text-left text-sm font-semibold"
                style={{ backgroundColor: theme.panelBgSubtle, borderColor: theme.panelBorder, color: theme.textPrimary }}>
                Ngựa {horseNumber} · {move.kind === 'deploy' ? 'Xuất quân' : `Tiến ${move.steps} ô`}
              </button>;
            })}
          </div>
        </div>
      )}
      {aiPausedForHistory && currentPlayer.type === 'ai' && phase !== 'finished' ? (
        <button
          type="button"
          data-dice-action
          onClick={onResumeAi}
          className="w-full py-3 px-4 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-transform active:scale-[0.98] cursor-pointer whitespace-nowrap"
          style={{
            backgroundColor: theme.accent,
            color: theme.accentText,
          }}
        >
          <Play className="w-4 h-4" />
          <span>Cho Máy đi tiếp</span>
        </button>
      ) : (
        <button
          type="button"
          data-dice-action
          onClick={onRoll}
          disabled={!canHumanRoll}
          data-testid="roll-dice-btn"
          className="w-full py-3 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
          style={{
            backgroundColor: theme.accent,
            color: theme.accentText,
          }}
        >
          <Dices className="w-4 h-4" />
          <span>
            {isPaused
              ? 'Đang tạm dừng'
              : isRolling
              ? 'Đang tung xúc xắc 3D...'
              : currentPlayer.type === 'ai'
              ? `${currentPlayer.name} đang suy nghĩ...`
              : phase === 'awaiting-move'
              ? 'Chọn quân ngựa trên bàn cờ'
              : <>Tung xúc xắc <span className="keyboard-hint">(Space)</span></>}
          </span>
        </button>
      )}
    </section>
  );
};
