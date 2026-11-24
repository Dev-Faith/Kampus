import { useCallback, useRef, useState } from "react";
import { Alert, Linking, Platform, Share } from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { useGetBookingsQuery } from "@/api/bookings.api";
import {
  useGetLodgeByIdQuery,
  useSaveLodgeMutation,
  useUnsaveLodgeMutation,
} from "@/api/lodges.api";
import {
  PropertyDetails,
  PropertyDetailState,
} from "@/components/property/PropertyDetails";
import { useAppSelector } from "@/store/hooks";
import { isActiveBooking, unitAvailability } from "@/utils/booking-state";
import { WEBSITE_URL } from "@/utils/constants";
import { formatCurrency } from "@/utils/formatters";

const feedback = () => {
  void Haptics.selectionAsync().catch(() => {});
};

export default function PropertyDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const authenticated = useAppSelector((s) => s.auth.isAuthenticated);
  const restored = useAppSelector((s) => s.auth.isSessionRestored);
  const token = useAppSelector((s) => s.auth.accessToken);
  const role = useAppSelector((s) => s.auth.userRole);
  const {
    data: lodge,
    isLoading,
    error,
    refetch,
  } = useGetLodgeByIdQuery(id || "", {
    skip: !id,
    refetchOnMountOrArgChange: true,
  });
  const skipBookings =
    !id || !restored || !authenticated || !token || role === "landlord";
  const bookings = useGetBookingsQuery(
    { page: 1, pageSize: 20, view: "active", lodgeId: id },
    { skip: skipBookings },
  );
  const { refetch: refetchBookings, isUninitialized } = bookings;
  const [saveLodge] = useSaveLodgeMutation();
  const [unsaveLodge] = useUnsaveLodgeMutation();
  const [savedOverride, setSavedOverride] = useState<{
    id: string;
    source: boolean;
    value: boolean;
  }>();
  const [saving, setSaving] = useState(false);
  const savePending = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (id) void refetch();
      if (!isUninitialized) void refetchBookings();
    }, [id, refetch, isUninitialized, refetchBookings]),
  );

  const back = () =>
    router.canGoBack() ? router.back() : router.replace("/(tabs)");
  if (isLoading) return <PropertyDetailState loading onBack={back} />;
  if (!id || error || !lodge)
    return (
      <PropertyDetailState
        loading={false}
        onBack={back}
        onRetry={id ? () => void refetch() : undefined}
      />
    );

  const saved =
    savedOverride?.id === lodge.id && savedOverride.source === !!lodge.saved
      ? savedOverride.value
      : !!lodge.saved;
  const booking = bookings.data?.data?.items?.find(
    (b) => b.lodgeId === lodge.id && isActiveBooking(b),
  );
  const availability = unitAvailability(
    lodge.occupancyStatus ?? lodge.status,
    !!booking,
  );
  const signIn = (action: string) =>
    Alert.alert(
      "Make yourself at home",
      "Sign in or create an account to " + action + ".",
      [
        { text: "Not now", style: "cancel" },
        { text: "Sign in", onPress: () => router.push("/(auth)/login") },
      ],
    );

  const save = async () => {
    if (!authenticated) {
      signIn("save this space");
      return;
    }
    if (savePending.current) return;
    feedback();
    savePending.current = true;
    setSaving(true);
    const value = !saved;
    setSavedOverride({ id: lodge.id, source: !!lodge.saved, value });
    try {
      if (value) await saveLodge(lodge.id).unwrap();
      else await unsaveLodge(lodge.id).unwrap();
    } catch {
      setSavedOverride(undefined);
      Alert.alert(
        "Couldn’t save that change",
        "Please check your connection and try again.",
      );
    } finally {
      savePending.current = false;
      setSaving(false);
    }
  };
  const share = async () => {
    feedback();
    try {
      await Share.share({
        title: lodge.title,
        message:
          "Take a look at " +
          lodge.title +
          " in " +
          lodge.city +
          " · " +
          formatCurrency(lodge.rent) +
          "/year on Kampus. " +
          WEBSITE_URL +
          "/lodges/" +
          encodeURIComponent(lodge.id),
      });
    } catch {
      /* A dismissed share sheet needs no error. */
    }
  };
  const contact = async (channel: "whatsapp" | "phone" | "email") => {
    feedback();
    let phone = (lodge.landlord?.phone || "").replace(/[^0-9]/g, "");
    if (phone.startsWith("0")) phone = "234" + phone.slice(1);
    else if (phone.length === 10) phone = "234" + phone;
    const email = lodge.landlord?.email;
    if (
      (channel !== "email" && !phone) ||
      (channel === "email" && (!email || email === "N/A"))
    ) {
      Alert.alert(
        "Contact unavailable",
        "The landlord hasn’t added these contact details yet.",
      );
      return;
    }
    const message =
      "Hello! I found your unit " +
      lodge.title +
      " on Kampus. I’d like to ask about the room and arrange an inspection.";
    const url =
      channel === "phone"
        ? "tel:+" + phone
        : channel === "whatsapp"
          ? "https://wa.me/" + phone + "?text=" + encodeURIComponent(message)
          : "mailto:" +
            email +
            "?subject=" +
            encodeURIComponent("Kampus enquiry: " + lodge.title) +
            "&body=" +
            encodeURIComponent(message);
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert(
        "Couldn’t open " +
          (channel === "phone"
            ? "the dialler"
            : channel === "whatsapp"
              ? "WhatsApp"
              : "email"),
        "Please try again on a device with a suitable app.",
      );
    }
  };
  const maps = async () => {
    const query = encodeURIComponent(
      lodge.latitude != null && lodge.longitude != null
        ? lodge.latitude + "," + lodge.longitude
        : [lodge.address, lodge.city, lodge.state].filter(Boolean).join(", "),
    );
    const fallback = "https://www.google.com/maps/search/?api=1&query=" + query;
    const native =
      Platform.OS === "ios"
        ? "maps:0,0?q=" + query
        : Platform.OS === "android"
          ? "geo:0,0?q=" + query
          : fallback;
    try {
      await Linking.openURL(
        (await Linking.canOpenURL(native)) ? native : fallback,
      );
    } catch {
      Alert.alert(
        "Maps unavailable",
        "Couldn’t open this address. Please try again.",
      );
    }
  };
  const reserve = (moveInDate: string, specialRequests: string) => {
    feedback();
    if (!authenticated) {
      signIn("reserve this unit");
      return;
    }
    if (role === "landlord") return;
    if (booking) {
      router.push({ pathname: "/booking/[id]", params: { id: booking.id } });
      return;
    }
    if (
      availability.actionDisabled ||
      (!skipBookings && (bookings.isFetching || bookings.isError))
    )
      return;
    router.push({
      pathname: "/checkout/[lodgeId]",
      params: { lodgeId: lodge.id, moveInDate, specialRequests },
    });
  };

  return (
    <PropertyDetails
      key={lodge.id}
      lodge={lodge}
      availability={availability}
      saved={saved}
      saving={saving}
      hasBooking={!!booking}
      isLandlord={role === "landlord"}
      checkingBooking={!restored || (!skipBookings && bookings.isFetching)}
      bookingCheckFailed={!skipBookings && bookings.isError}
      onRetryBooking={() => void refetchBookings()}
      onBack={back}
      onSave={() => void save()}
      onShare={() => void share()}
      onMaps={() => void maps()}
      onContact={(channel) => void contact(channel)}
      onReserve={reserve}
    />
  );
}
