/**
 * Role Selection Screen - Choose between Student and Landlord
 */

import { useTheme } from "@/contexts/ThemeContext";
import { StorageService } from "@/services/storage.service";
import { useAppDispatch } from "@/store/hooks";
import { setUserRole } from "@/store/slices/authSlice";
import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useMemo } from "react";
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
  const { theme } = useTheme();
  const dynamicStyles = useMemo(() => createDynamicStyles(theme), [theme]);

  const handleSelectRole = async (role: "student" | "landlord") => {
    console.log("[RoleSelectionScreen] Selected role:", role);

    // Store selected role in Redux
    dispatch(setUserRole(role));
    console.log("[RoleSelectionScreen] Dispatched setUserRole:", role);

    // Save role to persistent storage
    try {
      await StorageService.setUserRole(role);
      console.log("[RoleSelectionScreen] Saved role to storage:", role);
    } catch (error) {
      // AsyncStorage may not be fully initialized yet - that's ok
      // We still have the role in Redux so the state is correct in memory
      console.debug(
        "Storage unavailable during role selection, continuing anyway",
        error,
      );
    }

    // Navigate to login screen
    console.log("[RoleSelectionScreen] Navigating to login with role:", role);
    router.push("/(auth)/login");
  };

  return (
    <ScrollView style={[styles.container, dynamicStyles.container]}>
      <View style={styles.content}>
        <View style={styles.headerContainer}>
          <Text style={[styles.title, dynamicStyles.title]}>Who are you?</Text>
          <Text style={[styles.subtitle, dynamicStyles.subtitle]}>
            Choose your role to get started on Kampus
          </Text>
        </View>

        {/* Student Card */}
        <TouchableOpacity
          style={[styles.roleCard, dynamicStyles.roleCard]}
          onPress={() => handleSelectRole("student")}
          activeOpacity={0.8}
        >
          <View style={[styles.iconContainer, dynamicStyles.iconContainer]}>
            <MaterialIcons name="school" size={48} color={theme.text} />
          </View>
          <Text style={[styles.roleTitle, dynamicStyles.roleTitle]}>
            I'm a Student
          </Text>
          <Text style={[styles.roleDescription, dynamicStyles.roleDescription]}>
            Looking for verified, affordable accommodation near campus
          </Text>
          <View style={styles.bulletPoints}>
            <View style={styles.bulletPoint}>
              <MaterialIcons
                name="check-circle"
                size={16}
                color={theme.textSecondary}
              />
              <Text style={[styles.bulletText, dynamicStyles.bulletText]}>
                Browse verified lodges
              </Text>
            </View>
            <View style={styles.bulletPoint}>
              <MaterialIcons
                name="check-circle"
                size={16}
                color={theme.textSecondary}
              />
              <Text style={[styles.bulletText, dynamicStyles.bulletText]}>
                Secure escrow payments
              </Text>
            </View>
            <View style={styles.bulletPoint}>
              <MaterialIcons
                name="check-circle"
                size={16}
                color={theme.textSecondary}
              />
              <Text style={[styles.bulletText, dynamicStyles.bulletText]}>
                Dispute resolution
              </Text>
            </View>
          </View>
        </TouchableOpacity>

        {/* Landlord Card */}
        <TouchableOpacity
          style={[styles.roleCard, dynamicStyles.roleCard]}
          onPress={() => handleSelectRole("landlord")}
          activeOpacity={0.8}
        >
          <View style={[styles.iconContainer, dynamicStyles.iconContainer]}>
            <MaterialIcons name="home" size={48} color={theme.text} />
          </View>
          <Text style={[styles.roleTitle, dynamicStyles.roleTitle]}>
            I'm a Landlord
          </Text>
          <Text style={[styles.roleDescription, dynamicStyles.roleDescription]}>
            Want to list your properties and reach verified student tenants
          </Text>
          <View style={styles.bulletPoints}>
            <View style={styles.bulletPoint}>
              <MaterialIcons
                name="check-circle"
                size={16}
                color={theme.textSecondary}
              />
              <Text style={[styles.bulletText, dynamicStyles.bulletText]}>
                List properties instantly
              </Text>
            </View>
            <View style={styles.bulletPoint}>
              <MaterialIcons
                name="check-circle"
                size={16}
                color={theme.textSecondary}
              />
              <Text style={[styles.bulletText, dynamicStyles.bulletText]}>
                Verified tenant screening
              </Text>
            </View>
            <View style={styles.bulletPoint}>
              <MaterialIcons
                name="check-circle"
                size={16}
                color={theme.textSecondary}
              />
              <Text style={[styles.bulletText, dynamicStyles.bulletText]}>
                Secure payments
              </Text>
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
    lineHeight: 24,
    fontFamily: "Atkinson-Regular",
  },
  roleCard: {
    borderWidth: 2,
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 24,
    marginBottom: 20,
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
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
    flex: 1,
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
    roleCard: {
      borderColor: theme.border,
      backgroundColor: theme.surface,
    },
    iconContainer: {
      backgroundColor: theme.surfaceVariant,
    },
    roleTitle: {
      color: theme.text,
    },
    roleDescription: {
      color: theme.textSecondary,
    },
    bulletText: {
      color: theme.textSecondary,
    },
  });

export default RoleSelectionScreen;
