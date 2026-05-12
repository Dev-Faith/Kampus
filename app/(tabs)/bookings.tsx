/**
 * Bookings Screen
 *
 * BOOKING STATE MACHINE:
 * - "pending" (🟠 Orange): Booking created, awaiting payment confirmation
 * - "active" (🟢 Green): Payment confirmed, currently occupying property
 * - "completed" (🔵 Blue): Inspection submitted, property handed over
 * - "cancelled" (🔴 Red): Booking cancelled by student
 *
 * TAB FILTERING:
 * - Active: Shows "pending" + "active" bookings (ongoing)
 * - History: Shows "completed" + "cancelled" bookings (historical)
 */

import {
  useCancelBookingMutation,
  useGetBookingsQuery,
} from "@/api/bookings.api";
import { useTheme } from "@/contexts/ThemeContext";
import { Booking } from "@/types";
import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function Channels() {
  const router = useRouter();
  const [bookingFilter, setBookingFilter] = useState<"active" | "past">(
    "active",
  );
  const [refreshing, setRefreshing] = useState(false);
  const [cancellingBookingId, setCancellingBookingId] = useState<string | null>(
    null,
  );
  const [cancelBooking] = useCancelBookingMutation();

  const { isDark, toggleTheme, theme } = useTheme();

  const dynamicStyles = useMemo(() => createDynamicStyles(theme), [theme]);

  const {
    data: bookingsData,
    isLoading,
    refetch,
  } = useGetBookingsQuery({
    page: 1,
    pageSize: 20,
  });

  const bookings = useMemo(() => {
    // Items are nested inside data.items, not at top level
    const items = bookingsData?.data?.items || [];

    if (bookingFilter === "active") {
      // Active bookings: PENDING, CONFIRMED, ACTIVE (waiting for landlord or occupying)
      return items.filter((booking) =>
        ["pending", "confirmed", "active"].includes(
          booking.status?.toLowerCase(),
        ),
      );
    }

    // Past/History: COMPLETED, CANCELLED, REJECTED (terminal states)
    return items.filter((booking) =>
      ["completed", "cancelled", "rejected"].includes(
        booking.status?.toLowerCase(),
      ),
    );
  }, [bookingsData?.data?.items, bookingFilter]);

  React.useEffect(() => {
    if (!bookingsData) {
      return;
    }

    console.log("[BookingsScreen] raw bookings response:", bookingsData);
    console.log("[BookingsScreen] visible bookings:", bookings);

    // Debug: Log actual structure of booking items
    if (bookingsData?.data?.items && bookingsData.data.items.length > 0) {
      console.log(
        "[BookingsScreen] first booking item:",
        JSON.stringify(bookingsData.data.items[0], null, 2),
      );
      const statuses = bookingsData.data.items.map((b: Booking) => b.status);
      console.log("[BookingsScreen] all booking statuses:", statuses);
    }
  }, [bookingsData, bookings]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  };

  const handleCancelBooking = (booking: Booking) => {
    Alert.alert(
      "Cancel booking",
      `Cancel ${booking.lodge.title}? This action can be reversed only by creating a new booking.`,
      [
        { text: "Keep booking", style: "cancel" },
        {
          text: "Cancel booking",
          style: "destructive",
          onPress: async () => {
            try {
              setCancellingBookingId(booking.id);
              await cancelBooking(booking.id).unwrap();
              await refetch();
            } catch {
              Alert.alert(
                "Cancel failed",
                "We couldn't cancel this booking right now.",
              );
            } finally {
              setCancellingBookingId(null);
            }
          },
        },
      ],
    );
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "confirmed":
      case "active":
        return "#4CAF50";
      case "pending":
        return "#FF9800";
      case "completed":
        return "#2196F3";
      case "cancelled":
      case "disputed":
        return "#F44336";
      default:
        return "#999";
    }
  };

  const getStatusLabel = (status: string) => {
    return status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, " ");
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-NG", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const renderBookingCard = ({ item: booking }: { item: Booking }) => (
    <TouchableOpacity
      style={[styles.bookingCard, dynamicStyles.bookingCard]}
      activeOpacity={0.85}
      onPress={() =>
        router.push({ pathname: "/booking/[id]", params: { id: booking.id } })
      }
    >
      <View style={styles.cardRow}>
        <View style={styles.cardLeft}>
          <Text
            style={[styles.lodgeTitle, dynamicStyles.lodgeTitle]}
            numberOfLines={1}
          >
            {booking.lodge.title}
          </Text>
          <Text
            style={[styles.subText, dynamicStyles.subText]}
            numberOfLines={1}
          >
            {formatDate(booking.moveInDate)} • ₦{booking.rent.toLocaleString()}
          </Text>
        </View>

        <View style={styles.cardRight}>
          {/* <View
            style={[
              styles.statusBadge,
              { backgroundColor: getStatusColor(booking.status) },
            ]}
          >
            <Text style={styles.statusText}>
              {getStatusLabel(booking.status)}
            </Text>
          </View> */}
          <MaterialIcons name="chevron-right" size={20} color="#999" />
        </View>
      </View>
    </TouchableOpacity>
  );

  const renderEmptyState = () => {
    if (isLoading) {
      return (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#1D1D1D" />
          <Text style={styles.loadingText}>Loading bookings...</Text>
        </View>
      );
    }

    return (
      <View style={styles.centerContainer}>
        <MaterialIcons name="event-busy" size={48} color="#ccc" />
        <Text style={styles.emptyText}>No {bookingFilter} bookings yet</Text>
        <Text style={styles.emptySubtext}>
          {bookingFilter === "active"
            ? "Your upcoming bookings will appear here"
            : "Your booking history will appear here"}
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView
      style={[styles.container, dynamicStyles.container]}
      edges={["top"]}
    >
      <View style={styles.header}>
        <Text style={[styles.headerTitle, dynamicStyles.headerTitle]}>
          Bookings
        </Text>
      </View>

      <View style={styles.filterTabs}>
        <TouchableOpacity
          style={[
            styles.filterTab,
            dynamicStyles.filterTab,
            bookingFilter === "active" && dynamicStyles.filterTabActive,
          ]}
          onPress={() => setBookingFilter("active")}
          activeOpacity={0.7}
        >
          <Text
            style={[
              styles.filterTabText,
              dynamicStyles.filterTabText,
              bookingFilter === "active" && styles.filterTabTextActive,
              bookingFilter === "active" && dynamicStyles.filterTabTextActive,
            ]}
          >
            Active
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.filterTab,
            dynamicStyles.filterTab,
            bookingFilter === "past" && dynamicStyles.filterTabActive,
          ]}
          onPress={() => setBookingFilter("past")}
          activeOpacity={0.7}
        >
          <Text
            style={[
              styles.filterTabText,
              dynamicStyles.filterTabText,
              bookingFilter === "past" && styles.filterTabTextActive,
              bookingFilter === "past" && dynamicStyles.filterTabTextActive,
            ]}
          >
            History
          </Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={bookings}
        renderItem={renderBookingCard}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        scrollEnabled={!isLoading}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
        ListEmptyComponent={renderEmptyState()}
      />
    </SafeAreaView>
  );
}

const createDynamicStyles = (theme: any) => {
  return StyleSheet.create({
    container: {
      backgroundColor: theme.background,
    },
    headerTitle: {
      color: theme.text,
    },
    filterTab: {
      backgroundColor: theme.background,
      borderColor: theme.primary,
    },
    filterTabActive: {
      backgroundColor: theme.primaryVariant,
      borderColor: theme.primaryVariant,
    },
    filterTabText: {
      color: theme.text,
    },
    filterTabTextActive: {
      color: theme.buttonText,
    },
    bookingCard: {
      backgroundColor: theme.surfaceBackground,
      borderColor: theme.border,
    },
    lodgeTitle: {
      color: theme.text,
    },
    subText: {
      color: theme.textSecondary,
    },
  });
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF",
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  headerTitle: {
    fontSize: 28,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
  },
  filterTabs: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginTop: 24,
    gap: 8,
  },
  filterTab: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    // backgroundColor: "#F5F5F5",
    borderWidth: 1,
    // borderColor: "#E0E0E0",
  },
  filterTabActive: {
    // backgroundColor: "#1D1D1D",
    // borderColor: "#1D1D1D",
  },
  filterTabText: {
    fontSize: 13,
    fontFamily: "Atkinson-Regular",
    // color: "#666",
  },
  filterTabTextActive: {
    // color: "#FFF",
  },
  listContent: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexGrow: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: "#666",
    fontFamily: "Atkinson-Regular",
  },
  emptyText: {
    marginTop: 16,
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
  },
  emptySubtext: {
    marginTop: 8,
    fontSize: 13,
    color: "#999",
    fontFamily: "Atkinson-Regular",
    textAlign: "center",
  },
  bookingCard: {
    // backgroundColor: "#FFF",
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    // borderColor: "#E0E0E0",
    overflow: "hidden",
  },
  cardRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  cardLeft: {
    flex: 1,
    marginRight: 12,
  },
  cardRight: {
    alignItems: "flex-end",
    justifyContent: "center",
  },
  lodgeTitle: {
    fontSize: 15,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
    marginBottom: 4,
  },
  subText: {
    fontSize: 13,
    fontFamily: "Atkinson-Regular",
    color: "#666",
  },
  bookingId: {
    fontSize: 12,
    color: "#999",
    fontFamily: "Atkinson-Regular",
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 12,
    fontFamily: "Atkinson-Bold",
    color: "#FFF",
  },
  divider: {
    height: 1,
    backgroundColor: "#E0E0E0",
  },
  cardDetails: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 12,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  detailItem: {
    flex: 1,
    alignItems: "center",
  },
  detailLabel: {
    fontSize: 11,
    color: "#999",
    fontFamily: "Atkinson-Regular",
    marginTop: 4,
    marginBottom: 2,
  },
  detailValue: {
    fontSize: 13,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
  },
  cardFooter: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: "#E0E0E0",
  },
  actionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 6,
    backgroundColor: "#F5F5F5",
  },
  actionText: {
    fontSize: 12,
    fontFamily: "Atkinson-Regular",
    color: "#1D1D1D",
  },
});
