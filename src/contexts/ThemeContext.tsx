/**
 * Theme context and hooks for managing dark mode throughout the app
 */

import { getTheme, Theme } from "@/constants/colors";
import React, { createContext, useContext } from "react";

interface ThemeContextType {
  isDark: boolean;
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (isDark: boolean) => void;
}

export const ThemeContext = createContext<ThemeContextType | undefined>(
  undefined,
);

export const ThemeProvider: React.FC<{
  children: React.ReactNode;
  isDark: boolean;
  onToggle: () => void;
  setDark: (isDark: boolean) => void;
}> = ({ children, isDark, onToggle, setDark }) => {
  const theme = getTheme(isDark);

  const value: ThemeContextType = {
    isDark,
    theme,
    toggleTheme: onToggle,
    setTheme: setDark,
  };

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
};
