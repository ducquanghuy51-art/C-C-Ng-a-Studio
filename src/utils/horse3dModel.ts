import * as THREE from 'three';
import { CLUB_MAP, getClubLogoUrl, type ClubId } from '../data/clubs';
import {
  CORNER_START_INDEX,
  HOME_STAIRCASE_COORDS,
  TRACK_COORDS,
  TRACK_LENGTH,
} from '../game/boardGeometry';
import type { CornerSlot, Horse } from '../game/types';
import type { ThemeId } from '../themes/themes';
import { getPieceColorPalette } from './color';

export interface HorseAccentStyle {
  metalHex: number;
  secondaryMetalHex: number;
  metalness: number;
  roughness: number;
  bodyMetalness: number;
  bodyRoughness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  eyeHex: number;
  eyeEmissiveHex: number;
  eyeEmissiveIntensity: number;
  feltHex: number;
}

export function getHorseThemeStyle(themeId: ThemeId): HorseAccentStyle {
  switch (themeId) {
    case 'royal-wood':
      return {
        metalHex: 0xe6b94c, // Deep 24K imperial gold
        secondaryMetalHex: 0xc9932c, // Burnished antique gold mane
        metalness: 0.92,
        roughness: 0.22,
        bodyMetalness: 0.14,
        bodyRoughness: 0.26,
        clearcoat: 0.92,
        clearcoatRoughness: 0.1,
        eyeHex: 0x090d14,
        eyeEmissiveHex: 0x000000,
        eyeEmissiveIntensity: 0,
        feltHex: 0x160e09,
      };
    case 'crystal-marble':
      return {
        metalHex: 0xcbd5e1, // Brushed sterling silver / platinum
        secondaryMetalHex: 0x94a3b8, // Sculpted titanium-silver mane
        metalness: 0.94,
        roughness: 0.18,
        bodyMetalness: 0.12,
        bodyRoughness: 0.24,
        clearcoat: 0.95,
        clearcoatRoughness: 0.08,
        eyeHex: 0x090e1a,
        eyeEmissiveHex: 0x000000,
        eyeEmissiveIntensity: 0,
        feltHex: 0x1e293b,
      };
    case 'cyberpunk-neon':
      return {
        metalHex: 0x38e8ff, // Anodized cyber-cyan titanium
        secondaryMetalHex: 0x0ea5e9, // Electric sapphire-cyan mane
        metalness: 0.9,
        roughness: 0.18,
        bodyMetalness: 0.32,
        bodyRoughness: 0.22,
        clearcoat: 0.96,
        clearcoatRoughness: 0.07,
        eyeHex: 0x67e8f9,
        eyeEmissiveHex: 0x22d3ee,
        eyeEmissiveIntensity: 1.3,
        feltHex: 0x060913,
      };
    case 'pastel-minimalist':
      return {
        metalHex: 0xd9ad73, // Satin champagne bronze
        secondaryMetalHex: 0xb8864b, // Warm bronze mane
        metalness: 0.82,
        roughness: 0.28,
        bodyMetalness: 0.08,
        bodyRoughness: 0.3,
        clearcoat: 0.78,
        clearcoatRoughness: 0.16,
        eyeHex: 0x18141f,
        eyeEmissiveHex: 0x000000,
        eyeEmissiveIntensity: 0,
        feltHex: 0x27272a,
      };
  }
}

export interface SharedHorseGeometries {
  feltPad: THREE.CylinderGeometry;
  pedestal: THREE.LatheGeometry;
  baseRimTorus: THREE.TorusGeometry;
  collarTorus: THREE.TorusGeometry;
  bust: THREE.ExtrudeGeometry;
  shoulderFlank: THREE.SphereGeometry;
  cheekFlank: THREE.SphereGeometry;
  muzzleCap: THREE.SphereGeometry;
  bridleRing: THREE.TorusGeometry;
  chestStrap: THREE.TorusGeometry;
  mane: THREE.ExtrudeGeometry;
  ear: THREE.ConeGeometry;
  eye: THREE.SphereGeometry;
  numberBezel: THREE.TorusGeometry;
  numberDisc: THREE.CircleGeometry;
  clubCoin: THREE.CylinderGeometry;
  clubBezel: THREE.TorusGeometry;
  clubFaceDisc: THREE.CircleGeometry;
  contactShadow: THREE.PlaneGeometry;
  selectionHalo: THREE.TorusGeometry;
  dangerHalo: THREE.TorusGeometry;
  dispose: () => void;
}

/**
 * Builds the unmistakable sculpted silhouette of a luxury Staunton Royal Warhorse Knight
 * facing +X, grounded cleanly on the pedestal collar at y = 0.48.
 * Features a proud arched neck, crisp chiseled brow, extended noble muzzle,
 * defined throatlatch notch under the jaw, and muscular chest swell.
 */
function createWarhorseBustShape(): THREE.Shape {
  const s = new THREE.Shape();
  // Back base of neck anchored on pedestal collar
  s.moveTo(-0.42, 0.48);
  // Sweeping S-curved muscular back of stallion neck rising powerfully
  s.bezierCurveTo(-0.62, 0.94, -0.64, 1.56, -0.34, 2.06);
  // Crown / poll behind ears
  s.bezierCurveTo(-0.18, 2.3, 0.06, 2.38, 0.24, 2.28);
  // Crisp equine forehead & bridge of nose sloping down toward muzzle
  s.bezierCurveTo(0.46, 2.16, 0.72, 1.94, 0.92, 1.66);
  // Proud extended muzzle & flared nostril tip
  s.bezierCurveTo(1.04, 1.5, 1.06, 1.36, 0.94, 1.26);
  // Sculpted upper & lower lips tucking crisply back to the chin
  s.bezierCurveTo(0.84, 1.18, 0.68, 1.2, 0.56, 1.3);
  // Deep chiseled throatlatch notch (classic Staunton knight signature!)
  s.bezierCurveTo(0.42, 1.42, 0.24, 1.46, 0.14, 1.3);
  // Powerful proud stallion chest curving forward and down to pedestal collar
  s.bezierCurveTo(0.06, 1.16, 0.34, 0.98, 0.45, 0.74);
  s.bezierCurveTo(0.5, 0.62, 0.48, 0.52, 0.42, 0.48);
  s.closePath();
  return s;
}

/**
 * Builds a dramatic, carved 4-wave metallic mane crest sweeping down the arched back of the neck.
 */
function createManeCrestShape(): THREE.Shape {
  const s = new THREE.Shape();
  // Inner seam tucked cleanly into back of neck
  s.moveTo(-0.34, 0.58);
  s.bezierCurveTo(-0.5, 0.98, -0.52, 1.54, -0.26, 2.02);
  s.bezierCurveTo(-0.14, 2.22, 0.04, 2.28, 0.14, 2.24);
  // Outer sculptural scalloped stallion mane locks sweeping back
  s.bezierCurveTo(-0.08, 2.42, -0.36, 2.3, -0.52, 2.06);
  s.bezierCurveTo(-0.66, 1.88, -0.78, 1.74, -0.66, 1.56);
  s.bezierCurveTo(-0.82, 1.38, -0.8, 1.16, -0.65, 1.0);
  s.bezierCurveTo(-0.76, 0.82, -0.64, 0.62, -0.34, 0.58);
  s.closePath();
  return s;
}

/**
 * Creates all reusable BufferGeometries for the composite 3D horse statue.
 * Bottom-center pivot sits strictly at y = 0.
 */
export function createSharedHorseGeometries(): SharedHorseGeometries {
  // 1. Deep weighted obsidian velvet plinth pad grounding the piece crisply on light & dark boards
  const feltPad = new THREE.CylinderGeometry(0.77, 0.8, 0.08, 36);
  feltPad.translate(0, 0.04, 0);

  // 2. Luxury turned Staunton chess pedestal (y = 0.07 .. 0.54)
  const lathePts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.07),
    new THREE.Vector2(0.75, 0.07),
    new THREE.Vector2(0.79, 0.11),
    new THREE.Vector2(0.78, 0.16),
    new THREE.Vector2(0.72, 0.2),
    new THREE.Vector2(0.62, 0.25),
    new THREE.Vector2(0.56, 0.31),
    new THREE.Vector2(0.62, 0.36),
    new THREE.Vector2(0.63, 0.39),
    new THREE.Vector2(0.56, 0.43),
    new THREE.Vector2(0.5, 0.48),
    new THREE.Vector2(0.49, 0.53),
    new THREE.Vector2(0.0, 0.54),
  ];
  const pedestal = new THREE.LatheGeometry(lathePts, 36);
  pedestal.computeVertexNormals();

  // 3. Gleaming metallic base trim ring & royal collar ring
  const baseRimTorus = new THREE.TorusGeometry(0.775, 0.032, 14, 40);
  baseRimTorus.rotateX(Math.PI / 2);

  const collarTorus = new THREE.TorusGeometry(0.51, 0.058, 16, 40);
  collarTorus.rotateX(Math.PI / 2);

  // 4. Sculpted muscular warhorse bust with crisp chiseled rounded bevels (centered on Z = 0)
  const bustShape = createWarhorseBustShape();
  const bust = new THREE.ExtrudeGeometry(bustShape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.068,
    bevelSegments: 7,
    curveSegments: 24,
  });
  bust.translate(0, 0, -0.09);
  bust.computeVertexNormals();

  // 5. Refined anatomical shoulder & cheek reliefs (adds 3D curvature without inflating silhouette)
  const shoulderFlank = new THREE.SphereGeometry(0.27, 20, 16);
  shoulderFlank.scale(1.12, 1.0, 0.52);

  const cheekFlank = new THREE.SphereGeometry(0.18, 18, 14);
  cheekFlank.scale(1.15, 0.92, 0.62);

  const muzzleCap = new THREE.SphereGeometry(0.125, 18, 14);
  muzzleCap.scale(1.18, 0.88, 0.82);

  // 6. Royal metallic bridle & chest armor strap
  const bridleRing = new THREE.TorusGeometry(0.155, 0.024, 12, 28);
  const chestStrap = new THREE.TorusGeometry(0.4, 0.028, 12, 32, Math.PI * 0.95);

  // 7. Carved sweeping metallic mane crest
  const maneShape = createManeCrestShape();
  const mane = new THREE.ExtrudeGeometry(maneShape, {
    depth: 0.1,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.032,
    bevelSegments: 5,
    curveSegments: 20,
  });
  mane.translate(0, 0, -0.05);
  mane.computeVertexNormals();

  // 8. Twin tall sculpted perked stallion ears
  const ear = new THREE.ConeGeometry(0.088, 0.42, 14);
  ear.scale(0.88, 1.0, 0.62);

  // 9. Glossy obsidian/gemstone eyes
  const eye = new THREE.SphereGeometry(0.068, 16, 12);

  // 10. Crisp readable front pedestal number medallion
  const numberBezel = new THREE.TorusGeometry(0.285, 0.034, 12, 32);
  const numberDisc = new THREE.CircleGeometry(0.275, 32);

  // 11. Optional 3D European Football Club Crest Crown Medallion
  const clubCoin = new THREE.CylinderGeometry(0.55, 0.55, 0.13, 36);
  clubCoin.rotateX(Math.PI / 2);
  const clubBezel = new THREE.TorusGeometry(0.555, 0.058, 16, 40);
  const clubFaceDisc = new THREE.CircleGeometry(0.515, 36);

  // 12. Ground contact shadow & 3D selection/danger rings
  const contactShadow = new THREE.PlaneGeometry(2.1, 2.1);
  const selectionHalo = new THREE.TorusGeometry(0.96, 0.068, 14, 48);
  selectionHalo.rotateX(Math.PI / 2);
  const dangerHalo = new THREE.TorusGeometry(0.94, 0.058, 12, 44);
  dangerHalo.rotateX(Math.PI / 2);

  const all: THREE.BufferGeometry[] = [
    feltPad,
    pedestal,
    baseRimTorus,
    collarTorus,
    bust,
    shoulderFlank,
    cheekFlank,
    muzzleCap,
    bridleRing,
    chestStrap,
    mane,
    ear,
    eye,
    numberBezel,
    numberDisc,
    clubCoin,
    clubBezel,
    clubFaceDisc,
    contactShadow,
    selectionHalo,
    dangerHalo,
  ];

  return {
    feltPad,
    pedestal,
    baseRimTorus,
    collarTorus,
    bust,
    shoulderFlank,
    cheekFlank,
    muzzleCap,
    bridleRing,
    chestStrap,
    mane,
    ear,
    eye,
    numberBezel,
    numberDisc,
    clubCoin,
    clubBezel,
    clubFaceDisc,
    contactShadow,
    selectionHalo,
    dangerHalo,
    dispose: () => {
      for (const g of all) g.dispose();
    },
  };
}

/**
 * Pure directional yaw helper (in radians) for the 3D horse bust so pieces display
 * an unmistakable, heroic regal side-3/4 horse profile (snout, jaw notch, flowing mane)
 * while still exposing full 3D depth, twin ears, and specular flanks toward the viewer.
 *   - Heroic right-facing profile 3/4 view: -0.22 rad
 *   - Heroic left-facing profile 3/4 view:  -Math.PI + 0.22 rad
 */
export const HEROIC_RIGHT_YAW = -0.22;
export const HEROIC_LEFT_YAW = -Math.PI + 0.22;

export function computeHorseFacingYaw(horse: Horse, corner: CornerSlot): number {
  if (horse.location === 'stable') {
    // Left corners (0, 3) face inward right; right corners (1, 2) face inward left
    return corner === 0 || corner === 3 ? HEROIC_RIGHT_YAW : HEROIC_LEFT_YAW;
  }

  if (horse.location === 'home') {
    if (corner === 0) return HEROIC_RIGHT_YAW;
    if (corner === 2) return HEROIC_LEFT_YAW;
    return corner === 1 ? HEROIC_LEFT_YAW : HEROIC_RIGHT_YAW;
  }

  // On 56-tile track: inspect next tile delta
  const absIdx = (CORNER_START_INDEX[corner] + horse.progress) % TRACK_LENGTH;
  const curr = TRACK_COORDS[absIdx];
  const next =
    horse.progress >= 55
      ? HOME_STAIRCASE_COORDS[corner][0]
      : TRACK_COORDS[(absIdx + 1) % TRACK_LENGTH];

  const dx = next.col - curr.col;
  if (dx > 0) return HEROIC_RIGHT_YAW;
  if (dx < 0) return HEROIC_LEFT_YAW;
  return curr.col <= 7 ? HEROIC_RIGHT_YAW : HEROIC_LEFT_YAW;
}

/** Generates a deep ambient-occlusion contact shadow texture grounding every 3D horse richly */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
    grad.addColorStop(0.0, 'rgba(10, 6, 4, 0.76)');
    grad.addColorStop(0.48, 'rgba(10, 6, 4, 0.44)');
    grad.addColorStop(0.76, 'rgba(10, 6, 4, 0.14)');
    grad.addColorStop(1.0, 'rgba(10, 6, 4, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Generates a razor-sharp high-contrast circular number medallion texture (`1..4` or `6`) */
export function createNumberBadgeTexture(
  num: number,
  bgHex: string,
  textHex: string,
  accentHex: string,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;
    const grad = ctx.createRadialGradient(cx - 10, cy - 12, 6, cx, cy, size * 0.52);
    grad.addColorStop(0, bgHex);
    grad.addColorStop(1, '#090c14');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.44, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = textHex;
    ctx.font = '900 78px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(num), cx, cy + 4);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

const clubImageCache = new Map<ClubId, HTMLImageElement>();
const clubImageLoading = new Set<ClubId>();
const clubImageReady = new Set<ClubId>();
const clubLoadedListeners = new Set<(clubId: ClubId) => void>();

export function isClubCrestImageReady(clubId?: ClubId): boolean {
  if (!clubId || clubId === 'none') return true;
  return clubImageReady.has(clubId);
}

export function subscribeClubCrestLoaded(listener: (clubId: ClubId) => void): () => void {
  clubLoadedListeners.add(listener);
  return () => {
    clubLoadedListeners.delete(listener);
  };
}

function paintClubMedallionCanvas(
  ctx: CanvasRenderingContext2D,
  size: number,
  clubId: ClubId,
  img?: HTMLImageElement
): void {
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Crisp pure pearl-white porcelain medallion face so every official crest pops vividly
  const bg = ctx.createRadialGradient(cx - 24, cy - 28, 12, cx, cy, size * 0.52);
  bg.addColorStop(0.0, '#FFFFFF');
  bg.addColorStop(0.78, '#F8FAFC');
  bg.addColorStop(1.0, '#E2E8F0');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.495, 0, Math.PI * 2);
  ctx.fill();

  // Delicate metallic inner bezel ring
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.55)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.465, 0, Math.PI * 2);
  ctx.stroke();

  if (img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
    // Fit official transparent crest boldly inside circular enamel face with clean margin
    const maxBox = size * 0.82;
    const scale = Math.min(maxBox / img.naturalWidth, maxBox / img.naturalHeight);
    const drawW = img.naturalWidth * scale;
    const drawH = img.naturalHeight * scale;
    ctx.drawImage(img, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
    return;
  }

  // Instant crisp monogram placeholder shown for ~5ms while local PNG decodes
  const club = CLUB_MAP[clubId];
  if (club) {
    ctx.fillStyle = club.primaryColor;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 56px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const initials = club.shortName
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .slice(0, 3)
      .toUpperCase();
    ctx.fillText(initials, cx, cy + 4);
  }
}

function ensureClubCrestImageLoaded(clubId: ClubId): HTMLImageElement | undefined {
  const existing = clubImageCache.get(clubId);
  if (existing && clubImageReady.has(clubId)) return existing;
  if (typeof Image === 'undefined') return undefined;

  const url = getClubLogoUrl(clubId);
  if (!url) return undefined;

  if (!clubImageLoading.has(clubId)) {
    clubImageLoading.add(clubId);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      clubImageCache.set(clubId, img);
      clubImageReady.add(clubId);
      clubImageLoading.delete(clubId);
      for (const listener of clubLoadedListeners) {
        listener(clubId);
      }
    };
    img.onerror = () => {
      clubImageLoading.delete(clubId);
    };
    img.src = url;
    clubImageCache.set(clubId, img);
  }
  return clubImageCache.get(clubId);
}

/**
 * Renders the authentic official European football club PNG crest onto a 256×256 luxury
 * porcelain 3D medallion CanvasTexture. Automatically repaints when the local PNG decodes.
 */
export function createClubCrestCanvasTexture(
  clubId: ClubId,
  maxAnisotropy = 4,
  onTextureUpdated?: () => void
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);

  const img = ensureClubCrestImageLoaded(clubId);
  if (ctx) {
    paintClubMedallionCanvas(ctx, size, clubId, img);
    tex.needsUpdate = true;
  }

  if (!isClubCrestImageReady(clubId)) {
    const unsubscribe = subscribeClubCrestLoaded((loadedId) => {
      if (loadedId !== clubId) return;
      unsubscribe();
      const readyImg = clubImageCache.get(clubId);
      if (ctx && readyImg) {
        paintClubMedallionCanvas(ctx, size, clubId, readyImg);
        tex.needsUpdate = true;
        onTextureUpdated?.();
      }
    });
  }

  return tex;
}

export interface HorseAppearanceParams {
  color: string;
  clubId?: ClubId;
  horseNumber: number;
  themeId: ThemeId;
  isSelectable?: boolean;
  isHovered?: boolean;
  isDangerous?: boolean;
}

export interface SculptedHorseRig {
  /** Outer group positioned at the board cell anchor */
  root: THREE.Group;
  /** Statue group positioned at pedestal bottom (y=0) that tilts/hops/spins */
  statueGroup: THREE.Group;
  /** Rotatable warhorse bust (pedestal + front badges stay camera-aligned) */
  bustPivot: THREE.Group;
  /** Ground contact shadow mesh */
  shadowMesh: THREE.Mesh;
  /** Selectable golden 3D torus halo */
  selectionHalo: THREE.Mesh;
  /** Danger crimson 3D torus halo */
  dangerHalo: THREE.Mesh;
  /** Updates PBR materials, club crest coin & number badge without rebuilding geometry */
  updateAppearance: (
    params: HorseAppearanceParams,
    textureResolver: HorseTextureCache
  ) => void;
  /** Disposes per-instance materials (shared geometries stay alive) */
  dispose: () => void;
}

/** Shared texture cache per WebGL renderer context so badges & club crests are never duplicated */
export class HorseTextureCache {
  private numberTextures = new Map<string, THREE.CanvasTexture>();
  private clubTextures = new Map<ClubId, THREE.CanvasTexture>();
  public readonly contactShadowTexture: THREE.CanvasTexture;
  private maxAnisotropy: number;
  private onTextureUpdated?: () => void;

  constructor(maxAnisotropy = 4, onTextureUpdated?: () => void) {
    this.maxAnisotropy = maxAnisotropy;
    this.onTextureUpdated = onTextureUpdated;
    this.contactShadowTexture = createContactShadowTexture();
  }

  getNumberTexture(
    num: number,
    bgHex: string,
    textHex: string,
    accentHex: string
  ): THREE.CanvasTexture {
    const key = `${num}|${bgHex}|${textHex}|${accentHex}`;
    let tex = this.numberTextures.get(key);
    if (!tex) {
      tex = createNumberBadgeTexture(num, bgHex, textHex, accentHex, this.maxAnisotropy);
      this.numberTextures.set(key, tex);
    }
    return tex;
  }

  getClubTexture(clubId: ClubId): THREE.CanvasTexture {
    let tex = this.clubTextures.get(clubId);
    if (!tex) {
      tex = createClubCrestCanvasTexture(clubId, this.maxAnisotropy, this.onTextureUpdated);
      this.clubTextures.set(clubId, tex);
    }
    return tex;
  }

  dispose(): void {
    this.contactShadowTexture.dispose();
    for (const tex of this.numberTextures.values()) tex.dispose();
    for (const tex of this.clubTextures.values()) tex.dispose();
    this.numberTextures.clear();
    this.clubTextures.clear();
  }
}

/**
 * Assembles one complete, multi-part museum-grade 3D Royal Warhorse rig (12 sculpted elements)
 * sharing immutable BufferGeometries across all horses in the scene.
 */
export function buildSculptedHorseRig(
  geos: SharedHorseGeometries,
  textureCache: HorseTextureCache,
  initialParams: HorseAppearanceParams
): SculptedHorseRig {
  const root = new THREE.Group();
  const statueGroup = new THREE.Group();
  const bustPivot = new THREE.Group();
  statueGroup.add(bustPivot);
  root.add(statueGroup);

  // Per-horse PBR materials tuned for deep, saturated luxury automotive lacquer (never washed out!)
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialParams.color),
    metalness: 0.14,
    roughness: 0.26,
    clearcoat: 0.92,
    clearcoatRoughness: 0.1,
    envMapIntensity: 0.68,
  });

  const metalMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6b94c,
    metalness: 0.92,
    roughness: 0.22,
    clearcoat: 0.4,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.05,
  });

  const maneMat = new THREE.MeshPhysicalMaterial({
    color: 0xc9932c,
    metalness: 0.86,
    roughness: 0.28,
    clearcoat: 0.5,
    clearcoatRoughness: 0.15,
    envMapIntensity: 0.95,
  });

  const feltMat = new THREE.MeshStandardMaterial({
    color: 0x160e09,
    roughness: 0.92,
    metalness: 0.04,
    envMapIntensity: 0.25,
  });

  const eyeMat = new THREE.MeshPhysicalMaterial({
    color: 0x090d14,
    metalness: 0.12,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0,
    envMapIntensity: 1.4,
  });

  const numberDiscMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.42,
    metalness: 0.0,
    envMapIntensity: 0.25,
  });

  // True-color non-glare enamel face framed by the PBR 3D metallic coin & bezel so official crests stay 100% vivid & crisp
  const clubFaceMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    toneMapped: false,
  });

  const shadowMat = new THREE.MeshBasicMaterial({
    map: textureCache.contactShadowTexture,
    transparent: true,
    depthWrite: false,
    opacity: 0.94,
  });

  const selectionHaloMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.85,
    metalness: 0.72,
    roughness: 0.22,
  });

  const dangerHaloMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.95,
    metalness: 0.45,
    roughness: 0.28,
  });

  // --- Ground shadow & status halos ---
  const shadowMesh = new THREE.Mesh(geos.contactShadow, shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.008;
  root.add(shadowMesh);

  const selectionHalo = new THREE.Mesh(geos.selectionHalo, selectionHaloMat);
  selectionHalo.position.y = 0.07;
  selectionHalo.visible = false;
  root.add(selectionHalo);

  const dangerHalo = new THREE.Mesh(geos.dangerHalo, dangerHaloMat);
  dangerHalo.position.y = 0.07;
  dangerHalo.visible = false;
  root.add(dangerHalo);

  // --- Pedestal (fixed upright on statueGroup) ---
  const feltMesh = new THREE.Mesh(geos.feltPad, feltMat);
  statueGroup.add(feltMesh);

  const pedestalMesh = new THREE.Mesh(geos.pedestal, bodyMat);
  statueGroup.add(pedestalMesh);

  const baseRimMesh = new THREE.Mesh(geos.baseRimTorus, metalMat);
  baseRimMesh.position.y = 0.135;
  statueGroup.add(baseRimMesh);

  const collarMesh = new THREE.Mesh(geos.collarTorus, metalMat);
  collarMesh.position.y = 0.51;
  statueGroup.add(collarMesh);

  // --- Sculpted Warhorse Bust (rotates gracefully in yaw via bustPivot) ---
  const bustMesh = new THREE.Mesh(geos.bust, bodyMat);
  bustPivot.add(bustMesh);

  // Mirrored muscular shoulder flanks (+Z and -Z)
  const shoulderL = new THREE.Mesh(geos.shoulderFlank, bodyMat);
  shoulderL.position.set(0.06, 0.82, 0.1);
  bustPivot.add(shoulderL);

  const shoulderR = new THREE.Mesh(geos.shoulderFlank, bodyMat);
  shoulderR.position.set(0.06, 0.82, -0.1);
  bustPivot.add(shoulderR);

  // Mirrored chiseled cheek flanks (+Z and -Z)
  const cheekL = new THREE.Mesh(geos.cheekFlank, bodyMat);
  cheekL.position.set(0.24, 1.78, 0.09);
  bustPivot.add(cheekL);

  const cheekR = new THREE.Mesh(geos.cheekFlank, bodyMat);
  cheekR.position.set(0.24, 1.78, -0.09);
  bustPivot.add(cheekR);

  // Sculpted proud muzzle tip
  const muzzleMesh = new THREE.Mesh(geos.muzzleCap, bodyMat);
  muzzleMesh.position.set(0.88, 1.44, 0);
  muzzleMesh.rotation.z = -0.5;
  bustPivot.add(muzzleMesh);

  // Royal metallic bridle ring wrapped cleanly around the snout
  const bridleMesh = new THREE.Mesh(geos.bridleRing, metalMat);
  bridleMesh.position.set(0.71, 1.56, 0);
  bridleMesh.rotation.y = Math.PI / 2;
  bridleMesh.rotation.x = 0.52;
  bustPivot.add(bridleMesh);

  // Royal metallic chest harness strap
  const chestStrapMesh = new THREE.Mesh(geos.chestStrap, metalMat);
  chestStrapMesh.position.set(0.14, 0.78, 0);
  chestStrapMesh.rotation.y = Math.PI / 2;
  chestStrapMesh.rotation.x = 0.48;
  bustPivot.add(chestStrapMesh);

  // Carved sweeping metallic mane crest
  const maneMesh = new THREE.Mesh(geos.mane, maneMat);
  bustPivot.add(maneMesh);

  // Twin tall sculpted perked stallion ears (left & right of poll)
  const earL = new THREE.Mesh(geos.ear, bodyMat);
  earL.position.set(-0.04, 2.4, 0.11);
  earL.rotation.z = -0.26;
  earL.rotation.x = 0.2;
  bustPivot.add(earL);

  const earR = new THREE.Mesh(geos.ear, bodyMat);
  earR.position.set(-0.04, 2.4, -0.11);
  earR.rotation.z = -0.26;
  earR.rotation.x = -0.2;
  bustPivot.add(earR);

  // Twin glossy obsidian/gemstone eyes catching crisp specular highlights
  const eyeL = new THREE.Mesh(geos.eye, eyeMat);
  eyeL.position.set(0.41, 1.92, 0.195);
  bustPivot.add(eyeL);

  const eyeR = new THREE.Mesh(geos.eye, eyeMat);
  eyeR.position.set(0.41, 1.92, -0.195);
  bustPivot.add(eyeR);

  // --- Front-Facing Pedestal Number Medallion (always readable!) ---
  const numberGroup = new THREE.Group();
  numberGroup.position.set(0, 0.34, 0.65);
  numberGroup.rotation.x = -0.34;
  const numBezelMesh = new THREE.Mesh(geos.numberBezel, metalMat);
  const numDiscMesh = new THREE.Mesh(geos.numberDisc, numberDiscMat);
  numDiscMesh.position.z = 0.01;
  numberGroup.add(numBezelMesh, numDiscMesh);
  statueGroup.add(numberGroup);

  // --- Optional 3D European Football Club Crest Crown Medallion ("ngựa đội logo CLB") ---
  const clubGroup = new THREE.Group();
  clubGroup.position.set(0.02, 2.54, 0.16);
  clubGroup.rotation.x = -0.24;
  const clubCoinMesh = new THREE.Mesh(geos.clubCoin, metalMat);
  const clubBezelMesh = new THREE.Mesh(geos.clubBezel, metalMat);
  clubBezelMesh.position.z = 0.036;
  const clubFaceMesh = new THREE.Mesh(geos.clubFaceDisc, clubFaceMat);
  clubFaceMesh.position.z = 0.072;
  clubGroup.add(clubCoinMesh, clubBezelMesh, clubFaceMesh);
  clubGroup.visible = false;
  statueGroup.add(clubGroup);

  // Track last signature to avoid redundant material/texture updates
  let lastAppearanceKey = '';

  const updateAppearance = (
    params: HorseAppearanceParams,
    cache: HorseTextureCache
  ) => {
    const isBoardDark = params.themeId === 'cyberpunk-neon';
    const hasClub = Boolean(params.clubId && params.clubId !== 'none');
    const key = `${params.color}|${params.clubId ?? 'none'}|${params.horseNumber}|${params.themeId}|${params.isSelectable ? 1 : 0}|${params.isHovered ? 1 : 0}|${params.isDangerous ? 1 : 0}`;
    if (key === lastAppearanceKey) return;
    lastAppearanceKey = key;

    const style = getHorseThemeStyle(params.themeId);
    const palette = getPieceColorPalette(params.color, isBoardDark);

    // Body lacquer PBR material — deepen brightness slightly in linear space so hues stay jewel-rich!
    bodyMat.color.set(params.color);
    bodyMat.metalness = style.bodyMetalness;
    bodyMat.roughness = style.bodyRoughness;
    bodyMat.clearcoat = style.clearcoat;
    bodyMat.clearcoatRoughness = style.clearcoatRoughness;
    if (params.isSelectable) {
      bodyMat.emissive.set(params.isHovered ? 0x6b4708 : 0x332003);
      bodyMat.emissiveIntensity = params.isHovered ? 0.36 : 0.16;
    } else {
      bodyMat.emissive.set(0x000000);
      bodyMat.emissiveIntensity = 0;
    }

    // Precious metallic trim & mane
    metalMat.color.setHex(style.metalHex);
    metalMat.metalness = style.metalness;
    metalMat.roughness = style.roughness;

    maneMat.color.setHex(style.secondaryMetalHex);
    maneMat.metalness = style.metalness * 0.92;
    maneMat.roughness = Math.min(0.32, style.roughness + 0.06);

    feltMat.color.setHex(style.feltHex);

    eyeMat.color.setHex(style.eyeHex);
    eyeMat.emissive.setHex(style.eyeEmissiveHex);
    eyeMat.emissiveIntensity = style.eyeEmissiveIntensity;

    // High-contrast crisp number medallion (dark enamel + bright gold/white numeral)
    const accentCss = '#' + style.metalHex.toString(16).padStart(6, '0');
    const numTex = cache.getNumberTexture(
      params.horseNumber,
      palette.shadow,
      '#FFFFFF',
      accentCss
    );
    if (numberDiscMat.map !== numTex) {
      numberDiscMat.map = numTex;
      numberDiscMat.needsUpdate = true;
    }

    // Optional European Football Club Crest 3D Crown Medallion
    if (hasClub && params.clubId) {
      const clubTex = cache.getClubTexture(params.clubId);
      if (clubFaceMat.map !== clubTex) {
        clubFaceMat.map = clubTex;
        clubFaceMat.needsUpdate = true;
      }
      clubGroup.visible = true;
      bustPivot.scale.setScalar(0.92);
      bustPivot.position.y = 0.04;
    } else {
      clubGroup.visible = false;
      bustPivot.scale.setScalar(1.0);
      bustPivot.position.y = 0;
    }

    // Status halos
    selectionHalo.visible = Boolean(params.isSelectable);
    dangerHalo.visible = Boolean(params.isDangerous && !params.isSelectable);
    selectionHaloMat.emissiveIntensity = params.isHovered && params.isSelectable ? 1.25 : 0.82;
  };

  updateAppearance(initialParams, textureCache);

  const allMaterials: THREE.Material[] = [
    bodyMat,
    metalMat,
    maneMat,
    feltMat,
    eyeMat,
    numberDiscMat,
    clubFaceMat,
    shadowMat,
    selectionHaloMat,
    dangerHaloMat,
  ];

  return {
    root,
    statueGroup,
    bustPivot,
    shadowMesh,
    selectionHalo,
    dangerHalo,
    updateAppearance,
    dispose: () => {
      for (const m of allMaterials) m.dispose();
    },
  };
}
