import {
  useCancelBookingMutation,
  useCompleteTestPaymentMutation,
  useGetBookingByIdQuery,
  useInitializeInspectionExtensionMutation,
  useInitializePaymentMutation,
  useInitiateDisputeMutation,
  useSubmitLandlordReviewMutation,
} from "@/api/bookings.api";
import {
  BookingCard,
  BookingJourney,
  BookingStatusPill,
  BookingTopBar,
  PriceRow,
  PropertyThumb,
  StoryStep,
  getBookingPalette,
} from "@/components/booking/BookingPrimitives";
import { EscrowExplainerModal } from "@/components";
import { typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { bookingErrorMessage } from "@/utils/booking-state";
import { formatCurrency, formatDate } from "@/utils/formatters";
import { MaterialIcons } from "@expo/vector-icons";
import { requireOptionalNativeModule } from "expo";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";

const CATEGORIES = [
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
  const palette = getBookingPalette(isDark);
  const [showExplainer, setShowExplainer] = useState(false);
  const [copying, setCopying] = useState(false);
  const [copyFallback, setCopyFallback] = useState<{
    text: string;
    label: string;
  } | null>(null);
  const [showDispute, setShowDispute] = useState(false);
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [description, setDescription] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [cancelBooking, { isLoading: isCancelling }] =
    useCancelBookingMutation();
  const [initializePayment, { isLoading: isInitializingPayment }] =
    useInitializePaymentMutation();
  const [initializeExtension, { isLoading: isInitializingExtension }] =
    useInitializeInspectionExtensionMutation();
  const [completeTestPayment, { isLoading: isCompletingTestPayment }] =
    useCompleteTestPaymentMutation();
  const [initiateDispute, { isLoading: isInitiatingDispute }] =
    useInitiateDisputeMutation();
  const [submitLandlordReview, { isLoading: isSubmittingReview }] =
    useSubmitLandlordReviewMutation();
  const query = useGetBookingByIdQuery(id || "", { skip: !id });
  const booking: any =
    (query.data as any)?.data ?? (query.data as any)?.booking ?? query.data;
  const lodge = booking?.lodge;
  const image =
    lodge?.images?.find((item: any) => item.isPrimary)?.url ||
    lodge?.images?.[0]?.url ||
    lodge?.primaryImage?.url;

  async function copy(text: string, label: string) {
    if (copying) return;
    setCopying(true);
    try {
      if (
        Platform.OS !== "web" &&
        !requireOptionalNativeModule("ExpoClipboard")
      )
        throw new Error("Clipboard unavailable");
      const { setStringAsync } = await import("expo-clipboard");
      if (!(await setStringAsync(text))) throw new Error("Copy failed");
      Toast.show({ type: "success", text1: `${label} copied` });
    } catch {
      setCopyFallback({ text, label });
    } finally {
      setCopying(false);
    }
  }
  function cancel() {
    if (!booking?.id) return;
    Alert.alert(
      "Cancel reservation",
      "This releases the room for another student. You would need to create a new booking to reserve it again.",
      [
        { text: "Keep reservation", style: "cancel" },
        {
          text: "Cancel reservation",
          style: "destructive",
          onPress: async () => {
            try {
              await cancelBooking(booking.id).unwrap();
              router.replace("/(tabs)/bookings");
            } catch {
              Alert.alert(
                "Cancellation not completed",
                "We couldn't confirm the cancellation. Refresh and try again.",
              );
            }
          },
        },
      ],
    );
  }
  async function pay() {
    try {
      const result = await initializePayment({
        bookingId: booking.id,
      }).unwrap();
      if (result.paymentMode === "test" && result.paymentReference) {
        Alert.alert(
          "Simulate test payment",
          `Record a test payment of ${formatCurrency(result.amount)}? No money will move.`,
          [
            { text: "Not now", style: "cancel" },
            {
              text: "Simulate payment",
              onPress: async () => {
                try {
                  await completeTestPayment(result.paymentReference).unwrap();
                  await query.refetch();
                } catch (error: any) {
                  Alert.alert(
                    "Test payment failed",
                    error?.data?.message || "Please try again.",
                  );
                }
              },
            },
          ],
        );
        return;
      }
      if (result.paymentUrl) await Linking.openURL(result.paymentUrl);
      else await query.refetch();
    } catch (error) {
      Alert.alert(
        "Payment couldn't start",
        bookingErrorMessage(error, "Refresh the booking and try again."),
      );
    }
  }
  async function extend() {
    try {
      const result = await initializeExtension({
        bookingId: booking.id,
      }).unwrap();
      if (result.paymentMode === "test" && result.paymentReference) {
        Alert.alert(
          "Simulate one-day deferral",
          `Record a test fee of ${formatCurrency(result.amount)}? No money will move.`,
          [
            { text: "Not now", style: "cancel" },
            {
              text: "Simulate deferral",
              onPress: async () => {
                try {
                  await completeTestPayment(result.paymentReference).unwrap();
                  await query.refetch();
                } catch (error: any) {
                  Alert.alert(
                    "Deferral failed",
                    error?.data?.message || "Please try again.",
                  );
                }
              },
            },
          ],
        );
        return;
      }
      if (result.paymentUrl) await Linking.openURL(result.paymentUrl);
      else await query.refetch();
    } catch (error) {
      Alert.alert(
        "Deferral couldn't start",
        bookingErrorMessage(error, "Refresh and try again."),
      );
    }
  }
  async function submitDispute() {
    if (!description.trim()) {
      Alert.alert(
        "Tell us what happened",
        "Add a short description so support can review the issue.",
      );
      return;
    }
    try {
      await initiateDispute({
        bookingId: booking.id,
        reason: category,
        category,
        description: description.trim(),
      }).unwrap();
      setShowDispute(false);
      setDescription("");
      await query.refetch();
      Toast.show({
        type: "info",
        text1: "Report submitted",
        text2: "Landlord payout decisions are paused during review.",
      });
    } catch (error) {
      Alert.alert(
        "Report not submitted",
        bookingErrorMessage(error, "Check your connection and try again."),
      );
    }
  }

  if (!id)
    return (
      <State
        icon="receipt-long"
        title="Booking not found"
        copy="This booking link is incomplete."
        action={() => router.back()}
      />
    );
  if (query.isLoading)
    return (
      <State
        loading
        title="Opening your booking"
        copy="Getting the latest payment and inspection status."
      />
    );
  if (query.error || !booking?.id)
    return (
      <State
        icon="cloud-off"
        title="We couldn't load this booking"
        copy="Your reservation is still saved. Return to bookings and try again."
        action={() => router.back()}
      />
    );

  const status = String(booking.status || "").toUpperCase(),
    payment = String(booking.escrow?.status || "PENDING").toUpperCase(),
    disputeStatus = String(booking.dispute?.status || "").toUpperCase();
  const disputed =
    booking.escrow?.reviewRequired ||
    payment === "DISPUTED" ||
    ["OPEN", "UNDER_REVIEW"].includes(disputeStatus);
  const pending = payment === "PENDING",
    held = payment === "HELD" && !booking.escrow?.isInspected && !disputed,
    completed =
      !!booking.escrow?.isInspected ||
      ["PAYOUT_PENDING", "RELEASED"].includes(payment),
    cancelled = ["CANCELLED", "REJECTED"].includes(status);
  const canCancel = ["PENDING", "CONFIRMED", "ACTIVE"].includes(status);
  const test = booking.paymentMode === "test";
  const extension = booking.inspectionExtension;
  const extensionStatus = String(extension?.status || "").toUpperCase();
  const canExtend = !!(
    booking.canExtendInspection || booking.canResumeInspectionExtension
  );
  const current: 0 | 1 | 2 | 3 = completed ? 3 : held ? 2 : pending ? 1 : 0;
  const statusView = disputed
    ? {
        label: "Under support review",
        value: "gold" as const,
        icon: "gavel" as const,
      }
    : cancelled
      ? {
          label: status === "REJECTED" ? "Declined" : "Cancelled",
          value: "danger" as const,
          icon: "cancel" as const,
        }
      : pending
        ? {
            label: "Awaiting payment",
            value: "gold" as const,
            icon: "schedule" as const,
          }
        : held
          ? {
              label: test ? "Test payment recorded" : "Payment confirmed",
              value: "sage" as const,
              icon: "verified-user" as const,
            }
          : completed
            ? {
                label:
                  payment === "RELEASED"
                    ? "Move-in complete"
                    : "Inspection approved",
                value: "sage" as const,
                icon: "check-circle" as const,
              }
            : {
                label: "Booking updated",
                value: "neutral" as const,
                icon: "info-outline" as const,
              };
  const short = String(booking.id).split("-")[0].toUpperCase();
  const location = [
    lodge?.building?.name,
    lodge?.unitLabel,
    lodge?.campusArea,
    lodge?.city,
    lodge?.state,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <SafeAreaView
      edges={["top"]}
      style={[s.screen, { backgroundColor: theme.background }]}
    >
      <BookingTopBar
        title="Booking details"
        subtitle={`Reference #${short}`}
        onBack={() => router.back()}
        onRefresh={() => void query.refetch()}
        refreshing={query.isFetching}
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={s.content}
      >
        <BookingCard forest>
          <View
            style={[s.forestOrbit, { borderColor: palette.forestBorder }]}
          />
          <View style={s.propertyRow}>
            <PropertyThumb uri={image} size={68} />
            <View style={s.propertyText}>
              <BookingStatusPill {...statusView} />
              <Text
                numberOfLines={2}
                style={[s.propertyTitle, { color: palette.forestText }]}
              >
                {lodge?.title || "Your Kampus room"}
              </Text>
              <Text
                numberOfLines={2}
                style={[s.propertyPlace, { color: palette.forestMuted }]}
              >
                {location || "FUTMINNA"}
              </Text>
            </View>
          </View>
          <View style={[s.reference, { borderTopColor: palette.forestBorder }]}>
            <View>
              <Text style={[s.referenceLabel, { color: palette.forestMuted }]}>
                BOOKING REFERENCE
              </Text>
              <Text style={[s.referenceValue, { color: palette.forestText }]}>
                #{short}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Copy booking reference"
              onPress={() => void copy(booking.id, "Booking reference")}
              style={[s.copy, { borderColor: palette.forestBorder }]}
            >
              <MaterialIcons
                name="content-copy"
                size={15}
                color={palette.forestText}
              />
            </Pressable>
          </View>
        </BookingCard>

        <BookingCard>
          <View style={s.headingRow}>
            <View>
              <Text style={[s.eyebrow, { color: theme.accent }]}>
                YOUR BOOKING JOURNEY
              </Text>
              <Text style={[s.cardTitle, { color: theme.text }]}>
                From reservation to keys
              </Text>
            </View>
            <MaterialIcons name="route" size={23} color={theme.accent} />
          </View>
          <BookingJourney current={current} />
          <Text style={[s.statusCopy, { color: theme.textSecondary }]}>
            {disputed
              ? "Support is reviewing your report. Payout decisions remain paused until the review is resolved."
              : pending
                ? "Your room is reserved. Complete payment to continue to inspection."
                : held
                  ? "Arrange your visit, inspect the room, collect the keys, then share your private code with the host."
                  : completed
                    ? "Your inspection has been approved and the booking has moved to its final stage."
                    : cancelled
                      ? "This reservation is no longer active."
                      : "Open this booking anytime to see its latest status."}
          </Text>
        </BookingCard>

        {pending && !cancelled ? (
          <View
            style={[
              s.nextCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <View style={[s.nextHeader, { backgroundColor: palette.forest }]}>
              <View
                style={[s.nextIcon, { backgroundColor: palette.clay }]}
              >
                <MaterialIcons
                  name="credit-card"
                  size={23}
                  color={palette.clayText}
                />
              </View>
              <View style={s.nextHeading}>
                <Text style={[s.nextEyebrow, { color: palette.forestAccent }]}>
                  PAYMENT REQUIRED
                </Text>
                <Text style={[s.nextTitle, { color: palette.forestText }]}>
                  Complete your payment
                </Text>
              </View>
            </View>
            <View style={s.nextBody}>
              <Text style={[s.nextCopy, { color: theme.textSecondary }]}>
                {test
                  ? "Continue to the test checkout. No money will move."
                  : "Continue to Flutterwave. We’ll update this booking when your payment is confirmed."}
              </Text>
              <View
                style={[
                  s.nextAmount,
                  { backgroundColor: theme.surfaceVariant },
                ]}
              >
                <View style={s.nextAmountCopy}>
                  <Text
                    style={[s.nextAmountLabel, { color: theme.textSecondary }]}
                  >
                    TOTAL DUE
                  </Text>
                  <Text
                    style={[s.nextAmountHint, { color: theme.textTertiary }]}
                  >
                    Rent and booking fees
                  </Text>
                </View>
                <Text style={[s.nextAmountValue, { color: theme.text }]}>
                  {formatCurrency(booking.totalAmount)}
                </Text>
              </View>
            </View>
          </View>
        ) : null}

        {held || completed ? (
          <BookingCard>
            <View style={s.headingRow}>
              <View>
                <Text style={[s.eyebrow, { color: theme.accent }]}>
                  MOVE-IN & INSPECTION
                </Text>
                <Text style={[s.cardTitle, { color: theme.text }]}>
                  {completed
                    ? "Inspection approved"
                    : "Your private handover code"}
                </Text>
              </View>
              <MaterialIcons
                name={completed ? "check-circle" : "vpn-key"}
                size={25}
                color={completed ? theme.accentBlue : theme.accent}
              />
            </View>
            {!completed ? (
              <View
                style={[
                  s.codeTicket,
                  { backgroundColor: theme.goldLight, borderColor: theme.gold },
                ]}
              >
                <Text style={[s.codeLabel, { color: theme.accentText }]}>
                  STUDENT INSPECTION CODE
                </Text>
                <Text
                  selectable
                  testID="inspection-code"
                  adjustsFontSizeToFit
                  numberOfLines={1}
                  style={[s.code, { color: theme.text }]}
                >
                  {booking.escrow?.inspectionCode || "Unavailable"}
                </Text>
                {booking.escrow?.inspectionCode ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Copy inspection code"
                    onPress={() =>
                      void copy(
                        booking.escrow.inspectionCode,
                        "Inspection code",
                      )
                    }
                    style={[s.codeCopy, { backgroundColor: theme.gold }]}
                  >
                    <MaterialIcons
                      name="content-copy"
                      size={14}
                      color={isDark ? theme.textOn : theme.text}
                    />
                    <Text
                      style={[
                        s.codeCopyText,
                        { color: isDark ? theme.textOn : theme.text },
                      ]}
                    >
                      Copy code
                    </Text>
                  </Pressable>
                ) : null}
                <Text style={[s.codeWarning, { color: theme.textSecondary }]}>
                  Keep this private until you have inspected the room and
                  received the keys.
                </Text>
              </View>
            ) : null}
            <View style={s.dateGrid}>
              <View
                style={[s.dateCell, { backgroundColor: theme.surfaceVariant }]}
              >
                <Text style={[s.dateCellLabel, { color: theme.textSecondary }]}>
                  MOVE-IN
                </Text>
                <Text style={[s.dateCellValue, { color: theme.text }]}>
                  {formatDate(booking.moveInDate)}
                </Text>
              </View>
              <View
                style={[s.dateCell, { backgroundColor: theme.surfaceVariant }]}
              >
                <Text style={[s.dateCellLabel, { color: theme.textSecondary }]}>
                  INSPECTION DEADLINE
                </Text>
                <Text style={[s.dateCellValue, { color: theme.text }]}>
                  {booking.escrow?.inspectionDeadline
                    ? formatDate(booking.escrow.inspectionDeadline)
                    : "Not set"}
                </Text>
              </View>
            </View>
            {(canExtend || extensionStatus) && !completed ? (
              <View
                style={[
                  s.extension,
                  {
                    borderColor: theme.border,
                    backgroundColor: theme.surfaceVariant,
                  },
                ]}
              >
                <View style={s.extensionTop}>
                  <MaterialIcons
                    name="more-time"
                    size={21}
                    color={theme.accent}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={[s.extensionTitle, { color: theme.text }]}>
                      Need another day?
                    </Text>
                    <Text
                      style={[s.extensionCopy, { color: theme.textSecondary }]}
                    >
                      {extensionStatus === "PAID"
                        ? `Deferral ${extension?.paidCount || 1} of 4 is active.`
                        : extensionStatus === "PENDING"
                          ? "Today's deferral is waiting for payment."
                          : `Add one calendar day for ${formatCurrency(booking.inspectionExtensionFee ?? 1000)}. Up to four deferrals.`}
                    </Text>
                  </View>
                </View>
                {canExtend ? (
                  <Pressable
                    accessibilityRole="button"
                    disabled={isInitializingExtension}
                    onPress={() => void extend()}
                    style={[s.outlineAction, { borderColor: theme.accent }]}
                  >
                    {isInitializingExtension ? (
                      <ActivityIndicator size="small" color={theme.accent} />
                    ) : (
                      <Text
                        style={[s.outlineActionText, { color: theme.accent }]}
                      >
                        {extensionStatus === "PENDING"
                          ? "Resume deferral"
                          : "Defer by one day"}
                      </Text>
                    )}
                  </Pressable>
                ) : null}
              </View>
            ) : null}
            {!completed && !disputed ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setShowDispute(true)}
                style={[s.report, { backgroundColor: theme.errorLight }]}
              >
                <MaterialIcons
                  name="report-problem"
                  size={17}
                  color={theme.error}
                />
                <Text style={[s.reportText, { color: theme.error }]}>
                  Something is wrong with the room
                </Text>
                <MaterialIcons
                  name="arrow-forward"
                  size={16}
                  color={theme.error}
                />
              </Pressable>
            ) : null}
          </BookingCard>
        ) : null}

        {disputed ? (
          <BookingCard>
            <View style={s.headingRow}>
              <View
                style={[s.reviewIcon, { backgroundColor: theme.goldLight }]}
              >
                <MaterialIcons
                  name="gavel"
                  size={22}
                  color={theme.accentText}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[s.cardTitle, { color: theme.text }]}>
                  Your report is being reviewed
                </Text>
                <Text style={[s.statusCopy, { color: theme.textSecondary }]}>
                  Kampus has paused the payout decision while support reviews
                  the booking issue.
                </Text>
              </View>
            </View>
          </BookingCard>
        ) : null}

        <BookingCard>
          <View style={s.headingRow}>
            <View>
              <Text style={[s.eyebrow, { color: theme.accent }]}>
                PAYMENT SUMMARY
              </Text>
              <Text style={[s.cardTitle, { color: theme.text }]}>
                Your booking total
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="How payment and inspection work"
              onPress={() => setShowExplainer(true)}
              style={[s.smallInfo, { backgroundColor: theme.surfaceVariant }]}
            >
              <MaterialIcons
                name="info-outline"
                size={18}
                color={theme.accent}
              />
            </Pressable>
          </View>
          <PriceRow label="Annual rent" value={formatCurrency(booking.rent)} />
          <PriceRow
            label={`Agent fee (${booking.agentFeePercent ?? 0}%)`}
            value={formatCurrency(booking.agentFee ?? 0)}
          />
          <PriceRow
            label="Kampus protection fee (3% of rent)"
            value={formatCurrency(booking.serviceFee)}
          />
          <View style={[s.divider, { backgroundColor: theme.border }]} />
          <PriceRow
            total
            label="Total booking amount"
            value={formatCurrency(booking.totalAmount)}
          />
          {test ? (
            <View style={[s.testBadge, { backgroundColor: theme.accentLight }]}>
              <MaterialIcons name="science" size={16} color={theme.accent} />
              <Text style={[s.testText, { color: theme.accent }]}>
                Test mode — no money moves
              </Text>
            </View>
          ) : null}
        </BookingCard>

        {(booking.canReview || booking.landlordReview) && (
          <BookingCard>
            <Text style={[s.eyebrow, { color: theme.accent }]}>YOUR HOST REVIEW</Text>
            {booking.landlordReview ? (
              <>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 8 }}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <MaterialIcons key={star} name={star <= booking.landlordReview.rating ? "star" : "star-border"} size={20} color={theme.gold} />
                  ))}
                  <Text style={[s.requestText, { color: theme.text }]}>{booking.landlordReview.rating}/5</Text>
                </View>
                {booking.landlordReview.comment ? <Text style={[s.requestText, { color: theme.text, marginTop: 8 }]}>{booking.landlordReview.comment}</Text> : null}
                <Text style={[s.statusCopy, { color: theme.textSecondary, marginTop: 8 }]}>Verified review from your Kampus booking.</Text>
              </>
            ) : (
              <>
                <Text style={[s.statusCopy, { color: theme.textSecondary, marginTop: 6 }]}>Share your experience, including any mismatch or issue. Your review is separate from any support dispute.</Text>
                <View style={{ flexDirection: "row", gap: 8, marginVertical: 12 }}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Pressable key={star} accessibilityRole="button" accessibilityLabel={`${star} star${star === 1 ? "" : "s"}`} onPress={() => setReviewRating(star)}>
                      <MaterialIcons name={star <= reviewRating ? "star" : "star-border"} size={30} color={theme.gold} />
                    </Pressable>
                  ))}
                </View>
                <TextInput
                  value={reviewComment}
                  onChangeText={setReviewComment}
                  placeholder="Add a comment (optional)"
                  placeholderTextColor={theme.textTertiary}
                  maxLength={2000}
                  multiline
                  style={{ minHeight: 90, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: theme.border, color: theme.text, backgroundColor: theme.surfaceVariant, textAlignVertical: "top" }}
                />
                <Pressable
                  accessibilityRole="button"
                  disabled={isSubmittingReview}
                  onPress={async () => {
                    try {
                      await submitLandlordReview({ bookingId: booking.id, rating: reviewRating, comment: reviewComment.trim() || undefined }).unwrap();
                      setReviewComment("");
                      await query.refetch();
                      Toast.show({ type: "success", text1: "Review submitted", text2: "Thanks for sharing your experience." });
                    } catch (error: any) {
                      Toast.show({ type: "error", text1: "Could not submit review", text2: error?.data?.message || "Please try again." });
                    }
                  }}
                  style={{ marginTop: 12, minHeight: 48, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: isSubmittingReview ? theme.textTertiary : theme.primary }}
                >
                  <Text style={{ color: theme.buttonText, fontWeight: "700" }}>{isSubmittingReview ? "Submitting…" : "Submit review"}</Text>
                </Pressable>
              </>
            )}
          </BookingCard>
        )}

        {booking.specialRequests ? (
          <BookingCard>
            <Text style={[s.eyebrow, { color: theme.accent }]}>
              NOTE TO YOUR HOST
            </Text>
            <Text style={[s.requestText, { color: theme.text }]}>
              “{booking.specialRequests}”
            </Text>
          </BookingCard>
        ) : null}

        <View
          style={[
            s.process,
            {
              backgroundColor: palette.forest,
              borderColor: palette.forestBorder,
            },
          ]}
        >
          <Text style={[s.processEyebrow, { color: palette.forestAccent }]}>
            PAYMENT & INSPECTION
          </Text>
          <Text style={[s.processTitle, { color: palette.forestText }]}>
            Why the code matters.
          </Text>
          <StoryStep
            inverse
            number="01"
            icon="visibility"
            title="See the room yourself"
            copy="Compare the room, facilities, and access with the listing."
          />
          <StoryStep
            inverse
            number="02"
            icon="vpn-key"
            title="Receive the keys"
            copy="Make sure access is handed over before you approve."
          />
          <StoryStep
            inverse
            last
            number="03"
            icon="verified-user"
            title="Approve with your code"
            copy="The host enters your private code to record inspection approval."
          />
        </View>
      </ScrollView>

      {!cancelled ? (
        <View
          style={[
            s.footer,
            { backgroundColor: theme.surface, borderTopColor: theme.border },
          ]}
        >
          {pending && booking.escrowCheckoutEnabled ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                test ? "Simulate test payment" : "Continue to payment"
              }
              disabled={isInitializingPayment || isCompletingTestPayment}
              onPress={() => void pay()}
              style={({ pressed }) => [
                s.primary,
                {
                  backgroundColor: palette.forest,
                  borderColor: palette.forestBorder,
                  opacity:
                    isInitializingPayment || isCompletingTestPayment
                      ? 0.55
                      : pressed
                        ? 0.78
                        : 1,
                },
              ]}
            >
              {isInitializingPayment ? (
                <ActivityIndicator color={palette.forestText} />
              ) : (
                <>
                  <MaterialIcons
                    name={test ? "science" : "lock"}
                    size={17}
                    color={palette.forestText}
                  />
                  <Text style={[s.primaryText, { color: palette.forestText }]}>
                    {test ? "Simulate test payment" : "Continue to payment"} ·{" "}
                    {formatCurrency(booking.totalAmount)}
                  </Text>
                </>
              )}
            </Pressable>
          ) : pending ? (
            <Text style={[s.unavailable, { color: theme.textSecondary }]}>
              Checkout is temporarily unavailable. Your reservation is saved.
            </Text>
          ) : disputed ? (
            <View
              style={[s.reviewFooter, { backgroundColor: theme.goldLight }]}
            >
              <MaterialIcons
                name="hourglass-top"
                size={17}
                color={theme.accentText}
              />
              <Text style={[s.reviewFooterText, { color: theme.accentText }]}>
                Support review in progress
              </Text>
            </View>
          ) : (
            <Text style={[s.unavailable, { color: theme.textSecondary }]}>
              {completed
                ? "Inspection recorded. Keep this booking for your records."
                : "Inspect the room and collect the keys before sharing your code."}
            </Text>
          )}
          {canCancel && !disputed ? (
            <Pressable
              accessibilityRole="button"
              disabled={isCancelling}
              onPress={cancel}
              style={s.cancel}
            >
              {isCancelling ? (
                <ActivityIndicator size="small" color={theme.error} />
              ) : (
                <Text style={[s.cancelText, { color: theme.error }]}>
                  Cancel reservation
                </Text>
              )}
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <Modal
        transparent
        visible={!!copyFallback}
        animationType="fade"
        onRequestClose={() => setCopyFallback(null)}
      >
        <View style={s.backdrop}>
          <View style={[s.modalCard, { backgroundColor: theme.surface }]}>
            <Text style={[s.modalTitle, { color: theme.text }]}>
              Copy {copyFallback?.label}
            </Text>
            <Text
              selectable
              style={[
                s.fallbackValue,
                { color: theme.text, backgroundColor: theme.surfaceVariant },
              ]}
            >
              {copyFallback?.text}
            </Text>
            <Pressable
              onPress={() => setCopyFallback(null)}
              style={[
                s.primary,
                {
                  backgroundColor: palette.forest,
                  borderColor: palette.forestBorder,
                },
              ]}
            >
              <Text style={[s.primaryText, { color: palette.forestText }]}>
                Done
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      <Modal
        transparent
        visible={showDispute}
        animationType="slide"
        onRequestClose={() => setShowDispute(false)}
      >
        <View style={s.sheetBackdrop}>
          <View style={[s.sheet, { backgroundColor: theme.surface }]}>
            <View style={[s.handle, { backgroundColor: theme.border }]} />
            <View style={s.sheetHeader}>
              <View>
                <Text style={[s.eyebrow, { color: theme.accent }]}>
                  REPORT A BOOKING ISSUE
                </Text>
                <Text style={[s.modalTitle, { color: theme.text }]}>
                  What went wrong?
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close report form"
                onPress={() => setShowDispute(false)}
              >
                <MaterialIcons
                  name="close"
                  size={22}
                  color={theme.textSecondary}
                />
              </Pressable>
            </View>
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <View style={s.categories}>
                {CATEGORIES.map((item) => (
                  <Pressable
                    key={item}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: category === item }}
                    onPress={() => setCategory(item)}
                    style={[
                      s.category,
                      {
                        backgroundColor:
                          category === item
                            ? theme.accentLight
                            : theme.surfaceVariant,
                        borderColor:
                          category === item ? theme.accent : theme.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        s.categoryText,
                        {
                          color:
                            category === item
                              ? theme.accent
                              : theme.textSecondary,
                        },
                      ]}
                    >
                      {item}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Text style={[s.fieldLabel, { color: theme.text }]}>
                Describe the issue
              </Text>
              <TextInput
                accessibilityLabel="Describe booking issue"
                value={description}
                onChangeText={setDescription}
                maxLength={1000}
                multiline
                textAlignVertical="top"
                placeholder="Include what you found and what the landlord said."
                placeholderTextColor={theme.inputPlaceholder}
                style={[
                  s.issueInput,
                  {
                    backgroundColor: theme.surfaceVariant,
                    borderColor: theme.border,
                    color: theme.text,
                  },
                ]}
              />
              <Pressable
                accessibilityRole="button"
                disabled={isInitiatingDispute}
                onPress={() => void submitDispute()}
                style={[
                  s.primary,
                  {
                    marginTop: 14,
                    backgroundColor: palette.forest,
                    borderColor: palette.forestBorder,
                  },
                ]}
              >
                {isInitiatingDispute ? (
                  <ActivityIndicator color={palette.forestText} />
                ) : (
                  <Text style={[s.primaryText, { color: palette.forestText }]}>
                    Submit for support review
                  </Text>
                )}
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>
      <EscrowExplainerModal
        visible={showExplainer}
        onClose={() => setShowExplainer(false)}
      />
    </SafeAreaView>
  );
}

function State({
  icon,
  title,
  copy,
  action,
  loading,
}: {
  icon?: any;
  title: string;
  copy: string;
  action?: () => void;
  loading?: boolean;
}) {
  const { theme } = useTheme();
  return (
    <SafeAreaView
      edges={["top"]}
      style={[s.screen, { backgroundColor: theme.background }]}
    >
      <View style={s.center}>
        {loading ? (
          <ActivityIndicator color={theme.accent} />
        ) : (
          <MaterialIcons
            name={icon || "hourglass-empty"}
            size={43}
            color={theme.accent}
          />
        )}
        <Text style={[s.modalTitle, { color: theme.text }]}>{title}</Text>
        <Text
          style={[
            s.statusCopy,
            { color: theme.textSecondary, textAlign: "center" },
          ]}
        >
          {copy}
        </Text>
        {action ? (
          <Pressable
            onPress={action}
            style={[
              s.primary,
              {
                backgroundColor: theme.button,
                borderColor: theme.buttonOutline,
              },
            ]}
          >
            <Text style={[s.primaryText, { color: theme.buttonText }]}>
              Go back
            </Text>
          </Pressable>
        ) : null}
      </View>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, paddingBottom: 132, gap: 12 },
  forestOrbit: {
    position: "absolute",
    width: 190,
    height: 190,
    borderRadius: 95,
    borderWidth: 1,
    right: -70,
    top: -100,
  },
  propertyRow: { flexDirection: "row", gap: 11, alignItems: "center" },
  propertyText: { flex: 1, minWidth: 0, gap: 4 },
  propertyTitle: {
    fontFamily: typography.fonts.extraBold,
    fontSize: 17,
    lineHeight: 22,
  },
  propertyPlace: {
    fontFamily: typography.fonts.regular,
    fontSize: 10,
    lineHeight: 15,
  },
  reference: {
    borderTopWidth: 1,
    paddingTop: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  referenceLabel: {
    fontFamily: typography.fonts.bold,
    fontSize: 9,
    letterSpacing: 1.2,
  },
  referenceValue: {
    fontFamily: typography.fonts.bold,
    fontSize: 12,
    marginTop: 3,
  },
  copy: {
    width: 38,
    height: 38,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  headingRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  eyebrow: {
    fontFamily: typography.fonts.bold,
    fontSize: 9,
    letterSpacing: 1.4,
  },
  cardTitle: {
    fontFamily: typography.fonts.extraBold,
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: -0.4,
    marginTop: 4,
  },
  statusCopy: {
    fontFamily: typography.fonts.regular,
    fontSize: 11,
    lineHeight: 17,
  },
  nextCard: {
    borderWidth: 1,
    borderRadius: 24,
    overflow: "hidden",
  },
  nextHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
  },
  nextHeading: { flex: 1, minWidth: 0, gap: 5 },
  nextBody: {
    padding: 16,
    gap: 14,
  },
  nextEyebrow: {
    fontFamily: typography.fonts.bold,
    fontSize: 9,
    letterSpacing: 1.4,
  },
  nextTitle: {
    fontFamily: typography.fonts.extraBold,
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: -0.3,
  },
  nextIcon: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  nextCopy: {
    fontFamily: typography.fonts.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  nextAmount: {
    borderRadius: 16,
    paddingHorizontal: 13,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  nextAmountCopy: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  nextAmountLabel: {
    fontFamily: typography.fonts.bold,
    fontSize: 9,
    letterSpacing: 1.2,
  },
  nextAmountHint: {
    fontFamily: typography.fonts.regular,
    fontSize: 9,
    lineHeight: 13,
  },
  nextAmountValue: {
    fontFamily: typography.fonts.extraBold,
    fontSize: 17,
    lineHeight: 23,
    flexShrink: 0,
  },
  codeTicket: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: 20,
    padding: 14,
    gap: 8,
  },
  codeLabel: {
    fontFamily: typography.fonts.bold,
    fontSize: 9,
    letterSpacing: 1.5,
  },
  code: {
    fontFamily: typography.fonts.extraBold,
    fontSize: 23,
    letterSpacing: 1.5,
  },
  codeCopy: {
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  codeCopyText: {
    fontFamily: typography.fonts.bold,
    fontSize: 9,
  },
  codeWarning: {
    fontFamily: typography.fonts.regular,
    fontSize: 9,
    lineHeight: 15,
  },
  dateGrid: { flexDirection: "row", gap: 9 },
  dateCell: { flex: 1, padding: 10, borderRadius: 13, gap: 4 },
  dateCellLabel: {
    fontFamily: typography.fonts.bold,
    fontSize: 8,
    letterSpacing: 1,
  },
  dateCellValue: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 11,
    lineHeight: 16,
  },
  extension: { borderWidth: 1, borderRadius: 15, padding: 12, gap: 9 },
  extensionTop: { flexDirection: "row", gap: 10 },
  extensionTitle: { fontFamily: typography.fonts.bold, fontSize: 12 },
  extensionCopy: {
    fontFamily: typography.fonts.regular,
    fontSize: 9,
    lineHeight: 15,
  },
  outlineAction: {
    minHeight: 42,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  outlineActionText: { fontFamily: typography.fonts.bold, fontSize: 10 },
  report: {
    minHeight: 42,
    borderRadius: 14,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  reportText: { flex: 1, fontFamily: typography.fonts.bold, fontSize: 10 },
  reviewIcon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  smallInfo: {
    width: 38,
    height: 38,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  divider: { height: 1 },
  testBadge: {
    padding: 10,
    borderRadius: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  testText: { fontFamily: typography.fonts.bold, fontSize: 9 },
  requestText: {
    fontFamily: typography.fonts.medium,
    fontSize: 12,
    lineHeight: 20,
  },
  process: { padding: 16, borderRadius: 22, borderWidth: 1 },
  processEyebrow: {
    fontFamily: typography.fonts.bold,
    fontSize: 9,
    letterSpacing: 1.4,
  },
  processTitle: {
    fontFamily: typography.fonts.extraBold,
    fontSize: 18,
    marginTop: 4,
    marginBottom: 11,
  },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 9,
    paddingBottom: 21,
    gap: 7,
  },
  primary: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryText: {
    fontFamily: typography.fonts.bold,
    fontSize: 11,
    textAlign: "center",
  },
  cancel: { minHeight: 33, alignItems: "center", justifyContent: "center" },
  cancelText: { fontFamily: typography.fonts.bold, fontSize: 9 },
  unavailable: {
    fontFamily: typography.fonts.medium,
    fontSize: 9,
    lineHeight: 15,
    textAlign: "center",
  },
  reviewFooter: {
    minHeight: 48,
    borderRadius: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  reviewFooterText: { fontFamily: typography.fonts.bold, fontSize: 10 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
    gap: 13,
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(17,23,19,.64)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  modalCard: {
    width: "100%",
    maxWidth: 420,
    borderRadius: 24,
    padding: 20,
    gap: 14,
  },
  modalTitle: {
    fontFamily: typography.fonts.extraBold,
    fontSize: 19,
    letterSpacing: -0.4,
  },
  fallbackValue: {
    padding: 14,
    borderRadius: 14,
    fontFamily: typography.fonts.semiBold,
    fontSize: 11,
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: "rgba(17,23,19,.62)",
    justifyContent: "flex-end",
  },
  sheet: {
    maxHeight: "91%",
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    padding: 20,
    paddingBottom: 28,
  },
  handle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 18,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  categories: { gap: 8, marginBottom: 17 },
  category: { borderWidth: 1, borderRadius: 14, padding: 12 },
  categoryText: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 10,
    lineHeight: 15,
  },
  fieldLabel: {
    fontFamily: typography.fonts.bold,
    fontSize: 11,
    marginBottom: 8,
  },
  issueInput: {
    minHeight: 112,
    borderWidth: 1,
    borderRadius: 16,
    padding: 13,
    fontFamily: typography.fonts.regular,
    fontSize: 11,
    lineHeight: 18,
  },
});
