import {
  useDeletePropertyMutation,
  useGetMyPropertiesQuery,
  useUpdatePropertyMutation,
} from "@/api/landlords.api";
import { Badge, EmptyState } from "@/components/ui";
import { radius, shadows, typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { formatCurrency } from "@/utils/formatters";
import { accommodationCategoryLabel, FUTMINNA_AREAS } from "@/utils/constants";
import { useAppSelector } from "@/store/hooks";
import { MaterialIcons } from "@expo/vector-icons";
import { skipToken } from "@reduxjs/toolkit/query";
import { Image } from "expo-image";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function PropertiesScreen() {
  const { theme, isDark } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ status?: string }>();
  const [refreshing, setRefreshing] = useState(false);

  const isSessionRestored = useAppSelector(
    (state) => state.auth.isSessionRestored,
  );
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const userRole = useAppSelector((state) => state.auth.userRole);

  const canFetch =
    isSessionRestored &&
    isAuthenticated &&
    !!accessToken &&
    userRole === "landlord";

  // Active filter tab
  const [selectedFilter, setSelectedFilter] = useState<string>(
    params.status === "available" ||
      params.status === "booked" ||
      params.status === "maintenance"
      ? params.status
      : "all",
  );

  // Quick Status Modal state
  const [statusModalVisible, setStatusModalVisible] = useState(false);
  const [optionsModalVisible, setOptionsModalVisible] = useState(false);
  const [targetProperty, setTargetProperty] = useState<any | null>(null);

  const {
    data: propertiesData,
    isLoading,
    isFetching,
    refetch,
  } = useGetMyPropertiesQuery(
    canFetch ? { page: 1, pageSize: 50 } : skipToken,
  );

  const [deleteProperty] = useDeletePropertyMutation();
  const [updateProperty, { isLoading: isUpdatingStatus }] =
    useUpdatePropertyMutation();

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

  const counts = useMemo(() => {
    let available = 0;
    let booked = 0;
    let maintenance = 0;
    properties.forEach((p: any) => {
      const s = normalizeStatus(p.status);
      if (s === "available") available++;
      else if (s === "booked") booked++;
      else if (s === "maintenance") maintenance++;
    });
    return {
      all: properties.length,
      available,
      booked,
      maintenance,
    };
  }, [properties]);

  const filteredProperties = useMemo(() => {
    if (selectedFilter === "all") return properties;
    return properties.filter(
      (property: any) => normalizeStatus(property?.status) === selectedFilter,
    );
  }, [properties, selectedFilter]);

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
      `Are you sure you want to delete "${propertyTitle}"? Only listings without booking history can be deleted.`,
      [
        { text: "Cancel", onPress: () => {}, style: "cancel" },
        {
          text: "Delete Listing",
          onPress: async () => {
            try {
              await deleteProperty(propertyId).unwrap();
              Alert.alert("Success", "Property deleted successfully.");
            } catch {
              Alert.alert("Error", "Failed to delete property.");
            }
          },
          style: "destructive",
        },
      ],
    );
  };

  const handleOpenStatusPicker = (property: any) => {
    setTargetProperty(property);
    setStatusModalVisible(true);
  };

  const handleOpenOptionsMenu = (property: any) => {
    setTargetProperty(property);
    setOptionsModalVisible(true);
  };

  const handleUpdateStatus = async (
    newStatus: "available" | "booked" | "maintenance",
  ) => {
    if (!targetProperty) return;
    setStatusModalVisible(false);
    try {
      await updateProperty({
        id: targetProperty.id,
        status: newStatus,
      }).unwrap();
      Alert.alert(
        "Status Live",
        `Lodge marked as ${newStatus.toUpperCase()}. Students will see this live immediately.`,
      );
    } catch (error: any) {
      Alert.alert("Update Failed", error?.data?.message || "Could not update property status.");
    } finally {
      setTargetProperty(null);
    }
  };

  const getStatusBadgeConfig = (status: string) => {
    const s = normalizeStatus(status);
    switch (s) {
      case "available":
        return {
          label: "Available",
          color: isDark ? "#4ADE80" : "#15803D",
          dotColor: isDark ? "#22C55E" : "#16A34A",
          bg: isDark ? "#0A1F16" : "#FFFFFF",
          border: isDark ? "#22C55E" : "#16A34A",
          icon: "check-circle",
        };
      case "booked":
        return {
          label: "Booked",
          color: isDark ? "#FBBF24" : "#B45309",
          dotColor: isDark ? "#F59E0B" : "#D97706",
          bg: isDark ? "#241608" : "#FFFFFF",
          border: isDark ? "#F59E0B" : "#D97706",
          icon: "lock",
        };
      case "maintenance":
        return {
          label: "Maintenance",
          color: isDark ? "#F87171" : "#B91C1C",
          dotColor: isDark ? "#EF4444" : "#DC2626",
          bg: isDark ? "#261010" : "#FFFFFF",
          border: isDark ? "#EF4444" : "#DC2626",
          icon: "build",
        };
      default:
        return {
          label: "Unlisted",
          color: isDark ? "#94A3B8" : "#334155",
          dotColor: isDark ? "#64748B" : "#64748B",
          bg: isDark ? "#171E26" : "#FFFFFF",
          border: isDark ? "#64748B" : "#94A3B8",
          icon: "help-outline",
        };
    }
  };

  const renderFilterTabs = () => (
    <View style={styles.filterTabsContainer}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterPillsScroll}
      >
        {[
          { key: "all", label: "All Lodges", count: counts.all },
          { key: "available", label: "Available", count: counts.available },
          { key: "booked", label: "Occupied", count: counts.booked },
          { key: "maintenance", label: "Offline", count: counts.maintenance },
        ].map((tab) => {
          const isSelected = selectedFilter === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[
                styles.filterPill,
                {
                  backgroundColor: isSelected
                    ? theme.primary
                    : isDark
                      ? theme.surfaceVariant
                      : theme.surface,
                  borderColor: isSelected ? theme.primary : theme.border,
                },
                isSelected ? shadows.subtle : null,
              ]}
              onPress={() => setSelectedFilter(tab.key)}
              activeOpacity={0.75}
            >
              <Text
                style={[
                  styles.filterPillLabel,
                  {
                    color: isSelected ? "#FFFFFF" : theme.textSecondary,
                    fontFamily: isSelected
                      ? typography.fonts.bold
                      : typography.fonts.medium,
                  },
                ]}
              >
                {tab.label}
              </Text>
              <View
                style={[
                  styles.filterPillCountBadge,
                  {
                    backgroundColor: isSelected
                      ? "rgba(255, 255, 255, 0.25)"
                      : isDark
                        ? "#151F1B"
                        : "#EDE7DF",
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterPillCountText,
                    {
                      color: isSelected ? "#FFFFFF" : theme.textSecondary,
                      fontFamily: typography.fonts.bold,
                    },
                  ]}
                >
                  {tab.count}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );

  const renderPropertyCard = ({ item: property }: any) => {
    const thumbnailUrl =
      property.primaryImage?.url || property.images?.[0]?.url;
    const badgeConfig = getStatusBadgeConfig(property.status);
    const categoryLabel = accommodationCategoryLabel(property.category);
    const imageCount = property.images?.length || 1;
    const confirmedCount = property.confirmedBookings || 0;

    return (
      <View
        style={[
          styles.propertyCard,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
          },
          shadows.card,
        ]}
      >
        {/* Cover Photo with Visual Overlays */}
        <View style={styles.imageContainer}>
          {thumbnailUrl ? (
            <Image
              source={{ uri: thumbnailUrl }}
              style={styles.propertyImage}
              contentFit="cover"
              transition={200}
            />
          ) : (
            <View
              style={[
                styles.propertyImage,
                styles.imageFallback,
                { backgroundColor: theme.surfaceVariant },
              ]}
            >
              <MaterialIcons
                name="apartment"
                size={48}
                color={theme.textTertiary}
              />
              <Text
                style={[
                  styles.fallbackText,
                  { color: theme.textSecondary },
                ]}
              >
                No Photo Available
              </Text>
            </View>
          )}

          {/* Top Left: Category Badge */}
          <View style={styles.categoryBadgeOverlay}>
            <Text style={styles.categoryBadgeText}>{categoryLabel}</Text>
          </View>

          {/* Top Right: Status Pill (Interactive!) */}
          <TouchableOpacity
            style={[
              styles.statusPillOverlay,
              {
                backgroundColor: badgeConfig.bg,
                borderColor: badgeConfig.border,
              },
            ]}
            onPress={() => handleOpenStatusPicker(property)}
            activeOpacity={0.8}
          >
            <View
              style={[
                styles.statusDot,
                { backgroundColor: badgeConfig.dotColor || badgeConfig.color },
              ]}
            />
            <Text style={[styles.statusPillText, { color: badgeConfig.color }]}>
              {badgeConfig.label} ▾
            </Text>
          </TouchableOpacity>

          {/* Bottom Right: Photo Count */}
          {imageCount > 1 && (
            <View style={styles.photoCountBadge}>
              <MaterialIcons name="photo-camera" size={12} color="#FFFFFF" />
              <Text style={styles.photoCountText}>{imageCount}</Text>
            </View>
          )}
        </View>

        {/* Card Body Information */}
        <View style={styles.propertyInfo}>
          <View style={styles.titleRow}>
            <Text
              style={[
                styles.propertyTitle,
                {
                  color: theme.text,
                  fontFamily: typography.fonts.bold,
                },
              ]}
              numberOfLines={1}
            >
              {property.title}
            </Text>
          </View>

          {/* Location & Campus proximity */}
          <View style={styles.locationRow}>
            <MaterialIcons
              name="location-on"
              size={15}
              color={theme.primary}
            />
            <Text
              style={[
                styles.propertyLocation,
                {
                  color: theme.textSecondary,
                  fontFamily: typography.fonts.regular,
                },
              ]}
              numberOfLines={1}
            >
              {[
                property.building?.name,
                property.unitLabel,
                FUTMINNA_AREAS.find((area) => area.id === property.campusArea)?.name,
                property.address,
                property.city,
                property.state,
              ].filter(Boolean).join(", ")}
            </Text>
          </View>

          {/* Rent & Occupancy Banner */}
          <View
            style={[
              styles.financialMetricsBar,
              {
                backgroundColor: isDark ? "#121A16" : "#F7F5F0",
                borderColor: theme.border,
              },
            ]}
          >
            <View style={styles.rentCol}>
              <Text
                style={[
                  styles.metricMicroLabel,
                  { color: theme.textSecondary },
                ]}
              >
                ANNUAL RENT
              </Text>
              <Text
                style={[
                  styles.metricBigRent,
                  {
                    color: theme.text,
                    fontFamily: typography.fonts.extraBold,
                  },
                ]}
              >
                {formatCurrency(Number(property.rent || 0))}
                <Text
                  style={[
                    styles.metricPerYear,
                    { color: theme.textSecondary },
                  ]}
                >
                  {" "}
                  / session
                </Text>
              </Text>
            </View>

            <View style={[styles.metricDivider, { backgroundColor: theme.border }]} />

            <View style={styles.occupancyCol}>
              <Text
                style={[
                  styles.metricMicroLabel,
                  { color: theme.textSecondary },
                ]}
              >
                OCCUPANCY
              </Text>
              <View style={styles.occupancyValueRow}>
                <MaterialIcons
                  name={confirmedCount > 0 ? "how-to-reg" : "meeting-room"}
                  size={15}
                  color={confirmedCount > 0 ? "#16A34A" : theme.textSecondary}
                />
                <Text
                  style={[
                    styles.occupancyText,
                    {
                      color:
                        confirmedCount > 0 ? "#16A34A" : theme.textSecondary,
                      fontFamily: typography.fonts.bold,
                    },
                  ]}
                >
                  {confirmedCount > 0
                    ? `${confirmedCount} Booked`
                    : "Vacant (0)"}
                </Text>
              </View>
            </View>
          </View>

          {/* Actions: Edit Listing, Quick Status, More (...) */}
          <View style={styles.actionButtonsRow}>
            <TouchableOpacity
              style={[
                styles.primaryEditBtn,
                {
                  backgroundColor: isDark ? theme.primarySubtle : theme.infoLight,
                  borderColor: theme.primary,
                },
              ]}
              onPress={() => {
                router.push({
                  pathname: "properties/[id]" as any,
                  params: { id: property.id },
                });
              }}
              activeOpacity={0.8}
            >
              <MaterialIcons name="edit" size={16} color={theme.primary} />
              <Text
                style={[
                  styles.primaryEditBtnText,
                  { color: theme.primary },
                ]}
              >
                Edit Lodge
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.secondaryStatusBtn,
                {
                  backgroundColor: theme.surfaceVariant,
                  borderColor: theme.border,
                },
              ]}
              onPress={() => handleOpenStatusPicker(property)}
              activeOpacity={0.8}
            >
              <MaterialIcons name="swap-vert" size={18} color={theme.text} />
              <Text
                style={[
                  styles.secondaryStatusBtnText,
                  { color: theme.text },
                ]}
              >
                Status
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.overflowMenuBtn,
                {
                  backgroundColor: theme.surfaceVariant,
                  borderColor: theme.border,
                },
              ]}
              onPress={() => handleOpenOptionsMenu(property)}
              activeOpacity={0.7}
            >
              <MaterialIcons
                name="more-vert"
                size={20}
                color={theme.text}
              />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  const renderEmptyState = () => (
    <EmptyState
      icon="apartment"
      title={
        selectedFilter === "all"
          ? "No lodges listed yet"
          : `No ${selectedFilter} lodges`
      }
      description={
        selectedFilter === "all"
          ? "Add your first student lodge or hostel to start receiving student booking requests."
          : `You currently have no properties marked as "${selectedFilter}". Adjust your filter or change property statuses.`
      }
      action={{
        title: selectedFilter === "all" ? "List Your First Property" : "Show All Properties",
        onPress: () => {
          if (selectedFilter === "all") {
            router.push("/(landlord)/properties/create" as any);
          } else {
            setSelectedFilter("all");
          }
        },
      }}
    />
  );

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
      edges={["top"]}
    >
      {/* Screen Header */}
      <View
        style={[
          styles.header,
          {
            backgroundColor: theme.surface,
            borderBottomColor: theme.border,
          },
        ]}
      >
        <View style={{ flex: 1 }}>
          <Text
            style={[
              styles.headerTitle,
              { color: theme.text, fontFamily: typography.fonts.bold },
            ]}
          >
            My Lodges
          </Text>
          <Text
            style={[
              styles.headerSubtitle,
              { color: theme.textSecondary, fontFamily: typography.fonts.regular },
            ]}
          >
            {counts.all} total • {counts.available} available for rent
          </Text>
        </View>

        <TouchableOpacity
          style={[
            styles.addPropertyHeaderBtn,
            { backgroundColor: theme.primary },
            shadows.subtle,
          ]}
          onPress={() => router.push("/(landlord)/properties/create" as any)}
          activeOpacity={0.85}
        >
          <MaterialIcons name="add" size={18} color={theme.buttonText} />
          <Text style={[styles.addPropertyHeaderBtnText, { color: theme.buttonText }]}>Add Lodge</Text>
        </TouchableOpacity>
      </View>

      {/* Filter Tabs Horizontal Strip */}
      {renderFilterTabs()}

      {/* Refetch Indicator */}
      {isFetching && !refreshing ? (
        <View
          style={[
            styles.refetchBar,
            { backgroundColor: theme.surfaceVariant, borderBottomColor: theme.border },
          ]}
        >
          <ActivityIndicator size="small" color={theme.primary} />
          <Text
            style={[
              styles.refetchText,
              { color: theme.textSecondary, fontFamily: typography.fonts.medium },
            ]}
          >
            Syncing properties...
          </Text>
        </View>
      ) : null}

      {/* List or Empty State */}
      {filteredProperties.length === 0 && !isLoading ? (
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
              colors={[theme.primary]}
            />
          }
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Quick Status Modal */}
      <Modal
        visible={statusModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setStatusModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: theme.surface },
              shadows.modal,
            ]}
          >
            <Text
              style={[
                styles.modalHeading,
                { color: theme.text, fontFamily: typography.fonts.bold },
              ]}
            >
              Update Lodge Status
            </Text>
            <Text
              style={[
                styles.modalDesc,
                { color: theme.textSecondary, fontFamily: typography.fonts.regular },
              ]}
            >
              Change availability for “{targetProperty?.title}”. Students will see this live.
            </Text>

            <TouchableOpacity
              style={[
                styles.statusOptionBtn,
                {
                  backgroundColor: isDark ? theme.primarySubtle : theme.infoLight,
                  borderColor: isDark ? "#22C55E" : "#16A34A",
                },
              ]}
              onPress={() => handleUpdateStatus("available")}
              activeOpacity={0.8}
            >
              <MaterialIcons
                name="check-circle"
                size={22}
                color={isDark ? "#4ADE80" : "#15803D"}
              />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text
                  style={[
                    styles.statusOptionTitle,
                    { color: isDark ? "#4ADE80" : "#15803D" },
                  ]}
                >
                  Mark as Available
                </Text>
                <Text
                  style={[
                    styles.statusOptionSub,
                    { color: theme.textSecondary },
                  ]}
                >
                  Open for new student bookings and inquiries
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.statusOptionBtn,
                {
                  backgroundColor: isDark ? "#38250F" : "#FFFBEB",
                  borderColor: isDark ? "#F59E0B" : "#D97706",
                },
              ]}
              onPress={() => handleUpdateStatus("booked")}
              activeOpacity={0.8}
            >
              <MaterialIcons
                name="lock"
                size={22}
                color={isDark ? "#FBBF24" : "#B45309"}
              />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text
                  style={[
                    styles.statusOptionTitle,
                    { color: isDark ? "#FBBF24" : "#B45309" },
                  ]}
                >
                  Mark as Booked / Occupied
                </Text>
                <Text
                  style={[
                    styles.statusOptionSub,
                    { color: theme.textSecondary },
                  ]}
                >
                  Lodge is fully occupied for this session
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.statusOptionBtn,
                {
                  backgroundColor: isDark ? "#381E1E" : "#FEE2E2",
                  borderColor: isDark ? "#EF4444" : "#DC2626",
                },
              ]}
              onPress={() => handleUpdateStatus("maintenance")}
              activeOpacity={0.8}
            >
              <MaterialIcons
                name="build"
                size={22}
                color={isDark ? "#F87171" : "#B91C1C"}
              />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text
                  style={[
                    styles.statusOptionTitle,
                    { color: isDark ? "#F87171" : "#B91C1C" },
                  ]}
                >
                  Under Maintenance / Offline
                </Text>
                <Text
                  style={[
                    styles.statusOptionSub,
                    { color: theme.textSecondary },
                  ]}
                >
                  Unavailable for booking while repairs are ongoing
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.modalCloseBtn, { borderColor: theme.border }]}
              onPress={() => setStatusModalVisible(false)}
            >
              <Text style={[styles.modalCloseBtnText, { color: theme.text }]}>
                Cancel
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* More Options Sheet (View as student, Delete) */}
      <Modal
        visible={optionsModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setOptionsModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: theme.surface },
              shadows.modal,
            ]}
          >
            <Text
              style={[
                styles.modalHeading,
                { color: theme.text, fontFamily: typography.fonts.bold },
              ]}
            >
              Lodge Options
            </Text>
            <Text
              style={[
                styles.modalDesc,
                { color: theme.textSecondary, fontFamily: typography.fonts.regular },
              ]}
            >
              {targetProperty?.title}
            </Text>

            {/* Preview Detail */}
            <TouchableOpacity
              style={[
                styles.menuOptionBtn,
                { backgroundColor: theme.surfaceVariant, borderColor: theme.border },
              ]}
              onPress={() => {
                setOptionsModalVisible(false);
                router.push({
                  pathname: "/property-detail/[id]" as any,
                  params: { id: targetProperty?.id },
                });
              }}
              activeOpacity={0.8}
            >
              <MaterialIcons name="visibility" size={20} color={theme.primary} />
              <Text
                style={[
                  styles.menuOptionBtnText,
                  { color: theme.text, fontFamily: typography.fonts.semiBold },
                ]}
              >
                View Live Student Page
              </Text>
            </TouchableOpacity>

            {/* Edit */}
            <TouchableOpacity
              style={[
                styles.menuOptionBtn,
                { backgroundColor: theme.surfaceVariant, borderColor: theme.border },
              ]}
              onPress={() => {
                setOptionsModalVisible(false);
                router.push({
                  pathname: "properties/[id]" as any,
                  params: { id: targetProperty?.id },
                });
              }}
              activeOpacity={0.8}
            >
              <MaterialIcons name="edit" size={20} color={theme.text} />
              <Text
                style={[
                  styles.menuOptionBtnText,
                  { color: theme.text, fontFamily: typography.fonts.semiBold },
                ]}
              >
                Edit Lodge Specs & Photos
              </Text>
            </TouchableOpacity>

            {/* Delete Property */}
            <TouchableOpacity
              style={[
                styles.menuOptionBtn,
                { backgroundColor: isDark ? "#381E1E" : "#FEE2E2", borderColor: "#FCA5A5" },
              ]}
              onPress={() => {
                const id = targetProperty?.id;
                const title = targetProperty?.title;
                setOptionsModalVisible(false);
                if (id) {
                  handleDeleteProperty(id, title);
                }
              }}
              activeOpacity={0.8}
            >
              <MaterialIcons name="delete-forever" size={20} color="#DC2626" />
              <Text
                style={[
                  styles.menuOptionBtnText,
                  { color: "#DC2626", fontFamily: typography.fonts.bold },
                ]}
              >
                Delete This Property
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.modalCloseBtn, { borderColor: theme.border }]}
              onPress={() => setOptionsModalVisible(false)}
            >
              <Text style={[styles.modalCloseBtnText, { color: theme.text }]}>
                Close
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 22,
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  addPropertyHeaderBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
    gap: 4,
  },
  addPropertyHeaderBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontFamily: typography.fonts.bold,
  },

  // Filter Tabs
  filterTabsContainer: {
    paddingVertical: 10,
  },
  filterPillsScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  filterPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 12,
    paddingRight: 6,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    gap: 8,
  },
  filterPillLabel: {
    fontSize: 12,
  },
  filterPillCountBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  filterPillCountText: {
    fontSize: 11,
  },

  refetchBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 6,
    gap: 8,
    borderBottomWidth: 1,
  },
  refetchText: {
    fontSize: 12,
  },
  listContent: {
    padding: 16,
    paddingBottom: 40,
  },

  // Property Card
  propertyCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    overflow: "hidden",
    marginBottom: 18,
  },
  imageContainer: {
    width: "100%",
    height: 190,
    position: "relative",
  },
  propertyImage: {
    width: "100%",
    height: "100%",
  },
  imageFallback: {
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
  },
  fallbackText: {
    fontSize: 12,
    fontFamily: typography.fonts.medium,
  },
  categoryBadgeOverlay: {
    position: "absolute",
    top: 12,
    left: 12,
    backgroundColor: "rgba(10, 24, 18, 0.92)",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.18)",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
    elevation: 3,
  },
  categoryBadgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontFamily: typography.fonts.bold,
    letterSpacing: 0.5,
  },
  statusPillOverlay: {
    position: "absolute",
    top: 12,
    right: 12,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 11,
    paddingVertical: 5.5,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    gap: 6,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 4,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  statusPillText: {
    fontSize: 12,
    fontFamily: typography.fonts.bold,
    letterSpacing: 0.2,
  },
  photoCountBadge: {
    position: "absolute",
    bottom: 10,
    right: 12,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.88)",
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.22)",
    gap: 4,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 3,
  },
  photoCountText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontFamily: typography.fonts.bold,
  },

  // Property Info
  propertyInfo: {
    padding: 16,
  },
  titleRow: {
    marginBottom: 4,
  },
  propertyTitle: {
    fontSize: 17,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 12,
  },
  propertyLocation: {
    fontSize: 12,
    flex: 1,
  },

  // Financial & Occupancy Bar
  financialMetricsBar: {
    flexDirection: "row",
    borderRadius: radius.md,
    borderWidth: 1,
    padding: 10,
    marginBottom: 14,
  },
  rentCol: {
    flex: 1.4,
  },
  metricMicroLabel: {
    fontSize: 9,
    fontFamily: typography.fonts.bold,
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  metricBigRent: {
    fontSize: 17,
    letterSpacing: -0.3,
  },
  metricPerYear: {
    fontSize: 11,
    fontFamily: typography.fonts.regular,
  },
  metricDivider: {
    width: 1,
    marginHorizontal: 10,
  },
  occupancyCol: {
    flex: 1,
    justifyContent: "center",
  },
  occupancyValueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 2,
  },
  occupancyText: {
    fontSize: 13,
  },

  // Actions
  actionButtonsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  primaryEditBtn: {
    flex: 1.5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: 6,
  },
  primaryEditBtnText: {
    fontSize: 13,
    fontFamily: typography.fonts.bold,
  },
  secondaryStatusBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: 4,
  },
  secondaryStatusBtnText: {
    fontSize: 13,
    fontFamily: typography.fonts.semiBold,
  },
  overflowMenuBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  // Modals
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    borderRadius: radius.xl,
    padding: 20,
  },
  modalHeading: {
    fontSize: 18,
    marginBottom: 4,
  },
  modalDesc: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 16,
  },
  statusOptionBtn: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: 10,
  },
  statusOptionTitle: {
    fontSize: 14,
    fontFamily: typography.fonts.bold,
  },
  statusOptionSub: {
    fontSize: 11,
    fontFamily: typography.fonts.regular,
    marginTop: 2,
  },
  menuOptionBtn: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: 10,
    gap: 12,
  },
  menuOptionBtnText: {
    fontSize: 14,
  },
  modalCloseBtn: {
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: "center",
    marginTop: 6,
  },
  modalCloseBtnText: {
    fontSize: 14,
    fontFamily: typography.fonts.semiBold,
  },
});
