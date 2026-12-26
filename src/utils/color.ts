export interface CuratedColor {
  name: string;
  hex: string;
}

export const CURATED_COLORS: CuratedColor[] = [
  { name: 'Đỏ Ruby', hex: '#C81E32' },
  { name: 'Xanh Cobalt', hex: '#1D56B8' },
  { name: 'Vàng Hoàng Kim', hex: '#D49A1A' },
  { name: 'Ngọc Lục Bảo', hex: '#138A5C' },
  { name: 'Tím Hoàng Gia', hex: '#7034B2' },
  { name: 'Hồng Rose Gold', hex: '#CC5878' },
  { name: 'Cam San Hô', hex: '#DC5A2B' },
  { name: 'Xanh Mint', hex: '#14968A' },
  { name: 'Đen Obsidian', hex: '#272B36' },
  { name: 'Trắng Ngọc Trai', hex: '#EAECEF' },
  { name: 'Xanh Lam Ngọc', hex: '#0E82A8' },
  { name: 'Đỏ Bordeaux', hex: '#861C38' },
];

export const DEFAULT_PLAYER_COLORS = ['#C81E32', '#1D56B8', '#D49A1A', '#138A5C'];

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface HSL {
  h: number; // 0..360
  s: number; // 0..100
  l: number; // 0..100
}

export function hexToRgb(hex: string): RGB {
  const cleaned = hex.replace('#', '').trim();
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex({ r, g, b }: RGB): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function rgbToHsl({ r, g, b }: RGB): HSL {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
  }

  return {
    h: Math.round(h),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function hslToRgb({ h, s, l }: HSL): RGB {
  const sn = s / 100;
  const ln = l / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = ln - c / 2;
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (h < 60) [r1, g1, b1] = [c, x, 0];
  else if (h < 120) [r1, g1, b1] = [x, c, 0];
  else if (h < 180) [r1, g1, b1] = [0, c, x];
  else if (h < 240) [r1, g1, b1] = [0, x, c];
  else if (h < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];

  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  };
}

export function hslToHex(hsl: HSL): string {
  return rgbToHex(hslToRgb(hsl));
}

export function hexToHsl(hex: string): HSL {
  return rgbToHsl(hexToRgb(hex));
}

/** WCAG 2.1 relative luminance (0..1) */
export function getLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const chan = [r, g, b].map((v) => {
    const n = v / 255;
    return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * chan[0] + 0.7152 * chan[1] + 0.0722 * chan[2];
}

export interface PieceColorPalette {
  base: string;
  highlight: string;
  shadow: string;
  stroke: string;
  innerDetail: string;
  textOnColor: string;
  softTint: string;
  cellTint: string;
}

/**
 * Automatically calculates 3D shading, rim stroke, and legible contrast text
 * so pieces stand out crisply on both light and dark board surfaces.
 */
export function getPieceColorPalette(hex: string, isBoardDark: boolean): PieceColorPalette {
  const hsl = hexToHsl(hex);
  const lum = getLuminance(hex);

  const highlight = hslToHex({
    h: hsl.h,
    s: Math.min(100, hsl.s + 6),
    l: Math.min(96, hsl.l + 20),
  });

  const shadow = hslToHex({
    h: hsl.h,
    s: Math.min(100, hsl.s + 8),
    l: Math.max(8, hsl.l - 22),
  });

  // Rim stroke contrasts against both the piece itself and the board surface
  let stroke: string;
  if (lum < 0.12) {
    // Very dark piece (e.g. Obsidian)
    stroke = isBoardDark ? '#E2E8F0' : '#0F172A';
  } else if (lum > 0.68) {
    // Very light piece (e.g. Pearl White)
    stroke = '#334155';
  } else {
    stroke = isBoardDark ? '#F8FAFC' : '#1E293B';
  }

  const textOnColor = lum > 0.42 ? '#111827' : '#FFFFFF';
  const innerDetail = lum > 0.55 ? 'rgba(15, 23, 42, 0.45)' : 'rgba(255, 255, 255, 0.58)';

  const rgb = hexToRgb(hex);
  const softTint = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${isBoardDark ? 0.26 : 0.16})`;
  const cellTint = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${isBoardDark ? 0.34 : 0.22})`;

  return {
    base: hex,
    highlight,
    shadow,
    stroke,
    innerDetail,
    textOnColor,
    softTint,
    cellTint,
  };
}

/**
 * Redmean perceptual RGB color distance (0 .. ~765).
 * Returns true if two player colors are too close and could confuse players.
 */
export function colorDistance(hexA: string, hexB: string): number {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const rMean = (a.r + b.r) / 2;
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt(
    (2 + rMean / 256) * dr * dr +
      4 * dg * dg +
      (2 + (255 - rMean) / 256) * db * db
  );
}

export function findSimilarColorPairs(
  players: { id: number; name: string; color: string }[],
  threshold = 95
): Array<[number, number]> {
  const pairs: Array<[number, number]> = [];
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      if (colorDistance(players[i].color, players[j].color) < threshold) {
        pairs.push([players[i].id, players[j].id]);
      }
    }
  }
  return pairs;
}
