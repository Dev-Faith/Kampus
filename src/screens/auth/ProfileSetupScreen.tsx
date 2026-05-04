/**
 * Profile Setup Screen - Complete student profile after authentication
 */

import { useCompleteProfileMutation } from "@/api/auth.api";
import { useTheme } from "@/contexts/ThemeContext";
import StorageService from "@/services/storage.service";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setUser } from "@/store/slices/authSlice";
import { MaterialIcons } from "@expo/vector-icons";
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

interface ProfileFormData {
  fullName: string;
  matricNumber: string;
  department: string;
  profilePicture?: string;
}

const ProfileSetupScreen: React.FC = () => {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const userRole = useAppSelector((state): any => state.auth.userRole);
  const { theme } = useTheme();
  const dynamicStyles = useMemo(() => createDynamicStyles(theme), [theme]);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ProfileFormData>({
    defaultValues: {
      fullName: "",
      matricNumber: "",
      department: "",
    },
  });

  const [completeProfile, { isLoading }] = useCompleteProfileMutation();
  const [selectedImage, setSelectedImage] = React.useState<string | null>(null);

  const onSubmit = async (data: ProfileFormData) => {
    try {
      const result = await completeProfile({
        fullName: data.fullName,
        matricNumber: data.matricNumber,
        department: data.department,
        profilePicture: selectedImage || undefined,
      }).unwrap();

      // Update Redux state and storage
      dispatch(setUser(result));
      await StorageService.setUser(result);

      Toast.show({
        type: "success",
        text1: "Profile Complete",
        text2: "Welcome to Kampus!",
      });

      // Navigate to biometric setup (user can optionally enable fingerprint)
      // After biometric setup screen, they'll be routed to home
      router.push("/(auth)/biometric-setup");
    } catch (error: any) {
      Toast.show({
        type: "error",
        text1: "Profile Setup Failed",
        text2: error?.data?.message || "Please try again",
      });
    }
  };

  const handleImagePick = async () => {
    // Image picker integration would go here
    // For now, placeholder
    Toast.show({
      type: "info",
      text1: "Image Picker",
      text2: "Integrate expo-image-picker here",
    });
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
        <View style={styles.headerContainer}>
          <Text style={[styles.title, dynamicStyles.title]}>
            Complete Your Profile
          </Text>
          <Text style={[styles.subtitle, dynamicStyles.subtitle]}>
            Help us verify your identity
          </Text>
        </View>

        <View style={styles.formContainer}>
          {/* Profile Picture */}
          <TouchableOpacity
            style={[
              styles.imageUploadContainer,
              dynamicStyles.imageUploadContainer,
            ]}
            onPress={handleImagePick}
          >
            {selectedImage ? (
              <Image
                source={{ uri: selectedImage }}
                style={styles.profileImage}
              />
            ) : (
              <View
                style={[
                  styles.imagePlaceholder,
                  dynamicStyles.imagePlaceholder,
                ]}
              >
                <MaterialIcons
                  name="add-a-photo"
                  size={40}
                  color={theme.text}
                />
                <Text style={[styles.imageText, dynamicStyles.imageText]}>
                  Add Photo
                </Text>
              </View>
            )}
          </TouchableOpacity>

          {/* Full Name */}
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
                <Text style={styles.label}>Full Name</Text>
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

          {/* Matric Number */}
          <Controller
            control={control}
            name="matricNumber"
            rules={{
              required: "Matric number is required",
              minLength: { value: 5, message: "Invalid matric number format" },
            }}
            render={({ field: { onChange, value } }) => (
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Matric Number</Text>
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

          {/* Department */}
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
                <Text style={styles.label}>Department</Text>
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

          <TouchableOpacity
            style={[styles.submitButton, dynamicStyles.submitButton]}
            onPress={handleSubmit(onSubmit)}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={styles.submitButtonText}>Complete Setup</Text>
            )}
          </TouchableOpacity>
        </View>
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
    paddingTop: 40,
    paddingBottom: 20,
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
  errorText: {
    color: "#FF3B30",
    fontSize: 12,
    marginTop: 4,
    fontFamily: "Atkinson-Regular",
  },
  submitButton: {
    paddingVertical: 14,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 20,
  },
  submitButtonText: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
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
  });

export default ProfileSetupScreen;
