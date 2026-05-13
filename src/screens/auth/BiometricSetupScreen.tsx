/**
 * Biometric Setup Screen - Offer user to enable fingerprint/face recognition
 */

import { useLazyGetCurrentUserQuery } from "@/api/auth.api";
import { useTheme } from "@/contexts/ThemeContext";
import BiometricService, {
  BiometricAvailability,
} from "@/services/biometric.service";
import { StorageService } from "@/services/storage.service";
import { useAppSelector } from "@/store/hooks";
import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";

const BiometricSetupScreen: React.FC = () => {
  const router = useRouter();
  const { theme } = useTheme();
  const userRole = useAppSelector((state): any => state.auth.userRole);
  const user = useAppSelector((state): any => state.auth.user);
  const profileCompleted = useAppSelector(
    (state) => state.auth.profileCompleted,
  );
  const [fetchCurrentUser] = useLazyGetCurrentUserQuery();
  const dynamicStyles = useMemo(() => createDynamicStyles(theme), [theme]);

  const [biometricInfo, setBiometricInfo] =
    useState<BiometricAvailability | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isEnabling, setIsEnabling] = useState(false);

  const isProfileComplete = (profile: any) => {
    const explicitStatus = String(profile?.profileStatus ?? "").toLowerCase();
    if (explicitStatus === "completed") return true;
    if (explicitStatus === "uncompleted") return false;

    if (userRole === "landlord") {
      return Boolean(
        profile?.fullName &&
        profile?.bankName &&
        profile?.bankAccountName &&
        profile?.bankAccountNumber &&
        profile?.bvn,
      );
    }

    return Boolean(
      profile?.fullName && profile?.matricNumber && profile?.department,
    );
  };

  /**
   * Decide where to route after biometric setup.
   * Uses persisted StorageService.getUser() as a final source of truth
   * to avoid race conditions where Redux state may be briefly stale.
   */
  const routeAfterBiometric = async () => {
    try {
      const storedProfileCompleted = await StorageService.getProfileCompleted();
      const backendProfile = await fetchCurrentUser().unwrap();
      const liveUser = backendProfile ?? null;
      const liveProfileCompleted = isProfileComplete(liveUser);
      const liveProfileStatus =
        liveUser?.profileStatus ??
        (liveProfileCompleted ? "completed" : "uncompleted");

      console.log("[BiometricSetup] Backend profileStatus:", liveProfileStatus);

      if (profileCompleted || storedProfileCompleted || liveProfileCompleted) {
        if (userRole === "landlord") {
          router.replace("/(landlord)/dashboard");
        } else {
          router.replace("/(tabs)");
        }
        return;
      }

      // Read most up-to-date user from storage if backend fetch did not clarify state
      const persistedUser = await StorageService.getUser();

      const finalUser = liveUser ?? persistedUser ?? user;
      const finalNeedsProfile = !isProfileComplete(finalUser);

      if (finalNeedsProfile) {
        router.replace(
          userRole === "landlord"
            ? "/(auth)/landlord-profile-setup"
            : "/(auth)/profile-setup",
        );
        return;
      }

      if (userRole === "landlord") {
        router.replace("/(landlord)/dashboard");
      } else {
        router.replace("/(tabs)");
      }
    } catch (error) {
      console.error(
        "[BiometricSetup] Error deciding post-biometric route:",
        error,
      );
      // Fallback: route to main tabs
      router.replace("/(tabs)");
    }
  };

  useEffect(() => {
    const checkBiometric = async () => {
      try {
        const info = await BiometricService.checkBiometricAvailability();
        setBiometricInfo(info);
      } catch (error) {
        console.error("[BiometricSetup] Error checking biometric:", error);
        setBiometricInfo(null);
      } finally {
        setIsLoading(false);
      }
    };

    checkBiometric();
  }, []);

  const handleEnableBiometric = async () => {
    if (!biometricInfo?.available) {
      Toast.show({
        type: "error",
        text1: "Biometric Not Available",
        text2: "Your device does not support biometric authentication",
      });
      return;
    }

    setIsEnabling(true);
    try {
      // Verify with biometric first
      const success = await BiometricService.authenticate(
        `Verify with ${BiometricService.getBiometricTypeName(biometricInfo.type)}`,
      );

      if (success) {
        // Enable biometric for future logins
        await BiometricService.enableBiometric();

        // Store the current user ID as the biometric user
        if (user?.id) {
          await StorageService.setBiometricUserId(user.id);
          console.log("[BiometricSetup] Stored biometric user ID:", user.id);
        }

        Toast.show({
          type: "success",
          text1: "Setup Complete",
          text2: "You can now login with your biometric",
        });

        routeAfterBiometric();
      } else {
        Toast.show({
          type: "error",
          text1: "Verification Failed",
          text2: "Biometric authentication failed",
        });
      }
    } catch (error) {
      console.error("[BiometricSetup] Error enabling biometric:", error);
      Toast.show({
        type: "error",
        text1: "Setup Failed",
        text2: "Could not setup biometric authentication",
      });
    } finally {
      setIsEnabling(false);
    }
  };

  const handleSkip = () => {
    // Skip biometric setup and go to the next appropriate step
    routeAfterBiometric();
  };

  if (isLoading) {
    return (
      <View style={[styles.container, dynamicStyles.container]}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  // If biometric is not available, skip directly
  if (!biometricInfo?.available) {
    return (
      <View style={[styles.container, dynamicStyles.container]}>
        <View style={styles.content}>
          <View style={styles.headerContainer}>
            <MaterialIcons name="fingerprint" size={64} color={theme.primary} />
            <Text style={[styles.title, dynamicStyles.title]}>
              Biometric Setup
            </Text>
            <Text style={[styles.subtitle, dynamicStyles.subtitle]}>
              Your device does not support biometric authentication
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.skipButton, dynamicStyles.skipButton]}
            onPress={handleSkip}
          >
            <Text style={[styles.skipButtonText, dynamicStyles.skipButtonText]}>
              Continue
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.container, dynamicStyles.container]}>
      <ScrollView
        style={[styles.container, dynamicStyles.container]}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.content}>
          {/* Header */}
          <View style={styles.headerContainer}>
            <MaterialIcons
              name={
                biometricInfo.type === "faceRecognition"
                  ? "face"
                  : "fingerprint"
              }
              size={64}
              color={theme.primary}
            />
            <Text style={[styles.title, dynamicStyles.title]}>
              {BiometricService.getBiometricTypeName(biometricInfo.type)} Login
            </Text>
            <Text style={[styles.subtitle, dynamicStyles.subtitle]}>
              Enable{" "}
              {BiometricService.getBiometricTypeName(
                biometricInfo.type,
              ).toLowerCase()}{" "}
              authentication for quick and secure access to your account
            </Text>
          </View>

          {/* Benefits */}
          <View style={styles.benefitsContainer}>
            <View style={styles.benefit}>
              <MaterialIcons name="speed" size={24} color={theme.primary} />
              <Text style={[styles.benefitText, dynamicStyles.benefitText]}>
                Faster Login
              </Text>
            </View>
            <View style={styles.benefit}>
              <MaterialIcons name="security" size={24} color={theme.primary} />
              <Text style={[styles.benefitText, dynamicStyles.benefitText]}>
                More Secure
              </Text>
            </View>
            <View style={styles.benefit}>
              <MaterialIcons name="lock" size={24} color={theme.primary} />
              <Text style={[styles.benefitText, dynamicStyles.benefitText]}>
                Skip Onboarding
              </Text>
            </View>
          </View>

          {/* Buttons */}
          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={[styles.enableButton, dynamicStyles.enableButton]}
              onPress={handleEnableBiometric}
              disabled={isEnabling}
            >
              {isEnabling ? (
                <ActivityIndicator color={theme.buttonText} />
              ) : (
                <>
                  <MaterialIcons
                    name="done"
                    size={24}
                    color={theme.buttonText}
                  />
                  <Text
                    style={[
                      styles.enableButtonText,
                      dynamicStyles.enableButtonText,
                    ]}
                  >
                    Enable{" "}
                    {BiometricService.getBiometricTypeName(biometricInfo.type)}
                  </Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.skipButton, dynamicStyles.skipButton]}
              onPress={handleSkip}
              disabled={isEnabling}
            >
              <Text
                style={[styles.skipButtonText, dynamicStyles.skipButtonText]}
              >
                Maybe Later
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingVertical: 40,
    justifyContent: "space-between",
  },
  headerContainer: {
    alignItems: "center",
    marginTop: 40,
  },
  title: {
    fontSize: 28,
    fontFamily: "Atkinson-Bold",
    marginTop: 24,
    marginBottom: 12,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 16,
    fontFamily: "Atkinson-Regular",
    textAlign: "center",
    marginHorizontal: 20,
    lineHeight: 24,
  },
  benefitsContainer: {
    marginVertical: 40,
    gap: 20,
  },
  benefit: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  benefitText: {
    fontSize: 16,
    fontFamily: "Atkinson-Regular",
    flex: 1,
  },
  buttonContainer: {
    gap: 12,
    marginBottom: 20,
  },
  enableButton: {
    height: 56,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  enableButtonText: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
  },
  skipButton: {
    height: 56,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  skipButtonText: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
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
    benefitText: {
      color: theme.text,
    },
    enableButton: {
      backgroundColor: theme.primary,
    },
    enableButtonText: {
      color: theme.buttonText,
    },
    skipButton: {
      backgroundColor: "transparent",
      borderColor: theme.border,
    },
    skipButtonText: {
      color: theme.text,
    },
  });

export default BiometricSetupScreen;
