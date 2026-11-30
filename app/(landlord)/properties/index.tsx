import {
  useDeletePropertyMutation,
  useGetMyPropertiesQuery,
  useUpdatePropertyMutation,
} from "@/api/landlords.api";
import { Badge, EmptyState } from "@/components/ui";
import { getLandlordPalette } from "@/components/landlord/landlordPalette";
import { radius, shadows, typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { formatCurrency } from "@/utils/formatters";
import { FUTMINNA_AREAS } from "@/utils/constants";
import { useAppSelector } from "@/store/hooks";
import { MaterialIcons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import { skipToken } from "@reduxjs/toolkit/query";
import { Image } from "expo-image";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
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
  const palette = getLandlordPalette(isDark);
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
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [targetProperty, setTargetProperty] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);
  const [isDeletingProperty, setIsDeletingProperty] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<"available" | "booked" | "maintenance" | null>(null);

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
    setDeleteTarget({ id: propertyId, title: propertyTitle });
    setDeleteModalVisible(true);
  };

  const confirmDeleteProperty = async () => {
    if (!deleteTarget || isDeletingProperty) return;
    setIsDeletingProperty(true);
    try {
      await deleteProperty(deleteTarget.id).unwrap();
      setDeleteModalVisible(false);
      setDeleteTarget(null);
      Toast.show({ type: "success", text1: "Listing deleted", text2: "The unit has been removed from your listings." });
    } catch (error: any) {
      Toast.show({ type: "error", text1: "Could not delete listing", text2: error?.data?.message || "Units with booking history cannot be deleted." });
    } finally {
      setIsDeletingProperty(false);
    }
  };

  const handleOpenStatusPicker = (property: any) => {
    setTargetProperty(property);
    setPendingStatus(null);
    setStatusModalVisible(true);
  };

  const handleOpenOptionsMenu = (property: any) => {
    setTargetProperty(property);
    setOptionsModalVisible(true);
  };

  const handleUpdateStatus = async (
    newStatus: "available" | "booked" | "maintenance",
  ) => {
    if (!targetProperty || isUpdatingStatus) return;
    if (normalizeStatus(targetProperty.status) === newStatus) {
      setStatusModalVisible(false);
      setTargetProperty(null);
      return;
    }
    setPendingStatus(newStatus);
    let didUpdate = false;
    try {
      await updateProperty({
        id: targetProperty.id,
        status: newStatus,
      }).unwrap();
      didUpdate = true;
      setStatusModalVisible(false);
      Toast.show({
        type: "success",
        text1: "Listing updated",
        text2: `Students will now see this unit as ${newStatus === "booked" ? "booked or occupied" : newStatus === "maintenance" ? "under maintenance" : "available"}.`,
      });
    } catch (error: any) {
      Toast.show({ type: "error", text1: "Status not changed", text2: error?.data?.message || "Could not update unit availability." });
    } finally {
      setPendingStatus(null);
      if (didUpdate) setTargetProperty(null);
    }
  };

  const getStatusBadgeConfig = (status: string) => {
    const s = normalizeStatus(status);
    switch (s) {
      case "available":
        return {
          label: "Available",
          color: theme.success,
          dotColor: theme.success,
          bg: theme.successLight,
          border: theme.success,
          icon: "check-circle",
        };
      case "booked":
        return {
          label: "Booked",
          color: theme.accentText,
          dotColor: theme.gold,
          bg: theme.goldLight,
          border: theme.gold,
          icon: "lock",
        };
      case "maintenance":
        return {
          label: "Maintenance",
          color: theme.error,
          dotColor: theme.error,
          bg: theme.errorLight,
          border: theme.error,
          icon: "build",
        };
      default:
        return {
          label: "Unlisted",
          color: theme.textSecondary,
          dotColor: theme.textTertiary,
          bg: theme.surfaceVariant,
          border: theme.border,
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
          { key: "all", label: "All Units", count: counts.all },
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
                    ? theme.accent
                    : isDark
                      ? theme.surfaceVariant
                      : theme.surface,
                  borderColor: isSelected ? theme.accent : theme.border,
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
                    color: isSelected ? theme.buttonText : theme.textSecondary,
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
                      color: isSelected ? theme.buttonText : theme.textSecondary,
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
    const imageCount = property.images?.length || 1;
    const confirmedCount = property.confirmedBookings || 0;
    const campusArea = FUTMINNA_AREAS.find(
      (area) => area.id === property.campusArea,
    )?.name;
    const propertyIdentity = [property.building?.name, property.unitLabel]
      .filter(Boolean)
      .join(" · ");
    const locality = [campusArea, property.city, property.state]
      .filter(Boolean)
      .join(", ");
    const locationLabel = [propertyIdentity || property.address, locality]
      .filter(Boolean)
      .join("\n");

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
              numberOfLines={2}
            >
              {property.title}
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={`Change listing status, currently ${badgeConfig.label}`}
              style={[
                styles.statusPillInline,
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
              <Text
                style={[styles.statusPillText, { color: badgeConfig.color }]}
                numberOfLines={1}
              >
                {badgeConfig.label}
              </Text>
              <MaterialIcons
                name="keyboard-arrow-down"
                size={16}
                color={badgeConfig.color}
              />
            </TouchableOpacity>
          </View>

          {/* Location & Campus proximity */}
          <View style={styles.locationRow}>
            <MaterialIcons
              name="location-on"
              size={15}
              color={theme.accent}
              style={styles.locationIcon}
            />
            <Text
              style={[
                styles.propertyLocation,
                {
                  color: theme.textSecondary,
                  fontFamily: typography.fonts.regular,
                },
              ]}
              numberOfLines={2}
            >
              {locationLabel}
            </Text>
          </View>

          {/* Rent & Occupancy Banner */}
          <View
            style={[
              styles.financialMetricsBar,
              {
              backgroundColor: theme.surfaceVariant,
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
                PER SESSION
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
                KAMPUS BOOKINGS
              </Text>
              <View style={styles.occupancyValueRow}>
                <MaterialIcons
                  name={confirmedCount > 0 ? "event-available" : "event-note"}
                  size={15}
                  color={confirmedCount > 0 ? theme.success : theme.textSecondary}
                />
                <Text
                  style={[
                    styles.occupancyText,
                    {
                      color:
                        confirmedCount > 0 ? theme.success : theme.textSecondary,
                      fontFamily: typography.fonts.bold,
                    },
                  ]}
                >
                  {`${confirmedCount} confirmed`}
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
                  backgroundColor: palette.forest,
                  borderColor: palette.forest,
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
              <MaterialIcons name="edit" size={16} color={palette.forestText} />
              <Text
                style={[
                  styles.primaryEditBtnText,
                  { color: palette.forestText },
                ]}
              >
                Edit Unit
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
          ? "No units listed yet"
          : `No ${selectedFilter} units`
      }
      description={
        selectedFilter === "all"
          ? "List a rentable room or flat to start receiving student requests."
          : `You currently have no units marked as "${selectedFilter}". Adjust the filter or update a unit's availability.`
      }
      action={{
        title: selectedFilter === "all" ? "List Your First Unit" : "Show All Units",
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
            My Units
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
          <Text style={[styles.addPropertyHeaderBtnText, { color: theme.buttonText }]}>Add Unit</Text>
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
              { backgroundColor: theme.surface, borderColor: theme.border },
              shadows.modal,
            ]}
          >
            <View style={styles.modalHeaderRow}>
              <View
                style={[
                  styles.modalHeaderIcon,
                  { backgroundColor: theme.accentLight },
                ]}
              >
                <MaterialIcons name="tune" size={21} color={theme.accent} />
              </View>
              <View style={styles.modalHeaderCopy}>
                <Text style={[styles.modalHeading, { color: theme.text }]}>
                  Listing status
                </Text>
                <Text
                  style={[styles.modalDesc, { color: theme.textSecondary }]}
                  numberOfLines={2}
                >
                  {targetProperty?.title || "Choose how students see this unit"}
                </Text>
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Close status options"
                style={styles.modalIconButton}
                onPress={() => setStatusModalVisible(false)}
                hitSlop={8}
              >
                <MaterialIcons name="close" size={20} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.modalSectionLabel, { color: theme.textTertiary }]}>
              CHOOSE AVAILABILITY
            </Text>
            {[
              {
                value: "available" as const,
                title: "Available",
                description: "Students can request this unit.",
              },
              {
                value: "booked" as const,
                title: "Booked or occupied",
                description: "This unit is taken for the session.",
              },
              {
                value: "maintenance" as const,
                title: "Under maintenance",
                description: "Hide it while repairs are underway.",
              },
            ].map((option) => {
              const statusConfig = getStatusBadgeConfig(option.value);
              const isSelected = (pendingStatus ?? normalizeStatus(targetProperty?.status)) === option.value;
              return (
                <TouchableOpacity
                  key={option.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  style={[
                    styles.statusOptionBtn,
                    {
                      backgroundColor: isSelected ? theme.accentLight : theme.surface,
                      borderColor: isSelected ? theme.accent : theme.border,
                    },
                  ]}
                  onPress={() => handleUpdateStatus(option.value)}
                  disabled={isUpdatingStatus}
                  activeOpacity={0.8}
                >
                  <View
                    style={[
                      styles.statusOptionIcon,
                      { backgroundColor: statusConfig.bg },
                    ]}
                  >
                    <MaterialIcons
                      name={statusConfig.icon as any}
                      size={19}
                      color={statusConfig.color}
                    />
                  </View>
                  <View style={styles.statusOptionCopy}>
                    <Text style={[styles.statusOptionTitle, { color: theme.text }]}>
                      {option.title}
                    </Text>
                    <Text
                      style={[styles.statusOptionSub, { color: theme.textSecondary }]}
                      numberOfLines={1}
                    >
                      {option.description}
                    </Text>
                  </View>
                  {isUpdatingStatus && pendingStatus === option.value ? (
                    <ActivityIndicator size="small" color={theme.accent} />
                  ) : isSelected && (
                    <View style={[styles.currentStatusPill, { backgroundColor: theme.accent }]}>
                      <Text style={[styles.currentStatusText, { color: theme.buttonText }]}>Current</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}

            <TouchableOpacity
              style={[styles.modalCloseBtn, { borderColor: theme.border }]}
              onPress={() => {
                if (isUpdatingStatus) return;
                setStatusModalVisible(false);
                setTargetProperty(null);
              }}
            >
              <Text style={[styles.modalCloseBtnText, { color: theme.text }]}>Done</Text>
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
              { backgroundColor: theme.surface, borderColor: theme.border },
              shadows.modal,
            ]}
          >
            <View style={styles.modalHeaderRow}>
              <View style={[styles.modalHeaderIcon, { backgroundColor: theme.accentLight }]}>
                <MaterialIcons name="apartment" size={21} color={theme.accent} />
              </View>
              <View style={styles.modalHeaderCopy}>
                <Text style={[styles.modalHeading, { color: theme.text }]}>Manage listing</Text>
                <Text style={[styles.modalDesc, { color: theme.textSecondary }]} numberOfLines={1}>
                  {targetProperty?.title || "Choose an action"}
                </Text>
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Close listing actions"
                style={styles.modalIconButton}
                onPress={() => setOptionsModalVisible(false)}
              >
                <MaterialIcons name="close" size={20} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* Preview Detail */}
            <TouchableOpacity
              style={[
                styles.menuOptionBtn,
                { backgroundColor: theme.surface, borderColor: theme.border },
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
              <View style={[styles.menuOptionIcon, { backgroundColor: theme.accentLight }]}>
                <MaterialIcons name="visibility" size={18} color={theme.accent} />
              </View>
              <View style={styles.menuOptionCopy}>
                <Text style={[styles.menuOptionBtnText, { color: theme.text }]}>Preview listing</Text>
                <Text style={[styles.menuOptionSubtext, { color: theme.textSecondary }]}>See the student-facing page</Text>
              </View>
              <MaterialIcons name="chevron-right" size={19} color={theme.textTertiary} />
            </TouchableOpacity>

            {/* Edit */}
            <TouchableOpacity
              style={[
                styles.menuOptionBtn,
                { backgroundColor: theme.surface, borderColor: theme.border },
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
              <View style={[styles.menuOptionIcon, { backgroundColor: theme.surfaceVariant }]}>
                <MaterialIcons name="edit" size={18} color={theme.textSecondary} />
              </View>
              <View style={styles.menuOptionCopy}>
                <Text style={[styles.menuOptionBtnText, { color: theme.text }]}>Edit unit details</Text>
                <Text style={[styles.menuOptionSubtext, { color: theme.textSecondary }]}>Update rent, amenities, or photos</Text>
              </View>
              <MaterialIcons name="chevron-right" size={19} color={theme.textTertiary} />
            </TouchableOpacity>

            {/* Delete Property */}
            <TouchableOpacity
              style={[
                styles.menuOptionBtn,
                { backgroundColor: theme.surface, borderColor: theme.border },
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
              <View style={[styles.menuOptionIcon, { backgroundColor: theme.errorLight }]}>
                <MaterialIcons name="delete-outline" size={18} color={theme.error} />
              </View>
              <View style={styles.menuOptionCopy}>
                <Text style={[styles.menuOptionBtnText, { color: theme.error }]}>Delete listing</Text>
                <Text style={[styles.menuOptionSubtext, { color: theme.textSecondary }]}>Only possible without booking history</Text>
              </View>
              <MaterialIcons name="chevron-right" size={19} color={theme.textTertiary} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.modalCloseBtn, { borderColor: theme.border }]}
              onPress={() => setOptionsModalVisible(false)}
            >
              <Text style={[styles.modalCloseBtnText, { color: theme.text }]}>
                Done
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={deleteModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!isDeletingProperty) setDeleteModalVisible(false);
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.surface, borderColor: theme.border }, shadows.modal]}>
            <View style={styles.modalHeaderRow}>
              <View style={[styles.modalHeaderIcon, { backgroundColor: theme.errorLight }]}>
                <MaterialIcons name="delete-outline" size={21} color={theme.error} />
              </View>
              <View style={styles.modalHeaderCopy}>
                <Text style={[styles.modalHeading, { color: theme.text }]}>Delete listing?</Text>
                <Text style={[styles.modalDesc, { color: theme.textSecondary }]} numberOfLines={1}>
                  {deleteTarget?.title || "This property"}
                </Text>
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Close delete confirmation"
                style={styles.modalIconButton}
                onPress={() => !isDeletingProperty && setDeleteModalVisible(false)}
                disabled={isDeletingProperty}
              >
                <MaterialIcons name="close" size={20} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>
            <View style={[styles.deleteNotice, { backgroundColor: theme.surfaceVariant }]}>
              <MaterialIcons name="info-outline" size={17} color={theme.textSecondary} />
              <Text style={[styles.deleteNoticeText, { color: theme.textSecondary }]}>
                You can delete a listing only when it has no booking history. This action cannot be undone.
              </Text>
            </View>
            <View style={styles.modalActionsRow}>
              <TouchableOpacity
                style={[styles.modalCancelBtn, { borderColor: theme.border, backgroundColor: theme.surface }]}
                onPress={() => setDeleteModalVisible(false)}
                disabled={isDeletingProperty}
              >
                <Text style={[styles.modalCancelBtnText, { color: theme.text }]}>Keep listing</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.deleteConfirmBtn, { backgroundColor: theme.error }, isDeletingProperty && { opacity: 0.72 }]}
                onPress={confirmDeleteProperty}
                disabled={isDeletingProperty}
              >
                {isDeletingProperty ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <MaterialIcons name="delete-outline" size={17} color="#FFFFFF" />
                    <Text style={styles.deleteConfirmText}>Delete listing</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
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
  statusPillInline: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: 1,
    gap: 5,
    maxWidth: 122,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  statusPillText: {
    fontSize: 11,
    fontFamily: typography.fonts.bold,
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
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 6,
  },
  propertyTitle: {
    flex: 1,
    fontSize: 18,
    lineHeight: 24,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    marginBottom: 12,
  },
  locationIcon: {
    marginTop: 1,
  },
  propertyLocation: {
    fontSize: 12,
    lineHeight: 17,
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
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: 0,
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
    backgroundColor: "rgba(14, 20, 16, 0.58)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 28,
  },
  modalCard: {
    width: "100%",
    maxWidth: 480,
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 20,
  },
  modalHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 18,
  },
  modalHeaderIcon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  modalHeaderCopy: {
    flex: 1,
    minWidth: 0,
  },
  modalIconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  modalHeading: {
    fontSize: 19,
    lineHeight: 24,
    fontFamily: typography.fonts.bold,
    marginBottom: 2,
  },
  modalDesc: {
    fontSize: 13,
    lineHeight: 18,
  },
  modalSectionLabel: {
    fontSize: 9,
    fontFamily: typography.fonts.bold,
    letterSpacing: 1.1,
    marginBottom: 8,
  },
  statusOptionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 68,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 8,
  },
  statusOptionIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  statusOptionCopy: {
    flex: 1,
    minWidth: 0,
  },
  statusOptionTitle: {
    fontSize: 13,
    fontFamily: typography.fonts.bold,
  },
  statusOptionSub: {
    fontSize: 10,
    lineHeight: 14,
    fontFamily: typography.fonts.regular,
    marginTop: 2,
  },
  currentStatusPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  currentStatusText: {
    fontSize: 9,
    fontFamily: typography.fonts.bold,
  },
  menuOptionBtn: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 68,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: radius.lg,
    borderWidth: 1,
    marginBottom: 8,
    gap: 10,
  },
  menuOptionIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  menuOptionCopy: {
    flex: 1,
    minWidth: 0,
  },
  menuOptionBtnText: {
    fontSize: 13,
    fontFamily: typography.fonts.semiBold,
  },
  menuOptionSubtext: {
    fontSize: 10,
    lineHeight: 14,
    marginTop: 2,
    fontFamily: typography.fonts.regular,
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
  deleteNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    padding: 12,
    borderRadius: radius.md,
    marginBottom: 16,
  },
  deleteNoticeText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    fontFamily: typography.fonts.regular,
  },
  modalActionsRow: {
    flexDirection: "row",
    gap: 10,
  },
  modalCancelBtn: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  modalCancelBtnText: {
    fontSize: 13,
    fontFamily: typography.fonts.semiBold,
  },
  deleteConfirmBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 10,
  },
  deleteConfirmText: {
    fontSize: 13,
    color: "#FFFFFF",
    fontFamily: typography.fonts.bold,
  },
});
