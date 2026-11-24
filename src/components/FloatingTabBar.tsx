import { MotionPressable } from "@/components/ui/MotionPressable";
import { typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { MaterialIcons } from "@expo/vector-icons";
import type { BottomTabBarProps } from "expo-router/tabs";
import React from "react";
import { StyleSheet, Text, View, ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** A labeled, floating navigation bar with a clear selected state. */
export default function FloatingTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
}: BottomTabBarProps) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const currentRoute = state.routes[state.index];
  const currentOptions = descriptors[currentRoute.key].options;
  const tabBarStyle = StyleSheet.flatten(
    currentOptions.tabBarStyle as ViewStyle,
  ) as ViewStyle | undefined;

  if (tabBarStyle?.display === "none") return null;

  return (
    <View
      style={[
        styles.outer,
        {
          paddingBottom: Math.max(insets.bottom, 8),
          backgroundColor: theme.surface,
        },
      ]}
    >
      <View
        style={[
          styles.bar,
          {
            backgroundColor: theme.surface,
            borderTopColor: theme.border,
          },
        ]}
      >
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const focused = state.index === index;
          const label =
            typeof options.tabBarLabel === "string"
              ? options.tabBarLabel
              : options.title || route.name;
          const badge = options.tabBarBadge;
          const onPress = () => {
            const event = emitter.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          return (
            <MotionPressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={options.tabBarAccessibilityLabel || label}
              accessibilityState={focused ? { selected: true } : {}}
              aria-selected={focused}
              testID={options.tabBarButtonTestID}
              onPress={onPress}
              onLongPress={() =>
                emitter.emit({ type: "tabLongPress", target: route.key })
              }
              style={styles.tabButton}
            >
              <View style={styles.tabContent}>
                <View style={styles.iconWrap}>
                  {options.tabBarIcon ? (
                    options.tabBarIcon({
                      color: focused ? theme.accentCoral : theme.textSecondary,
                      focused,
                      size: 21,
                    })
                  ) : (
                    <MaterialIcons
                      name="circle"
                      size={18}
                      color={focused ? theme.buttonText : theme.textSecondary}
                    />
                  )}
                  {badge !== undefined && badge !== null && (
                    <View style={[styles.badge, { backgroundColor: theme.text }]}>
                      <Text style={[styles.badgeText, { color: theme.surface }]}>
                        {typeof badge === "string" || typeof badge === "number"
                          ? badge
                          : ""}
                      </Text>
                    </View>
                  )}
                </View>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.label,
                    {
                      color: focused ? theme.accentCoral : theme.textSecondary,
                      fontFamily: focused
                        ? typography.fonts.semiBold
                        : typography.fonts.medium,
                    },
                  ]}
                >
                  {label}
                </Text>
                {focused && <View style={[styles.activeMark, { backgroundColor: theme.accentCoral }]} />}
              </View>
            </MotionPressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    paddingHorizontal: 0,
    paddingTop: 0,
  },
  bar: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingTop: 5,
    borderTopWidth: 1,
  },
  tabButton: {
    flex: 1,
    minWidth: 0,
    height: 56,
    paddingHorizontal: 2,
  },
  tabContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingHorizontal: 4,
    paddingBottom: 2,
  },
  iconWrap: {
    position: "relative",
  },
  label: {
    fontSize: 10,
    letterSpacing: 0.05,
  },
  activeMark: {
    position: "absolute",
    bottom: 0,
    width: 18,
    height: 2,
    borderRadius: 2,
  },
  badge: {
    position: "absolute",
    top: -4,
    right: -8,
    minWidth: 15,
    height: 15,
    paddingHorizontal: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: {
    color: "#FFFFFF",
    fontSize: 8,
    fontFamily: "Jakarta-Bold",
  },
});
