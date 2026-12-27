import { cloneState, createInitialTimeline, type TimelineState } from './engine';
import type { GameConfig, GameCoreState } from './types';
import { THEMES } from '../themes/themes';

export interface Preferences {
  theme: GameConfig['theme'];
  dangerAlert: boolean;
  muted: boolean;
  volume: number;
}
export interface SavedMatch {
  version: 1;
  id: string;
  state: GameCoreState;
  timeline: TimelineState;
  elapsedMs: number;
}
export interface MatchRecord {
  id: string;
  winner: string;
  turns: number;
  elapsedMs: number;
  date: string;
}
export const DEFAULT_PREFERENCES: Preferences = {
  theme: 'royal-wood', dangerAlert: true, muted: false, volume: 0.65,
};
const KEYS = { prefs: 'cocangua.preferences.v1', match: 'cocangua.match.v1', records: 'cocangua.records.v1' };

function read(key: string): unknown {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; }
}
function write(key: string, value: unknown): boolean {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}
function isState(value: unknown): value is GameCoreState {
  if (!value || typeof value !== 'object') return false;
  const s = value as GameCoreState;
  return !!s.config && Object.hasOwn(THEMES, s.config.theme) &&
    Array.isArray(s.config.players) && s.config.players.length >= 2 && s.config.players.length <= 4 &&
    s.config.players.every((p, index) => !!p && p.id === index && typeof p.name === 'string' && typeof p.color === 'string' &&
      [0, 1, 2, 3].includes(p.corner) && (p.type === 'human' || p.type === 'ai')) &&
    [1, 2].includes(s.config.diceMode) && Array.isArray(s.horses) &&
    s.horses.length === s.config.players.length * 4 &&
    s.horses.every(h => !!h && typeof h.id === 'string' && h.playerId >= 0 && h.playerId < s.config.players.length &&
      ['stable', 'track', 'home'].includes(h.location)) && !!s.stats &&
    Number.isInteger(s.currentPlayerIndex) && s.currentPlayerIndex >= 0 &&
    s.currentPlayerIndex < s.config.players.length &&
    ['awaiting-roll', 'awaiting-move', 'finished'].includes(s.phase) &&
    Array.isArray(s.dice) && Array.isArray(s.remainingDice);
}
export function trimTimeline(timeline: TimelineState, limit = 120): TimelineState {
  if (timeline.entries.length <= limit) return timeline;
  const start = Math.max(0, Math.min(timeline.cursor - Math.floor(limit / 2), timeline.entries.length - limit));
  return { entries: timeline.entries.slice(start, start + limit), cursor: timeline.cursor - start };
}
export function loadPreferences(): Preferences {
  const raw = read(KEYS.prefs) as Partial<Preferences> | null;
  if (!raw || typeof raw !== 'object') return DEFAULT_PREFERENCES;
  return {
    theme: raw.theme && raw.theme in THEMES ? raw.theme : DEFAULT_PREFERENCES.theme,
    dangerAlert: typeof raw.dangerAlert === 'boolean' ? raw.dangerAlert : true,
    muted: typeof raw.muted === 'boolean' ? raw.muted : false,
    volume: typeof raw.volume === 'number' && Number.isFinite(raw.volume) ? Math.max(0, Math.min(1, raw.volume)) : 0.65,
  };
}
export function savePreferences(prefs: Preferences): void { write(KEYS.prefs, prefs); }
export function loadMatch(): SavedMatch | null {
  const raw = read(KEYS.match) as Partial<SavedMatch> | null;
  if (!raw || raw.version !== 1 || typeof raw.id !== 'string' || !isState(raw.state)) return null;
  const timeline = raw.timeline;
  const validTimeline = timeline && Array.isArray(timeline.entries) && timeline.entries.length > 0 &&
    Number.isInteger(timeline.cursor) && timeline.cursor >= 0 && timeline.cursor < timeline.entries.length &&
    timeline.entries.every(e => !!e && isState(e.snapshot));
  return {
    version: 1, id: raw.id, state: raw.state,
    timeline: validTimeline ? trimTimeline(timeline) : createInitialTimeline(raw.state),
    elapsedMs: typeof raw.elapsedMs === 'number' && Number.isFinite(raw.elapsedMs) ? Math.max(0, raw.elapsedMs) : 0,
  };
}
export function saveMatch(match: SavedMatch): void {
  const bounded = { ...match, timeline: trimTimeline(match.timeline) };
  if (!write(KEYS.match, bounded)) {
    write(KEYS.match, { ...bounded, timeline: createInitialTimeline(cloneState(match.state)) });
  }
}
export function loadRecords(): MatchRecord[] {
  const raw = read(KEYS.records);
  return Array.isArray(raw) ? raw.filter(r => r && typeof r.id === 'string' && typeof r.winner === 'string' &&
    typeof r.turns === 'number' && typeof r.elapsedMs === 'number' && typeof r.date === 'string').slice(0, 100) : [];
}
export function recordMatch(record: MatchRecord): MatchRecord[] {
  const records = loadRecords();
  if (records.some(r => r.id === record.id)) return records;
  const next = [record, ...records].slice(0, 100);
  write(KEYS.records, next);
  return next;
}
