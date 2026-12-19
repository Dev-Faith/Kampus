import { bookingErrorMessage, bookingStatusLabel, canAcceptBooking } from "@/utils/booking-state";
import {
  useConfirmBookingMutation,
  useGetLandlordBookingsQuery,
  useGetLandlordBookingQuery,
  useGetLandlordStatsQuery,
  useGetMyPropertiesQuery,
  useRejectBookingMutation,
  useVerifyInspectionCodeMutation,
} from "@/api/landlords.api";
import { EscrowExplainerModal } from "@/components";
import { Badge, EmptyState } from "@/components/ui";
import { radius, shadows, typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { useAppSelector } from "@/store/hooks";
import { formatCurrency } from "@/utils/formatters";
import { MaterialIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import Toast from "react-native-toast-message";
import { skipToken } from "@reduxjs/toolkit/query";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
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
  const params = useLocalSearchParams<{ status?: string; bookingId?: string }>();
  const router = useRouter();
  const requestedBookingId = params.bookingId;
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
  const [confirmModalVisible, setConfirmModalVisible] = useState(false);
  const [selectedConfirmBooking, setSelectedConfirmBooking] = useState<any>(null);

  // Reject Modal state
  const [rejectModalVisible, setRejectModalVisible] = useState(false);
  const [selectedRejectBookingId, setSelectedRejectBookingId] = useState<string | null>(null);
  const [selectedRejectReason, setSelectedRejectReason] = useState<string>(REJECTION_REASONS[0]);
  const [customRejectNote, setCustomRejectNote] = useState("");

  // Verify Inspection Code Modal state
  const [verifyModalVisible, setVerifyModalVisible] = useState(false);
  const [selectedVerifyBooking, setSelectedVerifyBooking] = useState<any>(null);
  const [inputInspectionCode, setInputInspectionCode] = useState("");
  const [showEscrowExplainer, setShowEscrowExplainer] = useState(false);

  const isSessionRestored = useAppSelector(
    (state) => state.auth.isSessionRestored,
  );
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const canFetch = Boolean(isSessionRestored && isAuthenticated && accessToken);
  const { data: landlordProperties } = useGetMyPropertiesQuery(
    canFetch ? { page: 1, pageSize: 50 } : skipToken,
  );
  const propertyById = useMemo(
    () => new Map((landlordProperties?.items ?? []).map((property: any) => [property.id, property])),
    [landlordProperties?.items],
  );
  const requestedBooking = useGetLandlordBookingQuery(
    canFetch && requestedBookingId ? requestedBookingId : skipToken,
    { refetchOnMountOrArgChange: true },
  );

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
  const [verifyInspectionCode, { isLoading: isVerifyingInspection }] =
    useVerifyInspectionCodeMutation();

  const bookings = bookingsData?.items || [];
  const isTabLoading = (requestedBookingId ? requestedBooking.isFetching : isLoading) || refreshing;

  const { data: stats, refetch: refetchStats } = useGetLandlordStatsQuery(
    canFetch ? undefined : skipToken,
  );
  const pendingCount = pendingQuery.data?.pagination.total ?? 0;
  const confirmedCount = stats?.confirmedBookings ?? 0;

  const filteredBookings = requestedBookingId ? (requestedBooking.currentData ? [requestedBooking.currentData] : []) : bookings.filter(
    (booking: any) => normalizeBookingStatus(booking.status) === activeTab,
  );
  const refetchPending = pendingQuery.refetch;
  const refetchConfirmed = confirmedQuery.refetch;
  const refetchRejected = rejectedQuery.refetch;
  const refetchRequested = requestedBooking.refetch;

  useFocusEffect(React.useCallback(() => {
    if (canFetch) {
      void refetchPending();
      void refetchConfirmed();
      void refetchRejected();
      void refetchStats();
      if (requestedBookingId) void refetchRequested();
    }
  }, [canFetch, refetchPending, refetchConfirmed, refetchRejected, refetchStats, requestedBookingId, refetchRequested]));

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([
      pendingQuery.refetch(),
      confirmedQuery.refetch(),
      rejectedQuery.refetch(),
      refetchStats(),
      ...(requestedBookingId ? [requestedBooking.refetch()] : []),
    ]);
    setRefreshing(false);
  };

  const handleWhatsAppStudent = (phone?: string, name?: string) => {
    if (!phone) {
      Toast.show({ type: "error", text1: "No phone number", text2: "This student's phone number is unavailable." });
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
      Toast.show({ type: "error", text1: "No phone number", text2: "This student's phone number is unavailable." });
      return;
    }
    const cleanPhone = phone.replace(/[^0-9+]/g, "");
    Linking.openURL(`tel:${cleanPhone}`);
  };

  const handleConfirmBooking = (booking: any) => {
    setSelectedConfirmBooking(booking);
    setConfirmModalVisible(true);
  };

  const executeConfirmBooking = async () => {
    const bookingId = selectedConfirmBooking?.id;
    if (!bookingId || actioningBookingId) return;
    setActioningBookingId(bookingId);
    setActioningType("confirm");
    let wasConfirmed = false;
    try {
      await confirmBooking({ bookingId, action: "confirm" }).unwrap();
      wasConfirmed = true;
      setConfirmModalVisible(false);
      await Promise.all([
        pendingQuery.refetch(),
        confirmedQuery.refetch(),
        rejectedQuery.refetch(),
      ]);
      Toast.show({ type: "success", text1: "Booking confirmed", text2: "Arrange the inspection and key handover with the student." });
    } catch (error) {
      Toast.show({ type: "error", text1: "Booking not accepted", text2: bookingErrorMessage(error, "Refresh to check the booking's latest status.") });
    } finally {
      setActioningBookingId(null);
      setActioningType(null);
      if (wasConfirmed) setSelectedConfirmBooking(null);
    }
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
      Toast.show({ type: "success", text1: "Request declined", text2: "The student has been notified." });
    } catch {
      Toast.show({ type: "error", text1: "Could not decline request", text2: "Refresh the booking and try again." });
    } finally {
      setActioningBookingId(null);
      setActioningType(null);
      setSelectedRejectBookingId(null);
    }
  };

  const openVerifyModal = (booking: any) => {
    setSelectedVerifyBooking(booking);
    setInputInspectionCode("");
    setVerifyModalVisible(true);
  };

  const handleExecuteVerifyCode = async () => {
    if (!selectedVerifyBooking?.id) return;
    const code = inputInspectionCode.trim().toUpperCase();
    if (!code) {
      Toast.show({ type: "error", text1: "Inspection code required", text2: "Enter the code shared by the student." });
      return;
    }

    try {
      await verifyInspectionCode({
        bookingId: selectedVerifyBooking.id,
        inspectionCode: code,
      }).unwrap();

      setVerifyModalVisible(false);
      setInputInspectionCode("");
      await Promise.all([
        pendingQuery.refetch(),
        confirmedQuery.refetch(),
        rejectedQuery.refetch(),
      ]);
      Toast.show({ type: "success", text1: "Inspection verified", text2: "Payout is pending processing. Verification does not transfer funds." });
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Code not verified",
        text2: err?.data?.message || "The code doesn't match. Confirm it with the student and try again.",
      });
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
    const escrowStatus = String(booking.escrow?.status ?? "").toUpperCase();
    const isDisputed = booking.escrow?.reviewRequired || escrowStatus === "DISPUTED";
    const canAccept = canAcceptBooking(booking);
    const tenantName = booking.tenantName ?? "Student";
    const tenantEmail = booking.tenantEmail ?? "N/A";
    const tenantPhone = booking.tenantPhone ?? "N/A";
    const specialRequests = booking.specialRequests ?? null;
    const estimatedRent = booking.estimatedRent ?? 0;
    const hostPayout = booking.hostPayout;
    const expectedPayout = hostPayout?.payoutAmount ?? estimatedRent;
    const unit = propertyById.get(booking.lodgeId);
    const unitTitle = booking.lodgeTitle ?? booking.lodge?.title ?? unit?.title ?? "Accommodation unit";
    const unitImage = unit?.primaryImage?.url ?? unit?.images?.[0]?.url;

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
          <View style={styles.cardIdentity}>
            {unitImage ? (
              <Image source={{ uri: unitImage }} style={styles.unitContextImage} contentFit="cover" />
            ) : (
              <View style={[styles.unitContextPlaceholder, { backgroundColor: theme.accentLight }]}>
                <MaterialIcons name="apartment" size={19} color={theme.accent} />
              </View>
            )}
            <View style={styles.cardIdentityCopy}>
              <Text style={[styles.unitContextTitle, { color: theme.text }]} numberOfLines={1}>
                {unitTitle}
              </Text>
              <Text style={[styles.bookingIdLabel, { color: theme.textSecondary }]}>
                Booking Ref: #{String(booking.id).slice(-6).toUpperCase()}
              </Text>
            </View>
          </View>
          <Badge
            label={bookingStatusLabel(booking)}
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
                { backgroundColor: theme.accentLight },
              ]}
            >
              <Text style={[styles.tenantAvatarText, { color: theme.accentText }]}>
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
                { backgroundColor: theme.surfaceVariant, borderColor: theme.border },
              ]}
              onPress={() => handleWhatsAppStudent(tenantPhone, tenantName)}
              activeOpacity={0.8}
            >
              <MaterialIcons name="chat" size={16} color="#25D366" />
              <Text style={[styles.contactIconBtnText, { color: theme.text }]}>
                WhatsApp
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
              <MaterialIcons name="phone" size={16} color={theme.accent} />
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
                &ldquo;{specialRequests}&rdquo;
              </Text>
            </View>
          ) : null}
        </View>

        {/* Financial Breakdown Table */}
        <View style={[styles.priceBox, { backgroundColor: theme.surfaceVariant }]}>
          <View style={styles.priceRow}>
            <Text style={[styles.priceLabel, { color: theme.textSecondary }]}>
              Rent amount
            </Text>
            <Text style={[styles.priceValue, { color: theme.text }]}>
              {formatCurrency(estimatedRent)}
            </Text>
          </View>

          {hostPayout && (
            <View style={styles.priceRow}>
              <Text style={[styles.priceLabel, { color: theme.textSecondary }]}>
                Disclosed agent fee
              </Text>
              <Text style={[styles.priceValue, { color: theme.textSecondary }]}>
                {formatCurrency(Math.max(0, hostPayout.grossAmount - estimatedRent))}
              </Text>
            </View>
          )}

          {hostPayout && (
            <View style={styles.priceRow}>
              <Text style={[styles.priceLabel, { color: theme.textSecondary }]}>
                {hostPayout.feePercent > 0
                  ? `Host success fee (${hostPayout.feePercent}%)`
                  : "Host success fee"}
              </Text>
              <Text style={[styles.priceValue, { color: theme.textSecondary }]}>
                {hostPayout.feePercent > 0
                  ? `− ${formatCurrency(hostPayout.hostSuccessFee)}`
                  : "Not applied"}
              </Text>
            </View>
          )}

          <View style={styles.priceRow}>
            <Text style={[styles.priceLabel, { color: theme.textSecondary }]}>
              Payment & Inspection Tracking
            </Text>
            <Text style={[styles.priceValue, { color: theme.success }]}>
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
              Expected host payout
            </Text>
            <Text
              style={[
                styles.totalPriceValue,
                { color: theme.primary, fontFamily: typography.fonts.extraBold },
              ]}
            >
              {formatCurrency(expectedPayout)}
            </Text>
          </View>
          {hostPayout?.estimated && hostPayout.feePercent > 0 && (
            <Text style={[styles.priceLabel, { color: theme.textSecondary, marginTop: 6 }]}>
              The fee is recorded only if the bank transfer succeeds.
            </Text>
          )}
        </View>

        {bookingStatus === "pending" && !canAccept && (
          <View
            style={[
              styles.bookingStateNotice,
              {
                backgroundColor: isDisputed ? theme.errorLight : theme.goldLight,
                borderColor: isDisputed ? theme.error : theme.gold,
              },
            ]}
          >
            <MaterialIcons
              name={isDisputed ? "report-problem" : "schedule"}
              size={17}
              color={isDisputed ? theme.error : theme.accentText}
            />
            <Text
              style={[
                styles.bookingStateNoticeText,
                { color: isDisputed ? theme.error : theme.accentText },
              ]}
            >
              {escrowStatus === "PENDING" || !escrowStatus
                ? "Payment has not been confirmed. Accept this request after payment is verified."
                : "Payment needs review before this reservation can be accepted."}
            </Text>
          </View>
        )}

        {/* Action Buttons for Pending */}
        {bookingStatus === "pending" && (
          <View style={styles.cardActionsRow}>
            <TouchableOpacity
              style={[
                styles.actionBtn,
                styles.rejectBtn,
                {
                  backgroundColor: theme.errorLight,
                  borderColor: theme.error,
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
                { backgroundColor: canAccept ? theme.primary : theme.surfaceVariant },
              ]}
              onPress={() => handleConfirmBooking(booking)}
              disabled={!canAccept || actioningBookingId === booking.id}
              activeOpacity={0.8}
            >
              {actioningBookingId === booking.id &&
              actioningType === "confirm" ? (
                <ActivityIndicator size="small" color={theme.buttonText} />
              ) : (
                <>
                  <MaterialIcons name={canAccept ? "check" : "schedule"} size={18} color={canAccept ? theme.buttonText : theme.textSecondary} />
                  <Text style={[styles.confirmBtnText, { color: canAccept ? theme.buttonText : theme.textSecondary }]}>
                    {canAccept ? "Accept booking" : escrowStatus === "PENDING" || !escrowStatus ? "Awaiting payment" : "Under review"}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* Escrow Status for Confirmed */}
        {bookingStatus === "confirmed" && (
          <View
            style={[
              styles.escrowCardContainer,
              {
                backgroundColor: theme.successLight,
                borderColor: theme.border,
              },
            ]}
          >
            <View style={styles.escrowCardHeader}>
              <View style={styles.escrowBadgeWrap}>
                <MaterialIcons
                  name="verified-user"
                  size={16}
                  color={theme.success}
                />
                <View style={styles.escrowTitleGroup}>
                  <Text
                    style={[
                      styles.escrowCardTitle,
                      { color: theme.success },
                    ]}
                  >
                    {isDisputed ? "Under review"
                      : escrowStatus === "RELEASED" ? "Payout completed"
                      : booking.escrow?.isInspected || booking.isInspected ? "Inspection verified"
                      : "Payment confirmed"}
                  </Text>
                  <Text style={[styles.escrowCardSubtitle, { color: theme.textSecondary }]}>
                    {isDisputed ? "Payout paused"
                      : escrowStatus === "RELEASED" ? "Landlord payment confirmed"
                      : booking.escrow?.isInspected || booking.isInspected ? "Payout pending"
                      : "Inspection pending"}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                onPress={() => setShowEscrowExplainer(true)}
                style={styles.escrowLearnBtn}
                accessibilityRole="button"
                accessibilityLabel="View payment and inspection policy"
              >
                <Text
                  style={[
                    styles.escrowLearnBtnText,
                    { color: theme.accent },
                  ]}
                >
                  Policy
                </Text>
                <MaterialIcons
                  name="help-outline"
                  size={14}
                  color={theme.accent}
                />
              </TouchableOpacity>
            </View>

            {isDisputed ? (
              <View
                style={[
                  styles.escrowDisputeBlock,
                  {
                    backgroundColor: theme.errorLight,
                    borderColor: theme.error,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.escrowDisputeText,
                    { color: theme.error },
                  ]}
                >
                  Kampus has marked this booking disputed. Support must review it before a payout decision.
                </Text>
              </View>
            ) : booking.escrow?.isInspected || booking.isInspected ? (
              <View style={styles.escrowReleasedBlock}>
                <Text
                  style={[
                    styles.escrowReleasedText,
                    { color: theme.success },
                  ]}
                >
                  ✓ Tenant inspection confirmed. {escrowStatus === "RELEASED" ? "Host payout" : "Expected host payout"} of{" "}
                  <Text style={{ fontFamily: typography.fonts.bold }}>
                    {formatCurrency(expectedPayout)}
                  </Text>{" "}
                  {hostPayout?.feePercent
                    ? `after the ${hostPayout.feePercent}% Kampus host success fee `
                    : "with no host success fee "}
                  {escrowStatus === "RELEASED" ? "was confirmed by Flutterwave." : "is pending settlement and transfer confirmation."}
                </Text>
              </View>
            ) : (
              <View style={styles.escrowPendingBlock}>
                <Text
                  style={[
                    styles.escrowPendingText,
                    { color: theme.text },
                  ]}
                >
                  <Text style={{ fontFamily: typography.fonts.bold }}>
                    {formatCurrency(estimatedRent)}
                  </Text>{" "}
                  rent payment is confirmed. After inspection is approved and settlement clears, expected host payout is{" "}
                  <Text style={{ fontFamily: typography.fonts.bold }}>
                    {formatCurrency(expectedPayout)}
                  </Text>{" "}
                  {hostPayout?.feePercent
                    ? `after the ${hostPayout.feePercent}% host success fee. `
                    : "with no host success fee. "}
                  Enter the code the student shares with you to record move-in approval.
                </Text>

                <View style={styles.escrowDeadlineRow}>
                  <MaterialIcons
                    name="schedule"
                    size={14}
                    color={theme.textSecondary}
                  />
                  <Text
                    style={[
                      styles.escrowDeadlineText,
                      { color: theme.textSecondary },
                    ]}
                  >
                    Verification approves the payout. Kampus sends it after settlement and balance checks pass; the booking updates when Flutterwave confirms the transfer.
                  </Text>
                </View>

                <TouchableOpacity
                  style={[
                    styles.verifyCodeActionBtn,
                    { backgroundColor: theme.primary },
                  ]}
                  onPress={() => openVerifyModal(booking)}
                  activeOpacity={0.85}
                >
                  <MaterialIcons name="vpn-key" size={16} color={theme.buttonText} />
                  <Text style={[styles.verifyCodeActionBtnText, { color: theme.buttonText }]}>
                    Verify inspection code
                  </Text>
                </TouchableOpacity>
              </View>
            )}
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
            backgroundColor: theme.surfaceVariant,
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
                { backgroundColor: theme.accent },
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
                { backgroundColor: theme.success },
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
      {requestedBookingId ? (
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Show all student bookings" onPress={() => router.setParams({ bookingId: undefined })} style={{ paddingHorizontal: 24, paddingVertical: 16 }}>
          <Text style={{ color: theme.accentText, fontFamily: typography.fonts.semiBold }}>← All student bookings</Text>
        </TouchableOpacity>
      ) : renderTabs()}

      {/* Content */}
      {isTabLoading && filteredBookings.length === 0 ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={[styles.loadingText, { color: theme.textSecondary }]}>
            Loading {activeTab} bookings...
          </Text>
        </View>
      ) : requestedBookingId && (requestedBooking.error || !requestedBooking.currentData) ? (
        <View style={styles.emptyContainer}>
          <EmptyState icon="event-busy" title="Booking unavailable" description="This booking may no longer be available, or we couldn’t load it. Retry or return to all student bookings." />
          <TouchableOpacity accessibilityRole="button" onPress={() => void requestedBooking.refetch()} style={{ minHeight: 48, justifyContent: "center" }}>
            <Text style={{ color: theme.accentText, fontFamily: typography.fonts.semiBold }}>Try again</Text>
          </TouchableOpacity>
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

      <Modal
        visible={confirmModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!actioningBookingId) setConfirmModalVisible(false);
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.surface, borderColor: theme.border }, shadows.modal]}>
            <View style={styles.modalHeaderRow}>
              <View style={[styles.verifyIconWrap, { backgroundColor: theme.successLight }]}>
                <MaterialIcons name="event-available" size={21} color={theme.success} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalTitle, { color: theme.text, fontFamily: typography.fonts.bold }]}>
                  Accept reservation?
                </Text>
                <Text style={[styles.modalSubtitle, { color: theme.textSecondary, marginBottom: 0 }]} numberOfLines={1}>
                  {selectedConfirmBooking?.tenantName || "Student booking"}
                </Text>
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Close booking confirmation"
                onPress={() => !actioningBookingId && setConfirmModalVisible(false)}
                style={styles.modalCloseIconBtn}
                disabled={Boolean(actioningBookingId)}
              >
                <MaterialIcons name="close" size={20} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={[styles.verifyInstructionBox, { backgroundColor: theme.successLight, borderColor: theme.border }]}>
              <Text style={[styles.verifyInstructionText, { color: theme.textSecondary }]}>
                Confirm that you can provide this unit for the selected move-in date. Then coordinate the inspection and key handover with the student.
              </Text>
              <Text style={[styles.confirmBookingAmount, { color: theme.text }]}>
                {formatCurrency(selectedConfirmBooking?.estimatedRent ?? selectedConfirmBooking?.totalPrice ?? 0)}
                <Text style={[styles.confirmBookingAmountLabel, { color: theme.textSecondary }]}> · session rent</Text>
              </Text>
            </View>

            <View style={styles.modalActionsRow}>
              <TouchableOpacity
                style={[styles.modalCancelBtn, { borderColor: theme.border, backgroundColor: theme.surface }]}
                onPress={() => setConfirmModalVisible(false)}
                disabled={Boolean(actioningBookingId)}
              >
                <Text style={[styles.modalCancelBtnText, { color: theme.text }]}>Review later</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalConfirmRejectBtn, { backgroundColor: theme.primary }, Boolean(actioningBookingId) && styles.btnDisabled]}
                onPress={executeConfirmBooking}
                disabled={Boolean(actioningBookingId)}
              >
                {actioningType === "confirm" ? (
                  <ActivityIndicator size="small" color={theme.buttonText} />
                ) : (
                  <Text style={[styles.modalConfirmRejectBtnText, { color: theme.buttonText }]}>Confirm booking</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Rejection Modal with Preset Reasons */}
      <Modal
        visible={rejectModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setRejectModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.surface, borderColor: theme.border }, shadows.modal]}>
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
                          ? theme.accentLight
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

      {/* Verify Move-in Code Modal */}
      <Modal
        visible={verifyModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setVerifyModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.surface, borderColor: theme.border }, shadows.modal]}>
            <View style={styles.modalHeaderRow}>
              <View
                style={[
                  styles.verifyIconWrap,
                  { backgroundColor: theme.primaryLight },
                ]}
              >
                <MaterialIcons name="vpn-key" size={22} color={theme.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    styles.modalTitle,
                    { color: theme.text, fontFamily: typography.fonts.bold },
                  ]}
                >
                  Verify inspection code
                </Text>
                <Text
                  style={[
                    styles.modalSubtitle,
                    {
                      color: theme.textSecondary,
                      fontFamily: typography.fonts.regular,
                    },
                  ]}
                >
                  Enter the student&apos;s inspection code
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setVerifyModalVisible(false)}
                style={styles.modalCloseIconBtn}
              >
                <MaterialIcons name="close" size={20} color={theme.text} />
              </TouchableOpacity>
            </View>

            <View
              style={[
                styles.verifyInstructionBox,
                {
                  backgroundColor: theme.surfaceVariant,
                  borderColor: theme.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.verifyInstructionText,
                  { color: theme.textSecondary },
                ]}
              >
                Ask {selectedVerifyBooking?.tenantName || "the student"} for the inspection code after they have inspected the room and received the keys. Verifying the code marks the inspection complete and sets this payout to pending processing. It does not transfer the funds immediately.
                {" "}
                <Text
                  style={{
                    color: theme.primary,
                    fontFamily: typography.fonts.bold,
                  }}
                >
                  {formatCurrency(
                    selectedVerifyBooking?.estimatedRent ||
                      selectedVerifyBooking?.totalPrice ||
                      0,
                  )}
                </Text>
              </Text>
            </View>

            <View style={styles.codeInputWrapper}>
              <Text
                style={[
                  styles.codeLabel,
                  { color: theme.text, fontFamily: typography.fonts.semiBold },
                ]}
              >
                STUDENT INSPECTION CODE
              </Text>
              <TextInput
                style={[
                  styles.codeTextInput,
                  {
                    backgroundColor: theme.surfaceVariant,
                    borderColor: theme.primary,
                    color: theme.text,
                    fontFamily: typography.fonts.bold,
                  },
                ]}
                placeholder="e.g. INSP-439012"
                placeholderTextColor={theme.textTertiary}
                value={inputInspectionCode}
                onChangeText={(text) =>
                  setInputInspectionCode(text.toUpperCase())
                }
                autoCapitalize="characters"
                autoCorrect={false}
              />
            </View>

            <View style={styles.modalActionsRow}>
              <TouchableOpacity
                style={[styles.modalCancelBtn, { borderColor: theme.border }]}
                onPress={() => setVerifyModalVisible(false)}
                disabled={isVerifyingInspection}
              >
                <Text style={[styles.modalCancelBtnText, { color: theme.text }]}>
                  Cancel
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.modalConfirmRejectBtn,
                  { backgroundColor: theme.primary },
                  (!inputInspectionCode.trim() || isVerifyingInspection) &&
                    styles.btnDisabled,
                ]}
                onPress={handleExecuteVerifyCode}
                disabled={!inputInspectionCode.trim() || isVerifyingInspection}
              >
                {isVerifyingInspection ? (
                  <ActivityIndicator color={theme.buttonText} size="small" />
                ) : (
                  <Text style={[styles.modalConfirmRejectBtnText, { color: theme.buttonText }]}>
                    Verify & Queue Payout
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Escrow Explainer Modal */}
      <EscrowExplainerModal
        visible={showEscrowExplainer}
        onClose={() => setShowEscrowExplainer(false)}
      />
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
    padding: 14,
    marginBottom: 14,
  },
  cardHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  cardIdentity: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
    minWidth: 0,
    marginRight: 8,
  },
  cardIdentityCopy: {
    flex: 1,
    minWidth: 0,
  },
  bookingIdLabel: {
    fontSize: 12,
    fontFamily: typography.fonts.semiBold,
  },
  unitContextImage: {
    width: 42,
    height: 42,
    borderRadius: 11,
  },
  unitContextPlaceholder: {
    width: 42,
    height: 42,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  unitContextTitle: {
    fontSize: 13,
    lineHeight: 18,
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
    minHeight: 42,
    paddingVertical: 7,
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
    padding: 11,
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
  bookingStateNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: 12,
  },
  bookingStateNoticeText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 16,
    fontFamily: typography.fonts.medium,
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(12, 20, 15, 0.58)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    maxWidth: 460,
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 18,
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
  confirmBookingAmount: {
    fontSize: 17,
    lineHeight: 24,
    fontFamily: typography.fonts.bold,
    marginTop: 8,
  },
  confirmBookingAmountLabel: {
    fontSize: 11,
    fontFamily: typography.fonts.regular,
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
  escrowCardContainer: {
    marginTop: 12,
    padding: 14,
    borderRadius: radius.lg,
    borderWidth: 1.5,
  },
  escrowCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
    gap: 12,
  },
  escrowBadgeWrap: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  escrowTitleGroup: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  escrowCardTitle: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: typography.fonts.bold,
  },
  escrowCardSubtitle: {
    fontSize: 12,
    lineHeight: 18,
    fontFamily: typography.fonts.medium,
  },
  escrowLearnBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flexShrink: 0,
    minHeight: 44,
    paddingHorizontal: 4,
  },
  escrowLearnBtnText: {
    fontSize: 11,
    fontFamily: typography.fonts.semiBold,
  },
  escrowReleasedBlock: {
    paddingVertical: 4,
  },
  escrowReleasedText: {
    fontSize: 12,
    lineHeight: 18,
    fontFamily: typography.fonts.regular,
  },
  escrowDisputeBlock: {
    padding: 10,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  escrowDisputeText: {
    fontSize: 12,
    lineHeight: 17,
    fontFamily: typography.fonts.medium,
  },
  escrowPendingBlock: {
    gap: 8,
  },
  escrowPendingText: {
    fontSize: 12,
    lineHeight: 18,
    fontFamily: typography.fonts.regular,
  },
  escrowDeadlineRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  escrowDeadlineText: {
    fontSize: 11,
    lineHeight: 17,
    flex: 1,
    fontFamily: typography.fonts.regular,
  },
  verifyCodeActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 12,
    minHeight: 48,
    borderRadius: radius.md,
    marginTop: 4,
  },
  verifyCodeActionBtnText: {
    color: "#fff",
    fontSize: 13,
    fontFamily: typography.fonts.bold,
    flexShrink: 1,
    textAlign: "center",
    lineHeight: 19,
  },
  verifyIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  modalCloseIconBtn: {
    padding: 4,
  },
  verifyInstructionBox: {
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: 14,
  },
  verifyInstructionText: {
    fontSize: 12,
    lineHeight: 17,
    fontFamily: typography.fonts.regular,
  },
  codeInputWrapper: {
    marginBottom: 16,
  },
  codeLabel: {
    fontSize: 11,
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  codeTextInput: {
    height: 48,
    borderRadius: radius.md,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    fontSize: 16,
    letterSpacing: 1,
  },
  btnDisabled: {
    opacity: 0.6,
  },
});
