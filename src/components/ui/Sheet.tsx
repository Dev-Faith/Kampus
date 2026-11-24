import type { ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/contexts/ThemeContext";

/** Native modal keeps the underlying screen out of the touch/accessibility tree. */
export function Sheet({
  visible,
  onClose,
  label,
  closeButton = false,
  compact = false,
  fitContent = false,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  label: string;
  closeButton?: boolean;
  compact?: boolean;
  fitContent?: boolean;
  children: ReactNode;
}) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const maxHeight = Math.min(height * (compact ? 0.76 : 0.9), height - insets.top - 16);
  return (
    <Modal
      visible={visible}
      transparent
      animationType={reducedMotion ? "none" : "fade"}
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.overlay}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Dismiss ${label}`}
          onPress={onClose}
          style={styles.backdrop}
        />
        <View
          role="dialog"
          accessibilityLabel={label}
          accessibilityViewIsModal
          style={[
            styles.panel,
            {
              height: fitContent ? undefined : maxHeight,
              maxHeight,
              paddingBottom: Math.max(insets.bottom, 12),
              backgroundColor: theme.sheetBackground,
              borderColor: theme.border,
            },
          ]}
        >
          {closeButton && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Close ${label}`}
              onPress={onClose}
              style={[styles.close, { backgroundColor: theme.surfaceVariant }]}
            >
              <MaterialIcons name="close" size={21} color={theme.text} />
            </Pressable>
          )}
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end", alignItems: "center" },
  backdrop: {
    position: "absolute",
    inset: 0,
    backgroundColor: "rgba(13, 22, 18, 0.48)",
  },
  panel: {
    width: "100%",
    maxWidth: 600,
    flexShrink: 1,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    overflow: "hidden",
    paddingTop: 20,
  },
  close: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-end",
    marginRight: 22,
    marginBottom: 4,
  },
});
