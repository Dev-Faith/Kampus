/**
 * OTP Verification Screen - Verify phone number with OTP
 */

import {
  useLazyGetCurrentUserQuery,
  useSendOTPMutation,
  useVerifyOTPMutation,
} from "@/api/auth.api";
import { useTheme } from "@/contexts/ThemeContext";
import {
  getAuthAccessTokenCache,
  setAuthTokenCache,
} from "@/services/authTokenCache";
import BiometricService from "@/services/biometric.service";
import { StorageService } from "@/services/storage.service";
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
import { SafeAreaView } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";

interface OTPFormData {
  code: string;
}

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
  const [fetchCurrentUser] = useLazyGetCurrentUserQuery();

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

      const result = await verifyOTP({ phone, code: data.code }).unwrap();

      // Normalize server envelope: some responses are { data: { data: { ... } } }
      const normalize = (res: any) => {
        if (!res) return res;
        if (res.accessToken || res.refreshToken || res.user) return res;
        if (res.data) {
          if (res.data.accessToken || res.data.refreshToken || res.data.user)
            return res.data;
          if (res.data.data) return res.data.data;
        }
        return res;
      };

      const payload = normalize(result);

      const accessToken = payload?.accessToken ?? null;
      const refreshToken = payload?.refreshToken ?? null;
      const user = payload?.user ?? payload?.user ?? null;

      console.log(
        "[OTPVerificationScreen] OTP verified, normalized payload:",
        payload,
        "userRole:",
        userRole,
      );

      dispatch(
        loginSuccess({
          user,
          accessToken: accessToken || "",
          refreshToken: refreshToken || "",
          userRole,
          profileCompleted: isProfileComplete(user, userRole),
          loginMethod: "otp",
        }),
      );

      setAuthTokenCache({ accessToken, refreshToken });

      // Save all auth data to storage before navigating
      try {
        console.log("[OTPVerificationScreen] Saving auth data to storage...");
        await Promise.all([
          StorageService.setAccessToken(accessToken || ""),
          StorageService.setRefreshToken(refreshToken || ""),
          StorageService.setUser(user || {}),
          StorageService.setProfileCompleted(isProfileComplete(user, userRole)),
          // Also save the userRole so it persists across app restarts
          userRole ? StorageService.setUserRole(userRole) : Promise.resolve(),
        ]);
        console.log(
          "[OTPVerificationScreen] Auth data saved, userRole:",
          userRole,
        );
        // Debug: verify tokens are present in memory and storage after save
        try {
          const cacheToken = getAuthAccessTokenCache();
          const storedToken = await StorageService.getAccessToken();
          console.log("[OTPVerificationScreen] Post-save tokens:", {
            resultAccessToken: result.accessToken,
            cacheToken,
            storedToken,
          });
        } catch (dbgErr) {
          console.warn(
            "[OTPVerificationScreen] Post-save token readback failed:",
            dbgErr,
          );
        }
      } catch (error) {
        console.debug("Storage save error (continuing anyway):", error);
      }

      // Navigate after storing credentials
      console.log(
        "[OTPVerificationScreen] Navigating with userRole:",
        userRole,
      );

      const currentUserResult = await fetchCurrentUser().unwrap();
      const profileIsComplete = isProfileComplete(currentUserResult, userRole);
      const profileStatus =
        currentUserResult?.profileStatus ??
        (profileIsComplete ? "completed" : "uncompleted");
      console.log(
        "[OTPVerificationScreen] Backend profileStatus:",
        profileStatus,
      );

      dispatch(
        loginSuccess({
          user: currentUserResult as any,
          accessToken: accessToken || "",
          refreshToken: refreshToken || "",
          userRole,
          profileCompleted: profileIsComplete,
          loginMethod: "otp",
        }),
      );

      await Promise.all([
        StorageService.setUser(currentUserResult as any),
        StorageService.setProfileCompleted(profileIsComplete),
      ]);

      // Persist role for this specific user so it can be recalled later
      try {
        const curId = (currentUserResult as any)?.id;
        if (curId && userRole) {
          await StorageService.setUserRoleFor(
            curId,
            userRole as "student" | "landlord",
          );
          console.log(
            "[OTPVerificationScreen] Saved per-user role to storage for user:",
            curId,
          );
        }
      } catch (err) {
        console.debug("Failed to save per-user role:", err);
      }

      // Check if logged-in user is the same as the one who set up biometric
      console.log(
        "[OTPVerificationScreen] Checking biometric user consistency...",
      );
      const storedBiometricUserId = await StorageService.getBiometricUserId();
      const currentUserId = (currentUserResult as any)?.id;
      const isBiometricEnabled = await BiometricService.isBiometricEnabled();

      if (isBiometricEnabled && storedBiometricUserId && currentUserId) {
        if (storedBiometricUserId !== currentUserId) {
          console.log(
            "[OTPVerificationScreen] Different user logged in, disabling biometric. Previous user:",
            storedBiometricUserId,
            "Current user:",
            currentUserId,
          );
          // Disable biometric for this device since a different user logged in
          await StorageService.disableBiometric();
          await StorageService.clearBiometricUserId();
        } else {
          console.log(
            "[OTPVerificationScreen] Same user logged in, biometric remains enabled",
          );
        }
      } else if (
        isBiometricEnabled &&
        !storedBiometricUserId &&
        currentUserId
      ) {
        // Store the current user ID as the biometric user ID if not already set
        console.log(
          "[OTPVerificationScreen] Setting biometric user ID for first time:",
          currentUserId,
        );
        await StorageService.setBiometricUserId(currentUserId);
      }

      // First-time users must complete profile setup before biometric enrollment.
      if (!profileIsComplete) {
        router.replace(
          userRole === "landlord"
            ? "/(auth)/landlord-profile-setup"
            : "/(auth)/profile-setup",
        );
        return;
      }

      const biometricEnabled = await BiometricService.isBiometricEnabled();

      if (biometricEnabled) {
        router.replace(
          userRole === "landlord" ? "/(landlord)/dashboard" : "/(tabs)",
        );
        return;
      }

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

      const resolvedRole = userRole?.toUpperCase();

      if (!resolvedRole) {
        Toast.show({
          type: "error",
          text1: "Role Missing",
          text2: "Please go back and select a role before resending OTP",
        });
        return;
      }

      await sendOTP({
        phone,
        role: resolvedRole as "STUDENT" | "LANDLORD",
      }).unwrap();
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
                  validate: (value) =>
                    validateOTP(value) || "Invalid OTP format",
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
                      <Text style={styles.errorText}>
                        {errors.code.message}
                      </Text>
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
                <Text
                  style={[styles.countdownText, dynamicStyles.countdownText]}
                >
                  Resend in {countdown}s
                </Text>
              )}
            </View>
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
