import { radius, shadows, typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { MotionPressable } from "@/components/ui/MotionPressable";
import React from "react";
import {
  ActivityIndicator,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from "react-native";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "gold"
  | "danger";

export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends Omit<
  React.ComponentProps<typeof MotionPressable>,
  "style"
> {
  style?: StyleProp<ViewStyle>;
  title: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  iconLeft?: React.ReactNode;
  iconRight?: React.ReactNode;
  fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  iconLeft,
  iconRight,
  fullWidth = false,
  style,
  ...props
}) => {
  const { theme } = useTheme();

  // Size styles
  const sizeContainerStyle: ViewStyle = {
    paddingVertical: size === "sm" ? 8 : size === "lg" ? 16 : 12,
    paddingHorizontal: size === "sm" ? 14 : size === "lg" ? 24 : 18,
    borderRadius: radius.pill,
    minHeight: size === "sm" ? 38 : size === "lg" ? 56 : 50,
  };

  const fontSize = size === "sm" ? 13 : size === "lg" ? 16 : 14;

  // Variant styles
  let bg = theme.primary;
  let textColor = theme.buttonText;
  let borderColor: string | undefined = undefined;
  let shadowStyle: ViewStyle = shadows.subtle;

  switch (variant) {
    case "primary":
      bg = theme.primary;
      textColor = theme.buttonText;
      break;
    case "secondary":
      bg = theme.surfaceVariant;
      textColor = theme.primary;
      shadowStyle = shadows.none;
      break;
    case "outline":
      bg = "transparent";
      borderColor = theme.primary;
      textColor = theme.primary;
      shadowStyle = shadows.none;
      break;
    case "ghost":
      bg = "transparent";
      textColor = theme.text;
      shadowStyle = shadows.none;
      break;
    case "gold":
      bg = theme.accent;
      textColor = "#121A15";
      break;
    case "danger":
      bg = theme.error;
      textColor = "#FFFFFF";
      break;
  }

  const isDisabled = disabled || loading;

  return (
    <MotionPressable
      scaleTo={0.985}
      disabled={isDisabled}
      style={[
        styles.base,
        sizeContainerStyle,
        shadowStyle,
        {
          backgroundColor: bg,
          borderColor,
          borderWidth: borderColor ? 1.5 : 0,
          opacity: isDisabled ? 0.6 : 1,
          alignSelf: fullWidth ? "stretch" : "flex-start",
        },
        style,
      ]}
      {...props}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={textColor}
          style={styles.indicator}
        />
      ) : (
        <View style={styles.content}>
          {iconLeft && <View style={styles.iconLeft}>{iconLeft}</View>}
          <Text
            style={[
              styles.text,
              {
                color: textColor,
                fontSize,
                fontFamily: typography.fonts.semiBold,
              },
            ]}
          >
            {title}
          </Text>
          {iconRight && <View style={styles.iconRight}>{iconRight}</View>}
        </View>
      )}
    </MotionPressable>
  );
};

const styles = StyleSheet.create({
  base: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  text: {
    textAlign: "center",
    letterSpacing: 0.2,
  },
  iconLeft: {
    marginRight: 8,
  },
  iconRight: {
    marginLeft: 8,
  },
  indicator: {
    paddingVertical: 2,
  },
});

export default Button;
