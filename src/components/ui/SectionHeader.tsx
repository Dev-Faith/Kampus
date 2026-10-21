import { radius, typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import React from "react";
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewProps,
} from "react-native";

export interface SectionHeaderProps extends ViewProps {
  title: string;
  subtitle?: string;
  count?: number;
  actionText?: string;
  onAction?: () => void;
  rightElement?: React.ReactNode;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  subtitle,
  count,
  actionText,
  onAction,
  rightElement,
  style,
  ...props
}) => {
  const { theme, isDark } = useTheme();

  return (
    <View style={[styles.container, style]} {...props}>
      <View style={styles.titleGroup}>
        <View style={styles.titleRow}>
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

          {count !== undefined && (
            <View
              style={[
                styles.countBadge,
                {
                  backgroundColor: isDark ? "#172820" : "#E8F5EF",
                },
              ]}
            >
              <Text
                style={[
                  styles.countText,
                  {
                    color: theme.primary,
                    fontFamily: typography.fonts.semiBold,
                  },
                ]}
              >
                {count}
              </Text>
            </View>
          )}
        </View>

        {subtitle && (
          <Text
            style={[
              styles.subtitle,
              {
                color: theme.textSecondary,
                fontFamily: typography.fonts.regular,
              },
            ]}
          >
            {subtitle}
          </Text>
        )}
      </View>

      {rightElement ? (
        rightElement
      ) : actionText && onAction ? (
        <TouchableOpacity
          onPress={onAction}
          activeOpacity={0.7}
          hitSlop={8}
          style={styles.actionButton}
        >
          <Text
            style={[
              styles.actionText,
              {
                color: theme.primary,
                fontFamily: typography.fonts.semiBold,
              },
            ]}
          >
            {actionText}
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  titleGroup: {
    flex: 1,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  title: {
    fontSize: 20,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  countBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  countText: {
    fontSize: 11,
  },
  actionButton: {
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  actionText: {
    fontSize: 13,
  },
});

export default SectionHeader;
