import { useGetBookingsQuery } from "@/api/bookings.api";
import { MaterialIcons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { StyleSheet } from "react-native";

export default function TabsLayout() {
  const { data: bookingsData } = useGetBookingsQuery({
    status: "active",
    page: 1,
    pageSize: 1,
  });
  const bookingsCount = bookingsData?.total ?? bookingsData?.items?.length ?? 0;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: styles.tabBar,
        tabBarLabelStyle: styles.tabBarLabel,
        tabBarActiveTintColor: "#1D1D1D",
        tabBarInactiveTintColor: "#999",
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
            backgroundColor: "#1D1D1D",
            color: "#fff",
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
    backgroundColor: "#fff",
    borderTopColor: "#e0e0e0",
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
