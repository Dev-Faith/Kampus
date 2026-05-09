/**
 * Root provider wrapper that sets up Redux and other global context
 */

import { ThemeProvider } from "@/contexts/ThemeContext";
import { setAuthTokenCache } from "@/services/authTokenCache";
import StorageService from "@/services/storage.service";
import {
  restoreSession,
  setBiometricUnlocked,
  setOnboardingCompleted,
} from "@/store/slices/authSlice";
import { setDarkTheme } from "@/store/slices/uiSlice";
import { store } from "@/store/store";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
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
  const [isDarkTheme, setIsDarkTheme] = useState(systemColorScheme === "dark");
  const [hasStoredTheme, setHasStoredTheme] = useState(false);

  useEffect(() => {
    if (!hasStoredTheme) {
      setIsDarkTheme(systemColorScheme === "dark");
    }
  }, [hasStoredTheme, systemColorScheme]);

  useEffect(() => {
    // Delay session restoration to allow AsyncStorage native module to initialize
    const restoreStoredSession = async () => {
      try {
        // Wait a bit longer for native modules to initialize on native/Expo
        await new Promise((resolve) => setTimeout(resolve, 1000));

        // Restore theme preference
        const storedTheme = await StorageService.getItem("theme_preference");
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

        if (tokens.accessToken && user && tokens.refreshToken) {
          setAuthTokenCache({
            accessToken: tokens.accessToken,
            refreshToken: tokens.refreshToken,
          });
          console.log(
            "[RootProvider] Restoring session with userRole:",
            userRole,
          );
          store.dispatch(
            restoreSession({
              user,
              accessToken: tokens.accessToken,
              refreshToken: tokens.refreshToken,
              userRole,
              profileCompleted,
              onboardingCompleted,
            }),
          );
          store.dispatch(setBiometricUnlocked(!biometricEnabled));
        }

        // Restore onboarding status even if user isn't logged in
        if (onboardingCompleted) {
          store.dispatch(setOnboardingCompleted(true));
        }
      } catch (error) {
        // AsyncStorage errors are expected on first app launch
        // The session will remain null and user will see auth screens
        console.debug("Session restoration info:", error);
      }
    };

    restoreStoredSession();
  }, [systemColorScheme]);

  const handleToggleTheme = () => {
    setIsDarkTheme((prev) => !prev);
    store.dispatch(setDarkTheme(!isDarkTheme));
    StorageService.setItem("theme_preference", isDarkTheme ? "light" : "dark");
  };

  const handleSetTheme = (isDark: boolean) => {
    setIsDarkTheme(isDark);
    store.dispatch(setDarkTheme(isDark));
    StorageService.setItem("theme_preference", isDark ? "dark" : "light");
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
