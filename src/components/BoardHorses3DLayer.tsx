import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BOARD_SIZE, type Point2D } from '../game/boardGeometry';
import type { Horse, PlayerConfig } from '../game/types';
import type { ThemeId } from '../themes/themes';
import type { ActiveFlybackAnimation } from './LudoBoard';
import {
  HEROIC_RIGHT_YAW,
  HorseTextureCache,
  buildSculptedHorseRig,
  computeHorseFacingYaw,
  createSharedHorseGeometries,
  type SculptedHorseRig,
  type SharedHorseGeometries,
} from '../utils/horse3dModel';

export interface RenderedBoardHorseItem {
  horse: Horse;
  player: PlayerConfig;
  pos: Point2D;
  hopLift: number;
  isSelectable: boolean;
  isHovered: boolean;
  isDangerous: boolean;
}

export interface BoardHorses3DLayerProps {
  horses: RenderedBoardHorseItem[];
  flybackAnim: ActiveFlybackAnimation | null;
  themeId: ThemeId;
  onUnavailable?: () => void;
}

const BOARD_HORSE_SCALE = 21.0;
const TABLETOP_TILT_RAD = 0.5; // ~29° heroic isometric tabletop viewing angle

function detectSoftwareWebGL(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const name = dbg
      ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '')
      : String(gl.getParameter(gl.RENDERER) ?? '');
    return /swiftshader|llvmpipe|softpipe|mesa offscreen|angle.*swiftshader/i.test(name);
  } catch {
    return false;
  }
}

interface SceneHandle {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.OrthographicCamera;
  keyLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  geos: SharedHorseGeometries;
  textureCache: HorseTextureCache;
  horseRigs: Map<string, SculptedHorseRig>;
  flybackRig: SculptedHorseRig;
  isSoftwareGl: boolean;
  requestRender: () => void;
  setPulseActive: (active: boolean) => void;
}

/**
 * Single synchronized transparent Three.js WebGL PBR layer overlaid 1:1 on the 800×800 SVG board.
 * Renders all 16 sculptural 3D warhorses + kicked flyback tumble in true PBR clearcoat lacquer,
 * brushed precious metal trim, RoomEnvironment reflections, and pixel-accurate orthographic alignment.
 */
export const BoardHorses3DLayer: React.FC<BoardHorses3DLayerProps> = ({
  horses,
  flybackAnim,
  themeId,
  onUnavailable,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<SceneHandle | null>(null);
  const latestPropsRef = useRef<BoardHorses3DLayerProps>({ horses, flybackAnim, themeId });
  latestPropsRef.current = { horses, flybackAnim, themeId };

  // Initialize single Three.js WebGL context once on mount
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      onUnavailable?.();
      return;
    }

    const isSoftwareGl = detectSoftwareWebGL(renderer);
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;
    renderer.setClearColor(0x000000, 0);

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.pointerEvents = 'none';
    canvas.setAttribute('data-testid', 'horses-3d-canvas');
    container.innerHTML = '';
    container.appendChild(canvas);

    const scene = new THREE.Scene();

    // Exact 1:1 orthographic mapping to SVG [0..800] × [0..800]
    // World x = pos.x, World y = -pos.y, World z = pos.y * 1.15 (row-accurate depth sorting!)
    const camera = new THREE.OrthographicCamera(0, BOARD_SIZE, 0, -BOARD_SIZE, -200, 2400);
    camera.position.set(0, 0, 1500);
    camera.lookAt(0, 0, 0);

    // Rich studio IBL reflections (always enabled on every GPU & Software WebGL!)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    // Dramatic museum tabletop 3-point lighting with sculptural side-key chiaroscuro
    const hemiLight = new THREE.HemisphereLight(0xf1f5ff, 0x1a1008, 0.36);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.48);
    keyLight.position.set(-540, 620, 780);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xfde68a, 0.98);
    rimLight.position.set(580, -240, 280);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xbae6fd, 0.26);
    fillLight.position.set(360, 280, 620);
    scene.add(fillLight);

    const geos = createSharedHorseGeometries();
    let triggerRenderOnTextureReady: () => void = () => {};
    const textureCache = new HorseTextureCache(renderer.capabilities.getMaxAnisotropy(), () => {
      triggerRenderOnTextureReady();
    });
    const horseRigs = new Map<string, SculptedHorseRig>();

    // Dedicated flyback rig (only visible while a kicked horse tumbles back to stable)
    const flybackRig = buildSculptedHorseRig(geos, textureCache, {
      color: '#C81E32',
      clubId: 'none',
      horseNumber: 1,
      themeId: latestPropsRef.current.themeId,
    });
    flybackRig.root.scale.setScalar(BOARD_HORSE_SCALE);
    flybackRig.root.rotation.x = TABLETOP_TILT_RAD;
    flybackRig.root.visible = false;
    scene.add(flybackRig.root);

    // Resize sync
    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(240, Math.round(rect.width || 640));
      const h = Math.max(240, Math.round(rect.height || 640));
      renderer.setSize(w, h, false);
    };
    syncSize();

    // On-demand render scheduler + Software-WebGL-safe afterDraw pacing
    let disposed = false;
    let rafId: number | null = null;
    let timeoutId: number | null = null;
    let renderBusy = false;
    let renderDirty = false;
    let pulseActive = false;

    const cancelScheduled = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
        timeoutId = null;
      }
      // Always clear busy/dirty flags whenever pending work is cancelled
      renderBusy = false;
      renderDirty = false;
    };

    const afterDraw = (fn: () => void) => {
      if (disposed) return;
      if (isSoftwareGl) {
        rafId = requestAnimationFrame(() => {
          rafId = null;
          timeoutId = window.setTimeout(() => {
            timeoutId = null;
            if (!disposed) fn();
          }, 0);
        });
      } else {
        rafId = requestAnimationFrame(() => {
          rafId = null;
          if (!disposed) fn();
        });
      }
    };

    const applySelectablePulse = (timeMs: number) => {
      const wave = 0.5 + 0.5 * Math.sin(timeMs * 0.0065);
      for (const item of latestPropsRef.current.horses) {
        const rig = horseRigs.get(item.horse.id);
        if (!rig || !item.isSelectable || item.hopLift > 0.001) continue;
        const hoverBoost = item.isHovered ? 0.34 : 0;
        const bob = isSoftwareGl ? 0 : wave * 0.14;
        rig.statueGroup.position.y = hoverBoost + bob;
        const haloScale = 1 + (isSoftwareGl ? 0.04 : wave * 0.09);
        rig.selectionHalo.scale.set(haloScale, 1, haloScale);
      }
    };

    const drawFrame = () => {
      if (disposed) return;
      if (pulseActive && !isSoftwareGl) {
        applySelectablePulse(performance.now());
      }
      renderer.render(scene, camera);

      if (renderDirty) {
        renderDirty = false;
        afterDraw(drawFrame);
      } else if (pulseActive && !isSoftwareGl && !coarse) {
        // Gentle GPU-only halo breathing while awaiting human horse pick
        afterDraw(drawFrame);
      } else {
        renderBusy = false;
      }
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      afterDraw(drawFrame);
    };
    triggerRenderOnTextureReady = requestRender;

    const setPulseActive = (active: boolean) => {
      const next = active && !isSoftwareGl;
      if (pulseActive === next) return;
      pulseActive = next;
      if (pulseActive) {
        requestRender();
      }
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            syncSize();
            requestRender();
          })
        : null;
    resizeObserver?.observe(container);

    handleRef.current = {
      renderer,
      scene,
      camera,
      keyLight,
      rimLight,
      hemiLight,
      geos,
      textureCache,
      horseRigs,
      flybackRig,
      isSoftwareGl,
      requestRender,
      setPulseActive,
    };

    // Perform initial sync immediately so mount renders horses without waiting
    syncSceneFromProps(handleRef.current, latestPropsRef.current);

    return () => {
      disposed = true;
      cancelScheduled();
      resizeObserver?.disconnect();
      handleRef.current = null;
      for (const rig of horseRigs.values()) {
        scene.remove(rig.root);
        rig.dispose();
      }
      horseRigs.clear();
      scene.remove(flybackRig.root);
      flybackRig.dispose();
      geos.dispose();
      textureCache.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  // Synchronize all 16 horses, theme lighting, hops, selections, and flyback on every state update
  useEffect(() => {
    const h = handleRef.current;
    if (!h) return;
    syncSceneFromProps(h, { horses, flybackAnim, themeId });
  }, [horses, flybackAnim, themeId]);

  return (
    <div
      ref={mountRef}
      className="pointer-events-none absolute inset-0 z-10 rounded-2xl overflow-hidden"
      data-testid="horses-3d-layer"
      data-horse-count={horses.length}
      aria-hidden="true"
    />
  );
};

function syncSceneFromProps(h: SceneHandle, props: BoardHorses3DLayerProps) {
  const { horses, flybackAnim, themeId } = props;

  // Theme-adaptive studio lighting mood (balanced so lacquer hues stay jewel-rich & never washed out)
  if (themeId === 'cyberpunk-neon') {
    h.keyLight.color.setHex(0xe0f2fe);
    h.keyLight.intensity = 1.45;
    h.rimLight.color.setHex(0x22d3ee);
    h.rimLight.intensity = 1.45;
    h.hemiLight.color.setHex(0x93c5fd);
    h.hemiLight.groundColor.setHex(0x0b0f26);
    h.hemiLight.intensity = 0.42;
    h.renderer.toneMappingExposure = 1.02;
  } else if (themeId === 'crystal-marble') {
    h.keyLight.color.setHex(0xffffff);
    h.keyLight.intensity = 1.42;
    h.rimLight.color.setHex(0x94a3b8);
    h.rimLight.intensity = 0.95;
    h.hemiLight.color.setHex(0xf1f5f9);
    h.hemiLight.groundColor.setHex(0x1e293b);
    h.hemiLight.intensity = 0.34;
    h.renderer.toneMappingExposure = 0.94;
  } else if (themeId === 'pastel-minimalist') {
    h.keyLight.color.setHex(0xfff7ed);
    h.keyLight.intensity = 1.38;
    h.rimLight.color.setHex(0xf59e0b);
    h.rimLight.intensity = 0.82;
    h.hemiLight.color.setHex(0xfffbeb);
    h.hemiLight.groundColor.setHex(0x292524);
    h.hemiLight.intensity = 0.36;
    h.renderer.toneMappingExposure = 0.94;
  } else {
    // Royal Wood: warm golden museum candlelight + crisp dramatic side-key
    h.keyLight.color.setHex(0xfff0d4);
    h.keyLight.intensity = 1.48;
    h.rimLight.color.setHex(0xf59e0b);
    h.rimLight.intensity = 0.98;
    h.hemiLight.color.setHex(0xfef3c7);
    h.hemiLight.groundColor.setHex(0x1a0e06);
    h.hemiLight.intensity = 0.36;
    h.renderer.toneMappingExposure = 0.95;
  }

  const activeIds = new Set<string>();
  let anySelectable = false;

  for (const item of horses) {
    activeIds.add(item.horse.id);
    if (item.isSelectable) anySelectable = true;

    let rig = h.horseRigs.get(item.horse.id);
    if (!rig) {
      rig = buildSculptedHorseRig(h.geos, h.textureCache, {
        color: item.player.color,
        clubId: item.player.clubId,
        horseNumber: item.horse.index,
        themeId,
        isSelectable: item.isSelectable,
        isHovered: item.isHovered,
        isDangerous: item.isDangerous,
      });
      rig.root.rotation.x = TABLETOP_TILT_RAD;
      h.scene.add(rig.root);
      h.horseRigs.set(item.horse.id, rig);
    } else {
      rig.updateAppearance(
        {
          color: item.player.color,
          clubId: item.player.clubId,
          horseNumber: item.horse.index,
          themeId,
          isSelectable: item.isSelectable,
          isHovered: item.isHovered,
          isDangerous: item.isDangerous,
        },
        h.textureCache
      );
    }

    // Hide static piece while kicked flyback animation plays for this horse
    if (flybackAnim && flybackAnim.horseId === item.horse.id) {
      rig.root.visible = false;
      continue;
    }
    rig.root.visible = true;

    // Exact orthographic pixel placement + depth-accurate Y-row sorting
    const hoverScale = item.isHovered && item.isSelectable ? 1.09 : 1.0;
    const zDepth =
      item.pos.y * 1.15 +
      item.hopLift * 90 +
      (item.isHovered ? 35 : 0) +
      (item.isSelectable ? 12 : 0);

    rig.root.position.set(item.pos.x, -item.pos.y - 14, zDepth);
    rig.root.scale.setScalar(BOARD_HORSE_SCALE * hoverScale);

    // Facing yaw oriented naturally along travel direction / stable side
    const yaw = computeHorseFacingYaw(item.horse, item.player.corner);
    rig.bustPivot.rotation.y = yaw;

    // Parabolic 3D leap + dynamic forward lean during hop
    const hoverLift = item.isHovered && item.isSelectable ? 0.34 : 0;
    rig.statueGroup.position.y = item.hopLift * 1.38 + hoverLift;
    const facingRight = yaw === HEROIC_RIGHT_YAW;
    rig.statueGroup.rotation.z = item.hopLift > 0.001 ? (facingRight ? -1 : 1) * item.hopLift * 0.16 : 0;
    rig.statueGroup.rotation.y = 0;

    // Ground contact shadow responds dynamically to vertical lift
    const shadowScale = Math.max(0.5, 1 - item.hopLift * 0.38);
    rig.shadowMesh.scale.set(shadowScale, shadowScale, 1);
    const sMat = rig.shadowMesh.material as THREE.MeshBasicMaterial;
    sMat.opacity = Math.max(0.24, 0.88 - item.hopLift * 0.48);

    // Static crisp scale for selection halo when not animated
    if (item.isSelectable) {
      const hs = item.isHovered ? 1.12 : 1.04;
      rig.selectionHalo.scale.set(hs, 1, hs);
    }
  }

  // Remove stale rigs (e.g. player count changed from 4 -> 2)
  for (const [id, rig] of h.horseRigs.entries()) {
    if (!activeIds.has(id)) {
      h.scene.remove(rig.root);
      rig.dispose();
      h.horseRigs.delete(id);
    }
  }

  // Synchronize dramatic 3D kicked flyback tumble horse
  if (flybackAnim) {
    h.flybackRig.root.visible = true;
    h.flybackRig.updateAppearance(
      {
        color: flybackAnim.color,
        clubId: flybackAnim.clubId,
        horseNumber: flybackAnim.horseNumber,
        themeId,
        isSelectable: false,
        isHovered: false,
        isDangerous: false,
      },
      h.textureCache
    );
    h.flybackRig.root.position.set(flybackAnim.x, -flybackAnim.y - 12, 1120);
    h.flybackRig.root.scale.setScalar(BOARD_HORSE_SCALE * 1.08);
    h.flybackRig.statueGroup.position.y = flybackAnim.hopLift * 1.45;
    const spinRad = (flybackAnim.spinDeg * Math.PI) / 180;
    h.flybackRig.statueGroup.rotation.y = spinRad;
    h.flybackRig.statueGroup.rotation.z = spinRad * 0.6;
    h.flybackRig.shadowMesh.scale.setScalar(0.45);
    (h.flybackRig.shadowMesh.material as THREE.MeshBasicMaterial).opacity = 0.28;
  } else {
    h.flybackRig.root.visible = false;
  }

  h.setPulseActive(anySelectable && !flybackAnim);
  h.requestRender();
}
