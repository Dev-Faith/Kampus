/**
 * Splash Screen - Initial branded screen
 */

import { useTheme } from "@/contexts/ThemeContext";
import BiometricService from "@/services/biometric.service";
import StorageService from "@/services/storage.service";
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
  const { isAuthenticated, onboardingCompleted, biometricUnlocked, userRole } =
    useAppSelector((state) => state.auth);
  const { theme } = useTheme();
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [showBiometricPrompt, setShowBiometricPrompt] = useState(false);

  const goHome = () => {
    router.replace(
      userRole === "landlord" ? "/(landlord)/dashboard" : "/(tabs)",
    );
  };

  const unlockWithBiometric = async () => {
    if (isUnlocking) return;

    setIsUnlocking(true);
    try {
      const success = await BiometricService.authenticate(
        "Unlock Kampus with your fingerprint",
      );

      if (success) {
        // If already authenticated (session active), just unlock
        if (isAuthenticated) {
          dispatch(setBiometricUnlocked(true));
          goHome();
          return;
        }

        // If biometric enabled but not authenticated, restore session from storage
        console.log(
          "[SplashScreen] Restoring session from storage via biometric...",
        );
        const [tokens, storedUser, storedUserRole, profileCompleted] =
          await Promise.all([
            StorageService.getTokens(),
            StorageService.getUser(),
            StorageService.getUserRole(),
            StorageService.getProfileCompleted(),
          ]);

        if (tokens.accessToken && storedUser && storedUserRole) {
          // Restore session
          dispatch(
            loginSuccess({
              user: storedUser,
              accessToken: tokens.accessToken,
              refreshToken: tokens.refreshToken || "",
              userRole: storedUserRole,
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
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    const bootstrapAuthFlow = async () => {
      try {
        const [
          tokens,
          storedUser,
          storedUserRole,
          profileCompleted,
          enabled,
          onboardingCompleted,
        ] = await Promise.all([
          StorageService.getTokens(),
          StorageService.getUser(),
          StorageService.getUserRole(),
          StorageService.getProfileCompleted(),
          BiometricService.isBiometricEnabled(),
          StorageService.getOnboardingCompleted(),
        ]);

        setBiometricEnabled(enabled);

        if (storedUserRole) {
          dispatch(setUserRole(storedUserRole));
        }

        dispatch(setProfileCompleted(profileCompleted));

        if (onboardingCompleted) {
          dispatch(setOnboardingCompleted(true));
        }

        const hasStoredUserSession = Boolean(
          tokens.accessToken && tokens.refreshToken && storedUser,
        );
        const hasKnownUser = Boolean(storedUser || storedUserRole);

        if (hasKnownUser) {
          if (enabled && hasStoredUserSession) {
            // If biometric is enabled, show prompt (after a short delay for UI transition)
            timer = setTimeout(() => {
              setShowBiometricPrompt(true);
            }, 400);
            return;
          }

          timer = setTimeout(() => {
            router.replace("/(auth)/login");
          }, 400);
          return;
        }

        timer = setTimeout(() => {
          if (onboardingCompleted) {
            router.replace("/(auth)/role-selection");
          } else {
            router.replace("/(auth)/onboarding");
          }
        }, 400);
      } catch (error) {
        console.error(
          "[SplashScreen] Error checking biometric enabled:",
          error,
        );
      }
    };

    bootstrapAuthFlow();

    return () => {
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [dispatch, router]);

  if (
    (isAuthenticated && !biometricUnlocked) ||
    (biometricEnabled && showBiometricPrompt)
  ) {
    return (
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={styles.lockHero}>
          <Image
            source={require("../../../assets/images/icon.png")}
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
      <Image
        source={require("../../../assets/images/icon.png")}
        style={styles.logo}
        resizeMode="contain"
      />
      <Text style={[styles.title, { color: theme.text }]}>Kampus</Text>
      <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
        Find Your Perfect Dwelling
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  logo: {
    width: 120,
    height: 120,
    marginBottom: 24,
  },
  title: {
    fontSize: 32,
    fontFamily: "Atkinson-Bold",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    fontFamily: "Atkinson-Regular",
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
