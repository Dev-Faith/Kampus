/**
 * Root provider wrapper that sets up Redux and other global context
 */

import { ThemeProvider } from "@/contexts/ThemeContext";
import { setAuthTokenCache } from "@/services/authTokenCache";
import { StorageService } from "@/services/storage.service";
import {
  restoreSession,
  setBiometricUnlocked,
  setOnboardingCompleted,
  setProfileCompleted,
  setSessionRestored,
  setUserRole,
} from "@/store/slices/authSlice";
import { setDarkTheme } from "@/store/slices/uiSlice";
import { store } from "@/store/store";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import Constants from "expo-constants";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useState } from "react";
import { StyleSheet, Text, TextInput, useColorScheme } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppToast } from "@/components/ui/AppToast";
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
  const [themePreference, setThemePreference] = useState<
    "light" | "dark" | null
  >(null);
  const isDarkTheme =
    themePreference === null
      ? systemColorScheme === "dark"
      : themePreference === "dark";

  useEffect(() => {
    store.dispatch(setDarkTheme(isDarkTheme));
  }, [isDarkTheme]);

  useEffect(() => {
    // Delay session restoration to allow AsyncStorage native module to initialize
    const restoreStoredSession = async () => {
      try {
        // Yield to allow AsyncStorage native bridge to be ready without blocking mounting
        await new Promise((resolve) => setTimeout(resolve, 50));

        // Save current app version for diagnostics without destroying user session data
        const currentVersion = Constants.expoConfig?.version || "1.0.0";
        await StorageService.setItem("app_version", currentVersion);

        // Restore theme preference
        const storedTheme = await StorageService.getThemePreference();
        if (storedTheme === "dark" || storedTheme === "light") {
          setThemePreference(storedTheme);
        }

        const tokens = await StorageService.getTokens();
        const user = await StorageService.getUser();
        let userRole = await StorageService.getUserRole();
        if (user && (user as any).id) {
          try {
            const roleForUser = await StorageService.getUserRoleFor(
              (user as any).id,
            );
            if (roleForUser) {
              userRole = roleForUser;
            }
          } catch (e) {
            console.debug("[RootProvider] Failed to fetch per-user role:", e);
          }
        }
        const profileCompleted = await StorageService.getProfileCompleted();
        const biometricEnabled = await StorageService.getBiometricEnabled();
        const onboardingCompleted =
          await StorageService.getOnboardingCompleted();

        // 1. Sync onboarding status
        if (onboardingCompleted) {
          store.dispatch(setOnboardingCompleted(true));
        }

        // 2. Restore active session into Redux & token cache if valid credentials exist
        if (tokens?.accessToken && user && typeof user === "object") {
          // Preload in-memory token cache so RTK Query queries immediately have the bearer token
          setAuthTokenCache({
            accessToken: tokens.accessToken,
            refreshToken: tokens.refreshToken,
          });

          const rawRole = userRole || (user as any)?.role || "student";
          const resolvedRole: "student" | "landlord" =
            String(rawRole).toLowerCase() === "landlord"
              ? "landlord"
              : "student";

          store.dispatch(
            restoreSession({
              user,
              accessToken: tokens.accessToken,
              refreshToken: tokens.refreshToken || "",
              userRole: resolvedRole,
              profileCompleted: profileCompleted ?? true,
              onboardingCompleted: onboardingCompleted ?? true,
              biometricUnlocked: !biometricEnabled,
            }),
          );
          console.log(
            "[RootProvider] Preserved session restored for role:",
            resolvedRole,
          );
        } else {
          // No active auth tokens, restore general user role and profile flags
          if (userRole) {
            store.dispatch(setUserRole(userRole));
          }
          if (profileCompleted !== undefined) {
            store.dispatch(setProfileCompleted(profileCompleted));
          }
          store.dispatch(setBiometricUnlocked(!biometricEnabled));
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
  }, []);

  const handleToggleTheme = () => {
    const newTheme = !isDarkTheme;
    setThemePreference(newTheme ? "dark" : "light");
    StorageService.setThemePreference(newTheme ? "dark" : "light").catch(
      (err) =>
        console.warn("[RootProvider] Failed to persist theme preference:", err),
    );
  };

  const handleSetTheme = (isDark: boolean) => {
    setThemePreference(isDark ? "dark" : "light");
    StorageService.setThemePreference(isDark ? "dark" : "light").catch((err) =>
      console.warn("[RootProvider] Failed to persist theme preference:", err),
    );
  };

  return (
    <GestureHandlerRootView style={styles.gestureHandlerRoot}>
      <Provider store={store}>
        <ThemeProvider
          isDark={isDarkTheme}
          onToggle={handleToggleTheme}
          setDark={handleSetTheme}
        >
          <StatusBar style={isDarkTheme ? "light" : "dark"} />
          <SafeAreaProvider>
            <BottomSheetModalProvider>
              {children}
              <AppToast />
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
