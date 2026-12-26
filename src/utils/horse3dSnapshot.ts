import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { ClubId } from '../data/clubs';
import type { ThemeId } from '../themes/themes';
import {
  HEROIC_RIGHT_YAW,
  HorseTextureCache,
  buildSculptedHorseRig,
  createSharedHorseGeometries,
  isClubCrestImageReady,
  type SculptedHorseRig,
  type SharedHorseGeometries,
} from './horse3dModel';

interface SnapshotStudio {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  pmrem: THREE.PMREMGenerator;
  envTarget: THREE.WebGLRenderTarget;
  geos: SharedHorseGeometries;
  textureCache: HorseTextureCache;
  rig: SculptedHorseRig;
}

const MAX_CACHE_ENTRIES = 72;
const snapshotCache = new Map<string, string>();
let studio: SnapshotStudio | null = null;
let studioFailed = false;

function getOrCreateStudio(): SnapshotStudio | null {
  if (studioFailed || typeof document === 'undefined') return null;
  if (studio) return studio;

  try {
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(1);
    renderer.setSize(160, 160, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    // Dramatic museum jewelry 3-point lighting for rich form contrast (never flat/washed out!)
    const hemi = new THREE.HemisphereLight(0xf1f5ff, 0x1a1008, 0.36);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff1d6, 1.45);
    key.position.set(-4.5, 6.8, 5.0);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0xfde68a, 1.05);
    rim.position.set(4.8, 3.8, -3.5);
    scene.add(rim);

    const fill = new THREE.DirectionalLight(0xbae6fd, 0.28);
    fill.position.set(3.4, 1.4, 4.0);
    scene.add(fill);

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 40);

    const geos = createSharedHorseGeometries();
    const textureCache = new HorseTextureCache(renderer.capabilities.getMaxAnisotropy());
    const rig = buildSculptedHorseRig(geos, textureCache, {
      color: '#C81E32',
      clubId: 'none',
      horseNumber: 1,
      themeId: 'royal-wood',
    });
    rig.bustPivot.rotation.y = HEROIC_RIGHT_YAW;
    rig.shadowMesh.visible = true;
    scene.add(rig.root);

    studio = {
      renderer,
      scene,
      camera,
      pmrem,
      envTarget,
      geos,
      textureCache,
      rig,
    };
    return studio;
  } catch {
    studioFailed = true;
    return null;
  }
}

export interface HorseSnapshotRequest {
  color: string;
  clubId?: ClubId;
  number?: number;
  themeId?: ThemeId;
}

/**
 * Renders a razor-sharp 160×160 Three.js PBR studio photograph of the exact composite 3D warhorse
 * using a single shared offscreen WebGL context + LRU cache so UI previews never exhaust WebGL slots.
 */
export function renderHorse3DSnapshot({
  color,
  clubId = 'none',
  number = 1,
  themeId = 'royal-wood',
}: HorseSnapshotRequest): string | null {
  const readyTag = isClubCrestImageReady(clubId) ? 'png' : 'init';
  const key = `${color.toLowerCase()}|${clubId}|${readyTag}|${number}|${themeId}`;
  const cached = snapshotCache.get(key);
  if (cached) {
    // Refresh LRU order
    snapshotCache.delete(key);
    snapshotCache.set(key, cached);
    return cached;
  }

  const s = getOrCreateStudio();
  if (!s) return null;

  const hasClub = clubId !== 'none';

  s.rig.updateAppearance(
    {
      color,
      clubId,
      horseNumber: number,
      themeId,
      isSelectable: false,
      isHovered: false,
      isDangerous: false,
    },
    s.textureCache
  );

  // Frame slightly taller when the 3D club crest crown medallion is active
  if (hasClub) {
    s.camera.position.set(0.55, 2.75, 6.7);
    s.camera.lookAt(0.02, 1.54, 0);
  } else {
    s.camera.position.set(0.55, 2.35, 5.75);
    s.camera.lookAt(0.05, 1.26, 0);
  }

  s.renderer.render(s.scene, s.camera);
  const dataUrl = s.renderer.domElement.toDataURL('image/png');

  if (snapshotCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = snapshotCache.keys().next().value;
    if (oldestKey) snapshotCache.delete(oldestKey);
  }
  snapshotCache.set(key, dataUrl);
  return dataUrl;
}
