/**
 * Sign Up Screen - Create a new account by verifying phone and role
 */

import { useSendOTPMutation } from "@/api/auth.api";
import { useTheme } from "@/contexts/ThemeContext";
import StorageService from "@/services/storage.service";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setUserRole } from "@/store/slices/authSlice";
import { formatPhoneToInternational, validatePhone } from "@/utils/validators";
import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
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
  phone: string;
}

type UserRole = "student" | "landlord";

const SignupScreen: React.FC = () => {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const storedRole = useAppSelector(
    (state): UserRole | null => state.auth.userRole as UserRole | null,
  );
  const { theme } = useTheme();
  const dynamicStyles = useMemo(() => createDynamicStyles(theme), [theme]);
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(storedRole);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupFormData>({
    defaultValues: { phone: "" },
  });

  const [sendOTP, { isLoading }] = useSendOTPMutation();

  useEffect(() => {
    setSelectedRole(storedRole);
  }, [storedRole]);

  const handleSelectRole = async (role: UserRole) => {
    setSelectedRole(role);
    dispatch(setUserRole(role));

    try {
      await StorageService.setUserRole(role);
    } catch (error) {
      console.debug(
        "[SignupScreen] Storage unavailable while saving role:",
        error,
      );
    }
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

      const isPhone = validatePhone(data.phone);
      if (!isPhone) {
        Toast.show({
          type: "error",
          text1: "Invalid Phone Number",
          text2: "Please enter a valid phone number",
        });
        return;
      }

      const formattedPhone = formatPhoneToInternational(data.phone);

      await sendOTP({
        phone: formattedPhone,
        userType: selectedRole.toUpperCase() as "STUDENT" | "LANDLORD",
      }).unwrap();

      router.push({
        pathname: "/(auth)/otp",
        params: { phone: formattedPhone },
      });
    } catch (error: any) {
      console.log(
        "[SignupScreen] Signup error:",
        JSON.stringify(error, null, 2),
      );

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
              Pick your role and verify your phone number to get started.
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

            <Controller
              control={control}
              name="phone"
              rules={{
                required: "Phone number is required",
                validate: (value) =>
                  validatePhone(value) || "Invalid phone number",
              }}
              render={({ field: { onChange, value } }) => (
                <View style={styles.inputGroup}>
                  <Text style={[styles.label, dynamicStyles.label]}>
                    Phone Number
                  </Text>
                  <TextInput
                    style={[
                      styles.input,
                      dynamicStyles.input,
                      errors.phone && styles.inputError,
                    ]}
                    placeholder="Enter your phone number"
                    placeholderTextColor={theme.inputPlaceholder}
                    value={value}
                    onChangeText={onChange}
                    keyboardType="phone-pad"
                    editable={!isLoading}
                  />
                  {errors.phone && (
                    <Text style={styles.errorText}>{errors.phone.message}</Text>
                  )}
                </View>
              )}
            />

            <TouchableOpacity
              style={[styles.actionButton, dynamicStyles.actionButton]}
              onPress={handleSubmit(onSubmit)}
              disabled={isLoading}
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
                  Create Account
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
                We’ll send a verification code to your phone to finish setup.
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
