/**
 * Sign Up Screen - Create a new account by verifying email and role
 */

import { useSendOTPMutation, useRegistrationStatusQuery } from "@/api/auth.api";
import { useTheme } from "@/contexts/ThemeContext";
import { StorageService } from "@/services/storage.service";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setUserRole } from "@/store/slices/authSlice";
import { validateEmail } from "@/utils/validators";
import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useMemo } from "react";
import { Controller, useForm } from "react-hook-form";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";

interface SignupFormData {
  email: string;
  password: string;
  confirmPassword: string;
}

type UserRole = "student" | "landlord";

const SignupScreen: React.FC = () => {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const selectedRole = useAppSelector(
    (state): UserRole | null => state.auth.userRole as UserRole | null,
  );
  const { theme } = useTheme();
  const dynamicStyles = useMemo(() => createDynamicStyles(theme), [theme]);

  const {
    control,
    handleSubmit,
    getValues,
    resetField,
    formState: { errors },
  } = useForm<SignupFormData>({
    defaultValues: { email: "", password: "", confirmPassword: "" },
  });

  const [sendOTP, { isLoading, reset: resetRequest }] = useSendOTPMutation();
  const {
    data: readiness,
    isError: readinessFailed,
    refetch: recheck,
  } = useRegistrationStatusQuery();

  const handleSelectRole = async (role: UserRole) => {
    dispatch(setUserRole(role));

    try {
      await StorageService.setUserRole(role);
    } catch {}
  };

  const onSubmit = async (data: SignupFormData) => {
    try {
      if (!selectedRole) {
        Toast.show({
          type: "error",
          text1: "Select a Role",
          text2: "Choose student or landlord to continue",
        });
        return;
      }

      const email = data.email.trim().toLowerCase();
      const result = await sendOTP({
        email,
        password: data.password,
        userType: selectedRole.toUpperCase() as "STUDENT" | "LANDLORD",
      }).unwrap();
      resetField("password");
      resetField("confirmPassword");
      resetRequest();
      router.push({
        pathname: "/(auth)/otp",
        params: {
          email,
          requestId: result.requestId,
          expiresAt: String(Date.now() + result.expiresIn * 1000),
          resendAt: String(Date.now() + result.resendAfterSeconds * 1000),
        },
      });
    } catch (error: any) {
      const errorMessage =
        error?.data?.message || error?.message || "Please try again";

      Toast.show({
        type: "error",
        text1: "Account Creation Failed",
        text2: errorMessage,
      });
    }
  };

  return (
    <SafeAreaView style={[styles.container, dynamicStyles.container]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
        enabled
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.headerContainer}>
            <View style={[styles.badge, dynamicStyles.badge]}>
              <MaterialIcons
                name="person-add-alt-1"
                size={20}
                color={theme.primary}
              />
              <Text style={[styles.badgeText, dynamicStyles.badgeText]}>
                New account
              </Text>
            </View>
            <Text style={[styles.title, dynamicStyles.title]}>
              Create your account
            </Text>
            <Text style={[styles.subtitle, dynamicStyles.subtitle]}>
              Choose your account type, then verify your email to get started.
            </Text>
          </View>

          <View style={[styles.formCard, dynamicStyles.formCard]}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, dynamicStyles.sectionTitle]}>
                Choose account type
              </Text>
              <Text
                style={[styles.sectionCaption, dynamicStyles.sectionCaption]}
              >
                This determines the experience you’ll see in Kampus.
              </Text>
            </View>

            <View style={styles.roleGrid}>
              <TouchableOpacity
                activeOpacity={0.85}
                disabled={isLoading}
                onPress={() => handleSelectRole("student")}
                style={[
                  styles.roleCard,
                  dynamicStyles.roleCard,
                  selectedRole === "student" && styles.roleCardActive,
                  selectedRole === "student" && dynamicStyles.roleCardActive,
                ]}
              >
                <MaterialIcons
                  name="school"
                  size={28}
                  color={
                    selectedRole === "student"
                      ? theme.primary
                      : theme.textSecondary
                  }
                />
                <Text style={[styles.roleTitle, dynamicStyles.roleTitle]}>
                  Student
                </Text>
                <Text
                  style={[
                    styles.roleDescription,
                    dynamicStyles.roleDescription,
                  ]}
                >
                  Search, save, and book verified lodges near campus.
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                disabled={isLoading}
                onPress={() => handleSelectRole("landlord")}
                style={[
                  styles.roleCard,
                  dynamicStyles.roleCard,
                  selectedRole === "landlord" && styles.roleCardActive,
                  selectedRole === "landlord" && dynamicStyles.roleCardActive,
                ]}
              >
                <MaterialIcons
                  name="home-work"
                  size={28}
                  color={
                    selectedRole === "landlord"
                      ? theme.primary
                      : theme.textSecondary
                  }
                />
                <Text style={[styles.roleTitle, dynamicStyles.roleTitle]}>
                  Landlord
                </Text>
                <Text
                  style={[
                    styles.roleDescription,
                    dynamicStyles.roleDescription,
                  ]}
                >
                  List properties, manage bookings, and track occupancy.
                </Text>
              </TouchableOpacity>
            </View>

            {(["email", "password", "confirmPassword"] as const).map((name) => (
              <Controller
                key={name}
                control={control}
                name={name}
                rules={{
                  required: "This field is required",
                  validate: (value) =>
                    name === "email"
                      ? validateEmail(value.trim()) ||
                        "Enter a valid email address"
                      : name === "confirmPassword"
                        ? value === getValues("password") ||
                          "Passwords do not match"
                        : value.length >= 8 || "Use at least 8 characters",
                }}
                render={({ field: { onChange, value } }) => (
                  <View style={styles.inputGroup}>
                    <Text style={[styles.label, dynamicStyles.label]}>
                      {name === "email"
                        ? "Email address"
                        : name === "password"
                          ? "Create a password"
                          : "Confirm password"}
                    </Text>
                    <TextInput
                      style={[
                        styles.input,
                        dynamicStyles.input,
                        errors[name] && styles.inputError,
                      ]}
                      placeholder={
                        name === "email"
                          ? "you@example.com"
                          : "At least 8 characters"
                      }
                      placeholderTextColor={theme.inputPlaceholder}
                      value={value}
                      onChangeText={onChange}
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete={name === "email" ? "email" : "new-password"}
                      secureTextEntry={name !== "email"}
                      keyboardType={
                        name === "email" ? "email-address" : "default"
                      }
                      maxLength={name === "email" ? 255 : 72}
                      editable={!isLoading}
                    />
                    {errors[name] && (
                      <Text style={styles.errorText}>
                        {errors[name]?.message}
                      </Text>
                    )}
                  </View>
                )}
              />
            ))}
            {!readiness?.emailVerificationAvailable && (
              <View accessibilityLiveRegion="polite" style={styles.inputGroup}>
                <Text style={[styles.helperText, dynamicStyles.helperText]}>
                  {readiness?.message ||
                    (readinessFailed
                      ? "Could not check email registration availability."
                      : "Checking email registration…")}
                </Text>
                {readinessFailed && (
                  <TouchableOpacity onPress={() => recheck()}>
                    <Text style={[styles.footerLink, dynamicStyles.footerLink]}>
                      Try again
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            <TouchableOpacity
              onPress={() => {
                void handleSubmit(onSubmit)();
              }}
              disabled={isLoading || !readiness?.emailVerificationAvailable}
              style={[
                styles.actionButton,
                dynamicStyles.actionButton,
                (!readiness?.emailVerificationAvailable || isLoading) && {
                  opacity: 0.5,
                },
              ]}
            >
              {isLoading ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text
                  style={[
                    styles.actionButtonText,
                    dynamicStyles.actionButtonText,
                  ]}
                >
                  Send verification email
                </Text>
              )}
            </TouchableOpacity>

            <View style={styles.helperRow}>
              <MaterialIcons
                name="verified-user"
                size={18}
                color={theme.textSecondary}
              />
              <Text style={[styles.helperText, dynamicStyles.helperText]}>
                We’ll email a six-digit code. Student and landlord accounts use
                separate emails and contact numbers.
              </Text>
            </View>
          </View>

          <View style={styles.footerRow}>
            <Text style={[styles.footerText, dynamicStyles.footerText]}>
              Already have an account?
            </Text>
            <TouchableOpacity onPress={() => router.push("/(auth)/login")}>
              <Text style={[styles.footerLink, dynamicStyles.footerLink]}>
                Sign in
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 72,
    paddingBottom: 24,
  },
  headerContainer: {
    marginBottom: 24,
  },
  badge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 16,
  },
  badgeText: {
    fontFamily: "Atkinson-Bold",
    fontSize: 12,
  },
  title: {
    fontFamily: "Atkinson-Bold",
    fontSize: 28,
    marginBottom: 8,
  },
  subtitle: {
    fontFamily: "Atkinson-Regular",
    fontSize: 15,
    lineHeight: 22,
  },
  formCard: {
    borderRadius: 20,
    padding: 16,
    gap: 16,
  },
  sectionHeader: {
    gap: 6,
  },
  sectionTitle: {
    fontFamily: "Atkinson-Bold",
    fontSize: 18,
  },
  sectionCaption: {
    fontFamily: "Atkinson-Regular",
    fontSize: 13,
    lineHeight: 20,
  },
  roleGrid: {
    flexDirection: "row",
    gap: 12,
  },
  roleCard: {
    flex: 1,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    gap: 8,
    minHeight: 148,
  },
  roleCardActive: {
    transform: [{ scale: 1.01 }],
  },
  roleTitle: {
    fontFamily: "Atkinson-Bold",
    fontSize: 16,
  },
  roleDescription: {
    fontFamily: "Atkinson-Regular",
    fontSize: 12,
    lineHeight: 18,
  },
  inputGroup: {
    gap: 8,
  },
  label: {
    fontFamily: "Atkinson-Bold",
    fontSize: 14,
  },
  input: {
    height: 50,
    borderRadius: 14,
    paddingHorizontal: 14,
    fontFamily: "Atkinson-Regular",
    fontSize: 15,
  },
  inputError: {
    borderWidth: 1,
    borderColor: "#E53935",
  },
  errorText: {
    color: "#E53935",
    fontSize: 12,
    fontFamily: "Atkinson-Regular",
  },
  actionButton: {
    height: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  actionButtonText: {
    color: "#FFF",
    fontFamily: "Atkinson-Bold",
    fontSize: 16,
  },
  helperRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  helperText: {
    flex: 1,
    fontFamily: "Atkinson-Regular",
    fontSize: 13,
    lineHeight: 19,
  },
  footerRow: {
    marginTop: 18,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
  },
  footerText: {
    fontFamily: "Atkinson-Regular",
    fontSize: 14,
  },
  footerLink: {
    fontFamily: "Atkinson-Bold",
    fontSize: 14,
  },
});

const createDynamicStyles = (theme: any) =>
  StyleSheet.create({
    container: {
      backgroundColor: theme.background,
    },
    badge: {
      backgroundColor: theme.surfaceVariant,
    },
    badgeText: {
      color: theme.text,
    },
    title: {
      color: theme.text,
    },
    subtitle: {
      color: theme.textSecondary,
    },
    formCard: {
      backgroundColor: theme.card,
      borderColor: theme.cardBorder,
      borderWidth: 1,
    },
    sectionTitle: {
      color: theme.text,
    },
    sectionCaption: {
      color: theme.textSecondary,
    },
    roleCard: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
    roleCardActive: {
      borderColor: theme.primary,
      backgroundColor: theme.surfaceVariant,
    },
    roleTitle: {
      color: theme.text,
    },
    roleDescription: {
      color: theme.textSecondary,
    },
    label: {
      color: theme.text,
    },
    input: {
      backgroundColor: theme.input,
      borderWidth: 1,
      borderColor: theme.inputBorder,
      color: theme.text,
    },
    actionButton: {
      backgroundColor: theme.button,
    },
    actionButtonText: {
      color: theme.buttonText,
    },
    helperText: {
      color: theme.textSecondary,
    },
    footerText: {
      color: theme.textSecondary,
    },
    footerLink: {
      color: theme.primary,
    },
  });

export default SignupScreen;
