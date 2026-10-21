import { radius, typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { MaterialIcons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View, ViewProps } from "react-native";
import Button, { ButtonProps } from "./Button";

export interface EmptyStateProps extends ViewProps {
  icon?: keyof typeof MaterialIcons.glyphMap;
  title: string;
  description?: string;
  action?: {
    title: string;
    onPress: () => void;
    variant?: ButtonProps["variant"];
  };
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon = "home-work",
  title,
  description,
  action,
  style,
  ...props
}) => {
  const { theme, isDark } = useTheme();

  return (
    <View style={[styles.container, style]} {...props}>
      <View
        style={[
          styles.iconCircle,
          {
            backgroundColor: isDark ? "#172820" : "#E8F5EF",
            borderColor: isDark ? "#233A30" : "#D2ECDF",
          },
        ]}
      >
        <MaterialIcons name={icon} size={36} color={theme.primary} />
      </View>

      <Text
        style={[
          styles.title,
          {
            color: theme.text,
            fontFamily: typography.fonts.bold,
          },
        ]}
      >
        {title}
      </Text>

      {description && (
        <Text
          style={[
            styles.description,
            {
              color: theme.textSecondary,
              fontFamily: typography.fonts.regular,
            },
          ]}
        >
          {description}
        </Text>
      )}

      {action && (
        <View style={styles.actionContainer}>
          <Button
            title={action.title}
            onPress={action.onPress}
            variant={action.variant || "primary"}
            size="md"
          />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  iconCircle: {
    width: 76,
    height: 76,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
    borderWidth: 1,
  },
  title: {
    fontSize: 18,
    textAlign: "center",
    marginBottom: 6,
    letterSpacing: -0.2,
  },
  description: {
    fontSize: 13,
    textAlign: "center",
    lineHeight: 19,
    maxWidth: 280,
  },
  actionContainer: {
    marginTop: 20,
  },
});

export default EmptyState;
