import { radius, shadows } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import React from "react";
import {
  StyleSheet,
  TouchableOpacity,
  TouchableOpacityProps,
  View,
  ViewProps,
} from "react-native";

export interface CardProps extends ViewProps {
  onPress?: () => void;
  variant?: "elevated" | "outlined" | "flat";
  interactive?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  onPress,
  variant = "elevated",
  interactive = false,
  style,
  ...props
}) => {
  const { theme } = useTheme();

  const shadow =
    variant === "elevated"
      ? shadows.card
      : shadows.none;

  const containerStyle = [
    styles.card,
    shadow,
    {
      backgroundColor: theme.card,
      borderColor: theme.cardBorder,
      borderWidth: 1,
    },
    style,
  ];

  if (onPress || interactive) {
    return (
      <TouchableOpacity
        activeOpacity={0.88}
        onPress={onPress}
        style={containerStyle}
        {...(props as TouchableOpacityProps)}
      >
        {children}
      </TouchableOpacity>
    );
  }

  return (
    <View style={containerStyle} {...props}>
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    overflow: "hidden",
  },
});

export default Card;
