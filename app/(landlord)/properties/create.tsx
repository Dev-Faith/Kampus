import { useCreatePropertyMutation } from "@/api/landlords.api";
import { useGetAmenitiesQuery } from "@/api/lodges.api";
import { useTheme } from "@/contexts/ThemeContext";
import CloudinaryService from "@/services/cloudinary.service";
import type { Amenity } from "@/types";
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
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

type PropertyImageItem = {
  id: string;
  uri: string;
  isPrimary: boolean;
  isLocal: boolean;
  isUploading?: boolean;
  progress?: number; // 0..1
};

export default function CreatePropertyScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const [createProperty, { isLoading }] = useCreatePropertyMutation();
  const { data: amenitiesData, isLoading: isAmenitiesLoading } =
    useGetAmenitiesQuery();
  const [selectedImages, setSelectedImages] = useState<PropertyImageItem[]>([]);
  const [isPreparingImages, setIsPreparingImages] = useState(false);
  const [isUploadingAnyImage, setIsUploadingAnyImage] = useState(false);
  const [galleryVisible, setGalleryVisible] = useState(false);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const IMAGE_MAX_WIDTH = 1600;
  const IMAGE_COMPRESS = 0.8;
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const [currentStep, setCurrentStep] = useState(1);
  const TOTAL_STEPS = 5;
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    category: "",
    address: "",
    city: "",
    state: "",
    rent: "",
    serviceFee: "",
    numberOfRooms: "",
    capacity: "",
    distanceToCampus: "",
    latitude: "",
    longitude: "",
  });

  const dynamicStyles = useMemo(
    () => ({
      container: { backgroundColor: theme.background },
      card: { backgroundColor: theme.surface, borderColor: theme.border },
      text: { color: theme.text },
      label: { color: theme.textSecondary },
      input: {
        color: theme.text,
        borderColor: theme.border,
        placeholderTextColor: theme.textSecondary,
      },
      button: { backgroundColor: theme.primary },
      secondaryButton: {
        borderColor: theme.primary,
      },
      imagePlaceholder: {
        backgroundColor: theme.surfaceVariant,
        borderColor: theme.border,
      },
    }),
    [theme],
  );

  const amenities = (
    Array.isArray(amenitiesData)
      ? (amenitiesData as Amenity[])
      : ((amenitiesData as any)?.data ?? [])
  ) as Amenity[];

  const amenitiesByCategory = useMemo(() => {
    return amenities.reduce(
      (acc, amenity) => {
        const categoryKey = amenity.category?.trim() || "other";
        if (!acc[categoryKey]) {
          acc[categoryKey] = [];
        }
        acc[categoryKey].push(amenity);
        return acc;
      },
      {} as Record<string, Amenity[]>,
    );
  }, [amenities]);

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
        1: "Please fill in title and description",
        2: "Please fill in category, address, city, and state",
        3: "Please fill in rent, number of rooms, and capacity",
        4: "Please select at least one amenity",
        5: "Please add at least one image",
      };
      Alert.alert("Missing Information", messages[currentStep]);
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

  const normalizeNumberInput = (value: string) => value.replace(/[^\d]/g, "");

  const formatNumberInput = (value: string) => {
    const digits = normalizeNumberInput(value);
    if (!digits) return "";
    return Number(digits).toLocaleString("en-NG");
  };

  const handleNumberChange = (field: keyof typeof formData, value: string) => {
    setFormData((prev) => ({
      ...prev,
      [field]: normalizeNumberInput(value),
    }));
  };

  const toggleAmenity = (amenityId: string) => {
    setSelectedAmenities((previous) =>
      previous.includes(amenityId)
        ? previous.filter((id) => id !== amenityId)
        : [...previous, amenityId],
    );
  };

  const addImages = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Permission required",
        "Please allow photo library access to add property images.",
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
          result.assets.map(async (asset) => {
            try {
              const manipulated = await manipulateAsync(
                asset.uri,
                [{ resize: { width: IMAGE_MAX_WIDTH } }],
                { compress: IMAGE_COMPRESS, format: SaveFormat.JPEG },
              );
              return { uri: manipulated.uri };
            } catch (_) {
              return { uri: asset.uri };
            }
          }),
        );

        const nextImages = compressedAssets.map((a, index) => ({
          id: `${Date.now()}-${index}-${a.uri}`,
          uri: a.uri,
          isPrimary: selectedImages.length === 0 && index === 0,
          isLocal: true,
          isUploading: false,
          progress: 0,
        }));

        setSelectedImages((previous) => {
          const merged = [...previous, ...nextImages];
          if (!merged.some((item) => item.isPrimary) && merged.length > 0) {
            merged[0] = { ...merged[0], isPrimary: true };
          }
          return merged;
        });
      }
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

  const validateForm = () => {
    if (!formData.title.trim()) return "Property title is required";
    if (!formData.description.trim()) return "Description is required";
    if (!formData.category.trim()) return "Category is required";
    if (!formData.address.trim()) return "Address is required";
    if (!formData.city.trim()) return "City is required";
    if (!formData.state.trim()) return "State is required";
    if (!formData.rent.trim()) return "Monthly rent is required";
    if (!formData.numberOfRooms.trim()) return "Number of rooms is required";
    if (!formData.capacity.trim()) return "Capacity is required";
    if (selectedImages.length === 0) return "Please add at least one image";
    if (selectedAmenities.length === 0) {
      return "Please select at least one amenity";
    }
    return null;
  };

  const handleSubmit = async () => {
    const validationError = validateForm();
    if (validationError) {
      Alert.alert("Missing information", validationError);
      return;
    }

    try {
      setIsUploadingAnyImage(true);
      const uploadedImages: { url: string; isPrimary: boolean }[] = [];
      for (const img of selectedImages) {
        if (img.isLocal) {
          setSelectedImages((prev) =>
            prev.map((p) =>
              p.id === img.id ? { ...p, isUploading: true, progress: 0 } : p,
            ),
          );
          try {
            const url = await CloudinaryService.uploadFromUriWithProgress(
              img.uri,
              "kampus/property-images",
              (progress) => {
                setSelectedImages((prev) =>
                  prev.map((p) => (p.id === img.id ? { ...p, progress } : p)),
                );
              },
            );
            uploadedImages.push({ url, isPrimary: img.isPrimary });
          } catch (err) {
            throw err;
          } finally {
            setSelectedImages((prev) =>
              prev.map((p) =>
                p.id === img.id ? { ...p, isUploading: false, progress: 1 } : p,
              ),
            );
          }
        } else {
          uploadedImages.push({ url: img.uri, isPrimary: img.isPrimary });
        }
      }

      const orderedImages = [...uploadedImages].sort(
        (left, right) => Number(right.isPrimary) - Number(left.isPrimary),
      );

      await createProperty({
        title: formData.title.trim(),
        description: formData.description.trim(),
        category: formData.category.trim() as any,
        address: formData.address.trim(),
        city: formData.city.trim(),
        state: formData.state.trim(),
        rent: Number(formData.rent),
        serviceFee: formData.serviceFee.trim()
          ? Number(formData.serviceFee)
          : undefined,
        numberOfRooms: Number(formData.numberOfRooms),
        capacity: Number(formData.capacity),
        distanceToCampus: formData.distanceToCampus.trim()
          ? Number(formData.distanceToCampus)
          : undefined,
        latitude: formData.latitude.trim()
          ? Number(formData.latitude)
          : undefined,
        longitude: formData.longitude.trim()
          ? Number(formData.longitude)
          : undefined,
        amenities: selectedAmenities,
        images: orderedImages,
      }).unwrap();

      Alert.alert("Success", "Property created successfully!");
      router.back();
    } catch (error: any) {
      Alert.alert(
        "Error",
        error?.data?.message || error?.message || "Failed to create property",
      );
    } finally {
      setIsUploadingAnyImage(false);
    }
  };

  const formatCategoryTitle = (category: string) =>
    category
      .split("_")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");

  const stepTitles: Record<number, string> = {
    1: "Basic Information",
    2: "Location & Category",
    3: "Pricing & Details",
    4: "Select Amenities",
    5: "Add Property Images",
  };

  const renderStepContent = () => {
    switch (currentStep) {
      case 1:
        return (
          <View style={[styles.card, dynamicStyles.card]}>
            <Text style={[styles.sectionTitle, dynamicStyles.text]}>
              Basic Information
            </Text>
            <Text style={[styles.helperText, dynamicStyles.label]}>
              Start with the essentials about your property
            </Text>

            <View style={styles.formGroup}>
              <Text style={[styles.label, dynamicStyles.label]}>
                Property Title *
              </Text>
              <TextInput
                style={[styles.input, dynamicStyles.input]}
                placeholder="e.g., Modern 2-Bedroom Apartment"
                value={formData.title}
                onChangeText={(text) => handleChange("title", text)}
                placeholderTextColor={theme.textSecondary}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.label, dynamicStyles.label]}>
                Description *
              </Text>
              <TextInput
                style={[styles.input, styles.textArea, dynamicStyles.input]}
                placeholder="Describe your property in detail..."
                value={formData.description}
                onChangeText={(text) => handleChange("description", text)}
                multiline
                numberOfLines={5}
                textAlignVertical="top"
                placeholderTextColor={theme.textSecondary}
              />
            </View>
          </View>
        );

      case 2:
        return (
          <View style={[styles.card, dynamicStyles.card]}>
            <Text style={[styles.sectionTitle, dynamicStyles.text]}>
              Location & Category
            </Text>
            <Text style={[styles.helperText, dynamicStyles.label]}>
              Tell us where your property is located
            </Text>

            <View style={styles.formGroup}>
              <Text style={[styles.label, dynamicStyles.label]}>
                Category *
              </Text>
              <TextInput
                style={[styles.input, dynamicStyles.input]}
                placeholder="e.g., hostel, apartment, flat"
                value={formData.category}
                onChangeText={(text) => handleChange("category", text)}
                placeholderTextColor={theme.textSecondary}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.label, dynamicStyles.label]}>Address *</Text>
              <TextInput
                style={[styles.input, dynamicStyles.input]}
                placeholder="e.g., 123 Main Street"
                value={formData.address}
                onChangeText={(text) => handleChange("address", text)}
                placeholderTextColor={theme.textSecondary}
              />
            </View>

            <View style={styles.row}>
              <View style={[styles.formGroup, styles.flex1]}>
                <Text style={[styles.label, dynamicStyles.label]}>City *</Text>
                <TextInput
                  style={[styles.input, dynamicStyles.input]}
                  placeholder="e.g., Lagos"
                  value={formData.city}
                  onChangeText={(text) => handleChange("city", text)}
                  placeholderTextColor={theme.textSecondary}
                />
              </View>
              <View style={[styles.formGroup, styles.flex1]}>
                <Text style={[styles.label, dynamicStyles.label]}>State *</Text>
                <TextInput
                  style={[styles.input, dynamicStyles.input]}
                  placeholder="e.g., Lagos State"
                  value={formData.state}
                  onChangeText={(text) => handleChange("state", text)}
                  placeholderTextColor={theme.textSecondary}
                />
              </View>
            </View>
          </View>
        );

      case 3:
        return (
          <View style={[styles.card, dynamicStyles.card]}>
            <Text style={[styles.sectionTitle, dynamicStyles.text]}>
              Pricing & Details
            </Text>
            <Text style={[styles.helperText, dynamicStyles.label]}>
              Specify rental rates and property specifications
            </Text>

            <View style={styles.row}>
              <View style={[styles.formGroup, styles.flex1]}>
                <Text style={[styles.label, dynamicStyles.label]}>
                  Monthly Rent (₦) *
                </Text>
                <TextInput
                  style={[styles.input, dynamicStyles.input]}
                  placeholder="250000"
                  value={formatNumberInput(formData.rent)}
                  onChangeText={(text) => handleNumberChange("rent", text)}
                  keyboardType="numeric"
                  placeholderTextColor={theme.textSecondary}
                />
              </View>
              <View style={[styles.formGroup, styles.flex1]}>
                <Text style={[styles.label, dynamicStyles.label]}>
                  Service Fee (₦)
                </Text>
                <TextInput
                  style={[styles.input, dynamicStyles.input]}
                  placeholder="25000"
                  value={formatNumberInput(formData.serviceFee)}
                  onChangeText={(text) =>
                    handleNumberChange("serviceFee", text)
                  }
                  keyboardType="numeric"
                  placeholderTextColor={theme.textSecondary}
                />
              </View>
            </View>

            <View style={styles.row}>
              <View style={[styles.formGroup, styles.flex1]}>
                <Text style={[styles.label, dynamicStyles.label]}>
                  Number of Rooms *
                </Text>
                <TextInput
                  style={[styles.input, dynamicStyles.input]}
                  placeholder="2"
                  value={formData.numberOfRooms}
                  onChangeText={(text) => handleChange("numberOfRooms", text)}
                  keyboardType="numeric"
                  placeholderTextColor={theme.textSecondary}
                />
              </View>
              <View style={[styles.formGroup, styles.flex1]}>
                <Text style={[styles.label, dynamicStyles.label]}>
                  Capacity *
                </Text>
                <TextInput
                  style={[styles.input, dynamicStyles.input]}
                  placeholder="4"
                  value={formData.capacity}
                  onChangeText={(text) => handleChange("capacity", text)}
                  keyboardType="numeric"
                  placeholderTextColor={theme.textSecondary}
                />
              </View>
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.label, dynamicStyles.label]}>
                Distance To Campus (km)
              </Text>
              <TextInput
                style={[styles.input, dynamicStyles.input]}
                placeholder="3.5"
                value={formData.distanceToCampus}
                onChangeText={(text) => handleChange("distanceToCampus", text)}
                keyboardType="numeric"
                placeholderTextColor={theme.textSecondary}
              />
            </View>

            <View style={styles.row}>
              <View style={[styles.formGroup, styles.flex1]}>
                <Text style={[styles.label, dynamicStyles.label]}>
                  Latitude (optional)
                </Text>
                <TextInput
                  style={[styles.input, dynamicStyles.input]}
                  placeholder="6.5244"
                  value={formData.latitude}
                  onChangeText={(text) => handleChange("latitude", text)}
                  keyboardType="numeric"
                  placeholderTextColor={theme.textSecondary}
                />
              </View>
              <View style={[styles.formGroup, styles.flex1]}>
                <Text style={[styles.label, dynamicStyles.label]}>
                  Longitude (optional)
                </Text>
                <TextInput
                  style={[styles.input, dynamicStyles.input]}
                  placeholder="3.3792"
                  value={formData.longitude}
                  onChangeText={(text) => handleChange("longitude", text)}
                  keyboardType="numeric"
                  placeholderTextColor={theme.textSecondary}
                />
              </View>
            </View>
          </View>
        );

      case 4:
        return (
          <View style={[styles.card, dynamicStyles.card]}>
            <Text style={[styles.sectionTitle, dynamicStyles.text]}>
              Select Amenities
            </Text>
            <Text style={[styles.helperText, dynamicStyles.label]}>
              Choose the amenities your property provides
            </Text>

            {isAmenitiesLoading ? (
              <View style={styles.loadingAmenities}>
                <ActivityIndicator size="small" color={theme.primary} />
                <Text
                  style={[styles.loadingAmenitiesText, dynamicStyles.label]}
                >
                  Loading amenities...
                </Text>
              </View>
            ) : Object.keys(amenitiesByCategory).length > 0 ? (
              Object.entries(amenitiesByCategory).map(([category, items]) => (
                <View key={category} style={styles.amenityGroup}>
                  <Text style={[styles.amenityGroupTitle, dynamicStyles.text]}>
                    {formatCategoryTitle(category)}
                  </Text>
                  <View style={styles.amenityGrid}>
                    {(items as Amenity[]).map((amenity: Amenity) => {
                      const amenityIdStr = String(amenity.id);
                      const isSelected =
                        selectedAmenities.includes(amenityIdStr);
                      return (
                        <TouchableOpacity
                          key={amenityIdStr}
                          style={[
                            styles.amenityChip,
                            {
                              borderColor: isSelected
                                ? theme.primary
                                : theme.border,
                              backgroundColor: isSelected
                                ? `${theme.primary}14`
                                : theme.surface,
                            },
                          ]}
                          onPress={() => toggleAmenity(amenityIdStr)}
                          activeOpacity={0.8}
                        >
                          <MaterialIcons
                            name={
                              isSelected
                                ? "check-box"
                                : "check-box-outline-blank"
                            }
                            size={18}
                            color={
                              isSelected ? theme.primary : theme.textSecondary
                            }
                          />
                          <Text
                            style={[
                              styles.amenityChipText,
                              {
                                color: isSelected ? theme.primary : theme.text,
                              },
                            ]}
                          >
                            {amenity.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ))
            ) : (
              <View
                style={[
                  styles.emptyAmenitiesState,
                  { borderColor: theme.border },
                ]}
              >
                <MaterialIcons
                  name="info-outline"
                  size={20}
                  color={theme.textSecondary}
                />
                <Text style={[styles.emptyAmenitiesText, dynamicStyles.label]}>
                  No amenities available.
                </Text>
              </View>
            )}

            <View style={styles.selectedCountRow}>
              <Text style={[styles.selectedCountText, dynamicStyles.label]}>
                Selected: {selectedAmenities.length}
              </Text>
            </View>
          </View>
        );

      case 5:
        const anyImageUploading = selectedImages.some((img) => img.isUploading);
        return (
          <View style={[styles.card, dynamicStyles.card]}>
            <Text style={[styles.sectionTitle, dynamicStyles.text]}>
              Add Property Images
            </Text>
            <Text style={[styles.helperText, dynamicStyles.label]}>
              Upload photos of your property. Drag to reorder, first image will
              be primary.
            </Text>

            <TouchableOpacity
              style={[styles.imagePickerButton, dynamicStyles.secondaryButton]}
              onPress={addImages}
              disabled={isPreparingImages}
              activeOpacity={0.8}
            >
              {isPreparingImages ? (
                <ActivityIndicator size="small" color={theme.primary} />
              ) : (
                <MaterialIcons
                  name="photo-library"
                  size={20}
                  color={theme.primary}
                />
              )}
              <Text style={[styles.imagePickerText, { color: theme.primary }]}>
                {isPreparingImages ? "Preparing Images..." : "Add Images"}
              </Text>
            </TouchableOpacity>

            {isPreparingImages && selectedImages.length === 0 && (
              <View
                style={[
                  styles.preparingImagesContainer,
                  { backgroundColor: theme.surfaceVariant },
                ]}
              >
                <ActivityIndicator size="large" color={theme.primary} />
                <Text style={[styles.preparingImagesText, dynamicStyles.label]}>
                  Preparing images for preview...
                </Text>
              </View>
            )}

            {selectedImages.length > 0 && (
              <View style={styles.imagesGridContainer}>
                {anyImageUploading && (
                  <View
                    style={[
                      styles.uploadingOverlay,
                      { backgroundColor: theme.surfaceVariant },
                    ]}
                  >
                    <ActivityIndicator size="large" color={theme.primary} />
                    <Text
                      style={[styles.uploadingOverlayText, dynamicStyles.label]}
                    >
                      Uploading images...
                    </Text>
                  </View>
                )}
                <View style={styles.imagesGrid}>
                  {selectedImages.map((img) => (
                    <View
                      key={img.id}
                      style={[styles.previewCard, { width: "48%" }]}
                    >
                      <TouchableOpacity
                        activeOpacity={0.9}
                        onPress={() => {
                          setGalleryIndex(
                            selectedImages.findIndex((s) => s.id === img.id),
                          );
                          setGalleryVisible(true);
                        }}
                        style={{ flex: 1 }}
                      >
                        {img.uri ? (
                          <Image
                            source={{ uri: img.uri }}
                            style={{ flex: 1 }}
                            contentFit="cover"
                          />
                        ) : null}
                        {img.isUploading && (
                          <View
                            style={[
                              styles.imageUploadingOverlay,
                              { backgroundColor: "rgba(0,0,0,0.5)" },
                            ]}
                          >
                            <ActivityIndicator size="small" color="#fff" />
                            <Text
                              style={{
                                color: "#fff",
                                fontSize: 10,
                                marginTop: 4,
                                fontFamily: "Atkinson-Regular",
                              }}
                            >
                              {Math.min(
                                100,
                                Math.max(
                                  0,
                                  Math.round((img.progress || 0) * 100),
                                ),
                              )}
                              %
                            </Text>
                          </View>
                        )}
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          styles.primaryImageButton,
                          {
                            backgroundColor: img.isPrimary
                              ? theme.primary
                              : "rgba(0,0,0,0.3)",
                          },
                        ]}
                        onPress={() => setPrimaryImage(img.id)}
                        activeOpacity={0.7}
                      >
                        <MaterialIcons
                          name={img.isPrimary ? "star" : "star-outline"}
                          size={18}
                          color="#fff"
                        />
                      </TouchableOpacity>

                      <View style={styles.imageSmallPreviewBadge}>
                        <Text
                          style={[
                            styles.imageCounterText,
                            { color: theme.primary },
                          ]}
                        >
                          {selectedImages.indexOf(img) + 1}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </View>
        );

      default:
        return null;
    }
  };

  return (
    <SafeAreaView style={[styles.container, dynamicStyles.container]}>
      <KeyboardAvoidingView
        style={styles.keyboardAvoiding}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 80 : 0}
      >
        <View style={styles.stepperContainer}>
          <View style={styles.stepperProgressContainer}>
            {Array.from({ length: TOTAL_STEPS }).map((_, index) => {
              const stepNum = index + 1;
              const isActive = stepNum === currentStep;
              const isCompleted = stepNum < currentStep;
              return (
                <View key={stepNum} style={styles.stepItemContainer}>
                  <View
                    style={[
                      styles.stepperCircle,
                      {
                        backgroundColor: isActive
                          ? theme.primary
                          : isCompleted
                            ? theme.primary
                            : theme.border,
                        borderColor: theme.border,
                      },
                    ]}
                  >
                    {isCompleted ? (
                      <MaterialIcons name="check" size={20} color="#fff" />
                    ) : (
                      <Text
                        style={[
                          styles.stepperText,
                          {
                            color: isActive ? "#fff" : theme.textSecondary,
                          },
                        ]}
                      >
                        {stepNum}
                      </Text>
                    )}
                  </View>
                  {stepNum < TOTAL_STEPS && (
                    <View
                      style={[
                        styles.stepperLine,
                        {
                          backgroundColor: isCompleted
                            ? theme.primary
                            : theme.border,
                        },
                      ]}
                    />
                  )}
                </View>
              );
            })}
          </View>

          <Text style={[styles.stepTitle, dynamicStyles.text]}>
            {stepTitles[currentStep]}
          </Text>
        </View>

        <ScrollView
          style={styles.scrollContainer}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {renderStepContent()}
        </ScrollView>

        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={[
              styles.cancelButton,
              { borderColor: theme.primary },
              currentStep === 1 && styles.buttonDisabled,
            ]}
            onPress={currentStep === 1 ? () => router.back() : handlePrevious}
            disabled={isLoading || isUploadingAnyImage}
          >
            <MaterialIcons
              name={currentStep === 1 ? "close" : "chevron-left"}
              size={20}
              color={theme.primary}
            />
            <Text style={[styles.cancelButtonText, { color: theme.primary }]}>
              {currentStep === 1 ? "Cancel" : "Back"}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.submitButton, dynamicStyles.button]}
            onPress={currentStep === TOTAL_STEPS ? handleSubmit : handleNext}
            disabled={isLoading || isUploadingAnyImage}
          >
            {isLoading || isUploadingAnyImage ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Text style={styles.submitButtonText}>
                  {currentStep === TOTAL_STEPS ? "Create Property" : "Next"}
                </Text>
                {currentStep < TOTAL_STEPS && (
                  <MaterialIcons name="chevron-right" size={20} color="#fff" />
                )}
              </>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      <Modal
        visible={galleryVisible}
        transparent={false}
        onRequestClose={() => setGalleryVisible(false)}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }}>
          <View style={{ flex: 1, backgroundColor: "#000" }}>
            {selectedImages[galleryIndex] ? (
              <Image
                source={{ uri: selectedImages[galleryIndex].uri }}
                style={{ width: "100%", height: "100%" }}
                contentFit="contain"
              />
            ) : null}
            <View style={{ position: "absolute", top: 12, right: 12 }}>
              <TouchableOpacity onPress={() => setGalleryVisible(false)}>
                <MaterialIcons name="close" size={28} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
        </SafeAreaView>
      </Modal>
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
  stepperContainer: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 20,
    backgroundColor: "rgba(0,0,0,0.01)",
  },
  stepperProgressContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  stepperCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  stepperText: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
  },
  stepperLine: {
    height: 2,
    flex: 1,
    marginHorizontal: 8,
  },
  stepTitle: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
    textAlign: "center",
    marginTop: 4,
    letterSpacing: 0.3,
  },
  stepItemContainer: {
    flex: 1,
    alignItems: "center",
    flexDirection: "row",
  },
  scrollContainer: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 24,
  },
  card: {
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    marginBottom: 24,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: "Atkinson-Bold",
    marginBottom: 12,
    letterSpacing: 0.2,
  },
  helperText: {
    fontSize: 13,
    fontFamily: "Atkinson-Regular",
    marginBottom: 20,
    lineHeight: 20,
  },
  formGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 13,
    fontFamily: "Atkinson-Bold",
    marginBottom: 10,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  coordinatesHint: {
    fontSize: 12,
    fontFamily: "Atkinson-Regular",
    marginTop: 2,
    fontStyle: "italic",
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 14,
    fontFamily: "Atkinson-Regular",
    minHeight: 48,
  },
  textArea: {
    minHeight: 120,
    paddingVertical: 14,
  },
  row: {
    flexDirection: "row",
    gap: 14,
  },
  flex1: {
    flex: 1,
  },
  loadingAmenities: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
  },
  loadingAmenitiesText: {
    fontSize: 13,
    fontFamily: "Atkinson-Regular",
  },
  amenityGroup: {
    marginBottom: 20,
  },
  amenityGroupTitle: {
    fontSize: 13,
    fontFamily: "Atkinson-Bold",
    marginBottom: 12,
    textTransform: "capitalize",
    letterSpacing: 0.3,
  },
  amenityGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  amenityChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1.2,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 4,
    minHeight: 44,
  },
  amenityChipText: {
    fontSize: 13,
    fontFamily: "Atkinson-Regular",
  },
  selectedCountRow: {
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "rgba(0,0,0,0.08)",
  },
  selectedCountText: {
    fontSize: 13,
    fontFamily: "Atkinson-Bold",
  },
  emptyAmenitiesState: {
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderRadius: 12,
    padding: 20,
    alignItems: "center",
    gap: 10,
  },
  emptyAmenitiesText: {
    fontSize: 13,
    fontFamily: "Atkinson-Regular",
    textAlign: "center",
  },
  imagePickerButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    borderWidth: 1.5,
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 16,
    marginBottom: 20,
    borderStyle: "dashed",
    minHeight: 48,
  },
  imagePickerText: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
  },
  imagesGridContainer: {
    marginTop: 20,
  },
  imagesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    justifyContent: "flex-start",
  },
  previewCard: {
    width: "48%",
    aspectRatio: 1,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "transparent",
    backgroundColor: "rgba(0,0,0,0.04)",
    overflow: "hidden",
    position: "relative",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  imageSmallPreviewBadge: {
    position: "absolute",
    bottom: 10,
    right: 10,
    backgroundColor: "rgba(255,255,255,0.95)",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 3,
  },
  primaryImageButton: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  imageCounterText: {
    fontSize: 12,
    fontFamily: "Atkinson-Bold",
  },
  preparingImagesContainer: {
    height: 220,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
    gap: 14,
  },
  preparingImagesText: {
    fontSize: 14,
    fontFamily: "Atkinson-Regular",
    textAlign: "center",
  },
  uploadingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    zIndex: 10,
    borderRadius: 12,
  },
  uploadingOverlayText: {
    fontSize: 14,
    fontFamily: "Atkinson-Regular",
    textAlign: "center",
  },
  imageUploadingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    zIndex: 5,
  },
  previewImage: {
    width: "100%",
    height: "100%",
  },
  imagePlaceholder: {
    height: 200,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  imagePlaceholderText: {
    fontSize: 13,
    fontFamily: "Atkinson-Regular",
  },
  emptyPreviewContainer: {
    marginTop: 8,
  },
  buttonContainer: {
    flexDirection: "row",
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: "rgba(0,0,0,0.08)",
    backgroundColor: "rgba(0,0,0,0.01)",
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 10,
    borderWidth: 1.5,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
    minHeight: 48,
  },
  cancelButtonText: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
  },
  submitButton: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 10,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    minHeight: 48,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  submitButtonText: {
    color: "white",
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
  },
});
