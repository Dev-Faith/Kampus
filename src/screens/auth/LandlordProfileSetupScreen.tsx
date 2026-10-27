/**
 * Landlord Profile Setup Screen - Complete landlord profile after authentication
 */

import { useGetCurrentUserQuery } from "@/api/auth.api";
import { useCompleteProfileMutation } from "@/api/landlords.api";
import { useTheme } from "@/contexts/ThemeContext";
import {
  getAuthAccessTokenCache,
  setAuthTokenCache,
} from "@/services/authTokenCache";
import CloudinaryService from "@/services/cloudinary.service";
import { StorageService } from "@/services/storage.service";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setProfileCompleted, setUser } from "@/store/slices/authSlice";
import { MaterialIcons } from "@expo/vector-icons";
import BottomSheet, { BottomSheetView } from "@gorhom/bottom-sheet";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import React, { useMemo, useRef, useState } from "react";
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
import { SafeAreaView } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";

interface LandlordProfileFormData {
  fullName: string;
  email: string;
  password: string;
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
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const loginMethod = useAppSelector((state) => state.auth.loginMethod);
  const { data: currentUser } = useGetCurrentUserQuery(undefined, {
    skip: !accessToken,
  });
  const { theme, isDark } = useTheme();
  const dynamicStyles = useMemo(() => createDynamicStyles(theme), [theme]);
  const landlordProfile = currentUser?.landlord ?? null;
  const profileRoot = currentUser ?? user;
  const hasExistingPassword = loginMethod === "password";
  const [currentStep, setCurrentStep] = useState(0);
  const [showImagePickerSheet, setShowImagePickerSheet] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const bottomSheetRef = useRef<any>(null);

  const STEPS = [
    { title: "Personal Info", description: "Your name and email" },
    { title: "Password", description: "Create a secure password" },
    {
      title: "Business Info",
      description: "Business and registration details",
    },
    { title: "Banking Details", description: "Bank account information" },
    { title: "Photo", description: "Add a profile picture" },
    { title: "Review", description: "Confirm your details" },
  ];

  const {
    control,
    handleSubmit,
    reset,
    getValues,
    trigger,
    formState: { errors },
  } = useForm<LandlordProfileFormData>({
    defaultValues: {
      fullName: profileRoot?.fullName || "",
      email: profileRoot?.email || "",
      password: "",
      businessName: landlordProfile?.businessName || "",
      bankName: landlordProfile?.bankName || "",
      bankAccountNumber: landlordProfile?.bankAccountNumber || "",
      bankAccountName: landlordProfile?.bankAccountName || "",
      bvn: landlordProfile?.bvn || "",
      businessRegistration: landlordProfile?.businessRegistration || "",
    },
  });

  React.useEffect(() => {
    if (!profileRoot && !landlordProfile) return;

    reset({
      fullName: profileRoot?.fullName || "",
      email: profileRoot?.email || "",
      password: "",
      businessName: landlordProfile?.businessName || "",
      bankName: landlordProfile?.bankName || "",
      bankAccountNumber: landlordProfile?.bankAccountNumber || "",
      bankAccountName: landlordProfile?.bankAccountName || "",
      bvn: landlordProfile?.bvn || "",
      businessRegistration: landlordProfile?.businessRegistration || "",
    });
  }, [profileRoot, landlordProfile, reset]);

  const [completeProfile, { isLoading }] = useCompleteProfileMutation();
  const [selectedImage, setSelectedImage] = React.useState<string | null>(
    currentUser?.profilePicture || user?.profilePicture || null,
  );
  const [uploadingImage, setUploadingImage] = React.useState(false);

  // Validation for current step
  const validateStep = async (): Promise<boolean> => {
    const fields = {
      0: ["fullName", "email"],
      1: ["password"],
      2: [], // Business info is optional for individual private landlords
      3: ["bankName", "bankAccountNumber", "bankAccountName"],
      4: [],
      5: [],
    };

    const fieldsToValidate = fields[currentStep as keyof typeof fields] || [];
    if (currentStep === 1) {
      const passwordValue = getValues("password")?.trim();
      if (hasExistingPassword && !passwordValue) {
        return true;
      }

      return await trigger(["password"] as any);
    }

    if (fieldsToValidate.length === 0) return true;
    return await trigger(fieldsToValidate as any);
  };

  const handleSkipBanking = () => {
    setCurrentStep(4);
  };

  const handleNext = async () => {
    if (currentStep < STEPS.length - 1) {
      const isValid = await validateStep();
      if (isValid) {
        setCurrentStep((prev) => prev + 1);
      }
    }
  };

  const handlePrevious = () => {
    if (currentStep > 0) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  React.useEffect(() => {
    if (showImagePickerSheet) {
      bottomSheetRef.current?.expand();
    }
  }, [showImagePickerSheet]);

  const onSubmit = async (data: LandlordProfileFormData) => {
    try {
      const waitForToken = async (attempts = 6, delayMs = 250) => {
        for (let i = 0; i < attempts; i++) {
          const tokenFromCache = getAuthAccessTokenCache();
          if (tokenFromCache) return tokenFromCache;
          const tokenFromStorage = await StorageService.getAccessToken();
          if (tokenFromStorage) return tokenFromStorage;
          await new Promise((r) => setTimeout(r, delayMs));
        }
        return null;
      };

      const token = accessToken || (await waitForToken());

      console.log(
        "[LandlordProfileSetup] Token available before profile submit:",
        {
          hasToken: Boolean(token),
          tokenSource: token ? "present" : "missing",
        },
      );

      if (!token) {
        throw new Error("Missing auth token. Please login again.");
      }

      // Upload image to Cloudinary if selected, but avoid re-uploading
      // the same remote URL. Only upload when the image is a local uri
      // or when it differs from the existing `user.profilePicture`.
      const existingProfileUrl =
        currentUser?.profilePicture ?? (user as any)?.profilePicture;
      let profilePictureUrl: string | undefined = undefined;

      if (selectedImage) {
        const isRemote = /^https?:\/\//i.test(selectedImage);
        const isSameAsExisting =
          existingProfileUrl && selectedImage === existingProfileUrl;

        if (!isRemote || !isSameAsExisting) {
          setUploadingImage(true);
          try {
            console.log(
              "[LandlordProfileSetup] Uploading image to Cloudinary...",
            );
            profilePictureUrl = await CloudinaryService.uploadFromUri(
              selectedImage,
              "kampus/landlord-profiles",
            );
            console.log(
              "[LandlordProfileSetup] Image uploaded successfully:",
              profilePictureUrl,
            );
          } catch (uploadError: any) {
            console.error("[LandlordProfileSetup] Image upload failed:", {
              message: uploadError?.message,
              name: uploadError?.name,
              stack: uploadError?.stack,
              selectedImage,
              uploadError,
            });
            Toast.show({
              type: "error",
              text1: "Image Upload Failed",
              text2: uploadError.message || "Failed to upload profile photo",
            });
            setUploadingImage(false);
            return;
          }
          setUploadingImage(false);
        } else {
          profilePictureUrl = existingProfileUrl;
          console.log(
            "[LandlordProfileSetup] Skipping Cloudinary upload — selected image matches existing remote URL",
          );
        }
      } else {
        profilePictureUrl = existingProfileUrl ?? undefined;
        if (existingProfileUrl) {
          console.log(
            "[LandlordProfileSetup] No new image selected — reusing existing profilePicture",
            existingProfileUrl,
          );
        }
      }

      const resolvedFullName = (
        data.fullName?.trim() ||
        profileRoot?.fullName?.trim() ||
        ""
      ).trim();
      const resolvedEmail = (
        data.email?.trim() ||
        profileRoot?.email?.trim() ||
        ""
      ).trim();
      const passwordInputValue = data.password?.trim() || "";
      const resolvedBusinessName = (
        data.businessName?.trim() ||
        landlordProfile?.businessName?.trim() ||
        ""
      ).trim();
      const resolvedBankName = (
        data.bankName?.trim() ||
        landlordProfile?.bankName?.trim() ||
        ""
      ).trim();
      const resolvedBankAccountNumber = (
        data.bankAccountNumber?.trim() ||
        landlordProfile?.bankAccountNumber?.trim() ||
        ""
      ).trim();
      const resolvedBankAccountName = (
        data.bankAccountName?.trim() ||
        landlordProfile?.bankAccountName?.trim() ||
        ""
      ).trim();
      const resolvedBvn = (
        data.bvn?.trim() ||
        landlordProfile?.bvn?.trim() ||
        ""
      ).trim();
      const resolvedBusinessRegistration = (
        data.businessRegistration?.trim() ||
        landlordProfile?.businessRegistration?.trim() ||
        ""
      ).trim();
      const passwordToSubmit = hasExistingPassword
        ? passwordInputValue || undefined
        : passwordInputValue;
      const resolvedProfilePicture =
        profilePictureUrl ?? existingProfileUrl ?? "";
      const requiredFieldsFilled = Boolean(
        resolvedFullName &&
        resolvedBankName &&
        resolvedBankAccountName &&
        resolvedBankAccountNumber &&
        resolvedBvn,
      );
      const desiredProfileStatus = requiredFieldsFilled
        ? "COMPLETED"
        : "UNCOMPLETED";
      const currentProfileStatus = profileRoot?.profileStatus ?? "UNCOMPLETED";

      const profilePayload: any = {
        fullName: resolvedFullName,
        email: resolvedEmail,
        ...(passwordToSubmit ? { password: passwordToSubmit } : {}),
        businessName: resolvedBusinessName,
        bankName: resolvedBankName,
        bankAccountNumber: resolvedBankAccountNumber,
        bankAccountName: resolvedBankAccountName,
        bvn: resolvedBvn,
        businessRegistration: resolvedBusinessRegistration,
        profilePicture: resolvedProfilePicture,
        profileStatus: desiredProfileStatus,
      };

      const noTextChanges =
        resolvedFullName === (profileRoot?.fullName ?? "").trim() &&
        resolvedEmail === (profileRoot?.email ?? "").trim() &&
        !passwordInputValue &&
        resolvedBusinessName === (landlordProfile?.businessName ?? "").trim() &&
        resolvedBankName === (landlordProfile?.bankName ?? "").trim() &&
        resolvedBankAccountNumber ===
          (landlordProfile?.bankAccountNumber ?? "").trim() &&
        resolvedBankAccountName ===
          (landlordProfile?.bankAccountName ?? "").trim() &&
        resolvedBvn === (landlordProfile?.bvn ?? "").trim() &&
        resolvedBusinessRegistration ===
          (landlordProfile?.businessRegistration ?? "").trim();
      const noImageChange =
        resolvedProfilePicture === (existingProfileUrl ?? "");
      const noStatusChange = currentProfileStatus === desiredProfileStatus;

      // If nothing changed, skip the API call
      if (noTextChanges && noImageChange && noStatusChange) {
        dispatch(setProfileCompleted(requiredFieldsFilled));
        await StorageService.setProfileCompleted(requiredFieldsFilled);
        console.log(
          "[LandlordProfileSetup] No fields changed, skipping profile update",
        );
        Toast.show({
          type: "info",
          text1: "No Changes",
          text2: "Your profile information is already up to date.",
        });
        router.push("/(auth)/biometric-setup");
        return;
      }

      console.log(
        "[LandlordProfileSetup] Submitting profile payload:",
        profilePayload,
      );

      const result = await completeProfile({
        profileData: profilePayload,
        accessToken: token,
      }).unwrap();

      // Update Redux state and storage
      // Update Redux state and storage
      const completedUser = {
        ...profileRoot,
        ...result,
        fullName: resolvedFullName,
        email: resolvedEmail,
        businessName: resolvedBusinessName,
        bankName: resolvedBankName,
        bankAccountNumber: resolvedBankAccountNumber,
        bankAccountName: resolvedBankAccountName,
        bvn: resolvedBvn,
        businessRegistration: resolvedBusinessRegistration,
        profilePicture: resolvedProfilePicture,
        profileStatus: desiredProfileStatus,
      };

      dispatch(setUser(completedUser as any));
      dispatch(setProfileCompleted(requiredFieldsFilled));
      setAuthTokenCache({
        accessToken: (result as any)?.accessToken,
        refreshToken: (result as any)?.refreshToken,
      });

      // Try to save to storage with retry for AsyncStorage race condition
      try {
        await Promise.all([
          StorageService.setUser(completedUser as any),
          StorageService.setProfileCompleted(requiredFieldsFilled),
        ]);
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

      // Log detailed validation errors if present
      if (error?.data?.errors) {
        console.error(
          "[LandlordProfileSetup] Validation errors:",
          JSON.stringify(error.data.errors, null, 2),
        );
      }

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
      const { status: libraryStatus } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      const { status: cameraStatus } =
        await ImagePicker.requestCameraPermissionsAsync();

      if (libraryStatus !== "granted" && cameraStatus !== "granted") {
        Toast.show({
          type: "error",
          text1: "Permission Denied",
          text2: "Camera and gallery permissions are required",
        });
        return;
      }

      const cameraAvailable = cameraStatus === "granted";
      const libraryAvailable = libraryStatus === "granted";

      if (!cameraAvailable && !libraryAvailable) {
        Toast.show({
          type: "error",
          text1: "No Permissions",
          text2: "Please enable camera or gallery permissions",
        });
        return;
      }

      // Store availability status and open bottom sheet
      (window as any).__cameraAvailable = cameraAvailable;
      (window as any).__libraryAvailable = libraryAvailable;
      setShowImagePickerSheet(true);
    } catch (error) {
      console.error("[LandlordProfileSetup] Image picker error:", error);
      Toast.show({
        type: "error",
        text1: "Error",
        text2: "Failed to open image picker",
      });
    }
  };

  const launchCamera = async () => {
    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets?.[0]) {
        const imageUri = result.assets[0].uri;
        convertImageToBase64(imageUri);
      } else {
        // User cancelled the picker, reset sheet visibility if needed
        console.log("[LandlordProfileSetup] Camera cancelled by user");
      }
    } catch (error) {
      console.error("[LandlordProfileSetup] Camera error:", error);
      Toast.show({
        type: "error",
        text1: "Camera Error",
        text2: "Failed to capture photo",
      });
    }
  };

  const launchGallery = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets?.[0]) {
        const imageUri = result.assets[0].uri;
        convertImageToBase64(imageUri);
      } else {
        // User cancelled the picker, reset sheet visibility if needed
        console.log("[LandlordProfileSetup] Gallery cancelled by user");
      }
    } catch (error) {
      console.error("[LandlordProfileSetup] Gallery error:", error);
      Toast.show({
        type: "error",
        text1: "Gallery Error",
        text2: "Failed to select photo",
      });
    }
  };

  const convertImageToBase64 = async (imageUri: string) => {
    try {
      // Just store the URI - let Cloudinary handle the conversion
      setSelectedImage(imageUri);
      // Ensure sheet is closed after image selection
      setShowImagePickerSheet(false);
      Toast.show({
        type: "success",
        text1: "Photo Selected",
        text2: "Your profile photo has been added",
      });
    } catch (error) {
      console.error("[LandlordProfileSetup] Image selection error:", error);
      Toast.show({
        type: "error",
        text1: "Error",
        text2: "Failed to select image",
      });
    }
  };

  return (
    <SafeAreaView style={[styles.container, dynamicStyles.container]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
        enabled={true}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          scrollEnabled={true}
        >
          {/* Progress Bar */}
          <View style={[styles.progressSection, dynamicStyles.progressSection]}>
            <View style={styles.progressContainer}>
              <View
                style={[
                  styles.progressBar,
                  dynamicStyles.progressBar,
                  {
                    width: `${((currentStep + 1) / STEPS.length) * 100}%`,
                  },
                ]}
              />
            </View>
            <Text style={[styles.stepCounter, dynamicStyles.stepCounter]}>
              Step {currentStep + 1} of {STEPS.length}
            </Text>
          </View>

          {/* Header */}
          <View style={styles.headerContainer}>
            <Text style={[styles.title, dynamicStyles.title]}>
              {STEPS[currentStep].title}
            </Text>
            <Text style={[styles.subtitle, dynamicStyles.subtitle]}>
              {STEPS[currentStep].description}
            </Text>
          </View>

          <View style={styles.formContainer}>
            {/* Step 0: Personal Info */}
            {currentStep === 0 && (
              <>
                <View style={styles.fieldContainer}>
                  <Text style={[styles.label, dynamicStyles.label]}>
                    Full Name *
                  </Text>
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
                    <Text style={styles.errorText}>
                      {errors.fullName.message}
                    </Text>
                  )}
                </View>

                <View style={styles.fieldContainer}>
                  <Text style={[styles.label, dynamicStyles.label]}>
                    Email *
                  </Text>
                  <Controller
                    control={control}
                    name="email"
                    rules={{
                      required: "Email is required",
                      pattern: {
                        value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                        message: "Please enter a valid email address",
                      },
                    }}
                    render={({ field: { value, onChange } }) => (
                      <TextInput
                        style={[styles.input, dynamicStyles.input]}
                        placeholder="your.email@example.com"
                        value={value}
                        onChangeText={onChange}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        placeholderTextColor={theme.textSecondary}
                      />
                    )}
                  />
                  {errors.email && (
                    <Text style={styles.errorText}>{errors.email.message}</Text>
                  )}
                </View>
              </>
            )}

            {/* Step 1: Password */}
            {currentStep === 1 && (
              <View style={styles.fieldContainer}>
                <Text style={[styles.label, dynamicStyles.label]}>
                  {hasExistingPassword ? "Password (optional)" : "Password *"}
                </Text>
                <Controller
                  control={control}
                  name="password"
                  rules={{
                    ...(hasExistingPassword
                      ? {}
                      : { required: "Password is required" }),
                    minLength: {
                      value: 6,
                      message: "Password must be at least 6 characters",
                    },
                  }}
                  render={({ field: { value, onChange } }) => (
                    <View style={styles.passwordInputContainer}>
                      <TextInput
                        style={[
                          styles.input,
                          dynamicStyles.input,
                          styles.passwordInput,
                        ]}
                        placeholder="Set a secure password"
                        value={value}
                        onChangeText={onChange}
                        secureTextEntry={!showPassword}
                        placeholderTextColor={theme.textSecondary}
                      />
                      <TouchableOpacity
                        onPress={() => setShowPassword(!showPassword)}
                        style={styles.passwordToggleBtn}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      >
                        <MaterialIcons
                          name={showPassword ? "visibility" : "visibility-off"}
                          size={24}
                          color={theme.textSecondary}
                        />
                      </TouchableOpacity>
                    </View>
                  )}
                />
                <Text style={[styles.helperText, dynamicStyles.helperText]}>
                  {hasExistingPassword
                    ? "Leave this blank to keep your current password. Enter a new one only if you want to change it."
                    : "You are creating a password for the first time."}
                </Text>
                {errors.password && (
                  <Text style={styles.errorText}>
                    {errors.password.message}
                  </Text>
                )}
                <Text style={[styles.helperText, dynamicStyles.helperText]}>
                  Use at least 6 characters
                </Text>
              </View>
            )}

            {/* Step 2: Business Info */}
            {currentStep === 2 && (
              <>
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
              </>
            )}

            {/* Step 3: Banking Details */}
            {currentStep === 3 && (
              <>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "flex-start",
                    padding: 12,
                    borderRadius: 10,
                    backgroundColor: isDark ? theme.primarySubtle : theme.infoLight,
                    borderColor: isDark ? "#2A342D" : "#D3ECFA",
                    borderWidth: 1,
                    gap: 10,
                    marginBottom: 16,
                  }}
                >
                  <MaterialIcons
                    name="shield"
                    size={22}
                    color={theme.primary}
                    style={{ marginTop: 2 }}
                  />
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        fontSize: 13,
                        fontFamily: "Jakarta-Bold",
                        color: theme.primary,
                        marginBottom: 2,
                      }}
                    >
                      Payout Bank Details
                    </Text>
                    <Text
                      style={{
                        fontSize: 11,
                        fontFamily: "Jakarta-Regular",
                        color: theme.textSecondary,
                        lineHeight: 16,
                      }}
                    >
                      Your payout details are used to set up future transfers. Transfer availability and timing depend on the configured payment provider.
                    </Text>
                  </View>
                </View>

                <View style={styles.fieldContainer}>
                  <Text style={[styles.label, dynamicStyles.label]}>
                    Bank Name *
                  </Text>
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
                    <Text style={styles.errorText}>
                      {errors.bankName.message}
                    </Text>
                  )}
                </View>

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
                        maxLength={10}
                      />
                    )}
                  />
                  {errors.bankAccountNumber && (
                    <Text style={styles.errorText}>
                      {errors.bankAccountNumber.message}
                    </Text>
                  )}
                </View>

                <View style={styles.fieldContainer}>
                  <Text style={[styles.label, dynamicStyles.label]}>
                    BVN (Optional for initial setup)
                  </Text>
                  <Controller
                    control={control}
                    name="bvn"
                    render={({ field: { value, onChange } }) => (
                      <TextInput
                        style={[styles.input, dynamicStyles.input]}
                        placeholder="11-digit BVN"
                        value={value}
                        onChangeText={onChange}
                        placeholderTextColor={theme.textSecondary}
                        keyboardType="numeric"
                        maxLength={11}
                      />
                    )}
                  />
                </View>

                <TouchableOpacity
                  style={{
                    paddingVertical: 12,
                    alignItems: "center",
                    marginTop: 6,
                  }}
                  onPress={handleSkipBanking}
                >
                  <Text
                    style={{
                      color: theme.primary,
                      fontSize: 13,
                      fontFamily: "Jakarta-SemiBold",
                    }}
                  >
                    Skip for now — Set up in Profile before first payout
                  </Text>
                </TouchableOpacity>
              </>
            )}

            {/* Step 4: Photo Upload */}
            {currentStep === 4 && (
              <>
                <TouchableOpacity
                  style={[styles.imageContainer, dynamicStyles.card]}
                  onPress={handleImagePick}
                >
                  {selectedImage ? (
                    <>
                      <Image
                        source={{ uri: selectedImage }}
                        style={styles.profileImage}
                      />
                      <View
                        style={[
                          styles.photoOverlay,
                          dynamicStyles.photoOverlay,
                        ]}
                      >
                        <MaterialIcons name="edit" size={24} color="#FFF" />
                        <Text style={styles.photoOverlayText}>
                          Change Photo
                        </Text>
                      </View>
                    </>
                  ) : (
                    <View style={styles.imagePlaceholder}>
                      <MaterialIcons
                        name="add-a-photo"
                        size={48}
                        color={theme.text}
                      />
                      <Text style={[styles.imageText, dynamicStyles.imageText]}>
                        Add Your Photo
                      </Text>
                      <Text
                        style={[
                          styles.imageSubText,
                          dynamicStyles.imageSubText,
                        ]}
                      >
                        (Optional)
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              </>
            )}

            {/* Step 5: Review */}
            {currentStep === 5 && (
              <View style={[styles.reviewSection, dynamicStyles.reviewSection]}>
                {selectedImage && (
                  <Image
                    source={{ uri: selectedImage }}
                    style={styles.reviewImage}
                  />
                )}
                <View style={styles.reviewItem}>
                  <Text style={styles.reviewLabel}>Full Name</Text>
                  <Text style={[styles.reviewValue, dynamicStyles.reviewValue]}>
                    {getValues("fullName")}
                  </Text>
                </View>
                <View style={styles.reviewItem}>
                  <Text style={styles.reviewLabel}>Email</Text>
                  <Text style={[styles.reviewValue, dynamicStyles.reviewValue]}>
                    {getValues("email")}
                  </Text>
                </View>
                {getValues("businessName") && (
                  <View style={styles.reviewItem}>
                    <Text style={styles.reviewLabel}>Business Name</Text>
                    <Text
                      style={[styles.reviewValue, dynamicStyles.reviewValue]}
                    >
                      {getValues("businessName")}
                    </Text>
                  </View>
                )}
                <View style={styles.reviewItem}>
                  <Text style={styles.reviewLabel}>Bank Name</Text>
                  <Text style={[styles.reviewValue, dynamicStyles.reviewValue]}>
                    {getValues("bankName")}
                  </Text>
                </View>
                <View style={styles.reviewItem}>
                  <Text style={styles.reviewLabel}>Account Number</Text>
                  <Text style={[styles.reviewValue, dynamicStyles.reviewValue]}>
                    {getValues("bankAccountNumber")}
                  </Text>
                </View>
                <View style={styles.reviewItem}>
                  <Text style={styles.reviewLabel}>BVN</Text>
                  <Text style={[styles.reviewValue, dynamicStyles.reviewValue]}>
                    {getValues("bvn")}
                  </Text>
                </View>
              </View>
            )}

            {/* Navigation Buttons */}
            <View style={styles.buttonContainer}>
              <TouchableOpacity
                style={[
                  styles.secondaryButton,
                  dynamicStyles.secondaryButton,
                  currentStep === 0 && styles.buttonDisabled,
                ]}
                onPress={handlePrevious}
                disabled={currentStep === 0}
              >
                <Text
                  style={[
                    styles.secondaryButtonText,
                    dynamicStyles.secondaryButtonText,
                  ]}
                >
                  Previous
                </Text>
              </TouchableOpacity>

              {currentStep === STEPS.length - 1 ? (
                <TouchableOpacity
                  style={[styles.submitButton, dynamicStyles.submitButton]}
                  onPress={handleSubmit(onSubmit)}
                  disabled={isLoading || uploadingImage}
                >
                  {isLoading || uploadingImage ? (
                    <ActivityIndicator color={theme.buttonText} />
                  ) : (
                    <Text
                      style={[
                        styles.submitButtonText,
                        dynamicStyles.submitButtonText,
                      ]}
                    >
                      Complete Profile
                    </Text>
                  )}
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[styles.submitButton, dynamicStyles.submitButton]}
                  onPress={handleNext}
                  disabled={isLoading || uploadingImage}
                >
                  <Text
                    style={[
                      styles.submitButtonText,
                      dynamicStyles.submitButtonText,
                    ]}
                  >
                    Next
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Image Picker Bottom Sheet - Only render when visible */}
      {showImagePickerSheet && (
        <BottomSheet
          ref={bottomSheetRef}
          snapPoints={[300]}
          enablePanDownToClose={true}
          onClose={() => setShowImagePickerSheet(false)}
          backgroundStyle={{ backgroundColor: theme.surface }}
          handleIndicatorStyle={{ backgroundColor: theme.textTertiary }}
        >
          <BottomSheetView
            style={[styles.sheetContainer, { backgroundColor: theme.surface }]}
          >
            <Text style={[styles.sheetTitle, { color: theme.text }]}>
              Select Photo
            </Text>

            {(window as any).__cameraAvailable && (
              <TouchableOpacity
                style={[
                  styles.sheetOption,
                  { borderBottomColor: theme.divider },
                ]}
                onPress={() => {
                  setShowImagePickerSheet(false);
                  launchCamera();
                }}
              >
                <MaterialIcons
                  name="camera-alt"
                  size={24}
                  color={theme.primary}
                />
                <View style={styles.optionContent}>
                  <Text style={[styles.optionTitle, { color: theme.text }]}>
                    Take Photo
                  </Text>
                  <Text
                    style={[
                      styles.optionDescription,
                      { color: theme.textSecondary },
                    ]}
                  >
                    Use your camera
                  </Text>
                </View>
                <MaterialIcons
                  name="chevron-right"
                  size={24}
                  color={theme.textTertiary}
                />
              </TouchableOpacity>
            )}

            {(window as any).__libraryAvailable && (
              <TouchableOpacity
                style={styles.sheetOption}
                onPress={() => {
                  setShowImagePickerSheet(false);
                  launchGallery();
                }}
              >
                <MaterialIcons name="image" size={24} color={theme.primary} />
                <View style={styles.optionContent}>
                  <Text style={[styles.optionTitle, { color: theme.text }]}>
                    Choose from Gallery
                  </Text>
                  <Text
                    style={[
                      styles.optionDescription,
                      { color: theme.textSecondary },
                    ]}
                  >
                    Select from your device
                  </Text>
                </View>
                <MaterialIcons
                  name="chevron-right"
                  size={24}
                  color={theme.textTertiary}
                />
              </TouchableOpacity>
            )}
          </BottomSheetView>
        </BottomSheet>
      )}
    </SafeAreaView>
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
  passwordInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    position: "relative",
  },
  passwordInput: {
    flex: 1,
    paddingRight: 45,
  },
  passwordToggleBtn: {
    position: "absolute",
    right: 16,
    padding: 8,
  },
  errorText: {
    color: "#EF4444",
    fontSize: 13,
    marginTop: 6,
    fontFamily: "Atkinson-Regular",
  },

  // Submit Button
  submitButton: {
    height: 52,
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 0,
    marginBottom: 0,
    flex: 1,
  },
  submitButtonText: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
    letterSpacing: 0.5,
  },

  // Multi-Step Form Styles
  progressSection: {
    marginBottom: 24,
    marginTop: -10,
  },
  progressContainer: {
    height: 4,
    backgroundColor: "#E0E0E0",
    borderRadius: 2,
    marginBottom: 12,
    overflow: "hidden",
  },
  progressBar: {
    height: "100%",
    borderRadius: 2,
  },
  stepCounter: {
    fontSize: 14,
    fontFamily: "Atkinson-Regular",
    textAlign: "center",
  },
  formContainer: {
    marginBottom: 24,
  },
  buttonContainer: {
    flexDirection: "row",
    gap: 12,
    marginTop: 32,
    marginBottom: 12,
  },
  secondaryButton: {
    height: 52,
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    flex: 1,
  },
  secondaryButtonText: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
    letterSpacing: 0.5,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  reviewSection: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
  },
  reviewImage: {
    width: 120,
    height: 120,
    borderRadius: 12,
    marginBottom: 16,
    alignSelf: "center",
  },
  reviewItem: {
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  reviewLabel: {
    fontSize: 12,
    fontFamily: "Atkinson-Regular",
    color: "#999",
    marginBottom: 4,
  },
  reviewValue: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
  },
  photoOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  photoOverlayText: {
    color: "#FFF",
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
  },
  imageSubText: {
    fontSize: 12,
    fontFamily: "Atkinson-Regular",
    marginTop: 6,
  },
  helperText: {
    fontSize: 12,
    fontFamily: "Atkinson-Regular",
    marginTop: 6,
  },

  bottomPadding: {
    height: 8,
  },
  sheetContainer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  sheetTitle: {
    fontSize: 18,
    fontFamily: "Atkinson-Bold",
    marginBottom: 16,
  },
  sheetOption: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  optionContent: {
    flex: 1,
    marginLeft: 12,
  },
  optionTitle: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
    marginBottom: 4,
  },
  optionDescription: {
    fontSize: 12,
    fontFamily: "Atkinson-Regular",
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
    imageSubText: {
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
    submitButtonText: {
      color: theme.buttonText,
    },
    buttonText: {
      color: theme.buttonText,
    },
    progressSection: {
      borderBottomColor: theme.border,
    },
    progressBar: {
      backgroundColor: theme.primary,
    },
    stepCounter: {
      color: theme.textSecondary,
    },
    secondaryButton: {
      borderColor: theme.primary,
      backgroundColor: theme.background,
    },
    secondaryButtonText: {
      color: theme.primary,
    },
    reviewSection: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
    },
    reviewValue: {
      color: theme.text,
    },
    photoOverlay: {
      backgroundColor: "rgba(0, 0, 0, 0.4)",
    },
    helperText: {
      color: theme.textSecondary,
    },
  });

export default LandlordProfileSetupScreen;
