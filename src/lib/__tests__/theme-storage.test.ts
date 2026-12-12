import { loadColorTheme, loadThemePreference, saveColorTheme, saveThemePreference } from "../theme-storage";

const mockStore = new Map<string, string>();
let mockBroken = false;

jest.mock("expo-sqlite/kv-store", () => ({
  __esModule: true,
  default: {
    getItemSync: (key: string) => {
      if (mockBroken) throw new Error("storage unavailable");
      return mockStore.get(key) ?? null;
    },
    setItemSync: (key: string, value: string) => {
      if (mockBroken) throw new Error("storage unavailable");
      mockStore.set(key, value);
    },
  },
}));

describe("theme storage", () => {
  beforeEach(() => {
    mockStore.clear();
    mockBroken = false;
    jest.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => jest.restoreAllMocks());

  it("starts with orange and the system appearance", () => {
    expect(loadColorTheme()).toBe("orange");
    expect(loadThemePreference()).toBe("system");
  });

  it("keeps the appearance an existing user already chose and gives them orange", () => {
    mockStore.set("theme-preference", "dark");

    expect(loadThemePreference()).toBe("dark");
    expect(loadColorTheme()).toBe("orange");
  });

  it("restores the saved colour theme and appearance", () => {
    saveColorTheme("blue");
    saveThemePreference("light");

    expect(loadColorTheme()).toBe("blue");
    expect(loadThemePreference()).toBe("light");
  });

  it("saves the colour theme and the appearance separately", () => {
    saveColorTheme("green");
    saveThemePreference("dark");
    saveColorTheme("blue");
    expect(loadThemePreference()).toBe("dark");

    saveThemePreference("system");
    expect(loadColorTheme()).toBe("blue");
  });

  it("falls back to the defaults when a saved value is not recognised", () => {
    mockStore.set("color-theme", "purple");
    mockStore.set("theme-preference", "auto");

    expect(loadColorTheme()).toBe("orange");
    expect(loadThemePreference()).toBe("system");
  });

  it("falls back to the defaults when storage fails", () => {
    saveColorTheme("green");
    mockBroken = true;

    expect(loadColorTheme()).toBe("orange");
    expect(loadThemePreference()).toBe("system");
    expect(() => saveColorTheme("blue")).not.toThrow();
  });
});
