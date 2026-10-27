/**
 * Kampus design system: warm editorial surfaces, confident ink, and clay accents.
 */

export const typography = {
  fonts: {
    regular: "Jakarta-Regular",
    medium: "Jakarta-Medium",
    semiBold: "Jakarta-SemiBold",
    bold: "Jakarta-Bold",
    extraBold: "Jakarta-ExtraBold",
  },
  sizes: {
    hero: 40,
    h1: 30,
    h2: 24,
    h3: 18,
    h4: 16,
    body: 14,
    bodySm: 13,
    caption: 12,
    micro: 10,
  },
  lineHeights: {
    hero: 40,
    h1: 34,
    h2: 28,
    h3: 24,
    h4: 22,
    body: 20,
    bodySm: 18,
    caption: 16,
    micro: 14,
  },
} as const;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  xxl: 28,
  xxxl: 32,
  huge: 40,
  massive: 48,
} as const;

export const radius = {
  none: 0,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 18,
  xxl: 22,
  pill: 9999,
  full: 9999,
} as const;

export const shadows = {
  none: {
    shadowColor: "transparent",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  subtle: {
    shadowColor: "#201B17",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.035,
    shadowRadius: 8,
    elevation: 1,
  },
  sm: {
    shadowColor: "#201B17",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.035,
    shadowRadius: 8,
    elevation: 1,
  },
  card: {
    shadowColor: "#201B17",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 3,
  },
  md: {
    shadowColor: "#201B17",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 3,
  },
  float: {
    shadowColor: "#201B17",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 22,
    elevation: 5,
  },
  lg: {
    shadowColor: "#201B17",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 22,
    elevation: 5,
  },
  modal: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.2,
    shadowRadius: 28,
    elevation: 12,
  },
} as const;

export type Spacing = typeof spacing;
export type Radius = typeof radius;
export type Typography = typeof typography;
