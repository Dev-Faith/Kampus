import {
  useDeletePropertyMutation,
  useGetMyPropertiesQuery,
} from "@/api/landlords.api";
import { useTheme } from "@/contexts/ThemeContext";
import { MaterialIcons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function PropertiesScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ status?: string }>();
  const [refreshing, setRefreshing] = useState(false);

  const statusFilter =
    params.status === "available" ||
    params.status === "booked" ||
    params.status === "maintenance"
      ? params.status
      : undefined;

  const {
    data: propertiesData,
    isLoading,
    isFetching,
    refetch,
  } = useGetMyPropertiesQuery({
    page: 1,
    pageSize: 20,
    status: statusFilter,
  });
  const [deleteProperty] = useDeletePropertyMutation();

  const properties = propertiesData?.items || [];
  const normalizeStatus = (
    value: any,
  ): "available" | "booked" | "maintenance" | "unknown" => {
    const raw = String(value ?? "")
      .trim()
      .toLowerCase();
    if (raw === "available") return "available";
    if (raw === "booked" || raw === "occupied") return "booked";
    if (raw === "maintenance") return "maintenance";
    return "unknown";
  };

  const filteredProperties = statusFilter
    ? properties.filter(
        (property: any) => normalizeStatus(property?.status) === statusFilter,
      )
    : properties;

  const listHeaderTitle = statusFilter
    ? `${statusFilter.charAt(0).toUpperCase() + statusFilter.slice(1)} Properties`
    : "My Properties";
  const listHeaderSubtitle = statusFilter
    ? `Showing only ${statusFilter} properties from your dashboard selection`
    : "Browse and manage all of your properties";

  const dynamicStyles = {
    container: { backgroundColor: theme.background },
    headerText: { color: theme.text },
    subtitleText: { color: theme.textSecondary },
    card: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
    button: { backgroundColor: theme.button },
    buttonText: { color: theme.buttonText },
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch]),
  );

  const handleDeleteProperty = (propertyId: string, propertyTitle: string) => {
    Alert.alert(
      "Delete Property",
      `Are you sure you want to delete "${propertyTitle}"?`,
      [
        { text: "Cancel", onPress: () => {}, style: "cancel" },
        {
          text: "Delete",
          onPress: async () => {
            try {
              await deleteProperty(propertyId).unwrap();
              Alert.alert("Success", "Property deleted successfully");
            } catch (error) {
              Alert.alert("Error", "Failed to delete property");
            }
          },
          style: "destructive",
        },
      ],
    );
  };

  const getStatusColor = (status: string) => {
    switch (normalizeStatus(status)) {
      case "available":
        return "#4CAF50";
      case "booked":
        return "#FF9800";
      case "maintenance":
        return "#F44336";
      default:
        return theme.primary;
    }
  };

  const formatAmount = (value?: number | string) => {
    const parsed = typeof value === "number" ? value : Number(value);
    return Number.isFinite(parsed) ? parsed.toLocaleString("en-NG") : "0";
  };

  const renderPropertyCard = ({ item: property }: any) => {
    const thumbnailUrl =
      property.primaryImage?.url || property.images?.[0]?.url;

    return (
      <View style={[styles.propertyCard, dynamicStyles.card]}>
        <View style={styles.imageContainer}>
          {thumbnailUrl ? (
            <Image
              source={{ uri: thumbnailUrl }}
              style={styles.propertyImage}
              contentFit="cover"
            />
          ) : (
            <View
              style={[
                styles.propertyImage,
                {
                  backgroundColor: theme.surface,
                  justifyContent: "center",
                  alignItems: "center",
                },
              ]}
            >
              <MaterialIcons
                name="image-not-supported"
                size={40}
                color={theme.textSecondary}
              />
            </View>
          )}
        </View>
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: getStatusColor(property.status) },
          ]}
        >
          <Text style={styles.statusText}>
            {normalizeStatus(property.status).charAt(0).toUpperCase() +
              normalizeStatus(property.status).slice(1)}
          </Text>
        </View>

        <View style={styles.propertyInfo}>
          <Text
            style={[styles.propertyTitle, dynamicStyles.headerText]}
            numberOfLines={2}
          >
            {property.title}
          </Text>
          <View style={styles.locationRow}>
            <MaterialIcons
              name="location-on"
              size={14}
              color={theme.textSecondary}
            />
            <Text
              style={[styles.propertyLocation, dynamicStyles.subtitleText]}
              numberOfLines={1}
            >
              {property.city}, {property.state}
            </Text>
          </View>

          <View style={styles.priceStatsRow}>
            <View>
              <Text style={[styles.priceLabel, dynamicStyles.subtitleText]}>
                Monthly Rent
              </Text>
              <Text style={[styles.priceValue, dynamicStyles.headerText]}>
                ₦{formatAmount(property.rent)}
              </Text>
            </View>
            <View style={styles.divider} />
            <View>
              <Text style={[styles.priceLabel, dynamicStyles.subtitleText]}>
                Bookings
              </Text>
              <Text style={[styles.priceValue, dynamicStyles.headerText]}>
                {property.confirmedBookings || 0}
              </Text>
            </View>
          </View>

          <View style={styles.actionButtons}>
            <TouchableOpacity
              style={[styles.editButton, { borderColor: theme.primary }]}
              onPress={() => {
                router.push({
                  pathname: "properties/[id]" as any,
                  params: { id: property.id },
                });
              }}
              activeOpacity={0.7}
            >
              <MaterialIcons name="edit" size={16} color={theme.primary} />
              <Text style={[styles.editButtonText, { color: theme.primary }]}>
                Edit
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.deleteButton}
              onPress={() => handleDeleteProperty(property.id, property.title)}
              activeOpacity={0.7}
            >
              <MaterialIcons name="delete" size={16} color="#F44336" />
              <Text style={[styles.deleteButtonText]}>Delete</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <MaterialIcons name="apartment" size={64} color={theme.textSecondary} />
      <Text style={[styles.emptyTitle, dynamicStyles.headerText]}>
        {statusFilter
          ? `No ${statusFilter.charAt(0).toUpperCase() + statusFilter.slice(1)} Properties`
          : "No Properties Yet"}
      </Text>
      <Text style={[styles.emptySubtitle, dynamicStyles.subtitleText]}>
        {statusFilter
          ? `No ${statusFilter} properties matched this filter.`
          : "Create your first property to get started"}
      </Text>
      <TouchableOpacity
        style={[styles.createButton, dynamicStyles.button]}
        onPress={() => router.push("properties/create" as any)}
        activeOpacity={0.8}
      >
        <MaterialIcons
          name="add"
          size={20}
          color={dynamicStyles.buttonText.color}
        />
        <Text style={[styles.createButtonText, dynamicStyles.buttonText]}>
          Create Property
        </Text>
      </TouchableOpacity>
    </View>
  );

  if (isLoading && properties.length === 0) {
    return (
      <SafeAreaView style={[styles.container, dynamicStyles.container]}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, dynamicStyles.container]}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.headerTitle, dynamicStyles.headerText]}>
            {listHeaderTitle}
          </Text>
          <Text style={[styles.headerSubtitle, dynamicStyles.subtitleText]}>
            {listHeaderSubtitle}
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.createPropertyBtn, dynamicStyles.button]}
          onPress={() => router.push("properties/create" as any)}
          activeOpacity={0.8}
        >
          <MaterialIcons
            name="add"
            size={20}
            color={dynamicStyles.buttonText.color}
          />
        </TouchableOpacity>
      </View>

      {isFetching && properties.length > 0 ? (
        <View style={styles.refetchBar}>
          <ActivityIndicator size="small" color={theme.primary} />
          <Text style={[styles.refetchText, dynamicStyles.subtitleText]}>
            Refreshing properties...
          </Text>
        </View>
      ) : null}

      {filteredProperties.length === 0 ? (
        renderEmptyState()
      ) : (
        <FlatList
          data={filteredProperties}
          renderItem={renderPropertyCard}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={theme.primary}
            />
          }
          scrollIndicatorInsets={{ right: 1 }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: "Atkinson-Bold",
  },
  headerSubtitle: {
    fontSize: 12,
    fontFamily: "Atkinson-Regular",
    marginTop: 4,
    maxWidth: 260,
  },
  createPropertyBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },
  listContent: {
    padding: 16,
    paddingBottom: 40,
  },
  refetchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,0,0,0.06)",
  },
  refetchText: {
    fontSize: 12,
    fontFamily: "Atkinson-Bold",
  },
  propertyCard: {
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    overflow: "hidden",
  },
  imageContainer: {
    position: "relative",
    width: "100%",
    height: 180,
  },
  propertyImage: {
    width: "100%",
    height: "100%",
  },
  statusBadge: {
    position: "absolute",
    top: 12,
    right: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  statusText: {
    color: "#fff",
    fontSize: 12,
    fontFamily: "Atkinson-Bold",
  },
  propertyInfo: {
    padding: 16,
  },
  propertyTitle: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
    marginBottom: 8,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 12,
  },
  propertyLocation: {
    fontSize: 12,
    fontFamily: "Atkinson-Regular",
  },
  priceStatsRow: {
    flexDirection: "row",
    gap: 16,
    alignItems: "center",
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  priceLabel: {
    fontSize: 11,
    fontFamily: "Atkinson-Regular",
    marginBottom: 4,
  },
  priceValue: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
  },
  divider: {
    width: 1,
    height: 40,
    backgroundColor: "#E0E0E0",
  },
  actionButtons: {
    flexDirection: "row",
    gap: 8,
  },
  editButton: {
    flex: 1,
    flexDirection: "row",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
  },
  editButtonText: {
    fontSize: 12,
    fontFamily: "Atkinson-Bold",
  },
  deleteButton: {
    flex: 1,
    flexDirection: "row",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: "rgba(244, 67, 54, 0.1)",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
  },
  deleteButtonText: {
    fontSize: 12,
    fontFamily: "Atkinson-Bold",
    color: "#F44336",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "Atkinson-Bold",
    marginTop: 16,
    marginBottom: 8,
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 14,
    fontFamily: "Atkinson-Regular",
    textAlign: "center",
    marginBottom: 24,
  },
  createButton: {
    flexDirection: "row",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  createButtonText: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
  },
});
