export const getLandlordPalette = (isDark: boolean) =>
  isDark
    ? {
        forest: "#203126",
        forestBorder: "#35483A",
        forestText: "#F4F1EA",
        forestMuted: "#B0B0A7",
        forestAccent: "#F0A181",
        clay: "#38271F",
        clayText: "#F0A181",
      }
    : {
        forest: "#213B2D",
        forestBorder: "#3B5544",
        forestText: "#F5F0E6",
        forestMuted: "#C3CFC2",
        forestAccent: "#E5C2A9",
        clay: "#E5C2A9",
        clayText: "#64412E",
      };
