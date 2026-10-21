import { radius, shadows, typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { Lodge } from "@/types/lodge.types";
import { MaterialIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import React from "react";
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Badge from "./ui/Badge";
import EmptyState from "./ui/EmptyState";

interface LodgeListingProps {
  lodges: Lodge[];
  onLodgePress?: (lodge: Lodge) => void;
  refreshing?: boolean;
  onRefresh?: () => void | Promise<void>;
  ListHeaderComponent?: React.ReactElement | null;
}

export const LodgeListing: React.FC<LodgeListingProps> = ({
  lodges = [],
  onLodgePress,
  refreshing = false,
  onRefresh,
  ListHeaderComponent,
}) => {
  const { theme, isDark } = useTheme();

  if (lodges.length === 0) {
    return (
      <View style={styles.emptyWrapper}>
        {ListHeaderComponent}
        <EmptyState
          icon="home"
          title="No lodges found"
          description="Try broadening your search or resetting your price filters."
          action={
            onRefresh
              ? {
                  title: "Refresh list",
                  onPress: () => onRefresh(),
                  variant: "secondary",
                }
              : undefined
          }
        />
      </View>
    );
  }

  const renderLodgeCard = ({ item: lodge }: { item: Lodge }) => {
    const primaryImage =
      lodge.images?.find((img) => img.isPrimary) || lodge.images?.[0];

    const formattedRent = Number(lodge.rent || 0).toLocaleString("en-NG", {
      maximumFractionDigits: 0,
    });

    const isVerified = Boolean(lodge.landlord?.isVerified);
    const rating = lodge.landlord?.rating;

    return (
      <TouchableOpacity
        style={[
          styles.card,
          shadows.card,
          {
            backgroundColor: theme.card,
            borderColor: theme.cardBorder,
          },
        ]}
        onPress={() => onLodgePress?.(lodge)}
        activeOpacity={0.92}
      >
        {/* Hero Image Container */}
        <View style={styles.imageContainer}>
          {primaryImage ? (
            <Image
              source={primaryImage.url}
              style={styles.image}
              contentFit="cover"
              transition={200}
            />
          ) : (
            <View
              style={[
                styles.image,
                styles.placeholderImage,
                { backgroundColor: theme.surfaceVariant },
              ]}
            >
              <MaterialIcons
                name="apartment"
                size={48}
                color={theme.textTertiary}
              />
            </View>
          )}

          {/* Top Overlays: Category & Verified */}
          <View style={styles.topOverlayRow}>
            <View style={styles.categoryPill}>
              <Text style={styles.categoryText}>{lodge.category || "Lodge"}</Text>
            </View>

            {isVerified && (
              <Badge
                label="Verified"
                variant="verified"
                size="sm"
                icon="verified"
              />
            )}
          </View>

          {/* Bottom Overlay: Distance to campus */}
          {lodge.distanceToCampus !== undefined && (
            <View style={styles.distanceBadge}>
              <MaterialIcons name="near-me" size={12} color="#FFFFFF" />
              <Text style={styles.distanceText}>
                {lodge.distanceToCampus.toFixed(1)} km to campus
              </Text>
            </View>
          )}
        </View>

        {/* Card Body */}
        <View style={styles.cardBody}>
          {/* Header Row: Title & Rating */}
          <View style={styles.titleRow}>
            <Text
              style={[
                styles.title,
                {
                  color: theme.text,
                  fontFamily: typography.fonts.bold,
                },
              ]}
              numberOfLines={1}
            >
              {lodge.title}
            </Text>

            {rating !== undefined && rating > 0 && (
              <View
                style={[
                  styles.ratingPill,
                  {
                    backgroundColor: isDark ? "#28200C" : "#FDF6E8",
                    borderColor: isDark ? "#3F3214" : "#F2E2BA",
                  },
                ]}
              >
                <MaterialIcons name="star" size={13} color={theme.accent} />
                <Text
                  style={[
                    styles.ratingText,
                    {
                      color: theme.accentText,
                      fontFamily: typography.fonts.bold,
                    },
                  ]}
                >
                  {rating.toFixed(1)}
                </Text>
              </View>
            )}
          </View>

          {/* Location line */}
          <View style={styles.locationRow}>
            <MaterialIcons
              name="location-on"
              size={14}
              color={theme.textSecondary}
            />
            <Text
              style={[
                styles.locationText,
                {
                  color: theme.textSecondary,
                  fontFamily: typography.fonts.medium,
                },
              ]}
              numberOfLines={1}
            >
              {lodge.address ? `${lodge.address}, ` : ""}
              {lodge.city}, {lodge.state}
            </Text>
          </View>

          {/* Features / Amenities Row */}
          <View style={styles.featuresRow}>
            <View
              style={[
                styles.featureChip,
                {
                  backgroundColor: theme.surfaceVariant,
                },
              ]}
            >
              <MaterialIcons
                name="door-front"
                size={13}
                color={theme.primary}
              />
              <Text
                style={[
                  styles.featureText,
                  {
                    color: theme.textSecondary,
                    fontFamily: typography.fonts.medium,
                  },
                ]}
              >
                {lodge.numberOfRooms || 1} room
                {(lodge.numberOfRooms || 1) > 1 ? "s" : ""}
              </Text>
            </View>

            {lodge.amenities &&
              lodge.amenities.slice(0, 2).map((amenity) => (
                <View
                  key={amenity.id}
                  style={[
                    styles.featureChip,
                    {
                      backgroundColor: theme.surfaceVariant,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.featureText,
                      {
                        color: theme.textSecondary,
                        fontFamily: typography.fonts.medium,
                      },
                    ]}
                  >
                    {amenity.name}
                  </Text>
                </View>
              ))}

            {lodge.amenities && lodge.amenities.length > 2 && (
              <View
                style={[
                  styles.featureChip,
                  {
                    backgroundColor: theme.surfaceVariant,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.featureText,
                    {
                      color: theme.textTertiary,
                      fontFamily: typography.fonts.medium,
                    },
                  ]}
                >
                  +{lodge.amenities.length - 2}
                </Text>
              </View>
            )}
          </View>

          {/* Footer: Price & Landlord */}
          <View
            style={[
              styles.cardFooter,
              {
                borderTopColor: theme.divider,
              },
            ]}
          >
            <View style={styles.priceContainer}>
              <View style={styles.priceRow}>
                <Text
                  style={[
                    styles.currencySymbol,
                    {
                      color: theme.primary,
                      fontFamily: typography.fonts.bold,
                    },
                  ]}
                >
                  ₦
                </Text>
                <Text
                  style={[
                    styles.priceValue,
                    {
                      color: theme.text,
                      fontFamily: typography.fonts.extraBold,
                    },
                  ]}
                >
                  {formattedRent}
                </Text>
                <Text
                  style={[
                    styles.pricePeriod,
                    {
                      color: theme.textTertiary,
                      fontFamily: typography.fonts.regular,
                    },
                  ]}
                >
                  /year
                </Text>
              </View>
            </View>

            {lodge.landlord?.fullName && (
              <View style={styles.landlordContainer}>
                <Text
                  style={[
                    styles.byLabel,
                    {
                      color: theme.textTertiary,
                      fontFamily: typography.fonts.regular,
                    },
                  ]}
                >
                  By
                </Text>
                <Text
                  style={[
                    styles.landlordName,
                    {
                      color: theme.text,
                      fontFamily: typography.fonts.semiBold,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {lodge.landlord.fullName}
                </Text>
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <FlatList
      style={styles.list}
      data={lodges}
      renderItem={renderLodgeCard}
      keyExtractor={(item) => item.id}
      ListHeaderComponent={ListHeaderComponent}
      contentContainerStyle={styles.listContainer}
      refreshing={refreshing}
      onRefresh={onRefresh}
      showsVerticalScrollIndicator={false}
    />
  );
};

export default LodgeListing;

const styles = StyleSheet.create({
  list: {
    flex: 1,
  },
  listContainer: {
    paddingBottom: 40,
    gap: 14,
  },
  emptyWrapper: {
    flex: 1,
  },
  card: {
    borderRadius: radius.xl,
    overflow: "hidden",
    borderWidth: 1,
    marginHorizontal: 2,
  },
  imageContainer: {
    position: "relative",
    width: "100%",
    height: 195,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  placeholderImage: {
    alignItems: "center",
    justifyContent: "center",
  },
  topOverlayRow: {
    position: "absolute",
    top: 12,
    left: 12,
    right: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  categoryPill: {
    backgroundColor: "rgba(12, 24, 18, 0.72)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  categoryText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontFamily: typography.fonts.semiBold,
    textTransform: "capitalize",
    letterSpacing: 0.3,
  },
  distanceBadge: {
    position: "absolute",
    bottom: 10,
    left: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(10, 20, 15, 0.7)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.sm,
  },
  distanceText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontFamily: typography.fonts.medium,
  },
  cardBody: {
    padding: 14,
    gap: 10,
  },
  titleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  title: {
    fontSize: 16,
    flex: 1,
    letterSpacing: -0.2,
  },
  ratingPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  ratingText: {
    fontSize: 11,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: -4,
  },
  locationText: {
    fontSize: 12,
    flex: 1,
  },
  featuresRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
    paddingVertical: 2,
  },
  featureChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.sm,
  },
  featureText: {
    fontSize: 11,
  },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 10,
    borderTopWidth: 1,
    marginTop: 2,
  },
  priceContainer: {
    flexDirection: "column",
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 2,
  },
  currencySymbol: {
    fontSize: 14,
  },
  priceValue: {
    fontSize: 18,
    letterSpacing: -0.3,
  },
  pricePeriod: {
    fontSize: 12,
    marginLeft: 2,
  },
  landlordContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    maxWidth: 160,
  },
  byLabel: {
    fontSize: 11,
  },
  landlordName: {
    fontSize: 12,
  },
});
