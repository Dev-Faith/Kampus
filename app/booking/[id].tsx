import {
  useCancelBookingMutation,
  useCompleteTestPaymentMutation,
  useGetBookingByIdQuery,
  useInitializeInspectionExtensionMutation,
  useInitializePaymentMutation,
  useInitiateDisputeMutation,
} from "@/api/bookings.api";
import { EscrowExplainerModal } from "@/components";
import { radius, shadows, spacing, typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { formatCurrency, formatDate } from "@/utils/formatters";
import { bookingErrorMessage } from "@/utils/booking-state";
import { MaterialIcons } from "@expo/vector-icons";
import { requireOptionalNativeModule } from "expo";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  ScrollView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";

const DISPUTE_CATEGORIES = [
  "Lodge not as described / misleading photos",
  "No running water, electricity, or sanitation",
  "Room occupied or landlord refused access",
  "Severe structural damage or security hazard",
  "Landlord uncooperative / unreachable",
  "Other issue",
];

export default function BookingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { theme, isDark } = useTheme();

  const [showEscrowExplainer, setShowEscrowExplainer] = useState(false);
  const [isCopying, setIsCopying] = useState(false);
  const [copyFallback, setCopyFallback] = useState<{ text: string; label: string } | null>(null);
  const [showDisputeModal, setShowDisputeModal] = useState(false);
  const [disputeCategory, setDisputeCategory] = useState(
    DISPUTE_CATEGORIES[0],
  );
  const [disputeDescription, setDisputeDescription] = useState("");

  const [cancelBooking, { isLoading: isCancelling }] =
    useCancelBookingMutation();
  const [initializePayment, { isLoading: isInitializingPayment }] =
    useInitializePaymentMutation();
  const [initializeInspectionExtension, { isLoading: isInitializingExtension }] =
    useInitializeInspectionExtensionMutation();
  const [completeTestPayment, { isLoading: isCompletingTestPayment }] =
    useCompleteTestPaymentMutation();
  const [initiateDispute, { isLoading: isInitiatingDispute }] =
    useInitiateDisputeMutation();

  const {
    data: booking,
    isLoading,
    error,
    refetch,
  } = useGetBookingByIdQuery(id || "", {
    skip: !id,
  });

  // Extract booking data from wrapped or direct response
  const bookingData =
    (booking as any)?.data ?? (booking as any)?.booking ?? booking;

  const lodge = bookingData?.lodge;

  const primaryImage =
    lodge?.images?.find((img: any) => img.isPrimary)?.url ||
    lodge?.images?.[0]?.url ||
    lodge?.primaryImage?.url ||
    null;

  const copyToClipboard = async (text: string, label: string) => {
    if (isCopying) return;
    setIsCopying(true);
    try {
      // Older custom development builds may not contain the native module.
      if (Platform.OS !== "web" && !requireOptionalNativeModule("ExpoClipboard")) {
        throw new Error("Clipboard is unavailable in this client");
      }
      const { setStringAsync } = await import("expo-clipboard");
      const copied = await setStringAsync(text);
      if (!copied) throw new Error("Clipboard write was not accepted");
      Toast.show({
        type: "success",
        text1: `${label} copied`,
        visibilityTime: 2000,
      });
    } catch {
      setCopyFallback({ text, label });
    } finally {
      setIsCopying(false);
    }
  };

  const handleCancel = () => {
    if (!bookingData?.id) return;

    Alert.alert(
      "Cancel reservation",
      "Are you sure you want to cancel this booking? This will release the lodge back to other students.",
      [
        { text: "Keep booking", style: "cancel" },
        {
          text: "Yes, cancel",
          style: "destructive",
          onPress: async () => {
            try {
              await cancelBooking(bookingData.id).unwrap();
              await refetch();
              Toast.show({
                type: "info",
                text1: "Booking cancelled",
                text2: "Your reservation has been cancelled.",
              });
              router.replace("/(tabs)/bookings");
            } catch {
              Alert.alert(
                "Cancel failed",
                "We couldn't cancel the booking right now. Please try again.",
              );
            }
          },
        },
      ],
    );
  };

  const handlePayNow = async () => {
    if (!bookingData) return;

    try {
      const result = await initializePayment({ bookingId: bookingData.id }).unwrap();

      if (result.paymentMode === "test" && result.paymentReference) {
        Alert.alert(
          "Simulate test payment?",
          `This records a test payment of ${formatCurrency(result.amount)}. No real money will move.`,
          [
            { text: "Cancel", style: "cancel" },
            {
              text: "Simulate payment",
              onPress: async () => {
                try {
                  await completeTestPayment(result.paymentReference).unwrap();
                  await refetch();
                  Alert.alert("Test payment simulated", "The booking payment is recorded in local test mode. No money moved.");
                } catch (error: any) {
                  Alert.alert("Could not simulate payment", error?.data?.message || "Please try again.");
                }
              },
            },
          ],
        );
        return;
      }

      if (result.paymentUrl) {
        await Linking.openURL(result.paymentUrl);
      } else {
        Alert.alert(
          "Payment already confirmed",
          "Refresh the booking to see the latest payment status.",
        );
        await refetch();
      }
    } catch (error: any) {
      Alert.alert(
        "Could not start payment",
        error?.data?.message || "Please try again later.",
      );
    }
  };

  const handleExtendInspection = async () => {
    if (!bookingData?.id) return;
    try {
      const result = await initializeInspectionExtension({ bookingId: bookingData.id }).unwrap();
      if (result.paymentMode === "test" && result.paymentReference) {
        Alert.alert(
          "Simulate deferral payment?",
          `This records a test payment of ${formatCurrency(result.amount)}. No real money will move.`,
          [
            { text: "Cancel", style: "cancel" },
            {
              text: "Simulate payment",
              onPress: async () => {
                try {
                  await completeTestPayment(result.paymentReference).unwrap();
                  await refetch();
                  Toast.show({ type: "success", text1: "Test deferral simulated", text2: "No money moved." });
                } catch (error: any) {
                  Alert.alert("Could not simulate deferral", error?.data?.message || "Please refresh and try again.");
                }
              },
            },
          ],
        );
        return;
      }
      if (result.paymentUrl) {
        await Linking.openURL(result.paymentUrl);
      } else {
        await refetch();
        Alert.alert("Extension already active", "Your inspection deadline has been updated.");
      }
    } catch (error: any) {
      Alert.alert(
        "Could not start extension",
        error?.data?.message || "Please refresh the booking and try again.",
      );
    }
  };

  const handleOpenDispute = () => {
    setShowDisputeModal(true);
  };

  const handleSubmitDispute = async () => {
    if (!disputeDescription.trim()) {
      Alert.alert(
        "Details required",
        "Please describe the issue you experienced with the property.",
      );
      return;
    }
    try {
      await initiateDispute({
        bookingId: bookingData.id,
        reason: disputeCategory,
        category: disputeCategory,
        description: disputeDescription.trim(),
      }).unwrap();
      setShowDisputeModal(false);
      setDisputeDescription("");
      await refetch();
      Toast.show({
        type: "info",
        text1: "Landlord Payout Paused",
        text2: "Dispute opened. Our arbitration team is investigating.",
        visibilityTime: 4000,
      });
    } catch (error) {
      Alert.alert(
        "Dispute not confirmed",
        bookingErrorMessage(error, "We couldn't confirm your dispute submission. Check your connection and refresh the booking before trying again."),
      );
    }
  };

  if (!id) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: theme.background }]}
        edges={["top"]}
      >
        <View style={styles.centerState}>
          <MaterialIcons name="error-outline" size={48} color={theme.error} />
          <Text style={[styles.stateTitle, { color: theme.text }]}>
            Missing booking
          </Text>
          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
            onPress={() => router.back()}
          >
            <Text style={[styles.primaryBtnText, { color: theme.buttonText }]}>
              Go back
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (isLoading) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: theme.background }]}
        edges={["top"]}
      >
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={[styles.stateTitle, { color: theme.text }]}>
            Loading booking details
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error || !bookingData || !bookingData.id) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: theme.background }]}
        edges={["top"]}
      >
        <View style={styles.centerState}>
          <MaterialIcons name="error-outline" size={48} color={theme.error} />
          <Text style={[styles.stateTitle, { color: theme.text }]}>
            Unable to load booking
          </Text>
          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
            onPress={() => router.back()}
          >
            <Text style={[styles.primaryBtnText, { color: theme.buttonText }]}>
              Go back
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const statusLower = String(bookingData.status || "").toLowerCase();
  const escrowStatusLower = String(bookingData.escrow?.status || "pending").toLowerCase();
  const disputeStatus = String(bookingData.dispute?.status || "").toLowerCase();
  const hasDispute = bookingData.escrow?.reviewRequired || escrowStatusLower === "disputed" || ["open", "under_review"].includes(disputeStatus);
  const isPendingPayment = escrowStatusLower === "pending";
  const isEscrowHeld = escrowStatusLower === "held" && !bookingData.escrow?.isInspected && !hasDispute;
  const isInspectionCompleted =
    bookingData.escrow?.isInspected || ["payout_pending", "released"].includes(escrowStatusLower);
  const isCancelled = statusLower === "cancelled" || statusLower === "rejected";
  const canCancel =
    statusLower === "pending" ||
    statusLower === "confirmed" ||
    statusLower === "active";
  const inspectionExtension = bookingData.inspectionExtension;
  const inspectionExtensionStatus = String(inspectionExtension?.status || "").toUpperCase();
  const canStartOrResumeExtension = Boolean(
    bookingData.canExtendInspection || bookingData.canResumeInspectionExtension,
  );
  const isTestPayment = bookingData.paymentMode === "test";

  const statusConfig = hasDispute
    ? { label: "Booking under review", color: "#B45309", bgColor: "#FDE68A", icon: "gavel" as const, description: isTestPayment ? "Support is reviewing this simulated booking payment. No money moved." : "Payout decisions in Kampus are paused while support reviews the report." }
    : isPendingPayment
      ? { label: "Awaiting payment", color: "#D97706", bgColor: "#FEF3C7", icon: "schedule" as const, description: isTestPayment ? "Confirm the simulated test payment to continue. No money will move." : "Complete checkout to update your booking payment status." }
      : escrowStatusLower === "held"
        ? { label: isTestPayment ? "Test payment simulated" : "Payment confirmed", color: "#201B17", bgColor: "#EAF1EB", icon: "verified-user" as const, description: isTestPayment ? "This confirms the booking in the test payment flow. No money moved." : "Kampus has received your payment through Flutterwave. Landlord payout waits for inspection approval and settlement." }
        : escrowStatusLower === "payout_pending"
          ? { label: isTestPayment ? "Test inspection verified" : "Inspection verified", color: "#536C5C", bgColor: "#EAF1EB", icon: "check-circle" as const, description: isTestPayment ? "The simulated payout is pending local processing. No money will move." : "The host verified your inspection. Payout is pending processing." }
          : escrowStatusLower === "released"
            ? { label: isTestPayment ? "Test payout simulated" : "Payout released", color: "#536C5C", bgColor: "#EAF1EB", icon: "check-circle" as const, description: isTestPayment ? "The payout was recorded in the test flow. No money moved." : "Flutterwave has confirmed the transfer to the landlord." }
            : escrowStatusLower === "refund_failed"
              ? { label: "Refund needs support", color: "#B45309", bgColor: "#FEF3C7", icon: "error-outline" as const, description: isTestPayment ? "The simulated refund could not be recorded. Contact Kampus support." : "The provider reported a refund failure. Contact Kampus support for next steps." }
              : escrowStatusLower === "refund_pending"
              ? { label: isTestPayment ? "Test refund recorded" : "Refund processing", color: "#D97706", bgColor: "#FEF3C7", icon: "schedule" as const, description: isTestPayment ? "The simulated refund is recorded locally. No money moved." : "The payment provider is processing your refund." }
              : escrowStatusLower === "refunded"
                ? { label: isTestPayment ? "Test refund recorded" : "Refunded", color: "#536C5C", bgColor: "#EAF1EB", icon: "check-circle" as const, description: isTestPayment ? "The test refund is recorded locally. No money moved." : "The payment was refunded." }
                : { label: isCancelled ? "Cancelled" : bookingData.status?.replace(/_/g, " ") || "Pending", color: "#6B7280", bgColor: "#F3F4F6", icon: "info" as const, description: "Booking status updated." };

  const steps = [
    { id: 1, title: "Booked", completed: true },
    {
      id: 2,
      title: "Payment",
      completed: !isPendingPayment && !isCancelled,
      active: isPendingPayment,
    },
    {
      id: 3,
      title: "Inspection",
      completed: isInspectionCompleted,
      active: isEscrowHeld,
    },
    {
      id: 4,
      title: "Key Handover",
      completed: isInspectionCompleted,
      active: false,
    },
  ];

  const shortBookingId = bookingData.id.includes("-")
    ? bookingData.id.split("-")[0].toUpperCase()
    : bookingData.id.slice(0, 8).toUpperCase();

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
      edges={["top"]}
    >
      {/* Top Header */}
      <View
        style={[
          styles.headerBar,
          {
            backgroundColor: theme.surface,
            borderBottomColor: theme.borderLight,
          },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.backBtn,
            { backgroundColor: theme.surfaceBackground, borderColor: theme.border },
          ]}
          onPress={() => router.back()}
          activeOpacity={0.7}
        >
          <MaterialIcons name="arrow-back" size={22} color={theme.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.text }]}>
          Booking details
        </Text>
        <TouchableOpacity
          style={[
            styles.backBtn,
            { backgroundColor: theme.surfaceBackground, borderColor: theme.border },
          ]}
          onPress={() => refetch()}
          activeOpacity={0.7}
        >
          <MaterialIcons name="refresh" size={20} color={theme.textSecondary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Property Hero Card */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.surface,
              borderColor: theme.cardBorder,
              ...shadows.card,
            },
          ]}
        >
          <View style={styles.lodgeRow}>
            {primaryImage ? (
              <Image
                source={primaryImage}
                style={styles.lodgeImage}
                contentFit="cover"
                transition={200}
              />
            ) : (
              <View
                style={[
                  styles.lodgeImage,
                  styles.imagePlaceholder,
                  { backgroundColor: theme.surfaceBackground },
                ]}
              >
                <MaterialIcons
                  name="apartment"
                  size={32}
                  color={theme.textMuted}
                />
              </View>
            )}
            <View style={styles.lodgeInfo}>
              <View style={styles.titleRow}>
                <Text
                  style={[styles.lodgeTitle, { color: theme.text }]}
                  numberOfLines={1}
                >
                  {lodge?.title || bookingData.lodge?.title || "Kampus Lodge"}
                </Text>
              </View>
              <Text
                style={[styles.locationText, { color: theme.textSecondary }]}
                numberOfLines={1}
              >
                {lodge
                  ? [lodge.building?.name, lodge.unitLabel, lodge.city, lodge.state].filter(Boolean).join(" · ")
                  : "Campus Student District"}
              </Text>
              <View style={styles.badgeRow}>
                <View
                  style={[
                    styles.statusPill,
                    { backgroundColor: statusConfig.bgColor },
                  ]}
                >
                  <MaterialIcons
                    name={statusConfig.icon}
                    size={14}
                    color={statusConfig.color}
                  />
                  <Text
                    style={[styles.statusPillText, { color: statusConfig.color }]}
                  >
                    {statusConfig.label}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Reference Banner */}
          <View
            style={[
              styles.refBox,
              {
                backgroundColor: theme.surfaceMuted,
                borderColor: theme.borderLight,
              },
            ]}
          >
            <View style={styles.refInfo}>
              <Text style={[styles.refLabel, { color: theme.textMuted }]}>
                Booking Reference
              </Text>
              <Text style={[styles.refValue, { color: theme.text }]}>
                #{shortBookingId}
              </Text>
            </View>
            <TouchableOpacity
              style={[
                styles.copyBtn,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
              onPress={() => copyToClipboard(bookingData.id, "Booking ID")}
              disabled={isCopying}
              accessibilityRole="button"
              accessibilityLabel="Copy full booking ID"
              activeOpacity={0.7}
            >
              <MaterialIcons name="content-copy" size={14} color={theme.primary} />
              <Text style={[styles.copyBtnText, { color: theme.primary }]}>
                Copy ID
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Visual Lifecycle Stepper */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.surface,
              borderColor: theme.cardBorder,
              ...shadows.card,
            },
          ]}
        >
          <Text style={[styles.cardTitle, { color: theme.text }]}>
            Booking Journey
          </Text>
          <View style={styles.stepperContainer}>
            {steps.map((step, idx) => (
              <React.Fragment key={step.id}>
                <View style={styles.stepItem}>
                  <View
                    style={[
                      styles.stepCircle,
                      step.completed
                        ? { backgroundColor: theme.primary }
                        : step.active
                          ? {
                              backgroundColor: theme.warningLight,
                              borderColor: theme.warning,
                              borderWidth: 2,
                            }
                          : {
                              backgroundColor: theme.surfaceBackground,
                              borderColor: theme.border,
                              borderWidth: 1,
                            },
                    ]}
                  >
                    {step.completed ? (
                      <MaterialIcons name="check" size={14} color={theme.buttonText} />
                    ) : (
                      <Text
                        style={[
                          styles.stepIndexText,
                          {
                            color: step.active
                              ? theme.warning
                              : theme.textMuted,
                          },
                        ]}
                      >
                        {step.id}
                      </Text>
                    )}
                  </View>
                  <Text
                    style={[
                      styles.stepLabel,
                      {
                        color: step.completed || step.active
                          ? theme.text
                          : theme.textMuted,
                        fontFamily: step.active
                          ? typography.fonts.bold
                          : typography.fonts.medium,
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {step.title}
                  </Text>
                </View>
                {idx < steps.length - 1 && (
                  <View
                    style={[
                      styles.stepLine,
                      {
                        backgroundColor: steps[idx + 1].completed
                          ? theme.primary
                          : theme.borderLight,
                      },
                    ]}
                  />
                )}
              </React.Fragment>
            ))}
          </View>
          <Text
            style={[styles.statusDescText, { color: theme.textSecondary }]}
          >
            {statusConfig.description}
          </Text>
        </View>

        {/* Disputed / Frozen Banner */}
        {hasDispute && (
          <View
            style={[
              styles.disputeFrozenCard,
              {
                backgroundColor: isDark ? "#2A1F14" : "#FEF3C7",
                borderColor: isDark ? "#78350F" : "#F59E0B",
              },
            ]}
          >
            <View style={styles.disputeFrozenHeader}>
              <View
                style={[
                  styles.disputeIconWrap,
                  { backgroundColor: "#D97706" },
                ]}
              >
                <MaterialIcons name="gavel" size={22} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    styles.disputeFrozenTitle,
                    { color: isDark ? "#FCD34D" : "#92400E" },
                  ]}
                >
                  Dispute Submitted
                </Text>
                <Text
                  style={[
                    styles.disputeFrozenSub,
                    { color: isDark ? "#FDE68A" : "#B45309" },
                  ]}
                >
                  Dispute Case Active • Payout Decision Paused in Kampus
                </Text>
              </View>
            </View>
            <Text
              style={[
                styles.disputeFrozenBody,
                { color: isDark ? "#FEF3C7" : "#78350F" },
              ]}
            >
              {isTestPayment
                ? "Kampus has marked this test booking disputed. Support must review it before a payout decision. This payment was simulated; no money moved."
                : "Kampus has marked this booking disputed. Support must review it before a payout decision. This does not automatically freeze or reverse funds held by the payment provider; any approved refund is processed by that provider."}
            </Text>
            <Text style={[styles.disputeFrozenBody, { color: isDark ? "#FEF3C7" : "#78350F" }]}>You’ll receive updates here when the review changes.</Text>
          </View>
        )}

        {/* Payment and inspection information */}
        <TouchableOpacity
          style={[
            styles.escrowBanner,
            {
              backgroundColor: theme.primaryLight,
              borderColor: theme.primarySubtle,
            },
          ]}
          onPress={() => setShowEscrowExplainer(true)}
          activeOpacity={0.8}
        >
          <View
            style={[
              styles.shieldIconWrap,
              { backgroundColor: theme.primary },
            ]}
          >
            <MaterialIcons name="security" size={20} color={theme.buttonText} />
          </View>
          <View style={styles.escrowBannerContent}>
            <View style={styles.escrowBannerTitleRow}>
              <Text style={[styles.escrowBannerTitle, { color: theme.primary }]}>
                Payment & Inspection Status
              </Text>
              <View
                style={[
                  styles.learnPill,
                  { backgroundColor: theme.surface, borderColor: theme.borderLight },
                ]}
              >
                <Text style={[styles.learnPillText, { color: theme.primary }]}>
                  How it works
                </Text>
                <MaterialIcons name="chevron-right" size={14} color={theme.primary} />
              </View>
            </View>
            <Text
              style={[
                styles.escrowBannerSubtitle,
                { color: theme.primaryDark },
              ]}
            >
              Kampus records payment and inspection status. Share your code only after inspecting the room and receiving the keys. Tap to view the process.
            </Text>
          </View>
        </TouchableOpacity>

        {/* Inspection Pass Card (When Paid / Active) */}
        {!isPendingPayment && !isCancelled && (
          <View
            style={[
              styles.card,
              {
                backgroundColor: theme.surface,
                borderColor: theme.cardBorder,
                ...shadows.card,
              },
            ]}
          >
            <View style={styles.cardHeaderRow}>
              <View>
                <Text style={[styles.cardTitle, { color: theme.text }]}>
                  Move-in & Inspection
                </Text>
                <Text
                  style={[styles.cardSubtitle, { color: theme.textSecondary }]}
                >
                  Share this code with the host after inspection
                </Text>
              </View>
              {bookingData.escrow?.isInspected ? (
                <View
                  style={[
                    styles.verifiedTag,
                    { backgroundColor: theme.successLight },
                  ]}
                >
                  <MaterialIcons
                    name="check-circle"
                    size={14}
                    color={theme.success}
                  />
                  <Text
                    style={[styles.verifiedTagText, { color: theme.success }]}
                  >
                    Inspected
                  </Text>
                </View>
              ) : null}
            </View>

            {/* Inspection Code Box */}
            <View
              style={[
                styles.ticketBox,
                {
                  backgroundColor: theme.goldLight,
                  borderColor: theme.gold,
                },
              ]}
            >
              <Text style={[styles.ticketLabel, { color: theme.accentText }]}>
                STUDENT INSPECTION CODE
              </Text>
              <View style={styles.codeRow}>
                <Text selectable testID="inspection-code" style={[styles.codeDisplay, { color: theme.text }]}>
                  {bookingData.escrow?.inspectionCode || "Code unavailable"}
                </Text>
                {bookingData.escrow?.inspectionCode && (
                  <TouchableOpacity
                    style={[styles.codeCopyBtn, { backgroundColor: theme.gold }]}
                    disabled={isCopying}
                    accessibilityRole="button"
                    accessibilityLabel="Copy inspection code"
                    onPress={() =>
                      copyToClipboard(
                        bookingData.escrow.inspectionCode,
                        "Inspection Code",
                      )
                    }
                  >
                    <MaterialIcons name="content-copy" size={14} color={theme.primaryDark} />
                    <Text style={[styles.codeCopyBtnText, { color: theme.primaryDark }]}>Copy inspection code</Text>
                  </TouchableOpacity>
                )}
              </View>
              <Text
                style={[styles.ticketWarning, { color: theme.textSecondary }]}
              >
                Keep this code private. Share it with the host only after you have inspected the room and received the keys.
              </Text>
            </View>

            {/* Inspection Timeline / Deadline */}
            <View style={styles.metaList}>
              <View style={styles.metaRow}>
                <MaterialIcons name="event" size={18} color={theme.primary} />
                <Text
                  style={[styles.metaLabel, { color: theme.textSecondary }]}
                >
                  Move-in Date
                </Text>
                <Text style={[styles.metaValue, { color: theme.text }]}>
                  {formatDate(bookingData.moveInDate)}
                </Text>
              </View>

              <View style={styles.metaRow}>
                <MaterialIcons
                  name="hourglass-empty"
                  size={18}
                  color={theme.warning}
                />
                <Text
                  style={[styles.metaLabel, { color: theme.textSecondary }]}
                >
                  Inspection Deadline
                </Text>
                <Text style={[styles.metaValue, { color: theme.text }]}>
                  {bookingData.escrow?.inspectionDeadline
                    ? formatDate(bookingData.escrow.inspectionDeadline)
                    : "Not set"}
                </Text>
              </View>
            </View>

            {(canStartOrResumeExtension || ["PAID", "PENDING", "REFUND_PENDING", "REFUND_FAILED", "REFUNDED"].includes(inspectionExtensionStatus)) && (
              <View style={{
                marginTop: spacing.md,
                padding: spacing.md,
                borderRadius: radius.lg,
                borderWidth: 1,
                borderColor: theme.cardBorder,
                backgroundColor: theme.surfaceBackground,
                gap: spacing.sm,
              }}>
                <Text style={[styles.cardTitle, { color: theme.text, fontSize: 15 }]}>
                  Need more time to inspect?
                </Text>
                {inspectionExtensionStatus === "PAID" ? (
                  <Text style={[styles.cardSubtitle, { color: theme.textSecondary }]}>
                    {isTestPayment
                      ? `Test deferral ${inspectionExtension?.paidCount || 1} of 4 is recorded through ${formatDate(inspectionExtension?.extendedDeadline || bookingData.escrow?.inspectionDeadline)}. No money moved.`
                      : `Deferral ${inspectionExtension?.paidCount || 1} of 4 is active through ${formatDate(inspectionExtension?.extendedDeadline || bookingData.escrow?.inspectionDeadline)}. You have paid ${formatCurrency(inspectionExtension?.totalPaidAmount || inspectionExtension?.amount || 0)} in extension fees.`}
                  </Text>
                ) : ["REFUND_PENDING", "REFUND_FAILED", "REFUNDED"].includes(inspectionExtensionStatus) ? (
                  <Text style={[styles.cardSubtitle, { color: theme.textSecondary }]}>
                    {inspectionExtensionStatus === "REFUNDED"
                      ? isTestPayment ? "The test extension refund is recorded locally. No money moved." : "The extension fee has been refunded. Contact support if you still need help."
                      : inspectionExtensionStatus === "REFUND_FAILED"
                      ? isTestPayment ? "The simulated extension refund could not be recorded. Please contact Kampus support." : "The provider could not complete the extension fee refund. Please contact Kampus support."
                      : isTestPayment ? "The simulated extension refund is recorded locally. No money moved." : "The extension fee refund is being processed by the payment provider."}
                  </Text>
                ) : inspectionExtensionStatus === "PENDING" ? (
                  <Text style={[styles.cardSubtitle, { color: theme.textSecondary }]}>
                    {isTestPayment
                      ? `Test deferral ${inspectionExtension?.extensionNumber || (inspectionExtension?.paidCount || 0) + 1} of 4 is awaiting your confirmation. No money will move.`
                      : `Deferral ${inspectionExtension?.extensionNumber || (inspectionExtension?.paidCount || 0) + 1} of 4 is awaiting payment confirmation. Complete checkout today to add one calendar day.`}
                  </Text>
                ) : (
                  <Text style={[styles.cardSubtitle, { color: theme.textSecondary }]}>
                    Each deferral adds one calendar day for {formatCurrency(bookingData.inspectionExtensionFee ?? 1000)}. You can defer up to four times ({formatCurrency((bookingData.inspectionExtensionFee ?? 1000) * 4)} total), with each payment due on the day after your current deadline.
                  </Text>
                )}
                {canStartOrResumeExtension && (
                  <TouchableOpacity
                    style={[styles.primaryBtn, { backgroundColor: theme.primary }, isInitializingExtension && styles.btnDisabled]}
                    onPress={handleExtendInspection}
                    disabled={isInitializingExtension}
                    activeOpacity={0.85}
                  >
                    {isInitializingExtension ? (
                      <ActivityIndicator color={theme.buttonText} size="small" />
                    ) : (
                      <Text style={[styles.primaryBtnText, { color: theme.buttonText }]}>
                        {inspectionExtensionStatus === "PENDING"
                          ? isTestPayment ? "Resume test deferral" : "Resume today’s deferral payment"
                          : isTestPayment ? `Simulate deferral · ${formatCurrency(bookingData.inspectionExtensionFee ?? 1000)}` : `Defer one day · ${formatCurrency(bookingData.inspectionExtensionFee ?? 1000)}`}
                      </Text>
                    )}
                  </TouchableOpacity>
                )}
                {inspectionExtensionStatus === "PENDING" && (
                  <TouchableOpacity onPress={() => refetch()} activeOpacity={0.7}>
                    <Text style={[styles.cardSubtitle, { color: theme.primary, textAlign: "center" }]}>Refresh payment status</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {!bookingData.escrow?.isInspected && !hasDispute && (
              <View style={styles.inspectionActionRow}>
                <TouchableOpacity
                  style={[
                    styles.disputeTriggerBtn,
                    {
                      borderColor: isDark ? "#522525" : "#FCD0D0",
                      backgroundColor: isDark ? "#2A1818" : "#FEF2F2",
                    },
                  ]}
                  onPress={handleOpenDispute}
                  activeOpacity={0.8}
                >
                  <MaterialIcons
                    name="report-problem"
                    size={16}
                    color={theme.error}
                  />
                  <Text style={[styles.disputeTriggerText, { color: theme.error }]}>
                    Having an issue? Report a Booking Problem
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

        {/* Payment Summary / Financial Breakdown */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.surface,
              borderColor: theme.cardBorder,
              ...shadows.card,
            },
          ]}
        >
          <Text style={[styles.cardTitle, { color: theme.text }]}>
            Payment Summary
          </Text>

          <View style={styles.priceRow}>
            <Text style={[styles.priceLabel, { color: theme.textSecondary }]}>
              Rent (Annual)
            </Text>
            <Text style={[styles.priceValue, { color: theme.text }]}>
              {formatCurrency(bookingData.rent)}
            </Text>
          </View>

          <View style={styles.priceRow}>
            <TouchableOpacity
              style={styles.serviceFeeRow}
              onPress={() => setShowEscrowExplainer(true)}
              activeOpacity={0.7}
            >
              <Text
                style={[styles.priceLabel, { color: theme.textSecondary }]}
              >
                Kampus Service Fee
              </Text>
              <MaterialIcons
                name="info-outline"
                size={14}
                color={theme.primary}
              />
            </TouchableOpacity>
            <Text style={[styles.priceValue, { color: theme.text }]}>
              {formatCurrency(bookingData.serviceFee)}
            </Text>
          </View>

          <View style={[styles.divider, { backgroundColor: theme.borderLight }]} />

          <View style={styles.totalRow}>
            <View>
              <Text style={[styles.totalLabel, { color: theme.text }]}>
                Total Booking Amount
              </Text>
              <Text style={[styles.totalSub, { color: theme.textMuted }]}>
                Rent and any service fee set for this booking
              </Text>
            </View>
            <Text style={[styles.totalAmount, { color: theme.primary }]}>
              {formatCurrency(bookingData.totalAmount)}
            </Text>
          </View>
        </View>

        {/* Special Requests */}
        {bookingData.specialRequests ? (
          <View
            style={[
              styles.card,
              {
                backgroundColor: theme.surface,
                borderColor: theme.cardBorder,
                ...shadows.card,
              },
            ]}
          >
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              Special Requests
            </Text>
            <View
              style={[
                styles.specialReqBox,
                {
                  backgroundColor: theme.surfaceBackground,
                  borderLeftColor: theme.primary,
                },
              ]}
            >
              <Text style={[styles.specialReqText, { color: theme.text }]}>
                “{bookingData.specialRequests}”
              </Text>
            </View>
          </View>
        ) : null}

        {/* Support & Dispute Assistance */}
        <TouchableOpacity
          style={[
            styles.helpCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.borderLight,
            },
          ]}
          onPress={() => {
            Alert.alert(
              "Kampus Booking Support",
              "Need help with this booking or want to report an issue with the lodge?\n\nOur student support team is available 24/7.",
              [
                { text: "Dismiss", style: "cancel" },
                {
                  text: "Call Support",
                  onPress: () => Linking.openURL("tel:+2348000000000"),
                },
              ],
            );
          }}
          activeOpacity={0.7}
        >
          <MaterialIcons name="support-agent" size={24} color={theme.primary} />
          <View style={styles.helpContent}>
            <Text style={[styles.helpTitle, { color: theme.text }]}>
              Need Help with your Booking?
            </Text>
            <Text style={[styles.helpSubtitle, { color: theme.textSecondary }]}>
              Speak with a Kampus housing agent or dispute resolution
            </Text>
          </View>
          <MaterialIcons
            name="chevron-right"
            size={20}
            color={theme.textMuted}
          />
        </TouchableOpacity>
      </ScrollView>

      {/* Floating Bottom Bar (Primary Action + Subtle Cancel) */}
      <View
        style={[
          styles.footerBar,
          {
            backgroundColor: theme.surface,
            borderTopColor: theme.borderLight,
            ...shadows.lg,
          },
        ]}
      >
        {isPendingPayment ? (
          <View style={styles.footerCol}>
            {bookingData.escrowCheckoutEnabled ? <TouchableOpacity
              style={[
                styles.primaryCtaBtn,
              { backgroundColor: theme.primary },
                (isInitializingPayment || isCompletingTestPayment) && styles.btnDisabled,
              ]}
              onPress={handlePayNow}
              disabled={isInitializingPayment || isCompletingTestPayment}
              activeOpacity={0.85}
            >
              {isInitializingPayment ? (
                <ActivityIndicator color={theme.buttonText} size="small" />
              ) : (
                <>
                  <MaterialIcons name="lock" size={18} color={theme.buttonText} />
                  <Text style={[styles.primaryCtaText, { color: theme.buttonText }]}>
                    {bookingData.paymentMode === "test" ? "Simulate test payment" : "Continue to payment"} · {formatCurrency(bookingData.totalAmount)}
                  </Text>
                </>
              )}
            </TouchableOpacity> : (
              <Text style={[styles.secondaryCancelText, { color: theme.textSecondary, textAlign: "center" }]}>
                Payments are not available right now. Your reservation is saved. Refresh to check again, or contact Kampus support.
              </Text>
            )}

            {canCancel && (
              <TouchableOpacity
                style={styles.secondaryCancelBtn}
                onPress={handleCancel}
                disabled={isCancelling}
                activeOpacity={0.7}
              >
                {isCancelling ? (
                  <ActivityIndicator color={theme.error} size="small" />
                ) : (
                  <Text style={[styles.secondaryCancelText, { color: theme.error }]}>
                    Cancel reservation
                  </Text>
                )}
              </TouchableOpacity>
            )}
          </View>
        ) : isEscrowHeld ? (
          <View style={styles.footerCol}>
            <Text style={[styles.secondaryCancelText, { color: theme.textSecondary }]}>Inspect the lodge, then share your code with the host after receiving the keys.</Text>
            {canCancel && (
              <TouchableOpacity
                style={styles.secondaryCancelBtn}
                onPress={handleCancel}
                disabled={isCancelling}
                activeOpacity={0.7}
              >
                <Text
                  style={[styles.secondaryCancelText, { color: theme.textSecondary }]}
                >
                  Cancel booking
                </Text>
              </TouchableOpacity>
            )}
          </View>
        ) : hasDispute ? (
          <TouchableOpacity
            style={[
              styles.primaryCtaBtn,
              {
                backgroundColor: isDark ? "#3D2B16" : "#FEF3C7",
                borderColor: "#F59E0B",
                borderWidth: 1,
              },
            ]}
            onPress={() => setShowDisputeModal(true)}
            activeOpacity={0.85}
          >
            <MaterialIcons name="support-agent" size={20} color="#92400E" />
            <Text style={[styles.primaryCtaText, { color: "#92400E" }]}>
              View dispute details
            </Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.primaryCtaBtn, { backgroundColor: theme.primary }]}
            onPress={() => router.replace("/(tabs)")}
            activeOpacity={0.85}
          >
            <Text style={styles.primaryCtaText}>Explore More Lodges</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Escrow Explainer Modal */}
      <Modal
        visible={copyFallback !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setCopyFallback(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.copyFallbackCard, { backgroundColor: theme.surface }]}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>Copy {copyFallback?.label}</Text>
            <Text style={[styles.cardSubtitle, { color: theme.textSecondary }]}>
              Automatic copying is unavailable. Press and hold the text below, then choose Copy.
            </Text>
            <Text selectable style={[styles.copyFallbackText, { color: theme.text }]}>{copyFallback?.text}</Text>
            <TouchableOpacity accessibilityRole="button" style={[styles.codeCopyBtn, { backgroundColor: theme.primary }]} onPress={() => setCopyFallback(null)}>
              <Text style={[styles.codeCopyBtnText, { color: theme.buttonText }]}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <EscrowExplainerModal
        visible={showEscrowExplainer}
        onClose={() => setShowEscrowExplainer(false)}
      />

      {/* Escrow Dispute Modal */}
      <Modal
        visible={showDisputeModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowDisputeModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <SafeAreaView edges={["bottom"]} style={styles.modalSheetWrap}>
            <View
              style={[
                styles.modalSheet,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                },
              ]}
            >
              <View style={styles.sheetHandleRow}>
                <View
                  style={[
                    styles.sheetHandle,
                    { backgroundColor: isDark ? "#4B5563" : "#D1D5DB" },
                  ]}
                />
              </View>

              <View style={styles.modalHeaderRow}>
                <View style={styles.modalHeaderTitleBlock}>
                  <Text style={[styles.modalTitle, { color: theme.error }]}>
                    Report a Booking Problem
                  </Text>
                  <Text
                    style={[styles.modalSub, { color: theme.textSecondary }]}
                  >
                    Pause payout decisions in Kampus and request a review
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setShowDisputeModal(false)}
                  style={[
                    styles.modalCloseBtn,
                    {
                      backgroundColor: theme.surfaceBackground,
                      borderColor: theme.border,
                    },
                  ]}
                >
                  <MaterialIcons name="close" size={20} color={theme.text} />
                </TouchableOpacity>
              </View>

              {/* Immediate Freeze Warning */}
              <View
                style={[
                  styles.disputeAlertBanner,
                  {
                    backgroundColor: isDark ? "#2A1818" : "#FEF2F2",
                    borderColor: isDark ? "#522525" : "#FCA5A5",
                  },
                ]}
              >
                <MaterialIcons name="security" size={18} color={theme.error} />
                <Text
                  style={[
                    styles.disputeAlertBannerText,
                    { color: theme.error },
                  ]}
                >
                  Submitting marks the booking as disputed and pauses payout decisions in Kampus. It does not automatically freeze or reverse a charge held by the payment provider.
                </Text>
              </View>

              {/* Category selector */}
              <Text
                style={[
                  styles.fieldLabel,
                  { color: theme.text, marginTop: spacing.sm },
                ]}
              >
                Select Issue Category:
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.categoryScroll}
              >
                {DISPUTE_CATEGORIES.map((cat) => {
                  const selected = disputeCategory === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[
                        styles.categoryPill,
                        selected
                          ? {
                              backgroundColor: theme.primary,
                              borderColor: theme.primary,
                            }
                          : {
                              backgroundColor: theme.surfaceBackground,
                              borderColor: theme.border,
                            },
                      ]}
                      onPress={() => setDisputeCategory(cat)}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.categoryPillText,
                          {
                            color: selected ? "#fff" : theme.text,
                            fontFamily: selected
                              ? typography.fonts.bold
                              : typography.fonts.regular,
                          },
                        ]}
                      >
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* Details Input */}
              <Text
                style={[
                  styles.fieldLabel,
                  { color: theme.text, marginTop: spacing.sm },
                ]}
              >
                Detailed Explanation:
              </Text>
              <TextInput
                style={[
                  styles.disputeTextInput,
                  {
                    backgroundColor: theme.surfaceBackground,
                    borderColor: theme.border,
                    color: theme.text,
                  },
                ]}
                placeholder="Explain the problem in detail (e.g. power disconnected, keys refused, lodge misrepresented)..."
                placeholderTextColor={theme.textMuted}
                multiline
                numberOfLines={4}
                value={disputeDescription}
                onChangeText={setDisputeDescription}
                textAlignVertical="top"
              />

              {/* Action buttons */}
              <View style={styles.modalActionCol}>
                <TouchableOpacity
                  style={[
                    styles.modalPrimaryBtn,
                    { backgroundColor: theme.error },
                    isInitiatingDispute && styles.btnDisabled,
                  ]}
                  onPress={handleSubmitDispute}
                  disabled={isInitiatingDispute}
                  activeOpacity={0.85}
                >
                  {isInitiatingDispute ? (
                    <ActivityIndicator color={isDark ? theme.primaryDark : "#FFFFFF"} size="small" />
                  ) : (
                    <>
                      <MaterialIcons name="gavel" size={20} color={isDark ? theme.primaryDark : "#FFFFFF"} />
                      <Text style={[styles.modalPrimaryBtnText, { color: isDark ? theme.primaryDark : "#FFFFFF" }]}>
                        Submit Dispute
                      </Text>
                    </>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.modalSecondaryBtn}
                  onPress={() => setShowDisputeModal(false)}
                >
                  <Text
                    style={[
                      styles.modalSecondaryBtnText,
                      { color: theme.textSecondary },
                    ]}
                  >
                    Cancel
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </SafeAreaView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  headerTitle: {
    fontSize: typography.sizes.h3,
    fontFamily: typography.fonts.bold,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: 160,
    gap: spacing.lg,
  },
  card: {
    borderRadius: radius.xxl,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.md,
  },
  lodgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  lodgeImage: {
    width: 76,
    height: 76,
    borderRadius: radius.lg,
  },
  imagePlaceholder: {
    alignItems: "center",
    justifyContent: "center",
  },
  lodgeInfo: {
    flex: 1,
    gap: 4,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  lodgeTitle: {
    fontSize: typography.sizes.h4,
    fontFamily: typography.fonts.bold,
  },
  locationText: {
    fontSize: typography.sizes.bodySm,
    fontFamily: typography.fonts.medium,
  },
  badgeRow: {
    flexDirection: "row",
    marginTop: 2,
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  statusPillText: {
    fontSize: typography.sizes.caption,
    fontFamily: typography.fonts.bold,
  },
  refBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  refInfo: {
    gap: 2,
  },
  refLabel: {
    fontSize: typography.sizes.micro,
    fontFamily: typography.fonts.medium,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  refValue: {
    fontSize: typography.sizes.bodySm,
    fontFamily: typography.fonts.bold,
  },
  copyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    minHeight: 44,
    flexShrink: 0,
  },
  copyBtnText: {
    fontSize: typography.sizes.caption,
    fontFamily: typography.fonts.semiBold,
  },
  cardTitle: {
    fontSize: typography.sizes.h4,
    fontFamily: typography.fonts.bold,
  },
  cardSubtitle: {
    fontSize: typography.sizes.caption,
    fontFamily: typography.fonts.regular,
    marginTop: 2,
  },
  cardHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  stepperContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.sm,
  },
  stepItem: {
    alignItems: "center",
    gap: 6,
    width: 68,
  },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  stepIndexText: {
    fontSize: typography.sizes.micro,
    fontFamily: typography.fonts.bold,
  },
  stepLabel: {
    fontSize: typography.sizes.micro,
    textAlign: "center",
  },
  stepLine: {
    flex: 1,
    height: 2,
    marginBottom: 20,
  },
  statusDescText: {
    fontSize: typography.sizes.caption,
    fontFamily: typography.fonts.regular,
    lineHeight: 18,
  },
  escrowBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
  },
  shieldIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  escrowBannerContent: {
    flex: 1,
    gap: 3,
  },
  escrowBannerTitle: {
    fontSize: typography.sizes.body,
    fontFamily: typography.fonts.bold,
  },
  escrowBannerSubtitle: {
    fontSize: typography.sizes.caption,
    fontFamily: typography.fonts.regular,
    lineHeight: 18,
  },
  amountBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.md,
  },
  amountBadgeText: {
    fontSize: typography.sizes.h4,
    fontFamily: typography.fonts.bold,
  },
  onlinePayBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingVertical: 14,
    borderRadius: radius.lg,
    marginTop: spacing.xs,
  },
  onlinePayBtnText: {
    color: "#fff",
    fontSize: typography.sizes.body,
    fontFamily: typography.fonts.bold,
  },
  expandBoxBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    marginTop: spacing.xs,
  },
  expandBoxBtnText: {
    fontSize: typography.sizes.bodySm,
    fontFamily: typography.fonts.medium,
  },
  bankCard: {
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: spacing.md,
  },
  bankHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingBottom: spacing.xs,
  },
  bankTitle: {
    fontSize: typography.sizes.bodySm,
    fontFamily: typography.fonts.bold,
  },
  bankDetailItem: {
    gap: 3,
  },
  bankDetailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  bankDetailValueRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  bankDetailLabel: {
    fontSize: typography.sizes.caption,
    fontFamily: typography.fonts.regular,
  },
  bankDetailValue: {
    fontSize: typography.sizes.bodySm,
    fontFamily: typography.fonts.bold,
  },
  bankReferenceValue: {
    flex: 1,
    letterSpacing: 0.2,
  },
  bankCopyPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
    flexShrink: 0,
  },
  bankCopyText: {
    fontSize: typography.sizes.caption,
    fontFamily: typography.fonts.semiBold,
  },
  bankNote: {
    fontSize: typography.sizes.micro,
    fontFamily: typography.fonts.regular,
    lineHeight: 16,
    marginTop: spacing.xs,
  },
  verifiedTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  verifiedTagText: {
    fontSize: typography.sizes.caption,
    fontFamily: typography.fonts.bold,
  },
  ticketBox: {
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderStyle: "dashed",
    gap: spacing.sm,
  },
  ticketLabel: {
    fontSize: typography.sizes.micro,
    fontFamily: typography.fonts.bold,
    letterSpacing: 1,
  },
  codeRow: {
    alignItems: "stretch",
    gap: spacing.sm,
  },
  codeDisplay: {
    fontSize: 20,
    lineHeight: 30,
    fontFamily: typography.fonts.extraBold,
    letterSpacing: 0.6,
    maxWidth: "100%",
  },
  codeCopyBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    minHeight: 44,
    borderRadius: radius.pill,
  },
  codeCopyBtnText: {
    color: "#fff",
    fontSize: typography.sizes.caption,
    fontFamily: typography.fonts.bold,
    flexShrink: 1,
    textAlign: "center",
  },
  copyFallbackCard: {
    margin: spacing.xl,
    padding: spacing.lg,
    borderRadius: radius.lg,
    gap: spacing.md,
  },
  copyFallbackText: {
    fontSize: typography.sizes.body,
    fontFamily: typography.fonts.bold,
    lineHeight: 24,
  },
  ticketWarning: {
    fontSize: typography.sizes.caption,
    fontFamily: typography.fonts.regular,
    lineHeight: 18,
  },
  metaList: {
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  metaLabel: {
    flex: 1,
    fontSize: typography.sizes.bodySm,
    fontFamily: typography.fonts.medium,
  },
  metaValue: {
    fontSize: typography.sizes.bodySm,
    fontFamily: typography.fonts.bold,
  },
  approveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingVertical: 14,
    borderRadius: radius.lg,
    marginTop: spacing.xs,
  },
  approveBtnText: {
    color: "#fff",
    fontSize: typography.sizes.body,
    fontFamily: typography.fonts.bold,
  },
  priceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  serviceFeeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  priceLabel: {
    fontSize: typography.sizes.bodySm,
    fontFamily: typography.fonts.regular,
  },
  priceValue: {
    fontSize: typography.sizes.bodySm,
    fontFamily: typography.fonts.semiBold,
  },
  divider: {
    height: 1,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: spacing.xs,
  },
  totalLabel: {
    fontSize: typography.sizes.body,
    fontFamily: typography.fonts.bold,
  },
  totalSub: {
    fontSize: typography.sizes.micro,
    fontFamily: typography.fonts.regular,
    marginTop: 2,
  },
  totalAmount: {
    fontSize: typography.sizes.h2,
    fontFamily: typography.fonts.extraBold,
  },
  specialReqBox: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderLeftWidth: 3,
  },
  specialReqText: {
    fontSize: typography.sizes.bodySm,
    fontFamily: typography.fonts.medium,
    fontStyle: "italic",
    lineHeight: 20,
  },
  helpCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.xl,
    borderWidth: 1,
  },
  helpContent: {
    flex: 1,
  },
  helpTitle: {
    fontSize: typography.sizes.bodySm,
    fontFamily: typography.fonts.bold,
  },
  helpSubtitle: {
    fontSize: typography.sizes.caption,
    fontFamily: typography.fonts.regular,
    marginTop: 2,
  },
  footerBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
    borderTopWidth: 1,
  },
  footerCol: {
    gap: spacing.sm,
  },
  primaryCtaBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingVertical: 15,
    borderRadius: radius.lg,
  },
  primaryCtaText: {
    color: "#fff",
    fontSize: typography.sizes.body,
    fontFamily: typography.fonts.bold,
  },
  secondaryCancelBtn: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 6,
  },
  secondaryCancelText: {
    fontSize: typography.sizes.bodySm,
    fontFamily: typography.fonts.semiBold,
  },
  btnDisabled: {
    opacity: 0.65,
  },
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xxl,
    gap: spacing.md,
  },
  stateTitle: {
    fontSize: typography.sizes.h3,
    fontFamily: typography.fonts.bold,
    textAlign: "center",
  },
  primaryBtn: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
  },
  primaryBtnText: {
    fontSize: typography.sizes.body,
    fontFamily: typography.fonts.bold,
  },
  escrowBannerTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  learnPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  learnPillText: {
    fontSize: typography.sizes.micro,
    fontFamily: typography.fonts.bold,
  },
  disputeFrozenCard: {
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    marginBottom: spacing.md,
  },
  disputeFrozenHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginBottom: spacing.xs,
  },
  disputeIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  disputeFrozenTitle: {
    fontSize: typography.sizes.body,
    fontFamily: typography.fonts.bold,
  },
  disputeFrozenSub: {
    fontSize: typography.sizes.caption,
    fontFamily: typography.fonts.medium,
    marginTop: 1,
  },
  disputeFrozenBody: {
    fontSize: typography.sizes.bodySm,
    fontFamily: typography.fonts.regular,
    lineHeight: 19,
    marginBottom: spacing.md,
  },
  disputeSupportBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  disputeSupportBtnText: {
    fontSize: typography.sizes.bodySm,
    fontFamily: typography.fonts.bold,
  },
  inspectionActionRow: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  disputeTriggerBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    paddingVertical: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  disputeTriggerText: {
    fontSize: typography.sizes.bodySm,
    fontFamily: typography.fonts.semiBold,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    justifyContent: "flex-end",
  },
  modalSheetWrap: {
    maxHeight: "90%",
  },
  modalSheet: {
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    borderWidth: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xs,
    paddingBottom: spacing.lg,
  },
  sheetHandleRow: {
    alignItems: "center",
    paddingVertical: spacing.xs,
  },
  sheetHandle: {
    width: 44,
    height: 5,
    borderRadius: radius.pill,
  },
  modalHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.md,
  },
  modalHeaderTitleBlock: {
    flex: 1,
  },
  modalTitle: {
    fontSize: typography.sizes.h3,
    fontFamily: typography.fonts.bold,
  },
  modalSub: {
    fontSize: typography.sizes.caption,
    fontFamily: typography.fonts.regular,
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: spacing.sm,
  },
  checklistGroup: {
    gap: spacing.sm,
    marginVertical: spacing.sm,
  },
  checkItemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1.5,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  checkTitle: {
    fontSize: typography.sizes.bodySm,
  },
  checkDesc: {
    fontSize: typography.sizes.caption,
    lineHeight: 16,
    marginTop: 2,
  },
  escrowNoticeBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    marginVertical: spacing.sm,
  },
  escrowNoticeBoxText: {
    flex: 1,
    fontSize: typography.sizes.caption,
    lineHeight: 16,
    fontFamily: typography.fonts.medium,
  },
  modalActionCol: {
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  modalPrimaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingVertical: 14,
    borderRadius: radius.lg,
  },
  modalPrimaryBtnText: {
    color: "#fff",
    fontSize: typography.sizes.body,
    fontFamily: typography.fonts.bold,
  },
  modalSecondaryBtn: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
  },
  modalSecondaryBtnText: {
    fontSize: typography.sizes.bodySm,
    fontFamily: typography.fonts.medium,
  },
  disputeAlertBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    marginVertical: spacing.xs,
  },
  disputeAlertBannerText: {
    flex: 1,
    fontSize: typography.sizes.caption,
    lineHeight: 16,
    fontFamily: typography.fonts.medium,
  },
  fieldLabel: {
    fontSize: typography.sizes.caption,
    fontFamily: typography.fonts.bold,
    marginBottom: spacing.xs,
  },
  categoryScroll: {
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  categoryPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  categoryPillText: {
    fontSize: typography.sizes.caption,
  },
  disputeTextInput: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.md,
    fontSize: typography.sizes.bodySm,
    minHeight: 88,
    marginTop: spacing.xxs,
  },
});
