import { unitAvailability, isActiveBooking } from "@/utils/booking-state";
import { useGetBookingsQuery } from "@/api/bookings.api";
import {
  useGetLodgeByIdQuery,
  useSaveLodgeMutation,
  useUnsaveLodgeMutation,
} from "@/api/lodges.api";
import { Badge, Button } from "@/components/ui";
import { radius, shadows, typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { useAppSelector } from "@/store/hooks";
import { Amenity, LodgeImage } from "@/types";
import { formatCurrency } from "@/utils/formatters";
import { accommodationCategoryLabel, FUTMINNA_AREAS, WEBSITE_URL } from "@/utils/constants";
import { MaterialIcons } from "@expo/vector-icons";
import DateTimePicker, {
  DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import React, { useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Linking,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

// Helper to safely trigger haptics
const triggerHaptic = (
  type: "light" | "medium" | "selection" | "success" = "light",
) => {
  try {
    if (type === "medium") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } else if (type === "selection") {
      Haptics.selectionAsync();
    } else if (type === "success") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  } catch {
    // Ignore unsupported environments
  }
};

// Rich amenity icon & theme resolver
interface AmenityStyleInfo {
  icon: keyof typeof MaterialIcons.glyphMap;
  color: string;
  bgLight: string;
  bgDark: string;
}

const getAmenityDetails = (amenity: Amenity): AmenityStyleInfo => {
  const raw = `${amenity.icon || ""} ${amenity.name || ""}`.toLowerCase();

  if (
    raw.includes("wifi") ||
    raw.includes("internet") ||
    raw.includes("starlink")
  ) {
    return {
      icon: "wifi",
      color: "#2563EB",
      bgLight: "#EAF1EB",
      bgDark: "#1E293B",
    };
  }
  if (raw.includes("fan")) {
    return {
      icon: "air",
      color: "#0284C7",
      bgLight: "#F0F9FF",
      bgDark: "#164E63",
    };
  }
  if (raw.includes("cabinet")) {
    return {
      icon: "storage",
      color: "#6366F1",
      bgLight: "#EEF2FF",
      bgDark: "#312E81",
    };
  }
  if (
    raw.includes("ac") ||
    raw.includes("air condition") ||
    raw.includes("cooling")
  ) {
    return {
      icon: "ac-unit",
      color: "#0284C7",
      bgLight: "#F0F9FF",
      bgDark: "#164E63",
    };
  }
  if (
    raw.includes("generator") ||
    raw.includes("solar") ||
    raw.includes("inverter") ||
    raw.includes("power") ||
    raw.includes("prepaid") ||
    raw.includes("meter") ||
    raw.includes("electric")
  ) {
    return {
      icon: "bolt",
      color: "#D97706",
      bgLight: "#FFFBEB",
      bgDark: "#451A03",
    };
  }
  if (raw.includes("toilet") || raw.includes("bathroom") || raw.includes("wc")) {
    return {
      icon: "wc",
      color: "#0D9488",
      bgLight: "#F0FDFA",
      bgDark: "#134E4A",
    };
  }
  if (raw.includes("pool") || raw.includes("swim")) {
    return {
      icon: "pool",
      color: "#0D9488",
      bgLight: "#F0FDFA",
      bgDark: "#134E4A",
    };
  }
  if (
    raw.includes("water") ||
    raw.includes("borehole") ||
    raw.includes("running water")
  ) {
    return {
      icon: "water-drop",
      color: "#0284C7",
      bgLight: "#F0F9FF",
      bgDark: "#0C4A6E",
    };
  }
  if (raw.includes("fence")) {
    return {
      icon: "fence",
      color: "#16A34A",
      bgLight: "#F0FDF4",
      bgDark: "#14532D",
    };
  }
  if (
    raw.includes("security") ||
    raw.includes("guard") ||
    raw.includes("cctv") ||
    raw.includes("gate") ||
    raw.includes("fenced")
  ) {
    return {
      icon: "shield",
      color: "#16A34A",
      bgLight: "#F0FDF4",
      bgDark: "#14532D",
    };
  }
  if (raw.includes("gym") || raw.includes("fitness")) {
    return {
      icon: "fitness-center",
      color: "#9333EA",
      bgLight: "#FAF5FF",
      bgDark: "#3B0764",
    };
  }
  if (
    raw.includes("kitchen") ||
    raw.includes("cook") ||
    raw.includes("cabinet")
  ) {
    return {
      icon: "kitchen",
      color: "#EA580C",
      bgLight: "#FFF7ED",
      bgDark: "#431407",
    };
  }
  if (raw.includes("parking") || raw.includes("car")) {
    return {
      icon: "local-parking",
      color: "#4B5563",
      bgLight: "#F3F4F6",
      bgDark: "#1F2937",
    };
  }
  if (raw.includes("wardrobe") || raw.includes("closet")) {
    return {
      icon: "checkroom",
      color: "#6366F1",
      bgLight: "#EEF2FF",
      bgDark: "#312E81",
    };
  }
  if (raw.includes("balcony") || raw.includes("terrace")) {
    return {
      icon: "balcony",
      color: "#059669",
      bgLight: "#ECFDF5",
      bgDark: "#064E3B",
    };
  }
  if (raw.includes("bed") || raw.includes("furnish")) {
    return {
      icon: "bed",
      color: "#8B5CF6",
      bgLight: "#F5F3FF",
      bgDark: "#2E1065",
    };
  }

  return {
    icon: "check-circle",
    color: "#201B17",
    bgLight: "#EAF1EB",
    bgDark: "#38271F",
  };
};

const formatDateForInput = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const formatDateDisplay = (date: Date) => {
  return date.toLocaleDateString("en-NG", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const formatOccupancyStatus = (status: string | undefined): string => {
  if (!status) return "Available";
  return status
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

export default function PropertyDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const isAuthenticated = useAppSelector(
    (state) => state.auth?.isAuthenticated,
  );
  const isSessionRestored = useAppSelector(
    (state) => state.auth?.isSessionRestored,
  );
  const accessToken = useAppSelector((state) => state.auth?.accessToken);
  const userRole = useAppSelector((state) => state.auth?.userRole);

  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isSaved, setIsSaved] = useState(false);
  const [contactModalVisible, setContactModalVisible] = useState(false);
  const [galleryModalVisible, setGalleryModalVisible] = useState(false);
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);

  // Date picker state
  const [selectedDate, setSelectedDate] = useState<Date>(
    () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  );
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [moveInDate, setMoveInDate] = useState(() =>
    formatDateForInput(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)),
  );
  const [specialRequests, setSpecialRequests] = useState("");

  const scrollRef = useRef<ScrollView>(null);
  const carouselScrollRef = useRef<ScrollView>(null);

  const [saveLodge] = useSaveLodgeMutation();
  const [unsaveLodge] = useUnsaveLodgeMutation();

  const { isDark, theme } = useTheme();
  const dynamicStyles = useMemo(() => createDynamicStyles(theme, isDark), [
    theme,
    isDark,
  ]);

  const {
    data: lodge,
    isLoading,
    error,
    refetch: refetchLodge,
  } = useGetLodgeByIdQuery(id || "", {
    skip: !id,
    refetchOnMountOrArgChange: true,
  });

  const { data: bookingsData, refetch: refetchBookings, isUninitialized: bookingsUninitialized } = useGetBookingsQuery(
    { page: 1, pageSize: 20, view: "active", lodgeId: id },
    {
      skip:
        !id ||
        !isSessionRestored ||
        !isAuthenticated ||
        !accessToken ||
        userRole === "landlord",
    },
  );

  useFocusEffect(React.useCallback(() => {
    if (id) void refetchLodge();
    if (!bookingsUninitialized) void refetchBookings();
  }, [id, refetchLodge, refetchBookings, bookingsUninitialized]));

  React.useEffect(() => {
    if (lodge && typeof (lodge as any).saved === "boolean") {
      setIsSaved((lodge as any).saved as boolean);
    }
  }, [lodge]);

  if (!id) {
    return (
      <SafeAreaView style={[styles.container, dynamicStyles.container]}>
        <View style={styles.centerContainer}>
          <Text style={[styles.errorText, dynamicStyles.errorText]}>
            Lodge ID not found
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.container, dynamicStyles.container]}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={[styles.loadingText, dynamicStyles.loadingText]}>
            Loading property details...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error || !lodge) {
    return (
      <SafeAreaView style={[styles.container, dynamicStyles.container]}>
        <View style={styles.centerContainer}>
          <MaterialIcons name="error-outline" size={54} color={theme.error} />
          <Text style={[styles.errorText, dynamicStyles.errorText]}>
            Failed to load property details
          </Text>
          <TouchableOpacity
            style={[styles.retryButton, dynamicStyles.retryButton]}
            onPress={() => router.back()}
          >
            <Text style={[styles.retryButtonText, dynamicStyles.retryButtonText]}>
              Go Back
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const displayPrice = lodge.rent ? formatCurrency(lodge.rent) : "N/A";
  const occupancyStatusRaw = lodge.occupancyStatus ?? lodge.status;
  const occupancyStatus =
    typeof occupancyStatusRaw === "string"
      ? occupancyStatusRaw.toLowerCase()
      : undefined;

  const existingBooking = bookingsData?.data?.items?.find(
    (booking) => booking.lodgeId === lodge.id && isActiveBooking(booking),
  );
  const availability = unitAvailability(occupancyStatus, Boolean(existingBooking));
  const isAvailable = availability.available;
  const bookingActionDisabled = availability.actionDisabled;

  const serviceFee =
    lodge.serviceFee ?? Math.max(15000, Math.round(lodge.rent * 0.05));
  const totalEstimate = lodge.rent + serviceFee;

  const handleSaveLodge = () => {
    triggerHaptic("selection");
    if (!isAuthenticated) {
      Alert.alert(
        "Sign In Required",
        "Please sign in or create an account to save lodges to your favorites.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Sign In", onPress: () => router.push("/(auth)/login") },
        ],
      );
      return;
    }

    const next = !isSaved;
    setIsSaved(next);

    (async () => {
      try {
        if (next) {
          await saveLodge(id).unwrap();
        } else {
          await unsaveLodge(id).unwrap();
        }
      } catch (err) {
        setIsSaved(!next);
        Alert.alert(
          "Error",
          "Failed to update saved status. Please try again.",
        );
      }
    })();
  };

  const handleShareLodge = async () => {
    triggerHaptic("light");
    try {
      const priceText = lodge.rent ? `${formatCurrency(lodge.rent)}/yr` : "";
      await Share.share({
        title: lodge.title,
        message: `Check out ${lodge.title} in ${lodge.city}, ${lodge.state} (${priceText}) on Kampus! ${WEBSITE_URL}/lodges/${encodeURIComponent(lodge.id)}`,
      });
    } catch {
      // Ignored
    }
  };

  const formatWhatsAppUrl = (
    phone?: string,
    lodgeTitle?: string,
    rent?: number,
  ) => {
    if (!phone) return null;
    let cleanPhone = phone.replace(/[^0-9]/g, "");
    if (cleanPhone.startsWith("0")) {
      cleanPhone = "234" + cleanPhone.slice(1);
    } else if (!cleanPhone.startsWith("234") && cleanPhone.length === 10) {
      cleanPhone = "234" + cleanPhone;
    }
    const text = encodeURIComponent(
      `Hello! I saw your lodge "${lodgeTitle || "property"}" on Kampus (₦${rent ? rent.toLocaleString() : ""}/yr) and I would like to schedule an inspection / inquire about availability.`,
    );
    return `https://wa.me/${cleanPhone}?text=${text}`;
  };

  const handleWhatsAppContact = async () => {
    triggerHaptic("medium");
    const phone = lodge?.landlord?.phone;
    if (!phone || phone === "N/A") {
      Alert.alert(
        "Unavailable",
        "The landlord's phone number is not available.",
      );
      return;
    }
    const url = formatWhatsAppUrl(phone, lodge?.title, lodge?.rent);
    if (!url) return;
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        await Linking.openURL(
          `https://api.whatsapp.com/send?phone=${phone.replace(/[^0-9]/g, "")}`,
        );
      }
    } catch {
      Alert.alert("Error", "Could not open WhatsApp on this device.");
    }
  };

  const handlePhoneCall = async () => {
    triggerHaptic("medium");
    const phone = lodge?.landlord?.phone;
    if (!phone || phone === "N/A") {
      Alert.alert(
        "Unavailable",
        "The landlord's phone number is not available.",
      );
      return;
    }
    const cleanPhone = phone.replace(/[^0-9+]/g, "");
    try {
      await Linking.openURL(`tel:${cleanPhone}`);
    } catch {
      Alert.alert("Call Failed", `Unable to place call to ${phone}.`);
    }
  };

  const handleEmailContact = async () => {
    triggerHaptic("light");
    const email = lodge?.landlord?.email;
    if (!email || email === "N/A") {
      Alert.alert("Unavailable", "The landlord's email is not available.");
      return;
    }
    const subject = encodeURIComponent(
      `Kampus Inquiry: ${lodge?.title || "Lodge"}`,
    );
    const body = encodeURIComponent(
      `Hi ${lodge?.landlord?.fullName || "Landlord"},\n\nI am interested in your property "${lodge?.title}" located in ${lodge?.city}, ${lodge?.state}. I would like to arrange an inspection.\n\nBest regards.`,
    );
    try {
      await Linking.openURL(`mailto:${email}?subject=${subject}&body=${body}`);
    } catch {
      Alert.alert("Email Failed", "Unable to open email client.");
    }
  };

  const handleOpenMaps = async () => {
    triggerHaptic("light");
    const query =
      lodge.latitude && lodge.longitude
        ? `${lodge.latitude},${lodge.longitude}`
        : encodeURIComponent(
            `${lodge.address || ""} ${lodge.city || ""} ${lodge.state || ""}`.trim(),
          );
    const url = Platform.select({
      ios: `maps:0,0?q=${query}`,
      android: `geo:0,0?q=${query}`,
      default: `https://www.google.com/maps/search/?api=1&query=${query}`,
    });

    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        await Linking.openURL(
          `https://www.google.com/maps/search/?api=1&query=${query}`,
        );
      }
    } catch {
      Alert.alert("Maps Unavailable", "Could not open map navigation.");
    }
  };

  const handleCreateBooking = () => {
    triggerHaptic("medium");
    if (!isAuthenticated) {
      Alert.alert(
        "Sign In Required",
        "Please sign in or create an account to book this lodge.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Sign In", onPress: () => router.push("/(auth)/login") },
        ],
      );
      return;
    }

    if (existingBooking) {
      router.push({ pathname: "/booking/[id]", params: { id: existingBooking.id } });
      return;
    }
    if (bookingActionDisabled) {
      Alert.alert("Not available", "This lodge is currently unavailable.");
      return;
    }

    router.push({
      pathname: "/checkout/[lodgeId]",
      params: {
        lodgeId: lodge.id,
        moveInDate,
        specialRequests,
      },
    });
  };

  const handleDateChange = (
    event: DateTimePickerEvent,
    date?: Date,
  ) => {
    if (Platform.OS === "android") {
      setShowDatePicker(false);
    }
    if (event.type === "set" && date) {
      setSelectedDate(date);
      setMoveInDate(formatDateForInput(date));
    }
  };

  const handleSetPresetDate = (daysAhead: number) => {
    triggerHaptic("selection");
    const newDate = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
    setSelectedDate(newDate);
    setMoveInDate(formatDateForInput(newDate));
  };

  const handleCarouselScroll = (
    event: NativeSyntheticEvent<NativeScrollEvent>,
  ) => {
    const contentOffsetX = event.nativeEvent.contentOffset.x;
    const index = Math.round(contentOffsetX / SCREEN_WIDTH);
    if (index !== currentImageIndex && index >= 0) {
      setCurrentImageIndex(index);
    }
  };

  // Image Carousel Component
  const renderImageCarousel = () => {
    const images = lodge.images || [];

    return (
      <View style={[styles.carouselContainer, dynamicStyles.carouselContainer]}>
        {images.length > 0 ? (
          <>
            <ScrollView
              ref={carouselScrollRef}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={handleCarouselScroll}
              scrollEventThrottle={16}
            >
              {images.map((img: LodgeImage, idx: number) => (
                <TouchableOpacity
                  key={img.id || idx}
                  activeOpacity={0.95}
                  onPress={() => {
                    triggerHaptic("light");
                    setGalleryModalVisible(true);
                  }}
                  style={{ width: SCREEN_WIDTH, height: 340 }}
                >
                  <Image
                    source={img.url}
                    style={styles.carouselImage}
                    contentFit="cover"
                    transition={250}
                  />
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Bottom floating badge counter */}
            <View style={styles.imageCounterPill}>
              <MaterialIcons name="photo-camera" size={14} color="#fff" />
              <Text style={styles.imageCounterText}>
                {currentImageIndex + 1} / {images.length}
              </Text>
            </View>

            {/* Pagination Indicators */}
            {images.length > 1 && (
              <View style={styles.indicatorContainer}>
                {images.map((_, index) => (
                  <View
                    key={index}
                    style={[
                      styles.indicator,
                      index === currentImageIndex && styles.activeIndicator,
                    ]}
                  />
                ))}
              </View>
            )}
          </>
        ) : (
          <View style={[styles.carouselImage, styles.placeholderImage]}>
            <MaterialIcons
              name="apartment"
              size={68}
              color={theme.textTertiary}
            />
            <Text style={[styles.placeholderText, { color: theme.textSecondary }]}>
              No property photos uploaded
            </Text>
          </View>
        )}

        {/* Top Header Floating Action Bar */}
        <View
          style={[
            styles.floatingHeaderBar,
            { top: Math.max(insets.top + 8, 16) },
          ]}
        >
          <TouchableOpacity
            style={[styles.floatingCircleBtn, dynamicStyles.floatingCircleBtn]}
            onPress={() => router.back()}
            activeOpacity={0.8}
          >
            <MaterialIcons name="arrow-back" size={22} color={theme.text} />
          </TouchableOpacity>

          <View style={styles.headerRightActions}>
            <TouchableOpacity
              style={[styles.floatingCircleBtn, dynamicStyles.floatingCircleBtn]}
              onPress={handleShareLodge}
              activeOpacity={0.8}
            >
              <MaterialIcons name="share" size={20} color={theme.text} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.floatingCircleBtn, dynamicStyles.floatingCircleBtn]}
              onPress={handleSaveLodge}
              activeOpacity={0.8}
            >
              <MaterialIcons
                name={isSaved ? "favorite" : "favorite-border"}
                size={22}
                color={
                  isSaved
                    ? theme.accentCoral || "#DC2626"
                    : theme.text
                }
              />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  // Property Details & Badges
  const renderLodgeInfo = () => (
    <View style={[styles.infoSection, dynamicStyles.infoSection]}>
      {/* Category, Status & Verification Badges */}
      <View style={styles.badgesRow}>
        <Badge
          label={availability.label}
          variant={isAvailable ? "verified" : "error"}
          icon={isAvailable ? "check-circle" : "lock"}
        />
        <Badge
          label={accommodationCategoryLabel(lodge.category)}
          variant="neutral"
          icon="home"
        />
        {lodge.campusArea && (
          <Badge
            label={FUTMINNA_AREAS.find((area) => area.id === lodge.campusArea)?.name ?? lodge.campusArea}
            variant="outline"
            icon="location-on"
          />
        )}
        {lodge.landlord?.isVerified && (
          <Badge
            label="Verified Landlord"
            variant="gold"
            icon="verified"
          />
        )}
      </View>

      {/* Title & Price Header */}
      <View style={styles.titlePriceBlock}>
        <Text style={[styles.title, dynamicStyles.title]}>{lodge.title}</Text>
        {(lodge.building?.name || lodge.unitLabel) && (
          <Text style={[styles.locationAddressText, dynamicStyles.locationAddressText]}>
            {[lodge.building?.name, lodge.unitLabel].filter(Boolean).join(" · ")}
          </Text>
        )}

        <View style={styles.pricingBanner}>
          <View style={styles.priceContainer}>
            <Text style={[styles.priceNumber, dynamicStyles.priceNumber]}>
              {displayPrice}
            </Text>
            <Text style={[styles.pricePeriod, dynamicStyles.pricePeriod]}>
              {" "}/ year
            </Text>
          </View>
          <Text style={[styles.escrowNoticeTag, dynamicStyles.escrowNoticeTag]}>
            Payment & Inspection Tracking
          </Text>
        </View>

        {/* Location row with tap-to-map */}
        <TouchableOpacity
          style={styles.locationContainer}
          onPress={handleOpenMaps}
          activeOpacity={0.7}
        >
          <MaterialIcons name="location-on" size={18} color={theme.primary} />
          <Text style={[styles.locationText, dynamicStyles.locationText]}>
            {lodge.address ? `${lodge.address}, ` : ""}
            {lodge.city}, {lodge.state}
          </Text>
          <View style={styles.mapLinkBadge}>
            <Text style={[styles.mapLinkText, { color: theme.primary }]}>
              Map
            </Text>
            <MaterialIcons
              name="open-in-new"
              size={13}
              color={theme.primary}
            />
          </View>
        </TouchableOpacity>
      </View>

      {/* Property Key Metrics / Specs Card */}
      <View style={[styles.specsCard, dynamicStyles.specsCard]}>
        <View style={styles.specItem}>
          <View
            style={[
              styles.specIconBubble,
              { backgroundColor: theme.primaryLight },
            ]}
          >
            <MaterialIcons
              name="door-front"
              size={22}
              color={theme.primary}
            />
          </View>
          <Text style={[styles.specValue, dynamicStyles.specValue]}>
            {lodge.numberOfRooms ?? "—"}
          </Text>
          <Text style={[styles.specLabel, dynamicStyles.specLabel]}>Rooms</Text>
        </View>

        <View style={[styles.specDivider, { backgroundColor: theme.border }]} />

        <View style={styles.specItem}>
          <View
            style={[
              styles.specIconBubble,
              { backgroundColor: theme.primaryLight },
            ]}
          >
            <MaterialIcons name="people" size={22} color={theme.primary} />
          </View>
          <Text style={[styles.specValue, dynamicStyles.specValue]}>
            {lodge.capacity || 1}
          </Text>
          <Text style={[styles.specLabel, dynamicStyles.specLabel]}>
            Max Capacity
          </Text>
        </View>

      </View>
    </View>
  );

  // Escrow Guarantee Highlight Callout
  const renderEscrowGuaranteeBanner = () => (
    <View style={styles.escrowBannerContainer}>
      <View
        style={[
          styles.escrowBanner,
          {
            backgroundColor: isDark ? theme.primarySubtle : theme.infoLight,
            borderColor: isDark ? "#2A342D" : "#BDE2D1",
          },
        ]}
      >
        <MaterialIcons
          name="verified-user"
          size={24}
          color={isDark ? "#34D399" : "#201B17"}
          style={{ marginTop: 2 }}
        />
        <View style={{ flex: 1 }}>
          <Text
            style={[
              styles.escrowBannerTitle,
              { color: isDark ? "#A7F3D0" : "#072B1F" },
            ]}
          >
            Payment & Inspection Tracking
          </Text>
          <Text
            style={[
              styles.escrowBannerBody,
              { color: isDark ? "#D1FAE5" : "#1B4D3E" },
            ]}
          >
            Kampus records provider-confirmed payment and inspection status. Review your booking and provider terms for the latest payment details.
          </Text>
        </View>
      </View>
    </View>
  );

  // Description with Read More / Read Less
  const renderDescription = () => {
    const desc = lodge.description || "No description provided by the landlord.";
    const isLong = desc.length > 180;

    return (
      <View style={[styles.sectionContainer, dynamicStyles.sectionContainer]}>
        <Text style={[styles.sectionHeading, dynamicStyles.sectionHeading]}>
          About this property
        </Text>
        <Text
          style={[styles.descriptionText, dynamicStyles.descriptionText]}
          numberOfLines={
            isLong && !isDescriptionExpanded ? 4 : undefined
          }
        >
          {desc}
        </Text>
        {isLong && (
          <TouchableOpacity
            style={styles.readMoreBtn}
            onPress={() => {
              triggerHaptic("selection");
              setIsDescriptionExpanded(!isDescriptionExpanded);
            }}
          >
            <Text style={[styles.readMoreText, { color: theme.primary }]}>
              {isDescriptionExpanded ? "Show less" : "Read more"}
            </Text>
            <MaterialIcons
              name={
                isDescriptionExpanded
                  ? "keyboard-arrow-up"
                  : "keyboard-arrow-down"
              }
              size={18}
              color={theme.primary}
            />
          </TouchableOpacity>
        )}
      </View>
    );
  };

  // Amenities Grid with contextual icons & styling
  const renderAmenities = () => {
    const amenities = lodge.amenities || [];
    if (amenities.length === 0) return null;

    return (
      <View style={[styles.sectionContainer, dynamicStyles.sectionContainer]}>
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionHeading, dynamicStyles.sectionHeading]}>
            Amenities & Features
          </Text>
          <Badge
            label={`${amenities.length} Included`}
            variant="emerald"
            size="sm"
          />
        </View>

        <View style={styles.amenitiesGrid}>
          {amenities.map((amenity: Amenity) => {
            const details = getAmenityDetails(amenity);
            return (
              <View
                key={amenity.id}
                style={[
                  styles.amenityCard,
                  dynamicStyles.amenityCard,
                  shadows.subtle,
                ]}
              >
                <View
                  style={[
                    styles.amenityIconCircle,
                    {
                      backgroundColor: isDark
                        ? details.bgDark
                        : details.bgLight,
                    },
                  ]}
                >
                  <MaterialIcons
                    name={details.icon}
                    size={22}
                    color={details.color}
                  />
                </View>
                <View style={styles.amenityTextContainer}>
                  <Text
                    style={[styles.amenityTitle, dynamicStyles.amenityTitle]}
                    numberOfLines={1}
                  >
                    {amenity.name}
                  </Text>
                  <Text
                    style={[styles.amenitySubtext, dynamicStyles.amenitySubtext]}
                  >
                    Included
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      </View>
    );
  };

  // Campus Proximity & Location Card
  const renderLocationSection = () => (
    <View style={[styles.sectionContainer, dynamicStyles.sectionContainer]}>
      <Text style={[styles.sectionHeading, dynamicStyles.sectionHeading]}>
        Location & Campus Vicinity
      </Text>

      <View style={[styles.locationCard, dynamicStyles.locationCard]}>
        <View style={styles.locationTopRow}>
          <View
            style={[
              styles.locationIconBox,
              { backgroundColor: theme.primaryLight },
            ]}
          >
            <MaterialIcons
              name="school"
              size={24}
              color={theme.primary}
            />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={[styles.campusTitle, dynamicStyles.campusTitle]}>
              Campus area
            </Text>
            <Text
              style={[styles.campusDistance, dynamicStyles.campusDistance]}
            >
              {FUTMINNA_AREAS.find((area) => area.id === lodge.campusArea)?.name ?? "Campus area not provided"}
            </Text>
          </View>
        </View>

        <View
          style={[styles.locationDetailRow, { borderTopColor: theme.border }]}
        >
          <MaterialIcons
            name="pin-drop"
            size={18}
            color={theme.textSecondary}
          />
          <Text
            style={[
              styles.locationAddressText,
              dynamicStyles.locationAddressText,
            ]}
            numberOfLines={2}
          >
            {lodge.address ? `${lodge.address}, ` : ""}
            {lodge.city}, {lodge.state}
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.openMapsButton, dynamicStyles.openMapsButton]}
          onPress={handleOpenMaps}
          activeOpacity={0.8}
        >
          <MaterialIcons
            name="directions"
            size={18}
            color={theme.primary}
          />
          <Text
            style={[styles.openMapsButtonText, { color: theme.primary }]}
          >
            Get Directions in Maps
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  // Modern Date Picker & Booking Configuration
  const renderBookingCard = () => (
    <View style={[styles.sectionContainer, dynamicStyles.sectionContainer]}>
      <Text style={[styles.sectionHeading, dynamicStyles.sectionHeading]}>
        Reserve this lodge
      </Text>

      <View style={[styles.bookingWidget, dynamicStyles.bookingWidget]}>
        <Text style={[styles.bookingCardTitle, dynamicStyles.bookingCardTitle]}>
          Select Planned Move-in Date
        </Text>
        <Text style={[styles.bookingCardSubtitle, dynamicStyles.bookingCardSubtitle]}>
          Pick an approximate date when you plan to resume or move in.
        </Text>

        {/* Date Selector Box */}
        <TouchableOpacity
          style={[styles.dateSelectorBox, dynamicStyles.dateSelectorBox]}
          onPress={() => {
            triggerHaptic("selection");
            setShowDatePicker(true);
          }}
          activeOpacity={0.8}
        >
          <View style={styles.dateSelectorLeft}>
            <MaterialIcons
              name="calendar-month"
              size={22}
              color={theme.primary}
            />
            <View style={{ marginLeft: 12 }}>
              <Text
                style={[
                  styles.dateSelectorLabel,
                  dynamicStyles.dateSelectorLabel,
                ]}
              >
                Target Move-in
              </Text>
              <Text
                style={[
                  styles.dateSelectorValue,
                  dynamicStyles.dateSelectorValue,
                ]}
              >
                {formatDateDisplay(selectedDate)}
              </Text>
            </View>
          </View>
          <View style={[styles.changeDatePill, { backgroundColor: theme.primaryLight }]}>
            <Text style={[styles.changeDatePillText, { color: theme.primary }]}>
              Change
            </Text>
          </View>
        </TouchableOpacity>

        {/* Quick Date Presets */}
        <View style={styles.presetButtonsRow}>
          <TouchableOpacity
            style={[styles.presetChip, dynamicStyles.presetChip]}
            onPress={() => handleSetPresetDate(7)}
          >
            <Text style={[styles.presetChipText, dynamicStyles.presetChipText]}>
              Next 7 days
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.presetChip, dynamicStyles.presetChip]}
            onPress={() => handleSetPresetDate(14)}
          >
            <Text style={[styles.presetChipText, dynamicStyles.presetChipText]}>
              In 2 weeks
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.presetChip, dynamicStyles.presetChip]}
            onPress={() => handleSetPresetDate(30)}
          >
            <Text style={[styles.presetChipText, dynamicStyles.presetChipText]}>
              Next month
            </Text>
          </TouchableOpacity>
        </View>

        {/* DateTimePicker Component for Android/iOS */}
        {showDatePicker && (
          <View style={styles.datePickerContainer}>
            <DateTimePicker
              value={selectedDate}
              mode="date"
              display={Platform.OS === "ios" ? "inline" : "default"}
              minimumDate={new Date()}
              onChange={handleDateChange}
            />
            {Platform.OS === "ios" && (
              <TouchableOpacity
                style={[styles.iosDoneButton, { backgroundColor: theme.primary }]}
                onPress={() => setShowDatePicker(false)}
              >
                <Text style={[styles.iosDoneButtonText, { color: theme.buttonText }]}>Confirm Date</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Transparent Cost Breakdown Table */}
        <View style={[styles.priceBreakdownTable, { borderColor: theme.border }]}>
          <View style={styles.breakdownRow}>
            <Text style={[styles.breakdownLabel, dynamicStyles.breakdownLabel]}>
              Base Rent (1 Academic Session)
            </Text>
            <Text style={[styles.breakdownValue, dynamicStyles.breakdownValue]}>
              ₦{lodge.rent.toLocaleString()}
            </Text>
          </View>

          <View style={styles.breakdownRow}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Text
                style={[styles.breakdownLabel, dynamicStyles.breakdownLabel]}
              >
                Kampus Protection & Service Fee
              </Text>
              <MaterialIcons
                name="info-outline"
                size={14}
                color={theme.textTertiary}
              />
            </View>
            <Text style={[styles.breakdownValue, dynamicStyles.breakdownValue]}>
              ₦{serviceFee.toLocaleString()}
            </Text>
          </View>

          <View
            style={[styles.totalBreakdownRow, { borderTopColor: theme.border }]}
          >
            <View>
              <Text style={[styles.totalLabel, dynamicStyles.totalLabel]}>
                Estimated Total
              </Text>
              <Text style={[styles.totalSub, dynamicStyles.totalSub]}>
                Payment status tracked
              </Text>
            </View>
            <Text style={[styles.totalAmount, dynamicStyles.totalAmount]}>
              ₦{totalEstimate.toLocaleString()}
            </Text>
          </View>
        </View>

        {/* Special Requests Input */}
        <Text style={[styles.inputHeading, dynamicStyles.inputHeading]}>
          Special Notes or Requests (Optional)
        </Text>
        <TextInput
          value={specialRequests}
          onChangeText={setSpecialRequests}
          placeholder="e.g. preferred room floor, move-in questions..."
          placeholderTextColor={theme.textTertiary}
          style={[styles.specialRequestsInput, dynamicStyles.specialRequestsInput]}
          multiline
          numberOfLines={3}
          textAlignVertical="top"
        />

        {/* Proceed to checkout CTA */}
        <Button
          title={availability.actionLabel}
          variant={bookingActionDisabled ? "secondary" : "primary"}
          size="lg"
          disabled={bookingActionDisabled}
          onPress={handleCreateBooking}
          fullWidth
          style={{ marginTop: 8 }}
        />
      </View>
    </View>
  );

  // Landlord & Host Verification Card
  const renderLandlordInfo = () => {
    if (!lodge.landlord) return null;

    const landlordName =
      typeof lodge.landlord.fullName === "string"
        ? lodge.landlord.fullName
        : "Property Owner";
    const landlordRating =
      typeof lodge.landlord.rating === "number" ? lodge.landlord.rating : 4.8;
    const landlordReviewCount =
      typeof lodge.landlord.reviewCount === "number"
        ? lodge.landlord.reviewCount
        : 14;

    return (
      <View style={[styles.sectionContainer, dynamicStyles.sectionContainer]}>
        <Text style={[styles.sectionHeading, dynamicStyles.sectionHeading]}>
          Hosted by
        </Text>

        <View style={[styles.hostCard, dynamicStyles.hostCard]}>
          <View style={styles.hostHeaderRow}>
            <View style={styles.hostAvatarWrapper}>
              {lodge.landlord?.profilePicture ? (
                <Image
                  source={lodge.landlord.profilePicture}
                  style={styles.hostAvatar}
                  contentFit="cover"
                />
              ) : (
                <View
                  style={[
                    styles.hostAvatar,
                    styles.hostAvatarPlaceholder,
                    { backgroundColor: theme.primaryLight },
                  ]}
                >
                  <MaterialIcons
                    name="person"
                    size={32}
                    color={theme.primary}
                  />
                </View>
              )}
              {lodge.landlord?.isVerified && (
                <View style={styles.hostVerifiedBadge}>
                  <MaterialIcons name="verified" size={14} color="#fff" />
                </View>
              )}
            </View>

            <View style={{ flex: 1 }}>
              <Text
                style={[styles.hostName, dynamicStyles.hostName]}
                numberOfLines={1}
              >
                {landlordName}
              </Text>
              <Text style={[styles.hostStatus, dynamicStyles.hostStatus]}>
                {lodge.landlord?.isVerified
                  ? "Verified Landlord • Quick responder"
                  : "Property Landlord"}
              </Text>
              <View style={styles.hostRatingRow}>
                <MaterialIcons name="star" size={16} color={theme.accent || "#D49E35"} />
                <Text style={[styles.hostRatingText, dynamicStyles.hostRatingText]}>
                  {landlordRating} ({landlordReviewCount} reviews)
                </Text>
              </View>
            </View>
          </View>

          {/* Quick contact buttons on the landlord card */}
          <View style={styles.hostActionsRow}>
            <TouchableOpacity
              style={[
                styles.hostActionBtn,
                { backgroundColor: theme.surfaceVariant, borderColor: theme.border },
              ]}
              onPress={handleWhatsAppContact}
              activeOpacity={0.8}
            >
              <MaterialIcons name="chat" size={18} color="#25D366" />
              <Text
                style={[styles.hostActionBtnText, { color: theme.text }]}
              >
                WhatsApp
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.hostActionBtn,
                { backgroundColor: theme.surfaceVariant, borderColor: theme.border },
              ]}
              onPress={() => setContactModalVisible(true)}
              activeOpacity={0.8}
            >
              <MaterialIcons
                name="phone-in-talk"
                size={18}
                color={theme.primary}
              />
              <Text
                style={[styles.hostActionBtnText, { color: theme.text }]}
              >
                Call / Inquire
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  // Industry-Standard Sticky Bottom Conversion Bar
  const renderStickyBottomBar = () => (
    <View
      style={[
        styles.stickyBottomBar,
        dynamicStyles.stickyBottomBar,
        shadows.card,
        { paddingBottom: Math.max(insets.bottom, 14) },
      ]}
    >
      <View style={styles.bottomPriceColumn}>
        <View style={{ flexDirection: "row", alignItems: "baseline" }}>
          <Text style={[styles.bottomPriceText, dynamicStyles.bottomPriceText]}>
            {displayPrice}
          </Text>
          <Text style={[styles.bottomPriceSub, dynamicStyles.bottomPriceSub]}>
            {" "}/ yr
          </Text>
        </View>
        <Text style={[styles.bottomGuaranteeText, { color: theme.primary }]}>
          ✓ Inspection code
        </Text>
      </View>

      <View style={styles.bottomActionsRow}>
        <TouchableOpacity
          style={[styles.bottomWhatsAppBtn, shadows.subtle]}
          onPress={handleWhatsAppContact}
          activeOpacity={0.85}
        >
          <MaterialIcons name="chat" size={20} color="#fff" />
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.bottomPrimaryBtn,
            bookingActionDisabled
              ? styles.bottomPrimaryBtnDisabled
              : { backgroundColor: theme.primary },
            shadows.card,
          ]}
          onPress={handleCreateBooking}
          disabled={bookingActionDisabled}
          activeOpacity={0.85}
        >
          <MaterialIcons
            name={bookingActionDisabled ? "lock" : "calendar-today"}
            size={18}
            color={bookingActionDisabled ? theme.textSecondary : theme.buttonText}
            style={{ marginRight: 6 }}
          />
          <Text style={[styles.bottomPrimaryBtnText, { color: bookingActionDisabled ? theme.textSecondary : theme.buttonText }]}>
            {availability.actionLabel}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  // Fullscreen Image Gallery Modal
  const renderGalleryModal = () => {
    const images = lodge.images || [];

    return (
      <Modal
        visible={galleryModalVisible}
        transparent={false}
        animationType="fade"
        onRequestClose={() => setGalleryModalVisible(false)}
      >
        <SafeAreaView style={styles.galleryModalContainer}>
          <View style={styles.galleryTopBar}>
            <TouchableOpacity
              style={styles.galleryCloseBtn}
              onPress={() => setGalleryModalVisible(false)}
            >
              <MaterialIcons name="close" size={24} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.galleryCounterText}>
              {currentImageIndex + 1} / {images.length}
            </Text>
            <TouchableOpacity
              style={styles.galleryCloseBtn}
              onPress={handleShareLodge}
            >
              <MaterialIcons name="share" size={22} color="#fff" />
            </TouchableOpacity>
          </View>

          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={handleCarouselScroll}
            contentOffset={{ x: currentImageIndex * SCREEN_WIDTH, y: 0 }}
          >
            {images.map((img: LodgeImage, idx: number) => (
              <View
                key={img.id || idx}
                style={{
                  width: SCREEN_WIDTH,
                  justifyContent: "center",
                  alignItems: "center",
                }}
              >
                <Image
                  source={img.url}
                  style={styles.galleryFullImage}
                  contentFit="contain"
                />
              </View>
            ))}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    );
  };

  // Contact Landlord Modal Sheet
  const renderContactModal = () => {
    const landlordName =
      typeof lodge.landlord?.fullName === "string"
        ? lodge.landlord.fullName
        : "Property Owner";
    const landlordPhone =
      typeof lodge.landlord?.phone === "string" ? lodge.landlord.phone : "N/A";
    const landlordEmail =
      typeof lodge.landlord?.email === "string" ? lodge.landlord.email : "N/A";

    return (
      <Modal
        visible={contactModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setContactModalVisible(false)}
      >
        <View style={modalStyles.overlay}>
          <TouchableOpacity
            style={modalStyles.backdrop}
            activeOpacity={1}
            onPress={() => setContactModalVisible(false)}
          />
          <View
            style={[
              modalStyles.sheet,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <View
              style={[
                modalStyles.handleBar,
                { backgroundColor: theme.border },
              ]}
            />

            {/* Landlord Info Header */}
            <View style={modalStyles.headerRow}>
              <View style={modalStyles.avatarWrapper}>
                {lodge.landlord?.profilePicture ? (
                  <Image
                    source={{ uri: lodge.landlord.profilePicture }}
                    style={modalStyles.avatar}
                    contentFit="cover"
                  />
                ) : (
                  <View
                    style={[
                      modalStyles.avatar,
                      {
                        backgroundColor: theme.primaryLight,
                        justifyContent: "center",
                        alignItems: "center",
                      },
                    ]}
                  >
                    <MaterialIcons
                      name="person"
                      size={28}
                      color={theme.primary}
                    />
                  </View>
                )}
                {lodge.landlord?.isVerified && (
                  <View style={modalStyles.verifiedBadge}>
                    <MaterialIcons name="verified" size={14} color="#fff" />
                  </View>
                )}
              </View>

              <View style={{ flex: 1 }}>
                <Text
                  style={[modalStyles.landlordName, { color: theme.text }]}
                  numberOfLines={1}
                >
                  {landlordName}
                </Text>
                <Text
                  style={[
                    modalStyles.landlordSubtext,
                    { color: theme.textSecondary },
                  ]}
                >
                  {lodge.landlord?.isVerified
                    ? "Verified Landlord • Direct Contact"
                    : "Property Landlord"}
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setContactModalVisible(false)}
                style={[
                  modalStyles.closeButton,
                  { backgroundColor: theme.surfaceBackground },
                ]}
              >
                <MaterialIcons name="close" size={20} color={theme.text} />
              </TouchableOpacity>
            </View>

            {/* Escrow Safety Advisory Banner */}
            <View
              style={[
                modalStyles.safetyBanner,
                {
                  backgroundColor: isDark ? "#2D2415" : "#FFFBEB",
                  borderColor: isDark ? "#B45309" : "#FDE68A",
                },
              ]}
            >
              <MaterialIcons
                name="shield"
                size={22}
                color={theme.warning || "#D97706"}
                style={{ marginTop: 2 }}
              />
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    modalStyles.safetyTitle,
                    { color: isDark ? "#FDE68A" : "#92400E" },
                  ]}
                >
                  Kampus Booking Protection
                </Text>
                <Text
                  style={[
                    modalStyles.safetyText,
                    { color: isDark ? "#FCD34D" : "#B45309" },
                  ]}
                >
                  Review payment and inspection status in your Kampus booking. Kampus manages the payment and landlord payout. Flutterwave is the payment processor, not an escrow agent.
                </Text>
              </View>
            </View>

            {/* Action buttons */}
            <View style={modalStyles.actionList}>
              {/* WhatsApp Button */}
              <TouchableOpacity
                style={[
                  modalStyles.actionButton,
                  { backgroundColor: "#25D366" },
                ]}
                onPress={() => {
                  setContactModalVisible(false);
                  handleWhatsAppContact();
                }}
                activeOpacity={0.85}
              >
                <MaterialIcons name="chat" size={22} color="#fff" />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={modalStyles.actionButtonTitle}>
                    Chat on WhatsApp
                  </Text>
                  <Text style={modalStyles.actionButtonSub}>
                    Direct message with prefilled lodge details
                  </Text>
                </View>
                <MaterialIcons name="chevron-right" size={22} color="#fff" />
              </TouchableOpacity>

              {/* Phone Call Button */}
              <TouchableOpacity
                style={[
                  modalStyles.actionButton,
                  { backgroundColor: theme.primary },
                ]}
                onPress={() => {
                  setContactModalVisible(false);
                  handlePhoneCall();
                }}
                activeOpacity={0.85}
              >
                <MaterialIcons name="phone" size={22} color={theme.buttonText} />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={[modalStyles.actionButtonTitle, { color: theme.buttonText }]}>
                    Call Landlord Directly
                  </Text>
                  <Text style={[modalStyles.actionButtonSub, { color: theme.buttonText }]}>
                    {landlordPhone}
                  </Text>
                </View>
                <MaterialIcons name="chevron-right" size={22} color={theme.buttonText} />
              </TouchableOpacity>

              {/* Email Option */}
              {landlordEmail !== "N/A" && (
                <TouchableOpacity
                  style={[
                    modalStyles.actionButtonSecondary,
                    {
                      borderColor: theme.border,
                      backgroundColor: theme.surfaceBackground,
                    },
                  ]}
                  onPress={() => {
                    setContactModalVisible(false);
                    handleEmailContact();
                  }}
                  activeOpacity={0.8}
                >
                  <MaterialIcons
                    name="mail-outline"
                    size={22}
                    color={theme.text}
                  />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text
                      style={[
                        modalStyles.actionButtonSecondaryTitle,
                        { color: theme.text },
                      ]}
                    >
                      Send Email Inquiry
                    </Text>
                    <Text
                      style={[
                        modalStyles.actionButtonSecondarySub,
                        { color: theme.textSecondary },
                      ]}
                    >
                      {landlordEmail}
                    </Text>
                  </View>
                  <MaterialIcons
                    name="chevron-right"
                    size={22}
                    color={theme.textTertiary}
                  />
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  return (
    <View style={[styles.container, dynamicStyles.container]}>
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        contentContainerStyle={styles.scrollContent}
      >
        {renderImageCarousel()}
        {renderLodgeInfo()}
        {renderEscrowGuaranteeBanner()}
        {renderDescription()}
        {renderAmenities()}
        {renderLocationSection()}
        {renderBookingCard()}
        {renderLandlordInfo()}
        <View style={styles.bottomSpacer} />
      </ScrollView>

      {/* Sticky Bottom Conversion Bar */}
      {renderStickyBottomBar()}

      {/* Fullscreen Photo Gallery Modal */}
      {renderGalleryModal()}

      {/* Landlord Contact & Safety Modal */}
      {renderContactModal()}
    </View>
  );
}

const modalStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  backdrop: {
    flex: 1,
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 36,
  },
  handleBar: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 16,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  avatarWrapper: {
    position: "relative",
    marginRight: 12,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
  },
  verifiedBadge: {
    position: "absolute",
    bottom: -2,
    right: -2,
    backgroundColor: "#2563EB",
    borderRadius: 10,
    width: 20,
    height: 20,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#fff",
  },
  landlordName: {
    fontSize: 17,
    fontFamily: typography.fonts.bold,
  },
  landlordSubtext: {
    fontSize: 13,
    fontFamily: typography.fonts.regular,
    marginTop: 2,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
  },
  safetyBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 10,
    marginBottom: 18,
  },
  safetyTitle: {
    fontSize: 13,
    fontFamily: typography.fonts.bold,
    marginBottom: 2,
  },
  safetyText: {
    fontSize: 12,
    fontFamily: typography.fonts.regular,
    lineHeight: 16,
  },
  actionList: {
    gap: 10,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  actionButtonTitle: {
    color: "#fff",
    fontFamily: typography.fonts.bold,
    fontSize: 15,
  },
  actionButtonSub: {
    color: "rgba(255,255,255,0.85)",
    fontFamily: typography.fonts.regular,
    fontSize: 12,
    marginTop: 1,
  },
  actionButtonSecondary: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
  },
  actionButtonSecondaryTitle: {
    fontFamily: typography.fonts.bold,
    fontSize: 15,
  },
  actionButtonSecondarySub: {
    fontFamily: typography.fonts.regular,
    fontSize: 12,
    marginTop: 1,
  },
});

const createDynamicStyles = (
  theme: ReturnType<typeof useTheme>["theme"],
  isDark: boolean,
) => {
  return StyleSheet.create({
    container: { backgroundColor: theme.background },
    loadingText: { color: theme.textSecondary },
    errorText: { color: theme.error },
    retryButton: { backgroundColor: theme.primary },
    retryButtonText: { color: theme.buttonText },

    carouselContainer: { backgroundColor: theme.surfaceBackground },
    floatingCircleBtn: {
      backgroundColor: isDark ? "rgba(21, 31, 27, 0.85)" : "rgba(255, 255, 255, 0.92)",
      borderColor: theme.border,
    },

    infoSection: { borderBottomColor: theme.divider },
    title: { color: theme.text },
    priceNumber: { color: theme.text },
    pricePeriod: { color: theme.textSecondary },
    escrowNoticeTag: {
      backgroundColor: isDark ? theme.primarySubtle : theme.infoLight,
      color: isDark ? "#34D399" : "#201B17",
    },
    locationText: { color: theme.textSecondary },

    specsCard: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
    specValue: { color: theme.text },
    specLabel: { color: theme.textSecondary },

    sectionContainer: { borderBottomColor: theme.divider },
    sectionHeading: { color: theme.text },
    descriptionText: { color: theme.textSecondary },

    amenityCard: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
    amenityTitle: { color: theme.text },
    amenitySubtext: { color: theme.textTertiary },

    locationCard: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
    campusTitle: { color: theme.text },
    campusDistance: { color: theme.textSecondary },
    locationAddressText: { color: theme.text },
    openMapsButton: {
      backgroundColor: theme.surfaceVariant,
      borderColor: theme.border,
    },

    bookingWidget: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
    bookingCardTitle: { color: theme.text },
    bookingCardSubtitle: { color: theme.textSecondary },
    dateSelectorBox: {
      backgroundColor: theme.surfaceVariant,
      borderColor: theme.border,
    },
    dateSelectorLabel: { color: theme.textTertiary },
    dateSelectorValue: { color: theme.text },

    presetChip: {
      backgroundColor: theme.surfaceVariant,
      borderColor: theme.border,
    },
    presetChipText: { color: theme.textSecondary },

    breakdownLabel: { color: theme.textSecondary },
    breakdownValue: { color: theme.text },
    totalLabel: { color: theme.text },
    totalSub: { color: theme.textTertiary },
    totalAmount: { color: theme.primary },

    inputHeading: { color: theme.textSecondary },
    specialRequestsInput: {
      backgroundColor: theme.surfaceVariant,
      borderColor: theme.border,
      color: theme.text,
    },

    hostCard: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
    hostName: { color: theme.text },
    hostStatus: { color: theme.textSecondary },
    hostRatingText: { color: theme.textSecondary },

    stickyBottomBar: {
      backgroundColor: theme.surface,
      borderTopColor: theme.divider,
    },
    bottomPriceText: { color: theme.text },
    bottomPriceSub: { color: theme.textSecondary },
  });
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  loadingText: {
    marginTop: 14,
    fontSize: 15,
    fontFamily: typography.fonts.regular,
  },
  errorText: {
    fontSize: 16,
    fontFamily: typography.fonts.regular,
    textAlign: "center",
    marginTop: 12,
  },
  retryButton: {
    marginTop: 20,
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: radius.md,
  },
  retryButtonText: {
    fontSize: 15,
    fontFamily: typography.fonts.bold,
  },

  // Carousel & Floating Top Bar
  carouselContainer: {
    position: "relative",
    width: "100%",
    height: 340,
  },
  carouselImage: {
    width: "100%",
    height: "100%",
  },
  placeholderImage: {
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  placeholderText: {
    fontSize: 14,
    fontFamily: typography.fonts.medium,
    marginTop: 10,
  },
  indicatorContainer: {
    position: "absolute",
    bottom: 16,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
  },
  indicator: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "rgba(255, 255, 255, 0.45)",
  },
  activeIndicator: {
    backgroundColor: "#fff",
    width: 20,
    height: 6,
    borderRadius: 3,
  },
  imageCounterPill: {
    position: "absolute",
    bottom: 14,
    right: 16,
    backgroundColor: "rgba(14, 25, 20, 0.78)",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  imageCounterText: {
    color: "#fff",
    fontSize: 12,
    fontFamily: typography.fonts.bold,
  },
  floatingHeaderBar: {
    position: "absolute",
    left: 16,
    right: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    zIndex: 10,
  },
  headerRightActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  floatingCircleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
  },

  // Information & Header
  infoSection: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 20,
    borderBottomWidth: 1,
  },
  badgesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 14,
    alignItems: "center",
  },
  titlePriceBlock: {
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontFamily: typography.fonts.bold,
    lineHeight: 30,
    letterSpacing: -0.3,
    marginBottom: 10,
  },
  pricingBanner: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  priceContainer: {
    flexDirection: "row",
    alignItems: "baseline",
  },
  priceNumber: {
    fontSize: 26,
    fontFamily: typography.fonts.extraBold,
    letterSpacing: -0.5,
  },
  pricePeriod: {
    fontSize: 15,
    fontFamily: typography.fonts.medium,
  },
  escrowNoticeTag: {
    fontSize: 11,
    fontFamily: typography.fonts.bold,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    overflow: "hidden",
  },
  locationContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  locationText: {
    fontSize: 14,
    fontFamily: typography.fonts.regular,
    flex: 1,
  },
  mapLinkBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  mapLinkText: {
    fontSize: 12,
    fontFamily: typography.fonts.semiBold,
  },

  // Specs Cards
  specsCard: {
    flexDirection: "row",
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: "center",
  },
  specItem: {
    flex: 1,
    alignItems: "center",
  },
  specIconBubble: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 6,
  },
  specValue: {
    fontSize: 15,
    fontFamily: typography.fonts.bold,
  },
  specLabel: {
    fontSize: 11,
    fontFamily: typography.fonts.regular,
    marginTop: 2,
  },
  specDivider: {
    width: 1,
    height: 36,
  },

  // Escrow Banner
  escrowBannerContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  escrowBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 14,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: 12,
  },
  escrowBannerTitle: {
    fontSize: 14,
    fontFamily: typography.fonts.bold,
    marginBottom: 2,
  },
  escrowBannerBody: {
    fontSize: 12,
    fontFamily: typography.fonts.regular,
    lineHeight: 18,
  },

  // Sections
  sectionContainer: {
    paddingHorizontal: 20,
    paddingVertical: 20,
    borderBottomWidth: 1,
  },
  sectionHeading: {
    fontSize: 18,
    fontFamily: typography.fonts.bold,
    letterSpacing: -0.2,
    marginBottom: 12,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  descriptionText: {
    fontSize: 14,
    lineHeight: 22,
    fontFamily: typography.fonts.regular,
  },
  readMoreBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    marginTop: 8,
  },
  readMoreText: {
    fontSize: 14,
    fontFamily: typography.fonts.semiBold,
  },

  // Amenities Grid
  amenitiesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  amenityCard: {
    width: (SCREEN_WIDTH - 52) / 2,
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: 10,
  },
  amenityIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: "center",
    alignItems: "center",
  },
  amenityTextContainer: {
    flex: 1,
  },
  amenityTitle: {
    fontSize: 13,
    fontFamily: typography.fonts.semiBold,
  },
  amenitySubtext: {
    fontSize: 11,
    fontFamily: typography.fonts.regular,
    marginTop: 1,
  },

  // Location card
  locationCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 16,
  },
  locationTopRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  locationIconBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },
  campusTitle: {
    fontSize: 15,
    fontFamily: typography.fonts.bold,
  },
  campusDistance: {
    fontSize: 13,
    fontFamily: typography.fonts.regular,
    marginTop: 2,
  },
  locationDetailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingTop: 12,
    marginTop: 12,
    borderTopWidth: 1,
  },
  locationAddressText: {
    fontSize: 13,
    fontFamily: typography.fonts.regular,
    flex: 1,
  },
  openMapsButton: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    marginTop: 14,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  openMapsButtonText: {
    fontSize: 13,
    fontFamily: typography.fonts.semiBold,
  },

  // Booking Card Widget
  bookingWidget: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 18,
  },
  bookingCardTitle: {
    fontSize: 16,
    fontFamily: typography.fonts.bold,
    marginBottom: 4,
  },
  bookingCardSubtitle: {
    fontSize: 13,
    fontFamily: typography.fonts.regular,
    marginBottom: 16,
  },
  dateSelectorBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: 12,
  },
  dateSelectorLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  dateSelectorLabel: {
    fontSize: 11,
    fontFamily: typography.fonts.regular,
  },
  dateSelectorValue: {
    fontSize: 15,
    fontFamily: typography.fonts.bold,
    marginTop: 2,
  },
  changeDatePill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  changeDatePillText: {
    fontSize: 12,
    fontFamily: typography.fonts.bold,
  },
  presetButtonsRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 16,
  },
  presetChip: {
    flex: 1,
    paddingVertical: 8,
    alignItems: "center",
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  presetChipText: {
    fontSize: 12,
    fontFamily: typography.fonts.medium,
  },
  datePickerContainer: {
    marginBottom: 16,
  },
  iosDoneButton: {
    alignSelf: "flex-end",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radius.sm,
    marginTop: 8,
  },
  iosDoneButtonText: {
    color: "#fff",
    fontFamily: typography.fonts.bold,
    fontSize: 13,
  },
  priceBreakdownTable: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: 14,
    marginBottom: 16,
  },
  breakdownRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  breakdownLabel: {
    fontSize: 13,
    fontFamily: typography.fonts.regular,
  },
  breakdownValue: {
    fontSize: 14,
    fontFamily: typography.fonts.bold,
  },
  totalBreakdownRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 12,
    marginTop: 4,
    borderTopWidth: 1,
  },
  totalLabel: {
    fontSize: 15,
    fontFamily: typography.fonts.bold,
  },
  totalSub: {
    fontSize: 11,
    fontFamily: typography.fonts.regular,
    marginTop: 1,
  },
  totalAmount: {
    fontSize: 18,
    fontFamily: typography.fonts.extraBold,
  },
  inputHeading: {
    fontSize: 13,
    fontFamily: typography.fonts.medium,
    marginBottom: 8,
  },
  specialRequestsInput: {
    borderRadius: radius.md,
    borderWidth: 1,
    padding: 12,
    fontSize: 14,
    minHeight: 76,
    marginBottom: 16,
    fontFamily: typography.fonts.regular,
  },

  // Landlord Host Card
  hostCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 16,
  },
  hostHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  hostAvatarWrapper: {
    position: "relative",
    marginRight: 14,
  },
  hostAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  hostAvatarPlaceholder: {
    justifyContent: "center",
    alignItems: "center",
  },
  hostVerifiedBadge: {
    position: "absolute",
    bottom: -2,
    right: -2,
    backgroundColor: "#201B17",
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#fff",
  },
  hostName: {
    fontSize: 16,
    fontFamily: typography.fonts.bold,
  },
  hostStatus: {
    fontSize: 12,
    fontFamily: typography.fonts.regular,
    marginTop: 2,
  },
  hostRatingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  hostRatingText: {
    fontSize: 12,
    fontFamily: typography.fonts.medium,
  },
  hostActionsRow: {
    flexDirection: "row",
    gap: 10,
  },
  hostActionBtn: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: 6,
  },
  hostActionBtnText: {
    fontSize: 13,
    fontFamily: typography.fonts.semiBold,
  },

  // Sticky Bottom Conversion Bar
  stickyBottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 14,
    borderTopWidth: 1,
  },
  bottomPriceColumn: {
    flex: 1,
  },
  bottomPriceText: {
    fontSize: 20,
    fontFamily: typography.fonts.extraBold,
  },
  bottomPriceSub: {
    fontSize: 13,
    fontFamily: typography.fonts.medium,
  },
  bottomGuaranteeText: {
    fontSize: 11,
    fontFamily: typography.fonts.semiBold,
    marginTop: 2,
  },
  bottomActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  bottomWhatsAppBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#25D366",
    justifyContent: "center",
    alignItems: "center",
  },
  bottomPrimaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: radius.md,
  },
  bottomPrimaryBtnDisabled: {
    backgroundColor: "#9CA3AF",
  },
  bottomPrimaryBtnText: {
    color: "#fff",
    fontSize: 15,
    fontFamily: typography.fonts.bold,
  },

  // Fullscreen Gallery Modal
  galleryModalContainer: {
    flex: 1,
    backgroundColor: "#000",
  },
  galleryTopBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  galleryCloseBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  galleryCounterText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: typography.fonts.bold,
  },
  galleryFullImage: {
    width: SCREEN_WIDTH,
    height: "100%",
  },

  bottomSpacer: {
    height: 100,
  },
});
