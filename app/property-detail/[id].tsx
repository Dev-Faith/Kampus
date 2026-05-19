import { useGetBookingsQuery } from "@/api/bookings.api";
import {
  useGetLodgeByIdQuery,
  useSaveLodgeMutation,
  useUnsaveLodgeMutation,
} from "@/api/lodges.api";
import { useTheme } from "@/contexts/ThemeContext";
import { Amenity } from "@/types";
import { MaterialIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Map amenity names to icon names
const getAmenityIcon = (
  iconName?: string,
): React.ComponentProps<typeof MaterialIcons>["name"] => {
  const iconMap: Record<
    string,
    React.ComponentProps<typeof MaterialIcons>["name"]
  > = {
    AC: "ac-unit",
    kitchen: "kitchen",
    parking: "local-parking",
    wifi: "wifi",
    security: "security",
    pool: "pool",
    gym: "fitness-center",
    prepaid_meter: "electric-bolt",
    borehole: "water-drop",
    starlink: "satellite",
    generator: "electrical-services",
  };

  const defaultIcon = "check-circle";
  return (iconName && iconMap[iconName]) || defaultIcon;
};

const formatDateForInput = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const formatOccupancyStatus = (status: string | undefined): string => {
  if (!status) return "N/A";
  // Convert all-caps status to title case (e.g., "AVAILABLE" -> "Available")
  return status
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

export default function PropertyDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isSaved, setIsSaved] = useState(false);
  const [moveInDate, setMoveInDate] = useState(
    formatDateForInput(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)),
  );
  const [specialRequests, setSpecialRequests] = useState("");
  const [saveLodge] = useSaveLodgeMutation();
  const [unsaveLodge] = useUnsaveLodgeMutation();

  const { isDark, toggleTheme, theme } = useTheme();
  const dynamicStyles = useMemo(() => createDynamicStyles(theme), [theme]);
  const {
    data: lodge,
    isLoading,
    error,
  } = useGetLodgeByIdQuery(id || "", {
    skip: !id,
  });

  const { data: bookingsData } = useGetBookingsQuery(
    { page: 1, pageSize: 20 },
    { skip: !id },
  );

  React.useEffect(() => {
    // Initialize saved state from lodge if available
    if (lodge && typeof (lodge as any).saved === "boolean") {
      setIsSaved((lodge as any).saved as boolean);
    }
  }, [lodge]);

  if (!id) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.errorText}>Lodge ID not found</Text>
      </SafeAreaView>
    );
  }

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#1D1D1D" />
          <Text style={styles.loadingText}>Loading property details...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error || !lodge) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContainer}>
          <MaterialIcons name="error-outline" size={48} color="#FF3B30" />
          <Text style={styles.errorText}>Failed to load property</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => router.back()}
          >
            <Text style={styles.retryButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const displayPrice = lodge.rent
    ? lodge.rent.toLocaleString("en-NG", {
        style: "currency",
        currency: "NGN",
        minimumFractionDigits: 0,
      })
    : "N/A";

  const primaryImage =
    lodge.images?.find((img) => img.isPrimary) || lodge.images?.[0];
  const occupancyStatusRaw = lodge.occupancyStatus ?? lodge.status;
  const occupancyStatus =
    typeof occupancyStatusRaw === "string"
      ? occupancyStatusRaw.toLowerCase()
      : undefined;
  // Only unavailable if status explicitly indicates unavailability
  const isAvailable = !occupancyStatus?.includes("unavailable") ?? true;
  const isBooked =
    occupancyStatus?.includes("booked") ||
    occupancyStatus?.includes("occupied") ||
    occupancyStatus?.includes("unavailable");
  const hasExistingActiveBooking = Boolean(
    bookingsData?.data?.items?.some(
      (booking) =>
        booking.lodgeId === lodge.id &&
        ["pending", "confirmed", "active", "inspection_pending"].includes(
          booking.status?.toLowerCase(),
        ),
    ),
  );

  console.log("[PropertyDetail] occupancyStatusRaw:", occupancyStatusRaw);
  console.log("[PropertyDetail] occupancyStatus (lowercase):", occupancyStatus);
  console.log("[PropertyDetail] isAvailable:", isAvailable);
  console.log("[PropertyDetail] isBooked:", isBooked);
  console.log(
    "[PropertyDetail] hasExistingActiveBooking:",
    hasExistingActiveBooking,
  );

  const handleSaveLodge = () => {
    // Optimistic update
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
        // rollback
        setIsSaved(!next);
        Alert.alert(
          "Error",
          "Failed to update saved status. Please try again.",
        );
      }
    })();
  };

  const handleContactLandlord = () => {
    // TODO: Open contact/booking modal
    console.log("Contact landlord:", lodge.landlord?.phone);
  };

  const handleCreateBooking = async () => {
    if (isBooked || hasExistingActiveBooking || !isAvailable) {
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

  const renderImageCarousel = () => (
    <View style={[styles.carouselContainer, dynamicStyles.carouselContainer]}>
      {lodge.images && lodge.images.length > 0 ? (
        <>
          <Image
            source={lodge.images[currentImageIndex].url}
            style={styles.carouselImage}
            contentFit="cover"
          />

          {/* Image Indicators */}
          {lodge.images.length > 1 && (
            <View style={styles.indicatorContainer}>
              {lodge.images.map((_, index) => (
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

          {/* Navigation Arrows */}
          {lodge.images.length > 1 && (
            <>
              <TouchableOpacity
                style={[styles.navButton, styles.leftButton]}
                onPress={() =>
                  setCurrentImageIndex((prev) =>
                    prev === 0 ? lodge.images.length - 1 : prev - 1,
                  )
                }
                activeOpacity={0.7}
              >
                <MaterialIcons name="chevron-left" size={28} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.navButton, styles.rightButton]}
                onPress={() =>
                  setCurrentImageIndex((prev) =>
                    prev === lodge.images.length - 1 ? 0 : prev + 1,
                  )
                }
                activeOpacity={0.7}
              >
                <MaterialIcons name="chevron-right" size={28} color="#fff" />
              </TouchableOpacity>
            </>
          )}

          {/* Image Counter */}
          <View style={styles.imageCounter}>
            <Text style={styles.imageCounterText}>
              {currentImageIndex + 1}/{lodge.images.length}
            </Text>
          </View>
        </>
      ) : (
        <View style={[styles.carouselImage, styles.placeholderImage]}>
          <MaterialIcons name="image-not-supported" size={60} color="#ccc" />
        </View>
      )}

      {/* Header Buttons */}
      <TouchableOpacity
        style={[
          styles.headerButton,
          dynamicStyles.headerButton,
          styles.backButton,
          dynamicStyles.navButton,
        ]}
        onPress={() => router.back()}
        activeOpacity={0.7}
      >
        <MaterialIcons name="chevron-left" size={28} color={theme.primary} />
      </TouchableOpacity>

      <TouchableOpacity
        style={[
          styles.headerButton,
          dynamicStyles.headerButton,
          styles.saveButton,
        ]}
        onPress={handleSaveLodge}
        activeOpacity={0.7}
      >
        <MaterialIcons
          name={isSaved ? "favorite" : "favorite-border"}
          size={24}
          color={isSaved ? "#FF3B30" : theme.primary}
        />
      </TouchableOpacity>
    </View>
  );

  const renderLodgeInfo = () => (
    <View style={[styles.infoSection, dynamicStyles.infoSection]}>
      {/* Title and Price */}
      <View style={styles.headerRow}>
        <View style={styles.titleColumn}>
          <Text style={[styles.title, dynamicStyles.title]}>{lodge.title}</Text>
          <View style={styles.locationRow}>
            <MaterialIcons name="location-on" size={16} color="#666" />
            <Text style={[styles.location, dynamicStyles.location]}>
              {lodge.city}, {lodge.state}
            </Text>
          </View>
        </View>
        <Text style={[styles.price, dynamicStyles.price]}>{displayPrice}</Text>
      </View>

      {/* Badges */}
      <View style={styles.badgesRow}>
        <View style={styles.badge}>
          <Text style={[styles.badgeText, dynamicStyles.badgeText]}>
            {lodge.category}
          </Text>
        </View>
        <View style={styles.badge}>
          <Text style={[styles.badgeText, dynamicStyles.badgeText]}>
            {formatOccupancyStatus(occupancyStatusRaw as string)}
          </Text>
        </View>
        {lodge.landlord?.isVerified && (
          <View style={styles.verifiedBadge}>
            <MaterialIcons name="verified" size={14} color="#fff" />
            <Text style={styles.verifiedBadgeText}>Verified</Text>
          </View>
        )}
      </View>

      {/* Quick Stats */}
      <View style={styles.statsRow}>
        <View style={styles.statItem}>
          <MaterialIcons name="door-front" size={20} color={theme.text} />
          <Text style={[styles.statLabel, dynamicStyles.statLabel]}>Rooms</Text>
          <Text style={[styles.statValue, dynamicStyles.statValue]}>
            {lodge.numberOfRooms}
          </Text>
        </View>
        <View style={styles.statItem}>
          <MaterialIcons name="people" size={20} color={theme.text} />
          <Text style={[styles.statLabel, dynamicStyles.statLabel]}>
            Capacity
          </Text>
          <Text style={[styles.statValue, dynamicStyles.statValue]}>
            {lodge.capacity}
          </Text>
        </View>
        <View style={styles.statItem}>
          <MaterialIcons name="location-on" size={20} color={theme.text} />
          <Text style={[styles.statLabel, dynamicStyles.statLabel]}>
            Distance
          </Text>
          <Text style={[styles.statValue, dynamicStyles.statValue]}>
            {lodge.distanceToCampus?.toFixed(1) || "N/A"} km
          </Text>
        </View>
      </View>
    </View>
  );

  const renderDescription = () => (
    <View style={styles.descriptionSection}>
      <Text style={[styles.sectionTitle, dynamicStyles.sectionTitle]}>
        About this property
      </Text>
      <Text style={[styles.description, dynamicStyles.description]}>
        {lodge.description}
      </Text>
    </View>
  );

  const serviceFee =
    lodge.serviceFee ?? Math.max(15000, Math.round(lodge.rent * 0.05));
  const totalEstimate = lodge.rent + serviceFee;

  const renderBookingSection = () => (
    <View style={styles.bookingSection}>
      <Text style={[styles.sectionTitle, dynamicStyles.sectionTitle]}>
        Book this lodge
      </Text>

      <View style={[styles.bookingCard, dynamicStyles.bookingCard]}>
        <Text style={[styles.bookingLabel, dynamicStyles.bookingLabel]}>
          Move-in date
        </Text>
        <TextInput
          value={moveInDate}
          onChangeText={setMoveInDate}
          placeholder="YYYY-MM-DD"
          placeholderTextColor="#999"
          style={[styles.input, dynamicStyles.input]}
          autoCapitalize="none"
          keyboardType="numbers-and-punctuation"
        />

        <View style={[styles.bookingSummaryRow]}>
          <View style={[styles.summaryItem, dynamicStyles.summaryItem]}>
            <Text style={[styles.summaryLabel, dynamicStyles.summaryLabel]}>
              Rent
            </Text>
            <Text style={[styles.summaryValue, dynamicStyles.summaryValue]}>
              ₦{lodge.rent.toLocaleString()}
            </Text>
          </View>
          <View style={[styles.summaryItem, dynamicStyles.summaryItem]}>
            <Text style={[styles.summaryLabel, dynamicStyles.summaryLabel]}>
              Service fee
            </Text>
            <Text style={[styles.summaryValue, dynamicStyles.summaryValue]}>
              ₦{serviceFee.toLocaleString()}
            </Text>
          </View>
        </View>

        <View style={[styles.totalRow, dynamicStyles.totalRow]}>
          <Text style={[styles.totalLabel, dynamicStyles.totalLabel]}>
            Estimated total
          </Text>
          <Text style={[styles.totalValue, dynamicStyles.totalValue]}>
            ₦{totalEstimate.toLocaleString()}
          </Text>
        </View>

        <Text style={[styles.bookingLabel, dynamicStyles.bookingLabel]}>
          Special requests
        </Text>
        <TextInput
          value={specialRequests}
          onChangeText={setSpecialRequests}
          placeholder="Anything the landlord should know?"
          placeholderTextColor="#999"
          style={[styles.input, styles.textArea, dynamicStyles.input]}
          multiline
          numberOfLines={4}
          textAlignVertical="top"
        />

        <TouchableOpacity
          style={[
            styles.bookButton,
            dynamicStyles.bookButton,
            (isBooked || !isAvailable) && styles.bookButtonDisabled,
          ]}
          onPress={handleCreateBooking}
          disabled={isBooked || !isAvailable}
          activeOpacity={0.8}
        >
          <Text style={[styles.bookButtonText, dynamicStyles.bookButtonText]}>
            {isBooked || !isAvailable
              ? "Already booked"
              : "Continue to checkout"}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderAmenities = () => {
    if (!lodge.amenities || lodge.amenities.length === 0) {
      return null;
    }

    return (
      <View style={styles.amenitiesSection}>
        <Text style={[styles.sectionTitle, dynamicStyles.sectionTitle]}>
          Amenities
        </Text>
        <View style={styles.amenitiesGrid}>
          {lodge.amenities.map((amenity: Amenity) => (
            <View
              key={amenity.id}
              style={[styles.amenityItem, dynamicStyles.amenityItem]}
            >
              <View style={[styles.amenityIconContainer]}>
                <MaterialIcons
                  name={getAmenityIcon(amenity.icon)}
                  size={24}
                  color={theme.text}
                />
              </View>
              <Text
                style={[styles.amenityName, dynamicStyles.amenityName]}
                numberOfLines={2}
              >
                {amenity.name}
              </Text>
            </View>
          ))}
        </View>
      </View>
    );
  };

  const renderLandlordInfo = () => {
    if (!lodge.landlord) {
      return null;
    }

    const landlordName =
      typeof lodge.landlord.fullName === "string"
        ? lodge.landlord.fullName
        : "Property Owner";
    const landlordEmail =
      typeof lodge.landlord.email === "string" ? lodge.landlord.email : "N/A";
    const landlordPhone =
      typeof lodge.landlord.phone === "string" ? lodge.landlord.phone : "N/A";
    const landlordRating =
      typeof lodge.landlord.rating === "number" ? lodge.landlord.rating : null;
    const landlordReviewCount =
      typeof lodge.landlord.reviewCount === "number"
        ? lodge.landlord.reviewCount
        : 0;

    return (
      <View style={[styles.landlordSection, dynamicStyles.landlordSection]}>
        <Text style={[styles.sectionTitle, dynamicStyles.sectionTitle]}>
          Property Owner
        </Text>
        <View style={[styles.landlordCard, dynamicStyles.landlordCard]}>
          <View style={[styles.landlordHeader]}>
            <View style={[styles.landlordAvatarContainer]}>
              {lodge.landlord?.profilePicture ? (
                <Image
                  source={lodge.landlord.profilePicture}
                  style={styles.landlordAvatar}
                  contentFit="cover"
                />
              ) : (
                <View style={[styles.landlordAvatar, styles.avatarPlaceholder]}>
                  <MaterialIcons
                    name="person"
                    size={32}
                    color={theme.textSecondary}
                  />
                </View>
              )}
              {lodge.landlord?.isVerified && (
                <View style={styles.verifiedBadgeSmall}>
                  <MaterialIcons name="verified" size={16} color="#fff" />
                </View>
              )}
            </View>
            <View style={styles.landlordInfo}>
              <Text
                style={[styles.landlordName, dynamicStyles.landlordName]}
                numberOfLines={1}
              >
                {landlordName}
              </Text>
              <Text
                style={[styles.landlordStatus, dynamicStyles.landlordStatus]}
              >
                {lodge.landlord?.isVerified ? "Verified Landlord" : "Landlord"}
              </Text>
              {landlordRating ? (
                <View style={styles.ratingRow}>
                  <MaterialIcons name="star" size={16} color="#FFB800" />
                  <Text style={[styles.rating, dynamicStyles.rating]}>
                    {landlordRating} ({landlordReviewCount})
                  </Text>
                </View>
              ) : null}
            </View>
          </View>

          <View style={styles.landlordDetails}>
            <View style={styles.detailRow}>
              <MaterialIcons
                name="email"
                size={18}
                color={theme.textSecondary}
              />
              <Text style={[styles.detailText, dynamicStyles.detailText]}>
                {landlordEmail}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <MaterialIcons
                name="phone"
                size={18}
                color={theme.textSecondary}
              />
              <Text style={[styles.detailText, dynamicStyles.detailText]}>
                {landlordPhone}
              </Text>
            </View>
          </View>
        </View>
      </View>
    );
  };

  const renderContactButtons = () => (
    <View style={[styles.contactSection, dynamicStyles.contactSection]}>
      <TouchableOpacity
        style={[styles.contactButton, dynamicStyles.contactButton]}
        onPress={handleContactLandlord}
        activeOpacity={0.8}
      >
        <MaterialIcons name="phone" size={20} color="#fff" />
        <Text
          style={[styles.contactButtonText, dynamicStyles.contactButtonText]}
        >
          Call Landlord
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[
          styles.contactButton,
          styles.messageButton,
          dynamicStyles.messageButton,
        ]}
        onPress={() => {
          /* TODO: Open message screen */
          console.log("Message landlord");
        }}
        activeOpacity={0.8}
      >
        <MaterialIcons name="mail" size={20} color="#1D1D1D" />
        <Text
          style={[styles.messageButtonText, dynamicStyles.messageButtonText]}
        >
          Send Message
        </Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView
      style={[styles.container, dynamicStyles.container]}
      edges={["top"]}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        contentContainerStyle={styles.scrollContent}
      >
        {renderImageCarousel()}
        {renderLodgeInfo()}
        {renderDescription()}
        {renderAmenities()}
        {renderBookingSection()}
        {renderLandlordInfo()}
        <View style={styles.spacer} />
      </ScrollView>

      {/* Sticky Contact Section */}
      {renderContactButtons()}
    </SafeAreaView>
  );
}

const createDynamicStyles = (theme: ReturnType<typeof useTheme>["theme"]) => {
  return StyleSheet.create({
    container: { backgroundColor: theme.background },
    loadingText: { color: theme.textSecondary },
    errorText: { color: theme.error },
    retryButton: { backgroundColor: theme.primary },
    retryButtonText: { color: theme.buttonText },

    carouselContainer: { backgroundColor: theme.surfaceBackground },
    placeholderImage: { backgroundColor: theme.surfaceBackground },
    indicator: { backgroundColor: theme.card },
    activeIndicator: { backgroundColor: theme.card },
    navButton: { backgroundColor: theme.surface },
    imageCounter: { backgroundColor: theme.primary },
    imageCounterText: { color: theme.buttonText },
    headerButton: { backgroundColor: theme.surface },

    infoSection: { borderBottomColor: theme.divider },
    title: { color: theme.text },
    location: { color: theme.textSecondary },
    price: { color: theme.text },

    badge: {
      backgroundColor: theme.surfaceBackground,
      borderColor: theme.border,
    },
    badgeText: { color: theme.badgeText },
    verifiedBadge: { backgroundColor: theme.primary },
    verifiedBadgeText: { color: theme.buttonText },

    statsRow: { borderTopColor: theme.border },
    statLabel: { color: theme.textTertiary },
    statValue: { color: theme.text },

    sectionTitle: { color: theme.text },
    description: { color: theme.textSecondary },

    bookingSection: { borderBottomColor: theme.divider },
    bookingCard: {
      backgroundColor: theme.surfaceBackground,
      borderColor: theme.cardBorder,
    },
    bookingLabel: { color: theme.textSecondary },
    input: {
      backgroundColor: theme.input,
      borderColor: theme.inputBorder,
      color: theme.text,
    },

    summaryItem: {
      backgroundColor: theme.surface,
      borderColor: theme.cardBorder,
    },
    summaryLabel: { color: theme.textSecondary },
    summaryValue: { color: theme.text },

    totalRow: { borderColor: theme.divider },
    totalLabel: { color: theme.textSecondary },
    totalValue: { color: theme.text },

    bookButton: { backgroundColor: theme.primary },
    bookButtonText: { color: theme.buttonText },

    amenitiesSection: { borderBottomColor: theme.divider },
    amenityItem: {
      backgroundColor: theme.surfaceBackground,
      borderColor: theme.border,
    },
    amenityName: { color: theme.text },

    landlordSection: { borderBottomColor: theme.divider },
    landlordCard: {
      backgroundColor: theme.surfaceBackground,
      borderColor: theme.border,
    },
    landlordAvatar: { backgroundColor: theme.avatarPlaceholder },
    verifiedBadgeSmall: {
      backgroundColor: theme.primary,
      borderColor: theme.buttonText,
    },
    landlordName: { color: theme.text },
    landlordStatus: { color: theme.textSecondary },
    rating: { color: theme.textSecondary },
    landlordDetails: { borderTopColor: theme.border },
    detailText: { color: theme.text },

    contactSection: { backgroundColor: theme.surface },
    contactButton: { backgroundColor: theme.primary },
    contactButtonText: { color: theme.buttonText },
    messageButton: {
      backgroundColor: theme.surfaceBackground,
      borderColor: theme.border,
    },
    messageButtonText: { color: theme.text },
  });
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    // backgroundColor: "#fff",
  },
  scrollContent: {
    flexGrow: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: "#666",
    fontFamily: "Atkinson-Regular",
  },
  errorText: {
    fontSize: 16,
    color: "#FF3B30",
    fontFamily: "Atkinson-Regular",
    textAlign: "center",
  },
  retryButton: {
    marginTop: 20,
    backgroundColor: "#1D1D1D",
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: "#fff",
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
  },

  // Carousel Styles
  carouselContainer: {
    position: "relative",
    width: "100%",
    height: 320,
    backgroundColor: "#F5F5F5",
  },
  carouselImage: {
    width: "100%",
    height: "100%",
  },
  placeholderImage: {
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F5F5F5",
  },
  indicatorContainer: {
    position: "absolute",
    bottom: 16,
    left: "50%",
    transform: [{ translateX: -40 }],
    flexDirection: "row",
    gap: 6,
  },
  indicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "rgba(255, 255, 255, 0.5)",
  },
  activeIndicator: {
    backgroundColor: "#fff",
    width: 24,
  },
  navButton: {
    position: "absolute",
    top: "50%",
    transform: [{ translateY: -14 }],
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(29, 29, 29, 0.7)",
    justifyContent: "center",
    alignItems: "center",
  },
  leftButton: {
    left: 12,
  },
  rightButton: {
    right: 12,
  },
  imageCounter: {
    position: "absolute",
    bottom: 16,
    right: 16,
    backgroundColor: "rgba(29, 29, 29, 0.8)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  imageCounterText: {
    color: "#fff",
    fontSize: 12,
    fontFamily: "Atkinson-Bold",
  },
  headerButton: {
    position: "absolute",
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
    top: 12,
  },
  saveButton: {
    right: 12,
  },

  backButton: {
    left: 12,
  },

  // Info Section
  infoSection: {
    paddingHorizontal: 16,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 16,
  },
  titleColumn: {
    flex: 1,
    marginRight: 12,
  },
  title: {
    fontSize: 22,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
    marginBottom: 8,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  location: {
    fontSize: 13,
    color: "#666",
    fontFamily: "Atkinson-Regular",
  },
  price: {
    fontSize: 24,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
  },
  badgesRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 16,
    flexWrap: "wrap",
  },
  badge: {
    backgroundColor: "#F5F5F5",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  badgeText: {
    fontSize: 12,
    fontFamily: "Atkinson-Regular",
    color: "#1D1D1D",
  },
  verifiedBadge: {
    backgroundColor: "#1D1D1D",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  verifiedBadgeText: {
    fontSize: 12,
    fontFamily: "Atkinson-Regular",
    color: "#fff",
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#E0E0E0",
  },
  statItem: {
    alignItems: "center",
    flex: 1,
  },
  statLabel: {
    fontSize: 11,
    color: "#999",
    fontFamily: "Atkinson-Regular",
    marginTop: 4,
  },
  statValue: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
    marginTop: 2,
  },

  // Description Section
  descriptionSection: {
    paddingHorizontal: 16,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  bookingSection: {
    paddingHorizontal: 16,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
    marginBottom: 12,
  },
  description: {
    fontSize: 14,
    lineHeight: 22,
    color: "#666",
    fontFamily: "Atkinson-Regular",
  },
  bookingCard: {
    backgroundColor: "#F5F5F5",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  bookingSummaryRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 12,
    marginBottom: 12,
  },
  bookingLabel: {
    fontSize: 13,
    color: "#666",
    fontFamily: "Atkinson-Regular",
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: "#1D1D1D",
    fontFamily: "Atkinson-Regular",
  },
  textArea: {
    minHeight: 100,
    marginBottom: 16,
  },
  summaryItem: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#EAEAEA",
  },
  summaryLabel: {
    fontSize: 12,
    color: "#666",
    fontFamily: "Atkinson-Regular",
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: 16,
    color: "#1D1D1D",
    fontFamily: "Atkinson-Bold",
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 14,
    marginBottom: 14,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#E5E5E5",
  },
  totalLabel: {
    fontSize: 14,
    color: "#666",
    fontFamily: "Atkinson-Regular",
  },
  totalValue: {
    fontSize: 18,
    color: "#1D1D1D",
    fontFamily: "Atkinson-Bold",
  },
  bookButton: {
    backgroundColor: "#1D1D1D",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  bookButtonDisabled: {
    opacity: 0.6,
  },
  bookButtonText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
  },

  // Amenities Section
  amenitiesSection: {
    paddingHorizontal: 16,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  amenitiesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  amenityItem: {
    width: "48%",
    backgroundColor: "#F5F5F5",
    paddingHorizontal: 12,
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  amenityIconContainer: {
    marginBottom: 8,
  },
  amenityName: {
    fontSize: 12,
    fontFamily: "Atkinson-Regular",
    color: "#1D1D1D",
    textAlign: "center",
  },

  // Landlord Section
  landlordSection: {
    paddingHorizontal: 16,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  landlordCard: {
    backgroundColor: "#F5F5F5",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  landlordHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  landlordAvatarContainer: {
    position: "relative",
    marginRight: 16,
  },
  landlordAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#E0E0E0",
  },
  avatarPlaceholder: {
    justifyContent: "center",
    alignItems: "center",
  },
  verifiedBadgeSmall: {
    position: "absolute",
    bottom: 0,
    right: 0,
    backgroundColor: "#1D1D1D",
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#fff",
  },
  landlordInfo: {
    flex: 1,
  },
  landlordName: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
    marginBottom: 4,
  },
  landlordStatus: {
    fontSize: 12,
    color: "#666",
    fontFamily: "Atkinson-Regular",
    marginBottom: 4,
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  rating: {
    fontSize: 12,
    fontFamily: "Atkinson-Regular",
    color: "#666",
  },
  landlordDetails: {
    gap: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#E0E0E0",
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  detailText: {
    fontSize: 13,
    color: "#1D1D1D",
    fontFamily: "Atkinson-Regular",
    flex: 1,
  },

  // Contact Section
  contactSection: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 32,
    paddingVertical: 16,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#E0E0E0",
  },
  contactButton: {
    flex: 1,
    backgroundColor: "#1D1D1D",
    borderRadius: 8,
    paddingVertical: 14,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  contactButtonText: {
    color: "#fff",
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
  },
  messageButton: {
    backgroundColor: "#F5F5F5",
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  messageButtonText: {
    color: "#1D1D1D",
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
  },

  spacer: {
    height: 20,
  },
});
