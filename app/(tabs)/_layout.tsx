import { useGetBookingsQuery } from "@/api/bookings.api";
import FloatingTabBar from "@/components/FloatingTabBar";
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

    if (isAuthenticated && userRole === "landlord") {
      router.replace("/(landlord)/dashboard");
      return;
    }

    if (isAuthenticated && !biometricUnlocked) {
      router.replace("/(auth)/splash");
      return;
    }
  }, [
    accessToken,
    biometricUnlocked,
    isAuthenticated,
    isSessionRestored,
    router,
    userRole,
  ]);

  const shouldFetchBookingsBadge = Boolean(
    isSessionRestored &&
      isAuthenticated &&
      accessToken &&
      (userRole === "student" || (!userRole && (user as any)?.role === "student")),
  );

  // Call hooks before any early returns to preserve hook order
  const { data: bookingsData, isError: bookingsError } = useGetBookingsQuery(
    shouldFetchBookingsBadge ? { page: 1, pageSize: 20, view: "active" } : skipToken,
    { refetchOnMountOrArgChange: true },
  );

  if (!isSessionRestored) {
    return null;
  }

  const bookingsCount =
    bookingsData?.data?.pagination?.total ??
    bookingsData?.data?.items?.length ??
    0;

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
          },
        ],
        tabBarLabelStyle: [
          styles.tabBarLabel,
          { fontFamily: "Jakarta-Medium" },
        ],
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.textTertiary,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Explore",
          tabBarIcon: ({ color, focused }) => (
            <MaterialIcons
              name={focused ? "explore" : "explore"}
              size={24}
              color={typeof color === "string" ? color : theme.textSecondary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="bookings"
        options={{
          title: "Bookings",
          tabBarIcon: ({ color, focused }) => (
            <MaterialIcons
              name={focused ? "bookmark" : "bookmark-border"}
              size={24}
              color={typeof color === "string" ? color : theme.textSecondary}
            />
          ),
          tabBarBadge: shouldFetchBookingsBadge && !bookingsError && bookingsCount > 0 ? bookingsCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: theme.primary,
            color: theme.buttonText,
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
    paddingBottom: 24,
    paddingTop: 8,
    height: 84,
  },
  tabBarLabel: {
    fontSize: 11,
    marginTop: 2,
    fontFamily: "Jakarta-Medium",
  },
});
