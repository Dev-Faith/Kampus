import { useGetBookingsQuery } from "@/api/bookings.api";
import { useTheme } from "@/contexts/ThemeContext";
import { useAppSelector } from "@/store/hooks";
import { MaterialIcons } from "@expo/vector-icons";
import { skipToken } from "@reduxjs/toolkit/query";
import { Tabs, useRouter } from "expo-router";
import { useEffect } from "react";
import { StyleSheet } from "react-native";

export default function TabsLayout() {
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

  const isCompleteStudentProfile = Boolean(
    user &&
    (user as any).fullName &&
    (user as any).matricNumber &&
    (user as any).department,
  );

  const hasValidStudentSession =
    isSessionRestored &&
    isAuthenticated &&
    biometricUnlocked &&
    !!accessToken &&
    !!user &&
    userRole === "student";

  useEffect(() => {
    if (!isSessionRestored) {
      return;
    }

    if (!isAuthenticated || !accessToken || !user) {
      router.replace("/(auth)/splash");
      return;
    }

    if (userRole === "landlord") {
      router.replace("/(landlord)/dashboard");
      return;
    }

    if (!biometricUnlocked) {
      router.replace("/(auth)/splash");
      return;
    }

    // Only enforce profile setup when the explicit `profileCompleted` flag is false.
    if (!profileCompleted) {
      router.replace("/(auth)/profile-setup");
    }
  }, [
    accessToken,
    biometricUnlocked,
    isAuthenticated,
    isCompleteStudentProfile,
    isSessionRestored,
    profileCompleted,
    router,
    user,
    userRole,
  ]);

  const shouldFetchBookingsBadge = hasValidStudentSession && profileCompleted;

  // Call hooks before any early returns to preserve hook order
  const { data: bookingsData } = useGetBookingsQuery(
    shouldFetchBookingsBadge ? { page: 1, pageSize: 1 } : skipToken,
  );

  if (!isSessionRestored || !hasValidStudentSession) {
    return null;
  }

  const bookingsCount =
    bookingsData?.data?.pagination?.total ??
    bookingsData?.data?.items?.length ??
    0;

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
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color }) => (
            <MaterialIcons name="home" size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="bookings"
        options={{
          title: "Bookings",
          tabBarIcon: ({ color }) => (
            <MaterialIcons name="bookmark" size={24} color={color} />
          ),
          tabBarBadge: bookingsCount > 0 ? bookingsCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: theme.button,
            color: theme.buttonText,
          },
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
