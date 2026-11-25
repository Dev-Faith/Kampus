import { useResendOTPMutation, useVerifyOTPMutation } from "@/api/auth.api";
import {
  AuthAction,
  AuthCard,
  AuthField,
  AuthLayout,
  AuthLink,
  AuthNotice,
  AuthText,
  authError,
} from "@/components/auth/AuthLayout";
import { useTheme } from "@/contexts/ThemeContext";
import { typography } from "@/constants/theme";
import { setAuthTokenCache } from "@/services/authTokenCache";
import { StorageService } from "@/services/storage.service";
import { useAppDispatch } from "@/store/hooks";
import { loginSuccess } from "@/store/slices/authSlice";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import Toast from "react-native-toast-message";

export default function OTPVerificationScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { theme } = useTheme();
  const params = useLocalSearchParams<{
    email: string;
    role?: string;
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
    if (busy || missing || expired || code.length !== 6) return;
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
      setError(authError(err, "Could not verify the code. Please try again."));
    }
  }
  async function resend() {
    if (busy || missing || countdown > 0) return;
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
      setError(authError(err, "Could not resend the email. Please try again."));
    }
  }

  const changeEmail = () =>
    router.replace({
      pathname: "/(auth)/signup",
      params: { email, ...(params.role ? { role: params.role } : {}) },
    });
  const remaining = Math.max(0, Math.ceil((expiresAt - now) / 1000));
  return (
    <AuthLayout
      eyebrow="ONE QUICK CHECK"
      icon="mark-email-read"
      title="You've got mail."
      description="A small step to make this account yours. Enter the code from your inbox to continue."
      step={2}
      onBack={changeEmail}
      backDisabled={busy}
    >
      <AuthCard>
        {missing ? (
          <AuthNotice
            message="This verification link is incomplete. Return to registration to request a code."
            error
          />
        ) : (
          <>
            <View style={{ gap: 6 }}>
              <AuthText>VERIFICATION CODE SENT TO</AuthText>
              <Text
                selectable
                style={{
                  fontFamily: typography.fonts.bold,
                  fontSize: 15,
                  lineHeight: 23,
                  color: theme.text,
                }}
              >
                {email}
              </Text>
            </View>
            <AuthField
              label="Verification code"
              icon="password"
              value={code}
              placeholder="000000"
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              maxLength={6}
              editable={!busy && !expired}
              onChangeText={(value) => {
                setCode(value.replace(/\D/g, "").slice(0, 6));
                setError("");
              }}
              returnKeyType="done"
              onSubmitEditing={() => void submit()}
              style={{
                textAlign: "center",
                fontSize: 24,
                letterSpacing: 6,
                fontFamily: typography.fonts.bold,
              }}
            />
            <AuthNotice
              message={
                expired
                  ? "This code has expired. Request a fresh code below."
                  : `Code expires in ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}. You can paste it straight from your email.`
              }
              error={expired}
            />
            <AuthNotice message={error} error />
            <AuthAction
              label="Verify email & continue"
              loading={isVerifying}
              disabled={busy || expired || code.length !== 6}
              onPress={() => void submit()}
            />
            <View style={{ gap: 0 }}>
              <AuthText>No email yet? Check your spam or junk folder.</AuthText>
              <AuthLink
                label={
                  isSending
                    ? "Sending a new code…"
                    : countdown
                      ? `Resend code in ${countdown}s`
                      : "Resend code"
                }
                disabled={busy || countdown > 0}
                onPress={() => void resend()}
              />
            </View>
          </>
        )}
      </AuthCard>
      <AuthLink
        label={
          missing
            ? "Back to registration"
            : "Use a different email or account type"
        }
        disabled={busy}
        onPress={changeEmail}
      />
    </AuthLayout>
  );
}
