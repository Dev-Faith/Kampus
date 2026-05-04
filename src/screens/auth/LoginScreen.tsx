/**
 * Login Screen - Phone/Email and password authentication
 */

import { useLoginMutation, useSendOTPMutation } from "@/api/auth.api";
import { useTheme } from "@/contexts/ThemeContext";
import StorageService from "@/services/storage.service";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { loginSuccess } from "@/store/slices/authSlice";
import { validateEmail, validatePhone } from "@/utils/validators";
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
import Toast from "react-native-toast-message";

interface LoginFormData {
  emailOrPhone: string;
  password?: string;
}

const LoginScreen: React.FC = () => {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const userRole = useAppSelector((state): any => state.auth.userRole);
  const { theme } = useTheme();
  const dynamicStyles = useMemo(() => createDynamicStyles(theme), [theme]);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    defaultValues: { emailOrPhone: "", password: "" },
  });

  const [usePasswordless, setUsePasswordless] = useState(true);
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

        await sendOTP({ phone: data.emailOrPhone }).unwrap();
        router.push({
          pathname: "/(auth)/otp",
          params: { phone: data.emailOrPhone },
        });
      } else {
        // Password-based login
        const result = await login({
          emailOrPhone: data.emailOrPhone,
          password: data.password || "",
        }).unwrap();

        console.log(
          "[LoginScreen] Password login successful, userRole:",
          userRole,
        );

        dispatch(
          loginSuccess({
            user: result.user,
            accessToken: result.accessToken,
            refreshToken: result.refreshToken,
            userRole, // Include the selected role from Redux
            loginMethod: "password", // Track that user logged in via password
          }),
        );

        // Save auth data to storage
        try {
          console.log("[LoginScreen] Saving auth data to storage...");
          await Promise.all([
            StorageService.setAccessToken(result.accessToken),
            StorageService.setRefreshToken(result.refreshToken),
            StorageService.setUser(result.user),
            userRole ? StorageService.setUserRole(userRole) : Promise.resolve(),
          ]);
          console.log("[LoginScreen] Auth data saved");
        } catch (error) {
          console.debug("Storage save error (continuing anyway):", error);
        }

        // Password login always goes to profile setup
        if (userRole === "landlord") {
          console.log("[LoginScreen] Routing to landlord-profile-setup");
          router.push("/(auth)/landlord-profile-setup");
        } else {
          console.log("[LoginScreen] Routing to student profile-setup");
          router.push("/(auth)/profile-setup");
        }
      }
    } catch (error: any) {
      Toast.show({
        type: "error",
        text1: "Login Failed",
        text2: error?.data?.message || "Please try again",
      });
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={[styles.container, dynamicStyles.container]}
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
          <Text style={[styles.title, dynamicStyles.title]}>Welcome Back</Text>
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
                  keyboardType={
                    value?.includes("@") ? "email-address" : "phone-pad"
                  }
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
                  <TextInput
                    style={[
                      styles.input,
                      dynamicStyles.input,
                      errors.password && styles.inputError,
                    ]}
                    placeholder="Enter your password"
                    placeholderTextColor={theme.inputPlaceholder}
                    value={value}
                    onChangeText={onChange}
                    secureTextEntry
                    editable={!isLoading}
                  />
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
                style={[styles.loginButtonText, dynamicStyles.loginButtonText]}
              >
                {usePasswordless ? "Send OTP" : "Login"}
              </Text>
            )}
          </TouchableOpacity>

          <View style={styles.toggleContainer}>
            <Text style={[styles.toggleLabel, dynamicStyles.toggleLabel]}>
              {usePasswordless
                ? "Have a password? "
                : "Use passwordless login? "}
            </Text>
            <TouchableOpacity
              onPress={() => setUsePasswordless(!usePasswordless)}
            >
              <Text style={[styles.toggleLink, dynamicStyles.toggleLink]}>
                {usePasswordless ? "Sign in with Password" : "Use OTP instead"}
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
