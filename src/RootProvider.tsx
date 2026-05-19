/**
 * Root provider wrapper that sets up Redux and other global context
 */

import { ThemeProvider } from "@/contexts/ThemeContext";
import { StorageService } from "@/services/storage.service";
import {
  setBiometricUnlocked,
  setOnboardingCompleted,
  setProfileCompleted,
  setSessionRestored,
  setUserRole,
} from "@/store/slices/authSlice";
import { setDarkTheme } from "@/store/slices/uiSlice";
import { store } from "@/store/store";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import * as Constants from "expo-constants";
import React, { useEffect, useState } from "react";
import { StyleSheet, Text, TextInput, useColorScheme } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import { Provider } from "react-redux";

const defaultTextProps = (Text as any).defaultProps || {};
(Text as any).defaultProps = {
  ...defaultTextProps,
  style: [{ fontFamily: "Atkinson-Regular" }, defaultTextProps.style],
};

const defaultTextInputProps = (TextInput as any).defaultProps || {};
(TextInput as any).defaultProps = {
  ...defaultTextInputProps,
  style: [{ fontFamily: "Atkinson-Regular" }, defaultTextInputProps.style],
};

interface RootProviderProps {
  children: React.ReactNode;
}

export const RootProvider: React.FC<RootProviderProps> = ({ children }) => {
  const systemColorScheme = useColorScheme();
  // Feature flag: Set EXPO_PUBLIC_ENABLE_DARK_MODE=true in .env to enable dark mode for development
  const DARK_MODE_ENABLED = process.env.EXPO_PUBLIC_ENABLE_DARK_MODE === "true";
  const [isDarkTheme, setIsDarkTheme] = useState(false);
  const [hasStoredTheme, setHasStoredTheme] = useState(false);

  useEffect(() => {
    if (!hasStoredTheme && DARK_MODE_ENABLED) {
      setIsDarkTheme(systemColorScheme === "dark");
    }
  }, [hasStoredTheme, systemColorScheme, DARK_MODE_ENABLED]);

  useEffect(() => {
    // Delay session restoration to allow AsyncStorage native module to initialize
    const restoreStoredSession = async () => {
      try {
        // Wait longer for native modules to initialize on native/Expo
        // iOS/APK need 1500ms+; Android often needs 500ms but we wait consistently
        await new Promise((resolve) => setTimeout(resolve, 1500));

        // Check app version and clear stale auth data if version changed
        const currentVersion = Constants.expoConfig?.version || "0.0.0";
        const storedVersion = await StorageService.getItem("app_version");

        if (storedVersion !== currentVersion) {
          console.log(
            "[RootProvider] App version changed from",
            storedVersion,
            "to",
            currentVersion,
            "- clearing auth data",
          );
          await StorageService.clearAuthData();
          await StorageService.clearAll();
          await StorageService.setItem("app_version", currentVersion);
          console.log(
            "[RootProvider] Cleared all storage due to version mismatch (iOS/APK persistence issue)",
          );
        }

        // Restore theme preference
        const storedTheme = await StorageService.getItem("theme_preference");
        if (DARK_MODE_ENABLED) {
          // Only restore if dark mode is enabled
          if (storedTheme === "dark" || storedTheme === "light") {
            const isDark = storedTheme === "dark";
            setHasStoredTheme(true);
            setIsDarkTheme(isDark);
            store.dispatch(setDarkTheme(isDark));
          } else {
            setHasStoredTheme(false);
            const isDark = systemColorScheme === "dark";
            setIsDarkTheme(isDark);
            store.dispatch(setDarkTheme(isDark));
          }
        } else {
          // Dark mode disabled - always use light mode
          setHasStoredTheme(true);
          setIsDarkTheme(false);
          store.dispatch(setDarkTheme(false));
        }

        const tokens = await StorageService.getTokens();
        const user = await StorageService.getUser();
        const userRole = await StorageService.getUserRole();
        const profileCompleted = await StorageService.getProfileCompleted();
        const biometricEnabled = await StorageService.getBiometricEnabled();
        const onboardingCompleted =
          await StorageService.getOnboardingCompleted();

        console.log(
          "[RootProvider] Session restoration - userRole from storage:",
          userRole,
        );

        if (userRole) {
          store.dispatch(setUserRole(userRole));
        }

        if (profileCompleted !== undefined) {
          store.dispatch(setProfileCompleted(profileCompleted));
        }

        // Keep biometric lock state available for routing, but do not auto-authenticate.
        store.dispatch(setBiometricUnlocked(!biometricEnabled));

        // Restore onboarding status even if user isn't logged in
        if (onboardingCompleted) {
          store.dispatch(setOnboardingCompleted(true));
        }
      } catch (error) {
        // AsyncStorage errors are expected on first app launch
        // The session will remain null and user will see auth screens
        console.debug("Session restoration info:", error);
      } finally {
        store.dispatch(setSessionRestored(true));
      }
    };

    restoreStoredSession();
  }, [systemColorScheme]);

  const handleToggleTheme = () => {
    if (!DARK_MODE_ENABLED) return; // Disabled for beta
    const newTheme = !isDarkTheme;
    setIsDarkTheme(newTheme);
    store.dispatch(setDarkTheme(newTheme));
  };

  const handleSetTheme = (isDark: boolean) => {
    if (!DARK_MODE_ENABLED) return; // Disabled for beta
    setIsDarkTheme(isDark);
    store.dispatch(setDarkTheme(isDark));
  };

  return (
    <GestureHandlerRootView style={styles.gestureHandlerRoot}>
      <Provider store={store}>
        <ThemeProvider
          isDark={isDarkTheme}
          onToggle={handleToggleTheme}
          setDark={handleSetTheme}
        >
          <SafeAreaProvider>
            <BottomSheetModalProvider>
              {children}
              <Toast />
            </BottomSheetModalProvider>
          </SafeAreaProvider>
        </ThemeProvider>
      </Provider>
    </GestureHandlerRootView>
  );
};

const styles = StyleSheet.create({
  gestureHandlerRoot: {
    flex: 1,
  },
});

export default RootProvider;
