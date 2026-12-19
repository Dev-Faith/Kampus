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
import Toast from "react-native-toast-message";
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

const STEP_TITLES = [
  "Unit details",
  "Building & location",
  "Rent & occupancy",
  "Amenities",
  "Photos",
];

const LISTING_FIELD_LABELS: Record<string, string> = {
  title: "Listing title",
  description: "Description",
  category: "Unit type",
  area: "Campus area",
  address: "Building address",
  city: "City",
  state: "State",
  university: "University",
  rent: "Annual rent",
  agentFeePercent: "Agent fee percentage",
  numberOfRooms: "Number of rooms",
  capacity: "Student capacity",
  amenities: "Amenities",
  images: "Photos",
  url: "Photo link",
  buildingId: "Building selection",
  buildingName: "Building name",
};

const getListingErrorMessage = (error: any): string => {
  const responseData = error?.data ?? error?.error?.data ?? {};
  const data = responseData?.data?.errors ? responseData.data : responseData;
  const validationErrors = Array.isArray(data.errors) ? data.errors : [];
  const fieldMessages = validationErrors
    .map((item: any) => {
      const fieldPath = String(item?.field ?? "");
      const leafField = fieldPath.split(".").at(-1)?.replace(/\[\d+\]/g, "") ?? "";
      const label = LISTING_FIELD_LABELS[leafField] ?? "Listing details";
      return item?.message ? `• ${label}: ${item.message}` : null;
    })
    .filter(Boolean);

  if (fieldMessages.length) {
    return `Please review these details and try again:\n${[...new Set(fieldMessages)].join("\n")}`;
  }

  if (Array.isArray(data.message) && data.message.length) {
    return data.message.join("\n");
  }

  if (error?.status === 404 || data.statusCode === 404) {
    return "The listing service could not be reached. Please try again in a moment. If this keeps happening, contact Kampus support.";
  }

  if (String(data.message ?? "").toLowerCase().includes("validation failed")) {
    const reference = data.requestId ? `\nReference: ${data.requestId}` : "";
    return `The server rejected one or more listing details but did not say which. Check the unit type, campus area, rent, room count, student capacity, amenities, and photos, then try again.${reference}`;
  }

  return data.message || error?.message || "We couldn't publish this listing. Please try again.";
};

export default function CreatePropertyScreen() {
  const { theme, isDark } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [createProperty] = useCreatePropertyMutation();
  const {
    data: buildings = [],
    isError: buildingsFailed,
    isFetching: isLoadingBuildings,
    refetch: refetchBuildings,
  } = useGetLandlordBuildingsQuery();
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
    category: "",
    address: "",
    city: CAMPUSES[0].city,
    state: CAMPUSES[0].state,
    rent: "",
    agentFeePercent: "0",
    numberOfRooms: "",
    capacity: "",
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
    if (!building) {
      setSelectedArea("");
      const campus = CAMPUSES.find((item) => item.name === selectedCampus);
      setFormData((current) => ({
        ...current,
        address: "",
        city: campus?.city ?? current.city,
        state: campus?.state ?? current.state,
      }));
      return;
    }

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
          formData.title.trim().length <= 70 &&
          formData.category.trim().length > 0 &&
          formData.description.trim().length > 0 &&
          formData.description.trim().length <= 2000
        );
      case 2:
        return (
          selectedArea.length > 0 &&
          formData.address.trim().length > 0 &&
          formData.address.trim().length <= 500 &&
          formData.city.trim().length > 0 &&
          formData.city.trim().length <= 100 &&
          formData.state.trim().length > 0 &&
          formData.state.trim().length <= 100 &&
          formData.unitLabel.trim().length <= 120 &&
          buildingName.trim().length <= 255
        );
      case 3: {
        const rent = Number(formData.rent);
        const agentFeePercent = Number(formData.agentFeePercent || 0);
        const rooms = Number(formData.numberOfRooms);
        const capacity = Number(formData.capacity);
        return rent > 0 && rent <= 9_999_999_999_999 &&
          agentFeePercent >= 0 && agentFeePercent <= 10 &&
          Number.isInteger(rooms) && rooms >= 1 && rooms <= 1000 &&
          Number.isInteger(capacity) && capacity >= 1 && capacity <= 1000;
      }
      case 4:
        return true;
      case 5:
        return selectedImages.length > 0 && selectedImages.length <= 10;
      default:
        return false;
    }
  };

  const handleNext = () => {
    if (validateStep(currentStep)) {
      setCurrentStep(currentStep + 1);
    } else {
      const messages: Record<number, string> = {
        1: "Choose a unit type, add a title, and describe the unit for students.",
        2: "Choose a campus area, select or create its building, and enter the unit's address.",
        3: "Enter a valid annual rent, number of rooms (1–1,000), and student capacity (1–1,000).",
        4: "Amenities are optional. Continue when you are ready.",
        5: "Add between 1 and 10 photos of this unit.",
      };
      Toast.show({ type: "error", text1: "Complete this step", text2: messages[currentStep] });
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
        address: "",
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
    const remainingSlots = 10 - selectedImages.length;
    if (remainingSlots <= 0) {
      Toast.show({ type: "info", text1: "Photo limit reached", text2: "A unit can have up to 10 photos." });
      return;
    }

    try {
      const permissionResult =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissionResult.granted) {
        Toast.show({ type: "error", text1: "Photo access needed", text2: "Allow photo library access to add unit photos." });
        return;
      }

      setIsPreparingImages(true);
      const pickerResult = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        quality: 0.8,
        selectionLimit: remainingSlots,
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
      Toast.show({ type: "error", text1: "Photos unavailable", text2: "We couldn't open your photo library. Try again." });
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
    const invalidStep = [1, 2, 3, 4, 5].find((step) => !validateStep(step));
    if (invalidStep) {
      const messages: Record<number, string> = {
        1: "Add a title and description before publishing.",
        2: "Choose the campus area and building, then enter the unit address.",
        3: "Check the annual rent, room count, and student capacity.",
        4: "Amenities are optional.",
        5: "Add at least one photo before publishing.",
      };
      setCurrentStep(invalidStep);
      Toast.show({ type: "error", text1: "A few details are missing", text2: messages[invalidStep] });
      return;
    }

    try {
      setIsUploadingAnyImage(true);
      const uploadedImages: { url: string; isPrimary: boolean; id: string }[] = [];
      let failedUploads = 0;

      for (const img of selectedImages) {
        if (img.isLocal) {
          try {
            const url = await CloudinaryService.uploadFromUriWithProgress(
              img.uri,
              "kampus/property-images",
            );
            uploadedImages.push({ url, isPrimary: img.isPrimary, id: img.id });
            setSelectedImages((previous) => previous.map((item) =>
              item.id === img.id ? { ...item, uri: url, isLocal: false } : item,
            ));
          } catch {
            failedUploads += 1;
          }
        } else {
          uploadedImages.push({ url: img.uri, isPrimary: img.isPrimary, id: img.id });
        }
      }

      if (failedUploads > 0) {
        Toast.show({
          type: "error",
          text1: "Some photos couldn't upload",
          text2: `${failedUploads} photo${failedUploads === 1 ? "" : "s"} failed. Your listing was not submitted; retry when your connection is stable.`,
        });
        return;
      }

      if (uploadedImages.length === 0) {
        Toast.show({ type: "error", text1: "Add a unit photo", text2: "Upload at least one photo before publishing." });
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
        agentFeePercent: Number(formData.agentFeePercent || 0),
        numberOfRooms: Number(formData.numberOfRooms),
        capacity: Number(formData.capacity),
        ...(selectedAmenities.length ? { amenities: selectedAmenities } : {}),
        images: orderedImages.map(({ url, isPrimary }) => ({ url, isPrimary })),
      }).unwrap();

      Toast.show({ type: "success", text1: "Unit published", text2: "Students can now find your listing." });
      router.back();
    } catch (error: any) {
      Alert.alert(
        "Couldn't publish listing",
        getListingErrorMessage(error),
      );
    } finally {
      setIsUploadingAnyImage(false);
    }
  };

  const inputStyle = [
    styles.input,
    {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      color: theme.text,
    },
  ];

  const renderCategoryPicker = () => (
    <View style={styles.categoryPicker}>
      <View style={styles.labelRow}>
        <Text style={[styles.fieldLabel, { color: theme.text, marginBottom: 0 }]}>Unit type *</Text>
        <Text style={[styles.charCount, { color: theme.textTertiary }]}>Choose one</Text>
      </View>
      <View style={styles.categoryGrid}>
        {CATEGORIES.map((category) => {
          const isSelected = formData.category === category.key;
          return (
            <TouchableOpacity
              key={category.key}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              style={[
                styles.categoryCard,
                {
                  backgroundColor: isSelected ? theme.accentLight : theme.surface,
                  borderColor: isSelected ? theme.accent : theme.border,
                },
              ]}
              onPress={() => handleCategorySelect(category.key)}
              activeOpacity={0.82}
            >
              <View
                style={[
                  styles.categoryIconCircle,
                  { backgroundColor: isSelected ? theme.accent : theme.surfaceVariant },
                ]}
              >
                <MaterialIcons
                  name={category.icon as any}
                  size={19}
                  color={isSelected ? theme.buttonText : theme.textSecondary}
                />
              </View>
              <View style={styles.categoryCopy}>
                <Text
                  style={[
                    styles.categoryCardTitle,
                    {
                      color: theme.text,
                      fontFamily: isSelected
                        ? typography.fonts.bold
                        : typography.fonts.semiBold,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {category.label}
                </Text>
                {category.detail ? (
                  <Text
                    style={[styles.categoryCardDetail, { color: theme.textSecondary }]}
                    numberOfLines={1}
                  >
                    {category.detail}
                  </Text>
                ) : null}
              </View>
              {isSelected && (
                <MaterialIcons
                  name="check-circle"
                  size={17}
                  color={theme.accent}
                  style={styles.categorySelectedIcon}
                />
              )}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );

  const renderStepContent = () => {
    switch (currentStep) {
      case 1:
        return (
          <View style={styles.stepContainer}>
            <View style={styles.stepTitleBlock}>
              <Text style={[styles.stepHeading, { color: theme.text }]}>
                Tell students about the unit
              </Text>
              <Text style={[styles.stepSubheading, { color: theme.textSecondary }]}>
                This is one room or flat a student can rent. Use a clear title and describe only details you have confirmed.
              </Text>
            </View>

            {renderCategoryPicker()}

            <View style={styles.formGroup}>
              <View style={styles.labelRow}>
                <Text style={[styles.fieldLabel, { color: theme.text }]}>
                  Listing title *
                </Text>
                <Text style={[styles.charCount, { color: theme.textTertiary }]}>
                  {formData.title.length}/70
                </Text>
              </View>
              <TextInput
                style={inputStyle}
                placeholder="e.g. Bright self-contained apartment near campus"
                value={formData.title}
                onChangeText={(text) => handleChange("title", text.slice(0, 70))}
                placeholderTextColor={isDark ? "#6E8276" : "#8A9991"}
              />
            </View>

            <View style={styles.formGroup}>
              <View style={styles.labelRow}>
                <Text style={[styles.fieldLabel, { color: theme.text }]}>Description *</Text>
                <Text style={[styles.charCount, { color: theme.textTertiary }]}>
                  {formData.description.length}/2,000
                </Text>
              </View>
              <TextInput
                style={[inputStyle, styles.textArea]}
                placeholder="Describe the unit, shared facilities, water and electricity arrangements, security, and any house rules."
                value={formData.description}
                onChangeText={(text) => handleChange("description", text.slice(0, 2000))}
                multiline
                numberOfLines={5}
                maxLength={2000}
                textAlignVertical="top"
                placeholderTextColor={isDark ? "#6E8276" : "#8A9991"}
              />
              <Text style={[styles.microHelper, { color: theme.textSecondary }]}>
                Do not include facilities or services unless they are available to this unit.
              </Text>
            </View>
          </View>
        );

      case 2:
        return (
          <View style={styles.stepContainer}>
            <View style={styles.stepTitleBlock}>
              <Text style={[styles.stepHeading, { color: theme.text }]}>
                Where is the unit?
              </Text>
              <Text style={[styles.stepSubheading, { color: theme.textSecondary }]}>
                First choose or name the lodge/compound. Then identify the rentable room or flat and its exact area.
              </Text>
            </View>

            <Text style={[styles.fieldLabel, { color: theme.text, marginBottom: 8 }]}>Lodge or compound</Text>
            <Text style={[styles.microHelper, { color: theme.textSecondary, marginBottom: 8, marginTop: -4 }]}>
              A building can contain several rentable units. You are listing one unit below.
            </Text>
            {buildingsFailed ? (
              <View style={[styles.inlineNotice, { backgroundColor: theme.surfaceVariant, borderColor: theme.border }]}>
                <MaterialIcons name="info-outline" size={18} color={theme.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.inlineNoticeTitle, { color: theme.text }]}>Couldn’t load your saved buildings</Text>
                  <Text style={[styles.inlineNoticeText, { color: theme.textSecondary }]}>You can add a new building below. If a building you already listed is missing, retry or contact Kampus support.</Text>
                </View>
                <TouchableOpacity onPress={() => refetchBuildings()} accessibilityRole="button" accessibilityLabel="Retry loading buildings">
                  <Text style={[styles.inlineNoticeAction, { color: theme.primary }]}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : !isLoadingBuildings && buildings.length === 0 ? (
              <Text style={[styles.microHelper, { color: theme.textSecondary, marginBottom: 8 }]}>
                No buildings yet. Your first listing will create one automatically.
              </Text>
            ) : null}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.campusChipsContainer}>
              <TouchableOpacity
                style={[styles.campusChip, { backgroundColor: selectedBuildingId ? theme.surface : theme.accent, borderColor: selectedBuildingId ? theme.border : theme.accent }]}
                onPress={() => selectBuilding(null)}
              >
                <Text style={[styles.campusChipText, { color: selectedBuildingId ? theme.text : theme.buttonText }]}>＋ New building</Text>
              </TouchableOpacity>
              {buildings.map((building) => {
                const active = building.id === selectedBuildingId;
                const areaLabel = FUTMINNA_AREAS.find((area) => area.id === building.campusArea)?.name;
                return (
                  <TouchableOpacity
                    key={building.id}
                    style={[styles.campusChip, { backgroundColor: active ? theme.accent : theme.surface, borderColor: active ? theme.accent : theme.border }]}
                    onPress={() => selectBuilding(building)}
                  >
                    <Text style={[styles.campusChipText, { color: active ? theme.buttonText : theme.text }]}>
                      {[building.name || building.address || "Building", areaLabel, `${building.unitCount ?? 0} units`].filter(Boolean).join(" · ")}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            {selectedBuilding ? (
                <Text style={[styles.stepSubheading, { color: theme.textSecondary, marginTop: 4 }]}>This unit will be grouped with the other listings in this building.</Text>
            ) : (
              <View style={styles.formGroup}>
                <Text style={[styles.fieldLabel, { color: theme.text }]}>Building name (optional)</Text>
                <TextInput
                  style={inputStyle}
                  value={buildingName}
                  onChangeText={(text) => setBuildingName(text.slice(0, 255))}
                  placeholder="e.g. Royal Emerald Lodge"
                  maxLength={255}
                  placeholderTextColor={isDark ? "#6E8276" : "#8A9991"}
                />
              </View>
            )}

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
                          ? theme.accent
                          : theme.surface,
                        borderColor: isSelected ? theme.accent : theme.border,
                      },
                    ]}
                    onPress={() => { if (!campusLocked) handleCampusSelect(c.name); }}
                    disabled={campusLocked}
                    activeOpacity={0.75}
                  >
                    {isSelected && (
                      <MaterialIcons name="check" size={14} color={theme.buttonText} />
                    )}
                    <Text
                      style={[
                        styles.campusChipText,
                        {
                          color: isSelected ? theme.buttonText : theme.text,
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
            <View style={[styles.campusChipsContainer, { marginBottom: 12 }]}>
              {FUTMINNA_AREAS.filter((area) => area.campusGroup === selectedCampusGroup).map((area) => {
                const isSelected = selectedArea === area.id;
                const isLockedToBuilding = Boolean(selectedBuilding?.campusArea);
                return (
                  <TouchableOpacity
                    key={area.id}
                    style={[
                      styles.campusChip,
                      {
                        backgroundColor: isSelected ? theme.accent : theme.surface,
                        borderColor: isSelected ? theme.accent : theme.border,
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
                          color: isSelected ? theme.buttonText : theme.text,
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
                onChangeText={(text) => handleChange("address", text.slice(0, 500))}
                maxLength={500}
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
                  onChangeText={(text) => handleChange("unitLabel", text.slice(0, 120))}
                  maxLength={120}
                placeholderTextColor={isDark ? "#6E8276" : "#8A9991"}
              />
            </View>

            <View style={styles.row}>
              <View style={[styles.formGroup, styles.flex1]}>
                <Text style={[styles.fieldLabel, { color: theme.text }]}>City *</Text>
                <TextInput
                  style={inputStyle}
                  value={formData.city}
                  onChangeText={(text) => handleChange("city", text.slice(0, 100))}
                  maxLength={100}
                  editable={!selectedBuilding}
                  placeholderTextColor={isDark ? "#6E8276" : "#8A9991"}
                />
              </View>
              <View style={[styles.formGroup, styles.flex1]}>
                <Text style={[styles.fieldLabel, { color: theme.text }]}>State *</Text>
                <TextInput
                  style={inputStyle}
                  value={formData.state}
                  onChangeText={(text) => handleChange("state", text.slice(0, 100))}
                  maxLength={100}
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
                Set rent and occupancy
              </Text>
              <Text style={[styles.stepSubheading, { color: theme.textSecondary }]}>
                Enter the yearly rent for this unit and the maximum number of students who may live in it.
              </Text>
            </View>

            <View
              style={[
                styles.escrowCallout,
                {
                  backgroundColor: theme.accentLight,
                  borderColor: theme.border,
                },
              ]}
            >
              <MaterialIcons name="info-outline" size={22} color={theme.accent} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.escrowCalloutTitle, { color: theme.text }]}>
                  Booking updates
                </Text>
                <Text style={[styles.escrowCalloutText, { color: theme.textSecondary }]}>
                  Kampus shows booking and inspection status. Payment and payout options depend on the provider currently enabled for Kampus.
                </Text>
              </View>
            </View>

            {/* Annual Rent Input */}
            <View style={styles.formGroup}>
              <Text style={[styles.fieldLabel, { color: theme.text }]}>
                Annual rent (₦) *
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
                Enter the rent for one full academic session.
              </Text>
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.fieldLabel, { color: theme.text }]}>
                Your agent fee (%)
              </Text>
              <TextInput
                style={inputStyle}
                placeholder="0"
                value={formData.agentFeePercent}
                onChangeText={(text) => handleNumberChange("agentFeePercent", text.replace(/[^0-9.]/g, ""))}
                keyboardType="decimal-pad"
                maxLength={4}
                placeholderTextColor={isDark ? "#6E8276" : "#8A9991"}
              />
              <Text style={[styles.microHelper, { color: theme.textSecondary }]}>
                Optional, capped at 10% of rent. Students see this fee before booking.
              </Text>
            </View>

            {/* Rooms and Capacity */}
            <View style={styles.row}>
              <View style={[styles.formGroup, styles.flex1]}>
                <Text style={[styles.fieldLabel, { color: theme.text }]}>
                  Rooms or bedrooms in this unit *
                </Text>
                <TextInput
                  style={inputStyle}
                  value={formData.numberOfRooms}
                  onChangeText={(text) => handleChange("numberOfRooms", text.replace(/[^\d]/g, ""))}
                  keyboardType="numeric"
                  placeholder="e.g. 1"
                  placeholderTextColor={isDark ? "#6E8276" : "#8A9991"}
                />
              </View>
              <View style={[styles.formGroup, styles.flex1]}>
                <Text style={[styles.fieldLabel, { color: theme.text }]}>
                  Maximum students *
                </Text>
                <TextInput
                  style={inputStyle}
                  value={formData.capacity}
                  onChangeText={(text) => handleChange("capacity", text.replace(/[^\d]/g, ""))}
                  keyboardType="numeric"
                  placeholder="e.g. 1"
                  placeholderTextColor={isDark ? "#6E8276" : "#8A9991"}
                />
              </View>
            </View>
            <Text style={[styles.microHelper, { color: theme.textSecondary, marginTop: -10 }]}>
              Use whole numbers from 1 to 1,000. Capacity means the maximum residents for this unit.
            </Text>

          </View>
        );

      case 4:
        return (
          <View style={styles.stepContainer}>
            <View style={styles.stepTitleBlock}>
              <Text style={[styles.stepHeading, { color: theme.text }]}>
                What does this unit have?
              </Text>
              <Text style={[styles.stepSubheading, { color: theme.textSecondary }]}>
                Select only amenities students can use. This step is optional; leave everything unselected if none apply.
              </Text>
            </View>

            {isAmenitiesLoading ? (
              <ActivityIndicator size="small" color={theme.primary} />
            ) : amenities.length ? (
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
                            ? theme.accentLight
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
            ) : (
              <Text style={[styles.stepSubheading, { color: theme.textSecondary }]}>
                There are no amenity options available right now. You can continue and add them to your listing later.
              </Text>
            )}
          </View>
        );

      case 5:
        return (
          <View style={styles.stepContainer}>
            <View style={styles.stepTitleBlock}>
              <Text style={[styles.stepHeading, { color: theme.text }]}>
                Add photos of the unit
              </Text>
              <Text style={[styles.stepSubheading, { color: theme.textSecondary }]}>
                Add at least one clear photo of the room or flat. You can add up to 10. Choose the first photo students should see as the cover.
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
              disabled={isPreparingImages || selectedImages.length >= 10}
              activeOpacity={0.8}
            >
              <View style={[styles.uploadIconCircle, { backgroundColor: theme.primaryLight }]}>
                <MaterialIcons name="add-a-photo" size={26} color={theme.primary} />
              </View>
              <Text style={[styles.uploadButtonText, { color: theme.text }]}>
                {isPreparingImages ? "Preparing photos…" : selectedImages.length >= 10 ? "10 photos added" : "Choose photos"}
              </Text>
              <Text style={[styles.uploadSubtext, { color: theme.textSecondary }]}>
                {selectedImages.length}/10 photos added · Tap a photo to set it as cover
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
                          ? theme.success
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
      {/* Keep navigation and progress visible without repeating the exit action. */}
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
                      isCompleted || isCurrent ? theme.accent : theme.surfaceVariant,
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

        <View style={styles.headerBtn} />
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
              backgroundColor: theme.button,
              flex: currentStep === 1 ? 1 : 1.6,
            },
            shadows.subtle,
          ]}
          onPress={currentStep === TOTAL_STEPS ? handleSubmit : handleNext}
          disabled={isUploadingAnyImage}
          activeOpacity={0.85}
        >
          {isUploadingAnyImage ? (
            <>
              <ActivityIndicator size="small" color={theme.buttonText} />
              <Text style={[styles.nextBtnText, { color: theme.buttonText }]}>Uploading photos & publishing…</Text>
            </>
          ) : (
            <>
              <Text style={[styles.nextBtnText, { color: theme.buttonText }]}>
                {currentStep === TOTAL_STEPS ? "Publish unit" : "Continue"}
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

  // Category Cards
  categoryPicker: {
    marginBottom: 18,
  },
  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  categoryCard: {
    width: "48%",
    minHeight: 102,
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
    lineHeight: 18,
    paddingRight: 14,
  },
  categoryCopy: {
    alignItems: "flex-start",
    gap: 3,
    maxWidth: "100%",
  },
  categoryCardDetail: {
    fontSize: 11,
    lineHeight: 15,
  },
  categorySelectedIcon: {
    position: "absolute",
    top: 11,
    right: 11,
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

  inlineNotice: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: 8,
    marginBottom: 12,
  },
  inlineNoticeTitle: {
    fontSize: 12,
    fontFamily: typography.fonts.bold,
  },
  inlineNoticeText: {
    fontSize: 11,
    fontFamily: typography.fonts.regular,
    lineHeight: 15,
    marginTop: 2,
  },
  inlineNoticeAction: {
    fontSize: 12,
    fontFamily: typography.fonts.bold,
    paddingHorizontal: 4,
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
