import { MaterialIcons } from "@expo/vector-icons";
import { Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/contexts/ThemeContext";
import type { AndroidRelease } from "./release";

export function UpdateBanner({
  release,
  busy,
  download,
  dismiss,
}: {
  release: AndroidRelease;
  busy: boolean;
  download: () => void;
  dismiss: () => void;
}) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        top: insets.top + 8,
        left: 12,
        right: 12,
        alignItems: "center",
        zIndex: 100,
        elevation: 20,
      }}
    >
      <View
        accessibilityLiveRegion="polite"
        style={{
          width: "100%",
          maxWidth: 560,
          padding: 16,
          gap: 12,
          borderRadius: 22,
          backgroundColor: theme.surface,
          borderWidth: 1,
          borderColor: theme.accent,
          elevation: 8,
        }}
      >
        <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
          <View
            style={{
              padding: 10,
              borderRadius: 15,
              backgroundColor: theme.accentLight,
            }}
          >
            <MaterialIcons
              name="system-update"
              size={24}
              color={theme.accentText}
            />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text
              style={{
                color: theme.text,
                fontFamily: "Jakarta-SemiBold",
                fontSize: 15,
                lineHeight: 22,
              }}
            >
              Kampus {release.version} is ready
            </Text>
            <Text
              style={{
                color: theme.textSecondary,
                fontFamily: "Jakarta-Regular",
                fontSize: 12,
                lineHeight: 19,
              }}
            >
              Download the update, then open the APK to install it.
            </Text>
          </View>
        </View>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Remind me next time"
            onPress={dismiss}
            disabled={busy}
            style={{
              minHeight: 44,
              paddingHorizontal: 16,
              justifyContent: "center",
              borderRadius: 24,
              borderWidth: 1,
              borderColor: theme.border,
            }}
          >
            <Text style={{ color: theme.text, fontFamily: "Jakarta-Medium" }}>
              Later
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={{ disabled: busy, busy }}
            onPress={download}
            disabled={busy}
            style={{
              flex: 1,
              minHeight: 44,
              padding: 12,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 24,
              backgroundColor: theme.primary,
              opacity: busy ? 0.65 : 1,
            }}
          >
            <Text
              style={{
                color: theme.buttonText,
                fontFamily: "Jakarta-SemiBold",
                textAlign: "center",
              }}
            >
              {busy ? "Checking…" : "Download update"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}
