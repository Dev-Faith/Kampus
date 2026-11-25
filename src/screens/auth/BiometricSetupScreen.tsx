import { useLazyGetCurrentUserQuery } from "@/api/auth.api";
import {
  AuthAction,
  AuthCard,
  AuthLayout,
  AuthLink,
  AuthNotice,
  AuthText,
  authError,
} from "@/components/auth/AuthLayout";
import { useTheme } from "@/contexts/ThemeContext";
import {
  BiometricService,
  type BiometricAvailability,
} from "@/services/biometric.service";
import { StorageService } from "@/services/storage.service";
import { useAppSelector } from "@/store/hooks";
import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";

export default function BiometricSetupScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { userRole, user, profileCompleted } = useAppSelector(
    (state) => state.auth,
  );
  const [fetchCurrentUser] = useLazyGetCurrentUserQuery();
  const [info, setInfo] = useState<BiometricAvailability | null>(null);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void BiometricService.checkBiometricAvailability()
      .then((result) => {
        if (active) setInfo(result);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function continueToApp() {
    const fresh = await fetchCurrentUser()
      .unwrap()
      .catch(() => null);
    const complete = fresh
      ? String(fresh.profileStatus).toLowerCase() === "completed"
      : profileCompleted;
    router.replace(
      complete
        ? userRole === "landlord"
          ? "/(landlord)/dashboard"
          : "/(tabs)"
        : userRole === "landlord"
          ? "/(auth)/landlord-profile-setup"
          : "/(auth)/profile-setup",
    );
  }
  async function finish(enable: boolean) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (enable) {
        if (!info?.available || !user?.id)
          throw new Error(
            "Sign in on a device with biometrics set up to enable quick unlock.",
          );
        if (
          !(await BiometricService.authenticate(
            "Verify your identity to enable Kampus quick unlock",
          ))
        ) {
          setError(
            "Quick unlock wasn't enabled. Try again, or continue with your password.",
          );
          return;
        }
        if (!(await BiometricService.enableBiometric()))
          throw new Error(
            "We couldn't enable quick unlock. You can try again later.",
          );
        await StorageService.setBiometricUserId(user.id);
      }
      await continueToApp();
    } catch (error) {
      setError(
        authError(error, "We couldn't finish this step. Please try again."),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="YOUR ACCOUNT, CLOSE AT HAND"
      title="A quicker way in."
      description="Use your device's fingerprint or face recognition to unlock Kampus. It's completely optional."
      icon="fingerprint"
    >
      <AuthCard>
        <View
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          style={{ alignItems: "center", paddingVertical: 12 }}
        >
          <View
            style={{
              width: 132,
              height: 132,
              borderRadius: 66,
              borderWidth: 1,
              borderColor: theme.border,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                width: 104,
                height: 104,
                borderRadius: 52,
                backgroundColor: theme.accentBlueLight,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <MaterialIcons
                name={info?.type === "faceRecognition" ? "face" : "fingerprint"}
                size={58}
                color={theme.accentBlue}
              />
            </View>
          </View>
        </View>
        {checking ? (
          <>
            <ActivityIndicator color={theme.accentBlue} />
            <AuthText>Checking your device…</AuthText>
          </>
        ) : (
          <>
            <AuthText heading>
              {info?.available
                ? "Ready when you are."
                : "Your password works just fine."}
            </AuthText>
            <AuthText>
              {info?.available
                ? "Your device handles the biometric check. Kampus doesn't receive or store your fingerprint or face data."
                : info?.compatible && !info.enrolled
                  ? "Add a fingerprint or face in your device settings to use quick unlock. You can enable it later from your Kampus profile."
                  : "Quick unlock isn't available on this device. You can still use every feature by signing in with your password."}
            </AuthText>
            <AuthNotice message={error} error />
            {info?.available ? (
              <>
                <AuthAction
                  label="Enable quick unlock"
                  loading={busy}
                  onPress={() => void finish(true)}
                />
                <AuthLink
                  label="Not now — use my password"
                  disabled={busy}
                  onPress={() => void finish(false)}
                />
              </>
            ) : (
              <AuthAction
                label="Continue to Kampus"
                loading={busy}
                onPress={() => void finish(false)}
              />
            )}
          </>
        )}
      </AuthCard>
    </AuthLayout>
  );
}
