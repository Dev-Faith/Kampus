import { getTheme } from "@/constants/colors";
import RootProvider from "@/RootProvider";
import { useAppSelector } from "@/store/hooks";
import {
  AtkinsonHyperlegible_400Regular,
  AtkinsonHyperlegible_700Bold,
  useFonts,
} from "@expo-google-fonts/atkinson-hyperlegible";
import { Stack, useRouter } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";

SplashScreen.preventAutoHideAsync();

function RootLayoutContent() {
  const [fontsLoaded, fontError] = useFonts({
    "Atkinson-Regular": AtkinsonHyperlegible_400Regular,
    "Atkinson-Bold": AtkinsonHyperlegible_700Bold,
  });

  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const biometricUnlocked = useAppSelector(
    (state) => state.auth.biometricUnlocked,
  );
  const userRole = useAppSelector((state) => state.auth.userRole);
  const isDarkTheme = useAppSelector((state) => state.ui.isDarkTheme);
  const theme = getTheme(isDarkTheme);
  const router = useRouter();

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  // Initial routing logic removed - SplashScreen handles navigation

  if (!fontsLoaded && !fontError) {
    return null;
  }

  // Show the auth stack while unauthenticated or while waiting for biometric unlock
  if (!isAuthenticated || !biometricUnlocked) {
    return (
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.background },
        }}
      >
        <Stack.Screen name="(auth)" />
      </Stack>
    );
  }

  // If authenticated, show appropriate stack based on user role
  console.log("[RootLayout] Authenticated user with role:", userRole);
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.background },
      }}
    >
      {userRole === "landlord" ? (
        <>
          {console.log("[RootLayout] Showing LANDLORD stack")}
          <Stack.Screen name="(landlord)" />
        </>
      ) : (
        <>
          {console.log("[RootLayout] Showing STUDENT stack")}
          <Stack.Screen name="(tabs)" />
        </>
      )}
      <Stack.Screen
        name="property-detail/[id]"
        options={{
          animation: "slide_from_right",
        }}
      />
      <Stack.Screen
        name="checkout/[lodgeId]"
        options={{
          animation: "slide_from_right",
        }}
      />
      <Stack.Screen
        name="booking/[id]"
        options={{
          animation: "slide_from_right",
        }}
      />
      <Stack.Screen
        name="saved-lodges/index"
        options={{
          animation: "slide_from_right",
        }}
      />
      <Stack.Screen
        name="notifications/index"
        options={{
          animation: "slide_from_right",
        }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <RootProvider>
      <RootLayoutContent />
    </RootProvider>
  );
}
