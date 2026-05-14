import {
  useConfirmBookingMutation,
  useGetLandlordBookingsQuery,
  useGetLandlordBookingsSummaryQuery,
  useRejectBookingMutation,
} from "@/api/landlords.api";
import { useTheme } from "@/contexts/ThemeContext";
import { MaterialIcons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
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

const normalizeBookingStatus = (status: string) =>
  String(status).toLowerCase() as BookingStatus;

export default function BookingsScreen() {
  const { theme } = useTheme();
  const params = useLocalSearchParams<{ status?: string }>();
  const normalizedParamStatus = String(params.status ?? "").toLowerCase();
  const initialStatus =
    normalizedParamStatus === "confirmed" ||
    normalizedParamStatus === "rejected" ||
    normalizedParamStatus === "pending"
      ? (normalizedParamStatus as BookingStatus)
      : "pending";
  const [activeTab, setActiveTab] = useState<BookingStatus>(initialStatus);
  const [refreshing, setRefreshing] = useState(false);
  const [actioningBookingId, setActioningBookingId] = useState<string | null>(
    null,
  );
  const [actioningType, setActioningType] = useState<
    "confirm" | "reject" | null
  >(null);

  const pendingQuery = useGetLandlordBookingsQuery({
    status: "PENDING",
    page: 1,
    pageSize: 20,
  });
  const confirmedQuery = useGetLandlordBookingsQuery({
    status: "CONFIRMED",
    page: 1,
    pageSize: 20,
  });
  const rejectedQuery = useGetLandlordBookingsQuery({
    status: "REJECTED",
    page: 1,
    pageSize: 20,
  });

  const statusQueries: Record<BookingStatus, any> = {
    pending: pendingQuery,
    confirmed: confirmedQuery,
    rejected: rejectedQuery,
  };

  const activeQuery = statusQueries[activeTab];
  const bookingsData = activeQuery.data;
  const isLoading = activeQuery.isLoading;
  const refetchActive = activeQuery.refetch;
  const [confirmBooking] = useConfirmBookingMutation();
  const [rejectBooking] = useRejectBookingMutation();

  const bookings = bookingsData?.items || [];
  const isTabLoading = isLoading || refreshing;
  const pendingLoading = pendingQuery.isLoading;
  const confirmedLoading = confirmedQuery.isLoading;
  const rejectedLoading = rejectedQuery.isLoading;

  const { data: bookingsSummary } = useGetLandlordBookingsSummaryQuery();
  const pendingCount = bookingsSummary?.pending ?? 0;
  const confirmedCount = bookingsSummary?.confirmed ?? 0;
  const rejectedCount = bookingsSummary?.rejected ?? 0;

  // Filter bookings by active tab status (client-side fallback)
  const filteredBookings = bookings.filter(
    (booking) => normalizeBookingStatus(booking.status) === activeTab,
  );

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
    await Promise.all([
      pendingQuery.refetch(),
      confirmedQuery.refetch(),
      rejectedQuery.refetch(),
    ]);
    setRefreshing(false);
  };

  const handleConfirmBooking = (bookingId: string) => {
    Alert.alert("Confirm Booking", "Do you want to confirm this booking?", [
      { text: "Cancel", onPress: () => {}, style: "cancel" },
      {
        text: "Confirm",
        onPress: async () => {
          setActioningBookingId(bookingId);
          setActioningType("confirm");
          try {
            await confirmBooking({
              bookingId,
              action: "confirm",
            }).unwrap();
            await Promise.all([
              pendingQuery.refetch(),
              confirmedQuery.refetch(),
              rejectedQuery.refetch(),
            ]);
            Alert.alert("Success", "Booking confirmed");
          } catch (error) {
            Alert.alert("Error", "Failed to confirm booking");
          } finally {
            setActioningBookingId(null);
            setActioningType(null);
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
          setActioningBookingId(bookingId);
          setActioningType("reject");
          try {
            await rejectBooking({
              bookingId,
              action: "reject",
            }).unwrap();
            await Promise.all([
              pendingQuery.refetch(),
              confirmedQuery.refetch(),
              rejectedQuery.refetch(),
            ]);
            Alert.alert("Success", "Booking rejected");
          } catch (error) {
            Alert.alert("Error", "Failed to reject booking");
          } finally {
            setActioningBookingId(null);
            setActioningType(null);
          }
        },
        style: "destructive",
      },
    ]);
  };

  const getStatusColor = (status: string) => {
    switch (normalizeBookingStatus(status)) {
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
      {(() => {
        const bookingStatus = normalizeBookingStatus(booking.status);
        const tenantName = booking.tenantName ?? "Unknown tenant";
        const tenantEmail = booking.tenantEmail ?? "No email provided";
        const tenantPhone = booking.tenantPhone ?? "No phone provided";
        const specialRequests = booking.specialRequests ?? null;
        const estimatedRent = booking.estimatedRent ?? 0;
        const serviceFee = booking.serviceFee ?? 0;
        const totalPrice = booking.totalPrice ?? 0;

        return (
          <>
            {/* Status Badge */}
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: getStatusColor(bookingStatus) },
              ]}
            >
              <Text style={styles.statusText}>
                {bookingStatus.charAt(0).toUpperCase() + bookingStatus.slice(1)}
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
                    {tenantName
                      .split(" ")
                      .map((n: string) => n[0])
                      .join("")}
                  </Text>
                </View>
                <View style={styles.tenantDetails}>
                  <Text style={[styles.tenantName, dynamicStyles.headerText]}>
                    {tenantName}
                  </Text>
                  <View style={styles.contactRow}>
                    <MaterialIcons
                      name="email"
                      size={14}
                      color={theme.textSecondary}
                    />
                    <Text
                      style={[styles.contactText, dynamicStyles.subtitleText]}
                    >
                      {tenantEmail}
                    </Text>
                  </View>
                  <View style={styles.contactRow}>
                    <MaterialIcons
                      name="phone"
                      size={14}
                      color={theme.textSecondary}
                    />
                    <Text
                      style={[styles.contactText, dynamicStyles.subtitleText]}
                    >
                      {tenantPhone}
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
                  <Text
                    style={[styles.detailLabel, dynamicStyles.subtitleText]}
                  >
                    Move-in Date
                  </Text>
                  <Text style={[styles.detailValue, dynamicStyles.headerText]}>
                    {new Date(booking.moveInDate).toLocaleDateString()}
                  </Text>
                </View>
                <View style={styles.detailItem}>
                  <Text
                    style={[styles.detailLabel, dynamicStyles.subtitleText]}
                  >
                    Duration
                  </Text>
                  <Text style={[styles.detailValue, dynamicStyles.headerText]}>
                    12 months
                  </Text>
                </View>
              </View>

              {specialRequests && (
                <View style={styles.requestsContainer}>
                  <Text
                    style={[styles.requestsLabel, dynamicStyles.subtitleText]}
                  >
                    Special Requests
                  </Text>
                  <Text style={[styles.requestsText, dynamicStyles.headerText]}>
                    {specialRequests}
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
                  ₦{estimatedRent.toLocaleString()}
                </Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.priceRow}>
                <Text style={[styles.priceLabel, dynamicStyles.subtitleText]}>
                  Service Fee
                </Text>
                <Text style={[styles.priceValue, dynamicStyles.headerText]}>
                  ₦{serviceFee.toLocaleString()}
                </Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.priceRow}>
                <Text style={[styles.priceLabel, dynamicStyles.headerText]}>
                  Total
                </Text>
                <Text style={[styles.totalPrice, { color: theme.accent }]}>
                  ₦{totalPrice.toLocaleString()}
                </Text>
              </View>
            </View>

            {/* Action Buttons */}
            {bookingStatus === "pending" && (
              <View style={styles.actionButtons}>
                <TouchableOpacity
                  style={[styles.rejectButton]}
                  onPress={() => handleRejectBooking(booking.id)}
                  disabled={actioningBookingId === booking.id}
                  activeOpacity={0.8}
                >
                  {actioningBookingId === booking.id &&
                  actioningType === "reject" ? (
                    <ActivityIndicator size="small" color="#F44336" />
                  ) : (
                    <>
                      <MaterialIcons name="close" size={18} color="#F44336" />
                      <Text style={styles.rejectButtonText}>Reject</Text>
                    </>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.confirmButton, dynamicStyles.button]}
                  onPress={() => handleConfirmBooking(booking.id)}
                  disabled={actioningBookingId === booking.id}
                  activeOpacity={0.8}
                >
                  {actioningBookingId === booking.id &&
                  actioningType === "confirm" ? (
                    <ActivityIndicator
                      size="small"
                      color={dynamicStyles.buttonText.color}
                    />
                  ) : (
                    <>
                      <MaterialIcons
                        name="check"
                        size={18}
                        color={dynamicStyles.buttonText.color}
                      />
                      <Text
                        style={[
                          styles.confirmButtonText,
                          dynamicStyles.buttonText,
                        ]}
                      >
                        Confirm
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}

            {bookingStatus === "confirmed" && (
              <View style={styles.confirmedBadgeContainer}>
                <MaterialIcons name="check-circle" size={20} color="#4CAF50" />
                <Text style={{ color: "#4CAF50", fontFamily: "Atkinson-Bold" }}>
                  Booking Confirmed
                </Text>
              </View>
            )}

            {bookingStatus === "rejected" && (
              <View style={styles.rejectedBadgeContainer}>
                <MaterialIcons name="cancel" size={20} color="#F44336" />
                <Text style={{ color: "#F44336", fontFamily: "Atkinson-Bold" }}>
                  Booking Rejected
                </Text>
              </View>
            )}
          </>
        );
      })()}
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
        {isTabLoading && (
          <View style={styles.tabsLoadingContainer}>
            <ActivityIndicator size="small" color={theme.primary} />
            <Text style={[styles.tabsLoadingText, dynamicStyles.subtitleText]}>
              Loading {activeTab} bookings
            </Text>
          </View>
        )}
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
              <View style={styles.tabLabelRow}>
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
                <View style={styles.tabCountBadge}>
                  <Text style={styles.tabCountText}>
                    {tab === "pending"
                      ? pendingCount
                      : tab === "confirmed"
                        ? confirmedCount
                        : rejectedCount}
                  </Text>
                </View>
                {/* per-tab loader */}
                {(tab === "pending" && pendingLoading) ||
                (tab === "confirmed" && confirmedLoading) ||
                (tab === "rejected" && rejectedLoading) ? (
                  <ActivityIndicator
                    size="small"
                    color={theme.primary}
                    style={styles.tabLoader}
                  />
                ) : activeTab === tab && isTabLoading ? (
                  <ActivityIndicator
                    size="small"
                    color={theme.primary}
                    style={styles.tabLoader}
                  />
                ) : null}
              </View>
            </TouchableOpacity>
          ),
        )}
      </View>

      {/* Bookings List */}
      {isTabLoading && filteredBookings.length === 0 ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : filteredBookings.length === 0 ? (
        renderEmptyState()
      ) : (
        <FlatList
          data={filteredBookings}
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
  tabsLoadingContainer: {
    position: "absolute",
    right: 12,
    top: 0,
    bottom: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    zIndex: 1,
  },
  tabsLoadingText: {
    fontSize: 11,
    fontFamily: "Atkinson-Bold",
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
  tabLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  tabLoader: {
    marginLeft: 6,
  },
  tabCountBadge: {
    minWidth: 26,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#E0E0E0",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 6,
    paddingHorizontal: 6,
  },
  tabCountText: {
    fontSize: 12,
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
    marginTop: 16,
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
