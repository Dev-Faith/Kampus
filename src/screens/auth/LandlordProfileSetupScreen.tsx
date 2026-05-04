/**
 * Landlord Profile Setup Screen - Complete landlord profile after authentication
 */

import { useCompleteProfileMutation } from "@/api/landlords.api";
import { useTheme } from "@/contexts/ThemeContext";
import StorageService from "@/services/storage.service";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setUser } from "@/store/slices/authSlice";
import { MaterialIcons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import React, { useMemo } from "react";
import { Controller, useForm } from "react-hook-form";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Toast from "react-native-toast-message";

interface LandlordProfileFormData {
  fullName: string;
  businessName?: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountName: string;
  bvn: string;
  businessRegistration?: string;
  profilePicture?: string;
}

const LandlordProfileSetupScreen: React.FC = () => {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const { theme } = useTheme();
  const dynamicStyles = useMemo(() => createDynamicStyles(theme), [theme]);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<LandlordProfileFormData>({
    defaultValues: {
      fullName: user?.fullName || "",
      businessName: "",
      bankName: "",
      bankAccountNumber: "",
      bankAccountName: "",
      bvn: "",
      businessRegistration: "",
    },
  });

  const [completeProfile, { isLoading }] = useCompleteProfileMutation();
  const [selectedImage, setSelectedImage] = React.useState<string | null>(null);

  const onSubmit = async (data: LandlordProfileFormData) => {
    try {
      const result = await completeProfile({
        fullName: data.fullName,
        businessName: data.businessName,
        bankName: data.bankName,
        bankAccountNumber: data.bankAccountNumber,
        bankAccountName: data.bankAccountName,
        bvn: data.bvn,
        businessRegistration: data.businessRegistration,
        profilePicture: selectedImage || undefined,
      }).unwrap();

      // Update Redux state and storage
      dispatch(setUser(result as any));

      // Try to save to storage with retry for AsyncStorage race condition
      try {
        await StorageService.setUser(result as any);
      } catch (storageError) {
        console.warn(
          "[LandlordProfileSetup] Storage error (continuing):",
          storageError,
        );
        // Continue anyway - user is logged in via Redux even if storage fails
      }

      Toast.show({
        type: "success",
        text1: "Profile Complete",
        text2: "Welcome to Kampus Landlord!",
      });

      // Navigate to biometric setup (user can optionally enable fingerprint)
      // After biometric setup screen, they'll be routed to landlord dashboard
      router.push("/(auth)/biometric-setup");
    } catch (error: any) {
      console.error("[LandlordProfileSetup] Error:", error);
      const errorMessage =
        error?.data?.message ||
        error?.message ||
        "Failed to complete profile. Please try again.";
      Toast.show({
        type: "error",
        text1: "Profile Setup Failed",
        text2: errorMessage,
      });
    }
  };

  const handleImagePick = async () => {
    try {
      // Request camera roll permissions
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (status !== "granted") {
        Toast.show({
          type: "error",
          text1: "Permission Denied",
          text2: "Camera roll permission is required to pick images",
        });
        return;
      }

      // Launch image picker
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled) {
        // Get the first asset (result.assets is an array)
        const imageUri = result.assets[0].uri;
        setSelectedImage(imageUri);
        Toast.show({
          type: "success",
          text1: "Photo Selected",
          text2: "Your profile photo has been updated",
        });
      }
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Error",
        text2: "Failed to pick image. Please try again.",
      });
      console.error("Image picker error:", error);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={[styles.container, dynamicStyles.container]}
      enabled={true}
      keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        scrollEnabled={true}
      >
        {/* Header */}
        <View style={styles.headerContainer}>
          <Text style={[styles.title, dynamicStyles.title]}>
            Complete Your Profile
          </Text>
          <Text style={[styles.subtitle, dynamicStyles.subtitle]}>
            Tell us about your business and banking details
          </Text>
        </View>

        {/* Profile Picture Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionHeader, dynamicStyles.sectionHeader]}>
            Profile Photo
          </Text>
          <TouchableOpacity
            style={[styles.imageContainer, dynamicStyles.card]}
            onPress={handleImagePick}
          >
            {selectedImage ? (
              <Image
                source={{ uri: selectedImage }}
                style={styles.profileImage}
              />
            ) : (
              <View style={styles.imagePlaceholder}>
                <MaterialIcons
                  name="add-a-photo"
                  size={48}
                  color={theme.textSecondary}
                />
                <Text style={[styles.imageText, dynamicStyles.imageText]}>
                  Tap to add photo
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* Personal Information Section */}
        <View style={[styles.section, dynamicStyles.cardSection]}>
          <Text style={[styles.sectionHeader, dynamicStyles.sectionHeader]}>
            Personal Information
          </Text>

          {/* Full Name */}
          <View style={styles.fieldContainer}>
            <Text style={[styles.label, dynamicStyles.label]}>Full Name *</Text>
            <Controller
              control={control}
              name="fullName"
              rules={{ required: "Full name is required" }}
              render={({ field: { value, onChange } }) => (
                <TextInput
                  style={[styles.input, dynamicStyles.input]}
                  placeholder="Your full name"
                  value={value}
                  onChangeText={onChange}
                  placeholderTextColor={theme.textSecondary}
                />
              )}
            />
            {errors.fullName && (
              <Text style={styles.errorText}>{errors.fullName.message}</Text>
            )}
          </View>
        </View>

        {/* Business Information Section */}
        <View style={[styles.section, dynamicStyles.cardSection]}>
          <Text style={[styles.sectionHeader, dynamicStyles.sectionHeader]}>
            Business Information
          </Text>

          {/* Business Name */}
          <View style={styles.fieldContainer}>
            <Text style={[styles.label, dynamicStyles.label]}>
              Business Name (Optional)
            </Text>
            <Controller
              control={control}
              name="businessName"
              render={({ field: { value, onChange } }) => (
                <TextInput
                  style={[styles.input, dynamicStyles.input]}
                  placeholder="e.g., ABC Properties Ltd"
                  value={value}
                  onChangeText={onChange}
                  placeholderTextColor={theme.textSecondary}
                />
              )}
            />
          </View>

          {/* Business Registration */}
          <View style={styles.fieldContainer}>
            <Text style={[styles.label, dynamicStyles.label]}>
              Business Registration Number (Optional)
            </Text>
            <Controller
              control={control}
              name="businessRegistration"
              render={({ field: { value, onChange } }) => (
                <TextInput
                  style={[styles.input, dynamicStyles.input]}
                  placeholder="CAC registration number"
                  value={value}
                  onChangeText={onChange}
                  placeholderTextColor={theme.textSecondary}
                />
              )}
            />
          </View>
        </View>

        {/* Bank Details Section */}
        <View style={[styles.section, dynamicStyles.cardSection]}>
          <Text style={[styles.sectionHeader, dynamicStyles.sectionHeader]}>
            Banking Details
          </Text>

          {/* Bank Name */}
          <View style={styles.fieldContainer}>
            <Text style={[styles.label, dynamicStyles.label]}>Bank Name *</Text>
            <Controller
              control={control}
              name="bankName"
              rules={{ required: "Bank name is required" }}
              render={({ field: { value, onChange } }) => (
                <TextInput
                  style={[styles.input, dynamicStyles.input]}
                  placeholder="e.g., Zenith Bank"
                  value={value}
                  onChangeText={onChange}
                  placeholderTextColor={theme.textSecondary}
                />
              )}
            />
            {errors.bankName && (
              <Text style={styles.errorText}>{errors.bankName.message}</Text>
            )}
          </View>

          {/* Bank Account Name */}
          <View style={styles.fieldContainer}>
            <Text style={[styles.label, dynamicStyles.label]}>
              Account Holder Name *
            </Text>
            <Controller
              control={control}
              name="bankAccountName"
              rules={{ required: "Account name is required" }}
              render={({ field: { value, onChange } }) => (
                <TextInput
                  style={[styles.input, dynamicStyles.input]}
                  placeholder="Name on your bank account"
                  value={value}
                  onChangeText={onChange}
                  placeholderTextColor={theme.textSecondary}
                />
              )}
            />
            {errors.bankAccountName && (
              <Text style={styles.errorText}>
                {errors.bankAccountName.message}
              </Text>
            )}
          </View>

          {/* Bank Account Number */}
          <View style={styles.fieldContainer}>
            <Text style={[styles.label, dynamicStyles.label]}>
              Account Number *
            </Text>
            <Controller
              control={control}
              name="bankAccountNumber"
              rules={{ required: "Account number is required" }}
              render={({ field: { value, onChange } }) => (
                <TextInput
                  style={[styles.input, dynamicStyles.input]}
                  placeholder="10-digit account number"
                  value={value}
                  onChangeText={onChange}
                  placeholderTextColor={theme.textSecondary}
                  keyboardType="numeric"
                />
              )}
            />
            {errors.bankAccountNumber && (
              <Text style={styles.errorText}>
                {errors.bankAccountNumber.message}
              </Text>
            )}
          </View>

          {/* BVN */}
          <View style={styles.fieldContainer}>
            <Text style={[styles.label, dynamicStyles.label]}>
              BVN (Bank Verification Number) *
            </Text>
            <Controller
              control={control}
              name="bvn"
              rules={{ required: "BVN is required" }}
              render={({ field: { value, onChange } }) => (
                <TextInput
                  style={[styles.input, dynamicStyles.input]}
                  placeholder="11-digit BVN"
                  value={value}
                  onChangeText={onChange}
                  placeholderTextColor={theme.textSecondary}
                  keyboardType="numeric"
                />
              )}
            />
            {errors.bvn && (
              <Text style={styles.errorText}>{errors.bvn.message}</Text>
            )}
          </View>
        </View>

        {/* Submit Button */}
        <TouchableOpacity
          style={[styles.submitButton, dynamicStyles.submitButton]}
          onPress={handleSubmit(onSubmit)}
          disabled={isLoading}
        >
          {isLoading ? (
            <ActivityIndicator color={theme.buttonText} />
          ) : (
            <Text style={[styles.submitButtonText, dynamicStyles.buttonText]}>
              Complete Profile
            </Text>
          )}
        </TouchableOpacity>

        <View style={styles.bottomPadding} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 64,
    paddingBottom: 20,
  },
  headerContainer: {
    marginBottom: 20,
    marginTop: 0,
  },
  title: {
    fontSize: 28,
    fontFamily: "Atkinson-Bold",
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 16,
    fontFamily: "Atkinson-Regular",
    lineHeight: 24,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    fontSize: 18,
    fontFamily: "Atkinson-Bold",
    marginBottom: 16,
  },

  // Profile Photo Section
  imageContainer: {
    width: "100%",
    height: 160,
    borderRadius: 16,
    borderWidth: 2,
    borderStyle: "dashed",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  imagePlaceholder: {
    justifyContent: "center",
    alignItems: "center",
    width: "100%",
    height: "100%",
  },
  profileImage: {
    width: "100%",
    height: "100%",
    borderRadius: 14,
  },
  imageText: {
    fontSize: 14,
    marginTop: 12,
    fontFamily: "Atkinson-Regular",
  },

  // Form Fields
  fieldContainer: {
    marginBottom: 16,
  },
  label: {
    fontSize: 15,
    fontFamily: "Atkinson-Bold",
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 16,
    fontSize: 15,
    fontFamily: "Atkinson-Regular",
  },
  errorText: {
    color: "#EF4444",
    fontSize: 13,
    marginTop: 6,
    fontFamily: "Atkinson-Regular",
  },

  // Submit Button
  submitButton: {
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 24,
    marginBottom: 8,
  },
  submitButtonText: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
    letterSpacing: 0.5,
  },
  bottomPadding: {
    height: 8,
  },
});

const createDynamicStyles = (theme: any) =>
  StyleSheet.create({
    container: {
      backgroundColor: theme.background,
    },
    title: {
      color: theme.text,
    },
    subtitle: {
      color: theme.textSecondary,
    },
    sectionHeader: {
      color: theme.text,
    },
    card: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
    cardSection: {
      backgroundColor: theme.surface,
      borderRadius: 12,
      padding: 16,
      borderWidth: 1,
      borderColor: theme.border,
    },
    imageText: {
      color: theme.textSecondary,
    },
    label: {
      color: theme.text,
    },
    input: {
      color: theme.text,
      borderColor: theme.border,
      backgroundColor: theme.surfaceVariant,
    },
    submitButton: {
      backgroundColor: theme.primary,
    },
    buttonText: {
      color: theme.buttonText,
    },
  });

export default LandlordProfileSetupScreen;
