import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Pause,
  Play,
  ShieldAlert,
  RotateCcw,
  PlusCircle,
  Palette,
  Bot,
  User,
} from 'lucide-react';
import type { ClubId } from './data/clubs';
import { chooseBestAiMove } from './game/ai';
import {
  CORNER_START_INDEX,
  getHomeStepPixel,
  getStableSlotPixel,
  getTrackPixel,
  resolveBoardPointRef,
  type Point2D,
} from './game/boardGeometry';
import {
  applyMove,
  applyRoll,
  createInitialGameState,
  createInitialTimeline,
  formatTimeStamp,
  getCurrentPlayer,
  getDangerousHorseIds,
  getLegalMoves,
  jumpTimeline,
  pushTimelineEntry,
  redoTimeline,
  rollDiceValues,
  undoTimeline,
  type TimelineState,
} from './game/engine';
import type {
  CelebrationEffect,
  GameConfig,
  GameCoreState,
  KickEffect,
  MoveOption,
} from './game/types';
import { THEME_LIST, THEMES, type ThemeId } from './themes/themes';
import { DEFAULT_PLAYER_COLORS } from './utils/color';
import { soundEngine } from './utils/sound';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { gameFeedback } from './utils/haptics';
import {
  loadPreferences, savePreferences, loadMatch, saveMatch, loadRecords, recordMatch,
  type SavedMatch, type MatchRecord,
} from './game/storage';
import { DiceTray, type TwoDiceFilterMode } from './components/DiceTray';
import { HistoryPanel } from './components/HistoryPanel';
import { MiniHorsePreview } from './components/HorseSvg';
import {
  LudoBoard,
  type ActiveFlybackAnimation,
  type ActiveHopAnimation,
} from './components/LudoBoard';
import { VictoryModal } from './components/Modals';
import { SetupScreen } from './components/SetupScreen';

type AppScreen = 'title' | 'playing' | 'paused' | 'gameover';

function createDefaultConfig(): GameConfig {
  return {
    players: [
      { id: 0, corner: 0, name: 'Đội Đỏ', color: DEFAULT_PLAYER_COLORS[0], clubId: 'none', type: 'human' },
      { id: 1, corner: 1, name: 'Đội Xanh', color: DEFAULT_PLAYER_COLORS[1], clubId: 'none', type: 'ai' },
      { id: 2, corner: 2, name: 'Đội Vàng', color: DEFAULT_PLAYER_COLORS[2], clubId: 'none', type: 'ai' },
      { id: 3, corner: 3, name: 'Đội Lục', color: DEFAULT_PLAYER_COLORS[3], clubId: 'none', type: 'ai' },
    ],
    diceMode: 1,
    safeStars: false,
    dangerAlert: true,
    theme: 'royal-wood',
  };
}

function shouldAutostart(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('autostart') === '1';
}

export default function App() {
  const [preferences] = useState(loadPreferences);
  const [bootMatch] = useState(loadMatch);
  const [config, setConfig] = useState<GameConfig>(() => bootMatch?.state.config ??
    { ...createDefaultConfig(), theme: preferences.theme, dangerAlert: preferences.dangerAlert });
  const [themeId, setThemeId] = useState<ThemeId>(preferences.theme);
  const [screen, setScreen] = useState<AppScreen>(() =>
    shouldAutostart() ? 'playing' : 'title'
  );

  const [gameState, setGameState] = useState<GameCoreState>(() =>
    bootMatch?.state ?? createInitialGameState(config)
  );
  const [timeline, setTimeline] = useState<TimelineState>(() =>
    bootMatch?.timeline ?? createInitialTimeline(createInitialGameState(config))
  );

  // Live UI & FX state
  const [isRolling, setIsRolling] = useState(false);
  const [displayDice, setDisplayDice] = useState<number[]>([]);
  const [rollSequenceId, setRollSequenceId] = useState<number>(0);
  const [statusMessage, setStatusMessage] = useState<string>(
    'Sẵn sàng — Nhấn Tung Xúc Xắc để bắt đầu lượt đầu tiên.'
  );
  const [twoDiceFilter, setTwoDiceFilter] = useState<TwoDiceFilterMode>('auto');
  const [showDangerAlert, setShowDangerAlert] = useState<boolean>(preferences.dangerAlert);
  const [muted, setMuted] = useState<boolean>(preferences.muted);
  const [volume, setVolume] = useState<number>(preferences.volume);
  const [hasSavedMatch, setHasSavedMatch] = useState(!!bootMatch);
  const [records, setRecords] = useState<MatchRecord[]>(loadRecords);
  const savedMatchRef = useRef<SavedMatch | null>(bootMatch);
  const wasInMatchRef = useRef(false);
  const matchIdRef = useRef(bootMatch?.id ?? '');
  const elapsedRef = useRef(bootMatch?.elapsedMs ?? 0);
  const activeSinceRef = useRef<number | null>(null);
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const stateRef = useRef(gameState);
  stateRef.current = gameState;
  const [aiPausedForHistory, setAiPausedForHistory] = useState<boolean>(false);

  // Animation & Visual FX states
  const [hopAnim, setHopAnim] = useState<ActiveHopAnimation | null>(null);
  const [flybackAnim, setFlybackAnim] = useState<ActiveFlybackAnimation | null>(null);
  const [kickEffect, setKickEffect] = useState<KickEffect | null>(null);
  const [celebration, setCelebration] = useState<CelebrationEffect | null>(null);
  const [isShaking, setIsShaking] = useState<boolean>(false);

  // Cancellation token ref so Undo / Redo / Restart / Pause cleanly aborts any active animation or AI timer
  const runEpochRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const fxIdRef = useRef<number>(1);
  const rollSeqRef = useRef<number>(0);
  const pendingRollRef = useRef<{
    seqId: number;
    commit: () => void;
    fallbackTimer: number;
  } | null>(null);

  const theme = THEMES[themeId];
  const currentPlayer = getCurrentPlayer(gameState);

  // Mirror state to document.body.dataset.state for accessibility & automation
  useEffect(() => {
    document.body.dataset.state = screen;
    window.scrollTo(0, 0);
  }, [screen]);

  useEffect(() => {
    const header = document.querySelector<HTMLElement>('[data-game-header]');
    if (!header) return;
    const measure = () => document.documentElement.style.setProperty('--game-header-height', `${header.getBoundingClientRect().height}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty('--game-header-height');
    };
  }, [screen]);

  // Sync audio controls
  useEffect(() => {
    soundEngine.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    soundEngine.setVolume(volume);
  }, [volume]);

  useEffect(() => {
    savePreferences({ theme: themeId, dangerAlert: showDangerAlert, muted, volume });
  }, [themeId, showDangerAlert, muted, volume]);

  const getElapsed = useCallback(() => elapsedRef.current +
    (activeSinceRef.current === null ? 0 : Math.max(0, performance.now() - activeSinceRef.current)), []);

  useEffect(() => {
    if (screen !== 'playing') return;
    activeSinceRef.current = performance.now();
    return () => {
      elapsedRef.current = getElapsed();
      activeSinceRef.current = null;
    };
  }, [screen, getElapsed]);

  useEffect(() => {
    if ((screen === 'title' && !wasInMatchRef.current) || !matchIdRef.current) return;
    wasInMatchRef.current = screen !== 'title';
    const match: SavedMatch = {
      version: 1, id: matchIdRef.current, elapsedMs: getElapsed(), timeline,
      state: { ...gameState, config: { ...gameState.config, theme: themeId, dangerAlert: showDangerAlert } },
    };
    savedMatchRef.current = match;
    saveMatch(match);
    setHasSavedMatch(true);
    if (gameState.phase === 'finished' && gameState.winnerId !== null) {
      const winner = gameState.config.players.find(p => p.id === gameState.winnerId);
      if (winner) setRecords(recordMatch({
        id: match.id, winner: winner.name, turns: gameState.turnNumber,
        elapsedMs: match.elapsedMs, date: new Date().toISOString(),
      }));
    }
  }, [screen, gameState, timeline, themeId, showDangerAlert, getElapsed]);

  const cancelPendingWork = useCallback(() => {
    runEpochRef.current += 1;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (pendingRollRef.current) {
      window.clearTimeout(pendingRollRef.current.fallbackTimer);
      pendingRollRef.current = null;
    }
    setIsRolling(false);
    setHopAnim(null);
    setFlybackAnim(null);
  }, []);

  const pauseGame = useCallback(() => {
    if (screenRef.current !== 'playing') return;
    cancelPendingWork();
    setDisplayDice(stateRef.current.dice);
    setKickEffect(null);
    setCelebration(null);
    setScreen('paused');
  }, [cancelPendingWork]);

  useEffect(() => {
    const onVisibility = () => { if (document.hidden) pauseGame(); };
    document.addEventListener('visibilitychange', onVisibility);
    let disposed = false;
    const handles: { remove: () => Promise<void> }[] = [];
    if (Capacitor.isNativePlatform()) {
      const add = (promise: Promise<{ remove: () => Promise<void> }>) => {
        void promise.then(handle => { if (disposed) void handle.remove(); else handles.push(handle); }).catch(() => {});
      };
      add(CapacitorApp.addListener('appStateChange', ({ isActive }) => { if (!isActive) pauseGame(); }));
      add(CapacitorApp.addListener('backButton', () => {
        if (screenRef.current === 'playing') pauseGame();
        else if (screenRef.current === 'paused' || screenRef.current === 'gameover') setScreen('title');
        else void CapacitorApp.exitApp();
      }));
    }
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisibility);
      handles.forEach(h => { void h.remove(); });
    };
  }, [pauseGame]);

  const legalMoves = useMemo(() => getLegalMoves(gameState), [gameState]);

  const dangerHorseIds = useMemo(() => {
    if (!showDangerAlert) return new Set<string>();
    return getDangerousHorseIds(gameState);
  }, [gameState, showDangerAlert]);

  // Determine effective 2-dice filter mode so clickable horses map cleanly to 1 move per horse
  const effectiveTwoDiceFilter = useMemo<TwoDiceFilterMode>(() => {
    if (gameState.config.diceMode !== 2 || gameState.remainingDice.length !== 2) {
      return 'auto';
    }
    const hasDeploy = legalMoves.some((m) => m.kind === 'deploy');
    const hasCombine = legalMoves.some(
      (m) => m.kind !== 'deploy' && m.diceIndices.length === 2
    );
    const hasDie0 = legalMoves.some(
      (m) => m.diceIndices.length === 1 && m.diceIndices[0] === 0
    );
    const hasDie1 = legalMoves.some(
      (m) => m.diceIndices.length === 1 && m.diceIndices[0] === 1
    );

    if (twoDiceFilter === 'deploy' && hasDeploy) return 'deploy';
    if (twoDiceFilter === 'combine' && hasCombine) return 'combine';
    if (twoDiceFilter === 'die0' && hasDie0) return 'die0';
    if (twoDiceFilter === 'die1' && hasDie1) return 'die1';

    if (hasDeploy) return 'deploy';
    if (hasCombine) return 'combine';
    if (hasDie0) return 'die0';
    if (hasDie1) return 'die1';
    return 'auto';
  }, [gameState.config.diceMode, gameState.remainingDice.length, legalMoves, twoDiceFilter]);

  const filteredMoves = useMemo(() => {
    if (screen !== 'playing' || isRolling || hopAnim || currentPlayer.type === 'ai') return [];
    if (gameState.config.diceMode !== 2 || gameState.remainingDice.length !== 2) {
      return legalMoves;
    }
    switch (effectiveTwoDiceFilter) {
      case 'deploy':
        return legalMoves.filter((m) => m.kind === 'deploy');
      case 'combine':
        return legalMoves.filter((m) => m.kind !== 'deploy' && m.diceIndices.length === 2);
      case 'die0':
        return legalMoves.filter((m) => m.diceIndices.length === 1 && m.diceIndices[0] === 0);
      case 'die1':
        return legalMoves.filter((m) => m.diceIndices.length === 1 && m.diceIndices[0] === 1);
      default:
        return legalMoves;
    }
  }, [
    screen,
    isRolling,
    hopAnim,
    currentPlayer.type,
    gameState.config.diceMode,
    gameState.remainingDice.length,
    legalMoves,
    effectiveTwoDiceFilter,
  ]);

  const startFreshMatch = useCallback(
    (nextConfig: GameConfig) => {
      cancelPendingWork();
      matchIdRef.current = globalThis.crypto?.randomUUID?.() ?? `match-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      elapsedRef.current = 0;
      if (activeSinceRef.current !== null) activeSinceRef.current = performance.now();
      const normalizedConfig: GameConfig = {
        ...nextConfig,
        theme: nextConfig.theme,
      };
      const initial = createInitialGameState(normalizedConfig);
      const initialTl = createInitialTimeline(initial);
      setConfig(normalizedConfig);
      setThemeId(normalizedConfig.theme);
      setShowDangerAlert(normalizedConfig.dangerAlert);
      setGameState(initial);
      setTimeline(initialTl);
      setDisplayDice([]);
      setTwoDiceFilter('auto');
      setAiPausedForHistory(false);
      setKickEffect(null);
      setCelebration(null);
      setStatusMessage(
        `Lượt của ${initial.config.players[0].name} — Tung xúc xắc để xuất quân!`
      );
      setScreen('playing');
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    },
    [cancelPendingWork]
  );

  const resumeSavedMatch = useCallback(() => {
    const saved = savedMatchRef.current;
    if (!saved) return;
    cancelPendingWork();
    matchIdRef.current = saved.id;
    elapsedRef.current = saved.elapsedMs;
    const restored = saved.state;
    setConfig(restored.config);
    setThemeId(restored.config.theme);
    setShowDangerAlert(restored.config.dangerAlert);
    setGameState(restored);
    setTimeline(saved.timeline);
    setDisplayDice(restored.dice);
    setTwoDiceFilter('auto');
    setAiPausedForHistory(false);
    setStatusMessage(restored.phase === 'finished' ? 'Ván đấu đã kết thúc.' :
      `Lượt của ${getCurrentPlayer(restored).name} — ${restored.phase === 'awaiting-roll' ? 'Tung xúc xắc.' : 'Chọn quân ngựa.'}`);
    setScreen(restored.phase === 'finished' ? 'gameover' : 'playing');
  }, [cancelPendingWork]);

  /** Smoothly animate a horse hopping step-by-step along pathPoints */
  const animateHopPath = useCallback(
    (horseId: string, points: Point2D[], epoch: number): Promise<boolean> => {
      return new Promise((resolve) => {
        if (points.length < 2) {
          resolve(true);
          return;
        }
        const totalSegments = points.length - 1;
        const msPerHop = totalSegments > 5 ? 115 : 155;
        let segIdx = 0;
        let segStart = performance.now();

        soundEngine.playHop(0);

        const tick = (now: number) => {
          if (runEpochRef.current !== epoch) {
            resolve(false);
            return;
          }
          const elapsed = now - segStart;
          const t = Math.min(1, elapsed / msPerHop);
          // Ease out-in smoothly
          const easeT = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

          const p0 = points[segIdx];
          const p1 = points[segIdx + 1];
          const x = p0.x + (p1.x - p0.x) * easeT;
          const y = p0.y + (p1.y - p0.y) * easeT;
          const hopLift = Math.sin(t * Math.PI);

          setHopAnim({ horseId, x, y, hopLift });

          if (t < 1) {
            rafRef.current = requestAnimationFrame(tick);
          } else {
            segIdx += 1;
            if (segIdx < totalSegments) {
              segStart = now;
              soundEngine.playHop(segIdx);
              rafRef.current = requestAnimationFrame(tick);
            } else {
              setHopAnim(null);
              rafRef.current = null;
              resolve(true);
            }
          }
        };

        rafRef.current = requestAnimationFrame(tick);
      });
    },
    []
  );

  /** Animate kicked opponent horse spinning in a dramatic arc back to its corner stable */
  const animateFlyback = useCallback(
    (
      horseId: string,
      color: string,
      clubId: ClubId | undefined,
      horseNumber: number,
      playerName: string,
      fromPt: Point2D,
      toPt: Point2D,
      epoch: number
    ): Promise<void> => {
      return new Promise((resolve) => {
        const duration = 560;
        const start = performance.now();

        const tick = (now: number) => {
          if (runEpochRef.current !== epoch) {
            setFlybackAnim(null);
            resolve();
            return;
          }
          const t = Math.min(1, (now - start) / duration);
          const ease = 1 - Math.pow(1 - t, 3);
          const x = fromPt.x + (toPt.x - fromPt.x) * ease;
          const y = fromPt.y + (toPt.y - fromPt.y) * ease;
          const hopLift = Math.sin(t * Math.PI) * 2.4;
          const spinDeg = t * 540;

          setFlybackAnim({
            horseId,
            color,
            clubId,
            horseNumber,
            playerName,
            x,
            y,
            hopLift,
            spinDeg,
          });

          if (t < 1) {
            rafRef.current = requestAnimationFrame(tick);
          } else {
            setFlybackAnim(null);
            rafRef.current = null;
            resolve();
          }
        };

        rafRef.current = requestAnimationFrame(tick);
      });
    },
    []
  );

  /** Execute a selected MoveOption with step-by-step hop animation, FX, sound, and history commit */
  const executeMove = useCallback(
    async (stateSnapshot: GameCoreState, move: MoveOption) => {
      const epoch = runEpochRef.current;
      const points = move.pathPoints.map(resolveBoardPointRef);
      const actingPlayer = getCurrentPlayer(stateSnapshot);
      gameFeedback('move');

      if (move.kind === 'deploy') {
        soundEngine.playDeploy();
      }

      const completed = await animateHopPath(move.horseId, points, epoch);
      if (!completed || runEpochRef.current !== epoch) return;

      const result = applyMove(stateSnapshot, move);

      // Trigger Kick FX (Shockwave + Board Shake + Banner + Flyback + Audio)
      if (result.kickedHorse && result.kickedPlayer) {
        gameFeedback('kick');
        const collisionTrackIdx =
          (CORNER_START_INDEX[actingPlayer.corner] + result.movedHorse.progress) % 56;
        const fromPt = getTrackPixel(collisionTrackIdx);
        const toPt = getStableSlotPixel(
          result.kickedPlayer.corner,
          result.kickedHorse.stableSlot
        );

        soundEngine.playKick();
        setIsShaking(true);
        const fxId = fxIdRef.current++;
        setKickEffect({
          id: fxId,
          trackIndex: collisionTrackIdx,
          attackerColor: actingPlayer.color,
          victimColor: result.kickedPlayer.color,
          attackerName: actingPlayer.name,
          victimName: result.kickedPlayer.name,
          victimHorseLabel: `Ngựa #${result.kickedHorse.index}`,
        });

        setTimeout(() => {
          setIsShaking(false);
        }, 460);
        setTimeout(() => {
          setKickEffect((curr) => (curr?.id === fxId ? null : curr));
        }, 1500);

        // Commit state immediately so board shows attacker in place while victim flies home
        setGameState(result.nextState);
        void animateFlyback(
          result.kickedHorse.id,
          result.kickedPlayer.color,
          result.kickedPlayer.clubId,
          result.kickedHorse.index,
          result.kickedPlayer.name,
          fromPt,
          toPt,
          epoch
        );
      } else {
        setGameState(result.nextState);
      }

      // Trigger Home Climb / Victory Celebration
      if (result.actionType === 'win') {
        gameFeedback('win');
        soundEngine.playVictory();
        const fxId = fxIdRef.current++;
        setCelebration({
          id: fxId,
          x: 400,
          y: 400,
          color: actingPlayer.color,
          intensity: 'win',
        });
        setScreen('gameover');
      } else if (result.actionType === 'home') {
        soundEngine.playHomeClimb(result.movedHorse.homeStep);
        const homePt = getHomeStepPixel(actingPlayer.corner, result.movedHorse.homeStep);
        const fxId = fxIdRef.current++;
        setCelebration({
          id: fxId,
          x: homePt.x,
          y: homePt.y,
          color: actingPlayer.color,
          intensity: 'home',
        });
        setTimeout(() => {
          setCelebration((curr) => (curr?.id === fxId ? null : curr));
        }, 1250);
      }

      // Commit History Snapshot
      setTimeline((prev) =>
        pushTimelineEntry(
          prev,
          {
            turnNumber: stateSnapshot.turnNumber,
            timestamp: formatTimeStamp(),
            playerId: actingPlayer.id,
            playerName: actingPlayer.name,
            playerColor: actingPlayer.color,
            dice: [...stateSnapshot.dice],
            actionType: result.actionType,
            description: result.logText,
          },
          result.nextState
        )
      );

      setTwoDiceFilter('auto');
      setAiPausedForHistory(false);

      // Update descriptive live status
      if (result.actionType === 'win') {
        setStatusMessage(`${actingPlayer.name} đã chiến thắng tuyệt đối!`);
      } else if (!result.turnEnded) {
        setStatusMessage(
          `${actingPlayer.name} còn xúc xắc [${result.nextState.remainingDice.join('-')}] — Chọn tiếp quân ngựa.`
        );
      } else if (result.bonusTurnGranted) {
        setStatusMessage(
          `${actingPlayer.name} được thưởng thêm 1 lượt tung xúc xắc!`
        );
      } else {
        const nextPlayer = getCurrentPlayer(result.nextState);
        setStatusMessage(`Tới lượt ${nextPlayer.name} — Tung xúc xắc.`);
      }
    },
    [animateHopPath, animateFlyback]
  );

  /** Roll Three.js 3D rigid-body dice, sync bounce clacks, and commit exact top face on physical rest */
  const performRoll = useCallback((stateSnapshot: GameCoreState) => {
    if (stateSnapshot.phase !== 'awaiting-roll') return;
    const epoch = runEpochRef.current;
    const actingPlayer = getCurrentPlayer(stateSnapshot);
    gameFeedback('roll');

    // Pre-roll target result so Three.js rigid-body physics tumbles freely & settles with exact TOP (+Y) face
    const finalDice = rollDiceValues(stateSnapshot.config.diceMode);
    const nextSeqId = rollSeqRef.current + 1;
    rollSeqRef.current = nextSeqId;

    if (pendingRollRef.current) {
      window.clearTimeout(pendingRollRef.current.fallbackTimer);
      pendingRollRef.current = null;
    }

    let committed = false;
    const commitRoll = () => {
      if (committed || runEpochRef.current !== epoch) return;
      committed = true;
      if (pendingRollRef.current?.seqId === nextSeqId) {
        window.clearTimeout(pendingRollRef.current.fallbackTimer);
        pendingRollRef.current = null;
      }
      setIsRolling(false);

      const rollRes = applyRoll(stateSnapshot, finalDice);
      setGameState(rollRes.nextState);
      setTwoDiceFilter('auto');

      if (rollRes.autoSkipped) {
        soundEngine.playSkip();
        setStatusMessage(rollRes.logText);
        setTimeline((prev) =>
          pushTimelineEntry(
            prev,
            {
              turnNumber: stateSnapshot.turnNumber,
              timestamp: formatTimeStamp(),
              playerId: actingPlayer.id,
              playerName: actingPlayer.name,
              playerColor: actingPlayer.color,
              dice: finalDice,
              actionType: 'skip',
              description: rollRes.logText,
            },
            rollRes.nextState
          )
        );
      } else {
        const diceStr =
          finalDice.length === 2 ? `[${finalDice[0]} - ${finalDice[1]}]` : `[${finalDice[0]}]`;
        setStatusMessage(
          actingPlayer.type === 'human'
            ? `${actingPlayer.name} tung ${diceStr} — Chọn 1 trong ${
                new Set(rollRes.legalMoves.map((m) => m.horseId)).size
              } quân ngựa phát sáng.`
            : `${actingPlayer.name} tung ${diceStr} — Đang tính nước đi...`
        );
      }
    };

    const fallbackTimer = window.setTimeout(commitRoll, 1900);
    pendingRollRef.current = { seqId: nextSeqId, commit: commitRoll, fallbackTimer };

    setIsRolling(true);
    setAiPausedForHistory(false);
    setDisplayDice(finalDice);
    setRollSequenceId(nextSeqId);
    setStatusMessage(`${actingPlayer.name} đang tung xúc xắc 3D...`);
  }, []);

  const handleDiceBounce = useCallback(
    (intensity: number, kind: 'floor' | 'wall' | 'die') => {
      soundEngine.playDiceBounce(intensity, kind);
    },
    []
  );

  const handleDiceSettled = useCallback((seqId: number) => {
    if (pendingRollRef.current && pendingRollRef.current.seqId === seqId) {
      pendingRollRef.current.commit();
    }
  }, []);

  // Human clicks Roll button
  const handleHumanRoll = useCallback(() => {
    if (screen !== 'playing' || isRolling || hopAnim) return;
    if (gameState.phase !== 'awaiting-roll') return;
    if (currentPlayer.type !== 'human') return;
    performRoll(gameState);
  }, [screen, isRolling, hopAnim, gameState, currentPlayer.type, performRoll]);

  // Human clicks a highlighted horse on the SVG board
  const handleSelectHorseMove = useCallback(
    (horseId: string) => {
      if (screen !== 'playing' || isRolling || hopAnim) return;
      if (currentPlayer.type !== 'human') return;
      const move = filteredMoves.find((m) => m.horseId === horseId);
      if (!move) return;
      void executeMove(gameState, move);
    },
    [screen, isRolling, hopAnim, currentPlayer.type, filteredMoves, executeMove, gameState]
  );

  // Automatic AI Bot turn driver
  useEffect(() => {
    if (screen !== 'playing' || isRolling || hopAnim || aiPausedForHistory) return;
    if (gameState.phase === 'finished') return;
    if (currentPlayer.type !== 'ai') return;

    const epoch = runEpochRef.current;

    if (gameState.phase === 'awaiting-roll') {
      const timer = window.setTimeout(() => {
        if (runEpochRef.current !== epoch) return;
        performRoll(gameState);
      }, 620);
      return () => window.clearTimeout(timer);
    }

    if (gameState.phase === 'awaiting-move') {
      const timer = window.setTimeout(() => {
        if (runEpochRef.current !== epoch) return;
        const bestMove = chooseBestAiMove(gameState);
        if (bestMove) {
          void executeMove(gameState, bestMove);
        }
      }, 680);
      return () => window.clearTimeout(timer);
    }
  }, [
    screen,
    isRolling,
    hopAnim,
    aiPausedForHistory,
    gameState,
    currentPlayer.type,
    performRoll,
    executeMove,
  ]);

  // Time-Travel Handlers (Undo / Redo / Jump to Any History Step)
  const applyTimelineRestore = useCallback(
    (nextTl: TimelineState) => {
      cancelPendingWork();
      const restoredEntry = nextTl.entries[nextTl.cursor];
      const restoredState = restoredEntry.snapshot;
      setTimeline(nextTl);
      setGameState(restoredState);
      setDisplayDice(restoredState.dice);
      setTwoDiceFilter('auto');
      setKickEffect(null);
      setCelebration(null);
      setScreen(restoredState.phase === 'finished' ? 'gameover' : 'playing');

      const restoredPlayer = getCurrentPlayer(restoredState);
      // Pause AI briefly when time-traveling onto an AI turn so the user can inspect or step further cleanly
      if (restoredPlayer.type === 'ai' && restoredState.phase !== 'finished') {
        setAiPausedForHistory(true);
        setStatusMessage(
          `Đã tua về mốc #${nextTl.cursor} (Lượt ${restoredPlayer.name}) — Nhấn "Cho Máy đi tiếp" để tiếp tục.`
        );
      } else {
        setAiPausedForHistory(false);
        setStatusMessage(
          `Đã tua về mốc #${nextTl.cursor} — Tới lượt ${restoredPlayer.name}.`
        );
      }
    },
    [cancelPendingWork]
  );

  const handleUndo = useCallback(() => {
    if (timeline.cursor <= 0) return;
    applyTimelineRestore(undoTimeline(timeline));
  }, [timeline, applyTimelineRestore]);

  const handleRedo = useCallback(() => {
    if (timeline.cursor >= timeline.entries.length - 1) return;
    applyTimelineRestore(redoTimeline(timeline));
  }, [timeline, applyTimelineRestore]);

  const handleJumpHistory = useCallback(
    (idx: number) => {
      if (idx === timeline.cursor) return;
      applyTimelineRestore(jumpTimeline(timeline, idx));
    },
    [timeline, applyTimelineRestore]
  );

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if (screen === 'title') {
        if (!isInput && (e.key === 'Enter' || e.key === ' ')) {
          const startBtn = document.querySelector<HTMLButtonElement>('[data-start="true"]');
          if (startBtn) {
            e.preventDefault();
            startBtn.click();
          }
        }
        return;
      }

      if (e.key === 'Escape' || (!isInput && e.key.toLowerCase() === 'p')) {
        if (screen === 'playing') {
          e.preventDefault();
          pauseGame();
        } else if (screen === 'paused') {
          e.preventDefault();
          setScreen('playing');
        }
        return;
      }

      if (screen !== 'playing' || isInput) return;

      if (e.key === ' ') {
        e.preventDefault();
        handleHumanRoll();
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        setMuted((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, handleHumanRoll, handleUndo, handleRedo, pauseGame]);

  // Title / Setup Screen
  if (screen === 'title') {
    return (
      <SetupScreen
        initialConfig={{ ...config, theme: themeId }}
        onStartGame={startFreshMatch}
        onThemePreviewChange={setThemeId}
        onResume={hasSavedMatch ? resumeSavedMatch : undefined}
        records={records}
      />
    );
  }

  // Active Playing / Paused / Victory Studio Shell
  return (
    <div
      data-game-shell
      className="min-h-screen w-full transition-colors duration-300 flex flex-col"
      style={{ backgroundColor: theme.appBg, color: theme.textPrimary }}
    >
      {/* Compact Game Utility Bar (No website nav chrome — pure tabletop controls) */}
      <div
        data-game-header
        className="w-full border-b px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-3"
        style={{
          backgroundColor: theme.panelBg,
          borderColor: theme.panelBorder,
        }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="font-display text-lg font-extrabold tracking-tight whitespace-nowrap">
            Cờ Cá Ngựa Studio
          </span>
          <span
            className="hidden sm:inline text-xs font-mono-num whitespace-nowrap"
            style={{ color: theme.textMuted }}
          >
            · Lượt #{gameState.turnNumber} · {gameState.config.safeStars ? 'Có ô Sao' : 'Chuẩn 56 ô'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-end">
          {/* Quick Instant Theme Switcher */}
          <div
            className="flex items-center gap-1 p-0.5 rounded-lg border shrink-0"
            style={{
              backgroundColor: theme.panelBgSubtle,
              borderColor: theme.panelBorder,
            }}
            role="group"
            aria-label="Chuyển đổi giao diện bàn cờ"
          >
            <Palette className="w-3.5 h-3.5 ml-1.5 hidden xl:block" style={{ color: theme.textMuted }} />
            {THEME_LIST.map((t) => {
              const active = t.id === themeId;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setThemeId(t.id)}
                  title={t.name}
                  aria-label={`Chủ đề ${t.name}`}
                  aria-pressed={active}
                  className="px-1.5 xl:px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: active ? theme.accent : 'transparent',
                    color: active ? theme.accentText : theme.textSecondary,
                  }}
                >
                  <span className="hidden xl:inline">{t.name}</span>
                  <span
                    className="xl:hidden block w-3.5 h-3.5 rounded-sm border"
                    style={{
                      backgroundColor: t.boardOuterBg,
                      borderColor: t.boardFrameStroke,
                    }}
                  />
                </button>
              );
            })}
          </div>

          {/* Danger Alert Toggle */}
          <button
            type="button"
            onClick={() => setShowDangerAlert((v) => !v)}
            aria-pressed={showDangerAlert}
            title="Bật/tắt cảnh báo nguy hiểm"
            aria-label="Bật hoặc tắt cảnh báo nguy hiểm"
            className="px-2 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            style={{
              backgroundColor: showDangerAlert ? theme.panelBgSubtle : 'transparent',
              borderColor: showDangerAlert ? '#EF4444' : theme.panelBorder,
              color: showDangerAlert ? (theme.isDark ? '#FCA5A5' : '#B91C1C') : theme.textMuted,
            }}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Cảnh báo</span>
          </button>

          {/* Audio Mute + Volume Slider */}
          <div
            className="flex items-center gap-1.5 px-2 py-1 rounded-lg border shrink-0"
            style={{
              backgroundColor: theme.panelBgSubtle,
              borderColor: theme.panelBorder,
            }}
          >
            <button
              type="button"
              onClick={() => setMuted((v) => !v)}
              aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
              title="Bật/tắt âm thanh (M)"
              className="p-0.5 cursor-pointer"
              style={{ color: muted ? theme.textMuted : theme.accent }}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={(e) => {
                const v = Number(e.target.value);
                setVolume(v);
                if (v > 0 && muted) setMuted(false);
              }}
              aria-label="Âm lượng hiệu ứng"
              className="hidden md:block w-14 h-1.5 accent-amber-500 cursor-pointer"
            />
          </div>

          {/* Direct Game Controls: Tạm dừng / Tiếp tục, Chơi lại từ đầu, Chơi ván mới */}
          <button
            type="button"
            onClick={() => screen === 'paused' ? setScreen('playing') : pauseGame()}
            title={screen === 'paused' ? 'Tiếp tục ván đấu (Esc)' : 'Tạm dừng ván đấu (Esc)'}
            aria-label={screen === 'paused' ? 'Tiếp tục' : 'Tạm dừng'}
            data-testid="pause-toggle-btn"
            className="px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            style={{
              backgroundColor:
                screen === 'paused' ? theme.accent : theme.panelBgSubtle,
              borderColor:
                screen === 'paused' ? theme.accent : theme.panelBorder,
              color: screen === 'paused' ? theme.accentText : theme.textPrimary,
            }}
          >
            {screen === 'paused' ? (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Tiếp tục</span>
              </>
            ) : (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>Tạm dừng</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              startFreshMatch({
                ...config,
                theme: themeId,
                dangerAlert: showDangerAlert,
              })
            }
            title="Chơi lại từ đầu với cấu hình hiện tại"
            aria-label="Chơi lại từ đầu"
            data-testid="restart-match-btn"
            className="px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            style={{
              backgroundColor: theme.panelBgSubtle,
              borderColor: theme.panelBorder,
              color: theme.textPrimary,
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Chơi lại từ đầu</span>
          </button>

          <button
            type="button"
            onClick={() => {
              cancelPendingWork();
              setScreen('title');
            }}
            title="Quay về cài đặt để chơi ván mới"
            aria-label="Chơi ván mới"
            data-testid="new-match-btn"
            className="px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            style={{
              backgroundColor: theme.panelBgSubtle,
              borderColor: theme.panelBorder,
              color: theme.textPrimary,
            }}
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Chơi ván mới</span>
          </button>
        </div>
      </div>

      {/* Main 3-Zone Responsive Studio Arena */}
      <main data-game-arena className="flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-5 py-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Center Board (Rendered first on mobile for immediate focus, col-span-6 on desktop) */}
        <div data-board-column className="order-1 lg:order-2 lg:col-span-6 flex flex-col items-center justify-center">
          <LudoBoard
            state={gameState}
            theme={theme}
            legalMoves={legalMoves}
            filteredMoves={filteredMoves}
            dangerHorseIds={dangerHorseIds}
            showDangerAlert={showDangerAlert}
            hopAnim={hopAnim}
            flybackAnim={flybackAnim}
            kickEffect={kickEffect}
            celebration={celebration}
            isShaking={isShaking}
            onSelectHorseMove={handleSelectHorseMove}
          />
        </div>

        {/* Left Control & Dice Column (order-2 on mobile so Dice sits right below Board!) */}
        <div data-controls-column className="order-2 lg:order-1 lg:col-span-3 space-y-4">
          <DiceTray
            theme={theme}
            diceMode={gameState.config.diceMode}
            diceValues={displayDice.length > 0 ? displayDice : gameState.dice}
            remainingDice={gameState.remainingDice}
            rollSequenceId={rollSequenceId}
            isRolling={isRolling}
            phase={gameState.phase}
            currentPlayer={currentPlayer}
            statusMessage={statusMessage}
            legalMoves={legalMoves}
            selectableMoves={filteredMoves}
            twoDiceFilter={effectiveTwoDiceFilter}
            aiPausedForHistory={aiPausedForHistory}
            isPaused={screen === 'paused'}
            onChangeTwoDiceFilter={setTwoDiceFilter}
            onRoll={handleHumanRoll}
            onSelectHorse={handleSelectHorseMove}
            onResumeAi={() => setAiPausedForHistory(false)}
            onDiceBounce={handleDiceBounce}
            onDiceSettled={handleDiceSettled}
          />

          {/* Players Scoreboard & Horse Progress */}
          <section
            className="rounded-2xl border p-4 space-y-2.5"
            style={{
              backgroundColor: theme.panelBg,
              borderColor: theme.panelBorder,
            }}
            aria-label="Tiến độ các đội quân"
          >
            <h2 className="text-xs font-bold" style={{ color: theme.textSecondary }}>
              Bảng tiến độ các đội
            </h2>
            <div className="space-y-2">
              {gameState.config.players.map((p, idx) => {
                const isTurn = idx === gameState.currentPlayerIndex && gameState.phase !== 'finished';
                const pHorses = gameState.horses.filter((h) => h.playerId === p.id);
                const homeSteps = pHorses
                  .filter((h) => h.location === 'home')
                  .map((h) => h.homeStep)
                  .sort((a, b) => b - a);
                const onTrackCount = pHorses.filter((h) => h.location === 'track').length;
                const kicks = gameState.stats[p.id]?.kicks ?? 0;

                return (
                  <div
                    key={p.id}
                    className="p-2.5 rounded-xl border flex items-center gap-2.5 transition-colors"
                    style={{
                      backgroundColor: isTurn ? theme.panelBgSubtle : 'transparent',
                      borderColor: isTurn ? p.color : theme.panelBorder,
                    }}
                  >
                    <MiniHorsePreview
                      color={p.color}
                      clubId={p.clubId}
                      isDark={theme.isDark}
                      themeId={theme.id}
                      size={38}
                      number={idx + 1}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-bold truncate flex items-center gap-1">
                          {p.type === 'ai' ? (
                            <Bot className="w-3 h-3 shrink-0" style={{ color: theme.textMuted }} />
                          ) : (
                            <User className="w-3 h-3 shrink-0" style={{ color: theme.textMuted }} />
                          )}
                          <span className="truncate">{p.name}</span>
                        </span>
                        <span
                          className="text-[11px] font-mono-num shrink-0"
                          style={{ color: theme.textMuted }}
                        >
                          Đá: {kicks}
                        </span>
                      </div>
                      <div
                        className="text-[11px] font-mono-num mt-0.5 flex items-center gap-2"
                        style={{ color: theme.textSecondary }}
                      >
                        <span>Đường: {onTrackCount}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Chuồng: {homeSteps.length > 0 ? homeSteps.join(',') : '0/4'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Move History & Time-Travel Panel */}
        <div data-history-column className="order-3 lg:col-span-3">
          <HistoryPanel
            theme={theme}
            entries={timeline.entries}
            cursor={timeline.cursor}
            canUndo={timeline.cursor > 0}
            canRedo={timeline.cursor < timeline.entries.length - 1}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onJumpTo={handleJumpHistory}
          />
        </div>
      </main>

      {/* Victory Modal */}
      {screen === 'gameover' && (
        <VictoryModal
          theme={theme}
          state={gameState}
          onRestart={() =>
            startFreshMatch({ ...config, theme: themeId, dangerAlert: showDangerAlert })
          }
          onReturnSetup={() => {
            cancelPendingWork();
            setScreen('title');
          }}
        />
      )}
    </div>
  );
}
