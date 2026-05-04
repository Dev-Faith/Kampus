import {
  useConfirmBookingMutation,
  useGetLandlordBookingsQuery,
  useRejectBookingMutation,
} from "@/api/landlords.api";
import { useTheme } from "@/contexts/ThemeContext";
import { MaterialIcons } from "@expo/vector-icons";
import { useState } from "react";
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

type BookingStatus = "pending" | "confirmed" | "rejected";

export default function BookingsScreen() {
  const { theme } = useTheme();
  const [activeTab, setActiveTab] = useState<BookingStatus>("pending");
  const [refreshing, setRefreshing] = useState(false);

  const {
    data: bookingsData,
    isLoading,
    refetch,
  } = useGetLandlordBookingsQuery({
    status: activeTab,
  });
  const [confirmBooking] = useConfirmBookingMutation();
  const [rejectBooking] = useRejectBookingMutation();

  const bookings = bookingsData?.items || [];

  const dynamicStyles = {
    container: { backgroundColor: theme.background },
    headerText: { color: theme.text },
    subtitleText: { color: theme.textSecondary },
    card: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
    button: { backgroundColor: theme.button },
    buttonText: { color: theme.buttonText },
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const handleConfirmBooking = (bookingId: string) => {
    Alert.alert("Confirm Booking", "Do you want to confirm this booking?", [
      { text: "Cancel", onPress: () => {}, style: "cancel" },
      {
        text: "Confirm",
        onPress: async () => {
          try {
            await confirmBooking({
              bookingId,
              action: "confirm",
            }).unwrap();
            Alert.alert("Success", "Booking confirmed");
          } catch (error) {
            Alert.alert("Error", "Failed to confirm booking");
          }
        },
        style: "default",
      },
    ]);
  };

  const handleRejectBooking = (bookingId: string) => {
    Alert.alert("Reject Booking", "Do you want to reject this booking?", [
      { text: "Cancel", onPress: () => {}, style: "cancel" },
      {
        text: "Reject",
        onPress: async () => {
          try {
            await rejectBooking({
              bookingId,
              action: "reject",
            }).unwrap();
            Alert.alert("Success", "Booking rejected");
          } catch (error) {
            Alert.alert("Error", "Failed to reject booking");
          }
        },
        style: "destructive",
      },
    ]);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pending":
        return "#FF9800";
      case "confirmed":
        return "#4CAF50";
      case "rejected":
        return "#F44336";
      default:
        return theme.textSecondary;
    }
  };

  const renderBookingCard = ({ item: booking }: any) => (
    <View style={[styles.bookingCard, dynamicStyles.card]}>
      {/* Status Badge */}
      <View
        style={[
          styles.statusBadge,
          { backgroundColor: getStatusColor(booking.status) },
        ]}
      >
        <Text style={styles.statusText}>
          {booking.status.charAt(0).toUpperCase() + booking.status.slice(1)}
        </Text>
      </View>

      {/* Tenant Info */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, dynamicStyles.headerText]}>
          Tenant Information
        </Text>
        <View style={styles.tenantInfo}>
          <View style={styles.tenantAvatarContainer}>
            <Text style={styles.tenantAvatarText}>
              {booking.tenantName
                .split(" ")
                .map((n: string) => n[0])
                .join("")}
            </Text>
          </View>
          <View style={styles.tenantDetails}>
            <Text style={[styles.tenantName, dynamicStyles.headerText]}>
              {booking.tenantName}
            </Text>
            <View style={styles.contactRow}>
              <MaterialIcons
                name="email"
                size={14}
                color={theme.textSecondary}
              />
              <Text style={[styles.contactText, dynamicStyles.subtitleText]}>
                {booking.tenantEmail}
              </Text>
            </View>
            <View style={styles.contactRow}>
              <MaterialIcons
                name="phone"
                size={14}
                color={theme.textSecondary}
              />
              <Text style={[styles.contactText, dynamicStyles.subtitleText]}>
                {booking.tenantPhone}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Booking Details */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, dynamicStyles.headerText]}>
          Booking Details
        </Text>
        <View style={styles.detailsGrid}>
          <View style={styles.detailItem}>
            <Text style={[styles.detailLabel, dynamicStyles.subtitleText]}>
              Move-in Date
            </Text>
            <Text style={[styles.detailValue, dynamicStyles.headerText]}>
              {new Date(booking.moveInDate).toLocaleDateString()}
            </Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={[styles.detailLabel, dynamicStyles.subtitleText]}>
              Duration
            </Text>
            <Text style={[styles.detailValue, dynamicStyles.headerText]}>
              12 months
            </Text>
          </View>
        </View>

        {booking.specialRequests && (
          <View style={styles.requestsContainer}>
            <Text style={[styles.requestsLabel, dynamicStyles.subtitleText]}>
              Special Requests
            </Text>
            <Text style={[styles.requestsText, dynamicStyles.headerText]}>
              {booking.specialRequests}
            </Text>
          </View>
        )}
      </View>

      {/* Pricing */}
      <View style={[styles.pricingSection, dynamicStyles.card]}>
        <View style={styles.priceRow}>
          <Text style={[styles.priceLabel, dynamicStyles.subtitleText]}>
            Rent
          </Text>
          <Text style={[styles.priceValue, dynamicStyles.headerText]}>
            ₦{booking.estimatedRent.toLocaleString()}
          </Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.priceRow}>
          <Text style={[styles.priceLabel, dynamicStyles.subtitleText]}>
            Service Fee
          </Text>
          <Text style={[styles.priceValue, dynamicStyles.headerText]}>
            ₦{booking.serviceFee.toLocaleString()}
          </Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.priceRow}>
          <Text style={[styles.priceLabel, dynamicStyles.headerText]}>
            Total
          </Text>
          <Text style={[styles.totalPrice, { color: theme.accent }]}>
            ₦{booking.totalPrice.toLocaleString()}
          </Text>
        </View>
      </View>

      {/* Action Buttons */}
      {booking.status === "pending" && (
        <View style={styles.actionButtons}>
          <TouchableOpacity
            style={[styles.rejectButton]}
            onPress={() => handleRejectBooking(booking.id)}
            activeOpacity={0.8}
          >
            <MaterialIcons name="close" size={18} color="#F44336" />
            <Text style={styles.rejectButtonText}>Reject</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.confirmButton, dynamicStyles.button]}
            onPress={() => handleConfirmBooking(booking.id)}
            activeOpacity={0.8}
          >
            <MaterialIcons
              name="check"
              size={18}
              color={dynamicStyles.buttonText.color}
            />
            <Text style={[styles.confirmButtonText, dynamicStyles.buttonText]}>
              Confirm
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {booking.status === "confirmed" && (
        <View style={styles.confirmedBadgeContainer}>
          <MaterialIcons name="check-circle" size={20} color="#4CAF50" />
          <Text style={{ color: "#4CAF50", fontFamily: "Atkinson-Bold" }}>
            Booking Confirmed
          </Text>
        </View>
      )}

      {booking.status === "rejected" && (
        <View style={styles.rejectedBadgeContainer}>
          <MaterialIcons name="cancel" size={20} color="#F44336" />
          <Text style={{ color: "#F44336", fontFamily: "Atkinson-Bold" }}>
            Booking Rejected
          </Text>
        </View>
      )}
    </View>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <MaterialIcons name="inbox" size={64} color={theme.textSecondary} />
      <Text style={[styles.emptyTitle, dynamicStyles.headerText]}>
        No {activeTab} bookings
      </Text>
      <Text style={[styles.emptySubtitle, dynamicStyles.subtitleText]}>
        {activeTab === "pending"
          ? "You have no pending booking requests"
          : activeTab === "confirmed"
            ? "You have no confirmed bookings yet"
            : "You have not rejected any bookings"}
      </Text>
    </View>
  );

  if (isLoading && bookings.length === 0) {
    return (
      <SafeAreaView style={[styles.container, dynamicStyles.container]}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, dynamicStyles.container]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.headerTitle, dynamicStyles.headerText]}>
          Bookings
        </Text>
      </View>

      {/* Tabs */}
      <View style={styles.tabsContainer}>
        {(["pending", "confirmed", "rejected"] as BookingStatus[]).map(
          (tab) => (
            <TouchableOpacity
              key={tab}
              style={[
                styles.tab,
                activeTab === tab && {
                  borderBottomColor: theme.primary,
                  borderBottomWidth: 3,
                },
              ]}
              onPress={() => setActiveTab(tab)}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.tabLabel,
                  {
                    color:
                      activeTab === tab ? theme.primary : theme.textSecondary,
                  },
                ]}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </Text>
            </TouchableOpacity>
          ),
        )}
      </View>

      {/* Bookings List */}
      {bookings.length === 0 ? (
        renderEmptyState()
      ) : (
        <FlatList
          data={bookings}
          renderItem={renderBookingCard}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={theme.primary}
            />
          }
          scrollIndicatorInsets={{ right: 1 }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: "Atkinson-Bold",
  },
  tabsContainer: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  tabLabel: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
  },
  listContent: {
    padding: 16,
    paddingBottom: 40,
  },
  bookingCard: {
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    overflow: "hidden",
    position: "relative",
  },
  statusBadge: {
    position: "absolute",
    top: 12,
    right: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    zIndex: 10,
  },
  statusText: {
    color: "#fff",
    fontSize: 11,
    fontFamily: "Atkinson-Bold",
  },
  section: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  sectionTitle: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
    marginBottom: 12,
  },
  tenantInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  tenantAvatarContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#E0E0E0",
    justifyContent: "center",
    alignItems: "center",
  },
  tenantAvatarText: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
    color: "#666",
  },
  tenantDetails: {
    flex: 1,
  },
  tenantName: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
    marginBottom: 6,
  },
  contactRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 4,
  },
  contactText: {
    fontSize: 12,
    fontFamily: "Atkinson-Regular",
  },
  detailsGrid: {
    flexDirection: "row",
    gap: 16,
  },
  detailItem: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 12,
    fontFamily: "Atkinson-Regular",
    marginBottom: 6,
  },
  detailValue: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
  },
  requestsContainer: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#E0E0E0",
  },
  requestsLabel: {
    fontSize: 12,
    fontFamily: "Atkinson-Regular",
    marginBottom: 6,
  },
  requestsText: {
    fontSize: 13,
    fontFamily: "Atkinson-Regular",
    lineHeight: 20,
  },
  pricingSection: {
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  priceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
  },
  priceLabel: {
    fontSize: 13,
    fontFamily: "Atkinson-Regular",
  },
  priceValue: {
    fontSize: 13,
    fontFamily: "Atkinson-Bold",
  },
  totalPrice: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
  },
  divider: {
    height: 1,
    backgroundColor: "#E0E0E0",
  },
  actionButtons: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  rejectButton: {
    flex: 1,
    flexDirection: "row",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#F44336",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(244, 67, 54, 0.1)",
  },
  rejectButtonText: {
    fontSize: 13,
    fontFamily: "Atkinson-Bold",
    color: "#F44336",
  },
  confirmButton: {
    flex: 1,
    flexDirection: "row",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
  },
  confirmButtonText: {
    fontSize: 13,
    fontFamily: "Atkinson-Bold",
  },
  confirmedBadgeContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: "#E0E0E0",
  },
  rejectedBadgeContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: "#E0E0E0",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "Atkinson-Bold",
    marginTop: 16,
    marginBottom: 8,
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 14,
    fontFamily: "Atkinson-Regular",
    textAlign: "center",
  },
});
