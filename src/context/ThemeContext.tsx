import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type AppTheme = "night" | "sky";

interface ThemeContextValue {
  theme: AppTheme;
  isSky: boolean;
  setTheme: (theme: AppTheme) => void;
  toggleTheme: () => void;
  comfortText: boolean;
  toggleComfortText: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const THEME_STORAGE_KEY = "arcana_theme_v1";
const COMFORT_TEXT_STORAGE_KEY = "arcana_comfort_text_v1";

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<AppTheme>(() => {
    if (typeof window === "undefined") return "night";
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "sky" || saved === "night") return saved;
    } catch {
      // ignore
    }
    return "night";
  });

  const [comfortText, setComfortText] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem(COMFORT_TEXT_STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (theme === "sky") {
      root.classList.add("theme-sky");
      root.setAttribute("data-theme", "sky");
      root.style.colorScheme = "light";
      if (metaTheme) metaTheme.setAttribute("content", "#eaf4ff");
    } else {
      root.classList.remove("theme-sky");
      root.setAttribute("data-theme", "night");
      root.style.colorScheme = "dark";
      if (metaTheme) metaTheme.setAttribute("content", "#07040e");
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    if (comfortText) {
      root.classList.add("comfort-text");
    } else {
      root.classList.remove("comfort-text");
    }
    try {
      window.localStorage.setItem(
        COMFORT_TEXT_STORAGE_KEY,
        comfortText ? "1" : "0"
      );
    } catch {
      // ignore
    }
  }, [comfortText]);

  const setTheme = (next: AppTheme) => setThemeState(next);
  const toggleTheme = () =>
    setThemeState((prev) => (prev === "night" ? "sky" : "night"));
  const toggleComfortText = () => setComfortText((prev) => !prev);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isSky: theme === "sky",
        setTheme,
        toggleTheme,
        comfortText,
        toggleComfortText,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return ctx;
}
