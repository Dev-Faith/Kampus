import { useGetBookingsQuery } from "@/api/bookings.api";
import { useTheme } from "@/contexts/ThemeContext";
import { useAppSelector } from "@/store/hooks";
import { MaterialIcons } from "@expo/vector-icons";
import { skipToken } from "@reduxjs/toolkit/query";
import { Tabs } from "expo-router";
import { StyleSheet } from "react-native";

export default function TabsLayout() {
  const { theme } = useTheme();
  const isSessionRestored = useAppSelector(
    (state) => state.auth.isSessionRestored,
  );
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const biometricUnlocked = useAppSelector(
    (state) => state.auth.biometricUnlocked,
  );
  const accessToken = useAppSelector((state) => state.auth.accessToken);

  const shouldFetchBookingsBadge =
    isSessionRestored && isAuthenticated && biometricUnlocked && !!accessToken;

  const { data: bookingsData } = useGetBookingsQuery(
    shouldFetchBookingsBadge ? { page: 1, pageSize: 1 } : skipToken,
  );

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
