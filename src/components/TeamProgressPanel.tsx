import { Flag, Users } from 'lucide-react';
import type { GameCoreState } from '../game/types';
import type { ThemeConfig } from '../themes/themes';

export function TeamProgressPanel({ state, theme }: { state: GameCoreState; theme: ThemeConfig }) {
  return (
    <section data-progress-panel className="rounded-2xl border"
      style={{ backgroundColor: theme.panelBg, borderColor: theme.panelBorder }}
      aria-label="Tiến độ các đội quân">
      <header className="progress-heading">
        <Users size={16} style={{ color: theme.accent }} />
        <h2>Bảng tiến độ các đội</h2>
      </header>
      <div className="progress-grid">
        {state.config.players.map((player, index) => {
          const horses = state.horses.filter(h => h.playerId === player.id).sort((a, b) => a.index - b.index);
          const home = horses.filter(h => h.location === 'home').length;
          const track = horses.filter(h => h.location === 'track').length;
          const active = index === state.currentPlayerIndex && state.phase !== 'finished';
          return (
            <div key={player.id} className="progress-card"
              style={{ borderColor: active ? player.color : theme.panelBorder,
                backgroundColor: active ? theme.panelBgSubtle : 'transparent' }}>
              <div className="progress-card-title">
                <span className="progress-dot" style={{ backgroundColor: player.color }} />
                <span className="progress-name" style={{ color: theme.textPrimary }}>{player.name}</span>
                {active && <span className="progress-turn" style={{ color: theme.accent }}>Lượt</span>}
              </div>
              <div className="progress-markers" aria-label={`${home} quân vào nhà, ${track} quân trên đường`}>
                {horses.map(h => <span key={h.id} title={h.location === 'home' ? 'Vào nhà' : h.location === 'track' ? 'Trên đường' : 'Trong chuồng'}
                  style={{ backgroundColor: h.location === 'stable' ? 'transparent' : player.color,
                    opacity: h.location === 'track' ? 0.55 : 1, borderColor: player.color }} />)}
                <span className="progress-count" style={{ color: theme.textSecondary }}>{home}/4 nhà</span>
              </div>
              <div className="progress-meta" style={{ color: theme.textMuted }}>
                <span>{track} trên đường</span>
                <span className="progress-kicks"><Flag size={11} /> {state.stats[player.id]?.kicks ?? 0} đá</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
