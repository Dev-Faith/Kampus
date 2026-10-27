/**
 * Kampus mobile theme, aligned with the web brand's warm editorial palette.
 */

export const lightTheme = {
  background: "#F8F8F5",
  surfaceBackground: "#F4F2ED",
  surface: "#FFFFFF",
  surfaceVariant: "#F4F0E7",
  surfaceMuted: "#F8F6F1",

  text: "#201B17",
  textOn: "#FFFFFF",
  textSecondary: "#716C65",
  textTertiary: "#8E8981",
  textMuted: "#A39E96",

  border: "#E5E1D9",
  borderLight: "#EFEBE4",
  divider: "#E8E5DF",

  primary: "#201B17",
  primaryHover: "#332C26",
  primaryVariant: "#40372F",
  primaryLight: "#F4E8E2",
  primarySubtle: "#EBD2C6",
  primaryDark: "#111713",

  accentBlue: "#536C5C",
  accentBlueLight: "#EAF1EB",
  accent: "#C45B37",
  accentLight: "#FAE9DF",
  accentDark: "#A94C2E",
  accentText: "#863B25",
  gold: "#D49E35",
  goldLight: "#FBF4E7",

  accentCoral: "#C45B37",
  accentCoralLight: "#FAE9DF",

  success: "#536C5C",
  successLight: "#EAF1EB",
  warning: "#9A7743",
  warningLight: "#F4F0DF",
  error: "#B74438",
  errorLight: "#FDEDEA",
  info: "#536C5C",
  infoLight: "#EAF1EB",

  badge: "#201B17",
  badgeText: "#FFFFFF",
  badgeLight: "#EAF1EB",
  badgeLightText: "#536C5C",
  input: "#FFFFFF",
  inputBorder: "#E5E1D9",
  inputBorderFocused: "#C45B37",
  inputPlaceholder: "#8E8981",
  button: "#201B17",
  buttonText: "#FFFFFF",
  buttonOutline: "#201B17",
  buttonOutlineText: "#201B17",

  card: "#FFFFFF",
  cardBorder: "#E8E5DF",
  listItem: "#FFFFFF",
  listItemHover: "#F4F2ED",

  modal: "#F8F6F1",
  modalScrim: "rgba(32, 27, 23, 0.46)",
  bottomSheet: "#F8F6F1",

  avatarPlaceholder: "#F4F0E7",
  avatarPlaceholderIcon: "#716C65",
  statCard: "#FFFFFF",
  statCardBorder: "#E8E5DF",
  sortButton: "#F4F2ED",
  sortButtonBorder: "#E5E1D9",
  sheetBackground: "#F8F6F1",
  sheetHandle: "#CFC8BD",
};

export const darkTheme = {
  background: "#111713",
  surfaceBackground: "#121714",
  surface: "#17211B",
  surfaceVariant: "#202722",
  surfaceMuted: "#18201B",

  text: "#F4F1EA",
  textOn: "#201B17",
  textSecondary: "#B0B0A7",
  textTertiary: "#8B9189",
  textMuted: "#6F776F",

  border: "#2A342D",
  borderLight: "#222B25",
  divider: "#2A342D",

  primary: "#F4F1EA",
  primaryHover: "#FFFFFF",
  primaryVariant: "#DDD8CF",
  primaryLight: "#30271F",
  primarySubtle: "#56382B",
  primaryDark: "#111713",

  accentBlue: "#93A89D",
  accentBlueLight: "#1D2D25",
  accent: "#E08B6A",
  accentLight: "#38271F",
  accentDark: "#F0A181",
  accentText: "#F0A181",
  gold: "#FBBF24",
  goldLight: "#302714",

  accentCoral: "#E08B6A",
  accentCoralLight: "#38271F",

  success: "#8FB39A",
  successLight: "#1B2A21",
  warning: "#E3B45D",
  warningLight: "#302D22",
  error: "#F1847A",
  errorLight: "#3B2020",
  info: "#93A89D",
  infoLight: "#1D2D25",

  badge: "#F4F1EA",
  badgeText: "#201B17",
  badgeLight: "#1D2D25",
  badgeLightText: "#B5C9BC",
  input: "#18201B",
  inputBorder: "#2A342D",
  inputBorderFocused: "#E08B6A",
  inputPlaceholder: "#8B9189",
  button: "#F4F1EA",
  buttonText: "#201B17",
  buttonOutline: "#E08B6A",
  buttonOutlineText: "#E08B6A",

  card: "#17211B",
  cardBorder: "#2A342D",
  listItem: "#17211B",
  listItemHover: "#202722",

  modal: "#17211B",
  modalScrim: "rgba(0, 0, 0, 0.72)",
  bottomSheet: "#17211B",

  avatarPlaceholder: "#202722",
  avatarPlaceholderIcon: "#B0B0A7",
  statCard: "#17211B",
  statCardBorder: "#2A342D",
  sortButton: "#202722",
  sortButtonBorder: "#2A342D",
  sheetBackground: "#17211B",
  sheetHandle: "#536057",
};

export type Theme = typeof lightTheme;

export const getTheme = (isDark: boolean): Theme =>
  isDark ? darkTheme : lightTheme;
