import {
  useGetPropertyByIdQuery,
  useUpdatePropertyMutation,
} from "@/api/landlords.api";
import { useGetAmenitiesQuery } from "@/api/lodges.api";
import { useTheme } from "@/contexts/ThemeContext";
import CloudinaryService from "@/services/cloudinary.service";
import type { Amenity } from "@/types";
import { MaterialIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import DraggableFlatList, {
  RenderItemParams,
  ScaleDecorator,
} from "react-native-draggable-flatlist";
import { SafeAreaView } from "react-native-safe-area-context";

type PropertyImageItem = {
  id: string;
  uri: string;
  isPrimary: boolean;
  isLocal: boolean;
  isUploading?: boolean;
  progress?: number;
};

export default function EditPropertyScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const propertyId = Array.isArray(params.id) ? params.id[0] : params.id;

  const {
    data: property,
    isLoading: isPropertyLoading,
    error,
    refetch,
  } = useGetPropertyByIdQuery(propertyId ?? "", {
    skip: !propertyId,
  });
  const [didRefetchOnce, setDidRefetchOnce] = useState(false);
  const { data: amenitiesData, isLoading: isAmenitiesLoading } =
    useGetAmenitiesQuery();
  const [updateProperty, { isLoading: isSaving }] = useUpdatePropertyMutation();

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
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const [selectedImages, setSelectedImages] = useState<PropertyImageItem[]>([]);
  const [isPreparingImages, setIsPreparingImages] = useState(false);
  const [isUploadingAnyImage, setIsUploadingAnyImage] = useState(false);
  const [galleryVisible, setGalleryVisible] = useState(false);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [currentStep, setCurrentStep] = useState(1);
  const IMAGE_MAX_WIDTH = 1600;
  const IMAGE_COMPRESS = 0.8;
  const TOTAL_STEPS = 5;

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

  const amenities = Array.isArray(amenitiesData)
    ? amenitiesData
    : ((amenitiesData as any)?.data ?? []);

  const amenitiesByCategory = useMemo(() => {
    return amenities.reduce(
      (acc: Record<string, Amenity[]>, amenity: Amenity) => {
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

  // Fallback to property amenities if selectedAmenities is empty but property has amenities
  const getPreselectedAmenities = () => {
    if (selectedAmenities.length > 0) {
      return selectedAmenities;
    }
    if (property?.amenities) {
      return property.amenities.map((a: any) =>
        String(typeof a === "string" ? a : a.id),
      );
    }
    return [];
  };

  useEffect(() => {
    if (!property) return;

    setFormData({
      title: property.title ?? "",
      description: property.description ?? "",
      category: String(property.category ?? ""),
      address: property.address ?? "",
      city: property.city ?? "",
      state: property.state ?? "",
      rent: property.rent ? String(property.rent) : "",
      serviceFee: property.serviceFee ? String(property.serviceFee) : "",
      numberOfRooms: property.numberOfRooms
        ? String(property.numberOfRooms)
        : "",
      capacity: property.capacity ? String(property.capacity) : "",
      distanceToCampus: property.distanceToCampus
        ? String(property.distanceToCampus)
        : "",
      latitude: property.latitude ? String(property.latitude) : "",
      longitude: property.longitude ? String(property.longitude) : "",
    });

    setSelectedAmenities(
      property.amenities
        ? property.amenities.map((amenity: any) =>
            String(typeof amenity === "string" ? amenity : amenity.id),
          )
        : [],
    );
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
        isPrimary: Boolean(image.isPrimary),
        isLocal: false,
        isUploading: false,
        progress: 0,
      })),
    );
  }, [property]);

  // Debugging & resilience: if property is unexpectedly missing but we have an id,
  // try one automatic refetch and surface error details in the UI so we can
  // diagnose backend responses for properties without images.
  React.useEffect(() => {
    if (!property && !isPropertyLoading && propertyId && !didRefetchOnce) {
      console.warn(
        "[EditPropertyScreen] property missing for id, attempting one refetch",
        { propertyId, error },
      );
      refetch?.();
      setDidRefetchOnce(true);
    }
  }, [property, isPropertyLoading, propertyId, didRefetchOnce, refetch, error]);

  if (propertyId && isPropertyLoading && !property) {
    return (
      <SafeAreaView style={[styles.container, dynamicStyles.container]}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text
            style={[styles.emptyTitle, dynamicStyles.text, { marginTop: 12 }]}
          >
            Loading property...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const handleChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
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
        "Please allow photo library access to update property images.",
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
                {
                  compress: IMAGE_COMPRESS,
                  format: SaveFormat.JPEG,
                },
              );

              return {
                id: `${Date.now()}-${index}-${Math.random()
                  .toString(36)
                  .slice(2, 8)}`,
                uri: resized.uri,
                isPrimary: selectedImages.length === 0 && index === 0,
                isLocal: true,
                isUploading: false,
                progress: 0,
              } satisfies PropertyImageItem;
            } catch (_) {
              return {
                id: `${Date.now()}-${index}-${Math.random()
                  .toString(36)
                  .slice(2, 8)}`,
                uri: asset.uri,
                isPrimary: selectedImages.length === 0 && index === 0,
                isLocal: true,
                isUploading: false,
                progress: 0,
              } satisfies PropertyImageItem;
            }
          }),
        );

        setSelectedImages((currentImages) => [
          ...currentImages,
          ...compressedAssets,
        ]);
      }
    } finally {
      setIsPreparingImages(false);
    }
  };

  const removeImage = (imageId: string) => {
    setSelectedImages((currentImages) => {
      const nextImages = currentImages.filter((image) => image.id !== imageId);
      if (!nextImages.some((image) => image.isPrimary) && nextImages[0]) {
        nextImages[0] = { ...nextImages[0], isPrimary: true };
      }
      return nextImages;
    });
  };

  const setPrimaryImage = (imageId: string) => {
    setSelectedImages((currentImages) =>
      currentImages.map((image) => ({
        ...image,
        isPrimary: image.id === imageId,
      })),
    );
  };

  const validateForm = () => {
    if (!formData.title.trim()) {
      Alert.alert("Validation error", "Property title is required.");
      return false;
    }

    if (!formData.description.trim()) {
      Alert.alert("Validation error", "Property description is required.");
      return false;
    }

    if (!formData.category.trim()) {
      Alert.alert("Validation error", "Property category is required.");
      return false;
    }

    if (
      !formData.address.trim() ||
      !formData.city.trim() ||
      !formData.state.trim()
    ) {
      Alert.alert("Validation error", "Location fields are required.");
      return false;
    }

    if (
      !formData.rent.trim() ||
      !formData.numberOfRooms.trim() ||
      !formData.capacity.trim()
    ) {
      Alert.alert(
        "Validation error",
        "Rent, room count and capacity are required.",
      );
      return false;
    }

    return true;
  };

  const handleSubmit = async () => {
    if (!propertyId || !validateForm()) {
      return;
    }

    try {
      setIsUploadingAnyImage(true);
      const uploadedImages = await Promise.all(
        selectedImages.map(async (image, index) => {
          if (!image.isLocal) {
            return {
              url: image.uri,
              isPrimary: image.isPrimary,
            };
          }

          const uploadResult =
            await CloudinaryService.uploadFromUriWithProgress(
              image.uri,
              undefined,
              (progress) => {
                setSelectedImages((currentImages) =>
                  currentImages.map((currentImage) =>
                    currentImage.id === image.id
                      ? { ...currentImage, isUploading: true, progress }
                      : currentImage,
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
        serviceFee: formData.serviceFee
          ? Number(formData.serviceFee)
          : undefined,
        numberOfRooms: Number(formData.numberOfRooms),
        capacity: Number(formData.capacity),
        distanceToCampus: formData.distanceToCampus
          ? Number(formData.distanceToCampus)
          : undefined,
        latitude: formData.latitude ? Number(formData.latitude) : undefined,
        longitude: formData.longitude ? Number(formData.longitude) : undefined,
        amenities: selectedAmenities,
        images: uploadedImages,
      }).unwrap();

      Alert.alert("Success", "Property updated successfully.", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (submitError) {
      Alert.alert(
        "Update failed",
        submitError instanceof Error
          ? submitError.message
          : "Unable to update property.",
      );
    } finally {
      setIsUploadingAnyImage(false);
    }
  };

  const formatCategoryTitle = (category: string) => {
    return category
      .split("-")
      .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
      .join(" ");
  };

  const validateStep = (step: number): boolean => {
    switch (step) {
      case 1:
        if (!formData.title.trim()) {
          Alert.alert("Validation error", "Property title is required.");
          return false;
        }
        if (!formData.description.trim()) {
          Alert.alert("Validation error", "Property description is required.");
          return false;
        }
        return true;

      case 2:
        if (!formData.category.trim()) {
          Alert.alert("Validation error", "Property category is required.");
          return false;
        }
        if (!formData.address.trim()) {
          Alert.alert("Validation error", "Property address is required.");
          return false;
        }
        if (!formData.city.trim()) {
          Alert.alert("Validation error", "Property city is required.");
          return false;
        }
        if (!formData.state.trim()) {
          Alert.alert("Validation error", "Property state is required.");
          return false;
        }
        return true;

      case 3:
        if (!formData.rent.trim()) {
          Alert.alert("Validation error", "Monthly rent is required.");
          return false;
        }
        if (!formData.numberOfRooms.trim()) {
          Alert.alert("Validation error", "Number of rooms is required.");
          return false;
        }
        if (!formData.capacity.trim()) {
          Alert.alert("Validation error", "Capacity is required.");
          return false;
        }
        return true;

      case 4:
        return true;

      case 5:
        return true;

      default:
        return true;
    }
  };

  const handleNext = () => {
    if (validateStep(currentStep)) {
      if (currentStep < TOTAL_STEPS) {
        setCurrentStep(currentStep + 1);
      }
    }
  };

  const handlePrevious = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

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
                placeholder="Property description..."
                value={formData.description}
                onChangeText={(text) => handleChange("description", text)}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                placeholderTextColor={theme.textSecondary}
              />
            </View>
          </View>
        );

      case 2:
        return (
          <View style={[styles.card, dynamicStyles.card]}>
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
            <View style={styles.row}>
              <View style={[styles.formGroup, styles.flex1]}>
                <Text style={[styles.label, dynamicStyles.label]}>
                  Monthly Rent (₦) *
                </Text>
                <TextInput
                  style={[styles.input, dynamicStyles.input]}
                  placeholder="250000"
                  value={formData.rent}
                  onChangeText={(text) => handleChange("rent", text)}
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
                  value={formData.serviceFee}
                  onChangeText={(text) => handleChange("serviceFee", text)}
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

            <View style={styles.row}>
              <View style={[styles.formGroup, styles.flex1]}>
                <Text style={[styles.label, dynamicStyles.label]}>
                  Distance To Campus (km)
                </Text>
                <TextInput
                  style={[styles.input, dynamicStyles.input]}
                  placeholder="3.5"
                  value={formData.distanceToCampus}
                  onChangeText={(text) =>
                    handleChange("distanceToCampus", text)
                  }
                  keyboardType="numeric"
                  placeholderTextColor={theme.textSecondary}
                />
              </View>
              <View style={[styles.formGroup, styles.flex1]}>
                <Text style={[styles.label, dynamicStyles.label]}>
                  Coordinates
                </Text>
                <Text style={[styles.coordinatesHint, dynamicStyles.label]}>
                  Optional latitude and longitude below
                </Text>
              </View>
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
            <Text style={[styles.helperText, dynamicStyles.label]}>
              Select the amenities this property provides. We will send only
              their IDs to the backend.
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
                      const preselected = getPreselectedAmenities();
                      const isSelected = preselected.includes(amenityIdStr);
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
                Selected amenities: {getPreselectedAmenities().length}
              </Text>
            </View>
          </View>
        );

      case 5:
        return (
          <>
            <View style={[styles.card, dynamicStyles.card]}>
              <Text style={[styles.helperText, dynamicStyles.label]}>
                Add one or more images. The first image is marked as primary by
                default. Long press to drag and reorder.
              </Text>

              <TouchableOpacity
                style={[
                  styles.imagePickerButton,
                  dynamicStyles.secondaryButton,
                ]}
                onPress={addImages}
                activeOpacity={0.8}
                disabled={isPreparingImages}
              >
                <MaterialIcons
                  name="photo-library"
                  size={20}
                  color={theme.primary}
                />
                <Text
                  style={[styles.imagePickerText, { color: theme.primary }]}
                >
                  Add Images
                </Text>
              </TouchableOpacity>
            </View>

            {selectedImages.length > 0 ? (
              <View style={[styles.card, dynamicStyles.card]}>
                <Text style={[styles.sectionTitle, dynamicStyles.text]}>
                  Image Gallery
                </Text>
                <DraggableFlatList
                  data={selectedImages}
                  keyExtractor={(item) => item.id}
                  onDragEnd={({ data }) => {
                    const updated = data.map((item, index) => ({
                      ...item,
                      isPrimary: index === 0,
                    }));
                    setSelectedImages(updated);
                  }}
                  activationDistance={12}
                  autoscrollThreshold={60}
                  autoscrollSpeed={240}
                  dragItemOverflow
                  renderItem={({
                    item,
                    drag,
                    isActive,
                  }: RenderItemParams<PropertyImageItem>) => (
                    <ScaleDecorator>
                      <Pressable
                        onLongPress={drag}
                        style={[
                          styles.previewCard,
                          isActive && styles.previewCardActive,
                        ]}
                      >
                        <TouchableOpacity
                          activeOpacity={0.9}
                          onPress={() => {
                            setGalleryIndex(
                              selectedImages.findIndex((s) => s.id === item.id),
                            );
                            setGalleryVisible(true);
                          }}
                          style={{ flex: 1 }}
                        >
                          {item.uri ? (
                            <Image
                              source={{ uri: item.uri }}
                              style={{ flex: 1 }}
                              contentFit="cover"
                            />
                          ) : (
                            <View
                              style={{
                                flex: 1,
                                alignItems: "center",
                                justifyContent: "center",
                                backgroundColor: "rgba(0,0,0,0.04)",
                              }}
                            >
                              <MaterialIcons
                                name="image"
                                size={36}
                                color={theme.textSecondary}
                              />
                              <Text
                                style={[
                                  styles.imagePlaceholderText,
                                  dynamicStyles.label,
                                ]}
                              >
                                No preview
                              </Text>
                            </View>
                          )}
                        </TouchableOpacity>
                        <View style={styles.previewOverlay}>
                          <View style={styles.previewTopRow}>
                            <View
                              style={[
                                styles.dragHandle,
                                isActive && styles.dragHandleActive,
                              ]}
                            >
                              <MaterialIcons
                                name="drag-indicator"
                                size={18}
                                color={
                                  isActive ? theme.primary : theme.textSecondary
                                }
                              />
                              <Text
                                style={[
                                  styles.dragHandleText,
                                  {
                                    color: isActive
                                      ? theme.primary
                                      : theme.textSecondary,
                                  },
                                ]}
                              >
                                {isActive ? "Moving" : "Drag"}
                              </Text>
                            </View>
                            {item.isUploading ? (
                              <View
                                style={[
                                  styles.uploadingBadge,
                                  { borderColor: theme.primary },
                                ]}
                              >
                                <ActivityIndicator
                                  size="small"
                                  color={theme.primary}
                                />
                                <Text
                                  style={[
                                    styles.uploadingBadgeText,
                                    { color: theme.primary },
                                  ]}
                                >
                                  Uploading
                                </Text>
                              </View>
                            ) : null}
                          </View>

                          {item.isUploading ? (
                            <View style={styles.uploadProgressContainer}>
                              <View style={styles.uploadProgressRow}>
                                <Text style={styles.uploadProgressLabel}>
                                  Progress
                                </Text>
                                <Text style={styles.uploadProgressText}>
                                  {Math.min(
                                    100,
                                    Math.max(
                                      0,
                                      Math.round((item.progress || 0) * 100),
                                    ),
                                  )}
                                  %
                                </Text>
                              </View>
                              <View style={styles.uploadProgressTrack}>
                                <View
                                  style={[
                                    styles.uploadProgressFill,
                                    {
                                      width: `${Math.min(100, Math.max(0, Math.round((item.progress || 0) * 100)))}%`,
                                      backgroundColor: theme.primary,
                                    },
                                  ]}
                                />
                              </View>
                            </View>
                          ) : null}
                          {item.isPrimary ? (
                            <View
                              style={[
                                styles.primaryBadge,
                                { backgroundColor: theme.primary },
                              ]}
                            >
                              <Text style={styles.primaryBadgeText}>
                                Primary
                              </Text>
                            </View>
                          ) : null}
                          <View style={styles.previewActions}>
                            {!item.isPrimary ? (
                              <TouchableOpacity
                                style={styles.previewActionButton}
                                onPress={() => setPrimaryImage(item.id)}
                              >
                                <MaterialIcons
                                  name="star-border"
                                  size={16}
                                  color="#fff"
                                />
                              </TouchableOpacity>
                            ) : null}
                            <TouchableOpacity
                              style={styles.previewActionButton}
                              onPress={() => removeImage(item.id)}
                            >
                              <MaterialIcons
                                name="close"
                                size={16}
                                color="#fff"
                              />
                            </TouchableOpacity>
                          </View>
                        </View>
                      </Pressable>
                    </ScaleDecorator>
                  )}
                  numColumns={2}
                  columnWrapperStyle={styles.previewRow}
                  scrollEnabled={false}
                  ListEmptyComponent={
                    <View style={styles.emptyPreviewContainer}>
                      {isPreparingImages ? (
                        <View
                          style={[
                            styles.imagePlaceholder,
                            dynamicStyles.imagePlaceholder,
                          ]}
                        >
                          <ActivityIndicator
                            size="small"
                            color={theme.primary}
                          />
                          <Text
                            style={[
                              styles.imagePlaceholderText,
                              dynamicStyles.label,
                            ]}
                          >
                            Preparing image previews...
                          </Text>
                        </View>
                      ) : (
                        <View
                          style={[
                            styles.imagePlaceholder,
                            dynamicStyles.imagePlaceholder,
                          ]}
                        >
                          <MaterialIcons
                            name="image"
                            size={40}
                            color={theme.textSecondary}
                          />
                          <Text
                            style={[
                              styles.imagePlaceholderText,
                              dynamicStyles.label,
                            ]}
                          >
                            No images selected
                          </Text>
                        </View>
                      )}
                    </View>
                  }
                  contentContainerStyle={styles.imageGalleryContent}
                />
              </View>
            ) : null}
          </>
        );

      default:
        return null;
    }
  };

  return (
    <SafeAreaView style={[styles.container, dynamicStyles.container]}>
      <View style={styles.header}>
        <Text style={[styles.headerTitle, dynamicStyles.text]}>
          Edit Property
        </Text>
        <Text style={[styles.stepCounter, dynamicStyles.label]}>
          {stepTitles[currentStep]}
        </Text>
      </View>

      <StepperIndicator
        currentStep={currentStep}
        totalSteps={TOTAL_STEPS}
        theme={theme}
      />

      <ScrollView
        style={styles.scrollViewContainer}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {renderStepContent()}
      </ScrollView>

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
            <View style={{ position: "absolute", left: 12, top: "45%" }}>
              <TouchableOpacity
                onPress={() => setGalleryIndex((i) => Math.max(0, i - 1))}
              >
                <MaterialIcons name="chevron-left" size={48} color="#fff" />
              </TouchableOpacity>
            </View>
            <View style={{ position: "absolute", right: 12, top: "45%" }}>
              <TouchableOpacity
                onPress={() =>
                  setGalleryIndex((i) =>
                    Math.min(selectedImages.length - 1, i + 1),
                  )
                }
              >
                <MaterialIcons name="chevron-right" size={48} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
        </SafeAreaView>
      </Modal>

      <View style={[styles.bottomNavigation, dynamicStyles.card]}>
        <TouchableOpacity
          style={[
            styles.navButton,
            styles.cancelButton,
            { borderColor: theme.primary },
          ]}
          onPress={() => (currentStep === 1 ? router.back() : handlePrevious())}
          disabled={isSaving || isUploadingAnyImage}
        >
          <Text style={[styles.navButtonText, { color: theme.primary }]}>
            {currentStep === 1 ? "Cancel" : "Back"}
          </Text>
        </TouchableOpacity>

        {currentStep === TOTAL_STEPS ? (
          <TouchableOpacity
            style={[
              styles.navButton,
              styles.submitButton,
              dynamicStyles.button,
            ]}
            onPress={handleSubmit}
            disabled={isSaving || isUploadingAnyImage}
          >
            {isSaving || isUploadingAnyImage ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <MaterialIcons name="check" size={20} color="#fff" />
                <Text style={styles.submitButtonText}>Update Property</Text>
              </>
            )}
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.navButton, styles.nextButton, dynamicStyles.button]}
            onPress={handleNext}
            disabled={isSaving || isUploadingAnyImage}
          >
            <Text style={styles.nextButtonText}>Next</Text>
            <MaterialIcons name="arrow-forward" size={20} color="#fff" />
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}

// StepperIndicator Component
function StepperIndicator({
  currentStep,
  totalSteps,
  theme,
}: {
  currentStep: number;
  totalSteps: number;
  theme: any;
}) {
  const steps = Array.from({ length: totalSteps }, (_, i) => i + 1);

  return (
    <View style={styles.stepperContainer}>
      <View style={styles.stepsRow}>
        {steps.map((step, index) => {
          const isCompleted = step < currentStep;
          const isCurrent = step === currentStep;

          return (
            <View key={step} style={styles.stepItemContainer}>
              <View
                style={[
                  styles.stepCircle,
                  {
                    backgroundColor: isCompleted
                      ? theme.primary
                      : isCurrent
                        ? theme.primary
                        : theme.surfaceVariant,
                    borderColor: theme.border,
                  },
                ]}
              >
                {isCompleted ? (
                  <MaterialIcons name="check" size={20} color="#fff" />
                ) : (
                  <Text
                    style={[
                      styles.stepNumber,
                      {
                        color: isCurrent ? "#fff" : theme.textSecondary,
                      },
                    ]}
                  >
                    {step}
                  </Text>
                )}
              </View>

              {index < totalSteps - 1 && (
                <View
                  style={[
                    styles.stepLine,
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,0,0,0.08)",
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: "Atkinson-Bold",
    marginBottom: 6,
  },
  stepCounter: {
    fontSize: 13,
    fontFamily: "Atkinson-Regular",
  },
  stepperContainer: {
    paddingHorizontal: 16,
    paddingVertical: 20,
    backgroundColor: "rgba(0,0,0,0.01)",
  },
  stepsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  stepItemContainer: {
    flex: 1,
    alignItems: "center",
    flexDirection: "row",
  },
  stepCircle: {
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
  stepNumber: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
  },
  stepLine: {
    flex: 1,
    height: 2,
    marginHorizontal: 8,
  },
  centerContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  scrollViewContainer: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 24,
  },
  imageGalleryContent: {
    paddingBottom: 8,
  },
  bottomNavigation: {
    flexDirection: "row",
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: 1,
    backgroundColor: "rgba(0,0,0,0.01)",
  },
  navButton: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    minHeight: 48,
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
    fontSize: 12,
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
  previewRow: {
    gap: 4,
    marginBottom: 4,
  },
  previewGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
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
    paddingHorizontal: 0,
  },
  previewCardActive: {
    transform: [{ scale: 1.04 }],
    borderColor: "rgba(0,0,0,0.08)",
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 9,
  },
  previewImage: {
    width: "100%",
    height: "100%",
  },
  previewOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "space-between",
    padding: 10,
    backgroundColor: "rgba(0,0,0,0.18)",
  },
  previewTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  dragHandle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.86)",
  },
  dragHandleActive: {
    backgroundColor: "rgba(255,255,255,0.97)",
  },
  dragHandleText: {
    fontSize: 10,
    fontFamily: "Atkinson-Bold",
    letterSpacing: 0.4,
  },
  primaryBadge: {
    alignSelf: "flex-start",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  primaryBadgeText: {
    color: "#fff",
    fontSize: 10,
    fontFamily: "Atkinson-Bold",
  },
  previewActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 6,
  },
  previewActionButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  uploadingBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.94)",
    borderWidth: 1,
  },
  uploadProgressRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  uploadingBadgeText: {
    fontSize: 10,
    fontFamily: "Atkinson-Bold",
    letterSpacing: 0.3,
  },
  uploadProgressContainer: {
    backgroundColor: "rgba(0,0,0,0.58)",
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  uploadProgressText: {
    color: "#fff",
    fontSize: 11,
    fontFamily: "Atkinson-Bold",
  },
  uploadProgressLabel: {
    color: "#fff",
    fontSize: 11,
    fontFamily: "Atkinson-Bold",
    opacity: 0.9,
  },
  uploadProgressTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.18)",
    overflow: "hidden",
  },
  uploadProgressFill: {
    height: "100%",
    borderRadius: 999,
  },
  emptyPreviewContainer: {
    marginTop: 4,
  },
  imagePreviewContainer: {
    position: "relative",
    borderRadius: 12,
    overflow: "hidden",
  },
  imagePreview: {
    width: "100%",
    height: 220,
    borderRadius: 12,
  },
  removeImageButton: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center",
    justifyContent: "center",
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
  buttonContainer: {
    flexDirection: "row",
    gap: 12,
  },
  cancelButton: {
    paddingVertical: 13,
    borderRadius: 10,
    borderWidth: 1.5,
    justifyContent: "center",
    alignItems: "center",
  },
  cancelButtonText: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
  },
  navButtonText: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
    color: "white",
  },
  nextButton: {
    backgroundColor: undefined,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  nextButtonText: {
    color: "white",
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
  },
  submitButton: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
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
  preparingImagesContainer: {
    height: 200,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 16,
    gap: 12,
  },
  preparingImagesText: {
    fontSize: 13,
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
    gap: 12,
    zIndex: 10,
    borderRadius: 12,
  },
  uploadingOverlayText: {
    fontSize: 13,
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
    borderRadius: 12,
    zIndex: 5,
  },
  imagesGridContainer: {
    marginTop: 16,
  },
  imagesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    justifyContent: "space-between",
  },
  imageSmallPreviewBadge: {
    position: "absolute",
    bottom: 8,
    right: 8,
    backgroundColor: "rgba(255,255,255,0.9)",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  primaryImageButton: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
  },
  imageCounterText: {
    fontSize: 12,
    fontFamily: "Atkinson-Bold",
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "Atkinson-Bold",
    marginBottom: 16,
    textAlign: "center",
  },
});
