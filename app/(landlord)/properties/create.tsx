import { useCreatePropertyMutation } from "@/api/landlords.api";
import { useGetLandlordBuildingsQuery } from "@/api/landlords.api";
import { useGetAmenitiesQuery } from "@/api/lodges.api";
import { Badge } from "@/components/ui";
import { radius, shadows, typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { ACCOMMODATION_CATEGORIES, FUTMINNA_AREAS } from "@/utils/constants";
import CloudinaryService from "@/services/cloudinary.service";
import type { Amenity } from "@/types";
import type { LodgeBuildingSummary } from "@/types/lodge.types";
import { MaterialIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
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
  label: item.name,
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

const STEP_TITLES = [
  "Basic Information",
  "Unit Type & Campus Area",
  "Pricing & Capacity",
  "Lodge Amenities",
  "Property Photos",
];

export default function CreatePropertyScreen() {
  const { theme, isDark } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [createProperty, { isLoading }] = useCreatePropertyMutation();
  const { data: buildings = [] } = useGetLandlordBuildingsQuery();
  const { data: amenitiesData, isLoading: isAmenitiesLoading } =
    useGetAmenitiesQuery();

  const [selectedImages, setSelectedImages] = useState<PropertyImageItem[]>([]);
  const [isPreparingImages, setIsPreparingImages] = useState(false);
  const [isUploadingAnyImage, setIsUploadingAnyImage] = useState(false);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const [currentStep, setCurrentStep] = useState(1);
  const TOTAL_STEPS = 5;

  const [selectedCampus, setSelectedCampus] = useState(CAMPUSES[0].name);
  const [selectedArea, setSelectedArea] = useState("");
  const [selectedBuildingId, setSelectedBuildingId] = useState("");
  const [buildingName, setBuildingName] = useState("");

  const [formData, setFormData] = useState({
    title: "",
    unitLabel: "",
    description: "",
    category: "self_contained",
    address: "",
    city: CAMPUSES[0].city,
    state: CAMPUSES[0].state,
    rent: "",
    serviceFee: "",
    numberOfRooms: "",
    capacity: "1",
  });

  const IMAGE_MAX_WIDTH = 1600;
  const IMAGE_COMPRESS = 0.8;

  const amenities = (
    Array.isArray(amenitiesData)
      ? (amenitiesData as Amenity[])
      : ((amenitiesData as any)?.data ?? [])
  ) as Amenity[];
  const selectedCampusGroup =
    CAMPUSES.find((campus) => campus.name === selectedCampus)?.group;
  const selectedBuilding = buildings.find((building) => building.id === selectedBuildingId);

  const selectBuilding = (building: LodgeBuildingSummary | null) => {
    setSelectedBuildingId(building?.id ?? "");
    if (!building) return;

    const parentArea = FUTMINNA_AREAS.find((area) => area.id === building.campusArea);
    setSelectedArea(parentArea?.id ?? "");
    if (parentArea) setSelectedCampus(parentArea.campus);
    setFormData((current) => ({
      ...current,
      address: building.address ?? "",
      city: building.city,
      state: building.state ?? current.state,
    }));
  };

  const validateStep = (step: number): boolean => {
    switch (step) {
      case 1:
        return (
          formData.title.trim().length > 0 &&
          formData.description.trim().length > 0
        );
      case 2:
        return (
          formData.category.trim().length > 0 &&
          selectedArea.length > 0 &&
          formData.address.trim().length > 0 &&
          formData.city.trim().length > 0 &&
          formData.state.trim().length > 0
        );
      case 3:
        return (
          formData.rent.trim().length > 0 &&
          formData.numberOfRooms.trim().length > 0 &&
          formData.capacity.trim().length > 0
        );
      case 4:
        return selectedAmenities.length > 0;
      case 5:
        return selectedImages.length > 0;
      default:
        return false;
    }
  };

  const handleNext = () => {
    if (validateStep(currentStep)) {
      setCurrentStep(currentStep + 1);
    } else {
      const messages: Record<number, string> = {
        1: "Please provide a property title and description.",
        2: "Please choose a unit type, campus area, and provide its address.",
        3: "Please specify annual rent, the room count, and student capacity.",
        4: "Please select at least one amenity (e.g. Water, Power).",
        5: "Please upload at least one photo of the property.",
      };
      Alert.alert("Incomplete Step", messages[currentStep]);
    }
  };

  const handlePrevious = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleCampusSelect = (campusName: string) => {
    setSelectedCampus(campusName);
    setSelectedArea("");
    const found = CAMPUSES.find((c) => c.name === campusName);
    if (found && found.city) {
      setFormData((prev) => ({
        ...prev,
        city: found.city,
        state: found.state,
      }));
    }
  };

  const handleCategorySelect = (category: string) => {
    handleChange("category", category);
  };

  const normalizeNumberInput = (value: string) => value.replace(/[^\d]/g, "");

  const formatNumberInput = (value: string) => {
    const digits = normalizeNumberInput(value);
    if (!digits) return "";
    return Number(digits).toLocaleString("en-NG");
  };

  const handleNumberChange = (field: keyof typeof formData, value: string) => {
    const normalized = normalizeNumberInput(value);
    handleChange(field, normalized);
  };

  const toggleAmenity = (amenityId: string) => {
    setSelectedAmenities((prev) =>
      prev.includes(amenityId)
        ? prev.filter((id) => id !== amenityId)
        : [...prev, amenityId],
    );
  };

  const addImages = async () => {
    try {
      const permissionResult =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissionResult.granted) {
        Alert.alert(
          "Permission Denied",
          "Photo library access is required to upload property pictures.",
        );
        return;
      }

      setIsPreparingImages(true);
      const pickerResult = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        quality: 0.8,
        selectionLimit: 10,
      });

      if (pickerResult.canceled || !pickerResult.assets) {
        setIsPreparingImages(false);
        return;
      }

      const compressedImages: PropertyImageItem[] = [];

      for (const asset of pickerResult.assets) {
        try {
          const manipulated = await manipulateAsync(
            asset.uri,
            [{ resize: { width: IMAGE_MAX_WIDTH } }],
            { compress: IMAGE_COMPRESS, format: SaveFormat.JPEG },
          );

          compressedImages.push({
            id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            uri: manipulated.uri,
            isPrimary: selectedImages.length === 0 && compressedImages.length === 0,
            isLocal: true,
          });
        } catch {
          compressedImages.push({
            id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            uri: asset.uri,
            isPrimary: selectedImages.length === 0 && compressedImages.length === 0,
            isLocal: true,
          });
        }
      }

      setSelectedImages((prev) => [...prev, ...compressedImages]);
    } catch {
      Alert.alert("Error", "Could not pick images. Please try again.");
    } finally {
      setIsPreparingImages(false);
    }
  };

  const removeImage = (imageId: string) => {
    setSelectedImages((previous) => {
      const remaining = previous.filter((item) => item.id !== imageId);
      if (remaining.length > 0 && !remaining.some((item) => item.isPrimary)) {
        remaining[0] = { ...remaining[0], isPrimary: true };
      }
      return remaining;
    });
  };

  const setPrimaryImage = (imageId: string) => {
    setSelectedImages((previous) =>
      previous.map((item) => ({
        ...item,
        isPrimary: item.id === imageId,
      })),
    );
  };

  const handleSubmit = async () => {
    if (!formData.title.trim()) {
      Alert.alert("Missing info", "Property title is required");
      return;
    }
    if (!formData.rent.trim()) {
      Alert.alert("Missing info", "Annual rent is required");
      return;
    }

    try {
      setIsUploadingAnyImage(true);
      const uploadedImages: { url: string; isPrimary: boolean }[] = [];

      for (const img of selectedImages) {
        if (img.isLocal) {
          try {
            const url = await CloudinaryService.uploadFromUriWithProgress(
              img.uri,
              "kampus/property-images",
            );
            uploadedImages.push({ url, isPrimary: img.isPrimary });
          } catch (err) {
            // continue with uploaded
          }
        } else {
          uploadedImages.push({ url: img.uri, isPrimary: img.isPrimary });
        }
      }

      if (uploadedImages.length === 0) {
        Alert.alert("Upload Failed", "Please upload at least one property image.");
        return;
      }

      const orderedImages = [...uploadedImages].sort(
        (left, right) => Number(right.isPrimary) - Number(left.isPrimary),
      );

      await createProperty({
        ...(selectedBuilding ? { buildingId: selectedBuilding.id } : { buildingName: buildingName.trim() || undefined }),
        title: formData.title.trim(),
        unitLabel: formData.unitLabel.trim() || undefined,
        description: formData.description.trim(),
        category: formData.category.trim() as any,
        university: "FUTMINNA",
        area: selectedBuilding?.campusArea ?? selectedArea,
        address: selectedBuilding?.address ?? formData.address.trim(),
        city: selectedBuilding?.city ?? formData.city.trim(),
        state: selectedBuilding?.state ?? formData.state.trim(),
        rent: Number(formData.rent),
        serviceFee: formData.serviceFee.trim()
          ? Number(formData.serviceFee)
          : undefined,
        numberOfRooms: Number(formData.numberOfRooms),
        capacity: Number(formData.capacity) || 1,
        amenities: selectedAmenities,
        images: orderedImages,
      }).unwrap();

      Alert.alert("Success", "Accommodation unit listed successfully.");
      router.back();
    } catch (error: any) {
      Alert.alert(
        "Listing Error",
        error?.data?.message || error?.message || "Failed to create property",
      );
    } finally {
      setIsUploadingAnyImage(false);
    }
  };

  const inputStyle = [
    styles.input,
    {
      backgroundColor: theme.surface,
      borderColor: isDark ? "#283C32" : "#DFD7CD",
      color: theme.text,
    },
  ];

  const renderStepContent = () => {
    switch (currentStep) {
      case 1:
        return (
          <View style={styles.stepContainer}>
            <View style={styles.stepTitleBlock}>
              <Text style={[styles.stepHeading, { color: theme.text }]}>
                What should students call this unit?
              </Text>
              <Text style={[styles.stepSubheading, { color: theme.textSecondary }]}>
                Add a title for the specific room or flat a student can book.
              </Text>
            </View>

            {/* Quick Title Chips */}
            <View style={styles.quickChipsSection}>
              <Text style={[styles.quickChipsLabel, { color: theme.textSecondary }]}>
                Quick suggestions (tap to use):
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickChipsScroll}>
                {QUICK_TITLE_SUGGESTIONS.map((suggestion, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={[
                      styles.quickPill,
                      {
                        backgroundColor: isDark ? "#2A342D" : "#EAF1EB",
                        borderColor: isDark ? "#284434" : "#D3ECFA",
                      },
                    ]}
                    onPress={() => handleChange("title", suggestion)}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.quickPillText, { color: theme.primary }]}>
                      + {suggestion}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            {/* Property Title Input */}
            <View style={styles.formGroup}>
              <View style={styles.labelRow}>
                <Text style={[styles.fieldLabel, { color: theme.text }]}>
                  Property Title *
                </Text>
                <Text style={[styles.charCount, { color: theme.textTertiary }]}>
                  {formData.title.length}/70
                </Text>
              </View>
              <TextInput
                style={inputStyle}
                placeholder="e.g. Self-contained apartment with prepaid meter"
                value={formData.title}
                onChangeText={(text) => handleChange("title", text.slice(0, 70))}
                placeholderTextColor={isDark ? "#6E8276" : "#8A9991"}
              />
            </View>

            {/* Description & Rules Input */}
            <View style={styles.formGroup}>
              <Text style={[styles.fieldLabel, { color: theme.text }]}>
                Description & Student Rules *
              </Text>
              <TextInput
                style={[inputStyle, styles.textArea]}
                placeholder="Describe the room, compound security, water supply, light schedule, and general environment..."
                value={formData.description}
                onChangeText={(text) => handleChange("description", text)}
                multiline
                numberOfLines={5}
                textAlignVertical="top"
                placeholderTextColor={isDark ? "#6E8276" : "#8A9991"}
              />
            </View>

            {/* Quick Rules suggestions */}
            <View style={styles.quickChipsSection}>
              <Text style={[styles.quickChipsLabel, { color: theme.textSecondary }]}>
                Add feature notes into description:
              </Text>
              <View style={styles.rulesGrid}>
                {QUICK_RULE_SUGGESTIONS.map((rule, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={[
                      styles.ruleChip,
                      {
                        backgroundColor: theme.surfaceVariant,
                        borderColor: theme.border,
                      },
                    ]}
                    onPress={() => {
                      const updated = formData.description
                        ? `${formData.description}\n• ${rule}`
                        : `• ${rule}`;
                      handleChange("description", updated);
                    }}
                    activeOpacity={0.75}
                  >
                    <MaterialIcons name="add" size={14} color={theme.primary} />
                    <Text style={[styles.ruleChipText, { color: theme.text }]}>
                      {rule}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        );

      case 2:
        return (
          <View style={styles.stepContainer}>
            <View style={styles.stepTitleBlock}>
              <Text style={[styles.stepHeading, { color: theme.text }]}>
                Unit Type & FUTMINNA Area
              </Text>
              <Text style={[styles.stepSubheading, { color: theme.textSecondary }]}>
                List one room or flat that a student can book.
              </Text>
            </View>

            <Text style={[styles.fieldLabel, { color: theme.text, marginBottom: 8 }]}>Parent building *</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.campusChipsContainer}>
              <TouchableOpacity
                style={[styles.campusChip, { backgroundColor: selectedBuildingId ? theme.surface : theme.primary, borderColor: selectedBuildingId ? theme.border : theme.primary }]}
                onPress={() => selectBuilding(null)}
              >
                <Text style={[styles.campusChipText, { color: selectedBuildingId ? theme.text : "#FFFFFF" }]}>New building</Text>
              </TouchableOpacity>
              {buildings.map((building) => {
                const active = building.id === selectedBuildingId;
                const areaLabel = FUTMINNA_AREAS.find((area) => area.id === building.campusArea)?.name;
                return (
                  <TouchableOpacity
                    key={building.id}
                    style={[styles.campusChip, { backgroundColor: active ? theme.primary : theme.surface, borderColor: active ? theme.primary : theme.border }]}
                    onPress={() => selectBuilding(building)}
                  >
                    <Text style={[styles.campusChipText, { color: active ? "#FFFFFF" : theme.text }]}>
                      {[building.name || building.address || "Building", areaLabel, `${building.unitCount ?? 0} units`].filter(Boolean).join(" · ")}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            {selectedBuilding ? (
              <Text style={[styles.stepSubheading, { color: theme.textSecondary, marginTop: 4 }]}>This listing will be another rentable unit in the selected building.</Text>
            ) : (
              <View style={styles.formGroup}>
                <Text style={[styles.fieldLabel, { color: theme.text }]}>Building name (optional)</Text>
                <TextInput
                  style={inputStyle}
                  value={buildingName}
                  onChangeText={setBuildingName}
                  placeholder="e.g. Royal Emerald Lodge"
                  placeholderTextColor={isDark ? "#6E8276" : "#8A9991"}
                />
              </View>
            )}

            {/* Category Cards */}
            <Text style={[styles.fieldLabel, { color: theme.text, marginBottom: 8 }]}>
              Bookable Unit Type *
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
                          ? isDark ? theme.primarySubtle : theme.infoLight
                          : theme.surface,
                        borderColor: isSelected ? theme.primary : theme.border,
                      },
                      isSelected ? shadows.subtle : null,
                    ]}
                    onPress={() => handleCategorySelect(cat.key)}
                    activeOpacity={0.8}
                  >
                    <View
                      style={[
                        styles.categoryIconCircle,
                        {
                          backgroundColor: isSelected
                            ? theme.primary
                            : theme.surfaceVariant,
                        },
                      ]}
                    >
                      <MaterialIcons
                        name={cat.icon as any}
                        size={20}
                        color={isSelected ? "#FFFFFF" : theme.text}
                      />
                    </View>
                    <Text
                      style={[
                        styles.categoryCardTitle,
                        {
                          color: isSelected ? theme.primary : theme.text,
                          fontFamily: isSelected
                            ? typography.fonts.bold
                            : typography.fonts.semiBold,
                        },
                      ]}
                    >
                      {cat.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* University Campus Selector */}
            <Text
              style={[
                styles.fieldLabel,
                { color: theme.text, marginTop: 18, marginBottom: 8 },
              ]}
            >
              FUTMINNA Campus *
            </Text>
            <View style={styles.campusChipsContainer}>
              {CAMPUSES.map((c) => {
                const isSelected = selectedCampus === c.name;
                const campusLocked = Boolean(selectedBuilding?.campusArea);
                return (
                  <TouchableOpacity
                    key={c.name}
                    style={[
                      styles.campusChip,
                      {
                        backgroundColor: isSelected
                          ? theme.primary
                          : theme.surface,
                        borderColor: isSelected ? theme.primary : theme.border,
                      },
                    ]}
                    onPress={() => { if (!campusLocked) handleCampusSelect(c.name); }}
                    disabled={campusLocked}
                    activeOpacity={0.75}
                  >
                    {isSelected && (
                      <MaterialIcons name="check" size={14} color="#FFFFFF" />
                    )}
                    <Text
                      style={[
                        styles.campusChipText,
                        {
                          color: isSelected ? "#FFFFFF" : theme.text,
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

            <Text
              style={[
                styles.fieldLabel,
                { color: theme.text, marginTop: 18, marginBottom: 8 },
              ]}
            >
              Area around campus *
            </Text>
            <View style={styles.campusChipsContainer}>
              {FUTMINNA_AREAS.filter((area) => area.campusGroup === selectedCampusGroup).map((area) => {
                const isSelected = selectedArea === area.id;
                const isLockedToBuilding = Boolean(selectedBuilding?.campusArea);
                return (
                  <TouchableOpacity
                    key={area.id}
                    style={[
                      styles.campusChip,
                      {
                        backgroundColor: isSelected ? theme.primary : theme.surface,
                        borderColor: isSelected ? theme.primary : theme.border,
                      },
                    ]}
                    onPress={() => { if (!isLockedToBuilding) setSelectedArea(area.id); }}
                    disabled={isLockedToBuilding}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        styles.campusChipText,
                        {
                          color: isSelected ? "#FFFFFF" : theme.text,
                          fontFamily: isSelected
                            ? typography.fonts.bold
                            : typography.fonts.medium,
                        },
                      ]}
                    >
                      {area.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Street Address */}
            <View style={[styles.formGroup, { marginTop: 18 }]}>
              <Text style={[styles.fieldLabel, { color: theme.text }]}>
                Building Street Address *
              </Text>
              <TextInput
                style={inputStyle}
                placeholder="Street or compound address"
                value={formData.address}
                onChangeText={(text) => handleChange("address", text)}
                editable={!selectedBuilding?.address}
                placeholderTextColor={isDark ? "#6E8276" : "#8A9991"}
              />
            </View>

            <View style={[styles.formGroup, { marginTop: 10 }]}>
              <Text style={[styles.fieldLabel, { color: theme.text }]}>Unit label (optional)</Text>
              <TextInput
                style={inputStyle}
                placeholder="e.g. Room 4 or Flat B"
                value={formData.unitLabel}
                onChangeText={(text) => handleChange("unitLabel", text)}
                placeholderTextColor={isDark ? "#6E8276" : "#8A9991"}
              />
            </View>

            <View style={styles.row}>
              <View style={[styles.formGroup, styles.flex1]}>
                <Text style={[styles.fieldLabel, { color: theme.text }]}>City</Text>
                <TextInput
                  style={inputStyle}
                  value={formData.city}
                  onChangeText={(text) => handleChange("city", text)}
                  editable={!selectedBuilding}
                  placeholderTextColor={isDark ? "#6E8276" : "#8A9991"}
                />
              </View>
              <View style={[styles.formGroup, styles.flex1]}>
                <Text style={[styles.fieldLabel, { color: theme.text }]}>State</Text>
                <TextInput
                  style={inputStyle}
                  value={formData.state}
                  onChangeText={(text) => handleChange("state", text)}
                  editable={!selectedBuilding}
                  placeholderTextColor={isDark ? "#6E8276" : "#8A9991"}
                />
              </View>
            </View>
          </View>
        );

      case 3:
        return (
          <View style={styles.stepContainer}>
            <View style={styles.stepTitleBlock}>
              <Text style={[styles.stepHeading, { color: theme.text }]}>
                Pricing & Student Occupancy
              </Text>
              <Text style={[styles.stepSubheading, { color: theme.textSecondary }]}>
                Booking payments and student inspection status are tracked in Kampus.
              </Text>
            </View>

            {/* Escrow Guarantee Banner */}
            <View
              style={[
                styles.escrowCallout,
                {
                  backgroundColor: isDark ? theme.primarySubtle : theme.infoLight,
                  borderColor: isDark ? "#2A342D" : "#D3ECFA",
                },
              ]}
            >
              <MaterialIcons name="security" size={22} color={theme.primary} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.escrowCalloutTitle, { color: theme.primary }]}>
                  Payment & Inspection Tracking
                </Text>
                <Text style={[styles.escrowCalloutText, { color: isDark ? "#A7F3D0" : "#1B4D3E" }]}>
                  After provider-confirmed payment, the student shares an inspection code after receiving the keys. Verification queues payout processing; transfer timing depends on the configured provider.
                </Text>
              </View>
            </View>

            {/* Annual Rent Input */}
            <View style={styles.formGroup}>
              <Text style={[styles.fieldLabel, { color: theme.text }]}>
                Annual Rent / Academic Session (₦) *
              </Text>
              <TextInput
                style={[inputStyle, styles.bigRentInput]}
                placeholder="e.g. 450,000"
                value={formatNumberInput(formData.rent)}
                onChangeText={(text) => handleNumberChange("rent", text)}
                keyboardType="numeric"
                placeholderTextColor={isDark ? "#6E8276" : "#8A9991"}
              />
              <Text style={[styles.microHelper, { color: theme.textSecondary }]}>
                Total rent paid by a student for 1 full academic year.
              </Text>
            </View>

            {/* Service / Caution fee */}
            <View style={styles.formGroup}>
              <Text style={[styles.fieldLabel, { color: theme.text }]}>
                Refundable Caution / Service Fee (₦)
              </Text>
              <TextInput
                style={inputStyle}
                placeholder="e.g. 25,000 (optional)"
                value={formatNumberInput(formData.serviceFee)}
                onChangeText={(text) => handleNumberChange("serviceFee", text)}
                keyboardType="numeric"
                placeholderTextColor={isDark ? "#6E8276" : "#8A9991"}
              />
            </View>

            {/* Rooms and Capacity */}
            <View style={styles.row}>
              <View style={[styles.formGroup, styles.flex1]}>
                <Text style={[styles.fieldLabel, { color: theme.text }]}>
                  Number of rooms in this unit *
                </Text>
                <TextInput
                  style={inputStyle}
                  value={formData.numberOfRooms}
                  onChangeText={(text) => handleChange("numberOfRooms", text.replace(/[^\d]/g, ""))}
                  keyboardType="numeric"
                  placeholder="Enter total rooms in this unit"
                  placeholderTextColor={isDark ? "#6E8276" : "#8A9991"}
                />
              </View>
              <View style={[styles.formGroup, styles.flex1]}>
                <Text style={[styles.fieldLabel, { color: theme.text }]}>
                  Max Students *
                </Text>
                <TextInput
                  style={inputStyle}
                  value={formData.capacity}
                  onChangeText={(text) => handleChange("capacity", text)}
                  keyboardType="numeric"
                  placeholderTextColor={isDark ? "#6E8276" : "#8A9991"}
                />
              </View>
            </View>

          </View>
        );

      case 4:
        return (
          <View style={styles.stepContainer}>
            <View style={styles.stepTitleBlock}>
              <Text style={[styles.stepHeading, { color: theme.text }]}>
                Lodge Amenities & Utilities
              </Text>
              <Text style={[styles.stepSubheading, { color: theme.textSecondary }]}>
                Select all features provided in your lodge. Listings with water and light get booked 4x faster.
              </Text>
            </View>

            {isAmenitiesLoading ? (
              <ActivityIndicator size="small" color={theme.primary} />
            ) : (
              <View style={styles.amenitiesGrid}>
                {amenities.map((amenity) => {
                  const isSelected = selectedAmenities.includes(amenity.id);
                  return (
                    <TouchableOpacity
                      key={amenity.id}
                      style={[
                        styles.amenityChip,
                        {
                          backgroundColor: isSelected
                            ? isDark ? theme.primarySubtle : theme.infoLight
                            : theme.surface,
                          borderColor: isSelected
                            ? theme.primary
                            : theme.border,
                        },
                        isSelected ? shadows.subtle : null,
                      ]}
                      onPress={() => toggleAmenity(amenity.id)}
                      activeOpacity={0.8}
                    >
                      <MaterialIcons
                        name={isSelected ? "check-box" : "check-box-outline-blank"}
                        size={20}
                        color={isSelected ? theme.primary : theme.textSecondary}
                      />
                      <Text
                        style={[
                          styles.amenityText,
                          {
                            color: isSelected ? theme.primary : theme.text,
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
        );

      case 5:
        return (
          <View style={styles.stepContainer}>
            <View style={styles.stepTitleBlock}>
              <Text style={[styles.stepHeading, { color: theme.text }]}>
                Property Photos
              </Text>
              <Text style={[styles.stepSubheading, { color: theme.textSecondary }]}>
                Add clear photos of the room interior, bathroom, compound, and entrance. Tap any photo to set it as cover.
              </Text>
            </View>

            <TouchableOpacity
              style={[
                styles.uploadButton,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                },
                shadows.subtle,
              ]}
              onPress={addImages}
              disabled={isPreparingImages}
              activeOpacity={0.8}
            >
              <View style={[styles.uploadIconCircle, { backgroundColor: theme.primaryLight }]}>
                <MaterialIcons name="add-a-photo" size={26} color={theme.primary} />
              </View>
              <Text style={[styles.uploadButtonText, { color: theme.text }]}>
                {isPreparingImages ? "Processing photos..." : "Add Photos from Gallery"}
              </Text>
              <Text style={[styles.uploadSubtext, { color: theme.textSecondary }]}>
                Upload up to 10 photos • Tap a photo to set as cover
              </Text>
            </TouchableOpacity>

            {/* Selected Images Grid */}
            <View style={styles.imageGrid}>
              {selectedImages.map((img) => (
                <View key={img.id} style={styles.imageWrapper}>
                  <Image source={{ uri: img.uri }} style={styles.imagePreview} contentFit="cover" />

                  {/* Primary Star Pill */}
                  <TouchableOpacity
                    style={[
                      styles.primaryPill,
                      {
                        backgroundColor: img.isPrimary
                          ? "#16A34A"
                          : "rgba(0,0,0,0.65)",
                      },
                    ]}
                    onPress={() => setPrimaryImage(img.id)}
                    activeOpacity={0.8}
                  >
                    <MaterialIcons
                      name={img.isPrimary ? "star" : "star-border"}
                      size={14}
                      color="#fff"
                    />
                    <Text style={styles.primaryPillText}>
                      {img.isPrimary ? "Cover Photo" : "Set Cover"}
                    </Text>
                  </TouchableOpacity>

                  {/* Delete Button */}
                  <TouchableOpacity
                    style={styles.deleteImageBtn}
                    onPress={() => removeImage(img.id)}
                    activeOpacity={0.8}
                  >
                    <MaterialIcons name="close" size={16} color="#fff" />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          </View>
        );

      default:
        return null;
    }
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
      edges={["top"]}
    >
      {/* Top Header: Cancel + Stepper Pills + Exit */}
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
          onPress={() => (currentStep > 1 ? handlePrevious() : router.back())}
          style={styles.headerBtn}
          activeOpacity={0.7}
        >
          <MaterialIcons
            name={currentStep > 1 ? "arrow-back" : "close"}
            size={22}
            color={theme.text}
          />
        </TouchableOpacity>

        {/* Stepper Capsules */}
        <View style={styles.stepperCenter}>
          <View style={styles.capsuleRow}>
            {Array.from({ length: TOTAL_STEPS }).map((_, idx) => {
              const stepNumber = idx + 1;
              const isCompleted = stepNumber < currentStep;
              const isCurrent = stepNumber === currentStep;
              return (
                <View
                  key={stepNumber}
                  style={[
                    styles.stepCapsule,
                    {
                      backgroundColor:
                        isCompleted || isCurrent
                          ? theme.primary
                          : isDark
                            ? "#23332B"
                            : "#DFD7CD",
                    },
                  ]}
                />
              );
            })}
          </View>
          <Text style={[styles.stepSubTitle, { color: theme.textSecondary }]}>
            Step {currentStep} of {TOTAL_STEPS}: {STEP_TITLES[currentStep - 1]}
          </Text>
        </View>

        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.headerBtn}
          activeOpacity={0.7}
        >
          <Text style={[styles.exitText, { color: theme.textSecondary }]}>
            Exit
          </Text>
        </TouchableOpacity>
      </View>

      {/* Form Content Scrollable */}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {renderStepContent()}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Sticky Bottom Conversion Bar */}
      <View
        style={[
          styles.bottomNav,
          {
            backgroundColor: theme.surface,
            borderTopColor: theme.border,
            paddingBottom: Math.max(insets.bottom, 16),
          },
          shadows.card,
        ]}
      >
        {currentStep > 1 && (
          <TouchableOpacity
            style={[
              styles.navBtn,
              styles.prevBtn,
              {
                borderColor: theme.border,
                backgroundColor: theme.surfaceVariant,
              },
            ]}
            onPress={handlePrevious}
            disabled={isUploadingAnyImage}
            activeOpacity={0.8}
          >
            <MaterialIcons name="arrow-back" size={18} color={theme.text} />
            <Text style={[styles.prevBtnText, { color: theme.text }]}>Back</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[
            styles.navBtn,
            styles.nextBtn,
            {
              backgroundColor: theme.primary,
              flex: currentStep === 1 ? 1 : 1.6,
            },
            shadows.subtle,
          ]}
          onPress={currentStep === TOTAL_STEPS ? handleSubmit : handleNext}
          disabled={isUploadingAnyImage}
          activeOpacity={0.85}
        >
          {isUploadingAnyImage ? (
            <ActivityIndicator size="small" color={theme.buttonText} />
          ) : (
            <>
              <Text style={[styles.nextBtnText, { color: theme.buttonText }]}>
                {currentStep === TOTAL_STEPS ? "Publish Lodge" : "Continue"}
              </Text>
              <MaterialIcons
                name={currentStep === TOTAL_STEPS ? "rocket-launch" : "arrow-forward"}
                size={18}
                color={theme.buttonText}
              />
            </>
          )}
        </TouchableOpacity>
      </View>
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
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerBtn: {
    width: 44,
    height: 36,
    justifyContent: "center",
    alignItems: "center",
  },
  stepperCenter: {
    flex: 1,
    alignItems: "center",
  },
  capsuleRow: {
    flexDirection: "row",
    gap: 6,
    marginBottom: 4,
  },
  stepCapsule: {
    width: 32,
    height: 4,
    borderRadius: 2,
  },
  stepSubTitle: {
    fontSize: 12,
    fontFamily: typography.fonts.semiBold,
  },
  exitText: {
    fontSize: 13,
    fontFamily: typography.fonts.medium,
  },

  scrollContent: {
    padding: 18,
    paddingBottom: 40,
  },
  stepContainer: {
    marginBottom: 20,
  },
  stepTitleBlock: {
    marginBottom: 18,
  },
  stepHeading: {
    fontSize: 20,
    fontFamily: typography.fonts.bold,
    letterSpacing: -0.4,
    marginBottom: 6,
  },
  stepSubheading: {
    fontSize: 13,
    fontFamily: typography.fonts.regular,
    lineHeight: 18,
  },

  // Form Group
  formGroup: {
    marginBottom: 16,
  },
  labelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  fieldLabel: {
    fontSize: 13,
    fontFamily: typography.fonts.bold,
    marginBottom: 6,
  },
  charCount: {
    fontSize: 11,
    fontFamily: typography.fonts.regular,
  },
  input: {
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    fontFamily: typography.fonts.medium,
  },
  bigRentInput: {
    fontSize: 22,
    fontFamily: typography.fonts.bold,
  },
  textArea: {
    minHeight: 120,
    paddingTop: 14,
  },
  microHelper: {
    fontSize: 11,
    fontFamily: typography.fonts.regular,
    marginTop: 4,
  },
  row: {
    flexDirection: "row",
    gap: 12,
  },
  flex1: {
    flex: 1,
  },

  // Quick Chips
  quickChipsSection: {
    marginBottom: 16,
  },
  quickChipsLabel: {
    fontSize: 11,
    fontFamily: typography.fonts.medium,
    marginBottom: 6,
  },
  quickChipsScroll: {
    gap: 8,
  },
  quickPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  quickPillText: {
    fontSize: 12,
    fontFamily: typography.fonts.semiBold,
  },
  rulesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  ruleChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: 1,
    gap: 4,
  },
  ruleChipText: {
    fontSize: 12,
    fontFamily: typography.fonts.regular,
  },

  // Category Cards
  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  categoryCard: {
    width: "48.5%",
    padding: 14,
    borderRadius: radius.lg,
    borderWidth: 1,
    alignItems: "flex-start",
    gap: 10,
  },
  categoryIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
  },
  categoryCardTitle: {
    fontSize: 13,
  },

  // Campus Chips
  campusChipsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  campusChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    gap: 5,
  },
  campusChipText: {
    fontSize: 12,
  },

  // Escrow Guarantee Banner
  escrowCallout: {
    flexDirection: "row",
    padding: 14,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: 12,
    marginBottom: 18,
  },
  escrowCalloutTitle: {
    fontSize: 13,
    fontFamily: typography.fonts.bold,
  },
  escrowCalloutText: {
    fontSize: 11,
    fontFamily: typography.fonts.regular,
    marginTop: 2,
    lineHeight: 16,
  },

  // Distance Presets
  distanceChipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  distanceChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  distanceChipText: {
    fontSize: 12,
  },

  // Amenities Grid
  amenitiesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  amenityChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: 8,
    width: "48.5%",
  },
  amenityText: {
    fontSize: 13,
  },

  // Photos
  uploadButton: {
    padding: 20,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  uploadIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  uploadButtonText: {
    fontSize: 14,
    fontFamily: typography.fonts.bold,
  },
  uploadSubtext: {
    fontSize: 11,
    fontFamily: typography.fonts.regular,
    marginTop: 2,
  },
  imageGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  imageWrapper: {
    width: "48.5%",
    height: 120,
    borderRadius: radius.md,
    overflow: "hidden",
    position: "relative",
  },
  imagePreview: {
    width: "100%",
    height: "100%",
  },
  primaryPill: {
    position: "absolute",
    bottom: 8,
    left: 8,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
    gap: 4,
  },
  primaryPillText: {
    color: "#fff",
    fontSize: 10,
    fontFamily: typography.fonts.bold,
  },
  deleteImageBtn: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    alignItems: "center",
  },

  // Sticky Bottom Nav
  bottomNav: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    gap: 10,
  },
  navBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: radius.pill,
    gap: 6,
  },
  prevBtn: {
    flex: 1,
    borderWidth: 1,
  },
  prevBtnText: {
    fontSize: 14,
    fontFamily: typography.fonts.bold,
  },
  nextBtn: {
    flex: 1.5,
  },
  nextBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontFamily: typography.fonts.bold,
  },
});
