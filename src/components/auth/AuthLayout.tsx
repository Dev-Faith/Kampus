import { typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { MaterialIcons } from "@expo/vector-icons";
import React, {
  type ComponentProps,
  type ComponentRef,
  type Ref,
  useState,
} from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Icon = ComponentProps<typeof MaterialIcons>["name"];
const fonts = typography.fonts;

/** One visual language for account entry, verification and device unlock. */
export function AuthLayout({
  title,
  description,
  eyebrow,
  icon = "vpn-key",
  step,
  onBack,
  backDisabled,
  children,
}: {
  title: string;
  description: string;
  eyebrow: string;
  icon?: Icon;
  step?: 1 | 2 | 3;
  onBack?: () => void;
  backDisabled?: boolean;
  children: React.ReactNode;
}) {
  const { theme } = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={s.page}
        >
          <View style={s.brandRow}>
            {onBack ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Go back"
                disabled={backDisabled}
                onPress={onBack}
                style={({ pressed }) => [
                  s.back,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    opacity: pressed || backDisabled ? 0.5 : 1,
                  },
                ]}
              >
                <MaterialIcons name="arrow-back" size={20} color={theme.text} />
              </Pressable>
            ) : null}
            <Text style={[s.brand, { color: theme.text }]}>
              kampus<Text style={{ color: theme.accent }}>.</Text>
            </Text>
            <Text style={[s.brandNote, { color: theme.textSecondary }]}>
              ROOM TO BELONG
            </Text>
          </View>
          <View style={s.hero}>
            <View
              pointerEvents="none"
              accessible={false}
              importantForAccessibility="no-hide-descendants"
              style={s.heroArch}
            />
            <View style={s.heroTop}>
              <Text style={s.eyebrow}>{eyebrow}</Text>
              <View
                accessible={false}
                importantForAccessibility="no-hide-descendants"
                style={s.keyTag}
              >
                <View style={s.tagHole} />
                <MaterialIcons name={icon} size={27} color="#64412E" />
              </View>
            </View>
            <Text accessibilityRole="header" style={s.title}>
              {title}
            </Text>
            <Text style={s.description}>{description}</Text>
          </View>
          {step ? (
            <View
              accessibilityLabel={`Step ${step} of 3: ${["Account", "Verify email", "Your profile"][step - 1]}`}
              style={s.steps}
            >
              {["Account", "Verify email", "Your profile"].map((label, i) => (
                <View key={label} style={s.step}>
                  <View
                    style={[
                      s.stepNumber,
                      {
                        backgroundColor:
                          step > i ? theme.accent : theme.surfaceVariant,
                      },
                    ]}
                  >
                    {step > i + 1 ? (
                      <MaterialIcons name="check" size={12} color="#fff" />
                    ) : (
                      <Text
                        style={[
                          s.stepDigit,
                          { color: step > i ? "#fff" : theme.textSecondary },
                        ]}
                      >
                        {i + 1}
                      </Text>
                    )}
                  </View>
                  <Text
                    style={[
                      s.stepLabel,
                      {
                        color:
                          step === i + 1 ? theme.text : theme.textSecondary,
                      },
                    ]}
                  >
                    {label}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function AuthCard({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();
  return (
    <View
      style={[
        s.card,
        { backgroundColor: theme.surface, borderColor: theme.border },
      ]}
    >
      {children}
    </View>
  );
}

export function AuthText({
  children,
  heading = false,
}: {
  children: React.ReactNode;
  heading?: boolean;
}) {
  const { theme } = useTheme();
  return (
    <Text
      style={[
        heading ? s.sectionTitle : s.body,
        { color: heading ? theme.text : theme.textSecondary },
      ]}
    >
      {children}
    </Text>
  );
}

export function AuthField({
  label,
  icon,
  error,
  hint,
  password,
  inputRef,
  ...props
}: TextInputProps & {
  label: string;
  icon: Icon;
  error?: string;
  hint?: string;
  password?: boolean;
  inputRef?: Ref<ComponentRef<typeof TextInput>>;
}) {
  const { theme } = useTheme();
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  return (
    <View style={s.field}>
      <Text style={[s.label, { color: theme.text }]}>{label}</Text>
      <View
        style={[
          s.inputRow,
          {
            backgroundColor: theme.background,
            borderColor: error
              ? theme.error
              : focused
                ? theme.accent
                : theme.border,
          },
        ]}
      >
        <MaterialIcons
          accessible={false}
          name={icon}
          size={19}
          color={focused ? theme.accent : theme.textSecondary}
        />
        <TextInput
          {...props}
          ref={inputRef}
          accessibilityLabel={label}
          accessibilityHint={error || hint}
          placeholderTextColor={theme.inputPlaceholder}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry={password && !visible}
          onFocus={(event) => {
            setFocused(true);
            props.onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            props.onBlur?.(event);
          }}
          style={[s.input, { color: theme.text }, props.style]}
        />
        {password ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
            accessibilityState={{ disabled: props.editable === false }}
            disabled={props.editable === false}
            onPress={() => setVisible(!visible)}
            style={s.visibility}
          >
            <MaterialIcons
              name={visible ? "visibility-off" : "visibility"}
              size={20}
              color={theme.textSecondary}
            />
          </Pressable>
        ) : null}
      </View>
      {!!error ? (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={[s.hint, { color: theme.error }]}
        >
          {error}
        </Text>
      ) : !!hint ? (
        <Text style={[s.hint, { color: theme.textSecondary }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

export function AuthAction({
  label,
  onPress,
  loading,
  disabled,
  secondary = false,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  secondary?: boolean;
}) {
  const { theme } = useTheme();
  const foreground = secondary ? theme.text : "#F8F3E8";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{
        disabled: !!(disabled || loading),
        busy: !!loading,
      }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        s.action,
        {
          backgroundColor: secondary ? theme.surfaceVariant : "#213B2D",
          borderColor: secondary ? theme.border : "#3B5544",
          opacity: disabled || loading ? 0.55 : pressed ? 0.8 : 1,
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={foreground} />
      ) : (
        <>
          <Text style={[s.actionLabel, { color: foreground }]}>{label}</Text>
          <MaterialIcons name="arrow-forward" size={19} color={foreground} />
        </>
      )}
    </Pressable>
  );
}

export function AuthLink({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.link,
        { opacity: disabled ? 0.5 : pressed ? 0.65 : 1 },
      ]}
    >
      <Text style={[s.linkLabel, { color: theme.accent }]}>{label}</Text>
    </Pressable>
  );
}

export function AuthNotice({
  message,
  error = false,
}: {
  message: string;
  error?: boolean;
}) {
  const { theme } = useTheme();
  if (!message) return null;
  return (
    <View
      accessibilityRole={error ? "alert" : undefined}
      accessibilityLiveRegion="polite"
      style={[
        s.notice,
        { backgroundColor: error ? theme.errorLight : theme.surfaceVariant },
      ]}
    >
      <MaterialIcons
        name={error ? "error-outline" : "info-outline"}
        color={error ? theme.error : theme.accentBlue}
        size={18}
      />
      <Text
        style={[
          s.noticeText,
          { color: error ? theme.error : theme.textSecondary },
        ]}
      >
        {message}
      </Text>
    </View>
  );
}

export type AccountRole = "student" | "landlord";
export function AccountChoice({
  value,
  onChange,
  disabled,
  detailed = false,
}: {
  value: AccountRole | null;
  onChange: (role: AccountRole) => void;
  disabled?: boolean;
  detailed?: boolean;
}) {
  const { theme } = useTheme();
  return (
    <View style={s.field}>
      <Text style={[s.label, { color: theme.text }]}>Account type</Text>
      <View style={s.roles}>
        {(["student", "landlord"] as const).map((role) => {
          const selected = value === role;
          return (
            <Pressable
              key={role}
              accessibilityRole="radio"
              accessibilityLabel={
                role === "student" ? "Student account" : "Agent / Landlord account"
              }
              accessibilityState={{ checked: selected, disabled: !!disabled }}
              disabled={disabled}
              onPress={() => onChange(role)}
              style={({ pressed }) => [
                s.role,
                {
                  backgroundColor: selected
                    ? theme.accentBlueLight
                    : theme.background,
                  borderColor: selected ? theme.accentBlue : theme.border,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <View style={s.roleTop}>
                <MaterialIcons
                  name={role === "student" ? "school" : "apartment"}
                  size={21}
                  color={selected ? theme.accentBlue : theme.textSecondary}
                />
                {selected ? (
                  <MaterialIcons
                    name="check-circle"
                    size={16}
                    color={theme.accentBlue}
                  />
                ) : null}
              </View>
              <Text style={[s.roleLabel, { color: theme.text }]}>
                {role === "student" ? "Student" : "Agent / Landlord"}
              </Text>
              {detailed ? (
                <Text style={[s.hint, { color: theme.textSecondary }]}>
                  {role === "student"
                    ? "Find your next home"
                    : "List & manage units"}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function authError(error: unknown, fallback: string): string {
  const value = error as {
    data?: { message?: unknown };
    message?: unknown;
    status?: unknown;
  };
  const message = value?.data?.message || value?.message;
  if (typeof message === "string") return message;
  if (Array.isArray(message))
    return (
      message.filter((item) => typeof item === "string").join("\n") || fallback
    );
  if (value?.status === "FETCH_ERROR" || value?.status === "TIMEOUT_ERROR")
    return "We couldn't connect. Check your internet and try again.";
  return fallback;
}

const s = StyleSheet.create({
  page: {
    flexGrow: 1,
    padding: 20,
    paddingBottom: 32,
    gap: 20,
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 44,
  },
  back: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    borderWidth: 1,
  },
  brand: { fontFamily: fonts.extraBold, fontSize: 24, letterSpacing: -1 },
  brandNote: {
    flex: 1,
    textAlign: "right",
    fontFamily: fonts.bold,
    fontSize: 8,
    letterSpacing: 1.4,
  },
  hero: {
    backgroundColor: "#213B2D",
    borderRadius: 28,
    padding: 24,
    overflow: "hidden",
    gap: 10,
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  heroArch: {
    position: "absolute",
    top: -70,
    right: -45,
    width: 210,
    height: 240,
    borderWidth: 1,
    borderColor: "#48634F",
    borderRadius: 110,
    transform: [{ rotate: "24deg" }],
  },
  eyebrow: {
    flex: 1,
    fontFamily: fonts.bold,
    fontSize: 9,
    letterSpacing: 1.8,
    lineHeight: 16,
    color: "#E5C2A9",
  },
  keyTag: {
    width: 42,
    height: 56,
    backgroundColor: "#E5C2A9",
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    transform: [{ rotate: "12deg" }],
  },
  tagHole: { width: 5, height: 5, borderRadius: 3, backgroundColor: "#213B2D" },
  title: {
    fontFamily: fonts.extraBold,
    fontSize: 28,
    lineHeight: 35,
    letterSpacing: -1,
    color: "#F5F0E6",
  },
  description: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 19,
    color: "#CAD6CA",
    maxWidth: 340,
  },
  steps: { flexDirection: "row", justifyContent: "space-between", gap: 6 },
  step: { flexDirection: "row", alignItems: "center", flexShrink: 1, gap: 5 },
  stepNumber: {
    width: 21,
    height: 21,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  stepDigit: { fontFamily: fonts.bold, fontSize: 9 },
  stepLabel: { flexShrink: 1, fontFamily: fonts.semiBold, fontSize: 9 },
  card: { borderRadius: 24, borderWidth: 1, padding: 20, gap: 20 },
  sectionTitle: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 24 },
  body: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 20 },
  field: { gap: 8 },
  label: { fontFamily: fonts.semiBold, fontSize: 12, lineHeight: 18 },
  inputRow: {
    borderWidth: 1,
    borderRadius: 14,
    minHeight: 54,
    paddingLeft: 14,
    paddingRight: 6,
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  input: {
    flex: 1,
    minWidth: 0,
    fontFamily: fonts.medium,
    fontSize: 13,
    paddingVertical: 16,
    paddingHorizontal: 0,
  },
  visibility: {
    width: 44,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  hint: { fontFamily: fonts.regular, fontSize: 10, lineHeight: 16 },
  action: {
    minHeight: 54,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 15,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  actionLabel: {
    flexShrink: 1,
    fontFamily: fonts.bold,
    fontSize: 13,
    lineHeight: 20,
    textAlign: "center",
  },
  link: {
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 5,
    paddingVertical: 10,
  },
  linkLabel: {
    fontFamily: fonts.bold,
    fontSize: 12,
    lineHeight: 19,
    textAlign: "center",
  },
  notice: {
    padding: 14,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  noticeText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 11,
    lineHeight: 18,
  },
  roles: { flexDirection: "row", gap: 10 },
  role: {
    flex: 1,
    minWidth: 0,
    borderWidth: 1,
    borderRadius: 16,
    padding: 13,
    gap: 6,
  },
  roleTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  roleLabel: { fontFamily: fonts.bold, fontSize: 12 },
});
