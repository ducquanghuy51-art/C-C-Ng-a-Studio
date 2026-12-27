import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialGameState, createInitialTimeline } from './engine';
import { DEFAULT_PREFERENCES, loadMatch, loadPreferences, loadRecords, recordMatch, saveMatch, savePreferences, trimTimeline } from './storage';
import type { GameConfig } from './types';

const data = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: (key: string) => data.get(key) ?? null,
  setItem: (key: string, value: string) => { data.set(key, value); },
} });
const config: GameConfig = {
  players: [
    { id: 0, corner: 0, name: 'Đỏ', color: '#C81E32', type: 'human' },
    { id: 1, corner: 2, name: 'Xanh', color: '#1D56B8', type: 'ai' },
  ],
  diceMode: 1, safeStars: false, dangerAlert: true, theme: 'royal-wood',
};

test('Preferences, saved match and records survive a storage round trip', () => {
  data.clear();
  savePreferences({ ...DEFAULT_PREFERENCES, muted: true, volume: 0.3 });
  assert.equal(loadPreferences().muted, true);
  const state = createInitialGameState(config);
  const timeline = createInitialTimeline(state);
  saveMatch({ version: 1, id: 'm1', state, timeline, elapsedMs: 1234 });
  assert.deepEqual(loadMatch()?.state, state);
  assert.equal(loadMatch()?.elapsedMs, 1234);
  const record = { id: 'm1', winner: 'Đỏ', turns: 20, elapsedMs: 1234, date: new Date().toISOString() };
  recordMatch(record);
  recordMatch(record);
  assert.equal(loadRecords().length, 1);
});

test('Invalid saves are ignored and bounded history retains the selected entry', () => {
  data.clear();
  data.set('cocangua.match.v1', '{broken');
  assert.equal(loadMatch(), null);
  const state = createInitialGameState(config);
  const initial = createInitialTimeline(state);
  const entries = Array.from({ length: 200 }, (_, id) => ({ ...initial.entries[0], id }));
  const trimmed = trimTimeline({ entries, cursor: 150 });
  assert.equal(trimmed.entries.length, 120);
  assert.equal(trimmed.entries[trimmed.cursor].id, 150);
});
