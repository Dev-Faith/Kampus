import { useGetLandlordStatsQuery } from "@/api/landlords.api";
import FloatingTabBar from "@/components/FloatingTabBar";
import { useTheme } from "@/contexts/ThemeContext";
import { useAppSelector } from "@/store/hooks";
import { MaterialIcons } from "@expo/vector-icons";
import { skipToken } from "@reduxjs/toolkit/query";
import { Tabs, useRouter, useSegments } from "expo-router";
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

  const segments = useSegments() as string[];
  const hideTabBar = segments.includes("create") || segments.includes("[id]");

  const hasValidLandlordSession =
    isSessionRestored &&
    isAuthenticated &&
    biometricUnlocked &&
    !!accessToken &&
    !!user &&
    userRole === "landlord";

  const { data: stats } = useGetLandlordStatsQuery(
    hasValidLandlordSession ? undefined : skipToken,
  );
  const pendingCount = stats?.pendingConfirmations ?? 0;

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

    // Enforce landlord profile setup only if basic profile identity (name) is missing
    if (!profileCompleted && !(user as any)?.fullName) {
      router.replace("/(auth)/landlord-profile-setup");
    }
  }, [
    accessToken,
    biometricUnlocked,
    isAuthenticated,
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
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarStyle: [
          styles.tabBar,
          {
            backgroundColor: theme.surface,
            borderTopColor: theme.border,
            display: hideTabBar ? "none" : "flex",
          },
        ],
        tabBarLabelStyle: [
          styles.tabBarLabel,
          { fontFamily: "Jakarta-SemiBold" },
        ],
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.textTertiary,
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: "Dashboard",
          tabBarIcon: ({ color, focused }) => (
            <MaterialIcons
              name={focused ? "dashboard" : "dashboard"}
              size={24}
              color={typeof color === "string" ? color : theme.textSecondary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="properties"
        options={{
          title: "Properties",
          tabBarIcon: ({ color, focused }) => (
            <MaterialIcons
              name={focused ? "apartment" : "apartment"}
              size={24}
              color={typeof color === "string" ? color : theme.textSecondary}
            />
          ),
          headerShown: false,
        }}
      />
      <Tabs.Screen
        name="bookings"
        options={{
          title: "Bookings",
          tabBarIcon: ({ color, focused }) => (
            <MaterialIcons
              name={focused ? "calendar-today" : "calendar-today"}
              size={24}
              color={typeof color === "string" ? color : theme.textSecondary}
            />
          ),
          tabBarBadge: pendingCount > 0 ? pendingCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: theme.text,
            color: theme.surface,
            fontFamily: "Jakarta-Bold",
            fontSize: 10,
          },
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color, focused }) => (
            <MaterialIcons
              name={focused ? "person" : "person-outline"}
              size={24}
              color={typeof color === "string" ? color : theme.textSecondary}
            />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    borderTopWidth: 1,
    paddingBottom: 22,
    paddingTop: 8,
    height: 82,
    elevation: 8,
    shadowColor: "#0D241B",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
  },
  tabBarLabel: {
    fontSize: 11,
    marginTop: 2,
    fontFamily: "Jakarta-SemiBold",
  },
});
