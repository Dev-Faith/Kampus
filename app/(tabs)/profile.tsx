import { useGetCurrentUserQuery } from "@/api/auth.api";
import { useGetSavedLodgesQuery } from "@/api/lodges.api";
import { useTheme } from "@/contexts/ThemeContext";
import { clearAuthTokenCache } from "@/services/authTokenCache";
import BiometricService from "@/services/biometric.service";
import { StorageService } from "@/services/storage.service";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { logout } from "@/store/slices/authSlice";
import { MaterialIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function Profile() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isProfileStatusBannerVisible, setIsProfileStatusBannerVisible] =
    useState(true);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const { isDark, toggleTheme, theme } = useTheme();
  const accessToken = useAppSelector((state) => state.auth?.accessToken);

  // Check if biometric is enabled
  React.useEffect(() => {
    const checkBiometric = async () => {
      try {
        const enabled = await BiometricService.isBiometricEnabled();
        setBiometricEnabled(enabled);
      } catch (error) {
        console.error("[Profile] Error checking biometric:", error);
      }
    };
    checkBiometric();
  }, []);

  // Fetch fresh user data from backend
  const { data: currentUser, isLoading: isUserLoading } =
    useGetCurrentUserQuery(undefined, {
      skip: !accessToken,
    });

  // Get user from auth state as fallback
  const reduxUser = useAppSelector((state) => state.auth?.user);

  // Use fresh data from backend if available, otherwise use Redux state
  const user = currentUser || reduxUser;
  const studentProfile =
    currentUser?.student ?? (reduxUser as any)?.student ?? null;
  const profileRoot = currentUser ?? reduxUser;

  const displayValue = (value?: string | null) => {
    const trimmed = value?.trim();
    return trimmed ? trimmed : "Yet to be filled";
  };

  const fullName = displayValue(profileRoot?.fullName);
  const matricNumber = displayValue(
    studentProfile?.matricNumber ?? (reduxUser as any)?.matricNumber,
  );
  const department = displayValue(
    studentProfile?.department ?? (reduxUser as any)?.department,
  );
  const phoneNumber = displayValue(profileRoot?.phone);
  const emailAddress = displayValue(profileRoot?.email as string | null);
  const isProfileComplete =
    fullName !== "Yet to be filled" &&
    matricNumber !== "Yet to be filled" &&
    department !== "Yet to be filled";

  useEffect(() => {
    if (!isProfileComplete) {
      setIsProfileStatusBannerVisible(true);
      return;
    }

    setIsProfileStatusBannerVisible(true);
    const hideBannerTimer = setTimeout(() => {
      setIsProfileStatusBannerVisible(false);
    }, 15000);

    return () => clearTimeout(hideBannerTimer);
  }, [isProfileComplete]);

  const { data: savedLodgesData } = useGetSavedLodgesQuery({
    page: 1,
    pageSize: 1,
  });
  const savedLodgesCount =
    savedLodgesData?.total ?? savedLodgesData?.items?.length ?? 0;

  const dynamicStyles = useMemo(() => createDynamicStyles(theme), [theme]);

  const handleEditProfile = () => {
    router.push("/(auth)/profile-setup");
  };

  const handleContinueSetup = () => {
    router.push("/(auth)/profile-setup");
  };

  const handleViewSavedLodges = () => {
    router.push("/saved-lodges");
  };

  const handleNotificationSettings = () => {
    router.push("/notifications");
  };

  const handlePrivacyPolicy = () => {
    // TODO: Open privacy policy
    console.log("Privacy policy");
  };

  const handleTermsOfService = () => {
    // TODO: Open terms of service
    console.log("Terms of service");
  };

  const handleFingerprintSetup = () => {
    router.push("/(auth)/biometric-setup");
  };

  const handleLogout = () => {
    Alert.alert("Logout", "Are you sure you want to logout?", [
      {
        text: "Cancel",
        onPress: () => {},
        style: "cancel",
      },
      {
        text: "Logout",
        onPress: async () => {
          setIsLoggingOut(true);
          try {
            dispatch(logout());
            clearAuthTokenCache();
            await StorageService.clearAuthData();
            // Router will handle navigation based on auth state
          } catch (error) {
            Alert.alert("Error", "Failed to logout. Please try again.");
          } finally {
            setIsLoggingOut(false);
          }
        },
        style: "destructive",
      },
    ]);
  };

  return (
    <SafeAreaView
      style={[styles.container, dynamicStyles.container]}
      edges={["top"]}
    >
      {/* Show full-screen loading spinner while fetching user data */}
      {isUserLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={[styles.loadingText, { color: theme.textSecondary }]}>
            Loading profile...
          </Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          contentContainerStyle={styles.scrollContent}
        >
          {user && isProfileStatusBannerVisible ? (
            <View
              style={[
                styles.profileStatusBanner,
                isProfileComplete
                  ? dynamicStyles.profileStatusBannerComplete
                  : dynamicStyles.profileStatusBannerIncomplete,
              ]}
            >
              <MaterialIcons
                name={isProfileComplete ? "check-circle" : "warning"}
                size={22}
                color={isProfileComplete ? "#4CAF50" : "#FF9800"}
              />
              <View style={styles.profileStatusText}>
                <Text
                  style={[styles.profileStatusTitle, { color: theme.text }]}
                >
                  {isProfileComplete
                    ? "Profile complete"
                    : "Profile incomplete"}
                </Text>
                <Text
                  style={[
                    styles.profileStatusDescription,
                    { color: theme.textSecondary },
                  ]}
                >
                  {isProfileComplete
                    ? "All required student fields are filled."
                    : "Missing required fields are shown as placeholders below."}
                </Text>
                {!isProfileComplete ? (
                  <TouchableOpacity
                    style={[
                      styles.profileStatusAction,
                      { borderColor: theme.primary },
                    ]}
                    onPress={handleContinueSetup}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        styles.profileStatusActionText,
                        { color: theme.primary },
                      ]}
                    >
                      Continue Setup
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
          ) : null}

          {/* Profile Header */}
          {user ? (
            <View style={[styles.profileHeader, dynamicStyles.profileHeader]}>
              <View style={styles.avatarContainer}>
                {user?.profilePicture ? (
                  <Image
                    source={
                      user.profilePicture != ""
                        ? { uri: user.profilePicture }
                        : require("../../assets/img/passport.png")
                    }
                    style={styles.avatar}
                    contentFit="cover"
                  />
                ) : (
                  <View
                    style={[
                      styles.avatar,
                      styles.avatarPlaceholder,
                      dynamicStyles.avatarPlaceholder,
                    ]}
                  >
                    <MaterialIcons
                      name="person"
                      size={48}
                      color={theme.avatarPlaceholderIcon}
                    />
                  </View>
                )}
              </View>
              <View style={styles.profileInfo}>
                <Text style={[styles.userName, dynamicStyles.userName]}>
                  {fullName}
                </Text>
                <Text style={[styles.userEmail, dynamicStyles.userEmail]}>
                  {emailAddress}
                </Text>
                <View style={styles.userDetails}>
                  <MaterialIcons
                    name="school"
                    size={14}
                    color={theme.textSecondary}
                  />
                  <Text style={[styles.detailText, dynamicStyles.detailText]}>
                    {department}
                  </Text>
                </View>
                <View style={styles.userDetails}>
                  <MaterialIcons
                    name="badge"
                    size={14}
                    color={theme.textSecondary}
                  />
                  <Text style={[styles.detailText, dynamicStyles.detailText]}>
                    {matricNumber}
                  </Text>
                </View>
              </View>
            </View>
          ) : null}

          {/* Show main content when user data is available */}
          {user ? (
            <>
              {/* Edit Profile Button */}
              <TouchableOpacity
                style={[styles.editButton, dynamicStyles.editButton]}
                onPress={handleEditProfile}
                activeOpacity={0.7}
              >
                <MaterialIcons name="edit" size={20} color={theme.text} />
                <Text
                  style={[styles.editButtonText, dynamicStyles.editButtonText]}
                >
                  {isProfileComplete
                    ? "Edit Profile"
                    : "Continue Profile Setup"}
                </Text>
              </TouchableOpacity>

              {/* Quick Actions */}
              <View style={[styles.section, dynamicStyles.section]}>
                <View style={styles.sectionHeader}>
                  <MaterialIcons name="favorite" size={20} color={theme.text} />
                  <Text
                    style={[styles.sectionTitle, dynamicStyles.sectionTitle]}
                  >
                    Saved Lodges
                  </Text>
                </View>
                <TouchableOpacity
                  style={[styles.sectionItem, dynamicStyles.sectionItem]}
                  onPress={handleViewSavedLodges}
                  activeOpacity={0.7}
                >
                  <View style={styles.sectionItemContent}>
                    <Text
                      style={[
                        styles.sectionItemText,
                        dynamicStyles.sectionItemText,
                      ]}
                    >
                      View Your Saved Lodges
                    </Text>
                    <Text
                      style={[
                        styles.sectionItemSubtext,
                        dynamicStyles.sectionItemSubtext,
                      ]}
                    >
                      {savedLodgesCount} properties saved
                    </Text>
                  </View>
                  <MaterialIcons
                    name="chevron-right"
                    size={24}
                    color={theme.textTertiary}
                  />
                </TouchableOpacity>
              </View>

              {/* Account Settings */}
              <View style={[styles.section, dynamicStyles.section]}>
                <View style={styles.sectionHeader}>
                  <MaterialIcons name="settings" size={20} color={theme.text} />
                  <Text
                    style={[styles.sectionTitle, dynamicStyles.sectionTitle]}
                  >
                    Settings
                  </Text>
                </View>

                <TouchableOpacity
                  style={[styles.sectionItem, dynamicStyles.sectionItem]}
                  onPress={handleNotificationSettings}
                  activeOpacity={0.7}
                >
                  <View style={styles.sectionItemContent}>
                    <Text
                      style={[
                        styles.sectionItemText,
                        dynamicStyles.sectionItemText,
                      ]}
                    >
                      Notifications
                    </Text>
                    <Text
                      style={[
                        styles.sectionItemSubtext,
                        dynamicStyles.sectionItemSubtext,
                      ]}
                    >
                      Manage notification preferences
                    </Text>
                  </View>
                  <MaterialIcons
                    name="chevron-right"
                    size={24}
                    color={theme.textTertiary}
                  />
                </TouchableOpacity>

                <View style={[styles.divider, dynamicStyles.divider]} />

                {/* Dark Mode Coming Soon */}
                <View
                  style={[
                    styles.sectionItem,
                    dynamicStyles.sectionItem,
                    { opacity: 0.6 },
                  ]}
                >
                  <View style={styles.sectionItemContent}>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 8,
                        marginBottom: 4,
                      }}
                    >
                      <Text
                        style={[
                          styles.sectionItemText,
                          dynamicStyles.sectionItemText,
                        ]}
                      >
                        Dark Mode
                      </Text>
                      <View
                        style={{
                          backgroundColor: theme.accent + "20",
                          paddingVertical: 2,
                          paddingHorizontal: 8,
                          borderRadius: 8,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 10,
                            fontFamily: "Atkinson-Bold",
                            color: theme.accent,
                          }}
                        >
                          Soon
                        </Text>
                      </View>
                    </View>
                    <Text
                      style={[
                        styles.sectionItemSubtext,
                        dynamicStyles.sectionItemSubtext,
                      ]}
                    >
                      Full dark mode support launching later
                    </Text>
                  </View>
                  <MaterialIcons
                    name="lock"
                    size={20}
                    color={theme.textTertiary}
                  />
                </View>

                <View style={[styles.divider, dynamicStyles.divider]} />

                <TouchableOpacity
                  style={[styles.sectionItem, dynamicStyles.sectionItem]}
                  onPress={handleFingerprintSetup}
                  activeOpacity={0.7}
                >
                  <View style={styles.sectionItemContent}>
                    <Text
                      style={[
                        styles.sectionItemText,
                        dynamicStyles.sectionItemText,
                      ]}
                    >
                      Fingerprint Authentication
                    </Text>
                    <Text
                      style={[
                        styles.sectionItemSubtext,
                        dynamicStyles.sectionItemSubtext,
                      ]}
                    >
                      {biometricEnabled ? "Enabled" : "Tap to set up"}
                    </Text>
                  </View>
                  <MaterialIcons
                    name="chevron-right"
                    size={24}
                    color={theme.textTertiary}
                  />
                </TouchableOpacity>

                <View style={[styles.divider, dynamicStyles.divider]} />

                <TouchableOpacity
                  style={[styles.sectionItem, dynamicStyles.sectionItem]}
                  onPress={handlePrivacyPolicy}
                  activeOpacity={0.7}
                >
                  <View style={styles.sectionItemContent}>
                    <Text
                      style={[
                        styles.sectionItemText,
                        dynamicStyles.sectionItemText,
                      ]}
                    >
                      Privacy Policy
                    </Text>
                    <Text
                      style={[
                        styles.sectionItemSubtext,
                        dynamicStyles.sectionItemSubtext,
                      ]}
                    >
                      How we protect your data
                    </Text>
                  </View>
                  <MaterialIcons
                    name="chevron-right"
                    size={24}
                    color={theme.textTertiary}
                  />
                </TouchableOpacity>

                <View style={[styles.divider, dynamicStyles.divider]} />

                <TouchableOpacity
                  style={[styles.sectionItem, dynamicStyles.sectionItem]}
                  onPress={handleTermsOfService}
                  activeOpacity={0.7}
                >
                  <View style={styles.sectionItemContent}>
                    <Text
                      style={[
                        styles.sectionItemText,
                        dynamicStyles.sectionItemText,
                      ]}
                    >
                      Terms of Service
                    </Text>
                    <Text
                      style={[
                        styles.sectionItemSubtext,
                        dynamicStyles.sectionItemSubtext,
                      ]}
                    >
                      Our terms and conditions
                    </Text>
                  </View>
                  <MaterialIcons
                    name="chevron-right"
                    size={24}
                    color={theme.textTertiary}
                  />
                </TouchableOpacity>
              </View>

              {/* Account Info */}
              <View style={[styles.section, dynamicStyles.section]}>
                <View style={styles.sectionHeader}>
                  <MaterialIcons name="info" size={20} color={theme.text} />
                  <Text
                    style={[styles.sectionTitle, dynamicStyles.sectionTitle]}
                  >
                    Account
                  </Text>
                </View>

                <View style={[styles.infoBox, dynamicStyles.infoBox]}>
                  <View style={styles.infoRow}>
                    <Text style={[styles.infoLabel, dynamicStyles.infoLabel]}>
                      Phone Number
                    </Text>
                    <Text style={[styles.infoValue, dynamicStyles.infoValue]}>
                      {phoneNumber}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.infoRow,
                      {
                        borderTopWidth: 1,
                        borderTopColor: theme.border,
                        paddingTop: 12,
                        marginTop: 12,
                      },
                    ]}
                  >
                    <Text style={[styles.infoLabel, dynamicStyles.infoLabel]}>
                      Member Since
                    </Text>
                    <Text style={[styles.infoValue, dynamicStyles.infoValue]}>
                      {profileRoot?.createdAt
                        ? new Date(profileRoot.createdAt).toLocaleDateString(
                            "en-NG",
                            {
                              month: "short",
                              year: "numeric",
                            },
                          )
                        : "Yet to be filled"}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Logout Button */}
              <TouchableOpacity
                style={[styles.logoutButton, dynamicStyles.logoutButton]}
                onPress={handleLogout}
                disabled={isLoggingOut}
                activeOpacity={0.7}
              >
                <MaterialIcons name="logout" size={20} color="#F44336" />
                <Text
                  style={[
                    styles.logoutButtonText,
                    dynamicStyles.logoutButtonText,
                  ]}
                >
                  {isLoggingOut ? "Logging out..." : "Logout"}
                </Text>
              </TouchableOpacity>
            </>
          ) : null}

          <View style={styles.spacer} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const createDynamicStyles = (theme: any) =>
  StyleSheet.create({
    container: {
      backgroundColor: theme.background,
    },
    profileHeader: {
      borderBottomColor: theme.border,
    },
    avatarPlaceholder: {
      backgroundColor: theme.avatarPlaceholder,
    },
    userName: {
      color: theme.text,
    },
    userEmail: {
      color: theme.textSecondary,
    },
    detailText: {
      color: theme.textSecondary,
    },
    editButton: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
    editButtonText: {
      color: theme.text,
    },
    section: {
      backgroundColor: theme.surface,
    },
    sectionTitle: {
      color: theme.text,
    },
    sectionItem: {
      backgroundColor: theme.listItem,
    },
    sectionItemText: {
      color: theme.text,
    },
    sectionItemSubtext: {
      color: theme.textSecondary,
    },
    divider: {
      borderTopColor: theme.border,
    },
    infoBox: {
      backgroundColor: theme.listItem,
      borderColor: theme.border,
    },
    infoLabel: {
      color: theme.text,
    },
    infoValue: {
      color: theme.text,
    },
    profileStatusBannerComplete: {
      backgroundColor: "rgba(76, 175, 80, 0.12)",
      borderColor: "rgba(76, 175, 80, 0.24)",
    },
    profileStatusBannerIncomplete: {
      backgroundColor: "rgba(255, 152, 0, 0.12)",
      borderColor: "rgba(255, 152, 0, 0.24)",
    },
    logoutButton: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
    logoutButtonText: {
      color: theme.error,
    },
    skeletonLoader: {
      backgroundColor: theme.border,
    },
  });

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF",
  },
  scrollContent: {
    paddingBottom: 20,
  },
  profileHeader: {
    paddingHorizontal: 16,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  profileStatusBanner: {
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 16,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  profileStatusText: {
    flex: 1,
  },
  profileStatusTitle: {
    fontSize: 15,
    fontFamily: "Atkinson-Bold",
    marginBottom: 4,
  },
  profileStatusDescription: {
    fontSize: 13,
    fontFamily: "Atkinson-Regular",
    lineHeight: 18,
  },
  profileStatusAction: {
    marginTop: 10,
    alignSelf: "flex-start",
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  profileStatusActionText: {
    fontSize: 13,
    fontFamily: "Atkinson-Bold",
  },
  avatarContainer: {
    alignItems: "center",
    marginBottom: 16,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "#F5F5F5",
  },
  avatarPlaceholder: {
    justifyContent: "center",
    alignItems: "center",
  },
  profileInfo: {
    alignItems: "center",
  },
  userName: {
    fontSize: 24,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
    marginBottom: 4,
  },
  userEmail: {
    fontSize: 14,
    fontFamily: "Atkinson-Regular",
    color: "#666",
    marginBottom: 12,
  },
  userDetails: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
    gap: 4,
  },
  detailText: {
    fontSize: 13,
    fontFamily: "Atkinson-Regular",
    color: "#666",
  },
  editButton: {
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 24,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F5F5F5",
    paddingVertical: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  editButtonText: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
  },
  profilePrompt: {
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 16,
    padding: 16,
    borderRadius: 16,
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
  },
  promptTitle: {
    fontSize: 18,
    fontFamily: "Atkinson-Bold",
    textAlign: "center",
  },
  promptText: {
    fontSize: 14,
    fontFamily: "Atkinson-Regular",
    textAlign: "center",
    lineHeight: 20,
  },
  promptButton: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  promptButtonText: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
  },
  section: {
    marginBottom: 24,
    paddingBottom: 16,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: "#F5F5F5",
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
  },
  sectionItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  sectionItemContent: {
    flex: 1,
  },
  sectionItemText: {
    fontSize: 15,
    fontFamily: "Atkinson-Regular",
    color: "#1D1D1D",
    marginBottom: 4,
  },
  sectionItemSubtext: {
    fontSize: 12,
    fontFamily: "Atkinson-Regular",
    color: "#999",
  },
  divider: {
    height: 1,
    backgroundColor: "#E0E0E0",
    marginHorizontal: 16,
  },
  infoBox: {
    marginTop: 16,
    marginHorizontal: 16,
    padding: 16,
    backgroundColor: "#F5F5F5",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  infoLabel: {
    fontSize: 13,
    fontFamily: "Atkinson-Regular",
    color: "#666",
  },
  infoValue: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
  },
  logoutButton: {
    marginHorizontal: 16,
    marginTop: 24,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFF",
    paddingVertical: 14,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: "#F44336",
  },
  logoutButtonText: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
    color: "#F44336",
  },
  spacer: {
    height: 20,
  },
  skeletonLoader: {
    backgroundColor: "#E0E0E0",
    borderRadius: 8,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
  },
  loadingText: {
    fontSize: 16,
    fontFamily: "Atkinson-Regular",
  },
});
