import { getTheme } from "@/constants/colors";
import RootProvider from "@/RootProvider";
import { useAppSelector } from "@/store/hooks";
import {
  AtkinsonHyperlegible_400Regular,
  AtkinsonHyperlegible_700Bold,
  useFonts,
} from "@expo-google-fonts/atkinson-hyperlegible";
import { Stack } from "expo-router";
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
  const isSessionRestored = useAppSelector(
    (state) => state.auth.isSessionRestored,
  );
  const onboardingCompleted = useAppSelector(
    (state) => state.auth.onboardingCompleted,
  );
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const user = useAppSelector((state) => state.auth.user);
  const userRole = useAppSelector((state) => state.auth.userRole);
  const isDarkTheme = useAppSelector((state) => state.ui.isDarkTheme);
  const theme = getTheme(isDarkTheme);

  const isCompleteStudentProfile = Boolean(
    user &&
    (user as any).fullName &&
    (user as any).matricNumber &&
    (user as any).department,
  );

  const isCompleteLandlordProfile = Boolean(
    user &&
    (user as any).fullName &&
    (user as any).bankName &&
    (user as any).bankAccountName &&
    (user as any).bankAccountNumber &&
    (user as any).bvn,
  );

  const hasRoleReadyProfile =
    userRole === "landlord"
      ? isCompleteLandlordProfile
      : isCompleteStudentProfile;

  const profileCompleted = useAppSelector(
    (state) => state.auth.profileCompleted,
  );

  // Allow users who have an explicit `profileCompleted` flag to proceed
  // even if the client-side field checks are missing/incomplete.
  const hasValidAuthSession =
    onboardingCompleted &&
    isAuthenticated &&
    biometricUnlocked &&
    !!accessToken &&
    !!user &&
    !!userRole &&
    (hasRoleReadyProfile || profileCompleted);

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  // Initial routing logic removed - SplashScreen handles navigation

  if (!fontsLoaded && !fontError) {
    return null;
  }

  // Wait until session restoration runs so auth gating is deterministic.
  if (!isSessionRestored) {
    return null;
  }

  // Show the auth stack while unauthenticated or while waiting for biometric unlock
  if (!hasValidAuthSession) {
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
        <Stack.Screen name="(landlord)" />
      ) : (
        <Stack.Screen name="(tabs)" />
      )}
      {/* Keep auth routes available for profile/biometric setup transitions. */}
      <Stack.Screen name="(auth)" />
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
