import {
  AuthAction,
  AuthCard,
  AuthLayout,
  AuthLink,
  AuthNotice,
  AuthText,
} from "@/components/auth/AuthLayout";
import { DoorwayIllustration } from "@/components/property/DoorwayIllustration";
import { typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { BiometricService } from "@/services/biometric.service";
import { StorageService } from "@/services/storage.service";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  loginSuccess,
  setBiometricUnlocked,
  setOnboardingCompleted,
  setProfileCompleted,
  setUserRole,
} from "@/store/slices/authSlice";
import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";

const SplashScreen: React.FC = () => {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const {
    isAuthenticated,
    biometricUnlocked,
    userRole,
    accessToken,
    user,
    isSessionRestored,
  } = useAppSelector((state) => state.auth);
  const { theme } = useTheme();
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState("");
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [showBiometricPrompt, setShowBiometricPrompt] = useState(false);

  const goHome = () => {
    router.replace(
      userRole === "landlord" ? "/(landlord)/dashboard" : "/(tabs)",
    );
  };

  const clearStaleBiometricSession = async () => {
    try {
      await Promise.all([
        StorageService.disableBiometric(),
        StorageService.clearBiometricUserId(),
        StorageService.clearAuthData(),
      ]);
    } catch (error) {
      console.warn(
        "[SplashScreen] Failed to clear stale biometric session:",
        error,
      );
    }
  };

  const unlockWithBiometric = async () => {
    if (isUnlocking) return;

    setUnlockError("");
    setIsUnlocking(true);
    try {
      const success = await BiometricService.authenticate(
        "Unlock Kampus with your device biometrics",
      );

      if (success) {
        // If already authenticated with a complete session, just unlock.
        const hasInMemorySession =
          isAuthenticated && !!user && !!accessToken && !!userRole;
        if (hasInMemorySession) {
          dispatch(setBiometricUnlocked(true));
          goHome();
          return;
        }

        // If biometric enabled but not authenticated, restore session from storage
        console.log(
          "[SplashScreen] Restoring session from storage via biometric...",
        );

        let tokens: any = { accessToken: null, refreshToken: null };
        let storedUser: any = null;
        let storedUserRole: any = null;
        let profileCompleted = false;

        try {
          tokens = (await StorageService.getTokens()) || tokens;
        } catch (err) {
          console.warn(
            "[SplashScreen] Failed to read tokens from storage:",
            err,
          );
        }

        try {
          storedUser = await StorageService.getUser();
        } catch (err) {
          console.warn("[SplashScreen] Failed to read user from storage:", err);
        }

        try {
          storedUserRole = await StorageService.getUserRole();
        } catch (err) {
          console.warn(
            "[SplashScreen] Failed to read user role from storage:",
            err,
          );
        }

        const biometricUserId = await StorageService.getBiometricUserId().catch(
          (err) => {
            console.warn(
              "[SplashScreen] Failed to read biometric user id from storage:",
              err,
            );
            return null;
          },
        );

        const storedRoleForUser = storedUser?.id
          ? await StorageService.getUserRoleFor(storedUser.id)
          : null;
        const resolvedRole = storedRoleForUser ?? storedUserRole ?? null;

        if (
          biometricUserId &&
          storedUser?.id &&
          biometricUserId !== storedUser.id
        ) {
          console.log(
            "[SplashScreen] Biometric user mismatch detected during bootstrap. Expected:",
            biometricUserId,
            "Actual:",
            storedUser.id,
          );
          await clearStaleBiometricSession();
          router.replace("/(auth)/login");
          return;
        }

        try {
          profileCompleted = await StorageService.getProfileCompleted();
        } catch (err) {
          console.warn(
            "[SplashScreen] Failed to read profileCompleted from storage:",
            err,
          );
        }

        const isValidStoredUser = (u: any) => {
          // Require an id, fullName, and at least one contact identifier (email or phone)
          // fullName is critical: if it's missing/empty, the user's profile is incomplete
          return Boolean(
            u &&
            (u.id || u._id) &&
            (u.email || u.phone) &&
            u.fullName &&
            String(u.fullName).trim().length > 0,
          );
        };

        if (
          tokens?.accessToken &&
          storedUser &&
          resolvedRole &&
          isValidStoredUser(storedUser)
        ) {
          // Restore session
          dispatch(
            loginSuccess({
              user: storedUser,
              accessToken: tokens.accessToken,
              refreshToken: tokens.refreshToken || "",
              userRole: resolvedRole,
              profileCompleted,
              loginMethod: "password",
            }),
          );

          console.log("[SplashScreen] Session restored via biometric");
          dispatch(setBiometricUnlocked(true));
          goHome();
        } else {
          console.warn(
            "[SplashScreen] No stored session found for biometric login",
          );
          setShowBiometricPrompt(false);
          router.replace("/(auth)/login");
        }
      } else {
        setUnlockError(
          "Your device wasn’t unlocked. Try again or sign in with your password.",
        );
      }
    } catch (error) {
      setUnlockError(
        "Quick unlock didn’t finish. Try again or use your password.",
      );
      console.debug("[SplashScreen] Biometric unlock failed:", error);
    } finally {
      setIsUnlocking(false);
    }
  };

  // Decide the startup flow from stored user/session data.
  // Wait for isSessionRestored from RootProvider before reading storage again
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    // CRITICAL: Do NOT proceed until AsyncStorage is fully initialized
    if (!isSessionRestored) {
      console.log("[SplashScreen] Waiting for AsyncStorage to be ready...");
      return;
    }

    const bootstrapAuthFlow = async () => {
      let tokens: any = { accessToken: null, refreshToken: null };
      let storedUser: any = null;
      let storedUserRole: any = null;
      let biometricUserId: string | null = null;
      let resolvedRole: "student" | "landlord" | null = null;
      let profileCompleted = false;
      let enabled = false;
      let onboardingDone = false;

      try {
        try {
          tokens = (await StorageService.getTokens()) || tokens;
        } catch (err) {
          console.warn(
            "[SplashScreen] Failed to read tokens from storage:",
            err,
          );
        }

        try {
          storedUser = await StorageService.getUser();
        } catch (err) {
          console.warn("[SplashScreen] Failed to read user from storage:", err);
        }

        try {
          storedUserRole = await StorageService.getUserRole();
        } catch (err) {
          console.warn(
            "[SplashScreen] Failed to read user role from storage:",
            err,
          );
        }

        try {
          profileCompleted = await StorageService.getProfileCompleted();
        } catch (err) {
          console.warn(
            "[SplashScreen] Failed to read profileCompleted from storage:",
            err,
          );
        }

        try {
          enabled = await BiometricService.isBiometricEnabled();
        } catch (err) {
          console.warn(
            "[SplashScreen] Failed to read biometric enabled state:",
            err,
          );
          enabled = false;
        }

        try {
          onboardingDone = await StorageService.getOnboardingCompleted();
        } catch (err) {
          console.warn(
            "[SplashScreen] Failed to read onboarding flag from storage:",
            err,
          );
        }

        setBiometricEnabled(enabled);

        biometricUserId = await StorageService.getBiometricUserId().catch(
          (err) => {
            console.warn(
              "[SplashScreen] Failed to read biometric user id from storage:",
              err,
            );
            return null;
          },
        );

        const storedRoleForUser = storedUser?.id
          ? await StorageService.getUserRoleFor(storedUser.id)
          : null;
        resolvedRole = storedRoleForUser ?? storedUserRole ?? null;

        if (
          biometricUserId &&
          storedUser?.id &&
          biometricUserId !== storedUser.id
        ) {
          console.log(
            "[SplashScreen] Biometric user mismatch detected during bootstrap. Expected:",
            biometricUserId,
            "Actual:",
            storedUser.id,
          );
          await clearStaleBiometricSession();
          timer = setTimeout(() => {
            router.replace("/(auth)/login");
          }, 400);
          return;
        }

        if (resolvedRole) {
          dispatch(setUserRole(resolvedRole));
        }

        dispatch(setProfileCompleted(profileCompleted));

        if (onboardingDone) {
          dispatch(setOnboardingCompleted(true));
        }

        // Do not force onboarding here — if a valid stored session exists
        // we restore it and proceed to the app. Only show onboarding when
        // there is no stored session and the user has not completed onboarding.

        const isValidStoredUser = (u: any) => {
          // Require an id, fullName, and at least one contact identifier (email or phone)
          // fullName is critical: if it's missing/empty, the user's profile is incomplete
          return Boolean(
            u &&
            (u.id || u._id) &&
            (u.email || u.phone) &&
            u.fullName &&
            String(u.fullName).trim().length > 0,
          );
        };

        const hasStoredUserSession = Boolean(
          tokens?.accessToken &&
          storedUser &&
          resolvedRole &&
          isValidStoredUser(storedUser),
        );
        const hasKnownUser = Boolean(storedUser);

        if (hasStoredUserSession) {
          dispatch(
            loginSuccess({
              user: storedUser,
              accessToken: tokens.accessToken,
              refreshToken: tokens.refreshToken || "",
              userRole: resolvedRole || undefined,
              profileCompleted,
              loginMethod: "password",
            }),
          );

          if (enabled) {
            // Fingerprint users should unlock from lock screen straight to dashboard.
            dispatch(setBiometricUnlocked(false));
            timer = setTimeout(() => {
              setShowBiometricPrompt(true);
            }, 300);
          } else {
            dispatch(setBiometricUnlocked(true));
            timer = setTimeout(() => {
              router.replace(
                resolvedRole === "landlord"
                  ? "/(landlord)/dashboard"
                  : "/(tabs)",
              );
            }, 250);
          }
          return;
        }

        if (hasKnownUser) {
          // Known user without a valid session goes to login, not onboarding.
          timer = setTimeout(() => {
            router.replace("/(auth)/login");
          }, 300);
          return;
        }

        timer = setTimeout(() => {
          router.replace(
            onboardingDone ? "/(auth)/role-selection" : "/(auth)/onboarding",
          );
        }, 300);
      } catch (error) {
        console.error("[SplashScreen] Error during bootstrapAuthFlow:", error);
      }
    };

    bootstrapAuthFlow();

    return () => {
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [dispatch, router, isSessionRestored]);

  if (
    (isAuthenticated && !biometricUnlocked) ||
    (biometricEnabled && showBiometricPrompt)
  ) {
    return (
      <AuthLayout
        eyebrow="WELCOME BACK"
        icon="fingerprint"
        title="Your place is waiting."
        description="Unlock Kampus on this device to get back to your bookings, conversations and saved rooms."
      >
        <AuthCard>
          <View
            accessible={false}
            importantForAccessibility="no-hide-descendants"
            style={{
              alignSelf: "center",
              width: 112,
              height: 112,
              borderRadius: 56,
              backgroundColor: theme.accentBlueLight,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <MaterialIcons
              name="fingerprint"
              size={58}
              color={theme.accentBlue}
            />
          </View>
          <AuthText heading>One touch, and you’re in.</AuthText>
          <AuthText>
            Confirm your identity with your device. You can also sign in with
            your password.
          </AuthText>
          <AuthNotice message={unlockError} error />
          <AuthAction
            label="Unlock Kampus"
            loading={isUnlocking}
            onPress={() => void unlockWithBiometric()}
          />
          <AuthLink
            label="Use my password instead"
            disabled={isUnlocking}
            onPress={() => {
              setShowBiometricPrompt(false);
              router.replace("/(auth)/login");
            }}
          />
        </AuthCard>
      </AuthLayout>
    );
  }
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: "#213B2D",
        alignItems: "center",
        justifyContent: "center",
        gap: 18,
      }}
    >
      <DoorwayIllustration />
      <Text
        style={{
          fontFamily: typography.fonts.extraBold,
          fontSize: 42,
          letterSpacing: -2,
          color: "#F5F0E6",
        }}
      >
        kampus<Text style={{ color: "#E5C2A9" }}>.</Text>
      </Text>
      <Text
        style={{
          fontFamily: typography.fonts.bold,
          fontSize: 9,
          letterSpacing: 3,
          color: "#C3CFC2",
        }}
      >
        ROOM TO BELONG
      </Text>
      <ActivityIndicator
        accessibilityLabel="Opening Kampus"
        color="#E5C2A9"
        style={{ marginTop: 16 }}
      />
    </View>
  );
};
export default SplashScreen;
