import { radius, shadows, typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { useAppSelector } from "@/store/hooks";
import { MaterialIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

export interface TopBarProps {
  selectedCampusName?: string;
  onPressCampus?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  selectedCampusName,
  onPressCampus,
}) => {
  const { user, isAuthenticated } = useAppSelector((state: any) => state.auth);
  const { theme, isDark } = useTheme();
  const firstName = user?.fullName ? user.fullName.split(" ")[0] : null;
  const router = useRouter();

  const notificationCount = 0;

  const handleProfilePress = () => {
    if (isAuthenticated) {
      router.push("/profile");
    } else {
      router.push("/(auth)/login");
    }
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.profileSection}
        onPress={handleProfilePress}
        activeOpacity={0.8}
      >
        <View
          style={[
            styles.avatarRing,
            {
              borderColor: isDark ? "#233A30" : "#D4E8DE",
              backgroundColor: isDark ? "#122A1E" : "#E8F5EF",
            },
          ]}
        >
          {isAuthenticated && user?.profilePicture ? (
            <Image
              source={{ uri: user.profilePicture }}
              style={styles.avatar}
              contentFit="cover"
            />
          ) : isAuthenticated && user?.fullName ? (
            <Text
              style={[
                styles.initialsText,
                {
                  color: theme.primary,
                  fontFamily: typography.fonts.bold,
                },
              ]}
            >
              {user.fullName
                .split(" ")
                .filter(Boolean)
                .slice(0, 2)
                .map((n: string) => n[0].toUpperCase())
                .join("")}
            </Text>
          ) : (
            <MaterialIcons
              name="person-outline"
              size={22}
              color={theme.primary}
            />
          )}
        </View>

        <View style={styles.textContainer}>
          <Text
            style={[
              styles.greeting,
              {
                color: theme.text,
                fontFamily: typography.fonts.bold,
              },
            ]}
          >
            {firstName ? `Hi, ${firstName}` : "Find your Lodge"}
          </Text>
          <TouchableOpacity
            style={[
              styles.locationPill,
              {
                backgroundColor: isDark ? "#122E22" : "#E8F5EF",
                borderColor: isDark ? "#1E4B37" : "#D1EBE0",
              },
            ]}
            onPress={onPressCampus}
            activeOpacity={0.7}
          >
            <MaterialIcons
              name="location-on"
              size={13}
              color={theme.primary}
            />
            <Text
              style={[
                styles.tagline,
                {
                  color: theme.primary,
                  fontFamily: typography.fonts.semiBold,
                },
              ]}
              numberOfLines={1}
            >
              {selectedCampusName || "All Campuses"}
            </Text>
            <MaterialIcons
              name="keyboard-arrow-down"
              size={14}
              color={theme.primary}
            />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>

      {isAuthenticated ? (
        <TouchableOpacity
          style={[
            styles.iconButton,
            shadows.subtle,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
          ]}
          onPress={() => router.push("/notifications")}
          activeOpacity={0.7}
        >
          <MaterialIcons
            name="notifications-none"
            size={22}
            color={theme.text}
          />
          {notificationCount > 0 && (
            <View
              style={[
                styles.notificationBadge,
                {
                  backgroundColor: theme.accentCoral || "#DC2626",
                },
              ]}
            >
              <Text style={styles.notificationText}>
                {notificationCount > 9 ? "9+" : notificationCount}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      ) : (
        <TouchableOpacity
          style={[
            styles.signInButton,
            {
              backgroundColor: theme.primary,
            },
          ]}
          onPress={() => router.push("/(auth)/login")}
          activeOpacity={0.85}
        >
          <MaterialIcons name="login" size={15} color={theme.buttonText} />
          <Text
            style={[
              styles.signInButtonText,
              {
                color: theme.buttonText,
                fontFamily: typography.fonts.bold,
              },
            ]}
          >
            Sign In
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

export default TopBar;

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 4,
  },
  profileSection: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatarRing: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatar: {
    width: "100%",
    height: "100%",
  },
  initialsText: {
    fontSize: 15,
  },
  textContainer: {
    justifyContent: "center",
  },
  greeting: {
    fontSize: 17,
    letterSpacing: -0.2,
  },
  locationPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    marginTop: 3,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    borderWidth: 1,
    maxWidth: 170,
  },
  tagline: {
    fontSize: 11,
    flexShrink: 1,
  },
  signInButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
  signInButtonText: {
    fontSize: 13,
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    position: "relative",
  },
  notificationBadge: {
    position: "absolute",
    top: 4,
    right: 4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  notificationText: {
    color: "#FFFFFF",
    fontSize: 9,
    fontFamily: typography.fonts.bold,
  },
});
