import {
  useGetLandlordBuildingsQuery,
  useGetPropertyByIdQuery,
  useUpdatePropertyMutation,
} from "@/api/landlords.api";
import { useGetAmenitiesQuery } from "@/api/lodges.api";
import { Badge } from "@/components/ui";
import { radius, shadows, typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import CloudinaryService from "@/services/cloudinary.service";
import { useAppSelector } from "@/store/hooks";
import type { Amenity } from "@/types";
import type { LodgeBuildingSummary } from "@/types/lodge.types";
import { ACCOMMODATION_CATEGORIES, FUTMINNA_AREAS } from "@/utils/constants";
import { formatCurrency } from "@/utils/formatters";
import { MaterialIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

type PropertyImageItem = {
  id: string;
  uri: string;
  isPrimary: boolean;
  isLocal: boolean;
  isUploading?: boolean;
  progress?: number;
};

const CATEGORY_ICONS: Record<string, string> = {
  single_room_shared: "meeting-room",
  self_contained: "home",
  one_bedroom_flat: "apartment",
  two_bedroom_flat: "apartment",
};
const CATEGORIES = ACCOMMODATION_CATEGORIES.filter((item) => item.id !== "all").map((item) => ({
  key: item.id,
  label:
    item.id === "single_room_shared"
      ? "Single room"
      : item.id === "self_contained"
        ? "Self-contained"
        : item.id === "one_bedroom_flat"
          ? "One-bedroom flat"
          : item.id === "two_bedroom_flat"
            ? "Two-bedroom flat"
            : item.name,
  detail:
    item.id === "single_room_shared"
      ? "Shared toilet · no kitchen"
      : item.id === "one_bedroom_flat"
        ? "Room & parlour"
        : undefined,
  icon: CATEGORY_ICONS[item.id],
}));

const CAMPUSES = [
  { name: "Gidankwano Campus", group: "gidan-kwano", city: "Minna", state: "Niger" },
  { name: "Bosso Campus", group: "bosso", city: "Minna", state: "Niger" },
];

const QUICK_TITLE_SUGGESTIONS = [
  "Single room (toilet outside the room, no kitchen)",
  "Self-contained apartment",
  "One-bedroom flat (room and parlour)",
  "Two-bedroom flat",
];

const QUICK_RULE_SUGGESTIONS = [
  "24/7 Clean borehole running water",
  "Dedicated prepaid electricity meter",
  "Fenced compound with security guard",
  "Quiet, study-friendly environment",
];

const STEPS = [
  { id: 1, title: "Overview", icon: "info-outline" },
  { id: 2, title: "Location", icon: "place" },
  { id: 3, title: "Pricing", icon: "payments" },
  { id: 4, title: "Amenities", icon: "check-circle-outline" },
  { id: 5, title: "Photos", icon: "photo-library" },
];

export default function EditPropertyScreen() {
  const { theme, isDark } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id?: string }>();
  const propertyId = Array.isArray(params.id) ? params.id[0] : params.id;

  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);

  const {
    data: property,
    isLoading: isPropertyLoading,
    error,
    refetch,
  } = useGetPropertyByIdQuery(propertyId ?? "", {
    skip: !propertyId || !accessToken || !isAuthenticated,
  });

  const { data: amenitiesData, isLoading: isAmenitiesLoading } =
    useGetAmenitiesQuery();
  const { data: buildings = [] } = useGetLandlordBuildingsQuery();
  const [updateProperty, { isLoading: isSaving }] = useUpdatePropertyMutation();

  const [currentStep, setCurrentStep] = useState(1);
  const [selectedCampus, setSelectedCampus] = useState("");
  const [selectedArea, setSelectedArea] = useState("");

  const [formData, setFormData] = useState({
    buildingId: "",
    buildingName: "",
    createBuilding: false,
    title: "",
    unitLabel: "",
    description: "",
    category: "",
    address: "",
    city: "",
    state: "",
    rent: "",
    agentFeePercent: "0",
    numberOfRooms: "",
    capacity: "1",
  });

  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const [selectedImages, setSelectedImages] = useState<PropertyImageItem[]>([]);
  const [isPreparingImages, setIsPreparingImages] = useState(false);
  const [isUploadingAnyImage, setIsUploadingAnyImage] = useState(false);
  const [galleryVisible, setGalleryVisible] = useState(false);
  const [galleryIndex, setGalleryIndex] = useState(0);

  const IMAGE_MAX_WIDTH = 1600;
  const IMAGE_COMPRESS = 0.8;

  const amenities = (
    Array.isArray(amenitiesData)
      ? (amenitiesData as Amenity[])
      : ((amenitiesData as any)?.data ?? [])
  ) as Amenity[];

  // Initialize each unit's draft once; background refetches must not erase edits.
  const [draftPropertyId, setDraftPropertyId] = useState<string | null>(null);
  if (property && property.id !== draftPropertyId) {
    setDraftPropertyId(property.id);
    setFormData({
      buildingId: property.buildingId ?? "",
      buildingName: property.building?.name ?? "",
      createBuilding: false,
      title: property.title ?? "",
      unitLabel: property.unitLabel ?? "",
      description: property.description ?? "",
      category: CATEGORIES.some((item) => item.key === String(property.category ?? "").toLowerCase())
        ? String(property.category).toLowerCase()
        : "",
      address: property.address ?? "",
      city: property.city ?? "",
      state: property.state ?? "",
      rent: property.rent ? String(property.rent) : "",
      agentFeePercent: String(property.agentFeePercent ?? 0),
      numberOfRooms: property.numberOfRooms != null ? String(property.numberOfRooms) : "",
      capacity: property.capacity ? String(property.capacity) : "1",
    });

    const savedArea = FUTMINNA_AREAS.find((area) => area.id === property.campusArea);
    setSelectedArea(savedArea?.id ?? "");
    setSelectedCampus(
      CAMPUSES.find((campus) => campus.group === savedArea?.campusGroup)?.name ?? "",
    );

    if (property.amenities) {
      setSelectedAmenities(
        property.amenities.map((a: any) =>
          String(typeof a === "string" ? a : a.id),
        ),
      );
    }

    const sourceImages =
      Array.isArray((property as any).images) &&
      (property as any).images.length > 0
        ? (property as any).images
        : (property as any).primaryImage
          ? [(property as any).primaryImage]
          : [];

    setSelectedImages(
      sourceImages.map((image: any, index: number) => ({
        id: `${image.id ?? index}`,
        uri: image.url ?? image.secure_url ?? image.path ?? "",
        isPrimary: Boolean(image.isPrimary) || index === 0,
        isLocal: false,
        isUploading: false,
        progress: 0,
      })),
    );
  }

  const handleChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const selectedBuilding = buildings.find((building) => building.id === formData.buildingId);
  const isMovingBuilding = Boolean(selectedBuilding && selectedBuilding.id !== property?.buildingId);

  const selectBuilding = (building: LodgeBuildingSummary | null) => {
    setFormData((current) => ({
      ...current,
      buildingId: building?.id ?? "",
      buildingName: building?.name ?? "",
      createBuilding: false,
      address: building ? building.address ?? "" : current.address,
      city: building?.city ?? current.city,
      state: building ? building.state ?? "" : current.state,
    }));
    if (building) {
      const parentArea = FUTMINNA_AREAS.find((area) => area.id === building.campusArea);
      setSelectedArea(parentArea?.id ?? "");
      if (parentArea) {
        setSelectedCampus(CAMPUSES.find((campus) => campus.group === parentArea.campusGroup)?.name ?? "");
      }
    }
  };

  const handleNumberChange = (field: keyof typeof formData, value: string) => {
    const digits = value.replace(/[^\d]/g, "");
    setFormData((prev) => ({ ...prev, [field]: digits }));
  };

  const formatNumberInput = (value: string) => {
    const digits = value.replace(/[^\d]/g, "");
    if (!digits) return "";
    return Number(digits).toLocaleString("en-NG");
  };

  const toggleAmenity = (amenityId: string) => {
    Haptics.selectionAsync().catch(() => {});
    setSelectedAmenities((prev) =>
      prev.includes(amenityId)
        ? prev.filter((id) => id !== amenityId)
        : [...prev, amenityId],
    );
  };

  const handleCampusSelect = (campus: (typeof CAMPUSES)[0]) => {
    Haptics.selectionAsync().catch(() => {});
    setSelectedCampus(campus.name);
    setSelectedArea("");
    if (campus.city) {
      setFormData((prev) => ({
        ...prev,
        city: campus.city,
        state: campus.state,
      }));
    }
  };

  const appendSuggestion = (text: string) => {
    Haptics.selectionAsync().catch(() => {});
    setFormData((prev) => {
      const current = prev.description.trim();
      const bullet = `• ${text}`;
      if (!current) return { ...prev, description: bullet };
      if (current.includes(text)) return prev;
      return { ...prev, description: `${current}\n${bullet}` };
    });
  };

  const handleIncrement = (field: "capacity") => {
    Haptics.selectionAsync().catch(() => {});
    setFormData((prev) => ({
      ...prev,
      [field]: String(Math.max(1, (parseInt(prev[field], 10) || 1) + 1)),
    }));
  };

  const handleDecrement = (field: "capacity") => {
    Haptics.selectionAsync().catch(() => {});
    setFormData((prev) => ({
      ...prev,
      [field]: String(Math.max(1, (parseInt(prev[field], 10) || 1) - 1)),
    }));
  };

  const addImages = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Permission Required",
        "Please grant photo library access to add property photos.",
      );
      return;
    }

    setIsPreparingImages(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.85,
        allowsEditing: false,
        allowsMultipleSelection: true,
        selectionLimit: 10,
      });

      if (!result.canceled && result.assets?.length) {
        const compressedAssets = await Promise.all(
          result.assets.map(async (asset, index) => {
            try {
              const resized = await manipulateAsync(
                asset.uri,
                [{ resize: { width: IMAGE_MAX_WIDTH } }],
                { compress: IMAGE_COMPRESS, format: SaveFormat.JPEG },
              );
              return {
                id: `${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}`,
                uri: resized.uri,
                isPrimary: selectedImages.length === 0 && index === 0,
                isLocal: true,
                isUploading: false,
                progress: 0,
              } satisfies PropertyImageItem;
            } catch {
              return {
                id: `${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}`,
                uri: asset.uri,
                isPrimary: selectedImages.length === 0 && index === 0,
                isLocal: true,
                isUploading: false,
                progress: 0,
              } satisfies PropertyImageItem;
            }
          }),
        );

        setSelectedImages((prev) => [...prev, ...compressedAssets]);
      }
    } finally {
      setIsPreparingImages(false);
    }
  };

  const removeImage = (imageId: string) => {
    Haptics.selectionAsync().catch(() => {});
    setSelectedImages((prev) => {
      const filtered = prev.filter((img) => img.id !== imageId);
      if (!filtered.some((img) => img.isPrimary) && filtered[0]) {
        filtered[0] = { ...filtered[0], isPrimary: true };
      }
      return filtered;
    });
  };

  const setPrimaryImage = (imageId: string) => {
    Haptics.selectionAsync().catch(() => {});
    setSelectedImages((prev) =>
      prev.map((img) => ({
        ...img,
        isPrimary: img.id === imageId,
      })),
    );
  };

  const validateForm = () => {
    if (!formData.title.trim()) {
      Alert.alert("Missing Title", "Please enter a property title.");
      setCurrentStep(1);
      return false;
    }
    if (!formData.description.trim()) {
      Alert.alert("Missing Description", "Please enter a description for students.");
      setCurrentStep(1);
      return false;
    }
    if (!formData.category) {
      Alert.alert("Missing Unit Type", "Please choose the accommodation unit type.");
      setCurrentStep(1);
      return false;
    }
    if (!selectedArea) {
      Alert.alert("Missing Campus Area", "Please choose the confirmed FUTMINNA area for this unit.");
      setCurrentStep(2);
      return false;
    }
    if (!formData.address.trim()) {
      Alert.alert("Missing Address", "Please provide the street address or lodge landmark.");
      setCurrentStep(2);
      return false;
    }
    if (!formData.city.trim() || !formData.state.trim()) {
      Alert.alert("Missing City / State", "Please provide the city and state.");
      setCurrentStep(2);
      return false;
    }
    if (!formData.rent.trim()) {
      Alert.alert("Missing Rent", "Please enter the annual rent amount.");
      setCurrentStep(3);
      return false;
    }
    const agentFeePercent = Number(formData.agentFeePercent || 0);
    if (!Number.isFinite(agentFeePercent) || agentFeePercent < 0 || agentFeePercent > 10) {
      Alert.alert("Invalid agent fee", "Set the agent fee between 0% and 10% of rent.");
      setCurrentStep(3);
      return false;
    }
    return true;
  };

  const handleSubmit = async () => {
    if (!propertyId || !validateForm()) return;

    try {
      setIsUploadingAnyImage(true);

      const uploadedImages = await Promise.all(
        selectedImages.map(async (image, index) => {
          if (!image.isLocal) {
            return {
              url: image.uri,
              isPrimary: image.isPrimary || index === 0,
            };
          }

          const uploadResult = await CloudinaryService.uploadFromUriWithProgress(
            image.uri,
            undefined,
            (progress) => {
              setSelectedImages((prev) =>
                prev.map((item) =>
                  item.id === image.id
                    ? { ...item, isUploading: true, progress }
                    : item,
                ),
              );
            },
          );

          return {
            url: uploadResult,
            isPrimary: image.isPrimary || index === 0,
          };
        }),
      );

      await updateProperty({
        id: propertyId,
        ...(formData.buildingId ? { buildingId: formData.buildingId } : {}),
        ...(formData.buildingId || formData.createBuilding ? { buildingName: formData.buildingName.trim() } : {}),
        ...(formData.createBuilding ? { createBuilding: true } : {}),
        title: formData.title.trim(),
        unitLabel: formData.unitLabel.trim() || undefined,
        description: formData.description.trim(),
        category: formData.category,
        university: "FUTMINNA",
        area: selectedArea,
        address: formData.address.trim(),
        city: formData.city.trim(),
        state: formData.state.trim(),
        rent: Number(formData.rent),
        agentFeePercent: Number(formData.agentFeePercent || 0),
        ...(formData.numberOfRooms.trim()
          ? { numberOfRooms: Number(formData.numberOfRooms) }
          : {}),
        capacity: Number(formData.capacity) || 1,
        amenities: selectedAmenities,
        images: uploadedImages,
      }).unwrap();

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      Alert.alert("Property Updated", "Your changes have been saved successfully.", [
        { text: "Done", onPress: () => router.back() },
      ]);
    } catch (err: any) {
      Alert.alert(
        "Update Failed",
        err?.data?.message || err?.message || "Failed to update property.",
      );
    } finally {
      setIsUploadingAnyImage(false);
    }
  };

  const handleStepJump = (stepId: number) => {
    Haptics.selectionAsync().catch(() => {});
    setCurrentStep(stepId);
  };

  if (propertyId && isPropertyLoading && !property) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: theme.background }]}
      >
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text
            style={[
              styles.loadingText,
              { color: theme.textSecondary },
            ]}
          >
            Loading property details...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const parsedRent = Number(formData.rent) || 0;
  const parsedAgentFeePercent = Math.min(10, Math.max(0, Number(formData.agentFeePercent) || 0));
  const parsedAgentFee = Math.round(parsedRent * parsedAgentFeePercent) / 100;
  const protectionFee = Math.round(parsedRent * 3) / 100;
  const totalCost = parsedRent + parsedAgentFee + protectionFee;

  return (
    <SafeAreaView
      style={[
        styles.container,
        { backgroundColor: theme.background },
      ]}
      edges={["top"]}
    >
      <KeyboardAvoidingView
        style={styles.keyboardAvoiding}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {/* Top Header Bar */}
        <View
          style={[
            styles.headerBar,
            { borderBottomColor: theme.border },
          ]}
        >
          <View style={styles.headerLeft}>
            <TouchableOpacity
              style={[
                styles.backCircleBtn,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                },
              ]}
              onPress={() => router.back()}
              activeOpacity={0.7}
            >
              <MaterialIcons
                name="arrow-back"
                size={20}
                color={theme.text}
              />
            </TouchableOpacity>

            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text
                style={[
                  styles.headerTitle,
                  { color: theme.text },
                ]}
                numberOfLines={1}
              >
                Edit unit
              </Text>
              <Text
                style={[
                  styles.headerSubtitle,
                  { color: theme.textSecondary },
                ]}
                numberOfLines={1}
              >
                {formData.title || "Editing unit details"}
              </Text>
            </View>
          </View>

          <View style={[styles.headerStepPill, { backgroundColor: theme.accentLight }]}>
            <Text style={[styles.headerStepPillText, { color: theme.accent }]}>
              EDITING
            </Text>
          </View>
        </View>

        {/* Compact, tappable step navigation */}
        <View
          style={[
            styles.stepTabsWrapper,
            { backgroundColor: theme.surface, borderBottomColor: theme.border },
          ]}
        >
          <View style={styles.stepProgressHeading}>
            <View>
              <Text style={[styles.stepProgressEyebrow, { color: theme.accent }]}>
                STEP {String(currentStep).padStart(2, "0")} OF {String(STEPS.length).padStart(2, "0")}
              </Text>
              <Text style={[styles.stepProgressTitle, { color: theme.text }]}>
                {STEPS[currentStep - 1].title}
              </Text>
            </View>
            <Text style={[styles.stepProgressPercent, { color: theme.textSecondary }]}>
              {Math.round((currentStep / STEPS.length) * 100)}%
            </Text>
          </View>
          <View style={[styles.progressTrack, { backgroundColor: theme.surfaceVariant }]}>
            <View
              style={[
                styles.progressFill,
                {
                  backgroundColor: theme.accent,
                  width: `${(currentStep / STEPS.length) * 100}%`,
                },
              ]}
            />
          </View>
          <View style={styles.stepMarkersRow}>
            {STEPS.map((step) => {
              const isCompleted = currentStep > step.id;
              const isSelected = currentStep === step.id;
              return (
                <TouchableOpacity
                  key={step.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Go to step ${step.id}: ${step.title}`}
                  accessibilityState={{ selected: isSelected }}
                  style={styles.stepMarkerButton}
                  onPress={() => handleStepJump(step.id)}
                  activeOpacity={0.8}
                >
                  <View
                    style={[
                      styles.stepMarker,
                      {
                        backgroundColor:
                          isSelected || isCompleted ? theme.accent : theme.surfaceVariant,
                        borderColor:
                          isSelected || isCompleted ? theme.accent : theme.border,
                      },
                    ]}
                  >
                    {isCompleted ? (
                      <MaterialIcons name="check" size={13} color={theme.buttonText} />
                    ) : (
                      <Text
                        style={[
                          styles.stepMarkerText,
                          { color: isSelected ? theme.buttonText : theme.textSecondary },
                        ]}
                      >
                        {step.id}
                      </Text>
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Form Content Area */}
        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: insets.bottom + 100 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* STEP 1: OVERVIEW & CATEGORY */}
          {currentStep === 1 && (
            <View>
              {/* Category Selector Card */}
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                  },
                  shadows.subtle,
                ]}
              >
                <Text
                  style={[
                    styles.sectionHeaderLabel,
                    { color: theme.text },
                  ]}
                >
                  Bookable Unit Type *
                </Text>
                <Text
                  style={[
                    styles.sectionSubLabel,
                    { color: theme.textSecondary },
                  ]}
                >
                  This listing represents one room or flat that a student can book.
                </Text>

                <View style={styles.categoryGrid}>
                  {CATEGORIES.map((cat) => {
                    const isSelected = formData.category === cat.key;
                    return (
                      <TouchableOpacity
                        key={cat.key}
                        style={[
                          styles.categoryCard,
                          {
                            backgroundColor: isSelected
                              ? theme.accentLight
                              : theme.surfaceMuted,
                            borderColor: isSelected
                              ? theme.accent
                              : theme.border,
                          },
                        ]}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          handleChange("category", cat.key);
                        }}
                        activeOpacity={0.8}
                      >
                        <MaterialIcons
                          name={cat.icon as any}
                          size={24}
                          color={
                            isSelected
                              ? theme.accent
                              : theme.textSecondary
                          }
                        />
                        <View style={styles.categoryCopy}>
                          <Text
                            style={[
                              styles.categoryLabel,
                              {
                                color: isSelected ? theme.text : theme.textSecondary,
                                fontFamily: isSelected
                                  ? typography.fonts.bold
                                  : typography.fonts.medium,
                              },
                            ]}
                            numberOfLines={1}
                          >
                            {cat.label}
                          </Text>
                          {cat.detail ? (
                            <Text
                              style={[styles.categoryDetail, { color: theme.textSecondary }]}
                              numberOfLines={1}
                            >
                              {cat.detail}
                            </Text>
                          ) : null}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Title & Description Card */}
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                  },
                  shadows.subtle,
                ]}
              >
                {/* Title Input */}
                <View style={styles.formGroup}>
                  <View style={styles.labelCountRow}>
                    <Text
                      style={[
                        styles.inputLabel,
                        { color: theme.text },
                      ]}
                    >
                      Property Title *
                    </Text>
                    <Text
                      style={[
                        styles.counterText,
                        { color: theme.textSecondary },
                      ]}
                    >
                      {formData.title.length}/80
                    </Text>
                  </View>
                  <TextInput
                    style={[
                      styles.textInput,
                      {
                        backgroundColor: theme.surfaceMuted,
                        borderColor: theme.border,
                        color: theme.text,
                      },
                    ]}
                    placeholder="e.g. Furnished self-contained apartment"
                    placeholderTextColor={theme.textTertiary}
                    value={formData.title}
                    onChangeText={(text) => handleChange("title", text)}
                    maxLength={80}
                  />

                  {/* Quick Title Suggestions */}
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.suggestionRow}
                  >
                    {QUICK_TITLE_SUGGESTIONS.map((sug) => (
                      <TouchableOpacity
                        key={sug}
                        style={[
                          styles.suggestionChip,
                          {
                            backgroundColor: theme.accentLight,
                            borderColor: theme.border,
                          },
                        ]}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          handleChange("title", sug);
                        }}
                      >
                        <Text
                          style={[
                            styles.suggestionChipText,
                            { color: theme.primary },
                          ]}
                        >
                          + {sug}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>

                {/* Description Input */}
                <View style={[styles.formGroup, { marginBottom: 0 }]}>
                  <View style={styles.labelCountRow}>
                    <Text
                      style={[
                        styles.inputLabel,
                        { color: theme.text },
                      ]}
                    >
                      Detailed Description *
                    </Text>
                    <Text
                      style={[
                        styles.counterText,
                        { color: theme.textSecondary },
                      ]}
                    >
                      {formData.description.length}/800
                    </Text>
                  </View>
                  <TextInput
                    style={[
                      styles.textInput,
                      styles.textArea,
                      {
                        backgroundColor: theme.surfaceMuted,
                        borderColor: theme.border,
                        color: theme.text,
                      },
                    ]}
                    placeholder="Describe room layout, water/light reliability, security, and hostel environment..."
                    placeholderTextColor={theme.textTertiary}
                    value={formData.description}
                    onChangeText={(text) => handleChange("description", text)}
                    multiline
                    numberOfLines={6}
                    textAlignVertical="top"
                    maxLength={800}
                  />

                  {/* Quick Feature Bullet Points */}
                  <Text
                    style={[
                      styles.bulletHelperText,
                      { color: theme.textSecondary },
                    ]}
                  >
                    Tap to add confirmed unit features:
                  </Text>
                  <View style={styles.rulesChipsGrid}>
                    {QUICK_RULE_SUGGESTIONS.map((rule) => (
                      <TouchableOpacity
                        key={rule}
                        style={[
                          styles.rulePill,
                          {
                            backgroundColor: theme.accentLight,
                            borderColor: theme.border,
                          },
                        ]}
                        onPress={() => appendSuggestion(rule)}
                      >
                        <MaterialIcons
                          name="add"
                          size={14}
                          color={theme.primary}
                        />
                        <Text
                          style={[
                            styles.rulePillText,
                            { color: theme.primary },
                          ]}
                        >
                          {rule}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </View>
            </View>
          )}

          {/* STEP 2: LOCATION & CAMPUS */}
          {currentStep === 2 && (
            <View>
              <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }, shadows.subtle]}>
                <Text style={[styles.sectionHeaderLabel, { color: theme.text }]}>Parent building</Text>
                <Text style={[styles.sectionSubLabel, { color: theme.textSecondary }]}>Choose the building that contains this rentable unit. A unit remains independently bookable.</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.campusChipsContainer}>
                  {buildings.map((building) => {
                    const active = building.id === formData.buildingId;
                    const areaName = FUTMINNA_AREAS.find((area) => area.id === building.campusArea)?.name;
                    return (
                      <TouchableOpacity
                        key={building.id}
                        style={[styles.campusChip, { backgroundColor: active ? theme.accent : theme.surfaceVariant, borderColor: active ? theme.accent : theme.border }]}
                        onPress={() => selectBuilding(building)}
                        activeOpacity={0.75}
                      >
                        <Text style={[styles.campusChipText, { color: active ? theme.buttonText : theme.textSecondary, fontFamily: active ? typography.fonts.bold : typography.fonts.medium }]}>
                          {[building.name || building.address || "Building", areaName, `${building.unitCount ?? 0} units`].filter(Boolean).join(" · ")}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
                {selectedBuilding ? (
                  <>
                    <Text style={[styles.sectionSubLabel, { color: theme.textSecondary, marginTop: 6 }]}>This unit shares the selected building’s address and campus area.</Text>
                    <View style={[styles.formGroup, { marginTop: 12 }]}>
                      <Text style={[styles.inputLabel, { color: theme.text }]}>Building name (optional)</Text>
                      <TextInput
                        style={[styles.textInput, { backgroundColor: theme.surfaceMuted, borderColor: theme.border, color: theme.text }]}
                        placeholder="e.g. Royal Emerald Lodge"
                        placeholderTextColor={theme.textTertiary}
                        value={formData.buildingName}
                        onChangeText={(text) => handleChange("buildingName", text)}
                      />
                    </View>
                  </>
                ) : (
                  <View style={{ marginTop: 8, gap: 10 }}>
                    <Text style={[styles.sectionSubLabel, { color: theme.textSecondary }]}>This listing is currently ungrouped. You can attach it to a building above or make its current address the parent building.</Text>
                    <TouchableOpacity
                      onPress={() => setFormData((current) => ({ ...current, createBuilding: !current.createBuilding, buildingName: current.createBuilding ? "" : current.buildingName }))}
                      activeOpacity={0.75}
                      style={[styles.campusChip, { alignSelf: "flex-start", backgroundColor: formData.createBuilding ? theme.accent : theme.surfaceVariant, borderColor: formData.createBuilding ? theme.accent : theme.border }]}
                    >
                      <Text style={[styles.campusChipText, { color: formData.createBuilding ? theme.buttonText : theme.textSecondary, fontFamily: typography.fonts.medium }]}>
                        {formData.createBuilding ? "✓ Create parent from this listing" : "+ Create parent from this listing"}
                      </Text>
                    </TouchableOpacity>
                    {formData.createBuilding && (
                      <View style={styles.formGroup}>
                        <Text style={[styles.inputLabel, { color: theme.text }]}>Building name (optional)</Text>
                        <TextInput
                          style={[styles.textInput, { backgroundColor: theme.surfaceMuted, borderColor: theme.border, color: theme.text }]}
                          placeholder="e.g. Royal Emerald Lodge"
                          placeholderTextColor={theme.textTertiary}
                          value={formData.buildingName}
                          onChangeText={(text) => handleChange("buildingName", text)}
                        />
                      </View>
                    )}
                  </View>
                )}
              </View>

              {/* Target Campus Card */}
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                  },
                  shadows.subtle,
                ]}
              >
                <Text
                  style={[
                    styles.sectionHeaderLabel,
                    { color: theme.text },
                  ]}
                >
                  FUTMINNA Campus *
                </Text>
                <Text
                  style={[
                    styles.sectionSubLabel,
                    { color: theme.textSecondary },
                  ]}
                >
                  Choose the campus where this unit is located
                </Text>

                <View style={styles.campusChipsContainer}>
                  {CAMPUSES.map((c) => {
                    const isSelected = selectedCampus === c.name;
                    return (
                      <TouchableOpacity
                        key={c.name}
                        style={[
                          styles.campusChip,
                          {
                            backgroundColor: isSelected
                              ? theme.accent
                              : theme.surfaceVariant,
                            borderColor: isSelected
                              ? theme.accent
                              : theme.border,
                          },
                        ]}
                        onPress={() => handleCampusSelect(c)}
                        disabled={Boolean(isMovingBuilding && selectedBuilding?.campusArea)}
                      >
                        <Text
                          style={[
                            styles.campusChipText,
                            {
                              color: isSelected
                                ? theme.buttonText
                                : theme.textSecondary,
                              fontFamily: isSelected
                                ? typography.fonts.bold
                                : typography.fonts.medium,
                            },
                          ]}
                        >
                          {c.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

                <Text
                  style={[styles.sectionHeaderLabel, { color: theme.text, marginTop: 18 }]}
                >
                  Area around campus *
                </Text>
                <Text
                  style={[styles.sectionSubLabel, { color: theme.textSecondary }]}
                >
                  Choose one of the confirmed FUTMINNA areas
                </Text>
                <View style={[styles.campusChipsContainer, { marginBottom: 12 }]}>
                  {FUTMINNA_AREAS.filter((area) => area.campusGroup === CAMPUSES.find((campus) => campus.name === selectedCampus)?.group).map((area) => {
                    const isSelected = selectedArea === area.id;
                    return (
                      <TouchableOpacity
                        key={area.id}
                        style={[
                          styles.campusChip,
                          {
                            backgroundColor: isSelected ? theme.accent : theme.surfaceVariant,
                            borderColor: isSelected ? theme.accent : theme.border,
                          },
                        ]}
                        onPress={() => setSelectedArea(area.id)}
                        disabled={Boolean(isMovingBuilding && selectedBuilding?.campusArea)}
                        activeOpacity={0.75}
                      >
                        <Text
                          style={[
                            styles.campusChipText,
                            {
                              color: isSelected ? theme.buttonText : theme.textSecondary,
                              fontFamily: isSelected ? typography.fonts.bold : typography.fonts.medium,
                            },
                          ]}
                        >
                          {area.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Physical Address Card */}
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                  },
                  shadows.subtle,
                ]}
              >
                <View style={styles.formGroup}>
                  <Text
                    style={[
                      styles.inputLabel,
                      { color: theme.text },
                    ]}
                  >
                  Building Street Address *
                  </Text>
                  <TextInput
                    style={[
                      styles.textInput,
                      {
                        backgroundColor: theme.surfaceMuted,
                        borderColor: theme.border,
                        color: theme.text,
                      },
                    ]}
                    placeholder="Street or compound address"
                    placeholderTextColor={theme.textTertiary}
                    value={formData.address}
                    onChangeText={(text) => handleChange("address", text)}
                    editable={!(isMovingBuilding && selectedBuilding?.address)}
                  />
                </View>

                <View style={styles.formGroup}>
                  <Text style={[styles.inputLabel, { color: theme.text }]}>Unit label (optional)</Text>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: theme.surfaceMuted, borderColor: theme.border, color: theme.text }]}
                    placeholder="e.g. Room 4 or Flat B"
                    placeholderTextColor={theme.textTertiary}
                    value={formData.unitLabel}
                    onChangeText={(text) => handleChange("unitLabel", text)}
                  />
                </View>

                {/* City & State Row */}
                <View style={styles.twoColumnRow}>
                  <View style={[styles.formGroup, { flex: 1 }]}>
                    <Text
                      style={[
                        styles.inputLabel,
                        { color: theme.text },
                      ]}
                    >
                      City *
                    </Text>
                    <TextInput
                      style={[
                        styles.textInput,
                        {
                          backgroundColor: theme.surfaceMuted,
                          borderColor: theme.border,
                          color: theme.text,
                        },
                      ]}
                      placeholder="e.g. Minna"
                      placeholderTextColor={theme.textTertiary}
                      value={formData.city}
                      onChangeText={(text) => handleChange("city", text)}
                      editable={!isMovingBuilding}
                    />
                  </View>

                  <View style={[styles.formGroup, { flex: 1 }]}>
                    <Text
                      style={[
                        styles.inputLabel,
                        { color: theme.text },
                      ]}
                    >
                      State *
                    </Text>
                    <TextInput
                      style={[
                        styles.textInput,
                        {
                          backgroundColor: theme.surfaceMuted,
                          borderColor: theme.border,
                          color: theme.text,
                        },
                      ]}
                      placeholder="e.g. Niger"
                      placeholderTextColor={theme.textTertiary}
                      value={formData.state}
                      onChangeText={(text) => handleChange("state", text)}
                      editable={!isMovingBuilding}
                    />
                  </View>
                </View>

              </View>
            </View>
          )}

          {/* STEP 3: PRICING & CAPACITY */}
          {currentStep === 3 && (
            <View>
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                  },
                  shadows.subtle,
                ]}
              >
                {/* Annual Rent Input */}
                <View style={styles.formGroup}>
                  <Text
                    style={[
                      styles.inputLabel,
                      { color: theme.text },
                    ]}
                  >
                    Annual rent (₦) *
                  </Text>
                  <View
                    style={[
                      styles.currencyInputContainer,
                      {
                        backgroundColor: theme.surfaceMuted,
                        borderColor: theme.border,
                      },
                    ]}
                  >
                    <View style={styles.currencyPrefix}>
                      <Text
                        style={[
                          styles.currencySymbol,
                          { color: theme.primary },
                        ]}
                      >
                        ₦
                      </Text>
                    </View>
                    <TextInput
                      style={[
                        styles.currencyTextInput,
                        { color: theme.text },
                      ]}
                      placeholder="e.g. 250,000"
                      placeholderTextColor={theme.textTertiary}
                      value={formatNumberInput(formData.rent)}
                      onChangeText={(text) => handleNumberChange("rent", text)}
                      keyboardType="numeric"
                    />
                  </View>
                  <Text
                    style={[
                      styles.fieldExplainer,
                      { color: theme.textSecondary },
                    ]}
                  >
                    Kampus tracks payment and inspection before processing a payout.
                  </Text>
                </View>

                {/* Agent fee */}
                <View style={styles.formGroup}>
                  <Text
                    style={[
                      styles.inputLabel,
                      { color: theme.text },
                    ]}
                  >
                    Your agent fee (%)
                  </Text>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: theme.surfaceMuted, borderColor: theme.border, color: theme.text }]}
                    placeholder="0"
                    placeholderTextColor={theme.textTertiary}
                    value={formData.agentFeePercent}
                    onChangeText={(text) => handleNumberChange("agentFeePercent", text.replace(/[^0-9.]/g, ""))}
                    keyboardType="decimal-pad"
                    maxLength={4}
                  />
                  <Text style={[styles.fieldExplainer, { color: theme.textSecondary }]}>
                    Optional, capped at 10% of rent. Students see this fee before booking.
                  </Text>
                </View>

                {/* Steppers: Rooms & Capacity */}
                <View style={styles.steppersRow}>
                  {/* Number of Rooms */}
                  <View style={styles.stepperBox}>
                    <Text
                      style={[
                        styles.inputLabel,
                        { color: theme.text },
                      ]}
                    >
                      Number of rooms in this unit
                    </Text>
                    <TextInput
                      style={[
                        styles.textInput,
                        {
                          backgroundColor: theme.surfaceMuted,
                          borderColor: theme.border,
                          color: theme.text,
                        },
                      ]}
                      value={formData.numberOfRooms}
                      onChangeText={(text) => handleNumberChange("numberOfRooms", text)}
                      keyboardType="numeric"
                      placeholder="Total rooms in this unit"
                      placeholderTextColor={theme.textTertiary}
                    />
                  </View>

                  {/* Student Capacity */}
                  <View style={styles.stepperBox}>
                    <Text
                      style={[
                        styles.inputLabel,
                        { color: theme.text },
                      ]}
                    >
                      Student Capacity *
                    </Text>
                    <View style={styles.stepperControl}>
                      <TouchableOpacity
                        style={[
                          styles.stepperBtn,
                          { backgroundColor: theme.surfaceVariant },
                        ]}
                        onPress={() => handleDecrement("capacity")}
                      >
                        <MaterialIcons
                          name="remove"
                          size={18}
                          color={theme.text}
                        />
                      </TouchableOpacity>
                      <Text
                        style={[
                          styles.stepperValueText,
                          { color: theme.text },
                        ]}
                      >
                        {formData.capacity}
                      </Text>
                      <TouchableOpacity
                        style={[
                          styles.stepperBtn,
                          { backgroundColor: theme.surfaceVariant },
                        ]}
                        onPress={() => handleIncrement("capacity")}
                      >
                        <MaterialIcons
                          name="add"
                          size={18}
                          color={theme.text}
                        />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>

                {/* Calculation Summary Card */}
                <View
                  style={[
                    styles.payoutSummaryBox,
                    {
                      backgroundColor: theme.surfaceVariant,
                      borderColor: theme.border,
                    },
                  ]}
                >
                  <View style={styles.summaryItemRow}>
                    <Text
                      style={[
                        styles.summaryItemLabel,
                        { color: theme.textSecondary },
                      ]}
                    >
                      Annual rent:
                    </Text>
                    <Text
                      style={[
                        styles.summaryItemValue,
                        { color: theme.text },
                      ]}
                    >
                      {formatCurrency(parsedRent)}
                    </Text>
                  </View>

                  {parsedAgentFee > 0 && (
                    <View style={styles.summaryItemRow}>
                      <Text
                        style={[
                          styles.summaryItemLabel,
                          { color: theme.textSecondary },
                        ]}
                      >
                        Agent fee ({parsedAgentFeePercent}%):
                      </Text>
                      <Text
                        style={[
                          styles.summaryItemValue,
                          { color: theme.text },
                        ]}
                      >
                        {formatCurrency(parsedAgentFee)}
                      </Text>
                    </View>
                  )}

                  <View style={styles.summaryItemRow}>
                    <Text style={[styles.summaryItemLabel, { color: theme.textSecondary }]}>Kampus protection fee (3%):</Text>
                    <Text style={[styles.summaryItemValue, { color: theme.text }]}>{formatCurrency(protectionFee)}</Text>
                  </View>

                  <View
                    style={[
                      styles.summaryDivider,
                      { backgroundColor: theme.border },
                    ]}
                  />

                  <View style={styles.summaryItemRow}>
                    <Text
                      style={[
                        styles.summaryTotalLabel,
                        { color: theme.text },
                      ]}
                    >
                      Total due at checkout:
                    </Text>
                    <Text
                      style={[
                        styles.summaryTotalValue,
                        { color: theme.text },
                      ]}
                    >
                      {formatCurrency(totalCost)}
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          )}

          {/* STEP 4: AMENITIES */}
          {currentStep === 4 && (
            <View>
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                  },
                  shadows.subtle,
                ]}
              >
                <View style={styles.amenityHeaderRow}>
                  <View>
                    <Text
                      style={[
                        styles.sectionHeaderLabel,
                        { color: theme.text },
                      ]}
                    >
                      Lodge Amenities
                    </Text>
                    <Text
                      style={[
                        styles.sectionSubLabel,
                        { color: theme.textSecondary },
                      ]}
                    >
                      Highlight verified features student tenants enjoy
                    </Text>
                  </View>

                  <View style={[styles.countBadgePill, { backgroundColor: theme.accentLight }]}>
                    <Text style={[styles.countBadgePillText, { color: theme.accentText }]}>
                      {selectedAmenities.length} Selected
                    </Text>
                  </View>
                </View>

                {isAmenitiesLoading ? (
                  <View style={styles.amenitiesLoader}>
                    <ActivityIndicator size="small" color={theme.primary} />
                    <Text
                      style={{
                        color: theme.textSecondary,
                        marginLeft: 8,
                      }}
                    >
                      Loading available amenities...
                    </Text>
                  </View>
                ) : (
                  <View style={styles.amenityPillsGrid}>
                    {amenities.map((amenity) => {
                      const amenityIdStr = String(amenity.id);
                      const isSelected = selectedAmenities.includes(amenityIdStr);
                      return (
                        <TouchableOpacity
                          key={amenityIdStr}
                          style={[
                            styles.amenityTile,
                            {
                              backgroundColor: isSelected
                                ? theme.accentLight
                              : theme.surfaceMuted,
                              borderColor: isSelected
                                ? theme.primary
                                : theme.border,
                            },
                          ]}
                          onPress={() => toggleAmenity(amenityIdStr)}
                          activeOpacity={0.8}
                        >
                          <MaterialIcons
                            name={
                              isSelected ? "check-circle" : "radio-button-unchecked"
                            }
                            size={18}
                            color={
                              isSelected ? theme.primary : theme.textTertiary
                            }
                          />
                          <Text
                            style={[
                              styles.amenityTileText,
                              {
                                color: isSelected
                                  ? theme.primary
                                  : theme.textSecondary,
                                fontFamily: isSelected
                                  ? typography.fonts.bold
                                  : typography.fonts.regular,
                              },
                            ]}
                          >
                            {amenity.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </View>
            </View>
          )}

          {/* STEP 5: PHOTOS */}
          {currentStep === 5 && (
            <View>
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                  },
                  shadows.subtle,
                ]}
              >
                <View style={styles.photoHeaderRow}>
                  <View style={styles.photoHeaderCopy}>
                    <Text
                      style={[
                        styles.sectionHeaderLabel,
                        { color: theme.text },
                      ]}
                    >
                      Property Photos ({selectedImages.length})
                    </Text>
                    <Text
                      style={[
                        styles.sectionSubLabel,
                        { color: theme.textSecondary, marginBottom: 0 },
                      ]}
                    >
                      The primary photo is showcased on student search results
                    </Text>
                  </View>

                  <TouchableOpacity
                    style={[
                      styles.addPhotosBtn,
                      { backgroundColor: theme.button },
                    ]}
                    onPress={addImages}
                    disabled={isPreparingImages}
                  >
                    <MaterialIcons
                      name="add-photo-alternate"
                      size={18}
                      color={theme.buttonText}
                    />
                    <Text style={[styles.addPhotosBtnText, { color: theme.buttonText }]}>Add photos</Text>
                  </TouchableOpacity>
                </View>

                {isPreparingImages && (
                  <View style={styles.photoPreparingBox}>
                    <ActivityIndicator size="small" color={theme.primary} />
                    <Text
                      style={{
                        color: theme.textSecondary,
                        marginLeft: 8,
                      }}
                    >
                      Optimizing selected photos...
                    </Text>
                  </View>
                )}

                {/* Photo Grid */}
                {selectedImages.length === 0 ? (
                  <TouchableOpacity
                    style={[
                      styles.emptyPhotosDashed,
                      { borderColor: theme.border },
                    ]}
                    onPress={addImages}
                  >
                    <MaterialIcons
                      name="cloud-upload"
                      size={36}
                      color={theme.primary}
                    />
                    <Text
                      style={[
                        styles.emptyPhotosTitle,
                        { color: theme.text },
                      ]}
                    >
                      Upload Property Images
                    </Text>
                    <Text
                      style={[
                        styles.emptyPhotosSubtitle,
                        { color: theme.textSecondary },
                      ]}
                    >
                      Tap here to choose exterior, interior & room photos
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.photoGrid}>
                    {selectedImages.map((img, idx) => (
                      <View
                        key={img.id}
                        style={[
                          styles.photoCard,
                          {
                            borderColor: img.isPrimary
                            ? theme.gold
                              : theme.border,
                          },
                        ]}
                      >
                        <Image
                          source={{ uri: img.uri }}
                          style={styles.photoImage}
                          contentFit="cover"
                        />

                        {/* Top Action Pills */}
                        <View style={styles.photoTopRow}>
                          {img.isPrimary ? (
                            <View style={[styles.primaryCoverBadge, { backgroundColor: theme.gold }]}>
                              <MaterialIcons
                                name="star"
                                size={12}
                                color="#FFFFFF"
                              />
                              <Text style={styles.primaryCoverText}>
                                Cover Photo
                              </Text>
                            </View>
                          ) : (
                            <TouchableOpacity
                              style={styles.setCoverBtn}
                              onPress={() => setPrimaryImage(img.id)}
                            >
                              <Text style={styles.setCoverText}>Make Cover</Text>
                            </TouchableOpacity>
                          )}

                          <TouchableOpacity
                            style={styles.deletePhotoBtn}
                            onPress={() => removeImage(img.id)}
                          >
                            <MaterialIcons
                              name="delete-outline"
                              size={16}
                              color="#FFFFFF"
                            />
                          </TouchableOpacity>
                        </View>

                        {/* Upload Progress Overlay */}
                        {img.isUploading && (
                          <View style={styles.photoUploadOverlay}>
                            <ActivityIndicator size="small" color="#FFFFFF" />
                            <Text style={styles.photoUploadProgressText}>
                              {Math.round((img.progress || 0) * 100)}%
                            </Text>
                          </View>
                        )}
                      </View>
                    ))}
                  </View>
                )}
              </View>
            </View>
          )}
        </ScrollView>

        {/* Sticky Conversion Bottom Bar */}
        <View
          style={[
            styles.stickyBottomBar,
            {
              backgroundColor: theme.surface,
              borderTopColor: theme.border,
              paddingBottom: Math.max(insets.bottom, 14),
            },
            shadows.card,
          ]}
        >
          {/* Back/Discard */}
          <TouchableOpacity
            style={[
              styles.navSecondaryBtn,
              {
                backgroundColor: theme.surfaceVariant,
                borderColor: theme.border,
              },
            ]}
            onPress={() => {
              if (currentStep > 1) {
                handleStepJump(currentStep - 1);
              } else {
                router.back();
              }
            }}
          >
            <Text
              style={[
                styles.navSecondaryText,
                { color: theme.textSecondary },
              ]}
            >
              {currentStep > 1 ? "Previous" : "Discard"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.navPrimaryBtn,
              { backgroundColor: theme.button },
            ]}
            onPress={currentStep === STEPS.length ? handleSubmit : () => handleStepJump(currentStep + 1)}
            disabled={isSaving || isUploadingAnyImage}
            activeOpacity={0.85}
          >
            {isSaving || isUploadingAnyImage ? (
              <ActivityIndicator size="small" color={theme.buttonText} />
            ) : (
              <View style={styles.btnRow}>
                <Text style={[styles.navPrimaryText, { color: theme.buttonText }]}>
                  {currentStep === STEPS.length ? "Save changes" : "Continue"}
                </Text>
                <MaterialIcons
                  name={currentStep === STEPS.length ? "check" : "arrow-forward"}
                  size={18}
                  color={theme.buttonText}
                />
              </View>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardAvoiding: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    fontFamily: typography.fonts.regular,
  },

  // Top Header Bar
  headerBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    paddingRight: 10,
  },
  backCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: typography.fonts.bold,
  },
  headerSubtitle: {
    fontSize: 11,
    fontFamily: typography.fonts.regular,
    marginTop: 1,
  },
  // Section Navigation Tabs
  stepTabsWrapper: {
    borderBottomWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
  },
  headerStepPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  headerStepPillText: {
    fontSize: 9,
    letterSpacing: 1,
    fontFamily: typography.fonts.bold,
  },
  stepProgressHeading: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  stepProgressEyebrow: {
    fontSize: 9,
    lineHeight: 14,
    letterSpacing: 1.1,
    fontFamily: typography.fonts.bold,
  },
  stepProgressTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: typography.fonts.bold,
  },
  stepProgressPercent: {
    fontSize: 12,
    fontFamily: typography.fonts.semiBold,
  },
  progressTrack: {
    height: 4,
    width: "100%",
    borderRadius: 2,
    overflow: "hidden",
    marginTop: 11,
  },
  progressFill: {
    height: "100%",
    borderRadius: 2,
  },
  stepMarkersRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 9,
  },
  stepMarkerButton: {
    padding: 2,
  },
  stepMarker: {
    width: 27,
    height: 27,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  stepMarkerText: {
    fontSize: 11,
    fontFamily: typography.fonts.bold,
  },

  // Scroll Content Area
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },

  // Shared Card Styles
  card: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 18,
    marginBottom: 16,
  },
  sectionHeaderLabel: {
    fontSize: 16,
    fontFamily: typography.fonts.bold,
  },
  sectionSubLabel: {
    fontSize: 12,
    fontFamily: typography.fonts.regular,
    marginTop: 2,
    marginBottom: 14,
  },

  // Category Grid
  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  categoryCard: {
    width: "48%",
    borderRadius: radius.lg,
    borderWidth: 1.5,
    paddingVertical: 16,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  categoryLabel: {
    fontSize: 12,
    textAlign: "center",
  },
  categoryCopy: {
    alignItems: "center",
    gap: 3,
    maxWidth: "100%",
  },
  categoryDetail: {
    fontSize: 10,
    textAlign: "center",
  },

  // Form Groups & Inputs
  formGroup: {
    marginBottom: 16,
  },
  labelCountRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  inputLabel: {
    fontSize: 13,
    fontFamily: typography.fonts.semiBold,
    marginBottom: 6,
  },
  counterText: {
    fontSize: 11,
    fontFamily: typography.fonts.regular,
  },
  textInput: {
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    fontFamily: typography.fonts.regular,
  },
  textArea: {
    minHeight: 110,
    lineHeight: 20,
  },

  // Suggestions
  suggestionRow: {
    gap: 6,
    marginTop: 8,
  },
  suggestionChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  suggestionChipText: {
    fontSize: 11,
    fontFamily: typography.fonts.medium,
  },
  bulletHelperText: {
    fontSize: 11,
    fontFamily: typography.fonts.regular,
    marginTop: 8,
    marginBottom: 6,
  },
  rulesChipsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  rulePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  rulePillText: {
    fontSize: 11,
    fontFamily: typography.fonts.medium,
  },

  // Campus Selector
  campusChipsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  campusChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  campusChipText: {
    fontSize: 11,
  },
  twoColumnRow: {
    flexDirection: "row",
    gap: 12,
  },
  presetButtonsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 8,
  },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  presetChipText: {
    fontSize: 11,
    fontFamily: typography.fonts.medium,
  },

  // Pricing & Steppers
  currencyInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.md,
    borderWidth: 1,
    overflow: "hidden",
  },
  currencyPrefix: {
    paddingHorizontal: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  currencySymbol: {
    fontSize: 18,
    fontFamily: typography.fonts.bold,
  },
  currencyTextInput: {
    flex: 1,
    paddingVertical: 11,
    paddingRight: 14,
    fontSize: 16,
    fontFamily: typography.fonts.bold,
  },
  fieldExplainer: {
    fontSize: 10,
    fontFamily: typography.fonts.regular,
    marginTop: 4,
  },
  steppersRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 16,
  },
  stepperBox: {
    flex: 1,
  },
  stepperControl: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "rgba(150, 150, 150, 0.2)",
    borderRadius: radius.md,
    padding: 4,
  },
  stepperBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    justifyContent: "center",
    alignItems: "center",
  },
  stepperValueText: {
    fontSize: 16,
    fontFamily: typography.fonts.bold,
  },
  payoutSummaryBox: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 14,
    marginTop: 8,
  },
  summaryItemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  summaryItemLabel: {
    fontSize: 12,
    fontFamily: typography.fonts.regular,
  },
  summaryItemValue: {
    fontSize: 12,
    fontFamily: typography.fonts.semiBold,
  },
  summaryDivider: {
    height: 1,
    marginVertical: 8,
  },
  summaryTotalLabel: {
    fontSize: 13,
    fontFamily: typography.fonts.bold,
  },
  summaryTotalValue: {
    fontSize: 15,
    fontFamily: typography.fonts.bold,
  },

  // Amenities
  amenityHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  countBadgePill: {
    backgroundColor: "rgba(14, 77, 56, 0.12)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  countBadgePillText: {
    color: "#201B17",
    fontSize: 11,
    fontFamily: typography.fonts.bold,
  },
  amenitiesLoader: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 20,
  },
  amenityPillsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  amenityTile: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: radius.pill,
    borderWidth: 1.2,
  },
  amenityTileText: {
    fontSize: 12,
  },

  // Photos
  photoHeaderRow: {
    flexDirection: "column",
    alignItems: "stretch",
    gap: 10,
    marginBottom: 14,
  },
  photoHeaderCopy: {
    minWidth: 0,
  },
  addPhotosBtn: {
    alignSelf: "flex-end",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  addPhotosBtnText: {
    fontSize: 11,
    fontFamily: typography.fonts.bold,
  },
  photoPreparingBox: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
  },
  emptyPhotosDashed: {
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderRadius: radius.lg,
    paddingVertical: 36,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  emptyPhotosTitle: {
    fontSize: 14,
    fontFamily: typography.fonts.bold,
    marginTop: 4,
  },
  emptyPhotosSubtitle: {
    fontSize: 11,
    fontFamily: typography.fonts.regular,
  },
  photoGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  photoCard: {
    width: "48%",
    aspectRatio: 1,
    borderRadius: radius.lg,
    borderWidth: 2,
    overflow: "hidden",
    position: "relative",
  },
  photoImage: {
    width: "100%",
    height: "100%",
  },
  photoTopRow: {
    position: "absolute",
    top: 8,
    left: 8,
    right: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  primaryCoverBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: "#D49E35",
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: radius.sm,
  },
  primaryCoverText: {
    color: "#FFFFFF",
    fontSize: 9,
    fontFamily: typography.fonts.bold,
  },
  setCoverBtn: {
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.sm,
  },
  setCoverText: {
    color: "#FFFFFF",
    fontSize: 9,
    fontFamily: typography.fonts.bold,
  },
  deletePhotoBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(0, 0, 0, 0.65)",
    justifyContent: "center",
    alignItems: "center",
  },
  photoUploadOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    justifyContent: "center",
    alignItems: "center",
    gap: 4,
  },
  photoUploadProgressText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontFamily: typography.fonts.bold,
  },

  // Sticky Conversion Bottom Bar
  stickyBottomBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    gap: 10,
  },
  navSecondaryBtn: {
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  navSecondaryText: {
    fontSize: 13,
    fontFamily: typography.fonts.semiBold,
  },
  navPrimaryBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  btnRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  navPrimaryText: {
    fontSize: 14,
    fontFamily: typography.fonts.bold,
  },
  navNextBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: radius.md,
    borderWidth: 1,
    justifyContent: "center",
  },
  navNextText: {
    fontSize: 13,
    fontFamily: typography.fonts.semiBold,
  },
});
