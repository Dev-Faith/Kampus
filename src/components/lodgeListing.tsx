import { useTheme } from "@/contexts/ThemeContext";
import { Lodge } from "@/types/lodge.types";
import { MaterialIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import React, { useMemo } from "react";
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

interface LodgeListingProps {
  lodges: Lodge[];
  onLodgePress?: (lodge: Lodge) => void;
  refreshing?: boolean;
  onRefresh?: () => void | Promise<void>;
}

const LodgeListing = ({
  lodges = [],
  onLodgePress,
  refreshing = false,
  onRefresh,
}: LodgeListingProps) => {
  const { theme } = useTheme();
  const dynamicStyles = useMemo(() => createDynamicStyles(theme), [theme]);

  if (lodges.length === 0) {
    return (
      <View style={[styles.emptyContainer, dynamicStyles.emptyContainer]}>
        <MaterialIcons name="home" size={48} color={theme.textTertiary} />
        <Text style={[styles.emptyText, dynamicStyles.emptyText]}>
          No lodges found
        </Text>
        <Text style={[styles.emptySubtext, dynamicStyles.emptySubtext]}>
          Try adjusting your search or filters
        </Text>
      </View>
    );
  }

  const renderLodgeCard = ({ item: lodge }: { item: Lodge }) => {
    const primaryImage =
      lodge.images?.find((img) => img.isPrimary) || lodge.images?.[0];
    const displayPrice = lodge.rent.toLocaleString("en-NG", {
      style: "currency",
      currency: "NGN",
      minimumFractionDigits: 0,
    });

    return (
      <TouchableOpacity
        style={[styles.card, dynamicStyles.card]}
        onPress={() => onLodgePress?.(lodge)}
        activeOpacity={0.8}
      >
        <View style={styles.imageContainer}>
          {primaryImage ? (
            <Image
              source={primaryImage.url}
              style={styles.lodgeImage}
              contentFit="cover"
            />
          ) : (
            <View style={[styles.lodgeImage, dynamicStyles.placeholderImage]}>
              <MaterialIcons
                name="image-not-supported"
                size={40}
                color={theme.textTertiary}
              />
            </View>
          )}

          <View style={[styles.categoryBadge, dynamicStyles.categoryBadge]}>
            <Text style={[styles.categoryText, dynamicStyles.categoryText]}>
              {lodge.category}
            </Text>
          </View>

          {lodge.landlord?.isVerified && (
            <View style={[styles.verifiedBadge, dynamicStyles.verifiedBadge]}>
              <MaterialIcons name="verified" size={16} color={theme.text} />
              <Text style={[styles.verifiedText, dynamicStyles.verifiedText]}>
                Verified
              </Text>
            </View>
          )}
        </View>

        <View style={styles.content}>
          <View style={[styles.idBadge, dynamicStyles.idBadge]}>
            <Text style={[styles.idText, dynamicStyles.idText]}>
              ID: {lodge.id}
            </Text>
          </View>

          <View style={styles.headerRow}>
            <View style={styles.titleColumn}>
              <Text
                style={[styles.title, dynamicStyles.title]}
                numberOfLines={2}
              >
                {lodge.title}
              </Text>
              <Text style={[styles.location, dynamicStyles.location]}>
                <MaterialIcons
                  name="location-on"
                  size={14}
                  color={theme.textSecondary}
                />{" "}
                {lodge.city}, {lodge.state}
              </Text>
            </View>
            <Text style={[styles.price, dynamicStyles.price]}>
              {displayPrice}
            </Text>
          </View>

          <View style={styles.infoRow}>
            <View style={[styles.infoBadge, dynamicStyles.infoBadge]}>
              <MaterialIcons
                name="door-front"
                size={14}
                color={theme.textSecondary}
              />
              <Text style={[styles.infoBadgeText, dynamicStyles.infoBadgeText]}>
                {lodge.numberOfRooms} room{lodge.numberOfRooms !== 1 ? "s" : ""}
              </Text>
            </View>
            {lodge.distanceToCampus !== undefined && (
              <View style={[styles.infoBadge, dynamicStyles.infoBadge]}>
                <MaterialIcons
                  name="directions"
                  size={14}
                  color={theme.textSecondary}
                />
                <Text
                  style={[styles.infoBadgeText, dynamicStyles.infoBadgeText]}
                >
                  {lodge.distanceToCampus.toFixed(1)} km
                </Text>
              </View>
            )}
            {lodge.landlord?.rating !== undefined && (
              <View style={[styles.infoBadge, dynamicStyles.infoBadge]}>
                <MaterialIcons name="star" size={14} color="#FFC107" />
                <Text
                  style={[styles.infoBadgeText, dynamicStyles.infoBadgeText]}
                >
                  {lodge.landlord.rating.toFixed(1)}
                </Text>
              </View>
            )}
          </View>

          {lodge.amenities && lodge.amenities.length > 0 && (
            <View style={styles.amenitiesContainer}>
              {lodge.amenities.slice(0, 3).map((amenity) => (
                <View
                  key={amenity.id}
                  style={[styles.amenityTag, dynamicStyles.amenityTag]}
                >
                  <Text style={[styles.amenityText, dynamicStyles.amenityText]}>
                    {amenity.name}
                  </Text>
                </View>
              ))}
              {lodge.amenities.length > 3 && (
                <View style={[styles.amenityTag, dynamicStyles.amenityTag]}>
                  <Text style={[styles.amenityText, dynamicStyles.amenityText]}>
                    +{lodge.amenities.length - 3}
                  </Text>
                </View>
              )}
            </View>
          )}

          <View style={[styles.landlordRow, dynamicStyles.landlordRow]}>
            <Text style={[styles.landlordLabel, dynamicStyles.landlordLabel]}>
              By
            </Text>
            <Text style={[styles.landlordName, dynamicStyles.landlordName]}>
              {lodge.landlord?.fullName}
            </Text>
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
      scrollEnabled
      contentContainerStyle={styles.listContainer}
      refreshing={refreshing}
      onRefresh={onRefresh}
      showsVerticalScrollIndicator={false}
    />
  );
};

const createDynamicStyles = (theme: any) =>
  StyleSheet.create({
    card: {
      backgroundColor: theme.surface,
    },
    placeholderImage: {
      backgroundColor: theme.avatarPlaceholder,
      justifyContent: "center",
      alignItems: "center",
    },
    categoryBadge: {
      backgroundColor: theme.button,
    },
    categoryText: {
      color: theme.buttonText,
    },
    verifiedBadge: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
    verifiedText: {
      color: theme.text,
    },
    idBadge: {
      backgroundColor: theme.surfaceVariant,
      borderColor: theme.border,
    },
    idText: {
      color: theme.textTertiary,
    },
    title: {
      color: theme.text,
    },
    location: {
      color: theme.textSecondary,
    },
    price: {
      color: theme.text,
    },
    infoBadge: {
      backgroundColor: theme.surfaceVariant,
    },
    infoBadgeText: {
      color: theme.textSecondary,
    },
    amenityTag: {
      backgroundColor: theme.surfaceVariant,
      borderColor: theme.border,
    },
    amenityText: {
      color: theme.text,
    },
    landlordRow: {
      borderTopColor: theme.border,
    },
    landlordLabel: {
      color: theme.textTertiary,
    },
    landlordName: {
      color: theme.text,
    },
    emptyContainer: {
      backgroundColor: theme.background,
    },
    emptyText: {
      color: theme.text,
    },
    emptySubtext: {
      color: theme.textSecondary,
    },
  });

const styles = StyleSheet.create({
  listContainer: {
    gap: 24,
    // paddingHorizontal: 20,
    paddingBottom: 20,
  },
  list: {
    flex: 1,
  },
  card: {
    // backgroundColor: "#FFF",
    borderRadius: 12,
    overflow: "hidden",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    marginBottom: 24,
  },
  imageContainer: {
    position: "relative",
    width: "100%",
    height: 200,
    backgroundColor: "#f0f0f0",
  },
  lodgeImage: {
    width: "100%",
    height: "100%",
  },
  placeholderImage: {
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f5f5f5",
  },
  categoryBadge: {
    position: "absolute",
    bottom: 12,
    left: 12,
    backgroundColor: "#1D1D1D",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  categoryText: {
    color: "#FFF",
    fontSize: 11,
    fontFamily: "Atkinson-Bold",
    textTransform: "capitalize",
  },
  verifiedBadge: {
    position: "absolute",
    top: 12,
    right: 12,
    backgroundColor: "#ffffffec",
    paddingHorizontal: 8,
    paddingVertical: 4,
    // borderWidth: 1,
    borderColor: "#1D1D1D",
    borderRadius: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  verifiedText: {
    color: "#333",
    fontSize: 12,
    fontFamily: "Atkinson-Bold",
  },
  content: {
    padding: 16,
    gap: 12,
  },
  idBadge: {
    backgroundColor: "#F5F5F5",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#E0E0E0",
    alignSelf: "flex-start",
  },
  idText: {
    fontSize: 9,
    fontFamily: "Atkinson-Bold",
    color: "#999",
    letterSpacing: 0.5,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  titleColumn: {
    flex: 1,
  },
  title: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
    color: "#000",
    marginBottom: 4,
  },
  location: {
    fontSize: 12,
    color: "#666",
    fontFamily: "Atkinson-Regular",
  },
  price: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
    marginTop: 2,
  },
  infoRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  infoBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#f5f5f5",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  infoBadgeText: {
    fontSize: 11,
    color: "#666",
    fontFamily: "Atkinson-Regular",
  },
  amenitiesContainer: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  amenityTag: {
    backgroundColor: "#F5F5F5",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  amenityText: {
    fontSize: 11,
    color: "#1D1D1D",
    fontFamily: "Atkinson-Bold",
  },
  landlordRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#f0f0f0",
  },
  landlordLabel: {
    fontSize: 11,
    color: "#999",
    fontFamily: "Atkinson-Regular",
  },
  landlordName: {
    fontSize: 12,
    color: "#000",
    fontFamily: "Atkinson-Bold",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
    color: "#333",
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 12,
    color: "#999",
    fontFamily: "Atkinson-Regular",
    marginTop: 8,
  },
});

export default LodgeListing;
