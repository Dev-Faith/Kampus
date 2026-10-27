import { useGetSavedLodgesQuery } from "@/api/lodges.api";
import { Badge, EmptyState } from "@/components/ui";
import { radius, shadows, typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { formatCurrency } from "@/utils/formatters";
import { FUTMINNA_AREAS } from "@/utils/constants";
import { MaterialIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function SavedLodgesScreen() {
  const router = useRouter();
  const { theme, isDark } = useTheme();
  const [refreshing, setRefreshing] = useState(false);

  const {
    data: savedLodgesData,
    isLoading,
    refetch,
  } = useGetSavedLodgesQuery({
    page: 1,
    pageSize: 20,
  });

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  };

  const renderLodgeCard = ({ item: lodge }: any) => {
    const primaryImage =
      lodge.images?.find((img: any) => img.isPrimary) || lodge.images?.[0];

    return (
      <TouchableOpacity
        style={[
          styles.lodgeCard,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
          },
        ]}
        activeOpacity={0.88}
        onPress={() =>
          router.push({
            pathname: "/property-detail/[id]",
            params: { id: lodge.id },
          })
        }
      >
        <View style={styles.imageWrapper}>
          {primaryImage ? (
            <Image
              source={primaryImage.url}
              style={styles.lodgeImage}
              contentFit="cover"
            />
          ) : (
            <View
              style={[
                styles.lodgeImage,
                { backgroundColor: theme.surfaceVariant },
              ]}
            >
              <MaterialIcons
                name="image-not-supported"
                size={36}
                color={theme.textTertiary}
              />
            </View>
          )}

          {/* Price Tag Overlay */}
          <View
            style={[
              styles.priceTag,
              { backgroundColor: isDark ? "rgba(18, 46, 34, 0.92)" : "rgba(14, 77, 56, 0.92)" },
            ]}
          >
            <Text
              style={[
                styles.priceText,
                {
                  color: "#FFFFFF",
                  fontFamily: typography.fonts.extraBold,
                },
              ]}
            >
              {formatCurrency(lodge.rent)}
            </Text>
            <Text
              style={[
                styles.pricePeriod,
                {
                  color: "rgba(255,255,255,0.78)",
                  fontFamily: typography.fonts.medium,
                },
              ]}
            >
              /yr
            </Text>
          </View>

          {/* Saved Heart Pill */}
          <View
            style={[
              styles.heartPill,
              { backgroundColor: isDark ? "rgba(17,24,20,0.85)" : "rgba(255,255,255,0.92)" },
            ]}
          >
            <MaterialIcons name="favorite" size={18} color={theme.error} />
          </View>
        </View>

        <View style={styles.cardContent}>
          <Text
            style={[
              styles.lodgeTitle,
              {
                color: theme.text,
                fontFamily: typography.fonts.bold,
              },
            ]}
            numberOfLines={2}
          >
            {lodge.title}
          </Text>

          <View style={styles.locationRow}>
            <MaterialIcons
              name="location-on"
              size={14}
              color={theme.primary}
            />
            <Text
              style={[
                styles.location,
                {
                  color: theme.textSecondary,
                  fontFamily: typography.fonts.regular,
                },
              ]}
              numberOfLines={1}
            >
              {[
                lodge.building?.name,
                lodge.unitLabel,
                FUTMINNA_AREAS.find((area) => area.id === lodge.campusArea)?.name,
                lodge.address,
                lodge.city,
                lodge.state,
              ].filter(Boolean).join(", ")}
            </Text>
          </View>

          <View
            style={[
              styles.amenitiesRow,
              {
                borderBottomColor: theme.border,
                borderTopColor: theme.border,
              },
            ]}
          >
            <View style={styles.amenityItem}>
              <MaterialIcons name="bed" size={15} color={theme.primary} />
              <Text
                style={[
                  styles.amenityText,
                  {
                    color: theme.textSecondary,
                    fontFamily: typography.fonts.medium,
                  },
                ]}
              >
                {lodge.numberOfRooms == null
                  ? "Room count not provided"
                  : `${lodge.numberOfRooms} room${lodge.numberOfRooms !== 1 ? "s" : ""}`}
              </Text>
            </View>
            <View style={styles.amenityItem}>
              <MaterialIcons name="people" size={15} color={theme.primary} />
              <Text
                style={[
                  styles.amenityText,
                  {
                    color: theme.textSecondary,
                    fontFamily: typography.fonts.medium,
                  },
                ]}
              >
                {lodge.capacity || 1} Person
              </Text>
            </View>
          </View>

          <View style={styles.landlordRow}>
            <View style={styles.landlordLeft}>
              <View
                style={[
                  styles.landlordAvatar,
                  {
                    backgroundColor: isDark ? theme.primarySubtle : theme.infoLight,
                    borderColor: theme.border,
                  },
                ]}
              >
                {lodge.landlord?.avatar ? (
                  <Image
                    source={lodge.landlord.avatar}
                    style={styles.avatar}
                    contentFit="cover"
                  />
                ) : (
                  <Text
                    style={[
                      styles.avatarInitial,
                      {
                        color: theme.primary,
                        fontFamily: typography.fonts.bold,
                      },
                    ]}
                  >
                    {lodge.landlord?.fullName?.charAt(0).toUpperCase() || "L"}
                  </Text>
                )}
              </View>
              <View style={styles.landlordInfo}>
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
                  {lodge.landlord?.fullName || "Verified Landlord"}
                </Text>
                {lodge.landlord?.verified && (
                  <Badge label="Verified" variant="verified" size="sm" />
                )}
              </View>
            </View>

            <MaterialIcons
              name="arrow-forward-ios"
              size={14}
              color={theme.textTertiary}
            />
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderEmptyState = () => {
    if (isLoading) {
      return (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text
            style={[
              styles.loadingText,
              {
                color: theme.textSecondary,
                fontFamily: typography.fonts.medium,
              },
            ]}
          >
            Loading saved lodges...
          </Text>
        </View>
      );
    }

    return (
      <EmptyState
        icon="favorite-border"
        title="No Saved Lodges Yet"
        description="Tap the heart icon on any property to save it to your wishlist for quick access later."
        action={{
          title: "Explore Lodges",
          onPress: () => router.push("/(tabs)"),
          variant: "primary",
        }}
      />
    );
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
      edges={["top"]}
    >
      <View
        style={[
          styles.header,
          {
            backgroundColor: theme.surface,
            borderBottomColor: theme.border,
          },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.backButton,
            {
              backgroundColor: theme.surfaceVariant,
              borderColor: theme.border,
            },
          ]}
          onPress={() => router.back()}
          activeOpacity={0.7}
        >
          <MaterialIcons name="chevron-left" size={24} color={theme.text} />
        </TouchableOpacity>
        <Text
          style={[
            styles.headerTitle,
            {
              color: theme.text,
              fontFamily: typography.fonts.bold,
            },
          ]}
        >
          Saved Lodges
        </Text>
        <View style={styles.backButtonSpacer} />
      </View>

      <FlatList
        data={savedLodgesData?.items || []}
        renderItem={renderLodgeCard}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        scrollEnabled={!isLoading}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={theme.primary}
          />
        }
        ListEmptyComponent={renderEmptyState()}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  backButtonSpacer: {
    width: 40,
  },
  headerTitle: {
    fontSize: 18,
    letterSpacing: -0.2,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    flexGrow: 1,
    paddingBottom: 40,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 60,
    paddingHorizontal: 20,
  },
  loadingText: {
    marginTop: 14,
    fontSize: 14,
  },
  lodgeCard: {
    borderRadius: radius.lg,
    marginBottom: 16,
    overflow: "hidden",
    borderWidth: 1,
    ...shadows.sm,
  },
  imageWrapper: {
    width: "100%",
    height: 190,
    position: "relative",
  },
  lodgeImage: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  priceTag: {
    position: "absolute",
    bottom: 12,
    left: 12,
    flexDirection: "row",
    alignItems: "baseline",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  priceText: {
    fontSize: 16,
    letterSpacing: -0.3,
  },
  pricePeriod: {
    fontSize: 11,
    marginLeft: 3,
  },
  heartPill: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.sm,
  },
  cardContent: {
    padding: 16,
  },
  lodgeTitle: {
    fontSize: 16,
    lineHeight: 22,
    marginBottom: 6,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 12,
  },
  location: {
    fontSize: 13,
  },
  amenitiesRow: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderTopWidth: 1,
  },
  amenityItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  amenityText: {
    fontSize: 12,
  },
  landlordRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  landlordLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 12,
  },
  landlordAvatar: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
    borderWidth: 1,
    overflow: "hidden",
  },
  avatar: {
    width: 38,
    height: 38,
  },
  avatarInitial: {
    fontSize: 15,
  },
  landlordInfo: {
    flex: 1,
    gap: 2,
  },
  landlordName: {
    fontSize: 13,
  },
});

