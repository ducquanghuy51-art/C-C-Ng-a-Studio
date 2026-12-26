import * as THREE from 'three';
import type { ThemeId } from '../themes/themes';

export interface DiceStudioPalette {
  bgHex: number;
  bodyColor: number;
  bodyRoughness: number;
  bodyMetalness: number;
  bodyClearcoat: number;
  bodyClearcoatRoughness: number;
  bodyEmissive: number;
  bodyEmissiveIntensity: number;
  pipColor: number;
  pipOneColor: number;
  pipRoughness: number;
  pipMetalness: number;
  pipEmissive: number;
  pipOneEmissive: number;
  pipEmissiveIntensity: number;
  pipRimColor: number;
  pipRimMetalness: number;
  pipRimRoughness: number;
  trayWallColor: number;
  trayWallRoughness: number;
  trayWallMetalness: number;
  trayTrimColor: number;
  trayTrimMetalness: number;
  trayTrimRoughness: number;
  trayTrimEmissive: number;
  trayTrimEmissiveIntensity: number;
  keyLightColor: number;
  keyLightIntensity: number;
  hemiSkyColor: number;
  hemiGroundColor: number;
  hemiIntensity: number;
  rimLightColor: number;
  rimLightIntensity: number;
  impactRingColor: number;
}

export const DICE_STUDIO_PALETTES: Record<ThemeId, DiceStudioPalette> = {
  'royal-wood': {
    bgHex: 0x160e09,
    bodyColor: 0xf7efe0, // Warm hand-polished ivory resin
    bodyRoughness: 0.24,
    bodyMetalness: 0.04,
    bodyClearcoat: 0.85,
    bodyClearcoatRoughness: 0.14,
    bodyEmissive: 0x1a1008,
    bodyEmissiveIntensity: 0.05,
    pipColor: 0x24140a,
    pipOneColor: 0xb91c2b, // Royal ruby crimson
    pipRoughness: 0.14,
    pipMetalness: 0.12,
    pipEmissive: 0x000000,
    pipOneEmissive: 0x3b070e,
    pipEmissiveIntensity: 0.22,
    pipRimColor: 0xd4a44d, // Brushed brass socket rim
    pipRimMetalness: 0.9,
    pipRimRoughness: 0.24,
    trayWallColor: 0x3a2013, // Mahogany rail
    trayWallRoughness: 0.42,
    trayWallMetalness: 0.06,
    trayTrimColor: 0xd5a44d,
    trayTrimMetalness: 0.92,
    trayTrimRoughness: 0.22,
    trayTrimEmissive: 0x2c1d07,
    trayTrimEmissiveIntensity: 0.18,
    keyLightColor: 0xfff3de,
    keyLightIntensity: 2.35,
    hemiSkyColor: 0xdbeafe,
    hemiGroundColor: 0x331d10,
    hemiIntensity: 0.78,
    rimLightColor: 0xffc97a,
    rimLightIntensity: 1.05,
    impactRingColor: 0xe6b65c,
  },
  'crystal-marble': {
    bgHex: 0xe6edf5,
    bodyColor: 0xfafcff, // Honed Carrara pearl
    bodyRoughness: 0.22,
    bodyMetalness: 0.05,
    bodyClearcoat: 0.95,
    bodyClearcoatRoughness: 0.09,
    bodyEmissive: 0x000000,
    bodyEmissiveIntensity: 0,
    pipColor: 0x0f172a,
    pipOneColor: 0xc81e32,
    pipRoughness: 0.15,
    pipMetalness: 0.18,
    pipEmissive: 0x000000,
    pipOneEmissive: 0x2e080e,
    pipEmissiveIntensity: 0.14,
    pipRimColor: 0x94a3b8, // Brushed titanium bezel
    pipRimMetalness: 0.88,
    pipRimRoughness: 0.2,
    trayWallColor: 0xcbd5e1,
    trayWallRoughness: 0.28,
    trayWallMetalness: 0.18,
    trayTrimColor: 0x3b82f6,
    trayTrimMetalness: 0.75,
    trayTrimRoughness: 0.2,
    trayTrimEmissive: 0x1e3a8a,
    trayTrimEmissiveIntensity: 0.15,
    keyLightColor: 0xffffff,
    keyLightIntensity: 2.25,
    hemiSkyColor: 0xf8fafc,
    hemiGroundColor: 0x94a3b8,
    hemiIntensity: 0.95,
    rimLightColor: 0x93c5fd,
    rimLightIntensity: 0.95,
    impactRingColor: 0x2563eb,
  },
  'cyberpunk-neon': {
    bgHex: 0x070b16,
    bodyColor: 0x161f36, // Anodized aerospace obsidian
    bodyRoughness: 0.32,
    bodyMetalness: 0.62,
    bodyClearcoat: 0.78,
    bodyClearcoatRoughness: 0.16,
    bodyEmissive: 0x061020,
    bodyEmissiveIntensity: 0.25,
    pipColor: 0x38f2ff, // Luminous cyan enamel
    pipOneColor: 0xff2e63, // Neon laser magenta
    pipRoughness: 0.12,
    pipMetalness: 0.1,
    pipEmissive: 0x0891b2,
    pipOneEmissive: 0xe11d48,
    pipEmissiveIntensity: 0.95,
    pipRimColor: 0x0ea5e9,
    pipRimMetalness: 0.85,
    pipRimRoughness: 0.18,
    trayWallColor: 0x0e1629,
    trayWallRoughness: 0.38,
    trayWallMetalness: 0.55,
    trayTrimColor: 0x22d3ee,
    trayTrimMetalness: 0.7,
    trayTrimRoughness: 0.16,
    trayTrimEmissive: 0x06b6d4,
    trayTrimEmissiveIntensity: 0.85,
    keyLightColor: 0xe0f2fe,
    keyLightIntensity: 2.15,
    hemiSkyColor: 0x38bdf8,
    hemiGroundColor: 0x0f172a,
    hemiIntensity: 0.75,
    rimLightColor: 0xf43f5e,
    rimLightIntensity: 1.25,
    impactRingColor: 0x22d3ee,
  },
  'pastel-minimalist': {
    bgHex: 0xeee8dd,
    bodyColor: 0xfffcf6, // Soft satin ceramic
    bodyRoughness: 0.34,
    bodyMetalness: 0.02,
    bodyClearcoat: 0.58,
    bodyClearcoatRoughness: 0.22,
    bodyEmissive: 0x000000,
    bodyEmissiveIntensity: 0,
    pipColor: 0x332c26,
    pipOneColor: 0xd95b5b,
    pipRoughness: 0.22,
    pipMetalness: 0.08,
    pipEmissive: 0x000000,
    pipOneEmissive: 0x2a0f0f,
    pipEmissiveIntensity: 0.08,
    pipRimColor: 0xc8b59c,
    pipRimMetalness: 0.68,
    pipRimRoughness: 0.32,
    trayWallColor: 0xd8cbb8,
    trayWallRoughness: 0.55,
    trayWallMetalness: 0.04,
    trayTrimColor: 0x2d6a5b,
    trayTrimMetalness: 0.45,
    trayTrimRoughness: 0.34,
    trayTrimEmissive: 0x000000,
    trayTrimEmissiveIntensity: 0,
    keyLightColor: 0xfff8ee,
    keyLightIntensity: 2.2,
    hemiSkyColor: 0xffffff,
    hemiGroundColor: 0xd6cab8,
    hemiIntensity: 0.95,
    rimLightColor: 0xfde68a,
    rimLightIntensity: 0.72,
    impactRingColor: 0x2d6a5b,
  },
};

/**
 * Generate procedural high-resolution tray floor albedo + bump maps for the active theme.
 * 100% Canvas2D procedural — zero external texture URLs.
 */
export function createTrayFloorTextures(
  themeId: ThemeId,
  maxAnisotropy: number
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  // Base neutral bump
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  if (themeId === 'royal-wood') {
    // Rich emerald-burgundy/mahogany velvet baize with subtle gold double-inlay border
    const grad = ctx.createRadialGradient(size / 2, size / 2, 24, size / 2, size / 2, size * 0.65);
    grad.addColorStop(0, '#2a180f');
    grad.addColorStop(0.62, '#1f120b');
    grad.addColorStop(1, '#140b06');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle woven felt micro-grain
    for (let i = 0; i < 4200; i++) {
      const x = (i * 197) % size;
      const y = (i * 353 + Math.floor(i / 4)) % size;
      const v = i % 2 === 0 ? 'rgba(255,235,200,0.03)' : 'rgba(0,0,0,0.06)';
      ctx.fillStyle = v;
      ctx.fillRect(x, y, 2, 2);

      const bv = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
      bctx.fillStyle = bv;
      bctx.fillRect(x, y, 2, 2);
    }

    // Precision gold inlay rectangle & subtle center medallion
    ctx.strokeStyle = 'rgba(213, 164, 77, 0.36)';
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, size - 48, size - 48);
    ctx.strokeStyle = 'rgba(213, 164, 77, 0.18)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(36, 36, size - 72, size - 72);

    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 74, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(213, 164, 77, 0.2)';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (themeId === 'crystal-marble') {
    // Honed Carrara marble with subtle silver mineral veining
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#f8fbff');
    grad.addColorStop(0.5, '#eaf0f7');
    grad.addColorStop(1, '#dde6f0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Delicate diagonal marble veins
    ctx.lineCap = 'round';
    for (let v = 0; v < 9; v++) {
      ctx.beginPath();
      let x = -40 + v * 68;
      let y = 0;
      ctx.moveTo(x, y);
      for (let step = 0; step <= 10; step++) {
        x += Math.sin(step * 0.9 + v * 1.4) * 24 + 10;
        y = (step / 10) * size;
        ctx.lineTo(x, y);
      }
      ctx.strokeStyle = v % 2 === 0 ? 'rgba(148, 163, 184, 0.22)' : 'rgba(100, 116, 139, 0.13)';
      ctx.lineWidth = v % 3 === 0 ? 3.2 : 1.4;
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(59, 130, 246, 0.22)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(26, 26, size - 52, size - 52);
  } else if (themeId === 'cyberpunk-neon') {
    // Aerospace dark carbon grid with precision cyan telemetry frame
    const grad = ctx.createRadialGradient(size / 2, size / 2, 30, size / 2, size / 2, size * 0.65);
    grad.addColorStop(0, '#0f1930');
    grad.addColorStop(0.7, '#091020');
    grad.addColorStop(1, '#050914');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Precision aerospace grid
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.12)';
    ctx.lineWidth = 1;
    const step = 32;
    for (let p = step; p < size; p += step) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();

      bctx.strokeStyle = 'rgba(255,255,255,0.14)';
      bctx.beginPath();
      bctx.moveTo(p, 0);
      bctx.lineTo(p, size);
      bctx.stroke();
    }

    ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(22, 22, size - 44, size - 44);

    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 78, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else {
    // Pastel Minimalist: Warm woven sand linen
    const grad = ctx.createRadialGradient(size / 2, size / 2, 24, size / 2, size / 2, size * 0.68);
    grad.addColorStop(0, '#f9f5ee');
    grad.addColorStop(1, '#e8dfd1');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    for (let y = 0; y < size; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(134, 122, 110, 0.05)' : 'rgba(255,255,255,0.06)';
      ctx.fillRect(0, y, size, 1.5);
      bctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.06)';
      bctx.fillRect(0, y, size, 1.5);
    }
    for (let x = 0; x < size; x += 6) {
      ctx.fillStyle = 'rgba(134, 122, 110, 0.035)';
      ctx.fillRect(x, 0, 1, size);
    }

    ctx.strokeStyle = 'rgba(45, 106, 91, 0.24)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(26, 26, size - 52, size - 52);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = maxAnisotropy;
  bumpMap.needsUpdate = true;

  return { map, bumpMap };
}

/**
 * Subtle procedural micro-grain bump texture for luxury die surface feel (linear space).
 */
export function createDieMicroBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1800; i++) {
    const x = (i * 113) % size;
    const y = (i * 227 + Math.floor(i / 3)) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Soft Gaussian radial contact shadow texture for physically grounded dice
 * across both hardware GPU and software WebGL.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.5
  );
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.48, 'rgba(0, 0, 0, 0.34)');
  grad.addColorStop(0.82, 'rgba(0, 0, 0, 0.08)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
