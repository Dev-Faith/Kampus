/**
 * Splash Screen - Initial branded screen
 */

import { useTheme } from "@/contexts/ThemeContext";
import BiometricService from "@/services/biometric.service";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setBiometricUnlocked } from "@/store/slices/authSlice";
import { MaterialIcons } from "@expo/vector-icons";
import { BottomSheet, BottomSheetView } from "@gorhom/bottom-sheet";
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
        dispatch(setBiometricUnlocked(true));
        goHome();
      }
    } catch (error) {
      console.debug("[SplashScreen] Biometric unlock failed:", error);
    } finally {
      setIsUnlocking(false);
    }
  };

  useEffect(() => {
    const handleNavigation = async () => {
      if (isAuthenticated && !biometricUnlocked) {
        return;
      }

      // If user is already authenticated, go to home
      if (isAuthenticated) {
        goHome();
        return;
      }

      // Normal flow: check onboarding status
      if (onboardingCompleted) {
        // User has already seen onboarding, go directly to role selection
        router.replace("/(auth)/role-selection");
      } else {
        // First time user, show onboarding
        router.replace("/(auth)/onboarding");
      }
    };

    const timer = setTimeout(handleNavigation, 2000);

    return () => clearTimeout(timer);
  }, [biometricUnlocked, goHome, isAuthenticated, onboardingCompleted]);

  useEffect(() => {
    if (isAuthenticated && !biometricUnlocked) {
      const timer = setTimeout(() => {
        unlockWithBiometric();
      }, 400);

      return () => clearTimeout(timer);
    }

    return undefined;
  }, [biometricUnlocked, isAuthenticated]);

  if (isAuthenticated && !biometricUnlocked) {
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
          index={0}
          snapPoints={[260]}
          enablePanDownToClose={false}
          backgroundStyle={{ backgroundColor: theme.surface }}
          handleIndicatorStyle={{ backgroundColor: theme.textTertiary }}
        >
          <BottomSheetView
            style={[styles.sheetContainer, { backgroundColor: theme.surface }]}
          >
            <View style={styles.sheetHeader}>
              <MaterialIcons
                name="fingerprint"
                size={36}
                color={theme.primary}
              />
              <View style={styles.sheetHeaderText}>
                <Text style={[styles.sheetTitle, { color: theme.text }]}>
                  Use Fingerprint
                </Text>
                <Text
                  style={[styles.sheetSubtitle, { color: theme.textSecondary }]}
                >
                  Tap to verify and continue to your dashboard
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.unlockButton, { backgroundColor: theme.primary }]}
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
    paddingTop: 12,
    paddingBottom: 24,
    gap: 20,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  sheetHeaderText: {
    flex: 1,
  },
  sheetTitle: {
    fontSize: 20,
    fontFamily: "Atkinson-Bold",
    marginBottom: 4,
  },
  sheetSubtitle: {
    fontSize: 14,
    fontFamily: "Atkinson-Regular",
    lineHeight: 20,
  },
  unlockButton: {
    height: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  unlockButtonText: {
    fontSize: 15,
    fontFamily: "Atkinson-Bold",
  },
});

export default SplashScreen;
