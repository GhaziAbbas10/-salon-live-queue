export const COLOR_KEYS = [
  "bg",
  "bg2",
  "dot",
  "surface",
  "surface2",
  "border",
  "text",
  "muted",
  "primary",
  "primaryText",
  "accent",
  "success",
  "warning",
  "danger",
  "tokenFrom",
  "tokenTo",
  "tokenText",
  "qrFg",
  "qrBg",
] as const;

export type ColorKey = (typeof COLOR_KEYS)[number];

export type ThemeTokens = {
  colors: Record<ColorKey, string>;
  /** Card corner radius in px. */
  radius: number;
  /** Strength of the outline glow, 0 (none) to 1 (strong). */
  glow: number;
  /** Extra drop shadow for cards (CSS box-shadow), e.g. soft shadows in light themes. */
  cardShadow: string;
  /** Light or dark, used for the browser UI colour scheme. */
  scheme: "dark" | "light";
};

export const PRESET_IDS = ["neon-night", "clean-light"] as const;
export type PresetId = (typeof PRESET_IDS)[number];

export const PRESET_LABELS: Record<PresetId, string> = {
  "neon-night": "Neon Night",
  "clean-light": "Clean Light",
};

export const PRESETS: Record<PresetId, ThemeTokens> = {
  "neon-night": {
    scheme: "dark",
    radius: 20,
    glow: 0.6,
    cardShadow: "none",
    colors: {
      bg: "#050B1F",
      bg2: "#0A1430",
      dot: "rgba(120, 160, 255, 0.10)",
      surface: "#0B1634",
      surface2: "#112044",
      border: "rgba(90, 170, 255, 0.38)",
      text: "#EAF1FF",
      muted: "#9AAED3",
      primary: "#2F7BFF",
      primaryText: "#FFFFFF",
      accent: "#38BDF8",
      success: "#34D399",
      warning: "#FBBF24",
      danger: "#FB7185",
      tokenFrom: "#3B82F6",
      tokenTo: "#1E40AF",
      tokenText: "#FFFFFF",
      qrFg: "#050B1F",
      qrBg: "#FFFFFF",
    },
  },
  "clean-light": {
    scheme: "light",
    radius: 16,
    glow: 0,
    cardShadow: "0 1px 2px rgba(15, 23, 42, 0.06), 0 6px 20px rgba(15, 23, 42, 0.06)",
    colors: {
      bg: "#F6F7FB",
      bg2: "#FFFFFF",
      dot: "rgba(15, 23, 42, 0)",
      surface: "#FFFFFF",
      surface2: "#F1F4F9",
      border: "#E2E8F0",
      text: "#0F172A",
      muted: "#526075",
      primary: "#6D28D9",
      primaryText: "#FFFFFF",
      accent: "#6D28D9",
      success: "#15803D",
      warning: "#B45309",
      danger: "#BE123C",
      tokenFrom: "#7C3AED",
      tokenTo: "#4C1D95",
      tokenText: "#FFFFFF",
      qrFg: "#0F172A",
      qrBg: "#FFFFFF",
    },
  },
};
