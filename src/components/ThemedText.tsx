import { useTheme } from "@/contexts/ThemeContext";
import React from "react";
import { StyleSheet, Text, TextProps } from "react-native";

export type TextWeight = "regular" | "medium" | "semibold" | "bold" | "extrabold";
export type TextVariant =
  | "primary"
  | "secondary"
  | "tertiary"
  | "muted"
  | "emerald"
  | "gold"
  | "error"
  | "success"
  | "inverse";

export type TextSize =
  | "hero"
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "body"
  | "bodySm"
  | "caption"
  | "micro";

export interface ThemedTextProps extends TextProps {
  weight?: TextWeight;
  variant?: TextVariant;
  size?: TextSize;
}

const fontFamilyMap: Record<TextWeight, string> = {
  regular: "Jakarta-Regular",
  medium: "Jakarta-Medium",
  semibold: "Jakarta-SemiBold",
  bold: "Jakarta-Bold",
  extrabold: "Jakarta-ExtraBold",
};

const sizeStyles = StyleSheet.create({
  hero: { fontSize: 32, lineHeight: 40 },
  h1: { fontSize: 26, lineHeight: 34 },
  h2: { fontSize: 22, lineHeight: 28 },
  h3: { fontSize: 18, lineHeight: 24 },
  h4: { fontSize: 16, lineHeight: 22 },
  body: { fontSize: 14, lineHeight: 20 },
  bodySm: { fontSize: 13, lineHeight: 18 },
  caption: { fontSize: 12, lineHeight: 16 },
  micro: { fontSize: 10, lineHeight: 14 },
});

export const ThemedText: React.FC<ThemedTextProps> = ({
  style,
  weight = "regular",
  variant = "primary",
  size,
  ...props
}) => {
  const { theme } = useTheme();
  const fontFamily = fontFamilyMap[weight] || fontFamilyMap.regular;

  let color = theme.text;
  if (variant === "secondary") color = theme.textSecondary;
  else if (variant === "tertiary") color = theme.textTertiary;
  else if (variant === "muted") color = theme.textMuted || theme.textTertiary;
  else if (variant === "emerald") color = theme.primary;
  else if (variant === "gold") color = theme.accent;
  else if (variant === "error") color = theme.error;
  else if (variant === "success") color = theme.success;
  else if (variant === "inverse") color = theme.textOn;

  return (
    <Text
      style={[
        {
          fontFamily,
          color,
        },
        size ? sizeStyles[size] : undefined,
        style,
      ]}
      {...props}
    />
  );
};

export default ThemedText;
