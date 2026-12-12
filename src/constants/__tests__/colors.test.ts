import {
  COLOR_THEME_LABELS,
  COLOR_THEMES,
  Colors,
  DEFAULT_COLOR_THEME,
  DEFAULT_THEME_PREFERENCE,
  isColorTheme,
  isThemePreference,
  themeColors,
  Themes,
  type ColorScheme,
} from "../colors";

const SCHEMES: readonly ColorScheme[] = ["light", "dark"];
const COMBINATIONS = COLOR_THEMES.flatMap((theme) => SCHEMES.map((scheme) => [theme, scheme] as const));

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

describe("color themes", () => {
  it("offers orange, green and blue, with orange as the default", () => {
    expect(COLOR_THEMES).toEqual(["orange", "green", "blue"]);
    expect(Object.keys(Themes).sort()).toEqual([...COLOR_THEMES].sort());
    expect(DEFAULT_COLOR_THEME).toBe("orange");
    expect(DEFAULT_THEME_PREFERENCE).toBe("system");
    expect(Colors).toBe(Themes.orange);
    expect(COLOR_THEME_LABELS).toEqual({ orange: "Orange", green: "Green", blue: "Blue" });
  });

  it("keeps the primary colours of each theme", () => {
    expect(Themes.orange.light.primary).toBe("#EA580C");
    expect(Themes.green.light.primary).toBe("#16A34A");
    expect(Themes.blue.light.primary).toBe("#2563EB");
  });

  it.each(COMBINATIONS)("defines every colour for %s %s", (theme, scheme) => {
    const palette = themeColors(theme, scheme);
    expect(Object.keys(palette).sort()).toEqual(Object.keys(Themes.orange.light).sort());
    for (const value of Object.values(palette)) expect(value).toMatch(/^#[0-9A-F]{6}$/);
  });

  it.each(COMBINATIONS)("keeps text readable in %s %s", (theme, scheme) => {
    const palette = themeColors(theme, scheme);
    for (const surface of [palette.background, palette.surface, palette.surfaceSecondary]) {
      expect(contrast(palette.text, surface)).toBeGreaterThanOrEqual(7);
    }
    for (const surface of [palette.background, palette.surface]) {
      expect(contrast(palette.textSecondary, surface)).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(palette.textSecondary, palette.surfaceSecondary)).toBeGreaterThanOrEqual(4);
    expect(contrast(palette.onPrimary, palette.primary)).toBeGreaterThanOrEqual(3);
    expect(contrast(palette.primary, palette.surface)).toBeGreaterThanOrEqual(3);
  });

  it.each(COMBINATIONS)("keeps status colours visible in %s %s", (theme, scheme) => {
    const palette = themeColors(theme, scheme);
    for (const status of [palette.success, palette.warning, palette.danger, palette.info]) {
      expect(contrast(status, palette.surface)).toBeGreaterThanOrEqual(3);
    }
  });

  it("uses the same warning and danger colours in every theme", () => {
    for (const scheme of SCHEMES) {
      for (const theme of COLOR_THEMES) {
        expect(Themes[theme][scheme].warning).toBe(Themes.orange[scheme].warning);
        expect(Themes[theme][scheme].danger).toBe(Themes.orange[scheme].danger);
      }
    }
  });
});

describe("saved values", () => {
  it("accepts only known colour themes", () => {
    expect(COLOR_THEMES.every(isColorTheme)).toBe(true);
    for (const value of ["purple", "Orange", "", null, undefined, 1]) expect(isColorTheme(value)).toBe(false);
  });

  it("accepts only known appearance modes", () => {
    for (const value of ["light", "dark", "system"]) expect(isThemePreference(value)).toBe(true);
    for (const value of ["auto", "", null, undefined]) expect(isThemePreference(value)).toBe(false);
  });
});
