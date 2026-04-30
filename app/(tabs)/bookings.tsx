import {
  useCancelBookingMutation,
  useGetBookingsQuery,
} from "@/api/bookings.api";
import { Booking } from "@/types";
import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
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

  const {
    data: bookingsData,
    isLoading,
    refetch,
  } = useGetBookingsQuery({
    status: bookingFilter,
    page: 1,
    pageSize: 20,
  });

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
    <View style={styles.bookingCard}>
      <View style={styles.cardHeader}>
        <View style={styles.headerLeft}>
          <MaterialIcons name="event-note" size={24} color="#1D1D1D" />
          <View style={styles.headerInfo}>
            <Text style={styles.lodgeTitle} numberOfLines={1}>
              {booking.lodge.title}
            </Text>
            <Text style={styles.bookingId}>ID: {booking.id.slice(0, 10)}</Text>
          </View>
        </View>
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: getStatusColor(booking.status) },
          ]}
        >
          <Text style={styles.statusText}>
            {getStatusLabel(booking.status)}
          </Text>
        </View>
      </View>

      <View style={styles.divider} />

      <View style={styles.cardDetails}>
        <View style={styles.detailRow}>
          <View style={styles.detailItem}>
            <MaterialIcons name="calendar-today" size={16} color="#666" />
            <Text style={styles.detailLabel}>Check-in</Text>
            <Text style={styles.detailValue}>
              {formatDate(booking.moveInDate)}
            </Text>
          </View>
          <View style={styles.detailItem}>
            <MaterialIcons name="monetization-on" size={16} color="#666" />
            <Text style={styles.detailLabel}>Total</Text>
            <Text style={styles.detailValue}>
              ₦{booking.rent.toLocaleString()}
            </Text>
          </View>
        </View>

        <View style={styles.detailRow}>
          <View style={styles.detailItem}>
            <MaterialIcons name="payment" size={16} color="#666" />
            <Text style={styles.detailLabel}>Payment</Text>
            <Text
              style={[
                styles.detailValue,
                {
                  color:
                    booking.escrow.status === "released"
                      ? "#4CAF50"
                      : "#FF9800",
                },
              ]}
            >
              {booking.escrow.status === "released" ? "Released" : "In Escrow"}
            </Text>
          </View>
          <View style={styles.detailItem}>
            <MaterialIcons name="verified-user" size={16} color="#666" />
            <Text style={styles.detailLabel}>Inspection</Text>
            <Text style={styles.detailValue}>
              {booking.escrow.isInspected ? "Done" : "Pending"}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.cardFooter}>
        <TouchableOpacity
          style={styles.actionButton}
          activeOpacity={0.7}
          onPress={() =>
            router.push({
              pathname: "/booking/[id]",
              params: { id: booking.id },
            })
          }
        >
          <MaterialIcons name="info" size={18} color="#1D1D1D" />
          <Text style={styles.actionText}>View Details</Text>
        </TouchableOpacity>
        {booking.status === "confirmed" ||
        booking.status === "active" ||
        booking.status === "pending" ? (
          <TouchableOpacity
            style={styles.actionButton}
            activeOpacity={0.7}
            onPress={() => handleCancelBooking(booking)}
            disabled={cancellingBookingId === booking.id}
          >
            {cancellingBookingId === booking.id ? (
              <ActivityIndicator size="small" color="#F44336" />
            ) : (
              <MaterialIcons name="cancel" size={18} color="#F44336" />
            )}
            <Text style={[styles.actionText, { color: "#F44336" }]}>
              Cancel
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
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
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Bookings</Text>
      </View>

      <View style={styles.filterTabs}>
        <TouchableOpacity
          style={[
            styles.filterTab,
            bookingFilter === "active" && styles.filterTabActive,
          ]}
          onPress={() => setBookingFilter("active")}
          activeOpacity={0.7}
        >
          <Text
            style={[
              styles.filterTabText,
              bookingFilter === "active" && styles.filterTabTextActive,
            ]}
          >
            Active
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.filterTab,
            bookingFilter === "past" && styles.filterTabActive,
          ]}
          onPress={() => setBookingFilter("past")}
          activeOpacity={0.7}
        >
          <Text
            style={[
              styles.filterTabText,
              bookingFilter === "past" && styles.filterTabTextActive,
            ]}
          >
            History
          </Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={bookingsData?.items || []}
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
    gap: 8,
  },
  filterTab: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: "#F5F5F5",
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  filterTabActive: {
    backgroundColor: "#1D1D1D",
    borderColor: "#1D1D1D",
  },
  filterTabText: {
    fontSize: 13,
    fontFamily: "Atkinson-Regular",
    color: "#666",
  },
  filterTabTextActive: {
    color: "#FFF",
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
    backgroundColor: "#FFF",
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E0E0E0",
    overflow: "hidden",
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  headerLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  headerInfo: {
    flex: 1,
  },
  lodgeTitle: {
    fontSize: 15,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
    marginBottom: 2,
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
