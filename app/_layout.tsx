import { getTheme } from "@/constants/colors";
import RootProvider from "@/RootProvider";
import { UpdateNotice } from "@/updates/UpdateNotice";
import { useAppSelector } from "@/store/hooks";
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from "@expo-google-fonts/plus-jakarta-sans";
import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";

SplashScreen.preventAutoHideAsync();

function RootLayoutContent() {
  const [fontsLoaded, fontError] = useFonts({
    "Jakarta-Regular": PlusJakartaSans_400Regular,
    "Jakarta-Medium": PlusJakartaSans_500Medium,
    "Jakarta-SemiBold": PlusJakartaSans_600SemiBold,
    "Jakarta-Bold": PlusJakartaSans_700Bold,
    "Jakarta-ExtraBold": PlusJakartaSans_800ExtraBold,
    // Backwards-compatible aliases so existing screens render Plus Jakarta Sans:
    "Atkinson-Regular": PlusJakartaSans_400Regular,
    "Atkinson-Bold": PlusJakartaSans_700Bold,
    ...MaterialIcons.font,
    ...Ionicons.font,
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
    if ((fontsLoaded || fontError) && isSessionRestored) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError, isSessionRestored]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  // Wait until session restoration runs so auth gating is deterministic.
  if (!isSessionRestored) {
    return null;
  }

  return (
    <>
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.background },
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(landlord)" />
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
    <UpdateNotice />
    </>
  );
}

export default function RootLayout() {
  return (
    <RootProvider>
      <RootLayoutContent />
    </RootProvider>
  );
}
