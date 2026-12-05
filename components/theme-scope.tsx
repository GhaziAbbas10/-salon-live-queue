import type { ReactNode } from "react";
import { resolveTheme, themeToCssVars } from "@/lib/theme/resolve";

/** Applies a salon's theme tokens as CSS variables to everything inside. */
export function ThemeScope({
  theme,
  slug,
  logoUrl,
  className = "",
  children,
}: {
  theme: unknown;
  slug?: string;
  logoUrl?: string | null;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`app-bg ${className}`} style={themeToCssVars(resolveTheme(theme, slug), logoUrl)}>
      {children}
    </div>
  );
}
