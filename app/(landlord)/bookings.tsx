import {
  useConfirmBookingMutation,
  useGetLandlordBookingsQuery,
  useGetLandlordStatsQuery,
  useRejectBookingMutation,
} from "@/api/landlords.api";
import { Badge, EmptyState } from "@/components/ui";
import { radius, shadows, typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { useAppSelector } from "@/store/hooks";
import { formatCurrency } from "@/utils/formatters";
import { MaterialIcons } from "@expo/vector-icons";
import { skipToken } from "@reduxjs/toolkit/query";
import { useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  Modal,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type BookingStatus = "pending" | "confirmed" | "rejected";

const normalizeBookingStatus = (status: string) =>
  String(status).toLowerCase() as BookingStatus;

const REJECTION_REASONS = [
  "Room already rented out offline",
  "Requested move-in date unavailable",
  "Lodge currently undergoing maintenance",
  "Pricing or session terms mismatch",
  "Other reason",
];

export default function BookingsScreen() {
  const { theme, isDark } = useTheme();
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

  // Reject Modal state
  const [rejectModalVisible, setRejectModalVisible] = useState(false);
  const [selectedRejectBookingId, setSelectedRejectBookingId] = useState<string | null>(null);
  const [selectedRejectReason, setSelectedRejectReason] = useState<string>(REJECTION_REASONS[0]);
  const [customRejectNote, setCustomRejectNote] = useState("");

  const isSessionRestored = useAppSelector(
    (state) => state.auth.isSessionRestored,
  );
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const canFetch = Boolean(isSessionRestored && isAuthenticated && accessToken);

  const pendingQuery = useGetLandlordBookingsQuery(
    canFetch ? { status: "PENDING", page: 1, pageSize: 20 } : skipToken,
  );
  const confirmedQuery = useGetLandlordBookingsQuery(
    canFetch ? { status: "CONFIRMED", page: 1, pageSize: 20 } : skipToken,
  );
  const rejectedQuery = useGetLandlordBookingsQuery(
    canFetch ? { status: "REJECTED", page: 1, pageSize: 20 } : skipToken,
  );

  const statusQueries: Record<BookingStatus, any> = {
    pending: pendingQuery,
    confirmed: confirmedQuery,
    rejected: rejectedQuery,
  };

  const activeQuery = statusQueries[activeTab];
  const bookingsData = activeQuery?.data;
  const isLoading = activeQuery?.isLoading;
  const [confirmBooking] = useConfirmBookingMutation();
  const [rejectBooking] = useRejectBookingMutation();

  const bookings = bookingsData?.items || [];
  const isTabLoading = isLoading || refreshing;

  const { data: stats } = useGetLandlordStatsQuery(
    canFetch ? undefined : skipToken,
  );
  const pendingCount = stats?.pendingConfirmations ?? 0;
  const confirmedCount = stats?.confirmedBookings ?? 0;

  const filteredBookings = bookings.filter(
    (booking: any) => normalizeBookingStatus(booking.status) === activeTab,
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([
      pendingQuery.refetch(),
      confirmedQuery.refetch(),
      rejectedQuery.refetch(),
    ]);
    setRefreshing(false);
  };

  const handleWhatsAppStudent = (phone?: string, name?: string) => {
    if (!phone) {
      Alert.alert("No phone", "Student's phone number is unavailable.");
      return;
    }
    let cleanPhone = phone.replace(/[^0-9]/g, "");
    if (cleanPhone.startsWith("0")) {
      cleanPhone = "234" + cleanPhone.slice(1);
    } else if (!cleanPhone.startsWith("234") && cleanPhone.length === 10) {
      cleanPhone = "234" + cleanPhone;
    }
    const msg = encodeURIComponent(
      `Hello ${name || "there"}, I received your booking request on Kampus. I'd like to discuss your move-in / schedule an inspection walkthrough.`,
    );
    Linking.openURL(`https://wa.me/${cleanPhone}?text=${msg}`);
  };

  const handleCallStudent = (phone?: string) => {
    if (!phone) {
      Alert.alert("No phone", "Student's phone number is unavailable.");
      return;
    }
    const cleanPhone = phone.replace(/[^0-9+]/g, "");
    Linking.openURL(`tel:${cleanPhone}`);
  };

  const handleConfirmBooking = (bookingId: string) => {
    Alert.alert(
      "Confirm Student Booking",
      "Confirming this booking locks the student reservation. Rent funds are protected in Kampus Escrow and released after physical move-in.",
      [
        { text: "Cancel", onPress: () => {}, style: "cancel" },
        {
          text: "Confirm Booking",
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
              Alert.alert(
                "Booking Confirmed",
                "The student has been notified. Rent will be disbursed to your account following physical inspection and move-in.",
              );
            } catch {
              Alert.alert("Error", "Failed to confirm booking.");
            } finally {
              setActioningBookingId(null);
              setActioningType(null);
            }
          },
          style: "default",
        },
      ],
    );
  };

  const openRejectModal = (bookingId: string) => {
    setSelectedRejectBookingId(bookingId);
    setSelectedRejectReason(REJECTION_REASONS[0]);
    setCustomRejectNote("");
    setRejectModalVisible(true);
  };

  const handleExecuteReject = async () => {
    if (!selectedRejectBookingId) return;

    const finalReason =
      selectedRejectReason === "Other reason" && customRejectNote.trim()
        ? customRejectNote.trim()
        : selectedRejectReason;

    setRejectModalVisible(false);
    setActioningBookingId(selectedRejectBookingId);
    setActioningType("reject");

    try {
      await rejectBooking({
        bookingId: selectedRejectBookingId,
        action: "reject",
        message: finalReason,
      }).unwrap();

      await Promise.all([
        pendingQuery.refetch(),
        confirmedQuery.refetch(),
        rejectedQuery.refetch(),
      ]);
      Alert.alert("Booking Rejected", "The student has been respectfully notified.");
    } catch {
      Alert.alert("Error", "Failed to reject booking.");
    } finally {
      setActioningBookingId(null);
      setActioningType(null);
      setSelectedRejectBookingId(null);
    }
  };

  const getStatusBadgeVariant = (
    status: string,
  ): "emerald" | "warning" | "error" | "neutral" => {
    switch (normalizeBookingStatus(status)) {
      case "pending":
        return "warning";
      case "confirmed":
        return "emerald";
      case "rejected":
        return "error";
      default:
        return "neutral";
    }
  };

  const renderBookingCard = ({ item: booking }: any) => {
    const bookingStatus = normalizeBookingStatus(booking.status);
    const tenantName = booking.tenantName ?? "Student";
    const tenantEmail = booking.tenantEmail ?? "N/A";
    const tenantPhone = booking.tenantPhone ?? "N/A";
    const specialRequests = booking.specialRequests ?? null;
    const estimatedRent = booking.estimatedRent ?? 0;
    const serviceFee = booking.serviceFee ?? 0;
    const totalPrice = booking.totalPrice ?? estimatedRent + serviceFee;

    return (
      <View
        style={[
          styles.bookingCard,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
          },
          shadows.subtle,
        ]}
      >
        {/* Status Header */}
        <View style={styles.cardHeaderRow}>
          <View style={styles.cardIdBlock}>
            <Text style={[styles.bookingIdLabel, { color: theme.textSecondary }]}>
              Booking Ref: #{String(booking.id).slice(-6).toUpperCase()}
            </Text>
          </View>
          <Badge
            label={bookingStatus.charAt(0).toUpperCase() + bookingStatus.slice(1)}
            variant={getStatusBadgeVariant(bookingStatus)}
            size="sm"
          />
        </View>

        {/* Tenant Information Section */}
        <View style={[styles.tenantSection, { borderBottomColor: theme.border }]}>
          <View style={styles.tenantRow}>
            <View
              style={[
                styles.tenantAvatarContainer,
                { backgroundColor: theme.primaryLight },
              ]}
            >
              <Text style={[styles.tenantAvatarText, { color: theme.primary }]}>
                {tenantName
                  .split(" ")
                  .map((n: string) => n[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </Text>
            </View>

            <View style={styles.tenantDetails}>
              <Text
                style={[
                  styles.tenantName,
                  { color: theme.text, fontFamily: typography.fonts.bold },
                ]}
              >
                {tenantName}
              </Text>
              <Text
                style={[
                  styles.tenantSubtext,
                  { color: theme.textSecondary, fontFamily: typography.fonts.regular },
                ]}
              >
                {tenantPhone} • {tenantEmail}
              </Text>
            </View>
          </View>

          {/* 1-Tap Action buttons: WhatsApp & Call */}
          <View style={styles.contactButtonsRow}>
            <TouchableOpacity
              style={[
                styles.contactIconBtn,
                { backgroundColor: isDark ? "#172E22" : "#E8F5EF", borderColor: theme.border },
              ]}
              onPress={() => handleWhatsAppStudent(tenantPhone, tenantName)}
              activeOpacity={0.8}
            >
              <MaterialIcons name="chat" size={16} color="#25D366" />
              <Text style={[styles.contactIconBtnText, { color: theme.text }]}>
                WhatsApp Student
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.contactIconBtn,
                { backgroundColor: theme.surfaceVariant, borderColor: theme.border },
              ]}
              onPress={() => handleCallStudent(tenantPhone)}
              activeOpacity={0.8}
            >
              <MaterialIcons name="phone" size={16} color={theme.primary} />
              <Text style={[styles.contactIconBtnText, { color: theme.text }]}>
                Direct Call
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Booking Details & Move-in */}
        <View style={[styles.bookingDetailsBlock, { borderBottomColor: theme.border }]}>
          <View style={styles.detailGridRow}>
            <View style={styles.detailCol}>
              <Text style={[styles.detailLabel, { color: theme.textSecondary }]}>
                Move-in Target
              </Text>
              <Text
                style={[
                  styles.detailValue,
                  { color: theme.text, fontFamily: typography.fonts.bold },
                ]}
              >
                {booking.moveInDate
                  ? new Date(booking.moveInDate).toLocaleDateString("en-NG", {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })
                  : "Immediate"}
              </Text>
            </View>

            <View style={styles.detailCol}>
              <Text style={[styles.detailLabel, { color: theme.textSecondary }]}>
                Duration
              </Text>
              <Text
                style={[
                  styles.detailValue,
                  { color: theme.text, fontFamily: typography.fonts.bold },
                ]}
              >
                1 Academic Session
              </Text>
            </View>
          </View>

          {specialRequests ? (
            <View style={[styles.requestsBox, { backgroundColor: theme.surfaceVariant }]}>
              <Text style={[styles.requestsLabel, { color: theme.textSecondary }]}>
                Student Note:
              </Text>
              <Text style={[styles.requestsText, { color: theme.text }]}>
                "{specialRequests}"
              </Text>
            </View>
          ) : null}
        </View>

        {/* Financial Breakdown Table */}
        <View style={[styles.priceBox, { backgroundColor: theme.surfaceVariant }]}>
          <View style={styles.priceRow}>
            <Text style={[styles.priceLabel, { color: theme.textSecondary }]}>
              Base Rent
            </Text>
            <Text style={[styles.priceValue, { color: theme.text }]}>
              {formatCurrency(estimatedRent)}
            </Text>
          </View>

          <View style={styles.priceRow}>
            <Text style={[styles.priceLabel, { color: theme.textSecondary }]}>
              Kampus Escrow Protection
            </Text>
            <Text style={[styles.priceValue, { color: "#16A34A" }]}>
              Included
            </Text>
          </View>

          <View style={[styles.totalPriceRow, { borderTopColor: theme.border }]}>
            <Text
              style={[
                styles.totalPriceLabel,
                { color: theme.text, fontFamily: typography.fonts.bold },
              ]}
            >
              Total Payable to Landlord
            </Text>
            <Text
              style={[
                styles.totalPriceValue,
                { color: theme.primary, fontFamily: typography.fonts.extraBold },
              ]}
            >
              {formatCurrency(estimatedRent)}
            </Text>
          </View>
        </View>

        {/* Action Buttons for Pending */}
        {bookingStatus === "pending" && (
          <View style={styles.cardActionsRow}>
            <TouchableOpacity
              style={[
                styles.actionBtn,
                styles.rejectBtn,
                {
                  backgroundColor: isDark ? "#381E1E" : "#FDE8E8",
                  borderColor: isDark ? "#522525" : "#FCD0D0",
                },
              ]}
              onPress={() => openRejectModal(booking.id)}
              disabled={actioningBookingId === booking.id}
              activeOpacity={0.8}
            >
              <MaterialIcons name="close" size={18} color={theme.error} />
              <Text style={[styles.rejectBtnText, { color: theme.error }]}>
                Decline
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.actionBtn,
                styles.confirmBtn,
                { backgroundColor: theme.primary },
              ]}
              onPress={() => handleConfirmBooking(booking.id)}
              disabled={actioningBookingId === booking.id}
              activeOpacity={0.8}
            >
              {actioningBookingId === booking.id &&
              actioningType === "confirm" ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <MaterialIcons name="check" size={18} color="#fff" />
                  <Text style={styles.confirmBtnText}>Accept Booking</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* Escrow Status for Confirmed */}
        {bookingStatus === "confirmed" && (
          <View style={[styles.escrowNoticeRow, { borderTopColor: theme.border }]}>
            <MaterialIcons name="verified-user" size={18} color="#16A34A" />
            <Text style={[styles.escrowNoticeText, { color: isDark ? "#6EE7B7" : "#14532D" }]}>
              Rent locked in Kampus Escrow • Disbursed 24h after room inspection.
            </Text>
          </View>
        )}
      </View>
    );
  };

  const renderTabs = () => (
    <View style={styles.tabsWrapper}>
      <View
        style={[
          styles.segmentedTrack,
          {
            backgroundColor: isDark ? theme.surfaceVariant : "#EFECE6",
          },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.segmentedTab,
            activeTab === "pending" && [
              styles.activeSegmentedTab,
              { backgroundColor: theme.surface },
              shadows.subtle,
            ],
          ]}
          onPress={() => setActiveTab("pending")}
          activeOpacity={0.8}
        >
          <Text
            style={[
              styles.tabText,
              {
                color:
                  activeTab === "pending" ? theme.text : theme.textSecondary,
                fontFamily:
                  activeTab === "pending"
                    ? typography.fonts.bold
                    : typography.fonts.medium,
              },
            ]}
          >
            Pending
          </Text>
          {pendingCount > 0 && (
            <View
              style={[
                styles.tabBadge,
                { backgroundColor: theme.accent || "#D49E35" },
              ]}
            >
              <Text style={styles.tabBadgeText}>{pendingCount}</Text>
            </View>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.segmentedTab,
            activeTab === "confirmed" && [
              styles.activeSegmentedTab,
              { backgroundColor: theme.surface },
              shadows.subtle,
            ],
          ]}
          onPress={() => setActiveTab("confirmed")}
          activeOpacity={0.8}
        >
          <Text
            style={[
              styles.tabText,
              {
                color:
                  activeTab === "confirmed" ? theme.text : theme.textSecondary,
                fontFamily:
                  activeTab === "confirmed"
                    ? typography.fonts.bold
                    : typography.fonts.medium,
              },
            ]}
          >
            Confirmed
          </Text>
          {confirmedCount > 0 && (
            <View
              style={[
                styles.tabBadge,
                { backgroundColor: "#16A34A" },
              ]}
            >
              <Text style={styles.tabBadgeText}>{confirmedCount}</Text>
            </View>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.segmentedTab,
            activeTab === "rejected" && [
              styles.activeSegmentedTab,
              { backgroundColor: theme.surface },
              shadows.subtle,
            ],
          ]}
          onPress={() => setActiveTab("rejected")}
          activeOpacity={0.8}
        >
          <Text
            style={[
              styles.tabText,
              {
                color:
                  activeTab === "rejected" ? theme.text : theme.textSecondary,
                fontFamily:
                  activeTab === "rejected"
                    ? typography.fonts.bold
                    : typography.fonts.medium,
              },
            ]}
          >
            Declined
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
      edges={["top"]}
    >
      {/* Header */}
      <View
        style={[
          styles.screenHeader,
          {
            backgroundColor: theme.surface,
            borderBottomColor: theme.border,
          },
        ]}
      >
        <Text
          style={[
            styles.screenTitle,
            { color: theme.text, fontFamily: typography.fonts.bold },
          ]}
        >
          Student Bookings
        </Text>
        <Text
          style={[
            styles.screenSubtitle,
            { color: theme.textSecondary, fontFamily: typography.fonts.regular },
          ]}
        >
          Review reservations, contact students, and verify move-in dates
        </Text>
      </View>

      {/* Tabs */}
      {renderTabs()}

      {/* Content */}
      {isTabLoading && filteredBookings.length === 0 ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={[styles.loadingText, { color: theme.textSecondary }]}>
            Loading {activeTab} bookings...
          </Text>
        </View>
      ) : filteredBookings.length === 0 ? (
        <View style={styles.emptyContainer}>
          <EmptyState
            icon="event-available"
            title={`No ${activeTab} bookings`}
            description={
              activeTab === "pending"
                ? "You have no pending student reservations. New booking inquiries will appear here."
                : `You currently have no ${activeTab} student bookings.`
            }
          />
        </View>
      ) : (
        <FlatList
          data={filteredBookings}
          renderItem={renderBookingCard}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={theme.primary}
            />
          }
        />
      )}

      {/* Rejection Modal with Preset Reasons */}
      <Modal
        visible={rejectModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setRejectModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.surface }]}>
            <View style={styles.modalHeaderRow}>
              <MaterialIcons name="cancel" size={24} color={theme.error} />
              <Text
                style={[
                  styles.modalTitle,
                  { color: theme.text, fontFamily: typography.fonts.bold },
                ]}
              >
                Decline Booking Request
              </Text>
            </View>

            <Text
              style={[
                styles.modalSubtitle,
                { color: theme.textSecondary, fontFamily: typography.fonts.regular },
              ]}
            >
              Please select a reason. The student will be politely notified so they can explore other lodges.
            </Text>

            <View style={styles.reasonsList}>
              {REJECTION_REASONS.map((reason) => (
                <TouchableOpacity
                  key={reason}
                  style={[
                    styles.reasonOption,
                    {
                      backgroundColor:
                        selectedRejectReason === reason
                          ? isDark
                            ? "#172E22"
                            : "#E8F5EF"
                          : theme.surfaceVariant,
                      borderColor:
                        selectedRejectReason === reason
                          ? theme.primary
                          : theme.border,
                    },
                  ]}
                  onPress={() => setSelectedRejectReason(reason)}
                >
                  <MaterialIcons
                    name={
                      selectedRejectReason === reason
                        ? "radio-button-checked"
                        : "radio-button-unchecked"
                    }
                    size={18}
                    color={
                      selectedRejectReason === reason
                        ? theme.primary
                        : theme.textSecondary
                    }
                  />
                  <Text
                    style={[
                      styles.reasonOptionText,
                      {
                        color: theme.text,
                        fontFamily:
                          selectedRejectReason === reason
                            ? typography.fonts.bold
                            : typography.fonts.regular,
                      },
                    ]}
                  >
                    {reason}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {selectedRejectReason === "Other reason" && (
              <TextInput
                value={customRejectNote}
                onChangeText={setCustomRejectNote}
                placeholder="Explain reason to the student..."
                placeholderTextColor={theme.textTertiary}
                style={[
                  styles.customNoteInput,
                  {
                    backgroundColor: theme.surfaceVariant,
                    borderColor: theme.border,
                    color: theme.text,
                  },
                ]}
                multiline
                numberOfLines={2}
              />
            )}

            <View style={styles.modalActionsRow}>
              <TouchableOpacity
                style={[styles.modalCancelBtn, { borderColor: theme.border }]}
                onPress={() => setRejectModalVisible(false)}
              >
                <Text style={[styles.modalCancelBtnText, { color: theme.text }]}>
                  Keep Request
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalConfirmRejectBtn, { backgroundColor: theme.error }]}
                onPress={handleExecuteReject}
              >
                <Text style={styles.modalConfirmRejectBtnText}>
                  Decline Booking
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  screenHeader: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  screenTitle: {
    fontSize: 22,
  },
  screenSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  tabsWrapper: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  segmentedTrack: {
    flexDirection: "row",
    padding: 4,
    borderRadius: radius.pill,
  },
  segmentedTab: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 9,
    borderRadius: radius.pill,
    gap: 6,
  },
  activeSegmentedTab: {
    shadowColor: "#0D241B",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  tabText: {
    fontSize: 13,
  },
  tabBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  tabBadgeText: {
    color: "#fff",
    fontSize: 10,
    fontFamily: typography.fonts.bold,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  listContent: {
    padding: 16,
    paddingBottom: 40,
  },

  // Booking Card
  bookingCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
  },
  cardHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  cardIdBlock: {},
  bookingIdLabel: {
    fontSize: 12,
    fontFamily: typography.fonts.semiBold,
  },

  // Tenant Section
  tenantSection: {
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  tenantRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  tenantAvatarContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  tenantAvatarText: {
    fontSize: 15,
    fontFamily: typography.fonts.bold,
  },
  tenantDetails: {
    flex: 1,
  },
  tenantName: {
    fontSize: 15,
  },
  tenantSubtext: {
    fontSize: 12,
    marginTop: 2,
  },
  contactButtonsRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
  },
  contactIconBtn: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 8,
    borderRadius: radius.sm,
    borderWidth: 1,
    gap: 6,
  },
  contactIconBtnText: {
    fontSize: 12,
    fontFamily: typography.fonts.semiBold,
  },

  // Booking Details Block
  bookingDetailsBlock: {
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  detailGridRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  detailCol: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 11,
    fontFamily: typography.fonts.regular,
  },
  detailValue: {
    fontSize: 13,
    marginTop: 2,
  },
  requestsBox: {
    marginTop: 10,
    padding: 10,
    borderRadius: radius.sm,
  },
  requestsLabel: {
    fontSize: 11,
    fontFamily: typography.fonts.bold,
  },
  requestsText: {
    fontSize: 12,
    fontFamily: typography.fonts.regular,
    marginTop: 2,
    fontStyle: "italic",
  },

  // Financial Price Box
  priceBox: {
    padding: 12,
    borderRadius: radius.md,
    marginTop: 12,
    marginBottom: 14,
  },
  priceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  priceLabel: {
    fontSize: 12,
    fontFamily: typography.fonts.regular,
  },
  priceValue: {
    fontSize: 13,
    fontFamily: typography.fonts.bold,
  },
  totalPriceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 8,
    marginTop: 4,
    borderTopWidth: 1,
  },
  totalPriceLabel: {
    fontSize: 13,
  },
  totalPriceValue: {
    fontSize: 15,
  },

  // Card Actions
  cardActionsRow: {
    flexDirection: "row",
    gap: 12,
  },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: radius.md,
    gap: 6,
  },
  rejectBtn: {
    borderWidth: 1,
  },
  rejectBtnText: {
    fontSize: 13,
    fontFamily: typography.fonts.bold,
  },
  confirmBtn: {},
  confirmBtnText: {
    color: "#fff",
    fontSize: 13,
    fontFamily: typography.fonts.bold,
  },
  escrowNoticeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  escrowNoticeText: {
    fontSize: 12,
    fontFamily: typography.fonts.medium,
    flex: 1,
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    borderRadius: radius.lg,
    padding: 20,
  },
  modalHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 8,
  },
  modalTitle: {
    fontSize: 17,
  },
  modalSubtitle: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 16,
  },
  reasonsList: {
    gap: 8,
    marginBottom: 14,
  },
  reasonOption: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: 10,
  },
  reasonOptionText: {
    fontSize: 13,
    flex: 1,
  },
  customNoteInput: {
    borderRadius: radius.sm,
    borderWidth: 1,
    padding: 10,
    fontSize: 13,
    marginBottom: 16,
  },
  modalActionsRow: {
    flexDirection: "row",
    gap: 10,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: "center",
  },
  modalCancelBtnText: {
    fontSize: 13,
    fontFamily: typography.fonts.semiBold,
  },
  modalConfirmRejectBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: radius.md,
    alignItems: "center",
  },
  modalConfirmRejectBtnText: {
    color: "#fff",
    fontSize: 13,
    fontFamily: typography.fonts.bold,
  },
});
