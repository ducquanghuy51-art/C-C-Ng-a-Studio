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
  twoDiceFilter: TwoDiceFilterMode;
  onChangeTwoDiceFilter: (mode: TwoDiceFilterMode) => void;
  aiPausedForHistory: boolean;
  isPaused?: boolean;
  onRoll: () => void;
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
  twoDiceFilter,
  onChangeTwoDiceFilter,
  aiPausedForHistory,
  isPaused = false,
  onRoll,
  onResumeAi,
  onDiceBounce,
  onDiceSettled,
}) => {
  const displayValues =
    diceValues.length > 0 ? diceValues : diceMode === 2 ? [1, 6] : [6];

  const canHumanRoll =
    !isPaused && phase === 'awaiting-roll' && currentPlayer.type === 'human' && !isRolling;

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
  const canChooseDice = !isPaused && !isRolling && phase === 'awaiting-move' &&
    currentPlayer.type === 'human' && remainingDice.length === 2;
  const diceChoices: { id: TwoDiceFilterMode; label: string; title: string; available: boolean }[] = [
    { id: 'deploy', label: 'Ra quân', title: 'Xuất quân', available: legalMoves.some(m => m.kind === 'deploy') },
    { id: 'combine', label: 'Gộp', title: 'Gộp hai xúc xắc', available: legalMoves.some(m => m.kind !== 'deploy' && m.diceIndices.length === 2) },
    ...([0, 1] as const).map(i => ({ id: (i === 0 ? 'die0' : 'die1') as TwoDiceFilterMode,
      label: `X${i + 1}${remainingDice[i] ? ` · ${remainingDice[i]}` : ''}`,
      title: `Dùng xúc xắc thứ ${i + 1}`,
      available: legalMoves.some(m => m.diceIndices.length === 1 && m.diceIndices[0] === i) &&
        !(i === 1 && remainingDice[0] === remainingDice[1]) })),
  ];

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
        id="dice-live-status"
        data-dice-status
        className="sr-only"
        style={{ color: theme.textSecondary }}
        aria-live="polite"
        data-testid="turn-status-text"
      >
        {isPaused ? 'Ván đấu đang tạm dừng — Nhấn "Tiếp tục" ở thanh trên để chơi tiếp.' : statusMessage}
      </p>

      {aiPausedForHistory && currentPlayer.type === 'ai' && phase !== 'finished' ? (
        <button
          type="button"
          data-dice-action
          aria-describedby="dice-live-status"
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
          aria-describedby="dice-live-status"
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
              ? 'Tạm dừng'
              : isRolling
              ? 'Đang tung…'
              : currentPlayer.type === 'ai'
              ? 'Máy đang đi'
              : phase === 'awaiting-move'
              ? 'Chọn quân'
              : <>Tung xúc xắc <span className="keyboard-hint">(Space)</span></>}
          </span>
        </button>
      )}
      {diceMode === 2 && <div data-dice-options role="group" aria-label="Cách dùng xúc xắc">
        {diceChoices.map(choice => <button key={choice.id} type="button" title={choice.title}
          aria-label={choice.title} aria-pressed={canChooseDice && twoDiceFilter === choice.id}
          disabled={!canChooseDice || !choice.available} onClick={() => onChangeTwoDiceFilter(choice.id)}
          style={{ borderColor: canChooseDice && twoDiceFilter === choice.id ? theme.accent : theme.panelBorder,
            color: canChooseDice && twoDiceFilter === choice.id ? theme.accent : theme.textSecondary }}>
          {choice.label}
        </button>)}
      </div>}
    </section>
  );
};
