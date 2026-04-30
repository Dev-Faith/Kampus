/**
 * Root provider wrapper that sets up Redux and other global context
 */

import StorageService from "@/services/storage.service";
import { restoreSession } from "@/store/slices/authSlice";
import { store } from "@/store/store";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import React, { useEffect } from "react";
import { Text, TextInput } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Toast from "react-native-toast-message";
import { Provider } from "react-redux";

const defaultTextProps = Text.defaultProps || {};
Text.defaultProps = {
  ...defaultTextProps,
  style: [{ fontFamily: "Atkinson-Regular" }, defaultTextProps.style],
};

const defaultTextInputProps = TextInput.defaultProps || {};
TextInput.defaultProps = {
  ...defaultTextInputProps,
  style: [{ fontFamily: "Atkinson-Regular" }, defaultTextInputProps.style],
};

interface RootProviderProps {
  children: React.ReactNode;
}

export const RootProvider: React.FC<RootProviderProps> = ({ children }) => {
  useEffect(() => {
    // Delay session restoration to allow AsyncStorage native module to initialize
    const restoreStoredSession = async () => {
      try {
        // Wait a bit for native modules to initialize
        await new Promise((resolve) => setTimeout(resolve, 500));

        const tokens = await StorageService.getTokens();
        const user = await StorageService.getUser();

        if (tokens.accessToken && user) {
          store.dispatch(
            restoreSession({
              user,
              accessToken: tokens.accessToken,
              refreshToken: tokens.refreshToken,
            }),
          );
        }
      } catch (error) {
        // AsyncStorage errors are expected on first app launch
        // The session will remain null and user will see auth screens
        console.debug("Session restoration info:", error);
      }
    };

    restoreStoredSession();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Provider store={store}>
        <BottomSheetModalProvider>
          {children}
          <Toast />
        </BottomSheetModalProvider>
      </Provider>
    </GestureHandlerRootView>
  );
};

export default RootProvider;
