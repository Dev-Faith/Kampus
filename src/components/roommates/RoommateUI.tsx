import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  type ScrollViewInstance,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/contexts/ThemeContext";

export const row = { flexDirection: "row", flexWrap: "wrap", gap: 8 } as const;
export function Copy({
  children,
  title = false,
}: {
  children: ReactNode;
  title?: boolean;
}) {
  const { theme } = useTheme();
  return (
    <Text
      style={{
        color: title ? theme.text : theme.textSecondary,
        fontFamily: title ? "Jakarta-SemiBold" : "Jakarta-Regular",
        fontSize: title ? 19 : 14,
        lineHeight: title ? 27 : 23,
      }}
    >
      {children}
    </Text>
  );
}
export function Action({
  label,
  onPress,
  active = false,
  disabled = false,
  fullWidth = false,
  selection = false,
}: {
  label: string;
  onPress: () => void;
  active?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  selection?: boolean;
}) {
  const { theme } = useTheme();
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityState={{ disabled, selected: active }}
      disabled={disabled}
      onPress={onPress}
      activeOpacity={0.75}
      style={{
        alignSelf: fullWidth ? "stretch" : "flex-start",
        borderRadius: 26,
        borderWidth: 1,
        borderColor: active
          ? selection
            ? theme.accent
            : theme.primary
          : theme.border,
        backgroundColor: active
          ? selection
            ? theme.accentLight
            : theme.primary
          : theme.surface,
        paddingHorizontal: 18,
        paddingVertical: 12,
        minHeight: 46,
        justifyContent: "center",
        alignItems: "center",
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <Text
        style={{
          color: active
            ? selection
              ? theme.accentText
              : theme.buttonText
            : theme.text,
          fontFamily: "Jakarta-SemiBold",
          fontSize: 13,
          lineHeight: 20,
          textAlign: "center",
        }}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}
export function Field({
  label,
  value,
  change,
  numeric = false,
  maxLength = 1000,
  multi = false,
  placeholder,
  hint,
  disabled = false,
}: {
  label: string;
  value: string;
  change: (value: string) => void;
  numeric?: boolean;
  maxLength?: number;
  multi?: boolean;
  placeholder?: string;
  hint?: string;
  disabled?: boolean;
}) {
  const { theme } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 9 }}>
      <Text
        style={{
          color: theme.text,
          fontFamily: "Jakarta-SemiBold",
          fontSize: 13,
          lineHeight: 21,
        }}
      >
        {label}
      </Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={change}
        editable={!disabled}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType={numeric ? "decimal-pad" : "default"}
        maxLength={maxLength}
        multiline={multi}
        textAlignVertical={multi ? "top" : "center"}
        placeholder={placeholder}
        placeholderTextColor={theme.inputPlaceholder}
        selectionColor={theme.accent}
        style={{
          color: theme.text,
          backgroundColor: theme.input,
          borderColor: focused ? theme.inputBorderFocused : theme.inputBorder,
          borderWidth: 1,
          borderRadius: 14,
          paddingHorizontal: 15,
          paddingVertical: 14,
          minHeight: multi ? 130 : 52,
          fontFamily: "Jakarta-Regular",
          fontSize: 15,
          lineHeight: 23,
        }}
      />
      {(hint || multi) && (
        <View
          style={{
            flexDirection: "row",
            gap: 12,
            justifyContent: "space-between",
          }}
        >
          {hint && (
            <Text
              style={{
                flex: 1,
                fontFamily: "Jakarta-Regular",
                color: theme.textSecondary,
                fontSize: 11,
                lineHeight: 18,
              }}
            >
              {hint}
            </Text>
          )}
          {multi && (
            <Text
              style={{
                fontFamily: "Jakarta-Regular",
                color: theme.textSecondary,
                fontSize: 11,
                lineHeight: 18,
              }}
            >
              {value.length}/{maxLength}
            </Text>
          )}
        </View>
      )}
    </View>
  );
}
export function Card({ children }: { children: ReactNode }) {
  const { theme } = useTheme();
  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: theme.border,
        backgroundColor: theme.surface,
        borderRadius: 24,
        padding: 20,
        gap: 13,
      }}
    >
      {children}
    </View>
  );
}
export function Options({
  items,
  value,
  select,
}: {
  items: [string, string][];
  value: string;
  select: (value: string) => void;
}) {
  return (
    <View style={row}>
      {items.map(([id, label]) => (
        <Action
          key={id}
          label={label}
          active={value === id}
          selection
          onPress={() => select(id)}
        />
      ))}
    </View>
  );
}
export function PrivacyNote({ children }: { children: ReactNode }) {
  const { theme } = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        gap: 10,
        padding: 15,
        borderRadius: 16,
        backgroundColor: theme.surfaceVariant,
      }}
    >
      <Ionicons
        name="shield-checkmark-outline"
        size={19}
        color={theme.accentText}
        style={{ marginTop: 2 }}
      />
      <Text
        style={{
          flex: 1,
          color: theme.textSecondary,
          fontFamily: "Jakarta-Regular",
          fontSize: 12,
          lineHeight: 21,
        }}
      >
        {children}
      </Text>
    </View>
  );
}
export function FormError({ message }: { message: string }) {
  const { theme } = useTheme();
  return message ? (
    <Text
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={{
        backgroundColor: theme.errorLight,
        color: theme.error,
        padding: 12,
        borderRadius: 12,
        fontFamily: "Jakarta-Medium",
        fontSize: 12,
        lineHeight: 20,
      }}
    >
      {message}
    </Text>
  ) : null;
}
export function Sheet({
  title,
  description,
  close,
  children,
  footer,
  progress,
  scrollKey = 0,
  busy = false,
  compact = false,
}: {
  title: string;
  description?: string;
  close: () => void;
  children: ReactNode;
  footer?: ReactNode;
  progress?: ReactNode;
  scrollKey?: number;
  busy?: boolean;
  compact?: boolean;
}) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollViewInstance>(null);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      () => setKeyboardVisible(true),
    );
    const hide = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      () => setKeyboardVisible(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [scrollKey]);
  return (
    <Modal
      visible
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={() => {
        if (!busy) close();
      }}
    >
      <SafeAreaView
        edges={["top"]}
        style={{ flex: 1, backgroundColor: theme.modalScrim }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={{ flex: 1, justifyContent: "flex-end", alignItems: "center" }}
        >
          <View
            accessibilityViewIsModal
            style={{
              width: "100%",
              maxWidth: 640,
              maxHeight: "96%",
              ...(compact ? {} : { flex: 1 }),
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              overflow: "hidden",
              backgroundColor: theme.background,
            }}
          >
            <View
              style={{
                paddingHorizontal: 22,
                paddingTop: keyboardVisible ? 12 : 22,
                paddingBottom: keyboardVisible ? 12 : 18,
                borderBottomWidth: 1,
                borderColor: theme.border,
                gap: 18,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  gap: 12,
                  alignItems: "flex-start",
                }}
              >
                <View style={{ flex: 1, gap: 8 }}>
                  {!keyboardVisible && (
                    <Text
                      style={{
                        color: theme.accentText,
                        fontFamily: "Jakarta-SemiBold",
                        fontSize: 10,
                        letterSpacing: 1.5,
                      }}
                    >
                      KAMPUS · ROOMMATES
                    </Text>
                  )}
                  <Text
                    accessibilityRole="header"
                    style={{
                      color: theme.text,
                      fontFamily: "Jakarta-SemiBold",
                      fontSize: keyboardVisible ? 18 : 24,
                      lineHeight: keyboardVisible ? 24 : 31,
                      letterSpacing: -0.7,
                    }}
                  >
                    {title}
                  </Text>
                  {!keyboardVisible && description && (
                    <Text
                      style={{
                        color: theme.textSecondary,
                        fontFamily: "Jakarta-Regular",
                        fontSize: 12,
                        lineHeight: 20,
                      }}
                    >
                      {description}
                    </Text>
                  )}
                </View>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Close form"
                  accessibilityState={{ disabled: busy }}
                  disabled={busy}
                  onPress={close}
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 22,
                    borderWidth: 1,
                    borderColor: theme.border,
                    backgroundColor: theme.surface,
                    alignItems: "center",
                    justifyContent: "center",
                    opacity: busy ? 0.5 : 1,
                  }}
                >
                  <Ionicons name="close" size={21} color={theme.text} />
                </TouchableOpacity>
              </View>
              {!keyboardVisible && progress}
            </View>
            <ScrollView
              ref={scroll}
              style={{
                flexShrink: 1,
                ...(compact ? { flexGrow: 0 } : { flex: 1 }),
              }}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              contentContainerStyle={{
                padding: 22,
                paddingBottom: footer ? 26 : Math.max(insets.bottom, 22),
                gap: 22,
              }}
            >
              {children}
            </ScrollView>
            {footer && (
              <View
                style={{
                  flexShrink: 0,
                  paddingHorizontal: 22,
                  paddingTop: 15,
                  paddingBottom: Math.max(insets.bottom, 16),
                  gap: 12,
                  borderTopWidth: 1,
                  borderColor: theme.border,
                  backgroundColor: theme.background,
                }}
              >
                {footer}
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}
