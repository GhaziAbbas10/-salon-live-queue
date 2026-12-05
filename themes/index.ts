import type { ThemeOverride } from "@/lib/theme/resolve";

/**
 * Per-salon custom designs. For a client who wants a fully custom look,
 * create `themes/<slug>.ts` exporting a ThemeOverride and register it here:
 *
 *   import acme from "./acme";
 *   export const themeOverrides = { acme };
 *
 * Overrides are applied on top of the salon's theme from the database.
 */
export const themeOverrides: Record<string, ThemeOverride> = {};
