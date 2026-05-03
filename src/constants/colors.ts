/**
 * Color theme configuration for light and dark modes
 */

export const lightTheme = {
  // Background colors
  background: "#FFFFFF",
  surfaceBackground: "#F5F5F5",
  surface: "#FFFFFF",
  surfaceVariant: "#F0F0F0",

  // Text colors
  text: "#1D1D1D",
  textOn: "#FFFFFF",
  textSecondary: "#666666",
  textTertiary: "#999999",

  // Border and divider colors
  border: "#E0E0E0",
  divider: "#E0E0E0",

  // Accent and status colors
  primary: "#1D1D1D",
  primaryVariant: "#2D2D2D",
  accent: "#FF6B6B",
  success: "#4CAF50",
  warning: "#FFA726",
  error: "#F44336",
  info: "#2196F3",

  // Component colors
  badge: "#FF6B6B",
  badgeText: "#121212",
  input: "#FFFFFF",
  inputBorder: "#E0E0E0",
  inputPlaceholder: "#999999",
  button: "#1D1D1D",
  buttonText: "#FFFFFF",
  buttonOutline: "#1D1D1D",
  buttonOutlineText: "#1D1D1D",

  // Card and list colors
  card: "#FFFFFF",
  cardBorder: "#E0E0E0",
  listItem: "#FFFFFF",
  listItemHover: "#F9F9F9",

  // Modal and sheet colors
  modal: "#FFFFFF",
  modalScrim: "rgba(0, 0, 0, 0.5)",
  bottomSheet: "#FFFFFF",

  // Specific component colors
  avatarPlaceholder: "#F5F5F5",
  avatarPlaceholderIcon: "#999999",
  statCard: "#FFFFFF",
  statCardBorder: "#E8E8E8",
  sortButton: "#F3F3F3",
  sortButtonBorder: "#E0E0E0",
  sheetBackground: "#FFFFFF",
  sheetHandle: "#E0E0E0",
};

export const darkTheme = {
  // Background colors
  background: "#121212",
  surfaceBackground: "#1E1E1E",
  surface: "#1E1E1E",
  surfaceVariant: "#2A2A2A",

  // Text colors
  text: "#FFFFFF",
  textOn: "#121212",
  textSecondary: "#B0B0B0",
  textTertiary: "#808080",

  // Border and divider colors
  border: "#333333",
  divider: "#333333",

  // Accent and status colors
  primary: "#FFFFFF",
  primaryVariant: "#E0E0E0",
  accent: "#FF6B6B",
  success: "#4CAF50",
  warning: "#FFA726",
  error: "#F44336",
  info: "#2196F3",

  // Component colors
  badge: "#FF6B6B",
  badgeText: "#121212",
  input: "#2A2A2A",
  inputBorder: "#333333",
  inputPlaceholder: "#808080",
  button: "#FFFFFF",
  buttonText: "#121212",
  buttonOutline: "#FFFFFF",
  buttonOutlineText: "#FFFFFF",

  // Card and list colors
  card: "#1E1E1E",
  cardBorder: "#333333",
  listItem: "#1E1E1E",
  listItemHover: "#252525",

  // Modal and sheet colors
  modal: "#1E1E1E",
  modalScrim: "rgba(0, 0, 0, 0.8)",
  bottomSheet: "#1E1E1E",

  // Specific component colors
  avatarPlaceholder: "#2A2A2A",
  avatarPlaceholderIcon: "#808080",
  statCard: "#1E1E1E",
  statCardBorder: "#333333",
  sortButton: "#2A2A2A",
  sortButtonBorder: "#333333",
  sheetBackground: "#1E1E1E",
  sheetHandle: "#333333",
};

export type Theme = typeof lightTheme;

export const getTheme = (isDark: boolean): Theme => {
  return isDark ? darkTheme : lightTheme;
};
