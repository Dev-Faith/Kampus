import { MaterialIcons } from "@expo/vector-icons";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useTheme } from "@/contexts/ThemeContext";
import { typography } from "@/constants/theme";

export function AccountRow({
  icon,
  title,
  description,
  onPress,
  last = false,
  busy = false,
  tone = "sage",
}: {
  icon: keyof typeof MaterialIcons.glyphMap;
  title: string;
  description?: string;
  onPress: () => void;
  last?: boolean;
  busy?: boolean;
  tone?: "sage" | "clay";
}) {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={description}
      accessibilityState={{ disabled: busy, busy }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          borderBottomColor: theme.borderLight,
          borderBottomWidth: last ? 0 : 1,
          opacity: pressed || busy ? 0.65 : 1,
        },
      ]}
    >
      <View
        style={[
          styles.icon,
          {
            backgroundColor:
              tone === "clay" ? theme.accentLight : theme.accentBlueLight,
          },
        ]}
      >
        <MaterialIcons
          name={icon}
          size={21}
          color={tone === "clay" ? theme.accent : theme.accentBlue}
        />
      </View>
      <View style={styles.copy}>
        <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
        {!!description && (
          <Text style={[styles.description, { color: theme.textSecondary }]}>
            {description}
          </Text>
        )}
      </View>
      {busy ? (
        <ActivityIndicator color={theme.accent} size="small" />
      ) : (
        <MaterialIcons
          name="chevron-right"
          size={20}
          color={theme.textTertiary}
        />
      )}
    </Pressable>
  );
}
const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 17,
    marginHorizontal: 17,
    minHeight: 76,
  },
  icon: {
    width: 39,
    height: 39,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  copy: { flex: 1, minWidth: 0, gap: 3 },
  title: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 13,
    lineHeight: 20,
  },
  description: {
    fontFamily: typography.fonts.regular,
    fontSize: 11,
    lineHeight: 18,
  },
});
