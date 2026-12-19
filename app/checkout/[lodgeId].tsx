import {
  useCompleteTestPaymentMutation,
  useCreateBookingMutation,
  useInitializePaymentMutation,
} from "@/api/bookings.api";
import { useGetLodgeByIdQuery } from "@/api/lodges.api";
import {
  BookingCard,
  BookingTopBar,
  PriceRow,
  PropertyThumb,
  StoryStep,
  getBookingPalette,
} from "@/components/booking/BookingPrimitives";
import { EscrowExplainerModal } from "@/components";
import { typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { useAppDispatch } from "@/store/hooks";
import { addBooking, setCurrentBooking } from "@/store/slices/bookingsSlice";
import { formatCurrency } from "@/utils/formatters";
import { MaterialIcons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const formatDateLabel = (date: Date) =>
  date.toLocaleDateString("en-NG", {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
  });

const getBookingErrorMessage = (error: unknown) => {
  const errorData = (error as any)?.data ?? error;
  const errorCode = String(errorData?.error ?? errorData?.code ?? "").trim();
  const message = String(errorData?.message ?? "").trim();

  if (errorCode === "LODGE_BOOKED") {
    return {
      title: "Lodge already booked",
      message:
        "This lodge is no longer available. Please choose another lodge or try again later.",
    };
  }

  // Prevent technical JS TypeErrors from being shown to users
  if (
    message &&
    !message.toLowerCase().includes("cannot read property") &&
    !message.toLowerCase().includes("cannot read properties")
  ) {
    return {
      title: "Booking failed",
      message,
    };
  }

  return {
    title: "Booking failed",
    message: "We couldn't complete the booking right now. Please try again.",
  };
};

export default function CheckoutScreen() {
  const {
    lodgeId,
    moveInDate: moveInDateParam,
    specialRequests: specialRequestsParam,
  } = useLocalSearchParams<{
    lodgeId: string;
    moveInDate?: string;
    specialRequests?: string;
  }>();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [createBooking, { isLoading: isCreatingBooking }] =
    useCreateBookingMutation();
  const [initializePayment, { isLoading: isInitializingPayment }] =
    useInitializePaymentMutation();
  const [completeTestPayment] = useCompleteTestPaymentMutation();
  const isLoading = isCreatingBooking || isInitializingPayment;
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date>(() => {
    if (moveInDateParam) {
      const parsed = new Date(moveInDateParam);
      if (!Number.isNaN(parsed.getTime())) {
        return parsed;
      }
    }
    return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  });
  const [specialRequests, setSpecialRequests] = useState(
    specialRequestsParam ?? "",
  );
  const [showEscrowExplainer, setShowEscrowExplainer] = useState(false);

  const {
    data: lodge,
    isLoading: lodgeLoading,
    error,
  } = useGetLodgeByIdQuery(lodgeId || "", {
    skip: !lodgeId,
  });

  const { theme, isDark } = useTheme();
  const palette = getBookingPalette(isDark);
  const [minimumDate] = useState(() => new Date());

  const serviceFee = useMemo(() => {
    if (!lodge) {
      return 0;
    }
    return lodge.serviceFee ?? 0;
  }, [lodge]);

  const agentFeePercent = lodge?.agentFeePercent ?? 0;
  const agentFee = lodge
    ? Math.round(lodge.rent * agentFeePercent) / 100
    : 0;
  const totalAmount = lodge ? lodge.rent + agentFee + serviceFee : 0;

  const handleDateChange = (_event: unknown, date?: Date) => {
    if (Platform.OS === "android") {
      setShowDatePicker(false);
    }

    if (date) {
      setSelectedDate(date);
    }
  };

  const handleConfirmBooking = async () => {
    if (!lodge) {
      return;
    }

    if (selectedDate.getTime() < Date.now()) {
      Alert.alert("Invalid date", "Move-in date must be in the future.");
      return;
    }

    try {
      const response = await createBooking({
        lodgeId: lodge.id,
        moveInDate: selectedDate.toISOString(),
        specialRequests: specialRequests.trim() || undefined,
      }).unwrap();

      // Safely extract booking object across raw or wrapped response formats
      const raw = response as any;
      const bookingData =
        raw?.booking ??
        raw?.data?.booking ??
        (raw?.data?.id ? raw.data : undefined) ??
        (raw?.id ? raw : undefined);

      const bookingId =
        bookingData?.id ??
        raw?.booking?.id ??
        raw?.data?.booking?.id ??
        raw?.data?.id ??
        raw?.id;

      let paymentUrl: string | null =
        raw?.paymentUrl ?? raw?.data?.paymentUrl ?? null;

      if (bookingData && bookingId) {
        dispatch(addBooking(bookingData));
        dispatch(setCurrentBooking(bookingData));
      }

      if (bookingId && !paymentUrl) {
        try {
          const payment = await initializePayment({ bookingId }).unwrap();
          paymentUrl = payment.paymentUrl;
          if (payment.paymentMode === "test" && payment.paymentReference) {
            Alert.alert(
              "Simulate test payment?",
              `This records a test payment of ${formatCurrency(payment.amount)}. No real money will move.`,
              [
                {
                  text: "Simulate payment",
                  onPress: async () => {
                    try {
                      await completeTestPayment(
                        payment.paymentReference,
                      ).unwrap();
                      router.replace(`/booking/${bookingId}`);
                    } catch (error: any) {
                      Alert.alert(
                        "Could not simulate payment",
                        error?.data?.message ||
                          "Please try again from the booking.",
                      );
                      router.replace(`/booking/${bookingId}`);
                    }
                  },
                },
                {
                  text: "Pay later",
                  onPress: () => router.replace(`/booking/${bookingId}`),
                },
              ],
            );
            return;
          }
        } catch (paymentError) {
          if (bookingId) {
            Alert.alert(
              "Booking saved",
              "Your reservation was created, but checkout could not start. Open the booking to try again.",
              [
                {
                  text: "View booking",
                  onPress: () => router.replace(`/booking/${bookingId}`),
                },
              ],
            );
            return;
          }
          throw paymentError;
        }
      }

      if (paymentUrl) {
        Alert.alert(
          "Continue to payment",
          "Your reservation is ready. Complete payment through checkout to update your booking status.",
          [
            {
              text: "Pay securely",
              onPress: async () => {
                try {
                  await Linking.openURL(paymentUrl);
                } catch {
                  Alert.alert(
                    "Payment link",
                    "Unable to open payment link right now.",
                  );
                }
              },
            },
            {
              text: "Pay later",
              onPress: () => {
                if (bookingId) {
                  router.replace(`/booking/${bookingId}`);
                } else {
                  router.replace("/(tabs)/bookings");
                }
              },
            },
          ],
        );
        return;
      }

      if (bookingId) {
        router.replace(`/booking/${bookingId}`);
      } else {
        router.replace("/(tabs)/bookings");
      }
    } catch (error) {
      const bookingError = getBookingErrorMessage(error);
      Alert.alert(bookingError.title, bookingError.message);
    }
  };

  if (!lodgeId)
    return (
      <SafeAreaView
        edges={["top"]}
        style={[s.screen, { backgroundColor: theme.background }]}
      >
        <View style={s.centerState}>
          <MaterialIcons name="location-off" size={44} color={theme.accent} />
          <Text style={[s.stateTitle, { color: theme.text }]}>
            No room selected
          </Text>
          <Text style={[s.stateSubtitle, { color: theme.textSecondary }]}>
            Return to the listing and choose a room to continue.
          </Text>
          <Pressable
            onPress={() => router.back()}
            style={[s.primaryButton, { backgroundColor: palette.forest }]}
          >
            <Text style={[s.primaryButtonText, { color: palette.forestText }]}>
              Go back
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  if (lodgeLoading)
    return (
      <SafeAreaView
        edges={["top"]}
        style={[s.screen, { backgroundColor: theme.background }]}
      >
        <View style={s.centerState}>
          <ActivityIndicator color={theme.accent} />
          <Text style={[s.stateTitle, { color: theme.text }]}>
            Preparing your booking
          </Text>
        </View>
      </SafeAreaView>
    );
  if (error || !lodge)
    return (
      <SafeAreaView
        edges={["top"]}
        style={[s.screen, { backgroundColor: theme.background }]}
      >
        <View style={s.centerState}>
          <MaterialIcons name="cloud-off" size={44} color={theme.accent} />
          <Text style={[s.stateTitle, { color: theme.text }]}>
            We couldn’t load this room
          </Text>
          <Text style={[s.stateSubtitle, { color: theme.textSecondary }]}>
            Check your connection and return to the listing to try again.
          </Text>
          <Pressable
            onPress={() => router.back()}
            style={[s.primaryButton, { backgroundColor: palette.forest }]}
          >
            <Text style={[s.primaryButtonText, { color: palette.forestText }]}>
              Go back
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );

  const primaryImage =
    lodge.images?.find((image) => image.isPrimary) || lodge.images?.[0];
  const place = [
    lodge.building?.name,
    lodge.unitLabel,
    lodge.campusArea,
    lodge.city,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <SafeAreaView
      edges={["top"]}
      style={[s.screen, { backgroundColor: theme.background }]}
    >
      <BookingTopBar
        title="Review your booking"
        subtitle="One last look before your reservation is created."
        onBack={() => router.back()}
      />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={s.content}
      >
        <View
          style={[
            s.hero,
            {
              backgroundColor: palette.forest,
              borderColor: palette.forestBorder,
            },
          ]}
        >
          <View style={[s.heroOrbit, { borderColor: palette.forestBorder }]} />
          <PropertyThumb uri={primaryImage?.url} size={70} />
          <View style={s.heroText}>
            <Text style={[s.heroKicker, { color: palette.forestAccent }]}>
              YOUR ROOM
            </Text>
            <Text
              numberOfLines={3}
              style={[s.heroTitle, { color: palette.forestText }]}
            >
              {lodge.title}
            </Text>
            <Text
              numberOfLines={2}
              style={[s.heroPlace, { color: palette.forestMuted }]}
            >
              {place || `${lodge.city}, ${lodge.state}`}
            </Text>
          </View>
        </View>

        <BookingCard>
          <View style={s.sectionHead}>
            <View style={[s.number, { backgroundColor: theme.accentLight }]}>
              <Text style={[s.numberText, { color: theme.accent }]}>01</Text>
            </View>
            <View>
              <Text style={[s.sectionTitle, { color: theme.text }]}>
                Choose your move-in date
              </Text>
              <Text style={[s.sectionCopy, { color: theme.textSecondary }]}>
                Your 3-day inspection window begins here.
              </Text>
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Choose move-in date"
            onPress={() => setShowDatePicker(true)}
            style={({ pressed }) => [
              s.dateButton,
              {
                backgroundColor: theme.surfaceVariant,
                borderColor: theme.border,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <View
              style={[s.dateIcon, { backgroundColor: theme.accentBlueLight }]}
            >
              <MaterialIcons name="event" size={20} color={theme.accentBlue} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.dateLabel, { color: theme.textSecondary }]}>
                MOVE-IN DATE
              </Text>
              <Text style={[s.dateValue, { color: theme.text }]}>
                {formatDateLabel(selectedDate)}
              </Text>
            </View>
            <MaterialIcons
              name="expand-more"
              size={21}
              color={theme.textSecondary}
            />
          </Pressable>
          {showDatePicker ? (
            <View>
              <DateTimePicker
                value={selectedDate}
                mode="date"
                display={Platform.OS === "ios" ? "inline" : "default"}
                minimumDate={minimumDate}
                onChange={handleDateChange}
              />
              {Platform.OS === "ios" ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setShowDatePicker(false)}
                  style={[s.done, { backgroundColor: palette.forest }]}
                >
                  <Text style={[s.doneText, { color: palette.forestText }]}>
                    Done
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </BookingCard>

        <BookingCard>
          <View style={s.sectionHead}>
            <View style={[s.number, { backgroundColor: theme.accentLight }]}>
              <Text style={[s.numberText, { color: theme.accent }]}>02</Text>
            </View>
            <View>
              <Text style={[s.sectionTitle, { color: theme.text }]}>
                A note for your host
              </Text>
              <Text style={[s.sectionCopy, { color: theme.textSecondary }]}>
                Optional — add an arrival detail or question.
              </Text>
            </View>
          </View>
          <TextInput
            accessibilityLabel="Message to landlord"
            value={specialRequests}
            onChangeText={setSpecialRequests}
            placeholder="For example: I expect to arrive in the afternoon."
            placeholderTextColor={theme.inputPlaceholder}
            multiline
            maxLength={500}
            textAlignVertical="top"
            style={[
              s.textArea,
              {
                color: theme.text,
                backgroundColor: theme.surfaceVariant,
                borderColor: theme.border,
              },
            ]}
          />
          <Text style={[s.counter, { color: theme.textSecondary }]}>
            {specialRequests.length}/500
          </Text>
        </BookingCard>

        <BookingCard>
          <View style={s.summaryHead}>
            <View>
              <Text style={[s.summaryKicker, { color: theme.accent }]}>
                BOOKING SUMMARY
              </Text>
              <Text style={[s.summaryTitle, { color: theme.text }]}>
                What you’ll pay
              </Text>
            </View>
            <MaterialIcons name="receipt-long" size={25} color={theme.accent} />
          </View>
          <PriceRow label="Annual rent" value={formatCurrency(lodge.rent)} />
          <PriceRow
            label={`Agent fee (${agentFeePercent}%)`}
            value={formatCurrency(agentFee)}
          />
          <PriceRow
            label="Kampus protection fee (3% of rent)"
            value={formatCurrency(serviceFee)}
            action={() => setShowEscrowExplainer(true)}
          />
          <View style={[s.divider, { backgroundColor: theme.border }]} />
          <PriceRow
            total
            label="Total booking amount"
            value={formatCurrency(totalAmount)}
          />
          <Text style={[s.summaryFoot, { color: theme.textSecondary }]}>
            Payment happens after the reservation is created. You can return to
            your booking if checkout is interrupted.
          </Text>
        </BookingCard>

        <View
          style={[
            s.protection,
            {
              backgroundColor: palette.forest,
              borderColor: palette.forestBorder,
            },
          ]}
        >
          <View style={s.protectionTop}>
            <View>
              <Text
                style={[s.protectionKicker, { color: palette.forestAccent }]}
              >
                WHAT HAPPENS NEXT
              </Text>
              <Text style={[s.protectionTitle, { color: palette.forestText }]}>
                A clear path to your keys.
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="How payment and inspection work"
              onPress={() => setShowEscrowExplainer(true)}
              style={[s.info, { borderColor: palette.forestBorder }]}
            >
              <MaterialIcons
                name="info-outline"
                size={18}
                color={palette.forestAccent}
              />
            </Pressable>
          </View>
          <StoryStep
            inverse
            number="STEP 01"
            icon="lock-outline"
            title="Pay through Flutterwave"
            copy="Kampus records the provider-confirmed payment against your booking."
          />
          <StoryStep
            inverse
            number="STEP 02"
            icon="visibility"
            title="Inspect the room"
            copy="Check the room and collect the keys within your inspection window."
          />
          <StoryStep
            inverse
            last
            number="STEP 03"
            icon="vpn-key"
            title="Share your private code"
            copy="Only share the code after the room and keys are in your hands."
          />
          <Text
            style={[
              s.providerNote,
              {
                color: palette.forestMuted,
                borderTopColor: palette.forestBorder,
              },
            ]}
          >
            Flutterwave processes the payment. Kampus manages the landlord
            payout and dispute review.
          </Text>
        </View>
      </ScrollView>
      <View
        style={[
          s.footer,
          { backgroundColor: theme.surface, borderTopColor: theme.border },
        ]}
      >
        <View style={s.footerPrice}>
          <Text style={[s.footerLabel, { color: theme.textSecondary }]}>
            TOTAL
          </Text>
          <Text style={[s.footerValue, { color: theme.text }]}>
            {formatCurrency(totalAmount)}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Reserve and continue to payment"
          accessibilityState={{ disabled: isLoading, busy: isLoading }}
          disabled={isLoading}
          onPress={handleConfirmBooking}
          style={({ pressed }) => [
            s.cta,
            {
              backgroundColor: palette.forest,
              opacity: isLoading ? 0.55 : pressed ? 0.78 : 1,
            },
          ]}
        >
          {isLoading ? (
            <ActivityIndicator color={palette.forestText} />
          ) : (
            <>
              <Text style={[s.ctaText, { color: palette.forestText }]}>
                Reserve & continue
              </Text>
              <MaterialIcons
                name="arrow-forward"
                size={18}
                color={palette.forestText}
              />
            </>
          )}
        </Pressable>
      </View>
      <EscrowExplainerModal
        visible={showEscrowExplainer}
        onClose={() => setShowEscrowExplainer(false)}
      />
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, paddingBottom: 112, gap: 12 },
  hero: {
    minHeight: 116,
    padding: 16,
    borderRadius: 22,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    overflow: "hidden",
  },
  heroOrbit: {
    position: "absolute",
    width: 190,
    height: 190,
    borderRadius: 95,
    borderWidth: 1,
    right: -55,
    top: -85,
  },
  heroText: { flex: 1, minWidth: 0, gap: 3 },
  heroKicker: {
    fontFamily: typography.fonts.bold,
    fontSize: 9,
    letterSpacing: 1.5,
  },
  heroTitle: {
    fontFamily: typography.fonts.extraBold,
    fontSize: 17,
    lineHeight: 22,
  },
  heroPlace: {
    fontFamily: typography.fonts.regular,
    fontSize: 10,
    lineHeight: 15,
  },
  sectionHead: { flexDirection: "row", alignItems: "center", gap: 10 },
  number: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  numberText: {
    fontFamily: typography.fonts.bold,
    fontSize: 10,
    letterSpacing: 1,
  },
  sectionTitle: {
    fontFamily: typography.fonts.bold,
    fontSize: 14,
    lineHeight: 19,
  },
  sectionCopy: {
    fontFamily: typography.fonts.regular,
    fontSize: 10,
    lineHeight: 15,
  },
  dateButton: {
    minHeight: 60,
    borderRadius: 15,
    borderWidth: 1,
    padding: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  dateIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  dateLabel: {
    fontFamily: typography.fonts.bold,
    fontSize: 8,
    letterSpacing: 1.2,
  },
  dateValue: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  done: {
    alignSelf: "flex-end",
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 11,
  },
  doneText: {
    fontFamily: typography.fonts.bold,
    fontSize: 11,
  },
  textArea: {
    minHeight: 88,
    borderWidth: 1,
    borderRadius: 15,
    padding: 12,
    fontFamily: typography.fonts.regular,
    fontSize: 12,
    lineHeight: 19,
  },
  counter: {
    fontFamily: typography.fonts.medium,
    fontSize: 9,
    textAlign: "right",
    marginTop: -8,
  },
  summaryHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  summaryKicker: {
    fontFamily: typography.fonts.bold,
    fontSize: 8,
    letterSpacing: 1.5,
  },
  summaryTitle: {
    fontFamily: typography.fonts.extraBold,
    fontSize: 18,
    letterSpacing: -0.5,
    marginTop: 4,
  },
  divider: { height: 1 },
  summaryFoot: {
    fontFamily: typography.fonts.regular,
    fontSize: 10,
    lineHeight: 15,
  },
  protection: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    gap: 6,
    overflow: "hidden",
  },
  protectionTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 5,
  },
  protectionKicker: {
    fontFamily: typography.fonts.bold,
    fontSize: 9,
    letterSpacing: 1.5,
  },
  protectionTitle: {
    fontFamily: typography.fonts.extraBold,
    fontSize: 18,
    marginTop: 5,
  },
  info: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  providerNote: {
    fontFamily: typography.fonts.regular,
    fontSize: 9,
    lineHeight: 14,
    paddingTop: 7,
    borderTopWidth: 1,
  },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    minHeight: 84,
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 22,
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
  },
  footerPrice: { minWidth: 88 },
  footerLabel: {
    fontFamily: typography.fonts.bold,
    fontSize: 7,
    letterSpacing: 1.2,
  },
  footerValue: {
    fontFamily: typography.fonts.extraBold,
    fontSize: 15,
    marginTop: 3,
  },
  cta: {
    flex: 1,
    minHeight: 48,
    borderRadius: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  ctaText: {
    fontFamily: typography.fonts.bold,
    fontSize: 12,
  },
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  stateTitle: { fontFamily: typography.fonts.bold, fontSize: 18 },
  stateSubtitle: {
    fontFamily: typography.fonts.regular,
    fontSize: 12,
    textAlign: "center",
  },
  primaryButton: {
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: 16,
  },
  primaryButtonText: {
    fontFamily: typography.fonts.bold,
    fontSize: 12,
  },
});
