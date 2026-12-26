import React, { useMemo } from 'react';
import { X, AlertTriangle } from 'lucide-react';
import { CURATED_COLORS, hexToHsl, hslToHex } from '../utils/color';
import type { ThemeConfig } from '../themes/themes';
import { MiniHorsePreview } from './HorseSvg';

export interface ColorPickerPopoverProps {
  playerName: string;
  color: string;
  theme: ThemeConfig;
  hasSimilarWarning: boolean;
  onChange: (hex: string) => void;
  onClose: () => void;
}

export const ColorPickerPopover: React.FC<ColorPickerPopoverProps> = ({
  playerName,
  color,
  theme,
  hasSimilarWarning,
  onChange,
  onClose,
}) => {
  const hsl = useMemo(() => hexToHsl(color), [color]);

  const handleHslChange = (part: 'h' | 's' | 'l', val: number) => {
    const next = { ...hsl, [part]: val };
    onChange(hslToHex(next));
  };

  return (
    <div
      className="mt-2 p-4 rounded-xl border shadow-xl space-y-4"
      style={{
        backgroundColor: theme.panelBg,
        borderColor: theme.panelBorder,
        color: theme.textPrimary,
      }}
      role="region"
      aria-label={`Chọn màu cho ${playerName}`}
    >
      {/* Header + Live Preview */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <MiniHorsePreview color={color} isDark={theme.isDark} size={34} number={1} />
          <div className="min-w-0">
            <div className="text-sm font-semibold truncate">Bảng màu · {playerName}</div>
            <div className="text-xs font-mono-num" style={{ color: theme.textMuted }}>
              {color.toUpperCase()} · HSL({hsl.h}°, {hsl.s}%, {hsl.l}%)
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={`Đóng bảng màu ${playerName}`}
          className="p-1.5 rounded-lg transition-colors cursor-pointer"
          style={{ color: theme.textMuted, backgroundColor: theme.panelBgSubtle }}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Similarity Warning */}
      {hasSimilarWarning && (
        <div
          className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium"
          style={{
            backgroundColor: 'rgba(245, 158, 11, 0.14)',
            color: theme.isDark ? '#FCD34D' : '#92400E',
            border: '1px solid rgba(245, 158, 11, 0.35)',
          }}
          role="alert"
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>Màu này hơi giống màu của người chơi khác — nên chọn sắc độ tách biệt hơn.</span>
        </div>
      )}

      {/* Curated 12-Color Luxury Swatches */}
      <div>
        <div className="text-xs font-medium mb-2" style={{ color: theme.textSecondary }}>
          Bảng màu tuyển chọn
        </div>
        <div className="grid grid-cols-6 gap-2">
          {CURATED_COLORS.map((swatch) => {
            const isSelected = swatch.hex.toLowerCase() === color.toLowerCase();
            return (
              <button
                key={swatch.hex}
                type="button"
                title={swatch.name}
                aria-label={`Chọn màu ${swatch.name} cho ${playerName}`}
                aria-pressed={isSelected}
                onClick={() => onChange(swatch.hex)}
                className="h-8 rounded-lg transition-transform hover:scale-105 cursor-pointer relative focus-visible:outline-2 focus-visible:outline-offset-2"
                style={{
                  backgroundColor: swatch.hex,
                  border: isSelected
                    ? `2.5px solid ${theme.accent}`
                    : `1px solid ${theme.panelBorder}`,
                  boxShadow: isSelected ? `0 0 0 2px ${theme.panelBg}` : 'none',
                }}
              />
            );
          })}
        </div>
      </div>

      {/* Full-Spectrum HSL Sliders */}
      <div className="space-y-3 pt-1 border-t" style={{ borderColor: theme.panelBorder }}>
        <div className="text-xs font-medium" style={{ color: theme.textSecondary }}>
          Tùy chỉnh toàn phổ (HSL)
        </div>

        {/* Hue */}
        <label className="block space-y-1">
          <div className="flex justify-between text-xs" style={{ color: theme.textMuted }}>
            <span>Sắc độ (Hue)</span>
            <span className="font-mono-num">{hsl.h}°</span>
          </div>
          <input
            type="range"
            min={0}
            max={359}
            value={hsl.h}
            onChange={(e) => handleHslChange('h', Number(e.target.value))}
            aria-label={`Sắc độ Hue cho ${playerName}`}
            className="w-full h-2.5 rounded-full appearance-none cursor-pointer"
            style={{
              background:
                'linear-gradient(to right, #EF4444, #F59E0B, #EAB308, #22C55E, #06B6D4, #3B82F6, #8B5CF6, #EC4899, #EF4444)',
            }}
          />
        </label>

        {/* Saturation */}
        <label className="block space-y-1">
          <div className="flex justify-between text-xs" style={{ color: theme.textMuted }}>
            <span>Độ bão hòa (Saturation)</span>
            <span className="font-mono-num">{hsl.s}%</span>
          </div>
          <input
            type="range"
            min={8}
            max={100}
            value={hsl.s}
            onChange={(e) => handleHslChange('s', Number(e.target.value))}
            aria-label={`Độ bão hòa Saturation cho ${playerName}`}
            className="w-full h-2.5 rounded-full appearance-none cursor-pointer"
            style={{
              background: `linear-gradient(to right, ${hslToHex({
                h: hsl.h,
                s: 8,
                l: hsl.l,
              })}, ${hslToHex({ h: hsl.h, s: 100, l: hsl.l })})`,
            }}
          />
        </label>

        {/* Lightness */}
        <label className="block space-y-1">
          <div className="flex justify-between text-xs" style={{ color: theme.textMuted }}>
            <span>Độ sáng (Lightness)</span>
            <span className="font-mono-num">{hsl.l}%</span>
          </div>
          <input
            type="range"
            min={14}
            max={92}
            value={hsl.l}
            onChange={(e) => handleHslChange('l', Number(e.target.value))}
            aria-label={`Độ sáng Lightness cho ${playerName}`}
            className="w-full h-2.5 rounded-full appearance-none cursor-pointer"
            style={{
              background: `linear-gradient(to right, ${hslToHex({
                h: hsl.h,
                s: hsl.s,
                l: 14,
              })}, ${hslToHex({ h: hsl.h, s: hsl.s, l: 52 })}, ${hslToHex({
                h: hsl.h,
                s: hsl.s,
                l: 92,
              })})`,
            }}
          />
        </label>
      </div>
    </div>
  );
};
