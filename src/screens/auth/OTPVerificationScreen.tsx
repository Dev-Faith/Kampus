/** Email verification with expiring, request-bound challenges. */
import { useResendOTPMutation, useVerifyOTPMutation } from "@/api/auth.api";
import { useTheme } from "@/contexts/ThemeContext";
import { setAuthTokenCache } from "@/services/authTokenCache";
import { StorageService } from "@/services/storage.service";
import { useAppDispatch } from "@/store/hooks";
import { loginSuccess } from "@/store/slices/authSlice";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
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

const OTPVerificationScreen: React.FC = () => {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { theme } = useTheme();
  const dynamicStyles = useMemo(() => createDynamicStyles(theme), [theme]);
  const params = useLocalSearchParams<{
    email: string;
    requestId: string;
    expiresAt: string;
    resendAt: string;
  }>();
  const email = typeof params.email === "string" ? params.email : "";
  const [requestId, setRequestId] = useState(params.requestId || "");
  const [expiresAt, setExpiresAt] = useState(Number(params.expiresAt) || 0);
  const [resendAt, setResendAt] = useState(Number(params.resendAt) || 0);
  const [now, setNow] = useState(() => Date.now());
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [verifyOTP, { isLoading: isVerifying }] = useVerifyOTPMutation();
  const [resendOTP, { isLoading: isSending }] = useResendOTPMutation();
  const busy = isVerifying || isSending;
  const missing = !email || !requestId;
  const expired = now >= expiresAt;
  const countdown = Math.max(0, Math.ceil((resendAt - now) / 1000));
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  async function submit() {
    setError("");
    try {
      const result = await verifyOTP({ email, requestId, code }).unwrap();
      const role = result.user.role === "LANDLORD" ? "landlord" : "student";
      if (!result.accessToken || !result.user.id)
        throw new Error(
          "Could not finish registration. Please sign in to continue.",
        );
      const previousBiometricUser = await StorageService.getBiometricUserId();
      if (previousBiometricUser && previousBiometricUser !== result.user.id) {
        await StorageService.disableBiometric();
        await StorageService.clearBiometricUserId();
      }
      setAuthTokenCache({
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
      });
      await Promise.all([
        StorageService.setAccessToken(result.accessToken),
        StorageService.setRefreshToken(result.refreshToken),
        StorageService.setUser(result.user),
        StorageService.setUserRole(role),
        StorageService.setUserRoleFor(result.user.id, role),
        StorageService.setProfileCompleted(false),
      ]);
      dispatch(
        loginSuccess({
          ...result,
          userRole: role,
          profileCompleted: false,
          loginMethod: "password",
        }),
      );
      router.replace(
        role === "landlord"
          ? "/(auth)/landlord-profile-setup"
          : "/(auth)/profile-setup",
      );
    } catch (err: any) {
      setError(
        err?.data?.message ||
          err?.message ||
          "Could not verify the code. Please try again.",
      );
    }
  }
  async function resend() {
    setError("");
    try {
      const result = await resendOTP({ email, requestId }).unwrap();
      setRequestId(result.requestId);
      setCode("");
      setNow(Date.now());
      const nextExpiresAt = Date.now() + result.expiresIn * 1000;
      const nextResendAt = Date.now() + result.resendAfterSeconds * 1000;
      setExpiresAt(nextExpiresAt);
      setResendAt(nextResendAt);
      router.setParams({
        requestId: result.requestId,
        expiresAt: String(nextExpiresAt),
        resendAt: String(nextResendAt),
      });
      Toast.show({
        type: "success",
        text1: "New code sent",
        text2: "Check your inbox and spam folder.",
      });
    } catch (err: any) {
      setError(
        err?.data?.message || "Could not resend the email. Please try again.",
      );
    }
  }
  return (
    <SafeAreaView style={[styles.container, dynamicStyles.container]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.content}>
            <View style={styles.headerContainer}>
              <Text style={[styles.title, dynamicStyles.title]}>
                Check your email
              </Text>
              <Text style={[styles.subtitle, dynamicStyles.subtitle]}>
                {missing
                  ? "Return to registration to request an email code."
                  : `Enter the six-digit code sent to ${email}. Check your spam folder too.`}
              </Text>
            </View>
            {!missing && (
              <>
                <View style={styles.formContainer}>
                  <View style={styles.inputGroup}>
                    <Text style={[styles.label, dynamicStyles.label]}>
                      Verification code
                    </Text>
                    <TextInput
                      accessibilityLabel="Verification code"
                      style={[styles.otpInput, dynamicStyles.otpInput]}
                      placeholder="000000"
                      placeholderTextColor={theme.inputPlaceholder}
                      value={code}
                      onChangeText={(value) => {
                        setCode(value.replace(/\D/g, "").slice(0, 6));
                        setError("");
                      }}
                      keyboardType="number-pad"
                      autoComplete="one-time-code"
                      textContentType="oneTimeCode"
                      maxLength={6}
                      editable={!busy}
                      textAlign="center"
                    />
                  </View>
                  <Text style={[styles.resendLabel, dynamicStyles.resendLabel]}>
                    {expired
                      ? "This code has expired. Request a new one."
                      : `Code expires in ${Math.max(1, Math.ceil((expiresAt - now) / 60000))} minute(s).`}
                  </Text>
                  {error ? (
                    <Text accessibilityRole="alert" style={styles.errorText}>
                      {error}
                    </Text>
                  ) : null}
                  <TouchableOpacity
                    accessibilityRole="button"
                    style={[
                      styles.verifyButton,
                      dynamicStyles.verifyButton,
                      (busy || expired || code.length !== 6) && {
                        opacity: 0.5,
                      },
                    ]}
                    onPress={submit}
                    disabled={busy || expired || code.length !== 6}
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
                        Verify email and continue
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
                <View style={styles.resendContainer}>
                  <TouchableOpacity
                    onPress={resend}
                    disabled={busy || countdown > 0}
                  >
                    <Text style={[styles.resendLink, dynamicStyles.resendLink]}>
                      {isSending
                        ? "Sending…"
                        : countdown
                          ? `Resend in ${countdown}s`
                          : "Resend code"}
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
            <TouchableOpacity
              accessibilityRole="button"
              disabled={busy}
              onPress={() => router.replace("/(auth)/signup")}
              style={{ paddingVertical: 18 }}
            >
              <Text style={[styles.resendLink, dynamicStyles.resendLink]}>
                Change email or account type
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
