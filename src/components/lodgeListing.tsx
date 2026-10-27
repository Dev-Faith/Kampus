import { useSaveLodgeMutation, useUnsaveLodgeMutation } from "@/api/lodges.api";
import { radius, shadows, typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { useAppSelector } from "@/store/hooks";
import { Lodge } from "@/types/lodge.types";
import { accommodationCategoryLabel, FUTMINNA_AREAS } from "@/utils/constants";
import { MaterialIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { Badge } from "./ui/Badge";
import { EmptyState } from "./ui/EmptyState";
import { MotionPressable } from "./ui/MotionPressable";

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
  const { theme } = useTheme();
  const router = useRouter();
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const [saveLodge] = useSaveLodgeMutation();
  const [unsaveLodge] = useUnsaveLodgeMutation();
  const [savedOverrides, setSavedOverrides] = useState<Record<string, boolean>>(
    {},
  );

  const toggleSaved = (lodge: Lodge) => {
    const isSaved = savedOverrides[lodge.id] ?? Boolean(lodge.saved);
    if (!isAuthenticated) {
      Alert.alert(
        "Sign in to save places",
        "Keep your favourite lodges together and come back to them anytime.",
        [
          { text: "Maybe later", style: "cancel" },
          { text: "Sign in", onPress: () => router.push("/(auth)/login") },
        ],
      );
      return;
    }

    const nextValue = !isSaved;
    Haptics.selectionAsync().catch(() => {});
    setSavedOverrides((current) => ({ ...current, [lodge.id]: nextValue }));
    const request = nextValue ? saveLodge(lodge.id) : unsaveLodge(lodge.id);
    request.unwrap().catch(() => {
      setSavedOverrides((current) => ({ ...current, [lodge.id]: isSaved }));
      Alert.alert("Could not update saved places", "Please try again.");
    });
  };

  const renderLodgeCard = ({ item: lodge, index }: { item: Lodge; index: number }) => {
    const primaryImage =
      lodge.primaryImage ||
      lodge.images?.find((image) => image.isPrimary) ||
      lodge.images?.[0];
    const formattedRent = Number(lodge.rent || 0).toLocaleString("en-NG", {
      maximumFractionDigits: 0,
    });
    const isVerified = Boolean(lodge.landlord?.isVerified);
    const rating = lodge.landlord?.rating;
    const status = (lodge.status || "available").replace(/_/g, " ");
    const statusColor =
      status === "available"
        ? "#536C5C"
        : status === "occupied" || status === "booked"
          ? "#8C5448"
          : "#9A7743";
    const isSaved = savedOverrides[lodge.id] ?? Boolean(lodge.saved);
    const roomCount = lodge.numberOfRooms;
    const amenities = lodge.amenities || [];
    const campusAreaLabel = FUTMINNA_AREAS.find((area) => area.id === lodge.campusArea)?.name;

    return (
      <Animated.View
        entering={FadeInDown.delay(Math.min(index, 5) * 48).duration(360)}
        style={[
          styles.card,
          shadows.subtle,
          { backgroundColor: theme.card, borderColor: theme.cardBorder },
        ]}
      >
        <TouchableOpacity
          style={styles.cardPressable}
          onPress={() => onLodgePress?.(lodge)}
          activeOpacity={0.94}
          accessibilityRole="button"
          accessibilityLabel={`View ${lodge.title}`}
        >
          <View style={styles.imageContainer}>
            {primaryImage ? (
              <Image
                source={primaryImage.url}
                style={styles.image}
                contentFit="cover"
                transition={220}
              />
            ) : (
              <View
                style={[
                  styles.placeholderImage,
                  { backgroundColor: theme.surfaceVariant },
                ]}
              >
                <MaterialIcons
                  name="apartment"
                  size={42}
                  color={theme.textTertiary}
                />
                <Text
                  style={[
                    styles.placeholderLabel,
                    {
                      color: theme.textSecondary,
                      fontFamily: typography.fonts.medium,
                    },
                  ]}
                >
                  Photos coming soon
                </Text>
              </View>
            )}

            <View style={styles.imageTopRow}>
              <View style={[styles.statusPill, { backgroundColor: statusColor }]}>
                <Text style={styles.categoryText}>{status}</Text>
              </View>
              <View style={styles.categoryPill}>
                <Text style={styles.categoryText}>{accommodationCategoryLabel(lodge.category)}</Text>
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

          </View>

          <View style={styles.cardBody}>
            <View style={styles.proximityAndPrice}>
              <View style={styles.priceRow}>
                <Text style={[styles.priceValue, { color: theme.text, fontFamily: typography.fonts.extraBold }]}>₦{formattedRent}</Text>
                <Text style={[styles.pricePeriod, { color: theme.textSecondary, fontFamily: typography.fonts.medium }]}>/ session</Text>
              </View>
            </View>

            <View style={styles.titleAndRating}>
              <Text style={[styles.title, { color: theme.text, fontFamily: typography.fonts.bold }]} numberOfLines={1}>
                {lodge.title}
              </Text>
              {rating !== undefined && rating > 0 && (
                <View style={[styles.ratingPill, { backgroundColor: theme.surfaceVariant }]}>
                  <MaterialIcons name="star" size={13} color={theme.gold} />
                  <Text style={[styles.ratingText, { color: theme.text, fontFamily: typography.fonts.semiBold }]}>{rating.toFixed(1)}</Text>
                </View>
              )}
            </View>

            <View style={styles.locationRow}>
              <MaterialIcons name="location-on" size={14} color={theme.accentCoral} />
              <Text style={[styles.locationText, { color: theme.textSecondary, fontFamily: typography.fonts.regular }]} numberOfLines={1}>
                {[lodge.building?.name, lodge.unitLabel, campusAreaLabel, lodge.address, lodge.city, lodge.state].filter(Boolean).join(", ")}
              </Text>
            </View>

            <View style={[styles.cardBodyDivider, { borderTopColor: theme.borderLight }]} />

            <View style={styles.featuresRow}>
              {roomCount != null && (
                <>
                  <MaterialIcons name="bed" size={15} color={theme.textSecondary} />
                  <Text
                    style={[
                      styles.featureText,
                      { color: theme.textSecondary, fontFamily: typography.fonts.medium },
                    ]}
                  >
                    {roomCount} room{roomCount !== 1 ? "s" : ""}
                  </Text>
                </>
              )}
              {amenities[0] && (
                <>
                  {roomCount != null && (
                    <Text style={[styles.featureSeparator, { color: theme.textTertiary }]}>·</Text>
                  )}
                  <Text
                    style={[
                      styles.featureText,
                      { color: theme.textSecondary, fontFamily: typography.fonts.medium },
                    ]}
                    numberOfLines={1}
                  >
                    {amenities[0].name}
                  </Text>
                </>
              )}
              {amenities.length > 1 && (
                <Text style={[styles.moreAmenities, { color: theme.textTertiary }]}>
                  +{amenities.length - 1}
                </Text>
              )}
            </View>
          </View>
        </TouchableOpacity>

        <MotionPressable
          accessibilityRole="button"
          accessibilityLabel={
            isSaved
              ? `Remove ${lodge.title} from saved places`
              : `Save ${lodge.title}`
          }
          accessibilityState={{ selected: isSaved }}
          onPress={() => toggleSaved(lodge)}
          style={[
            styles.favoriteButton,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
          ]}
        >
          <MaterialIcons
            name={isSaved ? "favorite" : "favorite-border"}
            size={20}
            color={isSaved ? theme.accentCoral : theme.text}
          />
        </MotionPressable>
      </Animated.View>
    );
  };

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
  list: { flex: 1 },
  listContainer: {
    paddingHorizontal: 0,
    paddingTop: 0,
    paddingBottom: 28,
    gap: 14,
  },
  emptyWrapper: { flex: 1 },
  card: {
    borderRadius: radius.lg,
    overflow: "hidden",
    borderWidth: 1,
    position: "relative",
  },
  cardPressable: { overflow: "hidden" },
  imageContainer: {
    position: "relative",
    width: "100%",
    aspectRatio: 16 / 10,
  },
  image: { width: "100%", height: "100%" },
  placeholderImage: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  placeholderLabel: { fontSize: 12 },
  imageTopRow: {
    position: "absolute",
    zIndex: 2,
    top: 12,
    left: 12,
    right: 66,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  categoryPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: "rgba(32, 27, 23, 0.78)",
  },
  categoryText: {
    color: "#FFFFFF",
    fontSize: 9,
    fontFamily: typography.fonts.semiBold,
    textTransform: "capitalize",
    letterSpacing: 0.15,
  },
  titleAndRating: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  title: {
    fontSize: 17,
    flex: 1,
    letterSpacing: -0.3,
    fontFamily: typography.fonts.bold,
  },
  ratingPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  ratingText: {
    fontSize: 11,
    fontFamily: typography.fonts.semiBold,
  },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  locationText: {
    fontSize: 12,
    flex: 1,
    fontFamily: typography.fonts.regular,
  },
  proximityAndPrice: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    minHeight: 26,
  },
  distanceRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  distanceText: {
    fontSize: 11,
    fontFamily: typography.fonts.medium,
  },
  priceRow: { flexDirection: "row", alignItems: "baseline", gap: 3 },
  priceValue: {
    fontSize: 21,
    letterSpacing: -0.4,
    fontFamily: typography.fonts.extraBold,
  },
  pricePeriod: {
    fontSize: 11,
    fontFamily: typography.fonts.medium,
  },
  favoriteButton: {
    position: "absolute",
    top: 12,
    right: 12,
    zIndex: 3,
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  cardBody: {
    paddingHorizontal: 15,
    paddingVertical: 14,
    gap: 8,
  },
  cardBodyDivider: {
    borderTopWidth: 1,
    marginTop: 2,
    marginBottom: 1,
  },
  featuresRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  featureText: { fontSize: 11 },
  featureSeparator: { fontSize: 14 },
  moreAmenities: { fontSize: 11, marginLeft: 0 },
});
