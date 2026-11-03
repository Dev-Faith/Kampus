import { useCompleteTestPaymentMutation, useCreateBookingMutation, useInitializePaymentMutation } from "@/api/bookings.api";
import { useGetLodgeByIdQuery } from "@/api/lodges.api";
import { useTheme } from "@/contexts/ThemeContext";
import { useAppDispatch } from "@/store/hooks";
import { addBooking, setCurrentBooking } from "@/store/slices/bookingsSlice";
import { formatCurrency } from "@/utils/formatters";
import { EscrowExplainerModal } from "@/components";
import { Button } from "@/components/ui";
import { MaterialIcons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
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
  const [createBooking, { isLoading: isCreatingBooking }] = useCreateBookingMutation();
  const [initializePayment, { isLoading: isInitializingPayment }] = useInitializePaymentMutation();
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

  const { isDark, toggleTheme, theme } = useTheme();

  const dynamicStyles = useMemo(() => createDynamicStyles(theme), [theme]);

  const serviceFee = useMemo(() => {
    if (!lodge) {
      return 0;
    }
    return lodge.serviceFee ?? 0;
  }, [lodge]);

  const totalAmount = lodge ? lodge.rent + serviceFee : 0;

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

      let paymentUrl: string | null = raw?.paymentUrl ?? raw?.data?.paymentUrl ?? null;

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
                      await completeTestPayment(payment.paymentReference).unwrap();
                      router.replace(`/booking/${bookingId}`);
                    } catch (error: any) {
                      Alert.alert("Could not simulate payment", error?.data?.message || "Please try again from the booking.");
                      router.replace(`/booking/${bookingId}`);
                    }
                  },
                },
                { text: "Pay later", onPress: () => router.replace(`/booking/${bookingId}`) },
              ],
            );
            return;
          }
        } catch (paymentError) {
          if (bookingId) {
            Alert.alert(
              "Booking saved",
              "Your reservation was created, but checkout could not start. Open the booking to try again.",
              [{ text: "View booking", onPress: () => router.replace(`/booking/${bookingId}`) }],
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

  if (!lodgeId) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={styles.centerState}>
          <MaterialIcons name="error-outline" size={48} color="#F44336" />
          <Text style={styles.stateTitle}>Missing lodge</Text>
          <Text style={styles.stateSubtitle}>
            No lodge was selected for checkout.
          </Text>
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

  if (lodgeLoading) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color="#201B17" />
          <Text style={styles.stateTitle}>Loading checkout</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error || !lodge) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={styles.centerState}>
          <MaterialIcons name="error-outline" size={48} color="#F44336" />
          <Text style={styles.stateTitle}>Unable to load lodge</Text>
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

  const primaryImage =
    lodge.images?.find((image) => image.isPrimary) || lodge.images?.[0];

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
            Checkout
          </Text>
          <View style={styles.iconButtonSpacer} />
        </View>

        <View style={[styles.heroCard, dynamicStyles.heroCard]}>
          {primaryImage ? (
            <Image
              source={primaryImage.url}
              style={styles.heroImage}
              contentFit="cover"
            />
          ) : (
            <View style={[styles.heroImage, styles.heroPlaceholder]}>
              <MaterialIcons
                name="image-not-supported"
                size={40}
                color="#bbb"
              />
            </View>
          )}
          <View style={[styles.heroMeta]}>
            <Text style={[styles.lodgeTitle, dynamicStyles.lodgeTitle]}>
              {lodge.title}
            </Text>
            <Text style={[styles.locationText, dynamicStyles.locationText]}>
              {lodge.city}, {lodge.state}
            </Text>
          </View>
        </View>

        <View style={[styles.sectionCard, dynamicStyles.sectionCard]}>
          <Text style={[styles.sectionTitle, dynamicStyles.sectionTitle]}>
            Booking summary
          </Text>
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryLabel, dynamicStyles.summaryLabel]}>
              Rent
            </Text>
            <Text style={[styles.summaryValue, dynamicStyles.summaryValue]}>
              {formatCurrency(lodge.rent)}
            </Text>
          </View>
          <View style={styles.summaryRow}>
            <TouchableOpacity
              style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
              onPress={() => setShowEscrowExplainer(true)}
              activeOpacity={0.7}
            >
              <Text style={[styles.summaryLabel, dynamicStyles.summaryLabel]}>
                Payment & Inspection Tracking
              </Text>
              <MaterialIcons
                name="info-outline"
                size={14}
                color={theme.primary}
              />
            </TouchableOpacity>
            <Text style={[styles.summaryValue, dynamicStyles.summaryValue]}>
              {formatCurrency(serviceFee)}
            </Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.summaryRow}>
            <Text style={[styles.totalLabel, dynamicStyles.totalLabel]}>
              Total
            </Text>
            <Text style={[styles.totalValue, dynamicStyles.totalValue]}>
              {formatCurrency(totalAmount)}
            </Text>
          </View>
        </View>

        <View style={[styles.sectionCard, dynamicStyles.sectionCard]}>
          <Text style={[styles.sectionTitle, dynamicStyles.sectionTitle]}>
            Move-in date
          </Text>
          <TouchableOpacity
            style={[styles.datePickerButton, dynamicStyles.datePickerButton]}
            onPress={() => setShowDatePicker(true)}
            activeOpacity={0.8}
          >
            <MaterialIcons name="event" size={20} color={theme.text} />
            <View style={styles.dateTextGroup}>
              <Text style={[styles.dateLabel, dynamicStyles.dateLabel]}>
                Select a date
              </Text>
              <Text style={[styles.dateValue, dynamicStyles.dateValue]}>
                {formatDateLabel(selectedDate)}
              </Text>
            </View>
            <MaterialIcons name="chevron-right" size={20} color={theme.text} />
          </TouchableOpacity>
          {showDatePicker && (
            <View style={styles.pickerWrapper}>
              <DateTimePicker
                value={selectedDate}
                mode="date"
                display={Platform.OS === "ios" ? "inline" : "default"}
                minimumDate={new Date()}
                onChange={handleDateChange}
              />
              {Platform.OS === "ios" && (
                <TouchableOpacity
                  style={[
                    styles.pickerDoneButton,
                    dynamicStyles.pickerDoneButton,
                  ]}
                  onPress={() => setShowDatePicker(false)}
                >
                  <Text
                    style={[
                      styles.pickerDoneText,
                      dynamicStyles.pickerDoneText,
                    ]}
                  >
                    Done
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>

        <View style={[styles.sectionCard, dynamicStyles.sectionCard]}>
          <Text style={[styles.sectionTitle, dynamicStyles.sectionTitle]}>
            Special requests
          </Text>
          <TextInput
            value={specialRequests}
            onChangeText={setSpecialRequests}
            placeholder="Anything the landlord should know?"
            placeholderTextColor="#999"
            style={[styles.textArea, dynamicStyles.textArea]}
            multiline
            numberOfLines={5}
            textAlignVertical="top"
          />
        </View>

        {/* Kampus Escrow Protection Guarantee Card */}
        <View
          style={[
            styles.sectionCard,
            dynamicStyles.sectionCard,
            {
              backgroundColor: isDark ? "#1E293B" : "#F0FDF4",
              borderColor: isDark ? "#334155" : "#BBF7D0",
              borderWidth: 1.5,
            },
          ]}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12 }}>
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: isDark ? "#0F172A" : "#DCFCE7",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <MaterialIcons
                name="verified-user"
                size={22}
                color={isDark ? "#4ADE80" : "#16A34A"}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontSize: 16,
                  fontFamily: "Atkinson-Bold",
                  color: isDark ? "#F1F5F9" : "#14532D",
                }}
              >
                Payment & Inspection Tracking
              </Text>
              <Text
                style={{
                  fontSize: 12,
                  fontFamily: "Atkinson-Regular",
                  color: isDark ? "#94A3B8" : "#166534",
                }}
              >
                Zero-risk student housing protection
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setShowEscrowExplainer(true)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 2,
                paddingHorizontal: 8,
                paddingVertical: 4,
                borderRadius: 12,
                backgroundColor: isDark ? "#0F172A" : "#DCFCE7",
                borderWidth: 1,
                borderColor: isDark ? "#1E293B" : "#BBF7D0",
              }}
              activeOpacity={0.7}
            >
              <Text
                style={{
                  fontSize: 11,
                  fontFamily: "Atkinson-Bold",
                  color: isDark ? "#4ADE80" : "#16A34A",
                }}
              >
                How it works
              </Text>
              <MaterialIcons
                name="chevron-right"
                size={14}
                color={isDark ? "#4ADE80" : "#16A34A"}
              />
            </TouchableOpacity>
          </View>

          <View style={{ gap: 10, marginTop: 4 }}>
            <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
              <MaterialIcons
                name="lock"
                size={18}
                color={isDark ? "#4ADE80" : "#16A34A"}
                style={{ marginTop: 2 }}
              />
              <Text
                style={{
                  flex: 1,
                  fontSize: 13,
                  fontFamily: "Atkinson-Regular",
                  color: isDark ? "#CBD5E1" : "#1F2937",
                  lineHeight: 18,
                }}
              >
                <Text style={{ fontFamily: "Atkinson-Bold" }}>Payment status: </Text>
                Kampus records payment after the provider confirms it. Kampus receives the payment and manages the landlord payout. Flutterwave does not hold it in escrow.
              </Text>
            </View>

            <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
              <MaterialIcons
                name="verified"
                size={18}
                color={isDark ? "#4ADE80" : "#16A34A"}
                style={{ marginTop: 2 }}
              />
              <Text
                style={{
                  flex: 1,
                  fontSize: 13,
                  fontFamily: "Atkinson-Regular",
                  color: isDark ? "#CBD5E1" : "#1F2937",
                  lineHeight: 18,
                }}
              >
                <Text style={{ fontFamily: "Atkinson-Bold" }}>Inspection Window: </Text>
                You have a full inspection window after your move-in date to confirm the lodge matches all listing photos and amenities.
              </Text>
            </View>

            <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
              <MaterialIcons
                name="replay"
                size={18}
                color={isDark ? "#4ADE80" : "#16A34A"}
                style={{ marginTop: 2 }}
              />
              <Text
                style={{
                  flex: 1,
                  fontSize: 13,
                  fontFamily: "Atkinson-Regular",
                  color: isDark ? "#CBD5E1" : "#1F2937",
                  lineHeight: 18,
                }}
              >
                <Text style={{ fontFamily: "Atkinson-Bold" }}>Dispute review: </Text>
                If the property is unavailable or misrepresented, open a dispute from your booking. Approved refunds are processed by the payment provider and may take time to complete.
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>

      <View style={[styles.footer, dynamicStyles.footer]}>
        <Button
          title="Continue to Checkout"
          variant="primary"
          size="lg"
          loading={isLoading}
          disabled={isLoading}
          onPress={handleConfirmBooking}
          fullWidth
        />
      </View>

      <EscrowExplainerModal
        visible={showEscrowExplainer}
        onClose={() => setShowEscrowExplainer(false)}
      />
    </SafeAreaView>
  );
}

const createDynamicStyles = (theme: any) =>
  StyleSheet.create({
    container: { backgroundColor: theme.surfaceBackground },
    iconButton: { backgroundColor: theme.surface, borderColor: theme.border },
    headerTitle: { color: theme.text },
    heroCard: { backgroundColor: theme.surface, borderColor: theme.border },
    heroPlaceholder: { backgroundColor: theme.surfaceBackground },
    lodgeTitle: { color: theme.text },
    locationText: { color: theme.textSecondary },
    sectionCard: { backgroundColor: theme.surface, borderColor: theme.border },
    sectionTitle: { color: theme.text },
    summaryLabel: { color: theme.textSecondary },
    summaryValue: { color: theme.text },
    divider: { backgroundColor: theme.border },
    totalLabel: { color: theme.text },
    totalValue: { color: theme.text },
    datePickerButton: {
      borderColor: theme.border,
      backgroundColor: theme.surfaceBackground,
    },
    dateLabel: { color: theme.textSecondary },
    dateValue: { color: theme.text },
    pickerDoneButton: { backgroundColor: theme.primary },
    pickerDoneText: { color: theme.buttonText },
    textArea: {
      borderColor: theme.border,
      color: theme.text,
      backgroundColor: theme.surfaceBackground,
    },
    nextStepText: { color: theme.textSecondary },
    footer: { backgroundColor: theme.surface, borderTopColor: theme.border },
    primaryButton: { backgroundColor: theme.primary },
    primaryButtonText: { color: theme.buttonText },
    stateTitle: { color: theme.text },
    stateSubtitle: { color: theme.textSecondary },
    contactSection: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
  });

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F8F5",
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
    borderColor: "#E8E5DF",
  },
  iconButtonSpacer: {
    width: 40,
    height: 40,
  },
  headerTitle: {
    fontSize: 22,
    fontFamily: "Atkinson-Bold",
    color: "#201B17",
  },
  heroCard: {
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#ECE8DE",
  },
  heroImage: {
    width: "100%",
    height: 200,
  },
  heroPlaceholder: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F1F1EC",
  },
  heroMeta: {
    padding: 16,
  },
  lodgeTitle: {
    fontSize: 20,
    fontFamily: "Atkinson-Bold",
    color: "#201B17",
    marginBottom: 6,
  },
  locationText: {
    fontSize: 14,
    color: "#666",
    fontFamily: "Atkinson-Regular",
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
    color: "#201B17",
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
    color: "#201B17",
    fontFamily: "Atkinson-Bold",
  },
  divider: {
    height: 1,
    backgroundColor: "#E8E5DF",
  },
  totalLabel: {
    fontSize: 15,
    color: "#201B17",
    fontFamily: "Atkinson-Bold",
  },
  totalValue: {
    fontSize: 18,
    color: "#201B17",
    fontFamily: "Atkinson-Bold",
  },
  datePickerButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E8E5DF",
    padding: 14,
    backgroundColor: "#F4F2ED",
  },
  dateTextGroup: {
    flex: 1,
  },
  dateLabel: {
    fontSize: 12,
    color: "#777",
    fontFamily: "Atkinson-Regular",
    marginBottom: 4,
  },
  dateValue: {
    fontSize: 15,
    color: "#201B17",
    fontFamily: "Atkinson-Bold",
  },
  pickerWrapper: {
    marginTop: 8,
  },
  pickerDoneButton: {
    marginTop: 12,
    alignSelf: "flex-end",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: "#201B17",
  },
  pickerDoneText: {
    color: "#fff",
    fontFamily: "Atkinson-Bold",
  },
  textArea: {
    minHeight: 120,
    borderWidth: 1,
    borderColor: "#E8E5DF",
    borderRadius: 16,
    padding: 14,
    color: "#201B17",
    fontSize: 14,
    fontFamily: "Atkinson-Regular",
    backgroundColor: "#F4F2ED",
  },
  nextStepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  nextStepText: {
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
    borderTopColor: "#E8E5DF",
  },
  primaryButton: {
    backgroundColor: "#201B17",
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 15,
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
    color: "#201B17",
    textAlign: "center",
  },
  stateSubtitle: {
    fontSize: 14,
    color: "#666",
    fontFamily: "Atkinson-Regular",
    textAlign: "center",
  },
});
