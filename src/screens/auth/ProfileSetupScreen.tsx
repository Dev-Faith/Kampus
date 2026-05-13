/**
 * Profile Setup Screen - Complete student profile after authentication
 */

import {
  useCompleteProfileMutation,
  useGetCurrentUserQuery,
} from "@/api/auth.api";
import { useTheme } from "@/contexts/ThemeContext";
import { getAuthAccessTokenCache } from "@/services/authTokenCache";
import BiometricService from "@/services/biometric.service";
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

interface ProfileFormData {
  fullName: string;
  email: string;
  password: string;
  matricNumber: string;
  department: string;
  university?: string;
  profilePicture?: string;
}

const ProfileSetupScreen: React.FC = () => {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const user = useAppSelector((state): any => state.auth.user);
  const userRole = useAppSelector((state): any => state.auth.userRole);
  const loginMethod = useAppSelector((state) => state.auth.loginMethod);
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const refreshToken = useAppSelector((state) => state.auth.refreshToken);
  const { data: currentUser } = useGetCurrentUserQuery(undefined, {
    skip: !accessToken,
  });
  const [showImagePickerSheet, setShowImagePickerSheet] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const bottomSheetRef = useRef<any>(null);

  const STEPS = [
    { title: "Personal Info", description: "Your name and email" },
    { title: "Password", description: "Create a secure password" },
    { title: "Academic Info", description: "Matric number and department" },
    { title: "Photo", description: "Add a profile picture" },
    { title: "Review", description: "Confirm your details" },
  ];

  const studentProfile = currentUser?.student ?? null;
  const profileRoot = currentUser ?? user;
  const hasExistingPassword = loginMethod === "password";

  // Debug logging for backend response
  React.useEffect(() => {
    console.log("[ProfileSetupScreen] Backend response from /auth/me:", {
      currentUser,
      studentProfile,
      profileRoot,
      fullName: profileRoot?.fullName,
      matricNumber: studentProfile?.matricNumber,
      department: studentProfile?.department,
      university: studentProfile?.university,
    });
  }, [currentUser, studentProfile, profileRoot]);

  React.useEffect(() => {
    if (showImagePickerSheet) {
      bottomSheetRef.current?.expand();
    }
  }, [showImagePickerSheet]);
  React.useEffect(() => {
    // Debug: log tokens on mount to trace disappearance
    (async () => {
      try {
        const cacheToken = getAuthAccessTokenCache();
        const storedToken = await StorageService.getAccessToken();
        console.log("[ProfileSetupScreen] mount tokens:", {
          reduxAccessToken: accessToken,
          cacheToken,
          storedToken,
        });
      } catch (err) {
        console.warn("[ProfileSetupScreen] mount token read failed:", err);
      }
    })();
  }, []);
  const { theme } = useTheme();
  const dynamicStyles = useMemo(() => createDynamicStyles(theme), [theme]);
  const {
    control,
    handleSubmit,
    reset,
    getValues,
    trigger,
    formState: { errors },
  } = useForm<ProfileFormData>({
    defaultValues: {
      fullName: profileRoot?.fullName || "",
      email: profileRoot?.email || "",
      password: "",
      matricNumber: studentProfile?.matricNumber || "",
      department: studentProfile?.department || "",
      university: studentProfile?.university || "",
    },
  });

  React.useEffect(() => {
    if (!profileRoot && !studentProfile) return;

    const resetValues = {
      fullName: profileRoot?.fullName || "",
      email: profileRoot?.email || "",
      password: "",
      matricNumber: studentProfile?.matricNumber || "",
      department: studentProfile?.department || "",
      university: studentProfile?.university || "",
    };

    console.log(
      "[ProfileSetupScreen] Resetting form with values:",
      resetValues,
    );

    reset(resetValues);
  }, [profileRoot, studentProfile, reset]);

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
      2: ["matricNumber", "department"],
      3: [],
      4: [],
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

  const onSubmit = async (data: ProfileFormData) => {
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
        "[ProfileSetupScreen] Token available before profile submit:",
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

        // Upload only when local or different from existing remote URL
        if (!isRemote || !isSameAsExisting) {
          setUploadingImage(true);
          try {
            console.log(
              "[ProfileSetupScreen] Uploading image to Cloudinary...",
            );
            profilePictureUrl = await CloudinaryService.uploadFromUri(
              selectedImage,
              "kampus/student-profiles",
            );
            console.log(
              "[ProfileSetupScreen] Image uploaded successfully:",
              profilePictureUrl,
            );
          } catch (uploadError: any) {
            console.error("[ProfileSetupScreen] Image upload failed:", {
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
          // Use existing remote url when user didn't change image
          profilePictureUrl = existingProfileUrl;
          console.log(
            "[ProfileSetupScreen] Skipping Cloudinary upload — selected image matches existing remote URL",
          );
        }
      } else {
        // No selection made this session; keep existing URL if present
        profilePictureUrl = existingProfileUrl ?? undefined;
        if (existingProfileUrl) {
          console.log(
            "[ProfileSetupScreen] No new image selected — reusing existing profilePicture",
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
      const resolvedMatricNumber = (
        data.matricNumber?.trim() ||
        studentProfile?.matricNumber?.trim() ||
        ""
      ).trim();
      const resolvedDepartment = (
        data.department?.trim() ||
        studentProfile?.department?.trim() ||
        ""
      ).trim();
      const resolvedUniversity = (
        data.university?.trim() ||
        studentProfile?.university?.trim() ||
        ""
      ).trim();
      const passwordToSubmit = hasExistingPassword
        ? passwordInputValue || undefined
        : passwordInputValue;
      const resolvedProfilePicture =
        profilePictureUrl ?? existingProfileUrl ?? "";
      const requiredFieldsFilled = Boolean(
        resolvedFullName && resolvedMatricNumber && resolvedDepartment,
      );
      const desiredProfileStatus = requiredFieldsFilled
        ? "COMPLETED"
        : "UNCOMPLETED";
      const currentProfileStatus = profileRoot?.profileStatus ?? "UNCOMPLETED";

      const profilePayload: any = {
        fullName: resolvedFullName,
        email: resolvedEmail,
        ...(passwordToSubmit ? { password: passwordToSubmit } : {}),
        matricNumber: resolvedMatricNumber,
        department: resolvedDepartment,
        university: resolvedUniversity,
        profilePicture: resolvedProfilePicture,
        profileStatus: desiredProfileStatus,
      };

      const noTextChanges =
        resolvedFullName === (profileRoot?.fullName ?? "").trim() &&
        resolvedEmail === (profileRoot?.email ?? "").trim() &&
        !passwordInputValue &&
        resolvedMatricNumber === (studentProfile?.matricNumber ?? "").trim() &&
        resolvedDepartment === (studentProfile?.department ?? "").trim() &&
        resolvedUniversity === (studentProfile?.university ?? "").trim();
      const noImageChange =
        resolvedProfilePicture === (existingProfileUrl ?? "");
      const noStatusChange = currentProfileStatus === desiredProfileStatus;

      // If nothing changed, skip the API call
      if (noTextChanges && noImageChange && noStatusChange) {
        dispatch(setProfileCompleted(requiredFieldsFilled));
        await Promise.all([
          StorageService.setProfileCompleted(requiredFieldsFilled),
          // Ensure tokens are persisted to storage
          StorageService.setAccessToken(token),
          StorageService.setRefreshToken(refreshToken || ""),
        ]);
        console.log(
          "[ProfileSetupScreen] No fields changed, skipping profile update",
        );
        Toast.show({
          type: "info",
          text1: "No Changes",
          text2: "Your profile information is already up to date.",
        });
        const biometricEnabled = await BiometricService.isBiometricEnabled();
        if (biometricEnabled) {
          router.replace(
            userRole === "landlord" ? "/(landlord)/dashboard" : "/(tabs)",
          );
        } else {
          router.push("/(auth)/biometric-setup");
        }
        return;
      }

      console.log(
        "[ProfileSetupScreen] Submitting profile payload:",
        profilePayload,
      );

      // Log field values for debugging
      console.log("[ProfileSetupScreen] Form field values:", {
        fullName: data.fullName,
        email: data.email,
        matricNumber: data.matricNumber,
        department: data.department,
        university: data.university,
        profilePictureUrl,
      });

      try {
        console.log(
          "[ProfileSetupScreen] Submitting with token preview:",
          token ? `${String(token).slice(0, 8)}...` : "<no-token>",
        );
      } catch (tokErr) {
        // ignore
      }

      const result = await completeProfile({
        profileData: profilePayload,
        accessToken: token,
      }).unwrap();

      // Update Redux state and storage
      const completedUser = {
        ...profileRoot,
        ...result,
        fullName: resolvedFullName,
        email: resolvedEmail,
        matricNumber: resolvedMatricNumber,
        department: resolvedDepartment,
        university: resolvedUniversity,
        profilePicture: resolvedProfilePicture,
        profileStatus: desiredProfileStatus,
      };

      dispatch(setUser(completedUser as any));
      dispatch(setProfileCompleted(requiredFieldsFilled));
      await Promise.all([
        StorageService.setUser(completedUser as any),
        StorageService.setProfileCompleted(requiredFieldsFilled),
        // Ensure tokens are persisted to storage
        StorageService.setAccessToken(token),
        StorageService.setRefreshToken(refreshToken || ""),
      ]);

      Toast.show({
        type: "success",
        text1: "Profile Complete",
        text2: "Welcome to Kampus!",
      });

      // Check if biometric is already enabled
      const biometricEnabled = await BiometricService.isBiometricEnabled();
      if (biometricEnabled) {
        // Biometric already set up, go directly to home
        router.replace(
          userRole === "landlord" ? "/(landlord)/dashboard" : "/(tabs)",
        );
      } else {
        // Navigate to biometric setup (user can optionally enable fingerprint)
        // After biometric setup screen, they'll be routed to home
        router.push("/(auth)/biometric-setup");
      }
    } catch (err: any) {
      // Log raw error for debugging
      console.error(
        "[ProfileSetupScreen] Error completing profile - raw:",
        err,
      );

      // Log detailed validation errors if present
      if (err?.data?.errors) {
        console.error(
          "[ProfileSetupScreen] Validation errors:",
          JSON.stringify(err.data.errors, null, 2),
        );
      }

      // Normalize common RTK Query / fetch error shapes
      const status = err?.status ?? err?.originalStatus ?? null;
      const serverData = err?.data ?? err?.response ?? null;
      const fetchErrorMsg =
        err?.error || err?.fetchError || err?.message || null;
      let userMessage = "Please try again";

      if (status === "FETCH_ERROR" || fetchErrorMsg) {
        console.error(
          "[ProfileSetupScreen] Network/fetch error:",
          fetchErrorMsg,
        );
        userMessage = "Network error. Check your connection and try again.";
      } else if (status === 401 || status === 403) {
        console.error(
          "[ProfileSetupScreen] Unauthorized /auth/profile request (missing or invalid token)",
        );
        userMessage = "Session expired or unauthorized. Please login again.";
      } else if (serverData) {
        // Prefer server-provided message when available
        userMessage =
          serverData.message ||
          serverData.error ||
          JSON.stringify(serverData) ||
          userMessage;
      } else if (err?.message) {
        userMessage = err.message;
      }

      // Include requestId if present for easier backend correlation
      if (serverData?.requestId) {
        console.error("[ProfileSetupScreen] RequestId:", serverData.requestId);
      }

      Toast.show({
        type: "error",
        text1: "Profile Setup Failed",
        text2: userMessage,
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
      console.error("[ProfileSetupScreen] Image picker error:", error);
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
        console.log("[ProfileSetupScreen] Camera cancelled by user");
      }
    } catch (error) {
      console.error("[ProfileSetupScreen] Camera error:", error);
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
        console.log("[ProfileSetupScreen] Gallery cancelled by user");
      }
    } catch (error) {
      console.error("[ProfileSetupScreen] Gallery error:", error);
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
      console.error("[ProfileSetupScreen] Image selection error:", error);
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
                <Controller
                  control={control}
                  name="fullName"
                  rules={{
                    required: "Full name is required",
                    minLength: {
                      value: 3,
                      message: "Name must be at least 3 characters",
                    },
                  }}
                  render={({ field: { onChange, value } }) => (
                    <View style={styles.inputGroup}>
                      <Text style={styles.label}>Full Name *</Text>
                      <TextInput
                        style={[
                          styles.input,
                          dynamicStyles.input,
                          errors.fullName && styles.inputError,
                        ]}
                        placeholder="Enter your full name"
                        placeholderTextColor={theme.inputPlaceholder}
                        value={value}
                        onChangeText={onChange}
                        editable={!isLoading}
                      />
                      {errors.fullName && (
                        <Text style={styles.errorText}>
                          {errors.fullName.message}
                        </Text>
                      )}
                    </View>
                  )}
                />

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
                  render={({ field: { onChange, value } }) => (
                    <View style={styles.inputGroup}>
                      <Text style={styles.label}>Email *</Text>
                      <TextInput
                        style={[
                          styles.input,
                          dynamicStyles.input,
                          errors.email && styles.inputError,
                        ]}
                        placeholder="Enter your email address"
                        placeholderTextColor={theme.inputPlaceholder}
                        value={value}
                        onChangeText={onChange}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        editable={!isLoading}
                      />
                      {errors.email && (
                        <Text style={styles.errorText}>
                          {errors.email.message}
                        </Text>
                      )}
                    </View>
                  )}
                />
              </>
            )}

            {/* Step 1: Password */}
            {currentStep === 1 && (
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
                render={({ field: { onChange, value } }) => (
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>
                      {hasExistingPassword
                        ? "Password (optional)"
                        : "Password *"}
                    </Text>
                    <View style={styles.passwordInputContainer}>
                      <TextInput
                        style={[
                          styles.input,
                          dynamicStyles.input,
                          errors.password && styles.inputError,
                          styles.passwordInput,
                        ]}
                        placeholder="Set a secure password"
                        placeholderTextColor={theme.inputPlaceholder}
                        value={value}
                        onChangeText={onChange}
                        secureTextEntry={!showPassword}
                        editable={!isLoading}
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
              />
            )}

            {/* Step 2: Academic Info */}
            {currentStep === 2 && (
              <>
                <Controller
                  control={control}
                  name="matricNumber"
                  rules={{
                    required: "Matric number is required",
                    minLength: {
                      value: 5,
                      message: "Invalid matric number format",
                    },
                  }}
                  render={({ field: { onChange, value } }) => (
                    <View style={styles.inputGroup}>
                      <Text style={styles.label}>Matric Number *</Text>
                      <TextInput
                        style={[
                          styles.input,
                          dynamicStyles.input,
                          errors.matricNumber && styles.inputError,
                        ]}
                        placeholder="e.g., 21/0001"
                        placeholderTextColor={theme.inputPlaceholder}
                        value={value}
                        onChangeText={onChange}
                        editable={!isLoading}
                      />
                      {errors.matricNumber && (
                        <Text style={styles.errorText}>
                          {errors.matricNumber.message}
                        </Text>
                      )}
                    </View>
                  )}
                />

                <Controller
                  control={control}
                  name="department"
                  rules={{
                    required: "Department is required",
                    minLength: {
                      value: 2,
                      message: "Please enter a valid department",
                    },
                  }}
                  render={({ field: { onChange, value } }) => (
                    <View style={styles.inputGroup}>
                      <Text style={styles.label}>Department *</Text>
                      <TextInput
                        style={[
                          styles.input,
                          dynamicStyles.input,
                          errors.department && styles.inputError,
                        ]}
                        placeholder="e.g., Computer Science"
                        placeholderTextColor={theme.inputPlaceholder}
                        value={value}
                        onChangeText={onChange}
                        editable={!isLoading}
                      />
                      {errors.department && (
                        <Text style={styles.errorText}>
                          {errors.department.message}
                        </Text>
                      )}
                    </View>
                  )}
                />

                <Controller
                  control={control}
                  name="university"
                  render={({ field: { onChange, value } }) => (
                    <View style={styles.inputGroup}>
                      <Text style={styles.label}>University (Optional)</Text>
                      <TextInput
                        style={[
                          styles.input,
                          dynamicStyles.input,
                          errors.university && styles.inputError,
                        ]}
                        placeholder="e.g., University of Lagos"
                        placeholderTextColor={theme.inputPlaceholder}
                        value={value}
                        onChangeText={onChange}
                        editable={!isLoading}
                      />
                      {errors.university && (
                        <Text style={styles.errorText}>
                          {errors.university.message}
                        </Text>
                      )}
                    </View>
                  )}
                />
              </>
            )}

            {/* Step 3: Photo Upload */}
            {currentStep === 3 && (
              <>
                <TouchableOpacity
                  style={[
                    styles.imageUploadContainer,
                    dynamicStyles.imageUploadContainer,
                  ]}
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
                    <View
                      style={[
                        styles.imagePlaceholder,
                        dynamicStyles.imagePlaceholder,
                      ]}
                    >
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

            {/* Step 4: Review */}
            {currentStep === 4 && (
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
                <View style={styles.reviewItem}>
                  <Text style={styles.reviewLabel}>Matric Number</Text>
                  <Text style={[styles.reviewValue, dynamicStyles.reviewValue]}>
                    {getValues("matricNumber")}
                  </Text>
                </View>
                <View style={styles.reviewItem}>
                  <Text style={styles.reviewLabel}>Department</Text>
                  <Text style={[styles.reviewValue, dynamicStyles.reviewValue]}>
                    {getValues("department")}
                  </Text>
                </View>
                {getValues("university") && (
                  <View style={styles.reviewItem}>
                    <Text style={styles.reviewLabel}>University</Text>
                    <Text
                      style={[styles.reviewValue, dynamicStyles.reviewValue]}
                    >
                      {getValues("university")}
                    </Text>
                  </View>
                )}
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
                      Complete Setup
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
    paddingTop: 20,
    paddingBottom: 20,
  },
  progressSection: {
    marginBottom: 32,
  },
  progressContainer: {
    height: 6,
    backgroundColor: "#E0E0E0",
    borderRadius: 3,
    overflow: "hidden",
    marginBottom: 12,
  },
  progressBar: {
    height: "100%",
    backgroundColor: "#4CAF50",
  },
  stepCounter: {
    fontSize: 14,
    fontFamily: "Atkinson-Regular",
    textAlign: "center",
  },
  buttonContainer: {
    flexDirection: "row",
    gap: 12,
    marginTop: 32,
    marginBottom: 16,
  },
  secondaryButton: {
    flex: 1,
    height: 52,
    padding: 14,
    borderRadius: 8,
    borderWidth: 2,
    justifyContent: "center",
    alignItems: "center",
  },
  secondaryButtonText: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  reviewSection: {
    marginTop: 16,
  },
  reviewImage: {
    width: "100%",
    height: 200,
    borderRadius: 8,
    marginBottom: 24,
  },
  reviewItem: {
    marginBottom: 16,
    paddingBottom: 16,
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
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
  },
  photoOverlayText: {
    color: "#FFF",
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
    marginTop: 8,
  },
  imageSubText: {
    fontSize: 13,
    fontFamily: "Atkinson-Regular",
    marginTop: 4,
  },
  helperText: {
    fontSize: 12,
    marginTop: 8,
    fontFamily: "Atkinson-Regular",
  },
  headerContainer: {
    marginBottom: 32,
  },
  title: {
    fontSize: 28,
    fontFamily: "Atkinson-Bold",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    fontFamily: "Atkinson-Regular",
  },
  formContainer: {
    marginBottom: 24,
  },
  imageUploadContainer: {
    marginBottom: 24,
    borderRadius: 12,
    overflow: "hidden",
  },
  imagePlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "center",
    borderWidth: 2,
    borderStyle: "dashed",
  },
  profileImage: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignSelf: "center",
  },
  imageText: {
    marginTop: 8,
    fontSize: 12,
    fontFamily: "Atkinson-Bold",
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily: "Atkinson-Regular",
  },
  inputError: {
    borderColor: "#FF3B30",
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
    right: 12,
    padding: 8,
  },
  errorText: {
    color: "#FF3B30",
    fontSize: 12,
    marginTop: 4,
    fontFamily: "Atkinson-Regular",
  },
  submitButton: {
    flex: 1,
    height: 52,
    padding: 14,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 0,
  },
  submitButtonText: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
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
    progressSection: {
      paddingHorizontal: 0,
    },
    progressBar: {
      backgroundColor: theme.primary || "#4CAF50",
    },
    stepCounter: {
      color: theme.textSecondary,
    },
    secondaryButton: {
      borderColor: theme.primary || "#4CAF50",
    },
    secondaryButtonText: {
      color: theme.primary || "#4CAF50",
    },
    reviewSection: {
      backgroundColor: theme.surfaceVariant,
      borderRadius: 8,
      padding: 16,
    },
    reviewValue: {
      color: theme.text,
    },
    photoOverlay: {
      backgroundColor: "rgba(0, 0, 0, 0.4)",
    },
    imageSubText: {
      color: theme.textSecondary,
    },
    helperText: {
      color: theme.textSecondary,
    },
    imageUploadContainer: {
      borderColor: theme.border,
    },
    imagePlaceholder: {
      backgroundColor: theme.surfaceVariant,
      borderColor: theme.border,
    },
    imageText: {
      color: theme.text,
    },
    input: {
      borderColor: theme.inputBorder,
      backgroundColor: theme.input,
      color: theme.text,
    },
    submitButton: {
      backgroundColor: theme.button,
    },
    submitButtonText: {
      color: theme.buttonText,
    },
  });

export default ProfileSetupScreen;
