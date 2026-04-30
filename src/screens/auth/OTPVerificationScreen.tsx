/**
 * OTP Verification Screen - Verify phone number with OTP
 */

import { useSendOTPMutation, useVerifyOTPMutation } from "@/api/auth.api";
import StorageService from "@/services/storage.service";
import { useAppDispatch } from "@/store/hooks";
import { loginSuccess } from "@/store/slices/authSlice";
import { validateOTP } from "@/utils/validators";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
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

      const result = await verifyOTP({
        phone,
        code: data.code,
      }).unwrap();

      // Update Redux state (this is all we need for the app to work)
      dispatch(
        loginSuccess({
          user: result.user,
          accessToken: result.accessToken,
          refreshToken: result.refreshToken,
        }),
      );

      // Try to persist to AsyncStorage in background (no blocking, no error handling)
      // This is for session restoration on app reload, not critical for current flow
      setTimeout(() => {
        Promise.all([
          StorageService.setAccessToken(result.accessToken).catch(() => {}),
          StorageService.setRefreshToken(result.refreshToken).catch(() => {}),
          StorageService.setUser(result.user).catch(() => {}),
        ]).catch(() => {});
      }, 2000);

      // Wait a tick for layout to re-evaluate before navigating
      // This allows the layout to switch from auth stack to tabs
      setTimeout(() => {
        if (result.user.fullName && result.user.matricNumber) {
          router.replace("/");
        } else {
          router.push("/(auth)/profile-setup");
        }
      }, 100);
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
      style={styles.container}
    >
      <View style={styles.content}>
        <View style={styles.headerContainer}>
          <Text style={styles.title}>Verify Your Number</Text>
          <Text style={styles.subtitle}>Enter the code we sent to {phone}</Text>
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
                <Text style={styles.label}>OTP Code</Text>
                <TextInput
                  style={[styles.otpInput, errors.code && styles.inputError]}
                  placeholder="000000"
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
            style={styles.verifyButton}
            onPress={handleSubmit(onSubmit)}
            disabled={isVerifying}
          >
            {isVerifying ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={styles.verifyButtonText}>Verify</Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.resendContainer}>
          <Text style={styles.resendLabel}>Didn't receive a code?</Text>
          {canResend ? (
            <TouchableOpacity onPress={handleResend} disabled={isSending}>
              <Text style={styles.resendLink}>
                {isSending ? "Sending..." : "Resend OTP"}
              </Text>
            </TouchableOpacity>
          ) : (
            <Text style={styles.countdownText}>Resend in {countdown}s</Text>
          )}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  content: {
    flex: 1,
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
    color: "#666",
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
    color: "#000",
  },
  otpInput: {
    borderWidth: 2,
    borderColor: "#E0E0E0",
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
    backgroundColor: "#1D1D1D",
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
    color: "#666",
    fontSize: 14,
    marginBottom: 8,
    fontFamily: "Atkinson-Regular",
  },
  resendLink: {
    color: "#1D1D1D",
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
  },
  countdownText: {
    color: "#999",
    fontSize: 14,
    fontFamily: "Atkinson-Regular",
  },
});

export default OTPVerificationScreen;
