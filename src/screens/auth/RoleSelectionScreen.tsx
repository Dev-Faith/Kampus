/**
 * Role Selection Screen - Choose between Student and Landlord
 */

import { radius, shadows, typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { StorageService } from "@/services/storage.service";
import { useAppDispatch } from "@/store/hooks";
import { setUserRole } from "@/store/slices/authSlice";
import { MaterialIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const RoleSelectionScreen: React.FC = () => {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { theme, isDark } = useTheme();

  const handleSelectRole = async (role: "student" | "landlord") => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    dispatch(setUserRole(role));

    try {
      await StorageService.setUserRole(role);
    } catch (error) {
      console.debug(
        "Storage unavailable during role selection, continuing anyway",
        error,
      );
    }

    router.push("/(auth)/login");
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerContainer}>
          <Text
            style={[
              styles.kicker,
              {
                color: theme.primary,
                fontFamily: typography.fonts.bold,
              },
            ]}
          >
            GET STARTED
          </Text>
          <Text
            style={[
              styles.title,
              {
                color: theme.text,
                fontFamily: typography.fonts.extraBold,
              },
            ]}
          >
            How will you use Kampus?
          </Text>
          <Text
            style={[
              styles.subtitle,
              {
                color: theme.textSecondary,
                fontFamily: typography.fonts.regular,
              },
            ]}
          >
            Select your account type to personalize your experience.
          </Text>
        </View>

        {/* Student Card */}
        <TouchableOpacity
          style={[
            styles.roleCard,
            {
              backgroundColor: theme.surface,
              borderColor: isDark ? "#1E4735" : "#0E4D38",
              borderWidth: 1.5,
            },
          ]}
          onPress={() => handleSelectRole("student")}
          activeOpacity={0.88}
        >
          <View style={styles.cardHeaderRow}>
            <View
              style={[
                styles.iconContainer,
                {
                  backgroundColor: isDark ? "#122E22" : "#E8F5EF",
                  borderColor: isDark ? "#1D4735" : "#CFE7DC",
                },
              ]}
            >
              <MaterialIcons name="school" size={32} color={theme.primary} />
            </View>

            <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
              <View
                style={[
                  styles.badgePill,
                  {
                    backgroundColor: isDark ? "#122E22" : "#E8F5EF",
                    borderColor: isDark ? "#1D4735" : "#CFE7DC",
                  },
                ]}
              >
                <Text
                  style={[
                    styles.badgeText,
                    {
                      color: isDark ? "#34D399" : "#0E4D38",
                      fontFamily: typography.fonts.bold,
                    },
                  ]}
                >
                  STUDENT
                </Text>
              </View>
              <View
                style={[
                  styles.badgePill,
                  {
                    backgroundColor: isDark ? "#281E0F" : "#FBF5E8",
                    borderColor: isDark ? "#483618" : "#F0DCB4",
                  },
                ]}
              >
                <Text
                  style={[
                    styles.badgeText,
                    {
                      color: isDark ? "#FBBF24" : "#A67417",
                      fontFamily: typography.fonts.bold,
                    },
                  ]}
                >
                  MOST POPULAR
                </Text>
              </View>
            </View>
          </View>

          <Text
            style={[
              styles.roleTitle,
              {
                color: theme.text,
                fontFamily: typography.fonts.bold,
              },
            ]}
          >
            I'm looking for a Lodge
          </Text>
          <Text
            style={[
              styles.roleDescription,
              {
                color: theme.textSecondary,
                fontFamily: typography.fonts.regular,
              },
            ]}
          >
            Browse verified, safe, and vetted student accommodations near your institution.
          </Text>

          <View style={styles.bulletPoints}>
            {[
              "Physically verified lodges & amenities",
              "Escrow payments (money released after inspection)",
              "Zero agent markup or hidden inspection fees",
            ].map((bullet, idx) => (
              <View key={idx} style={styles.bulletPoint}>
                <MaterialIcons
                  name="check-circle"
                  size={16}
                  color={theme.primary}
                />
                <Text
                  style={[
                    styles.bulletText,
                    {
                      color: theme.textSecondary,
                      fontFamily: typography.fonts.medium,
                    },
                  ]}
                >
                  {bullet}
                </Text>
              </View>
            ))}
          </View>

          <View
            style={[
              styles.actionRow,
              { borderTopColor: theme.border },
            ]}
          >
            <Text
              style={[
                styles.actionText,
                {
                  color: theme.primary,
                  fontFamily: typography.fonts.bold,
                },
              ]}
            >
              Continue as Student
            </Text>
            <MaterialIcons
              name="arrow-forward"
              size={18}
              color={theme.primary}
            />
          </View>
        </TouchableOpacity>

        {/* Landlord Card */}
        <TouchableOpacity
          style={[
            styles.roleCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
          ]}
          onPress={() => handleSelectRole("landlord")}
          activeOpacity={0.88}
        >
          <View style={styles.cardHeaderRow}>
            <View
              style={[
                styles.iconContainer,
                {
                  backgroundColor: isDark ? "#281E0F" : "#FBF5E8",
                  borderColor: isDark ? "#483618" : "#F0DCB4",
                },
              ]}
            >
              <MaterialIcons name="apartment" size={32} color={theme.accent} />
            </View>

            <View
              style={[
                styles.badgePill,
                {
                  backgroundColor: isDark ? "#281E0F" : "#FBF5E8",
                  borderColor: isDark ? "#483618" : "#F0DCB4",
                },
              ]}
            >
              <Text
                style={[
                  styles.badgeText,
                  {
                    color: isDark ? "#FBBF24" : "#A67417",
                    fontFamily: typography.fonts.bold,
                  },
                ]}
              >
                LANDLORD / MANAGER
              </Text>
            </View>
          </View>

          <Text
            style={[
              styles.roleTitle,
              {
                color: theme.text,
                fontFamily: typography.fonts.bold,
              },
            ]}
          >
            I own or manage Properties
          </Text>
          <Text
            style={[
              styles.roleDescription,
              {
                color: theme.textSecondary,
                fontFamily: typography.fonts.regular,
              },
            ]}
          >
            List your properties, reach verified students directly, and receive guaranteed rent.
          </Text>

          <View style={styles.bulletPoints}>
            {[
              "Instant verified listings to thousands of students",
              "Automated tenant screening & digital rent collection",
              "Real-time booking approvals and property analytics",
            ].map((bullet, idx) => (
              <View key={idx} style={styles.bulletPoint}>
                <MaterialIcons
                  name="check-circle"
                  size={16}
                  color={theme.accent}
                />
                <Text
                  style={[
                    styles.bulletText,
                    {
                      color: theme.textSecondary,
                      fontFamily: typography.fonts.medium,
                    },
                  ]}
                >
                  {bullet}
                </Text>
              </View>
            ))}
          </View>

          <View
            style={[
              styles.actionRow,
              { borderTopColor: theme.border },
            ]}
          >
            <Text
              style={[
                styles.actionText,
                {
                  color: theme.accent,
                  fontFamily: typography.fonts.bold,
                },
              ]}
            >
              Continue as Landlord
            </Text>
            <MaterialIcons
              name="arrow-forward"
              size={18}
              color={theme.accent}
            />
          </View>
        </TouchableOpacity>

        {/* Browse as Guest Option */}
        <TouchableOpacity
          style={{
            marginTop: 18,
            marginBottom: 20,
            paddingVertical: 14,
            paddingHorizontal: 20,
            alignItems: "center",
            justifyContent: "center",
            flexDirection: "row",
            gap: 8,
            backgroundColor: theme.surface,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: theme.border,
          }}
          onPress={() => router.replace("/(tabs)")}
          activeOpacity={0.8}
        >
          <MaterialIcons name="explore" size={20} color={theme.textSecondary} />
          <Text
            style={{
              fontSize: 14,
              fontFamily: typography.fonts.bold,
              color: theme.textSecondary,
            }}
          >
            Explore Lodges as Guest
          </Text>
          <MaterialIcons name="chevron-right" size={18} color={theme.textSecondary} />
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 40,
  },
  headerContainer: {
    marginBottom: 28,
  },
  kicker: {
    fontSize: 12,
    letterSpacing: 1.2,
    marginBottom: 6,
  },
  title: {
    fontSize: 28,
    marginBottom: 8,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  roleCard: {
    borderWidth: 1.5,
    borderRadius: radius.lg,
    padding: 20,
    marginBottom: 20,
    ...shadows.sm,
  },
  cardHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  iconContainer: {
    width: 60,
    height: 60,
    borderRadius: radius.pill,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
  },
  badgePill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 11,
    letterSpacing: 0.8,
  },
  roleTitle: {
    fontSize: 19,
    marginBottom: 6,
    letterSpacing: -0.2,
  },
  roleDescription: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 18,
  },
  bulletPoints: {
    gap: 10,
    marginBottom: 18,
  },
  bulletPoint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  bulletText: {
    fontSize: 13,
    flex: 1,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 14,
    borderTopWidth: 1,
  },
  actionText: {
    fontSize: 14,
  },
});

export default RoleSelectionScreen;

