/**
 * Profile Setup Screen - Complete student profile after authentication
 */

import { useCompleteProfileMutation } from "@/api/auth.api";
import StorageService from "@/services/storage.service";
import { useAppDispatch } from "@/store/hooks";
import { setUser } from "@/store/slices/authSlice";
import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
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

      router.replace("/");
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
      style={styles.container}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerContainer}>
          <Text style={styles.title}>Complete Your Profile</Text>
          <Text style={styles.subtitle}>Help us verify your identity</Text>
        </View>

        <View style={styles.formContainer}>
          {/* Profile Picture */}
          <TouchableOpacity
            style={styles.imageUploadContainer}
            onPress={handleImagePick}
          >
            {selectedImage ? (
              <Image
                source={{ uri: selectedImage }}
                style={styles.profileImage}
              />
            ) : (
              <View style={styles.imagePlaceholder}>
                <MaterialIcons name="add-a-photo" size={40} color="#1D1D1D" />
                <Text style={styles.imageText}>Add Photo</Text>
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
                  style={[styles.input, errors.fullName && styles.inputError]}
                  placeholder="Enter your full name"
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
                    errors.matricNumber && styles.inputError,
                  ]}
                  placeholder="e.g., 21/0001"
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
                  style={[styles.input, errors.department && styles.inputError]}
                  placeholder="e.g., Computer Science"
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
            style={styles.submitButton}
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
    backgroundColor: "#FFFFFF",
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
    color: "#666",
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
    backgroundColor: "#F5F5F5",
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "center",
    borderWidth: 2,
    borderColor: "#E0E0E0",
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
    color: "#1D1D1D",
    fontFamily: "Atkinson-Bold",
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
    marginBottom: 8,
    color: "#000",
  },
  input: {
    borderWidth: 1,
    borderColor: "#E0E0E0",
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
    backgroundColor: "#1D1D1D",
    paddingVertical: 14,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 20,
  },
  submitButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
  },
});

export default ProfileSetupScreen;
