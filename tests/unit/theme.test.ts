import { describe, expect, it } from "vitest";
import { PRESETS } from "@/lib/theme/presets";
import { resolveTheme, themeToCssVars } from "@/lib/theme/resolve";

describe("resolveTheme", () => {
  it("falls back to Neon Night for empty or invalid themes", () => {
    expect(resolveTheme(null)).toEqual(PRESETS["neon-night"]);
    expect(resolveTheme({ preset: "nope" })).toEqual(PRESETS["neon-night"]);
  });

  it("applies a brand colour to the Clean Light preset", () => {
    const t = resolveTheme({ preset: "clean-light", brand: "#0F766E" });
    expect(t.colors.primary).toBe("#0F766E");
    expect(t.colors.tokenFrom).toBe("#0F766E");
    expect(t.colors.bg).toBe(PRESETS["clean-light"].colors.bg);
  });

  it("rejects colour values that could inject CSS", () => {
    const t = resolveTheme({ preset: "neon-night", colors: { bg: "red; background: url(x)" } });
    expect(t).toEqual(PRESETS["neon-night"]);
  });

  it("produces CSS variables for every token", () => {
    const vars = themeToCssVars(PRESETS["neon-night"], "https://example.com/logo.png");
    expect(vars["--c-bg"]).toBe("#050B1F");
    expect(vars["--radius"]).toBe("20px");
    expect(vars["--logo-url"]).toBe('url("https://example.com/logo.png")');
  });
});
