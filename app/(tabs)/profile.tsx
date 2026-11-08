import { AppUpdatesRow } from "@/updates/UpdateNotice";
/**
 * Profile Screen - Modern, Production-grade Prop-Tech Account Hub
 * Designed with luxury aesthetics: Hero Profile Card, Quick Stat Tiles,
 * Grouped iOS/Modern Android Setting Cards, and frictionless Guest Experience.
 */

import { useGetCurrentUserQuery } from "@/api/auth.api";
import { useGetBookingsQuery } from "@/api/bookings.api";
import { useGetSavedLodgesQuery } from "@/api/lodges.api";
import { skipToken } from "@reduxjs/toolkit/query/react";
import { Button } from "@/components/ui";
import { radius, shadows, typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { clearAuthTokenCache } from "@/services/authTokenCache";
import BiometricService from "@/services/biometric.service";
import { StorageService } from "@/services/storage.service";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { logout, setUserRole } from "@/store/slices/authSlice";
import { MaterialIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import Constants from "expo-constants";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function Profile() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { theme, isDark, toggleTheme } = useTheme();

  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [showEscrowModal, setShowEscrowModal] = useState(false);

  const accessToken = useAppSelector((state) => state.auth?.accessToken);
  const isAuthenticated = useAppSelector(
    (state) => state.auth?.isAuthenticated,
  );
  const isSessionRestored = useAppSelector(
    (state) => state.auth?.isSessionRestored,
  );
  const userRole = useAppSelector((state) => state.auth?.userRole);
  const reduxUser = useAppSelector((state) => state.auth?.user);

  const canFetchProtectedData = Boolean(
    isSessionRestored && isAuthenticated && accessToken,
  );
  const isStudent =
    userRole === "student" ||
    (!userRole && (reduxUser as any)?.role === "student");
  const canFetchBookings = canFetchProtectedData && isStudent;

  // Check biometric capability
  useEffect(() => {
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
      skip: !canFetchProtectedData,
    });

  const user = currentUser || reduxUser;
  const studentProfile =
    currentUser?.student ?? (reduxUser as any)?.student ?? null;
  const profileRoot = currentUser ?? reduxUser;

  // Saved Lodges query
  const { data: savedLodgesData } = useGetSavedLodgesQuery(
    canFetchProtectedData ? { page: 1, pageSize: 1 } : skipToken,
  );
  const savedLodgesCount =
    savedLodgesData?.total ?? savedLodgesData?.items?.length ?? 0;

  // Bookings query
  const { data: bookingsData } = useGetBookingsQuery(
    canFetchBookings ? { page: 1, pageSize: 1 } : skipToken,
  );
  const bookingsCount =
    (bookingsData as any)?.data?.pagination?.total ??
    (bookingsData as any)?.data?.items?.length ??
    (bookingsData as any)?.total ??
    0;

  // Profile data formatting
  const fullName = profileRoot?.fullName?.trim() || "";
  const matricNumber =
    studentProfile?.matricNumber ||
    (reduxUser as any)?.matricNumber ||
    "";
  const department =
    studentProfile?.department ||
    (reduxUser as any)?.department ||
    "";
  const phoneNumber = profileRoot?.phone?.trim() || "";
  const emailAddress = (profileRoot?.email as string)?.trim() || "";

  // Completeness check
  const hasFullName = Boolean(fullName && fullName.length > 0);
  const hasMatric = Boolean(matricNumber && matricNumber.length > 0);
  const hasDepartment = Boolean(department && department.length > 0);
  const isProfileComplete = hasFullName && hasMatric && hasDepartment;

  // User Initials
  const userInitials = fullName
    ? fullName
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((n: string) => n[0].toUpperCase())
        .join("")
    : "ST";

  const handleEditProfile = () => {
    router.push("/(auth)/profile-setup");
  };

  const handleViewSavedLodges = () => {
    router.push("/saved-lodges");
  };

  const handleViewBookings = () => {
    router.push("/(tabs)/bookings");
  };

  const handleNotificationSettings = () => {
    router.push("/notifications");
  };

  const handleSwitchToLandlord = async () => {
    Haptics.notificationAsync(
      Haptics.NotificationFeedbackType.Success,
    ).catch(() => {});

    if (!isAuthenticated || !accessToken) {
      Alert.alert(
        "Host Account Required",
        "Sign in or register as a host to list student lodges and manage bookings on Kampus.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Sign In",
            onPress: () => router.push("/(auth)/login"),
          },
          {
            text: "Register as Host",
            onPress: async () => {
              await StorageService.setUserRole("landlord");
              dispatch(setUserRole("landlord"));
              router.push("/(auth)/signup");
            },
          },
        ],
      );
      return;
    }

    // SECURITY: Verify if this user account is registered as a host
    const isHostRegistered = Boolean(
      (user as any)?.role === "landlord" ||
      (user as any)?.isLandlord ||
      (user as any)?.bankAccountNumber ||
      (user as any)?.businessName
    );

    if (isHostRegistered) {
      try {
        await StorageService.setUserRole("landlord");
        if (user?.id) {
          await StorageService.setUserRoleFor(user.id, "landlord");
        }
        dispatch(setUserRole("landlord"));
        router.replace("/(landlord)/dashboard");
      } catch (error) {
        console.error("[Profile] Error switching to landlord:", error);
        router.replace("/(landlord)/dashboard");
      }
    } else {
      // User is currently a STUDENT who has not completed host registration
      // Prevent cross-user data leakage by prompting to register or switch accounts
      Alert.alert(
        "Become a Kampus Host",
        `You are currently signed in as a student (${user?.email || "Student"}). To start listing lodges, complete your host registration and add your payout bank details.`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Switch Host Account",
            style: "destructive",
            onPress: async () => {
              dispatch(logout());
              clearAuthTokenCache();
              await StorageService.clearAuthData();
              router.replace("/(auth)/login");
            },
          },
          {
            text: "Register as Host",
            onPress: () => {
              router.push("/(auth)/landlord-profile-setup");
            },
          },
        ],
      );
    }
  };

  const handleThemeToggle = () => {
    Haptics.selectionAsync().catch(() => {});
    toggleTheme();
  };

  const handleFingerprintSetup = () => {
    router.push("/(auth)/biometric-setup");
  };

  const handleLogout = () => {
    Alert.alert("Sign Out", "Are you sure you want to sign out of Kampus?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: async () => {
          setIsLoggingOut(true);
          try {
            dispatch(logout());
            clearAuthTokenCache();
            await StorageService.clearAuthData();
          } catch (error) {
            Alert.alert("Error", "Failed to logout. Please try again.");
          } finally {
            setIsLoggingOut(false);
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
      edges={["top"]}
    >
      {/* Top Header */}
      <View style={styles.topHeader}>
        <View>
          <Text
            style={[
              styles.screenTitle,
              { color: theme.text, fontFamily: typography.fonts.extraBold },
            ]}
          >
            Account
          </Text>
          <Text
            style={[
              styles.screenSubtitle,
              {
                color: theme.textSecondary,
                fontFamily: typography.fonts.medium,
              },
            ]}
          >
            {isAuthenticated ? "Student Hub & Preferences" : "Guest Explorer"}
          </Text>
        </View>

        {isAuthenticated && (
          <View
            style={[
              styles.verifiedBadgePill,
              {
                backgroundColor: theme.primaryLight,
                borderColor: theme.primarySubtle,
              },
            ]}
          >
            <MaterialIcons
              name="verified"
              size={14}
              color={theme.primary}
            />
            <Text
              style={[
                styles.verifiedBadgeText,
                { color: theme.primary, fontFamily: typography.fonts.bold },
              ]}
            >
              Student
            </Text>
          </View>
        )}
      </View>

      {isUserLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text
            style={[
              styles.loadingText,
              {
                color: theme.textSecondary,
                fontFamily: typography.fonts.medium,
              },
            ]}
          >
            Loading your profile...
          </Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {isAuthenticated && user ? (
            <>
              {/* Profile Completion Warning Pill if missing details */}
              {!isProfileComplete && (
                <TouchableOpacity
                  style={[
                    styles.incompleteBanner,
                    {
                      backgroundColor: isDark ? "#2A200B" : "#FBF5E8",
                      borderColor: isDark ? "#483618" : "#F0DCB4",
                    },
                  ]}
                  onPress={handleEditProfile}
                  activeOpacity={0.85}
                >
                  <View style={styles.incompleteBannerLeft}>
                    <MaterialIcons
                      name="pending-actions"
                      size={20}
                      color={theme.accent}
                    />
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.incompleteBannerTitle,
                          {
                            color: theme.accentText,
                            fontFamily: typography.fonts.bold,
                          },
                        ]}
                      >
                        Complete Student Profile
                      </Text>
                      <Text
                        style={[
                          styles.incompleteBannerSubtitle,
                          {
                            color: theme.textSecondary,
                            fontFamily: typography.fonts.regular,
                          },
                        ]}
                      >
                        Add your matric number and department to verify student status.
                      </Text>
                    </View>
                  </View>
                  <MaterialIcons
                    name="arrow-forward"
                    size={16}
                    color={theme.accent}
                  />
                </TouchableOpacity>
              )}

              {/* Luxury Master Profile Card */}
              <View
                style={[
                  styles.heroCard,
                  shadows.card,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.cardBorder,
                  },
                ]}
              >
                {/* Top Section: Avatar, Identity & Edit Pill */}
                <View style={styles.heroTopSection}>
                  {/* Avatar with subtle touchable trigger */}
                  <TouchableOpacity
                    style={[
                      styles.avatarOuterRing,
                      {
                        borderColor: theme.primarySubtle,
                        backgroundColor: theme.primaryLight,
                      },
                    ]}
                    onPress={handleEditProfile}
                    activeOpacity={0.85}
                  >
                    {user?.profilePicture && user.profilePicture.trim() !== "" ? (
                      <Image
                        source={{ uri: user.profilePicture }}
                        style={styles.avatarImage}
                        contentFit="cover"
                      />
                    ) : (
                      <Text
                        style={[
                          styles.initialsText,
                          {
                            color: theme.primary,
                            fontFamily: typography.fonts.extraBold,
                          },
                        ]}
                      >
                        {userInitials}
                      </Text>
                    )}
                    <View
                      style={[
                        styles.cameraBadge,
                        { backgroundColor: theme.primary },
                      ]}
                    >
                      <MaterialIcons name="camera-alt" size={10} color={theme.buttonText} />
                    </View>
                  </TouchableOpacity>

                  {/* Name and Contact */}
                  <View style={styles.heroIdentity}>
                    <View style={styles.nameRow}>
                      <Text
                        style={[
                          styles.heroName,
                          {
                            color: theme.text,
                            fontFamily: typography.fonts.bold,
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {fullName || "Student"}
                      </Text>
                      {isProfileComplete && (
                        <MaterialIcons
                          name="check-circle"
                          size={17}
                          color={theme.success}
                        />
                      )}
                    </View>

                    <Text
                      style={[
                        styles.heroEmail,
                        {
                          color: theme.textSecondary,
                          fontFamily: typography.fonts.regular,
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {emailAddress || phoneNumber}
                    </Text>
                  </View>

                  {/* Sleek Top-Right Edit Button */}
                  <TouchableOpacity
                    style={[
                      styles.heroEditPill,
                      {
                        backgroundColor: theme.primaryLight,
                        borderColor: theme.primarySubtle,
                      },
                    ]}
                    onPress={handleEditProfile}
                    activeOpacity={0.7}
                  >
                    <MaterialIcons
                      name="edit"
                      size={12}
                      color={theme.primary}
                    />
                    <Text
                      style={[
                        styles.heroEditPillText,
                        {
                          color: theme.primary,
                          fontFamily: typography.fonts.semiBold,
                        },
                      ]}
                    >
                      Edit
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Academic Credentials Banner (Full Width, Zero Truncation) */}
                {(department || matricNumber) ? (
                  <View
                    style={[
                      styles.academicPanel,
                      {
                        backgroundColor: theme.surfaceMuted,
                        borderColor: theme.borderLight,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.academicIconBox,
                        {
                          backgroundColor: theme.primaryLight,
                        },
                      ]}
                    >
                      <MaterialIcons
                        name="school"
                        size={16}
                        color={theme.primary}
                      />
                    </View>
                    <View style={styles.academicTextBox}>
                      <Text
                        style={[
                          styles.academicDepartment,
                          {
                            color: theme.text,
                            fontFamily: typography.fonts.semiBold,
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {department || "Department not set"}
                      </Text>
                      {matricNumber ? (
                        <Text
                          style={[
                            styles.academicMatric,
                            {
                              color: theme.textSecondary,
                              fontFamily: typography.fonts.medium,
                            },
                          ]}
                          numberOfLines={1}
                        >
                          Matric: {matricNumber}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={[
                      styles.academicPanel,
                      {
                        backgroundColor: theme.surfaceMuted,
                        borderColor: theme.borderLight,
                      },
                    ]}
                    onPress={handleEditProfile}
                    activeOpacity={0.7}
                  >
                    <View
                      style={[
                        styles.academicIconBox,
                        {
                          backgroundColor: theme.surfaceVariant,
                        },
                      ]}
                    >
                      <MaterialIcons
                        name="school"
                        size={16}
                        color={theme.textTertiary}
                      />
                    </View>
                    <View style={styles.academicTextBox}>
                      <Text
                        style={[
                          styles.academicDepartment,
                          {
                            color: theme.textTertiary,
                            fontFamily: typography.fonts.medium,
                          },
                        ]}
                      >
                        Set up department & matric number
                      </Text>
                    </View>
                    <MaterialIcons
                      name="chevron-right"
                      size={16}
                      color={theme.textTertiary}
                    />
                  </TouchableOpacity>
                )}

                {/* Integrated Interactive Stat Strip */}
                <View
                  style={[
                    styles.integratedStatsStrip,
                    { borderTopColor: theme.cardBorder },
                  ]}
                >
                  {/* Saved Lodges */}
                  <TouchableOpacity
                    style={styles.integratedStatItem}
                    onPress={handleViewSavedLodges}
                    activeOpacity={0.7}
                  >
                    <View style={styles.statCountRow}>
                      <MaterialIcons
                        name="favorite"
                        size={14}
                        color="#E11D48"
                      />
                      <Text
                        style={[
                          styles.statNumber,
                          {
                            color: theme.text,
                            fontFamily: typography.fonts.bold,
                          },
                        ]}
                      >
                        {savedLodgesCount}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.statCaption,
                        {
                          color: theme.textSecondary,
                          fontFamily: typography.fonts.medium,
                        },
                      ]}
                    >
                      Saved Lodges
                    </Text>
                  </TouchableOpacity>

                  <View
                    style={[
                      styles.statDivider,
                      { backgroundColor: theme.cardBorder },
                    ]}
                  />

                  {/* My Bookings */}
                  <TouchableOpacity
                    style={styles.integratedStatItem}
                    onPress={handleViewBookings}
                    activeOpacity={0.7}
                  >
                    <View style={styles.statCountRow}>
                      <MaterialIcons
                        name="receipt-long"
                        size={14}
                        color={theme.primary}
                      />
                      <Text
                        style={[
                          styles.statNumber,
                          {
                            color: theme.text,
                            fontFamily: typography.fonts.bold,
                          },
                        ]}
                      >
                        {bookingsCount}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.statCaption,
                        {
                          color: theme.textSecondary,
                          fontFamily: typography.fonts.medium,
                        },
                      ]}
                    >
                      Bookings
                    </Text>
                  </TouchableOpacity>

                  <View
                    style={[
                      styles.statDivider,
                      { backgroundColor: theme.cardBorder },
                    ]}
                  />

                  {/* Escrow Trust Guarantee */}
                  <TouchableOpacity
                    style={styles.integratedStatItem}
                    onPress={() => setShowEscrowModal(true)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.statCountRow}>
                      <MaterialIcons
                        name="verified-user"
                        size={14}
                        color={theme.accent}
                      />
                      <Text
                        style={[
                          styles.statNumber,
                          {
                            color: theme.text,
                            fontFamily: typography.fonts.bold,
                          },
                        ]}
                      >
                      Status
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.statCaption,
                        {
                          color: theme.textSecondary,
                          fontFamily: typography.fonts.medium,
                        },
                      ]}
                    >
                      Booking Payments
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </>
          ) : (
            /* Guest Experience Hero */
            <View
              style={[
                styles.guestCard,
                shadows.card,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.cardBorder,
                },
              ]}
            >
              <View
                style={[
                  styles.guestIconCircle,
                  {
                    backgroundColor: theme.primaryLight,
                    borderColor: theme.primarySubtle,
                  },
                ]}
              >
                <MaterialIcons
                  name="roofing"
                  size={36}
                  color={theme.primary}
                />
              </View>

              <Text
                style={[
                  styles.guestTitle,
                  {
                    color: theme.text,
                    fontFamily: typography.fonts.extraBold,
                  },
                ]}
              >
                Welcome to Kampus
              </Text>
              <Text
                style={[
                  styles.guestDescription,
                  {
                    color: theme.textSecondary,
                    fontFamily: typography.fonts.regular,
                  },
                ]}
              >
                Sign in to save favorite lodges, track booking payments and inspections, and connect with verified university landlords.
              </Text>

              <View style={styles.guestCtaContainer}>
                <Button
                  title="Sign In / Create Account"
                  variant="primary"
                  size="lg"
                  fullWidth
                  iconRight={
                    <MaterialIcons
                      name="arrow-forward"
                      size={18}
                      color={theme.buttonText}
                    />
                  }
                  onPress={() => router.push("/(auth)/login")}
                />
              </View>

              <View style={styles.guestFeaturesList}>
                {[
                  "Zero agent inspection fees or markups",
                  "Payment and inspection status tracking",
                  "Physically inspected campus lodges",
                ].map((feat, idx) => (
                  <View key={idx} style={styles.guestFeatureRow}>
                    <MaterialIcons
                      name="check-circle"
                      size={15}
                      color={theme.primary}
                    />
                    <Text
                      style={[
                        styles.guestFeatureText,
                        {
                          color: theme.textSecondary,
                          fontFamily: typography.fonts.medium,
                        },
                      ]}
                    >
                      {feat}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Group 1: Preferences & Security */}
          <View style={styles.groupContainer}>
            <Text
              style={[
                styles.groupKicker,
                {
                  color: theme.textTertiary,
                  fontFamily: typography.fonts.bold,
                },
              ]}
            >
              PREFERENCES & SECURITY
            </Text>

            <View
              style={[
                styles.groupCard,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.cardBorder,
                },
              ]}
            >
              {/* Dark Mode Switch Item */}
              <TouchableOpacity
                style={styles.menuItem}
                onPress={handleThemeToggle}
                activeOpacity={0.7}
              >
                <View
                  style={[
                    styles.menuIconBox,
                    {
                      backgroundColor: isDark ? "#221C38" : "#F3F0FA",
                    },
                  ]}
                >
                  <MaterialIcons
                    name={isDark ? "dark-mode" : "light-mode"}
                    size={20}
                    color={isDark ? "#A78BFA" : "#6D28D9"}
                  />
                </View>

                <View style={styles.menuItemContent}>
                  <Text
                    style={[
                      styles.menuItemTitle,
                      {
                        color: theme.text,
                        fontFamily: typography.fonts.semiBold,
                      },
                    ]}
                  >
                    Dark Theme
                  </Text>
                  <Text
                    style={[
                      styles.menuItemSubtitle,
                      {
                        color: theme.textSecondary,
                        fontFamily: typography.fonts.regular,
                      },
                    ]}
                  >
                    {isDark ? "Dark mode active" : "Light mode active"}
                  </Text>
                </View>

                <Switch
                  value={isDark}
                  onValueChange={handleThemeToggle}
                  trackColor={{ false: theme.border, true: theme.primary }}
                  thumbColor={isDark ? theme.surface : "#FFFFFF"}
                />
              </TouchableOpacity>

              <View
                style={[
                  styles.menuDivider,
                  { backgroundColor: theme.cardBorder },
                ]}
              />

              {/* Push Notifications */}
              <AppUpdatesRow />
              <TouchableOpacity
                style={styles.menuItem}
                onPress={handleNotificationSettings}
                activeOpacity={0.7}
              >
                <View
                  style={[
                    styles.menuIconBox,
                    {
                      backgroundColor: isDark ? "#2A200B" : "#FBF5E8",
                    },
                  ]}
                >
                  <MaterialIcons
                    name="notifications-none"
                    size={20}
                    color={theme.accent}
                  />
                </View>

                <View style={styles.menuItemContent}>
                  <Text
                    style={[
                      styles.menuItemTitle,
                      {
                        color: theme.text,
                        fontFamily: typography.fonts.semiBold,
                      },
                    ]}
                  >
                    Notifications
                  </Text>
                  <Text
                    style={[
                      styles.menuItemSubtitle,
                      {
                        color: theme.textSecondary,
                        fontFamily: typography.fonts.regular,
                      },
                    ]}
                  >
                    Booking updates, inspection alerts & chats
                  </Text>
                </View>

                <MaterialIcons
                  name="chevron-right"
                  size={20}
                  color={theme.textTertiary}
                />
              </TouchableOpacity>

              <View
                style={[
                  styles.menuDivider,
                  { backgroundColor: theme.cardBorder },
                ]}
              />

              {/* Biometric Security */}
              <TouchableOpacity
                style={styles.menuItem}
                onPress={handleFingerprintSetup}
                activeOpacity={0.7}
              >
                <View
                  style={[
                    styles.menuIconBox,
                    {
                      backgroundColor: theme.primaryLight,
                    },
                  ]}
                >
                  <MaterialIcons
                    name="fingerprint"
                    size={20}
                    color={theme.primary}
                  />
                </View>

                <View style={styles.menuItemContent}>
                  <Text
                    style={[
                      styles.menuItemTitle,
                      {
                        color: theme.text,
                        fontFamily: typography.fonts.semiBold,
                      },
                    ]}
                  >
                    Biometric Unlock
                  </Text>
                  <Text
                    style={[
                      styles.menuItemSubtitle,
                      {
                        color: theme.textSecondary,
                        fontFamily: typography.fonts.regular,
                      },
                    ]}
                  >
                    {biometricEnabled
                      ? "Fingerprint security active"
                      : "Tap to set up biometric protection"}
                  </Text>
                </View>

                <MaterialIcons
                  name="chevron-right"
                  size={20}
                  color={theme.textTertiary}
                />
              </TouchableOpacity>
            </View>
          </View>

          {/* Group 2: Host & Landlord Portal */}
          <View style={styles.groupContainer}>
            <Text
              style={[
                styles.groupKicker,
                {
                  color: theme.textTertiary,
                  fontFamily: typography.fonts.bold,
                },
              ]}
            >
              HOSTING & PROPERTY MANAGEMENT
            </Text>

            <TouchableOpacity
              style={[
                styles.landlordPortalCard,
                shadows.subtle,
                {
                  backgroundColor: theme.surface,
                  borderColor: isDark ? "#3A2B12" : "#F0DCB4",
                },
              ]}
              onPress={handleSwitchToLandlord}
              activeOpacity={0.85}
            >
              <View
                style={[
                  styles.menuIconBox,
                  {
                    backgroundColor: isDark ? "#2E210C" : "#FBF5E8",
                  },
                ]}
              >
                <MaterialIcons
                  name="apartment"
                  size={22}
                  color={theme.accent}
                />
              </View>

              <View style={styles.menuItemContent}>
                <View style={styles.landlordTitleRow}>
                  <Text
                    style={[
                      styles.menuItemTitle,
                      {
                        color: theme.text,
                        fontFamily: typography.fonts.bold,
                      },
                    ]}
                  >
                    Landlord & Host Portal
                  </Text>
                  <View
                    style={[
                      styles.landlordBadge,
                      {
                        backgroundColor: isDark ? "#281D0A" : "#FBF5E8",
                        borderColor: isDark ? "#483618" : "#F0DCB4",
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.landlordBadgeText,
                        {
                          color: theme.accentText,
                          fontFamily: typography.fonts.bold,
                        },
                      ]}
                    >
                      HOST
                    </Text>
                  </View>
                </View>

                <Text
                  style={[
                    styles.menuItemSubtitle,
                    {
                      color: theme.textSecondary,
                      fontFamily: typography.fonts.regular,
                    },
                  ]}
                >
                  List properties, verify tenants, and manage booking payment and inspection status.
                </Text>
              </View>

              <MaterialIcons
                name="arrow-forward"
                size={18}
                color={theme.accent}
              />
            </TouchableOpacity>
          </View>

          {/* Group 3: Support, Legal & Trust */}
          <View style={styles.groupContainer}>
            <Text
              style={[
                styles.groupKicker,
                {
                  color: theme.textTertiary,
                  fontFamily: typography.fonts.bold,
                },
              ]}
            >
              TRUST & LEGAL
            </Text>

            <View
              style={[
                styles.groupCard,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.cardBorder,
                },
              ]}
            >
              {/* Escrow Guarantee */}
              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => setShowEscrowModal(true)}
                activeOpacity={0.7}
              >
                <View
                  style={[
                    styles.menuIconBox,
                    {
                      backgroundColor: theme.primaryLight,
                    },
                  ]}
                >
                  <MaterialIcons
                    name="verified-user"
                    size={20}
                    color={theme.primary}
                  />
                </View>

                <View style={styles.menuItemContent}>
                  <Text
                    style={[
                      styles.menuItemTitle,
                      {
                        color: theme.text,
                        fontFamily: typography.fonts.semiBold,
                      },
                    ]}
                  >
                    Kampus Booking Protection
                  </Text>
                  <Text
                    style={[
                      styles.menuItemSubtitle,
                      {
                        color: theme.textSecondary,
                        fontFamily: typography.fonts.regular,
                      },
                    ]}
                  >
                    How payment, inspection, and disputes are tracked
                  </Text>
                </View>

                <MaterialIcons
                  name="chevron-right"
                  size={20}
                  color={theme.textTertiary}
                />
              </TouchableOpacity>

              <View
                style={[
                  styles.menuDivider,
                  { backgroundColor: theme.cardBorder },
                ]}
              />

              {/* Privacy Policy */}
              <TouchableOpacity
                style={styles.menuItem}
                onPress={() =>
                  Alert.alert(
                    "Privacy Policy",
                    "Kampus respects your student privacy. Your school matriculation and identification data are encrypted and never sold to third parties.",
                  )
                }
                activeOpacity={0.7}
              >
                <View
                  style={[
                    styles.menuIconBox,
                    {
                      backgroundColor: theme.surfaceVariant,
                    },
                  ]}
                >
                  <MaterialIcons
                    name="lock-outline"
                    size={20}
                    color={theme.textSecondary}
                  />
                </View>

                <View style={styles.menuItemContent}>
                  <Text
                    style={[
                      styles.menuItemTitle,
                      {
                        color: theme.text,
                        fontFamily: typography.fonts.semiBold,
                      },
                    ]}
                  >
                    Privacy Policy
                  </Text>
                  <Text
                    style={[
                      styles.menuItemSubtitle,
                      {
                        color: theme.textSecondary,
                        fontFamily: typography.fonts.regular,
                      },
                    ]}
                  >
                    Data handling & student privacy standards
                  </Text>
                </View>

                <MaterialIcons
                  name="chevron-right"
                  size={20}
                  color={theme.textTertiary}
                />
              </TouchableOpacity>

              <View
                style={[
                  styles.menuDivider,
                  { backgroundColor: theme.cardBorder },
                ]}
              />

              {/* Terms of Service */}
              <TouchableOpacity
                style={styles.menuItem}
                onPress={() =>
                  Alert.alert(
                    "Terms of Service",
                    "By using Kampus, you agree to honest property reviews, lawful lodge tenancies, and standard physical inspection protocols.",
                  )
                }
                activeOpacity={0.7}
              >
                <View
                  style={[
                    styles.menuIconBox,
                    {
                      backgroundColor: theme.surfaceVariant,
                    },
                  ]}
                >
                  <MaterialIcons
                    name="description"
                    size={20}
                    color={theme.textSecondary}
                  />
                </View>

                <View style={styles.menuItemContent}>
                  <Text
                    style={[
                      styles.menuItemTitle,
                      {
                        color: theme.text,
                        fontFamily: typography.fonts.semiBold,
                      },
                    ]}
                  >
                    Terms of Service
                  </Text>
                  <Text
                    style={[
                      styles.menuItemSubtitle,
                      {
                        color: theme.textSecondary,
                        fontFamily: typography.fonts.regular,
                      },
                    ]}
                  >
                    Tenancy guidelines & user commitments
                  </Text>
                </View>

                <MaterialIcons
                  name="chevron-right"
                  size={20}
                  color={theme.textTertiary}
                />
              </TouchableOpacity>
            </View>
          </View>

          {/* Sign Out / Exit Action */}
          {isAuthenticated && (
            <TouchableOpacity
              style={[
                styles.signOutButton,
                {
                  backgroundColor: isDark ? "#2B1414" : "#FDF2F2",
                  borderColor: isDark ? "#482222" : "#FCD4D4",
                },
              ]}
              onPress={handleLogout}
              disabled={isLoggingOut}
              activeOpacity={0.8}
            >
              <MaterialIcons name="logout" size={18} color={theme.error} />
              <Text
                style={[
                  styles.signOutText,
                  {
                    color: theme.error,
                    fontFamily: typography.fonts.bold,
                  },
                ]}
              >
                {isLoggingOut ? "Signing out..." : "Sign Out"}
              </Text>
            </TouchableOpacity>
          )}

          {/* Footer Branding & Version Seal */}
          <View style={styles.footerBrand}>
            <View style={styles.footerShieldRow}>
              <MaterialIcons
                name="security"
                size={14}
                color={theme.textTertiary}
              />
              <Text
                style={[
                  styles.footerBrandText,
                  {
                    color: theme.textTertiary,
                    fontFamily: typography.fonts.medium,
                  },
                ]}
              >
                Kampus Mobile • Verified Student Living
              </Text>
            </View>
            <Text
              style={[
                styles.footerVersionText,
                {
                  color: theme.textTertiary,
                  fontFamily: typography.fonts.regular,
                },
              ]}
            >
              Version {Constants.expoConfig?.version}
            </Text>
          </View>
        </ScrollView>
      )}

      {/* Escrow Guarantee Modal */}
      <Modal
        visible={showEscrowModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowEscrowModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.cardBorder,
              },
            ]}
          >
            <View
              style={[
                styles.modalIconBox,
                {
                  backgroundColor: theme.primaryLight,
                },
              ]}
            >
              <MaterialIcons
                name="verified-user"
                size={36}
                color={theme.primary}
              />
            </View>

            <Text
              style={[
                styles.modalTitle,
                { color: theme.text, fontFamily: typography.fonts.extraBold },
              ]}
            >
              Kampus Booking Protection
            </Text>

            <Text
              style={[
                styles.modalDescription,
                {
                  color: theme.textSecondary,
                  fontFamily: typography.fonts.regular,
                },
              ]}
            >
              After the payment provider confirms a charge, Kampus records the payment and inspection status for your booking:
            </Text>

            <View style={styles.modalGuaranteesList}>
              {[
                "Kampus manages the payment and landlord payout. Flutterwave is the payment processor, not an escrow agent.",
                "You inspect the property in person upon arrival.",
                "The host verifies your inspection code to queue payout processing after you collect the keys.",
                "Open a dispute if the lodge does not match the listing. This pauses payout decisions in Kampus; any refund is processed by the provider.",
              ].map((item, idx) => (
                <View key={idx} style={styles.modalGuaranteeItem}>
                  <MaterialIcons
                    name="check-circle"
                    size={16}
                    color={theme.primary}
                  />
                  <Text
                    style={[
                      styles.modalGuaranteeText,
                      {
                        color: theme.text,
                        fontFamily: typography.fonts.medium,
                      },
                    ]}
                  >
                    {item}
                  </Text>
                </View>
              ))}
            </View>

            <Button
              title="Understood"
              variant="primary"
              size="md"
              fullWidth
              onPress={() => setShowEscrowModal(false)}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 14,
  },
  screenTitle: {
    fontSize: 24,
    letterSpacing: -0.5,
  },
  screenSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  verifiedBadgePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  verifiedBadgeText: {
    fontSize: 12,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
    gap: 16,
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
  },
  // Incomplete Banner
  incompleteBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 14,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  incompleteBannerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  incompleteBannerTitle: {
    fontSize: 13,
  },
  incompleteBannerSubtitle: {
    fontSize: 11,
    marginTop: 2,
  },
  // Master Profile Card
  heroCard: {
    borderRadius: radius.xxl,
    borderWidth: 1,
    overflow: "hidden",
  },
  heroTopSection: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 14,
    gap: 14,
  },
  avatarOuterRing: {
    width: 66,
    height: 66,
    borderRadius: radius.pill,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
    borderRadius: radius.pill,
  },
  initialsText: {
    fontSize: 22,
    letterSpacing: -0.5,
  },
  cameraBadge: {
    position: "absolute",
    bottom: -2,
    right: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  heroIdentity: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  heroName: {
    fontSize: 18,
    letterSpacing: -0.3,
  },
  heroEmail: {
    fontSize: 12,
  },
  heroEditPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  heroEditPillText: {
    fontSize: 11.5,
  },
  // Academic Panel
  academicPanel: {
    marginHorizontal: 16,
    marginBottom: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  academicIconBox: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  academicTextBox: {
    flex: 1,
    gap: 2,
  },
  academicDepartment: {
    fontSize: 13,
  },
  academicMatric: {
    fontSize: 11.5,
  },
  // Integrated Stats Strip
  integratedStatsStrip: {
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 6,
  },
  integratedStatItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  statCountRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  statNumber: {
    fontSize: 15,
    letterSpacing: -0.3,
  },
  statCaption: {
    fontSize: 11,
  },
  statDivider: {
    width: 1,
    height: 22,
  },
  // Guest Experience Card
  guestCard: {
    borderRadius: radius.xxl,
    borderWidth: 1,
    padding: 24,
    alignItems: "center",
    gap: 10,
  },
  guestIconCircle: {
    width: 68,
    height: 68,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  guestTitle: {
    fontSize: 22,
    letterSpacing: -0.5,
    textAlign: "center",
  },
  guestDescription: {
    fontSize: 13,
    textAlign: "center",
    lineHeight: 19,
    maxWidth: 300,
  },
  guestCtaContainer: {
    width: "100%",
    marginTop: 8,
    marginBottom: 6,
  },
  guestFeaturesList: {
    gap: 8,
    width: "100%",
    paddingTop: 8,
  },
  guestFeatureRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  guestFeatureText: {
    fontSize: 12,
  },
  // Grouped Menu Cards
  groupContainer: {
    gap: 8,
  },
  groupKicker: {
    fontSize: 11,
    letterSpacing: 0.8,
    paddingHorizontal: 4,
  },
  groupCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    overflow: "hidden",
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 14,
  },
  menuIconBox: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  menuItemContent: {
    flex: 1,
  },
  menuItemTitle: {
    fontSize: 14,
    letterSpacing: -0.1,
  },
  menuItemSubtitle: {
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  menuDivider: {
    height: 1,
    marginLeft: 68,
  },
  // Landlord Portal Highlight Card
  landlordPortalCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  landlordTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  landlordBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  landlordBadgeText: {
    fontSize: 9,
    letterSpacing: 0.5,
  },
  // Sign Out Button
  signOutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: radius.lg,
    borderWidth: 1,
    marginTop: 4,
  },
  signOutText: {
    fontSize: 14,
  },
  // Footer
  footerBrand: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    gap: 4,
  },
  footerShieldRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  footerBrandText: {
    fontSize: 12,
  },
  footerVersionText: {
    fontSize: 10,
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  modalCard: {
    width: "100%",
    maxWidth: 360,
    borderRadius: radius.xxl,
    borderWidth: 1,
    padding: 24,
    alignItems: "center",
    gap: 14,
    ...shadows.float,
  },
  modalIconBox: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  modalTitle: {
    fontSize: 20,
    textAlign: "center",
    letterSpacing: -0.4,
  },
  modalDescription: {
    fontSize: 13,
    textAlign: "center",
    lineHeight: 19,
  },
  modalGuaranteesList: {
    width: "100%",
    gap: 10,
    marginVertical: 6,
  },
  modalGuaranteeItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  modalGuaranteeText: {
    fontSize: 12,
    flex: 1,
    lineHeight: 17,
  },
});
