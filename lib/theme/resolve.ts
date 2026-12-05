import { z } from "zod";
import { themeOverrides } from "@/themes";
import { COLOR_KEYS, PRESETS, PRESET_IDS, type ColorKey, type ThemeTokens } from "./presets";

// Hex (#rgb, #rrggbb, #rrggbbaa) or rgb()/rgba() with plain numbers only, so a
// stored value can never smuggle other CSS into a style attribute.
const colorValue = z
  .string()
  .regex(/^(#[0-9a-fA-F]{3,8}|rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*(,\s*[\d.]+\s*)?\))$/);

const colorsShape = Object.fromEntries(COLOR_KEYS.map((k) => [k, colorValue.optional()])) as Record<
  ColorKey,
  z.ZodOptional<typeof colorValue>
>;

/** Shape of `salons.theme` (jsonb). */
export const salonThemeSchema = z.object({
  preset: z.enum(PRESET_IDS).default("neon-night"),
  /** Brand colour; drives primary, accent and token card colours. */
  brand: colorValue.optional(),
  colors: z.object(colorsShape).partial().optional(),
  radius: z.number().min(0).max(40).optional(),
  glow: z.number().min(0).max(1).optional(),
});

export type SalonTheme = z.infer<typeof salonThemeSchema>;

export type ThemeOverride = {
  colors?: Partial<Record<ColorKey, string>>;
  radius?: number;
  glow?: number;
  cardShadow?: string;
};

export function parseSalonTheme(raw: unknown): SalonTheme {
  const parsed = salonThemeSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : { preset: "neon-night" };
}

export function resolveTheme(raw: unknown, slug?: string): ThemeTokens {
  const theme = parseSalonTheme(raw);
  const base = PRESETS[theme.preset];
  const colors = { ...base.colors };

  if (theme.brand) {
    colors.primary = theme.brand;
    colors.accent = theme.brand;
    colors.tokenFrom = theme.brand;
    colors.tokenTo = `color-mix(in srgb, ${theme.brand} 62%, #000)`;
  }
  for (const key of COLOR_KEYS) {
    const value = theme.colors?.[key];
    if (value) colors[key] = value;
  }

  const resolved: ThemeTokens = {
    ...base,
    colors,
    radius: theme.radius ?? base.radius,
    glow: theme.glow ?? base.glow,
  };

  const override = slug ? themeOverrides[slug] : undefined;
  if (!override) return resolved;
  return {
    ...resolved,
    colors: { ...resolved.colors, ...override.colors },
    radius: override.radius ?? resolved.radius,
    glow: override.glow ?? resolved.glow,
    cardShadow: override.cardShadow ?? resolved.cardShadow,
  };
}

const CSS_VAR_NAMES: Record<ColorKey, string> = {
  bg: "--c-bg",
  bg2: "--c-bg-2",
  dot: "--c-dot",
  surface: "--c-surface",
  surface2: "--c-surface-2",
  border: "--c-border",
  text: "--c-text",
  muted: "--c-muted",
  primary: "--c-primary",
  primaryText: "--c-primary-text",
  accent: "--c-accent",
  success: "--c-success",
  warning: "--c-warning",
  danger: "--c-danger",
  tokenFrom: "--c-token-from",
  tokenTo: "--c-token-to",
  tokenText: "--c-token-text",
  qrFg: "--c-qr-fg",
  qrBg: "--c-qr-bg",
};

/** CSS custom properties for a theme, ready for a `style` prop. */
export function themeToCssVars(tokens: ThemeTokens, logoUrl?: string | null): Record<string, string> {
  const vars: Record<string, string> = {
    "--radius": `${tokens.radius}px`,
    "--glow": String(tokens.glow),
    "--card-shadow": tokens.cardShadow,
    colorScheme: tokens.scheme,
  };
  for (const key of COLOR_KEYS) vars[CSS_VAR_NAMES[key]] = tokens.colors[key];
  if (logoUrl) vars["--logo-url"] = `url(${JSON.stringify(logoUrl)})`;
  return vars;
}
