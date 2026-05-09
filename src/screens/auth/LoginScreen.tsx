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
import StorageService from "@/services/storage.service";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { loginSuccess } from "@/store/slices/authSlice";
import {
  formatPhoneToInternational,
  validateEmail,
  validatePhone,
} from "@/utils/validators";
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
          userType: userRole.toUpperCase() as "STUDENT" | "LANDLORD",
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

        console.log("[LoginScreen] Password login payload:", {
          emailOrPhone: loginIdentifier,
          password: data.password || "",
        });

        const result = await login({
          emailOrPhone: loginIdentifier,
          password: data.password || "",
        }).unwrap();

        const accessToken = result.accessToken;
        if (!accessToken) {
          throw new Error("Login did not return an access token");
        }

        console.log(
          "[LoginScreen] Password login successful, userRole:",
          userRole,
        );

        dispatch(
          loginSuccess({
            user: result.user,
            accessToken,
            refreshToken: result.refreshToken,
            userRole, // Include the selected role from Redux
            profileCompleted: isProfileComplete(result.user, userRole),
            loginMethod: "password", // Track that user logged in via password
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
              isProfileComplete(result.user, userRole),
            ),
            userRole ? StorageService.setUserRole(userRole) : Promise.resolve(),
          ]);
          console.log("[LoginScreen] Auth data saved");
        } catch (error) {
          console.debug("Storage save error (continuing anyway):", error);
        }

        const currentUserResult = await fetchCurrentUser(accessToken).unwrap();
        const profileIsComplete = isProfileComplete(
          currentUserResult,
          userRole,
        );

        dispatch(
          loginSuccess({
            user: currentUserResult,
            accessToken: result.accessToken,
            refreshToken: result.refreshToken,
            userRole,
            profileCompleted: profileIsComplete,
            loginMethod: "password",
          }),
        );

        await Promise.all([
          StorageService.setUser(currentUserResult),
          StorageService.setProfileCompleted(profileIsComplete),
        ]);

        console.log(
          "[LoginScreen] Checking if profile is complete for backend user:",
          currentUserResult,
        );
        const profileStatus =
          currentUserResult?.profileStatus ??
          (profileIsComplete ? "completed" : "uncompleted");
        console.log("[LoginScreen] Backend profileStatus:", profileStatus);
        if (profileIsComplete) {
          const biometricEnabled = await BiometricService.isBiometricEnabled();
          console.log(
            "[LoginScreen] Profile already complete, biometric enabled:",
            biometricEnabled,
          );
          if (biometricEnabled) {
            router.replace(
              userRole === "landlord" ? "/(landlord)/dashboard" : "/(tabs)",
            );
          } else {
            router.push("/(auth)/biometric-setup");
          }
        } else {
          if (userRole === "landlord") {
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

            <TouchableOpacity
              style={[styles.loginButton, dynamicStyles.loginButton]}
              onPress={handleSubmit(onSubmit)}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text
                  style={[
                    styles.loginButtonText,
                    dynamicStyles.loginButtonText,
                  ]}
                >
                  {usePasswordless ? "Send OTP" : "Login"}
                </Text>
              )}
            </TouchableOpacity>

            <View style={styles.toggleContainer}>
              <Text style={[styles.toggleLabel, dynamicStyles.toggleLabel]}>
                {usePasswordless
                  ? "Don't have a password? "
                  : "Have a password? "}
              </Text>
              <TouchableOpacity
                onPress={() => setUsePasswordless(!usePasswordless)}
              >
                <Text style={[styles.toggleLink, dynamicStyles.toggleLink]}>
                  {usePasswordless ? "Use OTP instead" : "Sign in with OTP"}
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
    marginBottom: 12,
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
