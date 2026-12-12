import { C, radius } from "./tokens";

// Legacy theme shape, now backed by design/tokens.json (edit colours there, then `npm run tokens`).
export const ZEEPREP_THEME = {
  colors: {
    primary: C.primary,
    primaryHover: C.primaryHover,
    primaryLight: C.primarySoft,
    secondary: C.navy,
    background: C.canvas,
    surface: C.surface,
    border: C.border,
    borderFocus: C.focus,
    textPrimary: C.ink,
    textSecondary: C.inkSecondary,
    textMuted: C.inkMuted,
    success: C.emerald500,
    successLight: C.successSoft,
    warning: C.amber500,
    warningLight: C.warningSoft,
    error: C.red500,
    errorLight: C.dangerSoft,
    cardShadow: "0 4px 16px rgba(0, 0, 0, 0.04)",
  },
  borderRadius: { sm: radius.sm, md: radius.md, lg: radius.lg, xl: radius.xl, full: radius.full },
  typography: {
    fontFamily: "System",
  },
};

const light = {
  text: C.ink,
  textSecondary: C.inkSecondary,
  background: C.canvas,
  backgroundElement: C.surface,
  backgroundSelected: C.primarySoft,
  tint: C.primary,
  icon: C.inkMuted,
  tabIconDefault: C.inkMuted,
  tabIconSelected: C.primary,
};

// Expo Template Theme Compatibility (Light Theme Only)
export const Colors = { light, dark: light };

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 12,
  four: 16,
  five: 20,
  six: 24,
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

export const Fonts = {
  regular: "System",
  bold: "System",
  mono: "System",
};

export type ThemeColor = keyof typeof Colors.light;
export const BottomTabInset = 64;
export const MaxContentWidth = 1200;
