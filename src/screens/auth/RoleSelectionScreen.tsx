import { radius, typography } from "@/constants/theme";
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
  const { theme } = useTheme();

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

  const renderRoleOption = (
    role: "student" | "landlord",
    label: string,
    title: string,
    description: string,
    icon: "school" | "apartment",
  ) => (
    <TouchableOpacity
      accessibilityRole="button"
      style={[
        styles.roleCard,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
        },
      ]}
      onPress={() => handleSelectRole(role)}
      activeOpacity={0.84}
    >
      <View style={styles.cardHeader}>
        <View
          style={[
            styles.iconContainer,
            { backgroundColor: theme.surfaceVariant },
          ]}
        >
          <MaterialIcons name={icon} size={25} color={theme.accent} />
        </View>
        <Text
          style={[
            styles.roleLabel,
            { color: theme.textSecondary, fontFamily: typography.fonts.semiBold },
          ]}
        >
          {label}
        </Text>
      </View>

      <Text
        style={[
          styles.roleTitle,
          { color: theme.text, fontFamily: typography.fonts.bold },
        ]}
      >
        {title}
      </Text>
      <Text
        style={[
          styles.roleDescription,
          { color: theme.textSecondary, fontFamily: typography.fonts.regular },
        ]}
      >
        {description}
      </Text>

      <View style={[styles.actionRow, { borderTopColor: theme.borderLight }]}>
        <Text
          style={[
            styles.actionText,
            { color: theme.text, fontFamily: typography.fonts.semiBold },
          ]}
        >
          Continue as {role === "student" ? "student" : "landlord"}
        </Text>
        <MaterialIcons name="arrow-forward" size={19} color={theme.accent} />
      </View>
    </TouchableOpacity>
  );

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
              { color: theme.accent, fontFamily: typography.fonts.bold },
            ]}
          >
            GET STARTED
          </Text>
          <Text
            style={[
              styles.title,
              { color: theme.text, fontFamily: typography.fonts.extraBold },
            ]}
          >
            How will you use Kampus?
          </Text>
          <Text
            style={[
              styles.subtitle,
              { color: theme.textSecondary, fontFamily: typography.fonts.regular },
            ]}
          >
            Choose the account that fits what you need.
          </Text>
        </View>

        {renderRoleOption(
          "student",
          "STUDENT",
          "Find a place to stay",
          "Browse student housing and book a place near campus.",
          "school",
        )}
        {renderRoleOption(
          "landlord",
          "LANDLORD OR MANAGER",
          "List or manage a property",
          "Add your property and manage student bookings in one place.",
          "apartment",
        )}

        <TouchableOpacity
          style={styles.guestLink}
          onPress={() => router.replace("/(tabs)")}
          activeOpacity={0.75}
        >
          <Text
            style={[
              styles.guestText,
              { color: theme.textSecondary, fontFamily: typography.fonts.medium },
            ]}
          >
            Explore as a guest
          </Text>
          <MaterialIcons
            name="chevron-right"
            size={18}
            color={theme.textSecondary}
          />
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollView: { flex: 1 },
  content: {
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 36,
  },
  headerContainer: { marginBottom: 28 },
  kicker: {
    fontSize: 11,
    letterSpacing: 1.1,
    marginBottom: 8,
  },
  title: {
    fontSize: 27,
    lineHeight: 34,
    letterSpacing: -0.5,
    marginBottom: 8,
  },
  subtitle: { fontSize: 14, lineHeight: 21 },
  roleCard: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: 18,
    marginBottom: 14,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    marginBottom: 18,
  },
  iconContainer: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    justifyContent: "center",
    alignItems: "center",
  },
  roleLabel: { fontSize: 11, letterSpacing: 0.7 },
  roleTitle: { fontSize: 18, letterSpacing: -0.25, marginBottom: 5 },
  roleDescription: { fontSize: 13, lineHeight: 19, marginBottom: 16 },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 13,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  actionText: { fontSize: 13, textTransform: "capitalize" },
  guestLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    paddingVertical: 14,
  },
  guestText: { fontSize: 13 },
});

export default RoleSelectionScreen;
