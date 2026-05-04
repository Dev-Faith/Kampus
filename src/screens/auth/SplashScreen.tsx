/**
 * Splash Screen - Initial branded screen
 */

import { useTheme } from "@/contexts/ThemeContext";
import BiometricService from "@/services/biometric.service";
import StorageService from "@/services/storage.service";
import { useAppSelector } from "@/store/hooks";
import { useRouter } from "expo-router";
import React, { useEffect } from "react";
import { Image, StyleSheet, Text, View } from "react-native";

const SplashScreen: React.FC = () => {
  const router = useRouter();
  const { isAuthenticated, onboardingCompleted } = useAppSelector(
    (state) => state.auth,
  );
  const { theme } = useTheme();

  useEffect(() => {
    const handleNavigation = async () => {
      // If user is already authenticated, go to home
      if (isAuthenticated) {
        router.replace("/");
        return;
      }

      // Check if biometric is enabled and attempt to authenticate
      try {
        const biometricEnabled = await StorageService.getBiometricEnabled();
        if (biometricEnabled) {
          const success = await BiometricService.authenticate(
            "Unlock Kampus with your biometric",
          );

          if (success) {
            // User authenticated with biometric, skip onboarding
            await StorageService.setOnboardingCompleted(true);
            router.replace("/(auth)/role-selection");
            return;
          }
          // If biometric auth fails, continue to normal flow
        }
      } catch (error) {
        console.debug(
          "[SplashScreen] Biometric check error (continuing):",
          error,
        );
        // Continue to normal flow if biometric check fails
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
  }, [isAuthenticated, onboardingCompleted]);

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
});

export default SplashScreen;
