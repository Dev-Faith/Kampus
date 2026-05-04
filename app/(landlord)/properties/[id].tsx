import { useTheme } from "@/contexts/ThemeContext";
import { MaterialIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function EditPropertyScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    address: "",
    city: "",
    state: "",
    rent: "",
    numberOfRooms: "",
  });

  const dynamicStyles = {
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
  };

  const handleChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async () => {
    if (!formData.title || !formData.address || !formData.city) {
      Alert.alert("Error", "Please fill in all required fields");
      return;
    }

    setIsLoading(true);
    try {
      // TODO: Call API to update property with id
      Alert.alert("Success", "Property updated successfully!");
      router.back();
    } catch (error) {
      Alert.alert("Error", "Failed to update property");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, dynamicStyles.container]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.infoText, dynamicStyles.label]}>
          Property ID: {id}
        </Text>

        <View style={[styles.card, dynamicStyles.card]}>
          {/* Title */}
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

          {/* Description */}
          <View style={styles.formGroup}>
            <Text style={[styles.label, dynamicStyles.label]}>Description</Text>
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

          {/* Address */}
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

          {/* City and State Row */}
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
              <Text style={[styles.label, dynamicStyles.label]}>State</Text>
              <TextInput
                style={[styles.input, dynamicStyles.input]}
                placeholder="e.g., Lagos State"
                value={formData.state}
                onChangeText={(text) => handleChange("state", text)}
                placeholderTextColor={theme.textSecondary}
              />
            </View>
          </View>

          {/* Rent and Rooms Row */}
          <View style={styles.row}>
            <View style={[styles.formGroup, styles.flex1]}>
              <Text style={[styles.label, dynamicStyles.label]}>
                Monthly Rent (₦)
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
                Number of Rooms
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
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={[styles.cancelButton, { borderColor: theme.primary }]}
            onPress={() => router.back()}
            disabled={isLoading}
          >
            <Text style={[styles.cancelButtonText, { color: theme.primary }]}>
              Cancel
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.submitButton, dynamicStyles.button]}
            onPress={handleSubmit}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color="white" size="small" />
            ) : (
              <>
                <MaterialIcons name="check" size={20} color="white" />
                <Text style={styles.submitButtonText}>Save Changes</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  infoText: {
    fontSize: 12,
    fontFamily: "Atkinson-Regular",
    marginBottom: 16,
  },
  card: {
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    marginBottom: 24,
  },
  formGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 12,
    fontFamily: "Atkinson-Bold",
    marginBottom: 8,
    textTransform: "uppercase",
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: "Atkinson-Regular",
  },
  textArea: {
    height: 100,
  },
  row: {
    flexDirection: "row",
    gap: 12,
  },
  flex1: {
    flex: 1,
  },
  buttonContainer: {
    flexDirection: "row",
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  cancelButtonText: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
  },
  submitButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  submitButtonText: {
    color: "white",
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
  },
});
