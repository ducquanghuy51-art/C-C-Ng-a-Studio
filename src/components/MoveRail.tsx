import { type GameCoreState, type MoveOption } from '../game/types';
import type { ThemeConfig } from '../themes/themes';
import type { TwoDiceFilterMode } from './DiceTray';

interface Props {
  state: GameCoreState;
  theme: ThemeConfig;
  moves: MoveOption[];
  legalMoves: MoveOption[];
  filter: TwoDiceFilterMode;
  enabled: boolean;
  onFilter: (filter: TwoDiceFilterMode) => void;
  onSelect: (id: string) => void;
}

export function MoveRail({ state, theme, moves, legalMoves, filter, enabled, onFilter, onSelect }: Props) {
  const player = state.config.players[state.currentPlayerIndex];
  const canSelect = enabled && state.phase === 'awaiting-move' && player.type === 'human';
  const horses = state.horses.filter(h => h.playerId === player.id).sort((a, b) => a.index - b.index);
  const showDice = canSelect && state.config.diceMode === 2 && state.remainingDice.length === 2;
  const options: { id: TwoDiceFilterMode; label: string; description: string }[] = [
    { id: 'deploy', label: 'Ra', description: 'Xuất quân' },
    { id: 'combine', label: 'Gộp', description: 'Gộp hai xúc xắc' },
    { id: 'die0', label: `X1 · ${state.remainingDice[0] ?? ''}`, description: 'Dùng xúc xắc thứ nhất' },
    { id: 'die1', label: `X2 · ${state.remainingDice[1] ?? ''}`, description: 'Dùng xúc xắc thứ hai' },
  ];
  const available = (id: TwoDiceFilterMode) => legalMoves.some(m =>
    id === 'deploy' ? m.kind === 'deploy' :
    id === 'combine' ? m.kind !== 'deploy' && m.diceIndices.length === 2 :
    m.diceIndices.length === 1 && m.diceIndices[0] === (id === 'die0' ? 0 : 1));

  return (
    <aside data-move-rail aria-label="Chọn quân ngựa" style={{ color: theme.textSecondary }}>
      <div className="move-rail-inner" style={{ backgroundColor: theme.panelBg, borderColor: theme.panelBorder }}>
        <div className="move-rail-heading">Quân</div>
        {horses.map(h => {
          const move = moves.find(m => m.horseId === h.id);
          const availableMove = canSelect && !!move;
          const action = move?.kind === 'deploy' ? 'Xuất quân' : `Tiến ${move?.steps ?? 0} ô`;
          return <button key={h.id} type="button" disabled={!availableMove}
            onClick={() => onSelect(h.id)} aria-label={`Ngựa ${h.index}${availableMove ? `, ${action}` : ', chưa thể chọn'}`}
            title={availableMove ? action : 'Chưa thể chọn'}
            className="move-rail-horse"
            style={{ borderColor: availableMove ? player.color : theme.panelBorder,
              backgroundColor: availableMove ? theme.panelBgSubtle : 'transparent',
              color: availableMove ? theme.textPrimary : theme.textMuted }}>
            <span>{h.index}</span>
          </button>;
        })}
        <div className="move-rail-caption" aria-live="polite">
          {canSelect ? 'Chọn quân' : player.type === 'ai' ? 'Máy đi' : 'Chờ lượt'}
        </div>
        {showDice && <div className="move-rail-dice" role="group" aria-label="Cách dùng xúc xắc">
          {options.filter(o => available(o.id) && !(o.id === 'die1' && state.remainingDice[0] === state.remainingDice[1]))
            .map(o => <button key={o.id} type="button" title={o.description} aria-label={o.description}
              aria-pressed={filter === o.id} onClick={() => onFilter(o.id)}
              style={{ borderColor: filter === o.id ? theme.accent : theme.panelBorder,
                color: filter === o.id ? theme.accent : theme.textSecondary }}>{o.label}</button>)}
        </div>}
      </div>
    </aside>
  );
}
