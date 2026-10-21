import {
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
import { formatCurrency } from "@/utils/formatters";
import { MaterialIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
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

const CATEGORIES = [
  { key: "lodge", label: "Self-contain / Lodge", icon: "home" },
  { key: "room", label: "Single Room", icon: "meeting-room" },
  { key: "apartment", label: "Flat / Apartment", icon: "apartment" },
  { key: "hostel", label: "Hostel Bedspace", icon: "hotel" },
];

const CAMPUSES = [
  { name: "FUTMINNA (Gidan Kwano)", city: "Minna", state: "Niger", lat: 9.5333, lng: 6.4501 },
  { name: "FUTMINNA (Bosso)", city: "Minna", state: "Niger", lat: 9.6178, lng: 6.5441 },
  { name: "UNILAG (Akoka)", city: "Yaba", state: "Lagos", lat: 6.5158, lng: 3.3898 },
  { name: "FUTO (Owerri)", city: "Owerri", state: "Imo", lat: 5.3867, lng: 6.9926 },
  { name: "UNIBEN (Ugbowo)", city: "Benin City", state: "Edo", lat: 6.4025, lng: 5.6174 },
  { name: "UI (Ibadan)", city: "Ibadan", state: "Oyo", lat: 7.4443, lng: 3.9003 },
  { name: "OAU (Ile-Ife)", city: "Ile-Ife", state: "Osun", lat: 7.5185, lng: 4.5284 },
  { name: "Other University Campus", city: "", state: "", lat: 9.0820, lng: 8.6753 },
];

const DISTANCE_PRESETS = [
  { label: "< 1 km (Walking)", value: "0.8" },
  { label: "1 - 2 km (Short ride)", value: "1.5" },
  { label: "3 - 5 km", value: "3.5" },
  { label: "5+ km", value: "6.0" },
];

const QUICK_TITLE_SUGGESTIONS = [
  "Executive Self-contain near Campus Gate",
  "Spacious Single Room at Bosso",
  "Modern Serviced Flat with Water & Light",
  "Affordable Student Bedspace / Hostel",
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
  const [updateProperty, { isLoading: isSaving }] = useUpdatePropertyMutation();

  const [currentStep, setCurrentStep] = useState(1);
  const [selectedCampus, setSelectedCampus] = useState(CAMPUSES[0].name);

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    category: "lodge",
    address: "",
    city: "",
    state: "",
    rent: "",
    serviceFee: "",
    numberOfRooms: "1",
    capacity: "1",
    distanceToCampus: "1.0",
    latitude: "",
    longitude: "",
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

  // Populate data when property is fetched
  useEffect(() => {
    if (!property) return;

    setFormData({
      title: property.title ?? "",
      description: property.description ?? "",
      category: String(property.category ?? "lodge").toLowerCase(),
      address: property.address ?? "",
      city: property.city ?? "",
      state: property.state ?? "",
      rent: property.rent ? String(property.rent) : "",
      serviceFee: property.serviceFee ? String(property.serviceFee) : "",
      numberOfRooms: property.numberOfRooms ? String(property.numberOfRooms) : "1",
      capacity: property.capacity ? String(property.capacity) : "1",
      distanceToCampus: property.distanceToCampus
        ? String(property.distanceToCampus)
        : "1.0",
      latitude: property.latitude ? String(property.latitude) : "",
      longitude: property.longitude ? String(property.longitude) : "",
    });

    // Detect campus match if any
    const matchedCampus = CAMPUSES.find(
      (c) =>
        c.city.toLowerCase() === (property.city || "").toLowerCase() &&
        c.state.toLowerCase() === (property.state || "").toLowerCase(),
    );
    if (matchedCampus) {
      setSelectedCampus(matchedCampus.name);
    } else {
      setSelectedCampus(CAMPUSES[CAMPUSES.length - 1].name);
    }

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
  }, [property]);

  const handleChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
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
    if (campus.city) {
      setFormData((prev) => ({
        ...prev,
        city: campus.city,
        state: campus.state,
        latitude: String(campus.lat),
        longitude: String(campus.lng),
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

  const handleIncrement = (field: "numberOfRooms" | "capacity") => {
    Haptics.selectionAsync().catch(() => {});
    setFormData((prev) => ({
      ...prev,
      [field]: String(Math.max(1, (parseInt(prev[field], 10) || 1) + 1)),
    }));
  };

  const handleDecrement = (field: "numberOfRooms" | "capacity") => {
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
        title: formData.title.trim(),
        description: formData.description.trim(),
        category: formData.category.trim(),
        address: formData.address.trim(),
        city: formData.city.trim(),
        state: formData.state.trim(),
        rent: Number(formData.rent),
        serviceFee: formData.serviceFee ? Number(formData.serviceFee) : undefined,
        numberOfRooms: Number(formData.numberOfRooms) || 1,
        capacity: Number(formData.capacity) || 1,
        distanceToCampus: formData.distanceToCampus
          ? Number(formData.distanceToCampus)
          : undefined,
        latitude: formData.latitude ? Number(formData.latitude) : undefined,
        longitude: formData.longitude ? Number(formData.longitude) : undefined,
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
        style={[styles.container, { backgroundColor: isDark ? "#0A100D" : "#FAF8F5" }]}
      >
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text
            style={[
              styles.loadingText,
              { color: isDark ? "#9CA3AF" : "#6B7280" },
            ]}
          >
            Loading property details...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const parsedRent = Number(formData.rent) || 0;
  const parsedService = Number(formData.serviceFee) || 0;
  const totalCost = parsedRent + parsedService;

  return (
    <SafeAreaView
      style={[
        styles.container,
        { backgroundColor: isDark ? "#0A100D" : "#FAF8F5" },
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
            { borderBottomColor: isDark ? "#1F2F27" : "#E5E7EB" },
          ]}
        >
          <View style={styles.headerLeft}>
            <TouchableOpacity
              style={[
                styles.backCircleBtn,
                {
                  backgroundColor: isDark ? "#17221C" : "#FFFFFF",
                  borderColor: isDark ? "#24372D" : "#E5E7EB",
                },
              ]}
              onPress={() => router.back()}
              activeOpacity={0.7}
            >
              <MaterialIcons
                name="arrow-back"
                size={20}
                color={isDark ? "#F3F4F6" : "#111827"}
              />
            </TouchableOpacity>

            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text
                style={[
                  styles.headerTitle,
                  { color: isDark ? "#F3F4F6" : "#111827" },
                ]}
                numberOfLines={1}
              >
                Edit Property
              </Text>
              <Text
                style={[
                  styles.headerSubtitle,
                  { color: isDark ? "#9CA3AF" : "#6B7280" },
                ]}
                numberOfLines={1}
              >
                {formData.title || "Editing Lodge Specs"}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={[
              styles.headerSavePill,
              { backgroundColor: theme.primary },
            ]}
            onPress={handleSubmit}
            disabled={isSaving || isUploadingAnyImage}
            activeOpacity={0.8}
          >
            {isSaving || isUploadingAnyImage ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <MaterialIcons name="check" size={16} color="#FFFFFF" />
                <Text style={styles.headerSavePillText}>Save</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Section Navigation Tabs (Click any to jump!) */}
        <View
          style={[
            styles.stepTabsWrapper,
            { borderBottomColor: isDark ? "#1F2F27" : "#E5E7EB" },
          ]}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.stepTabsScroll}
          >
            {STEPS.map((step) => {
              const isSelected = currentStep === step.id;
              return (
                <TouchableOpacity
                  key={step.id}
                  style={[
                    styles.stepTabChip,
                    {
                      backgroundColor: isSelected
                        ? theme.primary
                        : isDark
                          ? "#17221C"
                          : "#FFFFFF",
                      borderColor: isSelected
                        ? theme.primary
                        : isDark
                          ? "#24372D"
                          : "#E5E7EB",
                    },
                  ]}
                  onPress={() => handleStepJump(step.id)}
                  activeOpacity={0.8}
                >
                  <MaterialIcons
                    name={step.icon as any}
                    size={15}
                    color={
                      isSelected
                        ? "#FFFFFF"
                        : isDark
                          ? "#9CA3AF"
                          : "#6B7280"
                    }
                  />
                  <Text
                    style={[
                      styles.stepTabChipText,
                      {
                        color: isSelected
                          ? "#FFFFFF"
                          : isDark
                            ? "#F3F4F6"
                            : "#374151",
                        fontFamily: isSelected
                          ? typography.fonts.bold
                          : typography.fonts.medium,
                      },
                    ]}
                  >
                    {step.id}. {step.title}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Micro Progress Bar */}
          <View
            style={[
              styles.progressTrack,
              { backgroundColor: isDark ? "#1F2F27" : "#E5E7EB" },
            ]}
          >
            <View
              style={[
                styles.progressFill,
                {
                  backgroundColor: theme.primary,
                  width: `${(currentStep / STEPS.length) * 100}%`,
                },
              ]}
            />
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
                    backgroundColor: isDark ? "#17221C" : "#FFFFFF",
                    borderColor: isDark ? "#24372D" : "#E5E7EB",
                  },
                  shadows.subtle,
                ]}
              >
                <Text
                  style={[
                    styles.sectionHeaderLabel,
                    { color: isDark ? "#F3F4F6" : "#111827" },
                  ]}
                >
                  Property Category *
                </Text>
                <Text
                  style={[
                    styles.sectionSubLabel,
                    { color: isDark ? "#9CA3AF" : "#6B7280" },
                  ]}
                >
                  Choose the structural accommodation type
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
                              ? isDark
                                ? "#1A3D2F"
                                : "#E8F5EF"
                              : isDark
                                ? "#111814"
                                : "#F9FAFB",
                            borderColor: isSelected
                              ? theme.primary
                              : isDark
                                ? "#24372D"
                                : "#E5E7EB",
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
                              ? theme.primary
                              : isDark
                                ? "#9CA3AF"
                                : "#6B7280"
                          }
                        />
                        <Text
                          style={[
                            styles.categoryLabel,
                            {
                              color: isSelected
                                ? theme.primary
                                : isDark
                                  ? "#F3F4F6"
                                  : "#374151",
                              fontFamily: isSelected
                                ? typography.fonts.bold
                                : typography.fonts.medium,
                            },
                          ]}
                        >
                          {cat.label}
                        </Text>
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
                    backgroundColor: isDark ? "#17221C" : "#FFFFFF",
                    borderColor: isDark ? "#24372D" : "#E5E7EB",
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
                        { color: isDark ? "#F3F4F6" : "#111827" },
                      ]}
                    >
                      Property Title *
                    </Text>
                    <Text
                      style={[
                        styles.counterText,
                        { color: isDark ? "#9CA3AF" : "#6B7280" },
                      ]}
                    >
                      {formData.title.length}/80
                    </Text>
                  </View>
                  <TextInput
                    style={[
                      styles.textInput,
                      {
                        backgroundColor: isDark ? "#111814" : "#F9FAFB",
                        borderColor: isDark ? "#24372D" : "#E5E7EB",
                        color: isDark ? "#F3F4F6" : "#111827",
                      },
                    ]}
                    placeholder="e.g. Executive Self-contain near Gate"
                    placeholderTextColor={isDark ? "#6B7280" : "#9CA3AF"}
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
                            backgroundColor: isDark ? "#1A2E24" : "#EBF5F0",
                            borderColor: isDark ? "#2A4E3D" : "#D1E7DD",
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
                        { color: isDark ? "#F3F4F6" : "#111827" },
                      ]}
                    >
                      Detailed Description *
                    </Text>
                    <Text
                      style={[
                        styles.counterText,
                        { color: isDark ? "#9CA3AF" : "#6B7280" },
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
                        backgroundColor: isDark ? "#111814" : "#F9FAFB",
                        borderColor: isDark ? "#24372D" : "#E5E7EB",
                        color: isDark ? "#F3F4F6" : "#111827",
                      },
                    ]}
                    placeholder="Describe room layout, water/light reliability, security, and hostel environment..."
                    placeholderTextColor={isDark ? "#6B7280" : "#9CA3AF"}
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
                      { color: isDark ? "#9CA3AF" : "#6B7280" },
                    ]}
                  >
                    Tap to add standard student lodge highlights:
                  </Text>
                  <View style={styles.rulesChipsGrid}>
                    {QUICK_RULE_SUGGESTIONS.map((rule) => (
                      <TouchableOpacity
                        key={rule}
                        style={[
                          styles.rulePill,
                          {
                            backgroundColor: isDark ? "#1A2E24" : "#EBF5F0",
                            borderColor: isDark ? "#2A4E3D" : "#D1E7DD",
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
              {/* Target Campus Card */}
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: isDark ? "#17221C" : "#FFFFFF",
                    borderColor: isDark ? "#24372D" : "#E5E7EB",
                  },
                  shadows.subtle,
                ]}
              >
                <Text
                  style={[
                    styles.sectionHeaderLabel,
                    { color: isDark ? "#F3F4F6" : "#111827" },
                  ]}
                >
                  Nearby Campus *
                </Text>
                <Text
                  style={[
                    styles.sectionSubLabel,
                    { color: isDark ? "#9CA3AF" : "#6B7280" },
                  ]}
                >
                  Select the institution where students search for your lodge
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
                              ? theme.primary
                              : isDark
                                ? "#111814"
                                : "#F3F4F6",
                            borderColor: isSelected
                              ? theme.primary
                              : isDark
                                ? "#24372D"
                                : "#E5E7EB",
                          },
                        ]}
                        onPress={() => handleCampusSelect(c)}
                      >
                        <Text
                          style={[
                            styles.campusChipText,
                            {
                              color: isSelected
                                ? "#FFFFFF"
                                : isDark
                                  ? "#D1D5DB"
                                  : "#374151",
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

              {/* Physical Address Card */}
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: isDark ? "#17221C" : "#FFFFFF",
                    borderColor: isDark ? "#24372D" : "#E5E7EB",
                  },
                  shadows.subtle,
                ]}
              >
                <View style={styles.formGroup}>
                  <Text
                    style={[
                      styles.inputLabel,
                      { color: isDark ? "#F3F4F6" : "#111827" },
                    ]}
                  >
                    Street Address & Landmark *
                  </Text>
                  <TextInput
                    style={[
                      styles.textInput,
                      {
                        backgroundColor: isDark ? "#111814" : "#F9FAFB",
                        borderColor: isDark ? "#24372D" : "#E5E7EB",
                        color: isDark ? "#F3F4F6" : "#111827",
                      },
                    ]}
                    placeholder="e.g. 14 Bosso Road, Behind School Gate"
                    placeholderTextColor={isDark ? "#6B7280" : "#9CA3AF"}
                    value={formData.address}
                    onChangeText={(text) => handleChange("address", text)}
                  />
                </View>

                {/* City & State Row */}
                <View style={styles.twoColumnRow}>
                  <View style={[styles.formGroup, { flex: 1 }]}>
                    <Text
                      style={[
                        styles.inputLabel,
                        { color: isDark ? "#F3F4F6" : "#111827" },
                      ]}
                    >
                      City *
                    </Text>
                    <TextInput
                      style={[
                        styles.textInput,
                        {
                          backgroundColor: isDark ? "#111814" : "#F9FAFB",
                          borderColor: isDark ? "#24372D" : "#E5E7EB",
                          color: isDark ? "#F3F4F6" : "#111827",
                        },
                      ]}
                      placeholder="e.g. Minna"
                      placeholderTextColor={isDark ? "#6B7280" : "#9CA3AF"}
                      value={formData.city}
                      onChangeText={(text) => handleChange("city", text)}
                    />
                  </View>

                  <View style={[styles.formGroup, { flex: 1 }]}>
                    <Text
                      style={[
                        styles.inputLabel,
                        { color: isDark ? "#F3F4F6" : "#111827" },
                      ]}
                    >
                      State *
                    </Text>
                    <TextInput
                      style={[
                        styles.textInput,
                        {
                          backgroundColor: isDark ? "#111814" : "#F9FAFB",
                          borderColor: isDark ? "#24372D" : "#E5E7EB",
                          color: isDark ? "#F3F4F6" : "#111827",
                        },
                      ]}
                      placeholder="e.g. Niger"
                      placeholderTextColor={isDark ? "#6B7280" : "#9CA3AF"}
                      value={formData.state}
                      onChangeText={(text) => handleChange("state", text)}
                    />
                  </View>
                </View>

                {/* Distance Presets */}
                <View style={[styles.formGroup, { marginBottom: 0 }]}>
                  <Text
                    style={[
                      styles.inputLabel,
                      { color: isDark ? "#F3F4F6" : "#111827" },
                    ]}
                  >
                    Distance to Campus (km)
                  </Text>
                  <TextInput
                    style={[
                      styles.textInput,
                      {
                        backgroundColor: isDark ? "#111814" : "#F9FAFB",
                        borderColor: isDark ? "#24372D" : "#E5E7EB",
                        color: isDark ? "#F3F4F6" : "#111827",
                      },
                    ]}
                    placeholder="1.5"
                    placeholderTextColor={isDark ? "#6B7280" : "#9CA3AF"}
                    value={formData.distanceToCampus}
                    onChangeText={(text) => handleChange("distanceToCampus", text)}
                    keyboardType="numeric"
                  />

                  <View style={styles.presetButtonsRow}>
                    {DISTANCE_PRESETS.map((preset) => (
                      <TouchableOpacity
                        key={preset.value}
                        style={[
                          styles.presetChip,
                          {
                            backgroundColor:
                              formData.distanceToCampus === preset.value
                                ? theme.primary
                                : isDark
                                  ? "#1A2E24"
                                  : "#EBF5F0",
                            borderColor:
                              formData.distanceToCampus === preset.value
                                ? theme.primary
                                : isDark
                                  ? "#2A4E3D"
                                  : "#D1E7DD",
                          },
                        ]}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          handleChange("distanceToCampus", preset.value);
                        }}
                      >
                        <Text
                          style={[
                            styles.presetChipText,
                            {
                              color:
                                formData.distanceToCampus === preset.value
                                  ? "#FFFFFF"
                                  : theme.primary,
                            },
                          ]}
                        >
                          {preset.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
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
                    backgroundColor: isDark ? "#17221C" : "#FFFFFF",
                    borderColor: isDark ? "#24372D" : "#E5E7EB",
                  },
                  shadows.subtle,
                ]}
              >
                {/* Annual Rent Input */}
                <View style={styles.formGroup}>
                  <Text
                    style={[
                      styles.inputLabel,
                      { color: isDark ? "#F3F4F6" : "#111827" },
                    ]}
                  >
                    Annual Rent per Academic Session (₦) *
                  </Text>
                  <View
                    style={[
                      styles.currencyInputContainer,
                      {
                        backgroundColor: isDark ? "#111814" : "#F9FAFB",
                        borderColor: isDark ? "#24372D" : "#E5E7EB",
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
                        { color: isDark ? "#F3F4F6" : "#111827" },
                      ]}
                      placeholder="e.g. 250,000"
                      placeholderTextColor={isDark ? "#6B7280" : "#9CA3AF"}
                      value={formatNumberInput(formData.rent)}
                      onChangeText={(text) => handleNumberChange("rent", text)}
                      keyboardType="numeric"
                    />
                  </View>
                  <Text
                    style={[
                      styles.fieldExplainer,
                      { color: isDark ? "#9CA3AF" : "#6B7280" },
                    ]}
                  >
                    Protected in Kampus Escrow until student inspection check-in
                  </Text>
                </View>

                {/* Service / Caution Fee */}
                <View style={styles.formGroup}>
                  <Text
                    style={[
                      styles.inputLabel,
                      { color: isDark ? "#F3F4F6" : "#111827" },
                    ]}
                  >
                    Service / Caution Fee (₦) (Optional)
                  </Text>
                  <View
                    style={[
                      styles.currencyInputContainer,
                      {
                        backgroundColor: isDark ? "#111814" : "#F9FAFB",
                        borderColor: isDark ? "#24372D" : "#E5E7EB",
                      },
                    ]}
                  >
                    <View style={styles.currencyPrefix}>
                      <Text
                        style={[
                          styles.currencySymbol,
                          { color: isDark ? "#9CA3AF" : "#6B7280" },
                        ]}
                      >
                        ₦
                      </Text>
                    </View>
                    <TextInput
                      style={[
                        styles.currencyTextInput,
                        { color: isDark ? "#F3F4F6" : "#111827" },
                      ]}
                      placeholder="e.g. 25,000"
                      placeholderTextColor={isDark ? "#6B7280" : "#9CA3AF"}
                      value={formatNumberInput(formData.serviceFee)}
                      onChangeText={(text) =>
                        handleNumberChange("serviceFee", text)
                      }
                      keyboardType="numeric"
                    />
                  </View>
                </View>

                {/* Steppers: Rooms & Capacity */}
                <View style={styles.steppersRow}>
                  {/* Number of Rooms */}
                  <View style={styles.stepperBox}>
                    <Text
                      style={[
                        styles.inputLabel,
                        { color: isDark ? "#F3F4F6" : "#111827" },
                      ]}
                    >
                      Number of Rooms *
                    </Text>
                    <View style={styles.stepperControl}>
                      <TouchableOpacity
                        style={[
                          styles.stepperBtn,
                          { backgroundColor: isDark ? "#1F2F27" : "#F3F4F6" },
                        ]}
                        onPress={() => handleDecrement("numberOfRooms")}
                      >
                        <MaterialIcons
                          name="remove"
                          size={18}
                          color={isDark ? "#F3F4F6" : "#111827"}
                        />
                      </TouchableOpacity>
                      <Text
                        style={[
                          styles.stepperValueText,
                          { color: isDark ? "#F3F4F6" : "#111827" },
                        ]}
                      >
                        {formData.numberOfRooms}
                      </Text>
                      <TouchableOpacity
                        style={[
                          styles.stepperBtn,
                          { backgroundColor: isDark ? "#1F2F27" : "#F3F4F6" },
                        ]}
                        onPress={() => handleIncrement("numberOfRooms")}
                      >
                        <MaterialIcons
                          name="add"
                          size={18}
                          color={isDark ? "#F3F4F6" : "#111827"}
                        />
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Student Capacity */}
                  <View style={styles.stepperBox}>
                    <Text
                      style={[
                        styles.inputLabel,
                        { color: isDark ? "#F3F4F6" : "#111827" },
                      ]}
                    >
                      Student Capacity *
                    </Text>
                    <View style={styles.stepperControl}>
                      <TouchableOpacity
                        style={[
                          styles.stepperBtn,
                          { backgroundColor: isDark ? "#1F2F27" : "#F3F4F6" },
                        ]}
                        onPress={() => handleDecrement("capacity")}
                      >
                        <MaterialIcons
                          name="remove"
                          size={18}
                          color={isDark ? "#F3F4F6" : "#111827"}
                        />
                      </TouchableOpacity>
                      <Text
                        style={[
                          styles.stepperValueText,
                          { color: isDark ? "#F3F4F6" : "#111827" },
                        ]}
                      >
                        {formData.capacity}
                      </Text>
                      <TouchableOpacity
                        style={[
                          styles.stepperBtn,
                          { backgroundColor: isDark ? "#1F2F27" : "#F3F4F6" },
                        ]}
                        onPress={() => handleIncrement("capacity")}
                      >
                        <MaterialIcons
                          name="add"
                          size={18}
                          color={isDark ? "#F3F4F6" : "#111827"}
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
                      backgroundColor: isDark ? "#102319" : "#F2F9F6",
                      borderColor: isDark ? "#1C4331" : "#CFE8DC",
                    },
                  ]}
                >
                  <View style={styles.summaryItemRow}>
                    <Text
                      style={[
                        styles.summaryItemLabel,
                        { color: isDark ? "#9CA3AF" : "#6B7280" },
                      ]}
                    >
                      Session Rent:
                    </Text>
                    <Text
                      style={[
                        styles.summaryItemValue,
                        { color: isDark ? "#F3F4F6" : "#111827" },
                      ]}
                    >
                      {formatCurrency(parsedRent)}
                    </Text>
                  </View>

                  {parsedService > 0 && (
                    <View style={styles.summaryItemRow}>
                      <Text
                        style={[
                          styles.summaryItemLabel,
                          { color: isDark ? "#9CA3AF" : "#6B7280" },
                        ]}
                      >
                        Service & Caution Fee:
                      </Text>
                      <Text
                        style={[
                          styles.summaryItemValue,
                          { color: isDark ? "#F3F4F6" : "#111827" },
                        ]}
                      >
                        {formatCurrency(parsedService)}
                      </Text>
                    </View>
                  )}

                  <View
                    style={[
                      styles.summaryDivider,
                      { backgroundColor: isDark ? "#1C4331" : "#CFE8DC" },
                    ]}
                  />

                  <View style={styles.summaryItemRow}>
                    <Text
                      style={[
                        styles.summaryTotalLabel,
                        { color: isDark ? "#A7F3D0" : "#0E4D38" },
                      ]}
                    >
                      Total Student Check-in Cost:
                    </Text>
                    <Text
                      style={[
                        styles.summaryTotalValue,
                        { color: isDark ? "#A7F3D0" : "#0E4D38" },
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
                    backgroundColor: isDark ? "#17221C" : "#FFFFFF",
                    borderColor: isDark ? "#24372D" : "#E5E7EB",
                  },
                  shadows.subtle,
                ]}
              >
                <View style={styles.amenityHeaderRow}>
                  <View>
                    <Text
                      style={[
                        styles.sectionHeaderLabel,
                        { color: isDark ? "#F3F4F6" : "#111827" },
                      ]}
                    >
                      Lodge Amenities
                    </Text>
                    <Text
                      style={[
                        styles.sectionSubLabel,
                        { color: isDark ? "#9CA3AF" : "#6B7280" },
                      ]}
                    >
                      Highlight verified features student tenants enjoy
                    </Text>
                  </View>

                  <View style={styles.countBadgePill}>
                    <Text style={styles.countBadgePillText}>
                      {selectedAmenities.length} Selected
                    </Text>
                  </View>
                </View>

                {isAmenitiesLoading ? (
                  <View style={styles.amenitiesLoader}>
                    <ActivityIndicator size="small" color={theme.primary} />
                    <Text
                      style={{
                        color: isDark ? "#9CA3AF" : "#6B7280",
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
                                ? isDark
                                  ? "#1A3D2F"
                                  : "#E8F5EF"
                              : isDark
                                ? "#111814"
                                : "#F9FAFB",
                              borderColor: isSelected
                                ? theme.primary
                                : isDark
                                  ? "#24372D"
                                  : "#E5E7EB",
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
                              isSelected ? theme.primary : isDark ? "#6B7280" : "#9CA3AF"
                            }
                          />
                          <Text
                            style={[
                              styles.amenityTileText,
                              {
                                color: isSelected
                                  ? theme.primary
                                  : isDark
                                    ? "#F3F4F6"
                                    : "#374151",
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
                    backgroundColor: isDark ? "#17221C" : "#FFFFFF",
                    borderColor: isDark ? "#24372D" : "#E5E7EB",
                  },
                  shadows.subtle,
                ]}
              >
                <View style={styles.photoHeaderRow}>
                  <View>
                    <Text
                      style={[
                        styles.sectionHeaderLabel,
                        { color: isDark ? "#F3F4F6" : "#111827" },
                      ]}
                    >
                      Property Photos ({selectedImages.length})
                    </Text>
                    <Text
                      style={[
                        styles.sectionSubLabel,
                        { color: isDark ? "#9CA3AF" : "#6B7280" },
                      ]}
                    >
                      The primary photo is showcased on student search results
                    </Text>
                  </View>

                  <TouchableOpacity
                    style={[
                      styles.addPhotosBtn,
                      { backgroundColor: theme.primary },
                    ]}
                    onPress={addImages}
                    disabled={isPreparingImages}
                  >
                    <MaterialIcons
                      name="add-photo-alternate"
                      size={18}
                      color="#FFFFFF"
                    />
                    <Text style={styles.addPhotosBtnText}>Add More</Text>
                  </TouchableOpacity>
                </View>

                {isPreparingImages && (
                  <View style={styles.photoPreparingBox}>
                    <ActivityIndicator size="small" color={theme.primary} />
                    <Text
                      style={{
                        color: isDark ? "#9CA3AF" : "#6B7280",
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
                      { borderColor: isDark ? "#24372D" : "#D1D5DB" },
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
                        { color: isDark ? "#F3F4F6" : "#111827" },
                      ]}
                    >
                      Upload Property Images
                    </Text>
                    <Text
                      style={[
                        styles.emptyPhotosSubtitle,
                        { color: isDark ? "#9CA3AF" : "#6B7280" },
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
                              ? "#D49E35"
                              : isDark
                                ? "#24372D"
                                : "#E5E7EB",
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
                            <View style={styles.primaryCoverBadge}>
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
              backgroundColor: isDark ? "#121A15" : "#FFFFFF",
              borderTopColor: isDark ? "#1F2F27" : "#E5E7EB",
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
                backgroundColor: isDark ? "#1B2820" : "#F3F4F6",
                borderColor: isDark ? "#24372D" : "#E5E7EB",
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
                { color: isDark ? "#F3F4F6" : "#374151" },
              ]}
            >
              {currentStep > 1 ? "Previous" : "Discard"}
            </Text>
          </TouchableOpacity>

          {/* Primary Save Action */}
          <TouchableOpacity
            style={[
              styles.navPrimaryBtn,
              { backgroundColor: theme.primary },
            ]}
            onPress={handleSubmit}
            disabled={isSaving || isUploadingAnyImage}
            activeOpacity={0.85}
          >
            {isSaving || isUploadingAnyImage ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <View style={styles.btnRow}>
                <MaterialIcons name="check-circle" size={18} color="#FFFFFF" />
                <Text style={styles.navPrimaryText}>Save Changes</Text>
              </View>
            )}
          </TouchableOpacity>

          {/* Next Button (if not on last step) */}
          {currentStep < STEPS.length && (
            <TouchableOpacity
              style={[
                styles.navNextBtn,
                {
                  backgroundColor: isDark ? "#1B2820" : "#F3F4F6",
                  borderColor: isDark ? "#24372D" : "#E5E7EB",
                },
              ]}
              onPress={() => handleStepJump(currentStep + 1)}
            >
              <Text
                style={[
                  styles.navNextText,
                  { color: isDark ? "#F3F4F6" : "#374151" },
                ]}
              >
                Next
              </Text>
              <MaterialIcons
                name="chevron-right"
                size={18}
                color={isDark ? "#F3F4F6" : "#374151"}
              />
            </TouchableOpacity>
          )}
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
  headerSavePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  headerSavePillText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontFamily: typography.fonts.bold,
  },

  // Section Navigation Tabs
  stepTabsWrapper: {
    borderBottomWidth: 1,
  },
  stepTabsScroll: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  stepTabChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  stepTabChipText: {
    fontSize: 12,
  },
  progressTrack: {
    height: 2,
    width: "100%",
  },
  progressFill: {
    height: "100%",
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
    color: "#0E4D38",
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
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 14,
  },
  addPhotosBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  addPhotosBtnText: {
    color: "#FFFFFF",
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
    color: "#FFFFFF",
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
