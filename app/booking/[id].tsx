import {
  useCancelBookingMutation,
  useGetBookingByIdQuery,
} from "@/api/bookings.api";
import { useTheme } from "@/contexts/ThemeContext";
import { formatCurrency, formatDate } from "@/utils/formatters";
import { MaterialIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function BookingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { theme, isDark } = useTheme();
  const [showPaymentDetails, setShowPaymentDetails] = React.useState(false);
  const [cancelBooking, { isLoading: isCancelling }] =
    useCancelBookingMutation();

  const {
    data: booking,
    isLoading,
    error,
    refetch,
  } = useGetBookingByIdQuery(id || "", {
    skip: !id,
  });

  const handleCancel = () => {
    if (!bookingData) {
      return;
    }

    Alert.alert(
      "Cancel booking",
      "This will cancel the reservation and update the booking status.",
      [
        { text: "Keep booking", style: "cancel" },
        {
          text: "Cancel booking",
          style: "destructive",
          onPress: async () => {
            try {
              await cancelBooking(bookingData.id).unwrap();
              await refetch();
              router.replace("/(tabs)/bookings");
            } catch {
              Alert.alert(
                "Cancel failed",
                "We couldn't cancel the booking right now.",
              );
            }
          },
        },
      ],
    );
  };

  const statusColor = (status: string) => {
    const lowerStatus = status?.toLowerCase() || "";
    switch (lowerStatus) {
      case "confirmed":
      case "active":
        return theme.success;
      case "pending":
        return theme.warning;
      case "completed":
        return theme.info;
      case "cancelled":
      case "disputed":
        return theme.error;
      default:
        return theme.textSecondary;
    }
  };

  if (!id) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={["top"]}>
        <View style={styles.centerState}>
          <MaterialIcons name="error-outline" size={48} color={theme.error} />
          <Text style={[styles.stateTitle, { color: theme.text }]}>Missing booking</Text>
          <TouchableOpacity
            style={[styles.primaryButton, { backgroundColor: theme.primary }]}
            onPress={() => router.back()}
          >
            <Text style={[styles.primaryButtonText, { color: theme.buttonText }]}>Go back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={["top"]}>
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={[styles.stateTitle, { color: theme.text }]}>Loading booking</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error || !booking) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={["top"]}>
        <View style={styles.centerState}>
          <MaterialIcons name="error-outline" size={48} color={theme.error} />
          <Text style={[styles.stateTitle, { color: theme.text }]}>Unable to load booking</Text>
          <TouchableOpacity
            style={[styles.primaryButton, { backgroundColor: theme.primary }]}
            onPress={() => router.back()}
          >
            <Text style={[styles.primaryButtonText, { color: theme.buttonText }]}>Go back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const statusLower = String(booking?.data?.status || "").toLowerCase();
  const canCancel =
    statusLower === "pending" ||
    statusLower === "confirmed" ||
    statusLower === "active";

  // Extract the booking data from the nested response
  const bookingData = booking?.data;

  if (!bookingData) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={styles.centerState}>
          <MaterialIcons name="error-outline" size={48} color="#D32F2F" />
          <Text style={styles.stateTitle}>Unable to load booking</Text>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => router.back()}
          >
            <Text style={styles.primaryButtonText}>Go back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const dynamicStyles = {
    topBar: {
      backgroundColor: theme.surface,
    },
    iconButton: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
    headerTitle: {
      color: theme.text,
    },
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
      edges={["top"]}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.topBar, dynamicStyles.topBar]}>
          <TouchableOpacity
            style={[styles.iconButton, dynamicStyles.iconButton]}
            onPress={() => router.back()}
          >
            <MaterialIcons name="chevron-left" size={26} color={theme.text} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, dynamicStyles.headerTitle]}>
            Booking details
          </Text>
          <View style={styles.iconButtonSpacer} />
        </View>

        <View style={styles.heroCard}>
          <View style={styles.heroHeader}>
            <View style={styles.heroTitleGroup}>
              <Text style={styles.lodgeTitle}>
                {bookingData.lodge?.title || "Lodge"}
              </Text>
              <Text style={styles.bookingId}>
                Booking{" "}
                <Text
                  style={{ fontFamily: "Atkinson-Regular", fontWeight: "bold" }}
                >
                  #{bookingData.id}
                </Text>
              </Text>
            </View>
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: statusColor(bookingData.status) },
              ]}
            >
              <Text style={styles.statusText}>
                {bookingData.status?.replace(/_/g, " ") || "Unknown"}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Payment summary</Text>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Rent</Text>
            <Text style={styles.summaryValue}>
              {formatCurrency(bookingData.rent)}
            </Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Service fee</Text>
            <Text style={styles.summaryValue}>
              {formatCurrency(bookingData.serviceFee)}
            </Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.summaryRow}>
            <Text style={styles.totalLabel}>Total amount</Text>
            <Text style={styles.totalValue}>
              {formatCurrency(bookingData.totalAmount)}
            </Text>
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Payment status</Text>
          <View style={styles.statusIndicator}>
            <View
              style={[
                styles.statusDot,
                {
                  backgroundColor: bookingData.paymentReference
                    ? "#2E7D32"
                    : "#F57C00",
                },
              ]}
            />
            <View style={styles.statusContent}>
              <Text style={styles.statusLabel}>
                {bookingData.paymentReference
                  ? "Payment received"
                  : "Awaiting payment"}
              </Text>
              <Text style={styles.statusDescription}>
                {bookingData.paymentReference
                  ? `Ref: ${bookingData.paymentReference}`
                  : "Please transfer funds to the escrow account below"}
              </Text>
            </View>
          </View>

          {!bookingData.paymentReference && (
            <TouchableOpacity
              style={styles.expandButton}
              onPress={() => setShowPaymentDetails(!showPaymentDetails)}
              activeOpacity={0.8}
            >
              <Text style={styles.expandButtonText}>
                {showPaymentDetails ? "Hide" : "Show"} payment details
              </Text>
              <MaterialIcons
                name={showPaymentDetails ? "expand-less" : "expand-more"}
                size={20}
                color="#1D1D1D"
              />
            </TouchableOpacity>
          )}

          {showPaymentDetails && (
            <View style={styles.paymentDetailsBox}>
              <Text style={styles.paymentDetailsTitle}>
                Transfer to escrow account
              </Text>
              <View style={styles.paymentDetail}>
                <Text style={styles.paymentDetailLabel}>Bank</Text>
                <Text style={styles.paymentDetailValue}>
                  Kampus Escrow Bank
                </Text>
              </View>
              <View style={styles.paymentDetail}>
                <Text style={styles.paymentDetailLabel}>Account number</Text>
                <Text style={styles.paymentDetailValue}>0123456789</Text>
              </View>
              <View style={styles.paymentDetail}>
                <Text style={styles.paymentDetailLabel}>Account name</Text>
                <Text style={styles.paymentDetailValue}>
                  Kampus Escrow Service
                </Text>
              </View>
              <View style={styles.paymentDetail}>
                <Text style={styles.paymentDetailLabel}>Amount</Text>
                <Text style={styles.paymentDetailValue}>
                  {formatCurrency(bookingData.totalAmount)}
                </Text>
              </View>
              <View style={styles.paymentDetail}>
                <Text style={styles.paymentDetailLabel}>Reference</Text>
                <Text style={styles.paymentDetailValue}>{bookingData.id}</Text>
              </View>
              <Text style={styles.paymentNote}>
                Include your booking ID as the transfer reference so we can
                track your payment automatically.
              </Text>
            </View>
          )}
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Booking details</Text>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Move-in date</Text>
            <Text style={styles.detailValue}>
              {formatDate(bookingData.moveInDate)}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Escrow status</Text>
            <Text style={styles.detailValue}>
              {bookingData.escrow?.status || "N/A"}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Inspection code</Text>
            <Text style={styles.detailValue}>
              {bookingData.escrow?.inspectionCode || "N/A"}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Inspection deadline</Text>
            <Text style={styles.detailValue}>
              {bookingData.escrow?.inspectionDeadline
                ? formatDate(bookingData.escrow.inspectionDeadline)
                : "N/A"}
            </Text>
          </View>
          {bookingData.paymentReference ? (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Payment reference</Text>
              <Text style={styles.detailValue}>
                {bookingData.paymentReference}
              </Text>
            </View>
          ) : null}
        </View>

        {bookingData.escrow?.status === "held" &&
          !bookingData.escrow?.isInspected && (
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Complete inspection</Text>
              <View style={styles.inspectionBox}>
                <View style={styles.inspectionStep}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>1</Text>
                  </View>
                  <View style={styles.stepContent}>
                    <Text style={styles.stepTitle}>Verify the property</Text>
                    <Text style={styles.stepDescription}>
                      Confirm that the lodge matches the description and is in
                      good condition.
                    </Text>
                  </View>
                </View>

                <View style={styles.inspectionStep}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>2</Text>
                  </View>
                  <View style={styles.stepContent}>
                    <Text style={styles.stepTitle}>Enter inspection code</Text>
                    <Text style={styles.stepDescription}>
                      Use code:{" "}
                      <Text style={styles.codeHighlight}>
                        {bookingData.escrow?.inspectionCode || "N/A"}
                      </Text>
                    </Text>
                  </View>
                </View>

                <View style={styles.inspectionStep}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>3</Text>
                  </View>
                  <View style={styles.stepContent}>
                    <Text style={styles.stepTitle}>Confirm with landlord</Text>
                    <Text style={styles.stepDescription}>
                      Landlord must also confirm the property inspection.
                    </Text>
                  </View>
                </View>

                <View style={styles.inspectionStep}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>4</Text>
                  </View>
                  <View style={styles.stepContent}>
                    <Text style={styles.stepTitle}>Funds released</Text>
                    <Text style={styles.stepDescription}>
                      Payment ({formatCurrency(bookingData.rent)}) transfers to
                      landlord account.
                    </Text>
                  </View>
                </View>
              </View>

              <TouchableOpacity
                style={styles.primaryButton}
                onPress={() => {
                  Alert.alert(
                    "Submit inspection",
                    `Enter inspection code: ${bookingData.escrow?.inspectionCode || "N/A"}`,
                    [
                      { text: "Cancel", style: "cancel" },
                      {
                        text: "Confirm",
                        onPress: () => {
                          Alert.alert(
                            "Inspection submitted",
                            "Your inspection has been recorded. Waiting for landlord confirmation.",
                          );
                        },
                      },
                    ],
                  );
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.primaryButtonText}>
                  Submit inspection confirmation
                </Text>
              </TouchableOpacity>
            </View>
          )}

        {bookingData.escrow?.isInspected && (
          <View style={styles.sectionCard}>
            <View style={styles.inspectionCompleteBadge}>
              <MaterialIcons name="check-circle" size={24} color="#2E7D32" />
              <Text style={styles.inspectionCompleteText}>
                Inspection completed
              </Text>
            </View>
            <Text style={styles.inspectionCompleteDescription}>
              Your inspection has been confirmed. Waiting for landlord
              confirmation before funds are released.
            </Text>
          </View>
        )}

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Special requests</Text>
          <Text style={styles.requestText}>
            {bookingData.specialRequests ||
              "No special requests were added for this booking."}
          </Text>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Escrow safety</Text>
          <View style={styles.bulletRow}>
            <MaterialIcons name="shield" size={18} color="#1D1D1D" />
            <Text style={styles.bulletText}>
              Funds are held until inspection is confirmed.
            </Text>
          </View>
          <View style={styles.bulletRow}>
            <MaterialIcons name="verified-user" size={18} color="#1D1D1D" />
            <Text style={styles.bulletText}>
              The booking can be tracked from the bookings tab.
            </Text>
          </View>
        </View>
      </ScrollView>

      {canCancel ? (
        <View style={styles.footer}>
          <TouchableOpacity
            style={[
              styles.primaryButton,
              styles.destructiveButton,
              isCancelling && styles.primaryButtonDisabled,
            ]}
            onPress={handleCancel}
            disabled={isCancelling}
            activeOpacity={0.8}
          >
            {isCancelling ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryButtonText}>Cancel booking</Text>
            )}
          </TouchableOpacity>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F8F6",
  },
  content: {
    padding: 16,
    paddingBottom: 120,
    gap: 16,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E8E8E0",
  },
  iconButtonSpacer: {
    width: 40,
    height: 40,
  },
  headerTitle: {
    fontSize: 22,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
  },
  heroCard: {
    backgroundColor: "#fff",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#ECE8DE",
    padding: 16,
  },
  heroHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  heroTitleGroup: {
    flex: 1,
  },
  lodgeTitle: {
    fontSize: 20,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
    marginBottom: 6,
  },
  bookingId: {
    fontSize: 13,
    color: "#666",
    fontFamily: "Atkinson-Regular",
  },
  statusBadge: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  statusText: {
    color: "#fff",
    fontSize: 12,
    fontFamily: "Atkinson-Bold",
    textTransform: "capitalize",
  },
  sectionCard: {
    backgroundColor: "#fff",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#ECE8DE",
    padding: 16,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  summaryLabel: {
    fontSize: 14,
    color: "#666",
    fontFamily: "Atkinson-Regular",
  },
  summaryValue: {
    fontSize: 14,
    color: "#1D1D1D",
    fontFamily: "Atkinson-Bold",
  },
  divider: {
    height: 1,
    backgroundColor: "#E8E8E0",
  },
  totalLabel: {
    fontSize: 15,
    color: "#1D1D1D",
    fontFamily: "Atkinson-Bold",
  },
  totalValue: {
    fontSize: 18,
    color: "#1D1D1D",
    fontFamily: "Atkinson-Bold",
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  detailLabel: {
    fontSize: 13,
    color: "#666",
    fontFamily: "Atkinson-Regular",
    flex: 1,
  },
  detailValue: {
    fontSize: 13,
    color: "#1D1D1D",
    fontFamily: "Atkinson-Bold",
    flex: 1,
    textAlign: "right",
  },
  requestText: {
    fontSize: 14,
    lineHeight: 22,
    color: "#444",
    fontFamily: "Atkinson-Regular",
  },
  bulletRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  bulletText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    color: "#444",
    fontFamily: "Atkinson-Regular",
  },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    padding: 16,
    paddingBottom: 24,
    backgroundColor: "rgba(248, 248, 246, 0.96)",
    borderTopWidth: 1,
    borderTopColor: "#E8E8E0",
  },
  primaryButton: {
    backgroundColor: "#1D1D1D",
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 15,
  },
  destructiveButton: {
    backgroundColor: "#D32F2F",
  },
  primaryButtonDisabled: {
    opacity: 0.7,
  },
  primaryButtonText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
  },
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    gap: 12,
  },
  stateTitle: {
    fontSize: 18,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
    textAlign: "center",
  },
  statusIndicator: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
  },
  statusDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  statusContent: {
    flex: 1,
  },
  statusLabel: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
    marginBottom: 2,
  },
  statusDescription: {
    fontSize: 12,
    color: "#666",
    fontFamily: "Atkinson-Regular",
  },
  expandButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    marginTop: 8,
  },
  expandButtonText: {
    fontSize: 13,
    color: "#1D1D1D",
    fontFamily: "Atkinson-Bold",
  },
  paymentDetailsBox: {
    backgroundColor: "#FAFAF8",
    borderRadius: 12,
    padding: 14,
    marginTop: 8,
    gap: 12,
  },
  paymentDetailsTitle: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
    marginBottom: 4,
  },
  paymentDetail: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  paymentDetailLabel: {
    fontSize: 12,
    color: "#666",
    fontFamily: "Atkinson-Regular",
    flex: 1,
  },
  paymentDetailValue: {
    fontSize: 13,
    color: "#1D1D1D",
    fontFamily: "Atkinson-Bold",
    flex: 1,
    textAlign: "right",
  },
  paymentNote: {
    fontSize: 12,
    color: "#666",
    fontFamily: "Atkinson-Regular",
    lineHeight: 18,
    marginTop: 6,
  },
  inspectionBox: {
    gap: 16,
    paddingVertical: 8,
  },
  inspectionStep: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  stepNumber: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#1D1D1D",
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumberText: {
    color: "#fff",
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
  },
  stepContent: {
    flex: 1,
    paddingTop: 2,
  },
  stepTitle: {
    fontSize: 13,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
    marginBottom: 3,
  },
  stepDescription: {
    fontSize: 12,
    color: "#666",
    fontFamily: "Atkinson-Regular",
    lineHeight: 18,
  },
  codeHighlight: {
    backgroundColor: "#FFF9E6",
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 4,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
  },
  inspectionCompleteBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
  },
  inspectionCompleteText: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
    color: "#2E7D32",
  },
  inspectionCompleteDescription: {
    fontSize: 13,
    color: "#666",
    fontFamily: "Atkinson-Regular",
    lineHeight: 20,
  },
});
