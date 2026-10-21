import { radius, typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { MaterialIcons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View, ViewProps } from "react-native";

export type BadgeVariant =
  | "primary"
  | "emerald"
  | "gold"
  | "verified"
  | "neutral"
  | "warning"
  | "error"
  | "outline";

export type BadgeSize = "sm" | "md";

export interface BadgeProps extends ViewProps {
  label: string;
  variant?: BadgeVariant;
  size?: BadgeSize;
  icon?: keyof typeof MaterialIcons.glyphMap;
}

export const Badge: React.FC<BadgeProps> = ({
  label,
  variant = "neutral",
  size = "md",
  icon,
  style,
  ...props
}) => {
  const { theme, isDark } = useTheme();

  let bg = theme.surfaceVariant;
  let text = theme.textSecondary;
  let borderColor: string | undefined = undefined;
  let defaultIcon: keyof typeof MaterialIcons.glyphMap | undefined = icon;

  switch (variant) {
    case "primary":
      bg = theme.primary;
      text = theme.buttonText;
      break;
    case "emerald":
      bg = theme.primaryLight;
      text = theme.primary;
      break;
    case "verified":
      bg = isDark ? "#122E22" : "#E8F5EF";
      text = isDark ? "#34D399" : "#0E4D38";
      borderColor = isDark ? "#1D4735" : "#CFE7DC";
      defaultIcon = icon || "verified";
      break;
    case "gold":
      bg = theme.goldLight;
      text = isDark ? "#FBBF24" : "#A67417";
      borderColor = isDark ? "#3B2E10" : "#F0DCB4";
      defaultIcon = icon || "star";
      break;
    case "warning":
      bg = theme.warningLight;
      text = theme.warning;
      break;
    case "error":
      bg = theme.errorLight;
      text = theme.error;
      break;
    case "outline":
      bg = "transparent";
      borderColor = theme.border;
      text = theme.textSecondary;
      break;
    case "neutral":
    default:
      bg = theme.surfaceVariant;
      text = theme.textSecondary;
      borderColor = theme.border;
      break;
  }

  const isSmall = size === "sm";

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: bg,
          borderColor,
          borderWidth: borderColor ? 1 : 0,
          paddingVertical: isSmall ? 3 : 5,
          paddingHorizontal: isSmall ? 8 : 10,
          borderRadius: radius.pill,
        },
        style,
      ]}
      {...props}
    >
      {defaultIcon && (
        <MaterialIcons
          name={defaultIcon}
          size={isSmall ? 12 : 14}
          color={text}
          style={styles.icon}
        />
      )}
      <Text
        style={[
          styles.text,
          {
            color: text,
            fontSize: isSmall ? 11 : 12,
            fontFamily: typography.fonts.semiBold,
          },
        ]}
      >
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
  },
  icon: {
    marginRight: 4,
  },
  text: {
    letterSpacing: 0.2,
    textTransform: "capitalize",
  },
});

export default Badge;
