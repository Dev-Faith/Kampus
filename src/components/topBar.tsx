import { radius, typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { useAppSelector } from "@/store/hooks";
import { useNotificationInbox } from "@/hooks/useNotificationInbox";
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
  const { user, isAuthenticated } = useAppSelector((state) => state.auth);
  const { theme } = useTheme();
  const router = useRouter();
  const { data: notifications } = useNotificationInbox();
  const notificationCount = notifications?.unreadCount ?? 0;

  return (
    <View style={styles.container}>
      <View style={styles.brandBlock}>
        <View style={styles.brandRow}>
          <Image
            source={require("../../assets/img/logo.png")}
            style={styles.logo}
            contentFit="cover"
            accessibilityLabel="Kampus logo"
          />
          <View>
            <Text style={[styles.brandName, { color: theme.text }]}>
              kampus<Text style={{ color: theme.accentCoral }}>.</Text>
            </Text>
          </View>
        </View>
        <TouchableOpacity
          style={styles.locationButton}
          onPress={onPressCampus}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Choose a campus"
        >
          <MaterialIcons
            name="location-on"
            size={14}
            color={theme.accentCoral}
          />
          <Text
            style={[
              styles.locationText,
              {
                color: theme.textSecondary,
                fontFamily: typography.fonts.semiBold,
              },
            ]}
            numberOfLines={1}
          >
            {selectedCampusName || "All Campuses"}
          </Text>
          <MaterialIcons
            name="keyboard-arrow-down"
            size={15}
            color={theme.textSecondary}
          />
        </TouchableOpacity>
      </View>

      <View style={styles.actions}>
        {isAuthenticated && (
          <TouchableOpacity
            style={[
              styles.iconButton,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
            onPress={() => router.push("/notifications")}
            activeOpacity={0.7}
            accessibilityLabel={`Notifications, ${notificationCount} unread`}
          >
            <MaterialIcons
              name="notifications-none"
              size={21}
              color={theme.text}
            />
            {notificationCount > 0 && (
              <View
                style={[
                  styles.notificationBadge,
                  { backgroundColor: theme.accentCoral },
                ]}
              >
                <Text style={styles.notificationText}>
                  {notificationCount > 9 ? "9+" : notificationCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        )}

        {isAuthenticated ? (
          <TouchableOpacity
            style={[
              styles.profileButton,
              {
                backgroundColor: theme.primaryLight,
                borderColor: theme.primarySubtle,
              },
            ]}
            onPress={() => router.push("/profile")}
            activeOpacity={0.8}
            accessibilityLabel="Open profile"
          >
            {user?.profilePicture ? (
              <Image
                source={{ uri: user.profilePicture }}
                style={styles.avatar}
                contentFit="cover"
              />
            ) : user?.fullName ? (
              <Text
                style={[
                  styles.initialsText,
                  {
                    color: theme.accentDark,
                    fontFamily: typography.fonts.bold,
                  },
                ]}
              >
                {user.fullName
                  .split(" ")
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((name: string) => name[0].toUpperCase())
                  .join("")}
              </Text>
            ) : (
              <MaterialIcons
                name="person-outline"
                size={21}
                color={theme.accentDark}
              />
            )}
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.signInButton, { backgroundColor: theme.primary }]}
            onPress={() => router.push("/(auth)/login")}
            activeOpacity={0.85}
          >
            <Text
              style={[
                styles.signInButtonText,
                {
                  color: theme.buttonText,
                  fontFamily: typography.fonts.semiBold,
                },
              ]}
            >
              Sign in
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

export default TopBar;

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
  },
  brandBlock: {
    flex: 1,
    gap: 0,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  logo: {
    width: 37,
    height: 37,
    borderRadius: 11,
  },
  brandName: {
    fontSize: 23,
    fontFamily: typography.fonts.extraBold,
    letterSpacing: -0.9,
    lineHeight: 28,
  },
  brandCaption: {
    marginTop: 1,
    fontSize: 10,
    fontFamily: typography.fonts.medium,
    letterSpacing: 0.05,
  },
  locationButton: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    marginLeft: 46,
    paddingVertical: 5,
    minHeight: 30,
  },
  locationText: {
    maxWidth: 190,
    fontSize: 11,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  avatar: {
    width: "100%",
    height: "100%",
  },
  initialsText: {
    fontSize: 13,
  },
  profileButton: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  iconButton: {
    width: 44,
    height: 44,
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
  signInButton: {
    alignItems: "center",
    justifyContent: "center",
    height: 40,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
  },
  signInButtonText: {
    fontSize: 13,
  },
});
