import { useGetSavedLodgesQuery } from "@/api/lodges.api";
import { useTheme } from "@/contexts/ThemeContext";
import { formatCurrency } from "@/utils/formatters";
import { MaterialIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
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
  const { theme } = useTheme();
  const dynamicStyles = useMemo(() => createDynamicStyles(theme), [theme]);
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
        style={[styles.lodgeCard, dynamicStyles.lodgeCard]}
        activeOpacity={0.85}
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
            <View style={[styles.lodgeImage, dynamicStyles.imagePlaceholder]}>
              <MaterialIcons
                name="image-not-supported"
                size={32}
                color={theme.border}
              />
            </View>
          )}
          <View style={[styles.priceTag, dynamicStyles.priceTag]}>
            <Text style={[styles.priceText, dynamicStyles.priceText]}>
              {formatCurrency(lodge.rent)}
            </Text>
          </View>
        </View>

        <View style={styles.cardContent}>
          <Text
            style={[styles.lodgeTitle, dynamicStyles.lodgeTitle]}
            numberOfLines={2}
          >
            {lodge.title}
          </Text>
          <Text
            style={[styles.location, dynamicStyles.location]}
            numberOfLines={1}
          >
            {lodge.city}, {lodge.state}
          </Text>

          <View style={[styles.amenitiesRow, dynamicStyles.amenitiesRow]}>
            <View style={styles.amenityItem}>
              <MaterialIcons name="bed" size={16} color={theme.textSecondary} />
              <Text style={[styles.amenityText, dynamicStyles.amenityText]}>
                {lodge.numberOfRooms} room{lodge.numberOfRooms > 1 ? "s" : ""}
              </Text>
            </View>
            <View style={styles.amenityItem}>
              <MaterialIcons
                name="people"
                size={16}
                color={theme.textSecondary}
              />
              <Text style={[styles.amenityText, dynamicStyles.amenityText]}>
                {lodge.capacity} person
              </Text>
            </View>
          </View>

          <View style={styles.landlordRow}>
            <View style={[styles.landlordAvatar, dynamicStyles.landlordAvatar]}>
              {lodge.landlord?.avatar ? (
                <Image
                  source={lodge.landlord.avatar}
                  style={styles.avatar}
                  contentFit="cover"
                />
              ) : (
                <Text
                  style={[styles.avatarInitial, dynamicStyles.avatarInitial]}
                >
                  {lodge.landlord?.fullName?.charAt(0).toUpperCase() || "L"}
                </Text>
              )}
            </View>
            <View style={styles.landlordInfo}>
              <Text style={[styles.landlordName, dynamicStyles.landlordName]}>
                {lodge.landlord?.fullName || "Unknown"}
              </Text>
              {lodge.landlord?.verified && (
                <View style={styles.verifiedBadge}>
                  <MaterialIcons name="verified" size={12} color="#4CAF50" />
                  <Text style={styles.verifiedText}>Verified</Text>
                </View>
              )}
            </View>
            <MaterialIcons
              name="chevron-right"
              size={20}
              color={theme.border}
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
          <Text style={[styles.loadingText, dynamicStyles.loadingText]}>
            Loading saved lodges...
          </Text>
        </View>
      );
    }

    return (
      <View style={styles.centerContainer}>
        <MaterialIcons name="favorite-border" size={48} color={theme.border} />
        <Text style={[styles.emptyText, dynamicStyles.emptyText]}>
          No saved lodges yet
        </Text>
        <Text style={[styles.emptySubtext, dynamicStyles.emptySubtext]}>
          Save your favorite properties to view them here
        </Text>
        <TouchableOpacity
          style={[styles.primaryButton, dynamicStyles.primaryButton]}
          activeOpacity={0.8}
          onPress={() => router.push("/(tabs)")}
        >
          <MaterialIcons
            name="home"
            size={18}
            color={theme.border}
          />
          <Text
            style={[styles.primaryButtonText, dynamicStyles.primaryButtonText]}
          >
            Browse lodges
          </Text>
        </TouchableOpacity>
      </View>
    );
  }; 

  return (
    <SafeAreaView
      style={[styles.container, dynamicStyles.container]}
      edges={["top"]}
    >
      <View style={[styles.header, dynamicStyles.header]}>
        <TouchableOpacity
          style={[styles.backButton, dynamicStyles.backButton]}
          onPress={() => router.back()}
          activeOpacity={0.7}
        >
          <MaterialIcons name="chevron-left" size={24} color={theme.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, dynamicStyles.headerTitle]}>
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
    backgroundColor: "#F5F5F5",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F5F5F5",
    alignItems: "center",
    justifyContent: "center",
  },
  backButtonSpacer: {
    width: 40,
  },
  headerTitle: {
    fontSize: 22,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
  },
  listContent: {
    paddingHorizontal: 12,
    paddingVertical: 12,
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
  emptyText: {
    marginTop: 16,
    fontSize: 18,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
  },
  emptySubtext: {
    marginTop: 8,
    fontSize: 14,
    color: "#999",
    fontFamily: "Atkinson-Regular",
    textAlign: "center",
  },
  primaryButton: {
    marginTop: 24,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: "#1D1D1D",
    borderRadius: 8,
  },
  primaryButtonText: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
    // color: "#fff",
  },
  lodgeCard: {
    backgroundColor: "#fff",
    borderRadius: 12,
    marginBottom: 12,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  imageWrapper: {
    width: "100%",
    height: 200,
    position: "relative",
  },
  lodgeImage: {
    width: "100%",
    height: "100%",
  },
  imagePlaceholder: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F1F1EC",
  },
  priceTag: {
    position: "absolute",
    bottom: 12,
    right: 12,
    backgroundColor: "#1D1D1D",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
  },
  priceText: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
    color: "#fff",
  },
  cardContent: {
    padding: 16,
  },
  lodgeTitle: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
    marginBottom: 4,
  },
  location: {
    fontSize: 13,
    fontFamily: "Atkinson-Regular",
    color: "#666",
    marginBottom: 12,
  },
  amenitiesRow: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  amenityItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  amenityText: {
    fontSize: 13,
    fontFamily: "Atkinson-Regular",
    color: "#666",
  },
  landlordRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  landlordAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F5F5F5",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  avatarInitial: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
  },
  landlordInfo: {
    flex: 1,
  },
  landlordName: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
    marginBottom: 2,
  },
  verifiedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  verifiedText: {
    fontSize: 12,
    fontFamily: "Atkinson-Regular",
    color: "#4CAF50",
  },
});

const createDynamicStyles = (theme: any) =>
  StyleSheet.create({
    container: {
      backgroundColor: theme.background,
    },
    header: {
      backgroundColor: theme.surface,
      borderBottomColor: theme.border,
    },
    backButton: {
      backgroundColor: theme.surfaceSecondary,
    },
    headerTitle: {
      color: theme.text,
    },
    loadingText: {
      color: theme.textSecondary,
    },
    emptyText: {
      color: theme.text,
    },
    emptySubtext: {
      color: theme.textSecondary,
    },
    primaryButton: {
      backgroundColor: theme.primary,
    },
    lodgeCard: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
    imagePlaceholder: {
      backgroundColor: theme.surfaceSecondary,
    },
    priceTag: {
      backgroundColor: theme.primary,
    },
    lodgeTitle: {
      color: theme.text,
    },
    location: {
      color: theme.textSecondary,
    },
    amenitiesRow: {
      borderBottomColor: theme.border,
    },
    amenityText: {
      color: theme.textSecondary,
    },
    landlordAvatar: {
      backgroundColor: theme.surfaceSecondary,
    },
    avatarInitial: {
      color: theme.text,
    },
    landlordName: {
      color: theme.text,
    },
    primaryButtonText: {
      color: theme.buttonText,
    },
    priceText: {
      color: theme.buttonText,
    }
  });
