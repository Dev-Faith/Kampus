/**
 * Role Selection Screen - Choose between Student and Landlord
 */

import { useAppDispatch } from "@/store/hooks";
import { setUserRole } from "@/store/slices/authSlice";
import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

const RoleSelectionScreen: React.FC = () => {
  const router = useRouter();
  const dispatch = useAppDispatch();

  const handleSelectRole = (role: "student" | "landlord") => {
    // Store selected role in Redux
    dispatch(setUserRole(role));

    // Navigate to login screen
    router.push("/(auth)/login");
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.headerContainer}>
          <Text style={styles.title}>Who are you?</Text>
          <Text style={styles.subtitle}>
            Choose your role to get started on Kampus
          </Text>
        </View>

        {/* Student Card */}
        <TouchableOpacity
          style={styles.roleCard}
          onPress={() => handleSelectRole("student")}
          activeOpacity={0.8}
        >
          <View style={styles.iconContainer}>
            <MaterialIcons name="school" size={48} color="#1D1D1D" />
          </View>
          <Text style={styles.roleTitle}>I'm a Student</Text>
          <Text style={styles.roleDescription}>
            Looking for verified, affordable accommodation near campus
          </Text>
          <View style={styles.bulletPoints}>
            <View style={styles.bulletPoint}>
              <MaterialIcons name="check-circle" size={16} color="#333" />
              <Text style={styles.bulletText}>Browse verified lodges</Text>
            </View>
            <View style={styles.bulletPoint}>
              <MaterialIcons name="check-circle" size={16} color="#333" />
              <Text style={styles.bulletText}>Secure escrow payments</Text>
            </View>
            <View style={styles.bulletPoint}>
              <MaterialIcons name="check-circle" size={16} color="#333" />
              <Text style={styles.bulletText}>Dispute resolution</Text>
            </View>
          </View>
        </TouchableOpacity>

        {/* Landlord Card */}
        <TouchableOpacity
          style={styles.roleCard}
          onPress={() => handleSelectRole("landlord")}
          activeOpacity={0.8}
        >
          <View style={styles.iconContainer}>
            <MaterialIcons name="home" size={48} color="#333
            " />
          </View>
          <Text style={styles.roleTitle}>I'm a Landlord</Text>
          <Text style={styles.roleDescription}>
            Want to list your properties and reach verified student tenants
          </Text>
          <View style={styles.bulletPoints}>
            <View style={styles.bulletPoint}>
              <MaterialIcons name="check-circle" size={16} color="#333" />
              <Text style={styles.bulletText}>List properties instantly</Text>
            </View>
            <View style={styles.bulletPoint}>
              <MaterialIcons name="check-circle" size={16} color="#333" />
              <Text style={styles.bulletText}>Verified tenant screening</Text>
            </View>
            <View style={styles.bulletPoint}>
              <MaterialIcons name="check-circle" size={16} color="#333" />
              <Text style={styles.bulletText}>Secure payments</Text>
            </View>
          </View>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  content: {
    paddingHorizontal: 20,
    paddingVertical: 40,
  },
  headerContainer: {
    marginBottom: 40,
    marginTop: 20,
  },
  title: {
    fontSize: 32,
    fontFamily: "Atkinson-Bold",
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 16,
    color: "#666",
    lineHeight: 24,
    fontFamily: "Atkinson-Regular",
  },
  roleCard: {
    borderWidth: 2,
    borderColor: "#E0E0E0",
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 24,
    marginBottom: 20,
    backgroundColor: "#FAFAFA",
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#F0F0F0",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  roleTitle: {
    fontSize: 20,
    fontFamily: "Atkinson-Bold",
    marginBottom: 8,
  },
  roleDescription: {
    fontSize: 14,
    color: "#666",
    lineHeight: 20,
    marginBottom: 20,
    fontFamily: "Atkinson-Regular",
  },
  bulletPoints: {
    gap: 12,
  },
  bulletPoint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  bulletText: {
    fontSize: 13,
    color: "#333",
    flex: 1,
    fontFamily: "Atkinson-Regular",
  },
});

export default RoleSelectionScreen;
