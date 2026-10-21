/**
 * Login Screen - Phone/Email and password authentication
 */

import {
  useLazyGetCurrentUserQuery,
  useLoginMutation,
  useSendOTPMutation,
} from "@/api/auth.api";
import { useTheme } from "@/contexts/ThemeContext";
import { setAuthTokenCache } from "@/services/authTokenCache";
import BiometricService from "@/services/biometric.service";
import { StorageService } from "@/services/storage.service";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { loginSuccess, setUserRole } from "@/store/slices/authSlice";
import {
  formatPhoneToInternational,
  validateEmail,
  validatePhone,
} from "@/utils/validators";
import { Button } from "@/components/ui";
import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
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

interface LoginFormData {
  emailOrPhone: string;
  password?: string;
}

/**
 * Check if user profile is complete
 */
const isProfileComplete = (user: any, role: string | null): boolean => {
  const explicitStatus = String(user?.profileStatus ?? "").toLowerCase();
  if (explicitStatus === "completed") return true;
  if (explicitStatus === "uncompleted") return false;

  if (!user) return false;

  if (role === "landlord") {
    return Boolean(
      user.fullName &&
      user.bankName &&
      user.bankAccountName &&
      user.bankAccountNumber &&
      user.bvn,
    );
  }

  return Boolean(user.fullName && user.matricNumber && user.department);
};

const LoginScreen: React.FC = () => {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const userRole = useAppSelector((state): any => state.auth.userRole);
  const { theme } = useTheme();
  const dynamicStyles = useMemo(() => createDynamicStyles(theme), [theme]);
  const [fetchCurrentUser] = useLazyGetCurrentUserQuery();

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    defaultValues: { emailOrPhone: "", password: "" },
  });

  const [usePasswordless, setUsePasswordless] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [selectedPasswordRole, setSelectedPasswordRole] = useState<
    "student" | "landlord" | null
  >(userRole);
  const [sendOTP, { isLoading: isSendingOTP }] = useSendOTPMutation();
  const [login, { isLoading: isLoggingIn }] = useLoginMutation();
  const isLoading = isSendingOTP || isLoggingIn;

  const onSubmit = async (data: LoginFormData) => {
    try {
      const isPhone = validatePhone(data.emailOrPhone);
      const isEmail = validateEmail(data.emailOrPhone);

      if (!isPhone && !isEmail) {
        Toast.show({
          type: "error",
          text1: "Invalid Input",
          text2: "Please enter a valid phone number or email",
        });
        return;
      }

      if (usePasswordless) {
        // Passwordless OTP flow
        if (!isPhone) {
          Toast.show({
            type: "error",
            text1: "Phone Only",
            text2: "Passwordless login requires a phone number",
          });
          return;
        }

        // userRole must be set before sending OTP
        if (!userRole) {
          Toast.show({
            type: "error",
            text1: "Select Role First",
            text2: "Please select student or landlord before logging in",
          });
          return;
        }

        await sendOTP({
          phone: formatPhoneToInternational(data.emailOrPhone),
          role: userRole.toUpperCase() as "STUDENT" | "LANDLORD",
        }).unwrap();
        const formattedPhone = formatPhoneToInternational(data.emailOrPhone);
        router.push({
          pathname: "/(auth)/otp",
          params: { phone: formattedPhone },
        });
      } else {
        // Password-based login
        const loginIdentifier = isPhone
          ? formatPhoneToInternational(data.emailOrPhone)
          : data.emailOrPhone;

        if (!selectedPasswordRole) {
          Toast.show({
            type: "error",
            text1: "Select Role",
            text2: "Choose student or landlord to continue with password login",
          });
          return;
        }

        // Proceed with password login
        await performPasswordLogin(data, loginIdentifier, selectedPasswordRole);
      }
    } catch (error: any) {
      console.log(
        "[LoginScreen] OTP/Login error:",
        JSON.stringify(error, null, 2),
      );

      // Extract error message from different possible error structures
      let errorMessage = "Please try again";
      if (error?.data?.message) {
        errorMessage = error.data.message;
      } else if (error?.message) {
        errorMessage = error.message;
      } else if (error?.status) {
        errorMessage = `Error ${error.status}: ${error.statusText || "Request failed"}`;
      }

      Toast.show({
        type: "error",
        text1: "Login Failed",
        text2: errorMessage,
      });
    }
  };

  /**
   * Perform password-based login
   */
  const performPasswordLogin = async (
    data: LoginFormData,
    loginIdentifier: string,
    role: "student" | "landlord",
  ) => {
    console.log("[LoginScreen] Password login payload:", {
      emailOrPhone: loginIdentifier,
      password: data.password || "",
    });

    const result = await login({
      emailOrPhone: loginIdentifier,
      password: data.password || "",
      role: String(role).toUpperCase() as "STUDENT" | "LANDLORD",
    }).unwrap();

    const accessToken = result.accessToken;
    if (!accessToken) {
      throw new Error("Login did not return an access token");
    }

    console.log("[LoginScreen] Password login successful, userRole:", role);

    dispatch(
      loginSuccess({
        user: result.user,
        accessToken,
        refreshToken: result.refreshToken,
        userRole: role as "student" | "landlord",
        profileCompleted: isProfileComplete(result.user, role),
        loginMethod: "password",
      }),
    );
    setAuthTokenCache({
      accessToken,
      refreshToken: result.refreshToken,
    });

    // Save auth data to storage
    try {
      console.log("[LoginScreen] Saving auth data to storage...");
      await Promise.all([
        StorageService.setAccessToken(accessToken),
        StorageService.setRefreshToken(result.refreshToken),
        StorageService.setUser(result.user),
        StorageService.setProfileCompleted(
          isProfileComplete(result.user, role),
        ),
        StorageService.setUserRole(role),
      ]);
      console.log("[LoginScreen] Auth data saved");
    } catch (error) {
      console.debug("Storage save error (continuing anyway):", error);
    }

    const currentUserResult = await fetchCurrentUser(accessToken).unwrap();
    const profileIsComplete = isProfileComplete(currentUserResult, role);

    dispatch(
      loginSuccess({
        user: currentUserResult,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        userRole: role as "student" | "landlord",
        profileCompleted: profileIsComplete,
        loginMethod: "password",
      }),
    );

    await Promise.all([
      StorageService.setUser(currentUserResult),
      StorageService.setProfileCompleted(profileIsComplete),
    ]);

    // Persist role for this specific user so it can be recalled later
    try {
      if (currentUserResult?.id) {
        await StorageService.setUserRoleFor(
          currentUserResult.id,
          role as "student" | "landlord",
        );
        console.log(
          "[LoginScreen] Saved per-user role to storage for user:",
          currentUserResult.id,
        );
      }
    } catch (err) {
      console.debug("Failed to save per-user role:", err);
    }

    // Check if logged-in user is the same as the one who set up biometric
    console.log("[LoginScreen] Checking biometric user consistency...");
    const storedBiometricUserId = await StorageService.getBiometricUserId();
    const currentUserId = currentUserResult?.id;
    const biometricEnabled = await BiometricService.isBiometricEnabled();

    if (biometricEnabled && storedBiometricUserId && currentUserId) {
      if (storedBiometricUserId !== currentUserId) {
        console.log(
          "[LoginScreen] Different user logged in, disabling biometric. Previous user:",
          storedBiometricUserId,
          "Current user:",
          currentUserId,
        );
        // Disable biometric for this device since a different user logged in
        await StorageService.disableBiometric();
        await StorageService.clearBiometricUserId();
      } else {
        console.log(
          "[LoginScreen] Same user logged in, biometric remains enabled",
        );
      }
    } else if (biometricEnabled && !storedBiometricUserId && currentUserId) {
      // Store the current user ID as the biometric user ID if not already set
      console.log(
        "[LoginScreen] Setting biometric user ID for first time:",
        currentUserId,
      );
      await StorageService.setBiometricUserId(currentUserId);
    }

    console.log(
      "[LoginScreen] Checking if profile is complete for backend user:",
      currentUserResult,
    );
    const profileStatus =
      currentUserResult?.profileStatus ??
      (profileIsComplete ? "completed" : "uncompleted");
    console.log("[LoginScreen] Backend profileStatus:", profileStatus);
    if (profileIsComplete) {
      const isBiometricEnabled = await BiometricService.isBiometricEnabled();
      console.log(
        "[LoginScreen] Profile already complete, biometric enabled:",
        isBiometricEnabled,
      );
      if (isBiometricEnabled) {
        router.replace(
          role === "landlord" ? "/(landlord)/dashboard" : "/(tabs)",
        );
      } else {
        router.push("/(auth)/biometric-setup");
      }
    } else {
      if (role === "landlord") {
        console.log(
          "[LoginScreen] Profile incomplete, routing to landlord-profile-setup",
        );
        router.push("/(auth)/landlord-profile-setup");
      } else {
        console.log(
          "[LoginScreen] Profile incomplete, routing to student profile-setup",
        );
        router.push("/(auth)/profile-setup");
      }
    }
  };

  /**
   * Handle role selection for password login
   */
  const handleRoleSelection = async (selectedRole: "student" | "landlord") => {
    console.log("[LoginScreen] Role selected:", selectedRole);

    setSelectedPasswordRole(selectedRole);
    dispatch(setUserRole(selectedRole));
  };

  return (
    <SafeAreaView style={[styles.container, dynamicStyles.container]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
        enabled={true}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          scrollEnabled={true}
        >
          <View style={styles.headerContainer}>
            <Text style={[styles.title, dynamicStyles.title]}>
              Welcome Back
            </Text>
            <Text style={[styles.subtitle, dynamicStyles.subtitle]}>
              Sign in to continue to Kampus
            </Text>
          </View>

          <View style={[styles.formContainer, dynamicStyles.formContainer]}>
            {!usePasswordless && (
              <View style={styles.inputGroup}>
                <Text style={[styles.label, dynamicStyles.label]}>
                  Select Role
                </Text>
                <Text style={[styles.roleHint, dynamicStyles.subtitle]}>
                  Required for password login and saved for this account.
                </Text>

                <View style={styles.roleRow}>
                  <TouchableOpacity
                    style={[
                      styles.roleOption,
                      dynamicStyles.roleOption,
                      selectedPasswordRole === "student" &&
                        styles.roleOptionActive,
                      selectedPasswordRole === "student" &&
                        dynamicStyles.roleOptionActive,
                    ]}
                    onPress={() => handleRoleSelection("student")}
                    activeOpacity={0.8}
                    disabled={isLoading}
                  >
                    <MaterialIcons
                      name="school"
                      size={24}
                      color={
                        selectedPasswordRole === "student"
                          ? theme.textOn
                          : theme.text
                      }
                    />
                    <Text
                      style={[
                        styles.roleOptionText,
                        selectedPasswordRole === "student" &&
                          styles.roleOptionTextActive,
                        selectedPasswordRole === "student" &&
                          dynamicStyles.roleOptionTextActive,
                      ]}
                    >
                      Student
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.roleOption,
                      dynamicStyles.roleOption,
                      selectedPasswordRole === "landlord" &&
                        styles.roleOptionActive,
                      selectedPasswordRole === "landlord" &&
                        dynamicStyles.roleOptionActive,
                    ]}
                    onPress={() => handleRoleSelection("landlord")}
                    activeOpacity={0.8}
                    disabled={isLoading}
                  >
                    <MaterialIcons
                      name="home"
                      size={24}
                      color={
                        selectedPasswordRole === "landlord"
                          ? theme.textOn
                          : theme.text
                      }
                    />
                    <Text
                      style={[
                        styles.roleOptionText,
                        selectedPasswordRole === "landlord" &&
                          styles.roleOptionTextActive,
                        selectedPasswordRole === "landlord" &&
                          dynamicStyles.roleOptionTextActive,
                      ]}
                    >
                      Landlord
                    </Text>
                  </TouchableOpacity>
                </View>

                {!selectedPasswordRole && (
                  <Text style={styles.roleRequiredError}>
                    Please choose a role before logging in.
                  </Text>
                )}
              </View>
            )}

            <Controller
              control={control}
              name="emailOrPhone"
              rules={{
                required: "Phone or email is required",
                validate: (value) =>
                  validatePhone(value) ||
                  validateEmail(value) ||
                  "Invalid phone or email format",
              }}
              render={({ field: { onChange, value } }) => (
                <View style={styles.inputGroup}>
                  <Text style={[styles.label, dynamicStyles.label]}>
                    Phone or Email
                  </Text>
                  <TextInput
                    style={[
                      styles.input,
                      dynamicStyles.input,
                      errors.emailOrPhone && styles.inputError,
                    ]}
                    placeholder="Enter your phone or email"
                    placeholderTextColor={theme.inputPlaceholder}
                    value={value}
                    onChangeText={onChange}
                    keyboardType="default"
                    editable={!isLoading}
                  />
                  {errors.emailOrPhone && (
                    <Text style={styles.errorText}>
                      {errors.emailOrPhone.message}
                    </Text>
                  )}
                </View>
              )}
            />

            {!usePasswordless && (
              <Controller
                control={control}
                name="password"
                rules={{ required: "Password is required" }}
                render={({ field: { onChange, value } }) => (
                  <View style={styles.inputGroup}>
                    <Text style={[styles.label, dynamicStyles.label]}>
                      Password
                    </Text>
                    <View style={styles.passwordInputContainer}>
                      <TextInput
                        style={[
                          styles.input,
                          dynamicStyles.input,
                          errors.password && styles.inputError,
                          styles.passwordInput,
                        ]}
                        placeholder="Enter your password"
                        placeholderTextColor={theme.inputPlaceholder}
                        value={value}
                        onChangeText={onChange}
                        secureTextEntry={!showPassword}
                        editable={!isLoading}
                      />
                      <TouchableOpacity
                        onPress={() => setShowPassword((prev) => !prev)}
                        style={styles.passwordToggleBtn}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      >
                        <MaterialIcons
                          name={showPassword ? "visibility" : "visibility-off"}
                          size={22}
                          color={theme.textSecondary}
                        />
                      </TouchableOpacity>
                    </View>
                    {errors.password && (
                      <Text style={styles.errorText}>
                        {errors.password.message}
                      </Text>
                    )}
                  </View>
                )}
              />
            )}

            <View style={{ marginTop: 12 }}>
              <Button
                title={usePasswordless ? "Send OTP" : "Login"}
                variant="primary"
                size="lg"
                loading={isLoading}
                disabled={isLoading}
                onPress={handleSubmit(onSubmit)}
                fullWidth
              />
            </View>

            <View style={styles.toggleContainer}>
              <Text style={[styles.toggleLabel, dynamicStyles.toggleLabel]}>
                {!usePasswordless
                  ? "Don't have a password? "
                  : "Have a password? "}
              </Text>
              <TouchableOpacity
                onPress={() => setUsePasswordless(!usePasswordless)}
              >
                <Text style={[styles.toggleLink, dynamicStyles.toggleLink]}>
                  {usePasswordless
                    ? "Use password instead"
                    : "Sign in with OTP"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.socialContainer}>
            <Text style={[styles.socialLabel, dynamicStyles.socialLabel]}>
              Or continue with
            </Text>
          </View>

          <View style={styles.signupContainer}>
            <Text style={[styles.signupText, dynamicStyles.signupText]}>
              Don't have an account?
            </Text>
            <TouchableOpacity
              onPress={() => router.push("/(auth)/signup" as any)}
            >
              <Text style={[styles.signupLink, dynamicStyles.signupLink]}>
                Create one
              </Text>
            </TouchableOpacity>
          </View>

          {/* Skip / Guest exploration option */}
          <TouchableOpacity
            style={{
              marginTop: 18,
              marginBottom: 16,
              alignItems: "center",
              paddingVertical: 10,
            }}
            onPress={() => router.replace("/(tabs)")}
            activeOpacity={0.7}
          >
            <Text
              style={{
                fontSize: 14,
                fontFamily: "Atkinson-Bold",
                color: theme.primary,
              }}
            >
              Skip for now — Explore Lodges as Guest →
            </Text>
          </TouchableOpacity>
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
    paddingTop: 80,
    paddingBottom: 20,
  },
  headerContainer: {
    marginBottom: 32,
  },
  title: {
    fontFamily: "Atkinson-Bold",
    fontSize: 24,
    marginBottom: 8,
  },
  subtitle: {
    fontFamily: "Atkinson-Regular",
    fontSize: 14,
  },
  formContainer: {
    marginBottom: 24,
    borderRadius: 8,
    padding: 12,
  },
  inputGroup: {
    marginBottom: 24,
  },
  roleHint: {
    fontSize: 13,
    marginBottom: 10,
    fontFamily: "Atkinson-Regular",
  },
  roleRow: {
    flexDirection: "row",
    gap: 10,
  },
  roleOption: {
    flex: 1,
    minHeight: 52,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#D8D8D8",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 12,
  },
  roleOptionActive: {
    borderColor: "transparent",
  },
  roleOptionText: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
  },
  roleOptionTextActive: {
    color: "#FFFFFF",
  },
  roleRequiredError: {
    color: "#E53935",
    fontSize: 12,
    marginTop: 8,
    fontFamily: "Atkinson-Regular",
  },
  label: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
    marginBottom: 6,
  },
  input: {
    height: 48,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 14,
    fontFamily: "Atkinson-Regular",
  },
  inputError: {
    borderWidth: 1,
    borderColor: "#E53935",
  },
  passwordInputContainer: {
    position: "relative",
    justifyContent: "center",
  },
  passwordInput: {
    paddingRight: 46,
  },
  passwordToggleBtn: {
    position: "absolute",
    right: 10,
    height: 48,
    justifyContent: "center",
    alignItems: "center",
  },
  errorText: {
    color: "#E53935",
    marginTop: 6,
    fontSize: 12,
  },
  loginButton: {
    height: 48,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  loginButtonText: {
    color: "#FFFFFF",
    fontFamily: "Atkinson-Bold",
    fontSize: 16,
  },
  toggleContainer: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
  },
  toggleLabel: {
    fontSize: 14,
    fontFamily: "Atkinson-Regular",
  },
  toggleLink: {
    fontSize: 14,
    marginLeft: 6,
    fontFamily: "Atkinson-Bold",
  },
  socialContainer: {
    marginTop: 24,
    alignItems: "center",
  },
  socialLabel: {
    fontSize: 14,
    color: "#666",
  },
  signupContainer: {
    marginTop: 32,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  signupText: {
    fontSize: 14,
    fontFamily: "Atkinson-Regular",
    marginRight: 8,
  },
  signupLink: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
  },
});

const createDynamicStyles = (theme: any) =>
  StyleSheet.create({
    container: {
      backgroundColor: theme.background,
    },
    title: {
      color: theme.text,
    },
    subtitle: {
      color: theme.textSecondary,
    },
    formContainer: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
    roleHint: {
      color: theme.textSecondary,
    },
    roleOption: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
    roleOptionActive: {
      backgroundColor: theme.primary,
    },
    roleOptionTextActive: {
      color: theme.textOn,
    },
    label: {
      color: theme.text,
    },
    input: {
      backgroundColor: theme.input,
      borderColor: theme.inputBorder,
      color: theme.text,
    },
    loginButton: {
      backgroundColor: theme.primary,
    },
    loginButtonText: {
      color: theme.textOn,
    },
    toggleLabel: {
      color: theme.textSecondary,
    },
    toggleLink: {
      color: theme.primary,
    },
    socialLabel: {
      color: theme.textSecondary,
    },
    signupText: {
      color: theme.textSecondary,
    },
    signupLink: {
      color: theme.primary,
    },
  });

export default LoginScreen;
