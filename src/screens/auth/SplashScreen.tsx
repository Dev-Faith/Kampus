/**
 * Splash Screen - Initial branded screen
 */

import { useTheme } from "@/contexts/ThemeContext";
import BiometricService from "@/services/biometric.service";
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
import BottomSheet, { BottomSheetView } from "@gorhom/bottom-sheet";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

const SplashScreen: React.FC = () => {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const {
    isAuthenticated,
    onboardingCompleted,
    biometricUnlocked,
    userRole,
    accessToken,
    user,
    isSessionRestored,
  } = useAppSelector((state) => state.auth);
  const { theme } = useTheme();
  const [isUnlocking, setIsUnlocking] = useState(false);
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

    setIsUnlocking(true);
    try {
      const success = await BiometricService.authenticate(
        "Unlock Kampus with your fingerprint",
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
      }
    } catch (error) {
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
              goHome();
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
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={styles.lockHero}>
          <Image
            source={require("../../../assets/img/logo.png")}
            style={styles.logo}
            resizeMode="contain"
          />
          <Text style={[styles.title, { color: theme.text }]}>Locked</Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            Use your fingerprint to open Kampus
          </Text>
        </View>

        <BottomSheet
          index={1}
          snapPoints={["40%", "100%"]}
          enablePanDownToClose={false}
          backgroundStyle={{ backgroundColor: theme.surface }}
          handleIndicatorStyle={{ backgroundColor: theme.textTertiary }}
        >
          <BottomSheetView
            style={[styles.sheetContainer, { backgroundColor: theme.surface }]}
          >
            <View style={styles.sheetHeaderCentered}>
              <MaterialIcons
                name="fingerprint"
                size={96}
                color={theme.primary}
              />
              <Text style={[styles.sheetTitleCentered, { color: theme.text }]}>
                Use Fingerprint
              </Text>
              <Text
                style={[
                  styles.sheetSubtitleCentered,
                  { color: theme.textSecondary },
                ]}
              >
                Tap to verify and continue to your dashboard
              </Text>
            </View>

            <TouchableOpacity
              style={[
                styles.unlockButtonFullWidth,
                { backgroundColor: theme.primary },
              ]}
              onPress={unlockWithBiometric}
              disabled={isUnlocking}
            >
              {isUnlocking ? (
                <ActivityIndicator color={theme.buttonText} />
              ) : (
                <Text
                  style={[styles.unlockButtonText, { color: theme.buttonText }]}
                >
                  Unlock with Fingerprint
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.passwordFallback}
              onPress={() => {
                setShowBiometricPrompt(false);
                setIsUnlocking(false);
                router.replace("/(auth)/login");
              }}
            >
              <Text
                style={[styles.passwordFallbackText, { color: theme.primary }]}
              >
                Use password instead
              </Text>
            </TouchableOpacity>
          </BottomSheetView>
        </BottomSheet>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.splashBrandContainer}>
        <Image
          source={require("../../../assets/img/logo.png")}
          style={styles.logo}
          resizeMode="contain"
        />
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: theme.text }]}>Kampus</Text>
          <View style={[styles.brandDot, { backgroundColor: theme.accent }]} />
        </View>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          PREMIUM STUDENT ACCOMMODATION
        </Text>
        <ActivityIndicator
          size="small"
          color={theme.primary}
          style={styles.splashSpinner}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  splashBrandContainer: {
    alignItems: "center",
    justifyContent: "center",
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "center",
  },
  brandDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginLeft: 4,
    marginBottom: 8,
  },
  splashSpinner: {
    marginTop: 28,
  },
  logo: {
    width: 96,
    height: 96,
    borderRadius: 20,
    marginBottom: 20,
  },
  title: {
    fontSize: 34,
    fontFamily: "Atkinson-Bold",
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 11,
    fontFamily: "Atkinson-Bold",
    letterSpacing: 2,
    marginTop: 6,
  },
  lockHero: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  sheetContainer: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 28,
    gap: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  sheetHeaderCentered: {
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    paddingVertical: 8,
  },
  sheetHeaderText: {
    flex: 1,
  },
  sheetTitleCentered: {
    fontSize: 20,
    fontFamily: "Atkinson-Bold",
    marginTop: 12,
    marginBottom: 6,
    textAlign: "center",
  },
  sheetSubtitleCentered: {
    fontSize: 14,
    fontFamily: "Atkinson-Regular",
    lineHeight: 20,
    textAlign: "center",
    marginHorizontal: 12,
  },
  unlockButton: {
    height: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  unlockButtonFullWidth: {
    height: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
  },
  unlockButtonText: {
    fontSize: 15,
    fontFamily: "Atkinson-Bold",
  },
  passwordFallback: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
  },
  passwordFallbackText: {
    fontSize: 15,
    fontFamily: "Atkinson-Bold",
  },
});

export default SplashScreen;
