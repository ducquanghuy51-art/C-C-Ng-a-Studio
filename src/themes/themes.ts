export type ThemeId = 'royal-wood' | 'crystal-marble' | 'cyberpunk-neon' | 'pastel-minimalist';

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  subtitle: string;
  isDark: boolean;
  // Page / Shell tokens
  appBg: string;
  panelBg: string;
  panelBgSubtle: string;
  panelBorder: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentHover: string;
  accentText: string;
  // SVG Board tokens
  boardOuterBg: string;
  boardFrameStroke: string;
  boardInnerBg: string;
  trackCellFill: string;
  trackCellAltFill: string;
  trackCellStroke: string;
  stableBg: string;
  stableInnerBg: string;
  stableBorder: string;
  centerBg: string;
  centerStroke: string;
  starColor: string;
  stepTextColor: string;
  boardShadow: string;
  diceFaceBg: string;
  diceBorder: string;
  dicePip: string;
  dicePipOne: string;
}

export const THEMES: Record<ThemeId, ThemeConfig> = {
  'royal-wood': {
    id: 'royal-wood',
    name: 'Gỗ Hoàng Gia',
    subtitle: 'Vân gỗ gụ ấm áp & viền ánh vàng đồng',
    isDark: true,
    appBg: '#19100B',
    panelBg: '#241710',
    panelBgSubtle: '#2E1E15',
    panelBorder: 'rgba(209, 165, 86, 0.24)',
    textPrimary: '#F7EFE4',
    textSecondary: '#D8C5AD',
    textMuted: '#A78D71',
    accent: '#C9963B',
    accentHover: '#DBA74B',
    accentText: '#1A110A',
    boardOuterBg: '#3A2215',
    boardFrameStroke: '#C89947',
    boardInnerBg: '#EBD9B7',
    trackCellFill: '#F7ECD5',
    trackCellAltFill: '#EFE0C1',
    trackCellStroke: '#B59362',
    stableBg: '#4A2C1B',
    stableInnerBg: '#F6EBD4',
    stableBorder: '#C89947',
    centerBg: '#382013',
    centerStroke: '#D8AA57',
    starColor: '#B87D22',
    stepTextColor: '#FFFFFF',
    boardShadow: '0 22px 50px rgba(0, 0, 0, 0.58)',
    diceFaceBg: '#FBF5E8',
    diceBorder: '#B98C41',
    dicePip: '#2B190E',
    dicePipOne: '#B91C2B',
  },
  'crystal-marble': {
    id: 'crystal-marble',
    name: 'Pha Lê Cẩm Thạch',
    subtitle: 'Đá cẩm thạch sáng trọng & kính tinh khiết',
    isDark: false,
    appBg: '#EEF2F6',
    panelBg: 'rgba(255, 255, 255, 0.88)',
    panelBgSubtle: '#F5F7FA',
    panelBorder: 'rgba(148, 163, 184, 0.35)',
    textPrimary: '#131B26',
    textSecondary: '#3C4B5E',
    textMuted: '#64748B',
    accent: '#1E40AF',
    accentHover: '#1D4ED8',
    accentText: '#FFFFFF',
    boardOuterBg: '#DCE3EC',
    boardFrameStroke: '#94A3B8',
    boardInnerBg: '#F8FAFC',
    trackCellFill: '#FFFFFF',
    trackCellAltFill: '#F1F5F9',
    trackCellStroke: '#CBD5E1',
    stableBg: '#E2E8F0',
    stableInnerBg: '#FFFFFF',
    stableBorder: '#94A3B8',
    centerBg: '#1E293B',
    centerStroke: '#94A3B8',
    starColor: '#0F4C81',
    stepTextColor: '#FFFFFF',
    boardShadow: '0 20px 44px rgba(15, 23, 42, 0.12)',
    diceFaceBg: '#FFFFFF',
    diceBorder: '#94A3B8',
    dicePip: '#0F172A',
    dicePipOne: '#C81E32',
  },
  'cyberpunk-neon': {
    id: 'cyberpunk-neon',
    name: 'Cyberpunk Neon',
    subtitle: 'Nền tối hiện đại & đường đua phát sáng',
    isDark: true,
    appBg: '#080B14',
    panelBg: '#101526',
    panelBgSubtle: '#171E35',
    panelBorder: 'rgba(56, 189, 248, 0.25)',
    textPrimary: '#F1F5F9',
    textSecondary: '#CBD5E1',
    textMuted: '#7D8FA8',
    accent: '#06B6D4',
    accentHover: '#22D3EE',
    accentText: '#05121B',
    boardOuterBg: '#0C1120',
    boardFrameStroke: '#22D3EE',
    boardInnerBg: '#11182C',
    trackCellFill: '#151E34',
    trackCellAltFill: '#1A243E',
    trackCellStroke: 'rgba(56, 189, 248, 0.36)',
    stableBg: '#0E1528',
    stableInnerBg: '#141D34',
    stableBorder: '#38BDF8',
    centerBg: '#090E1C',
    centerStroke: '#38BDF8',
    starColor: '#38BDF8',
    stepTextColor: '#FFFFFF',
    boardShadow: '0 0 42px rgba(6, 182, 212, 0.22), 0 18px 40px rgba(0, 0, 0, 0.65)',
    diceFaceBg: '#131B30',
    diceBorder: '#22D3EE',
    dicePip: '#E0F2FE',
    dicePipOne: '#F43F5E',
  },
  'pastel-minimalist': {
    id: 'pastel-minimalist',
    name: 'Pastel Tối Giản',
    subtitle: 'Tông màu dịu mắt, bo tròn tinh tế cho gia đình',
    isDark: false,
    appBg: '#F6F3EC',
    panelBg: '#FFFEFB',
    panelBgSubtle: '#F3EFE7',
    panelBorder: 'rgba(168, 155, 138, 0.30)',
    textPrimary: '#2B2622',
    textSecondary: '#595047',
    textMuted: '#867A6E',
    accent: '#2D6A5B',
    accentHover: '#367E6C',
    accentText: '#FFFFFF',
    boardOuterBg: '#EAE3D5',
    boardFrameStroke: '#C5B8A5',
    boardInnerBg: '#FFFDF8',
    trackCellFill: '#FFFFFF',
    trackCellAltFill: '#FAF6EE',
    trackCellStroke: '#DDD3C4',
    stableBg: '#F1EAE0',
    stableInnerBg: '#FFFFFF',
    stableBorder: '#C7BBA8',
    centerBg: '#3D352E',
    centerStroke: '#C5B8A5',
    starColor: '#C47B46',
    stepTextColor: '#FFFFFF',
    boardShadow: '0 18px 40px rgba(84, 67, 47, 0.10)',
    diceFaceBg: '#FFFDF9',
    diceBorder: '#C8B9A6',
    dicePip: '#332C26',
    dicePipOne: '#D95B5B',
  },
};

export const THEME_LIST: ThemeConfig[] = [
  THEMES['royal-wood'],
  THEMES['crystal-marble'],
  THEMES['cyberpunk-neon'],
  THEMES['pastel-minimalist'],
];
