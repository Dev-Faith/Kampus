/**
 * OTP Verification Screen - Verify phone number with OTP
 */

import { useSendOTPMutation, useVerifyOTPMutation } from "@/api/auth.api";
import { useTheme } from "@/contexts/ThemeContext";
import StorageService from "@/services/storage.service";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { loginSuccess } from "@/store/slices/authSlice";
import { validateOTP } from "@/utils/validators";
import { useLocalSearchParams, useRouter } from "expo-router";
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
import Toast from "react-native-toast-message";

interface OTPFormData {
  code: string;
}

const OTPVerificationScreen: React.FC = () => {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const userRole = useAppSelector((state): any => state.auth.userRole);
  const { theme } = useTheme();
  const dynamicStyles = useMemo(() => createDynamicStyles(theme), [theme]);
  const { phone } = useLocalSearchParams<{ phone: string }>();
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<OTPFormData>({
    defaultValues: { code: "" },
  });

  const [countdown, setCountdown] = useState(60);
  const [canResend, setCanResend] = useState(false);
  const [verifyOTP, { isLoading: isVerifying }] = useVerifyOTPMutation();
  const [sendOTP, { isLoading: isSending }] = useSendOTPMutation();

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          setCanResend(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const onSubmit = async (data: OTPFormData) => {
    try {
      if (!phone) {
        throw new Error("Phone number is missing");
      }

      console.log(
        "[OTPVerificationScreen] Submitting OTP with userRole:",
        userRole,
      );

      const result = await verifyOTP({
        phone,
        code: data.code,
      }).unwrap();

      console.log("[OTPVerificationScreen] OTP verified, userRole:", userRole);

      dispatch(
        loginSuccess({
          user: result.user,
          accessToken: result.accessToken,
          refreshToken: result.refreshToken,
          userRole, // Include the selected role in the login action
          loginMethod: "otp", // Track that user logged in via OTP
        }),
      );

      // Save all auth data to storage before navigating
      try {
        console.log("[OTPVerificationScreen] Saving auth data to storage...");
        await Promise.all([
          StorageService.setAccessToken(result.accessToken),
          StorageService.setRefreshToken(result.refreshToken),
          StorageService.setUser(result.user),
          // Also save the userRole so it persists across app restarts
          userRole ? StorageService.setUserRole(userRole) : Promise.resolve(),
        ]);
        console.log(
          "[OTPVerificationScreen] Auth data saved, userRole:",
          userRole,
        );
      } catch (error) {
        console.debug("Storage save error (continuing anyway):", error);
      }

      // Navigate after storing credentials
      console.log(
        "[OTPVerificationScreen] Navigating with userRole:",
        userRole,
      );

      // OTP login bypasses profile setup - go to biometric setup if available, otherwise home
      // User can then optionally enable fingerprint to skip onboarding next time
      router.push("/(auth)/biometric-setup");
    } catch (error: any) {
      Toast.show({
        type: "error",
        text1: "Verification Failed",
        text2: error?.data?.message || "Invalid OTP. Please try again.",
      });
    }
  };

  const handleResend = async () => {
    try {
      if (!phone) return;

      await sendOTP({ phone }).unwrap();
      setCountdown(60);
      setCanResend(false);

      Toast.show({
        type: "success",
        text1: "OTP Sent",
        text2: "Check your phone for a new code",
      });
    } catch (error: any) {
      Toast.show({
        type: "error",
        text1: "Failed to Resend",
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
        <View style={styles.content}>
          <View style={styles.headerContainer}>
            <Text style={[styles.title, dynamicStyles.title]}>
              Verify Your Number
            </Text>
            <Text style={[styles.subtitle, dynamicStyles.subtitle]}>
              Enter the code we sent to {phone}
            </Text>
          </View>

          <View style={styles.formContainer}>
            <Controller
              control={control}
              name="code"
              rules={{
                required: "OTP code is required",
                validate: (value) => validateOTP(value) || "Invalid OTP format",
              }}
              render={({ field: { onChange, value } }) => (
                <View style={styles.inputGroup}>
                  <Text style={[styles.label, dynamicStyles.label]}>
                    OTP Code
                  </Text>
                  <TextInput
                    style={[
                      styles.otpInput,
                      dynamicStyles.otpInput,
                      errors.code && styles.inputError,
                    ]}
                    placeholder="000000"
                    placeholderTextColor={theme.inputPlaceholder}
                    value={value}
                    onChangeText={onChange}
                    keyboardType="number-pad"
                    maxLength={6}
                    editable={!isVerifying}
                    textAlign="center"
                  />
                  {errors.code && (
                    <Text style={styles.errorText}>{errors.code.message}</Text>
                  )}
                </View>
              )}
            />

            <TouchableOpacity
              style={[styles.verifyButton, dynamicStyles.verifyButton]}
              onPress={handleSubmit(onSubmit)}
              disabled={isVerifying}
            >
              {isVerifying ? (
                <ActivityIndicator color={theme.buttonText} />
              ) : (
                <Text
                  style={[
                    styles.verifyButtonText,
                    dynamicStyles.verifyButtonText,
                  ]}
                >
                  Verify
                </Text>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.resendContainer}>
            <Text style={[styles.resendLabel, dynamicStyles.resendLabel]}>
              Didn't receive a code?
            </Text>
            {canResend ? (
              <TouchableOpacity onPress={handleResend} disabled={isSending}>
                <Text style={[styles.resendLink, dynamicStyles.resendLink]}>
                  {isSending ? "Sending..." : "Resend OTP"}
                </Text>
              </TouchableOpacity>
            ) : (
              <Text style={[styles.countdownText, dynamicStyles.countdownText]}>
                Resend in {countdown}s
              </Text>
            )}
          </View>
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
    paddingHorizontal: 0,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 40,
    paddingBottom: 20,
  },
  headerContainer: {
    marginBottom: 40,
    marginTop: 20,
  },
  title: {
    fontSize: 28,
    fontFamily: "Atkinson-Bold",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    fontFamily: "Atkinson-Regular",
  },
  formContainer: {
    marginBottom: 24,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
    marginBottom: 12,
  },
  otpInput: {
    borderWidth: 2,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 16,
    fontSize: 32,
    fontFamily: "Atkinson-Bold",
    letterSpacing: 8,
  },
  inputError: {
    borderColor: "#FF3B30",
  },
  errorText: {
    color: "#FF3B30",
    fontSize: 12,
    marginTop: 4,
    fontFamily: "Atkinson-Regular",
  },
  verifyButton: {
    paddingVertical: 14,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 20,
  },
  verifyButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
  },
  resendContainer: {
    alignItems: "center",
    marginTop: "auto",
  },
  resendLabel: {
    fontSize: 14,
    marginBottom: 8,
    fontFamily: "Atkinson-Regular",
  },
  resendLink: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
  },
  countdownText: {
    fontSize: 14,
    fontFamily: "Atkinson-Regular",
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
    label: {
      color: theme.text,
    },
    otpInput: {
      borderColor: theme.inputBorder,
      backgroundColor: theme.input,
      color: theme.text,
    },
    verifyButton: {
      backgroundColor: theme.button,
    },
    verifyButtonText: {
      color: theme.buttonText,
    },
    resendLabel: {
      color: theme.textSecondary,
    },
    resendLink: {
      color: theme.button,
    },
    countdownText: {
      color: theme.textTertiary,
    },
  });

export default OTPVerificationScreen;
