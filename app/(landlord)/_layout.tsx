import { useTheme } from "@/contexts/ThemeContext";
import { useAppSelector } from "@/store/hooks";
import { MaterialIcons } from "@expo/vector-icons";
import { Tabs, useRouter } from "expo-router";
import { useEffect } from "react";
import { StyleSheet } from "react-native";

export default function LandlordLayout() {
  const router = useRouter();
  const { theme } = useTheme();
  const isSessionRestored = useAppSelector(
    (state) => state.auth.isSessionRestored,
  );
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const biometricUnlocked = useAppSelector(
    (state) => state.auth.biometricUnlocked,
  );
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const user = useAppSelector((state) => state.auth.user);
  const userRole = useAppSelector((state) => state.auth.userRole);
  const profileCompleted = useAppSelector(
    (state) => state.auth.profileCompleted,
  );

  const isCompleteLandlordProfile = Boolean(
    user &&
    (user as any).fullName &&
    (user as any).bankName &&
    (user as any).bankAccountName &&
    (user as any).bankAccountNumber &&
    (user as any).bvn,
  );

  const hasValidLandlordSession =
    isSessionRestored &&
    isAuthenticated &&
    biometricUnlocked &&
    !!accessToken &&
    !!user &&
    userRole === "landlord";

  useEffect(() => {
    if (!isSessionRestored) {
      return;
    }

    if (!isAuthenticated || !accessToken || !user) {
      router.replace("/(auth)/splash");
      return;
    }

    if (userRole === "student") {
      router.replace("/(tabs)");
      return;
    }

    if (!biometricUnlocked) {
      router.replace("/(auth)/splash");
      return;
    }

    // Only enforce landlord profile setup when the explicit `profileCompleted` flag is false.
    if (!profileCompleted) {
      router.replace("/(auth)/landlord-profile-setup");
    }
  }, [
    accessToken,
    biometricUnlocked,
    isAuthenticated,
    isCompleteLandlordProfile,
    isSessionRestored,
    profileCompleted,
    router,
    user,
    userRole,
  ]);

  if (!isSessionRestored || !hasValidLandlordSession) {
    return null;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: [
          styles.tabBar,
          { backgroundColor: theme.surface, borderTopColor: theme.border },
        ],
        tabBarLabelStyle: styles.tabBarLabel,
        tabBarActiveTintColor: theme.text,
        tabBarInactiveTintColor: theme.textSecondary,
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: "Dashboard",
          tabBarIcon: ({ color }) => (
            <MaterialIcons name="dashboard" size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="properties"
        options={{
          title: "Properties",
          tabBarIcon: ({ color }) => (
            <MaterialIcons name="apartment" size={24} color={color} />
          ),
          headerShown: false,
        }}
      />
      <Tabs.Screen
        name="bookings"
        options={{
          title: "Bookings",
          tabBarIcon: ({ color }) => (
            <MaterialIcons name="calendar-today" size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color }) => (
            <MaterialIcons name="person" size={24} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    borderTopWidth: 1,
    paddingBottom: 32,
    paddingTop: 8,
    height: 96,
  },
  tabBarLabel: {
    fontSize: 12,
    marginTop: 4,
    fontFamily: "Atkinson-Regular",
  },
});
