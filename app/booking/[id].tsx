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
  const [showPaymentDetails, setShowPaymentDetails] = React.useState(false);
  const [cancelBooking, { isLoading: isCancelling }] =
    useCancelBookingMutation();
  const { theme } = useTheme();
  const dynamicStyles = React.useMemo(
    () => createDynamicStyles(theme),
    [theme],
  );

  const {
    data: booking,
    isLoading,
    error,
    refetch,
  } = useGetBookingByIdQuery(id || "", {
    skip: !id,
  });

  const handleCancel = () => {
    if (!booking) {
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
              await cancelBooking(booking.id).unwrap();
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
    switch (status) {
      case "confirmed":
      case "active":
        return "#2E7D32";
      case "pending":
        return "#F57C00";
      case "completed":
        return "#0277BD";
      case "cancelled":
      case "disputed":
        return "#D32F2F";
      default:
        return "#666";
    }
  };

  if (!id) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={styles.centerState}>
          <MaterialIcons name="error-outline" size={48} color="#D32F2F" />
          <Text style={[styles.stateTitle, dynamicStyles.stateTitle]}>
            Missing booking
          </Text>
          <TouchableOpacity
            style={[styles.primaryButton, dynamicStyles.primaryButton]}
            onPress={() => router.back()}
          >
            <Text style={styles.primaryButtonText}>Go back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color="#1D1D1D" />
          <Text style={styles.stateTitle}>Loading booking</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error || !booking) {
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

  const canCancel =
    booking.status === "pending" ||
    booking.status === "confirmed" ||
    booking.status === "active";

  return (
    <SafeAreaView
      style={[styles.container, dynamicStyles.container]}
      edges={["top"]}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topBar}>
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

        <View style={[styles.heroCard, dynamicStyles.heroCard]}>
          <View style={styles.heroHeader}>
            <View style={styles.heroTitleGroup}>
              <Text style={[styles.lodgeTitle, dynamicStyles.lodgeTitle]}>
                {booking.lodge.title}
              </Text>
              <Text style={[styles.bookingId, dynamicStyles.bookingId]}>
                Booking{" "}
                <Text
                  style={{ fontFamily: "Atkinson-Regular", fontWeight: "bold" }}
                >
                  #{booking.id}
                </Text>
              </Text>
            </View>
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: statusColor(booking.status) },
              ]}
            >
              <Text style={[styles.statusText]}>
                {booking.status.replace(/_/g, " ")}
              </Text>
            </View>
          </View>
        </View>

        <View style={[styles.sectionCard, dynamicStyles.sectionCard]}>
          <Text style={[styles.sectionTitle, dynamicStyles.sectionTitle]}>
            Payment summary
          </Text>
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryLabel, dynamicStyles.summaryLabel]}>
              Rent
            </Text>
            <Text style={[styles.summaryValue, dynamicStyles.summaryValue]}>
              {formatCurrency(booking.rent)}
            </Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryLabel, dynamicStyles.summaryLabel]}>
              Service fee
            </Text>
            <Text style={[styles.summaryValue, dynamicStyles.summaryValue]}>
              {formatCurrency(booking.serviceFee)}
            </Text>
          </View>
          <View style={[styles.divider, dynamicStyles.divider]} />
          <View style={styles.summaryRow}>
            <Text style={[styles.totalLabel, dynamicStyles.totalLabel]}>
              Total amount
            </Text>
            <Text style={[styles.totalValue, dynamicStyles.totalValue]}>
              {formatCurrency(booking.totalAmount)}
            </Text>
          </View>
        </View>

        <View style={[styles.sectionCard, dynamicStyles.sectionCard]}>
          <Text style={[styles.sectionTitle, dynamicStyles.sectionTitle]}>
            Payment status
          </Text>
          <View style={styles.statusIndicator}>
            <View
              style={[
                styles.statusDot,
                {
                  backgroundColor: booking.paymentReference
                    ? "#2E7D32"
                    : "#F57C00",
                },
              ]}
            />
            <View style={styles.statusContent}>
              <Text style={[styles.statusLabel, dynamicStyles.statusLabel]}>
                {booking.paymentReference
                  ? "Payment received"
                  : "Awaiting payment"}
              </Text>
              <Text
                style={[
                  styles.statusDescription,
                  dynamicStyles.statusDescription,
                ]}
              >
                {booking.paymentReference
                  ? `Ref: ${booking.paymentReference}`
                  : "Please transfer funds to the escrow account below"}
              </Text>
            </View>
          </View>

          {!booking.paymentReference && (
            <TouchableOpacity
              style={styles.expandButton}
              onPress={() => setShowPaymentDetails(!showPaymentDetails)}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.expandButtonText,
                  dynamicStyles.expandButtonText,
                ]}
              >
                {showPaymentDetails ? "Hide" : "Show"} payment details
              </Text>
              <MaterialIcons
                name={showPaymentDetails ? "expand-less" : "expand-more"}
                size={20}
                color={theme.text}
              />
            </TouchableOpacity>
          )}

          {showPaymentDetails && (
            <View
              style={[
                styles.paymentDetailsBox,
                dynamicStyles.paymentDetailsBox,
              ]}
            >
              <Text
                style={[
                  styles.paymentDetailsTitle,
                  dynamicStyles.paymentDetailsTitle,
                ]}
              >
                Transfer to escrow account
              </Text>
              <View style={styles.paymentDetail}>
                <Text
                  style={[
                    styles.paymentDetailLabel,
                    dynamicStyles.paymentDetailLabel,
                  ]}
                >
                  Bank
                </Text>
                <Text
                  style={[
                    styles.paymentDetailValue,
                    dynamicStyles.paymentDetailValue,
                  ]}
                >
                  Kampus Escrow Bank
                </Text>
              </View>
              <View style={styles.paymentDetail}>
                <Text
                  style={[
                    styles.paymentDetailLabel,
                    dynamicStyles.paymentDetailLabel,
                  ]}
                >
                  Account number
                </Text>
                <Text
                  style={[
                    styles.paymentDetailValue,
                    dynamicStyles.paymentDetailValue,
                  ]}
                >
                  0123456789
                </Text>
              </View>
              <View style={styles.paymentDetail}>
                <Text
                  style={[
                    styles.paymentDetailLabel,
                    dynamicStyles.paymentDetailLabel,
                  ]}
                >
                  Account name
                </Text>
                <Text
                  style={[
                    styles.paymentDetailValue,
                    dynamicStyles.paymentDetailValue,
                  ]}
                >
                  Kampus Escrow Service
                </Text>
              </View>
              <View style={styles.paymentDetail}>
                <Text
                  style={[
                    styles.paymentDetailLabel,
                    dynamicStyles.paymentDetailLabel,
                  ]}
                >
                  Amount
                </Text>
                <Text
                  style={[
                    styles.paymentDetailValue,
                    dynamicStyles.paymentDetailValue,
                  ]}
                >
                  {formatCurrency(booking.totalAmount)}
                </Text>
              </View>
              <View style={styles.paymentDetail}>
                <Text
                  style={[
                    styles.paymentDetailLabel,
                    dynamicStyles.paymentDetailLabel,
                  ]}
                >
                  Reference
                </Text>
                <Text
                  style={[
                    styles.paymentDetailValue,
                    dynamicStyles.paymentDetailValue,
                  ]}
                >
                  {booking.id}
                </Text>
              </View>
              <Text style={[styles.paymentNote, dynamicStyles.paymentNote]}>
                Include your booking ID as the transfer reference so we can
                track your payment automatically.
              </Text>
            </View>
          )}
        </View>

        <View style={[styles.sectionCard, dynamicStyles.sectionCard]}>
          <Text style={[styles.sectionTitle, dynamicStyles.sectionTitle]}>
            Booking details
          </Text>
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, dynamicStyles.detailLabel]}>
              Move-in date
            </Text>
            <Text style={[styles.detailValue, dynamicStyles.detailValue]}>
              {formatDate(booking.moveInDate)}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, dynamicStyles.detailLabel]}>
              Escrow status
            </Text>
            <Text style={[styles.detailValue, dynamicStyles.detailValue]}>
              {booking.escrow.status}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, dynamicStyles.detailLabel]}>
              Inspection code
            </Text>
            <Text style={[styles.detailValue, dynamicStyles.detailValue]}>
              {booking.escrow.inspectionCode}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, dynamicStyles.detailLabel]}>
              Inspection deadline
            </Text>
            <Text style={[styles.detailValue, dynamicStyles.detailValue]}>
              {formatDate(booking.escrow.inspectionDeadline)}
            </Text>
          </View>
          {booking.paymentReference ? (
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, dynamicStyles.detailLabel]}>
                Payment reference
              </Text>
              <Text style={[styles.detailValue, dynamicStyles.detailValue]}>
                {booking.paymentReference}
              </Text>
            </View>
          ) : null}
        </View>

        {booking.escrow.status === "held" && !booking.escrow.isInspected && (
          <View style={[styles.sectionCard, dynamicStyles.sectionCard]}>
            <Text style={[styles.sectionTitle, dynamicStyles.sectionTitle]}>
              Complete inspection
            </Text>
            <View style={styles.inspectionBox}>
              <View style={styles.inspectionStep}>
                <View style={[styles.stepNumber, dynamicStyles.stepNumber]}>
                  <Text
                    style={[
                      styles.stepNumberText,
                      dynamicStyles.stepNumberText,
                    ]}
                  >
                    1
                  </Text>
                </View>
                <View style={styles.stepContent}>
                  <Text style={[styles.stepTitle, dynamicStyles.stepTitle]}>
                    Verify the property
                  </Text>
                  <Text
                    style={[
                      styles.stepDescription,
                      dynamicStyles.stepDescription,
                    ]}
                  >
                    Confirm that the lodge matches the description and is in
                    good condition.
                  </Text>
                </View>
              </View>

              <View style={styles.inspectionStep}>
                <View style={[styles.stepNumber, dynamicStyles.stepNumber]}>
                  <Text
                    style={[
                      styles.stepNumberText,
                      dynamicStyles.stepNumberText,
                    ]}
                  >
                    2
                  </Text>
                </View>
                <View style={styles.stepContent}>
                  <Text style={[styles.stepTitle, dynamicStyles.stepTitle]}>
                    Enter inspection code
                  </Text>
                  <Text
                    style={[
                      styles.stepDescription,
                      dynamicStyles.stepDescription,
                    ]}
                  >
                    Use code:{" "}
                    <Text
                      style={[
                        styles.codeHighlight,
                        dynamicStyles.codeHighlight,
                      ]}
                    >
                      {booking.escrow.inspectionCode}
                    </Text>
                  </Text>
                </View>
              </View>

              <View style={styles.inspectionStep}>
                <View style={[styles.stepNumber, dynamicStyles.stepNumber]}>
                  <Text
                    style={[
                      styles.stepNumberText,
                      dynamicStyles.stepNumberText,
                    ]}
                  >
                    3
                  </Text>
                </View>
                <View style={styles.stepContent}>
                  <Text style={[styles.stepTitle, dynamicStyles.stepTitle]}>
                    Confirm with landlord
                  </Text>
                  <Text
                    style={[
                      styles.stepDescription,
                      dynamicStyles.stepDescription,
                    ]}
                  >
                    Landlord must also confirm the property inspection.
                  </Text>
                </View>
              </View>

              <View style={styles.inspectionStep}>
                <View style={[styles.stepNumber, dynamicStyles.stepNumber]}>
                  <Text
                    style={[
                      styles.stepNumberText,
                      dynamicStyles.stepNumberText,
                    ]}
                  >
                    4
                  </Text>
                </View>
                <View style={styles.stepContent}>
                  <Text style={[styles.stepTitle, dynamicStyles.stepTitle]}>
                    Funds released
                  </Text>
                  <Text
                    style={[
                      styles.stepDescription,
                      dynamicStyles.stepDescription,
                    ]}
                  >
                    Payment ({formatCurrency(booking.rent)}) transfers to
                    landlord account.
                  </Text>
                </View>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.primaryButton, dynamicStyles.primaryButton]}
              onPress={() => {
                Alert.alert(
                  "Submit inspection",
                  `Enter inspection code: ${booking.escrow.inspectionCode}`,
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
              <Text style={[styles.primaryButtonText, dynamicStyles.primaryButtonText]}>
                Submit inspection confirmation
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {booking.escrow.isInspected && (
          <View style={[styles.sectionCard, dynamicStyles.sectionCard]}>
            <View style={styles.inspectionCompleteBadge}>
              <MaterialIcons
                name="check-circle"
                size={24}
                color={theme.success}
              />
              <Text
                style={[
                  styles.inspectionCompleteText,
                  dynamicStyles.inspectionCompleteText,
                ]}
              >
                Inspection completed
              </Text>
            </View>
            <Text
              style={[
                styles.inspectionCompleteDescription,
                dynamicStyles.inspectionCompleteDescription,
              ]}
            >
              Your inspection has been confirmed. Waiting for landlord
              confirmation before funds are released.
            </Text>
          </View>
        )}

        <View style={[styles.sectionCard, dynamicStyles.sectionCard]}>
          <Text style={[styles.sectionTitle, dynamicStyles.sectionTitle]}>
            Special requests
          </Text>
          <Text style={[styles.requestText, dynamicStyles.requestText]}>
            {booking.specialRequests ||
              "No special requests were added for this booking."}
          </Text>
        </View>

        <View style={[styles.sectionCard, dynamicStyles.sectionCard]}>
          <Text style={[styles.sectionTitle, dynamicStyles.sectionTitle]}>
            Escrow safety
          </Text>
          <View style={styles.bulletRow}>
            <MaterialIcons name="shield" size={18} color={theme.text} />
            <Text style={[styles.bulletText, dynamicStyles.bulletText]}>
              Funds are held until inspection is confirmed.
            </Text>
          </View>
          <View style={styles.bulletRow}>
            <MaterialIcons name="verified-user" size={18} color={theme.text} />
            <Text style={[styles.bulletText, dynamicStyles.bulletText]}>
              The booking can be tracked from the bookings tab.
            </Text>
          </View>
        </View>
      </ScrollView>

      {canCancel ? (
        <View style={[styles.footer, dynamicStyles.footer]}>
          <TouchableOpacity
            style={[
              styles.primaryButton,
              dynamicStyles.primaryButton,
              styles.destructiveButton,
              isCancelling && styles.primaryButtonDisabled,
            ]}
            onPress={handleCancel}
            disabled={isCancelling}
            activeOpacity={0.8}
          >
            {isCancelling ? (
              <ActivityIndicator color={theme.buttonText} />
            ) : (
              <Text
                style={[
                  styles.primaryButtonText,
                ]}
              >
                Cancel booking
              </Text>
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

const createDynamicStyles = (theme: ReturnType<typeof useTheme>["theme"]) =>
  StyleSheet.create({
    container: {
      backgroundColor: theme.background,
    },
    iconButton: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
    headerTitle: {
      color: theme.text,
    },
    heroCard: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
    lodgeTitle: {
      color: theme.text,
    },
    bookingId: {
      color: theme.textSecondary,
    },
    statusText: {
      color: theme.text,
    },
    sectionCard: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
    sectionTitle: {
      color: theme.text,
    },
    summaryLabel: {
      color: theme.textSecondary,
    },
    summaryValue: {
      color: theme.text,
    },
    divider: {
      backgroundColor: theme.border,
    },
    totalLabel: {
      color: theme.text,
    },
    totalValue: {
      color: theme.text,
    },
    detailLabel: {
      color: theme.textSecondary,
    },
    detailValue: {
      color: theme.text,
    },
    requestText: {
      color: theme.textSecondary,
    },
    bulletText: {
      color: theme.textSecondary,
    },
    footer: {
      backgroundColor: theme.surface,
      borderTopColor: theme.border,
    },
    primaryButton: {
      backgroundColor: theme.primary,
    },
    destructiveButton: {
      backgroundColor: theme.error,
    },
    primaryButtonText: {
      color: theme.textOn,
    },
    stateTitle: {
      color: theme.text,
    },
    statusLabel: {
      color: theme.text,
    },
    statusDescription: {
      color: theme.textSecondary,
    },
    expandButtonText: {
      color: theme.text,
    },
    paymentDetailsBox: {
      backgroundColor: theme.surfaceVariant,
    },
    paymentDetailsTitle: {
      color: theme.text,
    },
    paymentDetailLabel: {
      color: theme.textSecondary,
    },
    paymentDetailValue: {
      color: theme.text,
    },
    paymentNote: {
      color: theme.textSecondary,
    },
    stepNumber: {
      backgroundColor: theme.primary,
    },
    stepNumberText: {
      color: theme.buttonText,
    },
    stepTitle: {
      color: theme.text,
    },
    stepDescription: {
      color: theme.textSecondary,
    },
    codeHighlight: {
      backgroundColor: theme.surfaceVariant,
      color: theme.text,
    },
    inspectionCompleteText: {
      color: theme.success,
    },
    inspectionCompleteDescription: {
      color: theme.textSecondary,
    },
  });
