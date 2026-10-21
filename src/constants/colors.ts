/**
 * Kampus Global Design System - Color Palette
 * Deep Emerald, Warm Sand Neutrals, and Architectural Gold.
 */

export const lightTheme = {
  // Background & Canvas (Warm Sand & Ivory)
  background: "#FAF8F5",
  surfaceBackground: "#F3EFEA",
  surface: "#FFFFFF",
  surfaceVariant: "#EDE7DF",
  surfaceMuted: "#F7F5F0",

  // Text colors (Deep Forest Ink & Slate Moss - WCAG AA compliant)
  text: "#15201A",
  textOn: "#FFFFFF",
  textSecondary: "#4E5D55",
  textTertiary: "#63736A",
  textMuted: "#7E8E85",

  // Border & Divider (Soft warm stone)
  border: "#E5DDD3",
  borderLight: "#EFEAE2",
  divider: "#EDE5DB",

  // Brand Emerald & Forest Shades
  primary: "#0E4D38",
  primaryHover: "#093829",
  primaryVariant: "#146247",
  primaryLight: "#E8F5EF",
  primarySubtle: "#D1EBE0",
  primaryDark: "#072B1F",

  // Accent & Prestige Gold
  accent: "#D49E35",
  accentLight: "#FAF3E6",
  accentDark: "#A67822",
  accentText: "#A67417",
  gold: "#D49E35",
  goldLight: "#FBF5E8",

  // Coral / Terracotta (Alerts, favorites, hot highlights)
  accentCoral: "#E25542",
  accentCoralLight: "#FDEEEB",

  // Status colors
  success: "#1B8755",
  successLight: "#EAF6EF",
  warning: "#D97706",
  warningLight: "#FEF3C7",
  error: "#DC2626",
  errorLight: "#FEE2E2",
  info: "#1E65D6",
  infoLight: "#EFF6FF",

  // Component colors
  badge: "#0E4D38",
  badgeText: "#FFFFFF",
  badgeLight: "#E8F5EF",
  badgeLightText: "#0E4D38",
  input: "#FFFFFF",
  inputBorder: "#DFD7CD",
  inputBorderFocused: "#0E4D38",
  inputPlaceholder: "#6E7E75",
  button: "#0E4D38",
  buttonText: "#FFFFFF",
  buttonOutline: "#0E4D38",
  buttonOutlineText: "#0E4D38",

  // Card and list colors
  card: "#FFFFFF",
  cardBorder: "#EAE3D9",
  listItem: "#FFFFFF",
  listItemHover: "#F6F3EE",

  // Modal and sheet colors
  modal: "#FFFFFF",
  modalScrim: "rgba(10, 20, 16, 0.55)",
  bottomSheet: "#FFFFFF",

  // Specific component colors
  avatarPlaceholder: "#E8E3D9",
  avatarPlaceholderIcon: "#7A8A81",
  statCard: "#FFFFFF",
  statCardBorder: "#EAE3D9",
  sortButton: "#F3EFEA",
  sortButtonBorder: "#DFD7CD",
  sheetBackground: "#FFFFFF",
  sheetHandle: "#D8D0C3",
};

export const darkTheme = {
  // Background & Canvas (Obsidian Emerald Base)
  background: "#0B110E",
  surfaceBackground: "#111815",
  surface: "#151F1B",
  surfaceVariant: "#1C2924",
  surfaceMuted: "#131C18",

  // Text colors (Clean Ivory & Muted Sage - WCAG AA compliant)
  text: "#F1F5F3",
  textOn: "#0B110E",
  textSecondary: "#A5B5AD",
  textTertiary: "#82948B",
  textMuted: "#617269",

  // Border & Divider (Deep Forest Slate)
  border: "#23332B",
  borderLight: "#1C2A23",
  divider: "#23332B",

  // Brand Emerald & Forest Shades (Radiant in dark mode)
  primary: "#26B87D",
  primaryHover: "#30CD8E",
  primaryVariant: "#1FA06C",
  primaryLight: "#112A1F",
  primarySubtle: "#163527",
  primaryDark: "#0B1D16",

  // Accent & Prestige Gold
  accent: "#E5AA38",
  accentLight: "#2C220E",
  accentDark: "#C99126",
  accentText: "#FBBF24",
  gold: "#E5AA38",
  goldLight: "#2C220E",

  // Coral / Terracotta
  accentCoral: "#F87171",
  accentCoralLight: "#331615",

  // Status colors
  success: "#34D399",
  successLight: "#102E21",
  warning: "#FBBF24",
  warningLight: "#2E240D",
  error: "#F87171",
  errorLight: "#331615",
  info: "#60A5FA",
  infoLight: "#12253B",

  // Component colors
  badge: "#26B87D",
  badgeText: "#0B110E",
  badgeLight: "#112A1F",
  badgeLightText: "#26B87D",
  input: "#18241F",
  inputBorder: "#273830",
  inputBorderFocused: "#26B87D",
  inputPlaceholder: "#63766D",
  button: "#26B87D",
  buttonText: "#0B110E",
  buttonOutline: "#26B87D",
  buttonOutlineText: "#26B87D",

  // Card and list colors
  card: "#151F1B",
  cardBorder: "#23332B",
  listItem: "#151F1B",
  listItemHover: "#1C2924",

  // Modal and sheet colors
  modal: "#151F1B",
  modalScrim: "rgba(0, 0, 0, 0.75)",
  bottomSheet: "#151F1B",

  // Specific component colors
  avatarPlaceholder: "#1E2B25",
  avatarPlaceholderIcon: "#6A7D73",
  statCard: "#151F1B",
  statCardBorder: "#23332B",
  sortButton: "#1C2924",
  sortButtonBorder: "#273830",
  sheetBackground: "#151F1B",
  sheetHandle: "#304339",
};

export type Theme = typeof lightTheme;

export const getTheme = (isDark: boolean): Theme => {
  return isDark ? darkTheme : lightTheme;
};
