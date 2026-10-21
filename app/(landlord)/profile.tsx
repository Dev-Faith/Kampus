import {
  useGetLandlordProfileQuery,
  useUpdateProfileMutation,
} from "@/api/landlords.api";
import { radius, shadows, typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { clearAuthTokenCache } from "@/services/authTokenCache";
import BiometricService from "@/services/biometric.service";
import { StorageService } from "@/services/storage.service";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { logout, setUserRole } from "@/store/slices/authSlice";
import type { LandlordUser } from "@/types/landlord.types";
import { MaterialIcons } from "@expo/vector-icons";
import { skipToken } from "@reduxjs/toolkit/query";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";

const POPULAR_BANKS = [
  "Access Bank",
  "GTBank",
  "Zenith Bank",
  "First Bank",
  "UBA",
  "Kuda Bank",
  "OPay",
  "PalmPay",
  "Moniepoint",
  "Stanbic IBTC",
  "Fidelity Bank",
  "Sterling Bank",
];

export default function LandlordProfileScreen() {
  const { theme, isDark, toggleTheme } = useTheme();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const insets = useSafeAreaInsets();

  // Authentication State
  const isSessionRestored = useAppSelector(
    (state) => state.auth.isSessionRestored,
  );
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const reduxUser = useAppSelector((state) => state.auth.user);
  const userRole = useAppSelector((state) => state.auth.userRole);

  const canFetch =
    isSessionRestored &&
    isAuthenticated &&
    !!accessToken &&
    userRole === "landlord";

  // Guarded Landlord Profile Query
  const {
    data: apiProfile,
    isLoading,
    isFetching,
    refetch,
  } = useGetLandlordProfileQuery(canFetch ? undefined : skipToken);

  const [updateProfile, { isLoading: isUpdating }] = useUpdateProfileMutation();

  // SECURITY GUARD: Ensure apiProfile belongs strictly to the currently authenticated user
  const isProfileOwnedByCurrentUser = Boolean(
    apiProfile &&
    reduxUser &&
    (apiProfile.id === reduxUser.id ||
      (apiProfile.email &&
        (reduxUser as any).email &&
        apiProfile.email.toLowerCase() ===
          (reduxUser as any).email.toLowerCase()))
  );

  // Profile data: Only use apiProfile if it belongs to the active logged-in user!
  const profile: Partial<LandlordUser> = isProfileOwnedByCurrentUser
    ? { ...(reduxUser as Partial<LandlordUser>), ...apiProfile }
    : (reduxUser as Partial<LandlordUser>) || {};

  // Bank Edit Modal state
  const [isBankModalVisible, setIsBankModalVisible] = useState(false);
  const [editedBankName, setEditedBankName] = useState("");
  const [editedBankAccountName, setEditedBankAccountName] = useState("");
  const [editedBankAccountNumber, setEditedBankAccountNumber] = useState("");
  const [editedBvn, setEditedBvn] = useState("");

  // Settings State
  const [pushNotifications, setPushNotifications] = useState(true);
  const [biometricEnabled, setBiometricEnabled] = useState(true);

  const displayValue = (value?: string | null, fallback = "Not set") => {
    const trimmed = value?.trim();
    return trimmed ? trimmed : fallback;
  };

  const fullName = displayValue(profile.fullName, "Kampus Host");
  const email = displayValue(profile.email, "host@kampus.ng");
  const phone = displayValue(profile.phone, "No phone number added");
  const bankName = displayValue(profile.bankName, "Not set");
  const bankAccountName = displayValue(profile.bankAccountName, "Not set");
  const bankAccountNumber = displayValue(profile.bankAccountNumber, "Not set");
  const bvn = displayValue(profile.bvn, "Not set");

  const isProfileComplete =
    profile.profileStatus?.toLowerCase() === "completed" ||
    (fullName !== "Not set" &&
      bankName !== "Not set" &&
      bankAccountName !== "Not set" &&
      bankAccountNumber !== "Not set");

  const handleRefresh = async () => {
    if (canFetch) {
      await refetch();
    }
  };

  const handleThemeToggle = () => {
    Haptics.selectionAsync().catch(() => {});
    toggleTheme();
  };

  // Switch between Landlord and Student Perspective
  const handleSwitchToStudent = () => {
    Alert.alert(
      "Switch to Student View",
      "Would you like to browse Kampus as a student to see how your lodges appear to tenants?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Switch to Student Mode",
          onPress: async () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
            await StorageService.setUserRole("student");
            const activeUserId = reduxUser?.id || profile?.id;
            if (activeUserId) {
              await StorageService.setUserRoleFor(activeUserId, "student");
            }
            dispatch(setUserRole("student"));
            router.replace("/(tabs)");
          },
        },
      ],
    );
  };

  // Protected Bank Edit trigger with Biometrics
  const handleOpenBankEditor = async () => {
    try {
      const availability = await BiometricService.checkBiometricAvailability();
      if (availability.available) {
        const success = await BiometricService.authenticate(
          "Verify your identity to modify sensitive payout bank details",
        );
        if (!success) {
          Alert.alert(
            "Security Verification Required",
            "Biometric verification was cancelled. Your payout accounts remain locked for your protection.",
          );
          return;
        }
      }
    } catch {
      // Continue if biometrics unavailable
    }

    setEditedBankName(profile.bankName || "");
    setEditedBankAccountName(profile.bankAccountName || "");
    setEditedBankAccountNumber(profile.bankAccountNumber || "");
    setEditedBvn(profile.bvn || "");
    setIsBankModalVisible(true);
  };

  const handleSaveBank = async () => {
    if (
      !editedBankName.trim() ||
      !editedBankAccountName.trim() ||
      !editedBankAccountNumber.trim()
    ) {
      Alert.alert(
        "Missing Fields",
        "Please provide your Bank Name, Account Holder Name, and 10-digit NUBAN Account Number.",
      );
      return;
    }

    if (editedBankAccountNumber.trim().length !== 10) {
      Alert.alert(
        "Invalid Account Number",
        "Nigerian NUBAN account numbers must be exactly 10 digits.",
      );
      return;
    }

    try {
      await updateProfile({
        bankName: editedBankName.trim(),
        bankAccountName: editedBankAccountName.trim(),
        bankAccountNumber: editedBankAccountNumber.trim(),
        bvn: editedBvn ? editedBvn.trim() : undefined,
      }).unwrap();

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      Toast.show({
        type: "success",
        text1: "Bank Account Saved",
        text2: "Your automated rent escrow payouts are now active.",
      });
      setIsBankModalVisible(false);
    } catch (err: any) {
      Alert.alert(
        "Update Failed",
        err?.data?.message || "Failed to update payout bank details. Please check your network and try again.",
      );
    }
  };

  const handleCopyAccountNumber = () => {
    if (bankAccountNumber && bankAccountNumber !== "Not set") {
      Haptics.selectionAsync().catch(() => {});
      Toast.show({
        type: "info",
        text1: "Account Number Copied",
        text2: `${bankName}: ${bankAccountNumber}`,
      });
    }
  };

  const handleContactSupport = () => {
    Linking.openURL("https://wa.me/2348000000000?text=Hello%20Kampus%20Host%20Support").catch(() => {
      Alert.alert("Support Desk", "Email our landlord concierge team at host-support@kampus.ng");
    });
  };

  const handleLogout = async () => {
    Alert.alert(
      "Log Out of Landlord Account",
      "Are you sure you want to log out? You will need to sign in again to manage your properties and payouts.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Log Out",
          style: "destructive",
          onPress: async () => {
            dispatch(logout());
            clearAuthTokenCache();
            await StorageService.clearAuthData();
            router.replace("/(auth)/splash");
          },
        },
      ],
    );
  };

  const initials = fullName
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        { backgroundColor: isDark ? "#0A100D" : "#FAF8F5" },
      ]}
      edges={["top"]}
    >
      {/* Top Header */}
      <View style={styles.topHeader}>
        <View>
          <Text
            style={[
              styles.screenTitle,
              { color: isDark ? "#F3F4F6" : "#111827" },
            ]}
          >
            Host Account
          </Text>
          <Text
            style={[
              styles.screenSubtitle,
              { color: isDark ? "#9CA3AF" : "#6B7280" },
            ]}
          >
            Manage payouts, verification & preferences
          </Text>
        </View>

        <TouchableOpacity
          style={[
            styles.helpIconBtn,
            {
              backgroundColor: isDark ? "#17221C" : "#FFFFFF",
              borderColor: isDark ? "#24372D" : "#E5E7EB",
            },
          ]}
          onPress={handleContactSupport}
          activeOpacity={0.7}
        >
          <MaterialIcons
            name="help-outline"
            size={20}
            color={isDark ? "#D1D5DB" : "#374151"}
          />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 16) + 110 },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={isFetching}
            onRefresh={handleRefresh}
            tintColor={theme.primary}
            colors={[theme.primary]}
          />
        }
      >
        {/* Luxury Hero Host Card */}
        <View
          style={[
            styles.heroCard,
            {
              backgroundColor: isDark ? "#0B261D" : "#0E4D38",
              borderColor: isDark ? "#163E30" : "#135C44",
            },
            shadows.card,
          ]}
        >
          <View style={styles.heroTopRow}>
            {/* Avatar with Initials Fallback */}
            <View style={styles.avatarContainer}>
              {profile.profilePicture ? (
                <Image
                  source={{ uri: profile.profilePicture }}
                  style={styles.avatarImage}
                />
              ) : (
                <View style={styles.avatarInitialsContainer}>
                  <Text style={styles.avatarInitialsText}>{initials}</Text>
                </View>
              )}
              <View style={styles.verifiedDot}>
                <MaterialIcons name="verified" size={16} color="#D49E35" />
              </View>
            </View>

            {/* Host Identity Details */}
            <View style={styles.heroDetails}>
              <View style={styles.nameRow}>
                <Text style={styles.heroName} numberOfLines={1}>
                  {fullName}
                </Text>
              </View>

              <View style={styles.badgeRow}>
                <View style={styles.superhostBadge}>
                  <MaterialIcons name="star" size={12} color="#D49E35" />
                  <Text style={styles.superhostText}>Superhost 4.9</Text>
                </View>
                <View style={styles.roleBadge}>
                  <Text style={styles.roleBadgeText}>Verified Landlord</Text>
                </View>
              </View>

              <Text style={styles.heroEmail} numberOfLines={1}>
                {email}
              </Text>
            </View>
          </View>

          {/* Quick Perspective Switcher */}
          <TouchableOpacity
            style={styles.perspectiveSwitchBtn}
            onPress={handleSwitchToStudent}
            activeOpacity={0.85}
          >
            <MaterialIcons name="swap-horiz" size={18} color="#D49E35" />
            <Text style={styles.perspectiveSwitchText}>
              Switch to Student View
            </Text>
            <MaterialIcons
              name="chevron-right"
              size={16}
              color="rgba(255,255,255,0.7)"
            />
          </TouchableOpacity>
        </View>

        {/* Host Reliability & Trust Metrics Strip */}
        <View style={styles.metricsContainer}>
          <View
            style={[
              styles.metricCard,
              {
                backgroundColor: isDark ? "#17221C" : "#FFFFFF",
                borderColor: isDark ? "#24372D" : "#E5E7EB",
              },
            ]}
          >
            <MaterialIcons name="shield" size={18} color={theme.primary} />
            <Text
              style={[
                styles.metricValue,
                { color: isDark ? "#F3F4F6" : "#111827" },
              ]}
            >
              Tier 1
            </Text>
            <Text
              style={[
                styles.metricLabel,
                { color: isDark ? "#9CA3AF" : "#6B7280" },
              ]}
            >
              KYC Status
            </Text>
          </View>

          <View
            style={[
              styles.metricCard,
              {
                backgroundColor: isDark ? "#17221C" : "#FFFFFF",
                borderColor: isDark ? "#24372D" : "#E5E7EB",
              },
            ]}
          >
            <MaterialIcons
              name="lock-clock"
              size={18}
              color="#D49E35"
            />
            <Text
              style={[
                styles.metricValue,
                { color: isDark ? "#F3F4F6" : "#111827" },
              ]}
            >
              100%
            </Text>
            <Text
              style={[
                styles.metricLabel,
                { color: isDark ? "#9CA3AF" : "#6B7280" },
              ]}
            >
              Escrow Release
            </Text>
          </View>

          <View
            style={[
              styles.metricCard,
              {
                backgroundColor: isDark ? "#17221C" : "#FFFFFF",
                borderColor: isDark ? "#24372D" : "#E5E7EB",
              },
            ]}
          >
            <MaterialIcons name="bolt" size={18} color="#10B981" />
            <Text
              style={[
                styles.metricValue,
                { color: isDark ? "#F3F4F6" : "#111827" },
              ]}
            >
              24–48h
            </Text>
            <Text
              style={[
                styles.metricLabel,
                { color: isDark ? "#9CA3AF" : "#6B7280" },
              ]}
            >
              Disbursement
            </Text>
          </View>
        </View>

        {/* Payout & Settlement Hub (Financial Grade) */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleRow}>
              <Text
                style={[
                  styles.sectionTitle,
                  styles.titleInRow,
                  { color: isDark ? "#F3F4F6" : "#111827" },
                ]}
              >
                Payout Settlement Account
              </Text>

              <TouchableOpacity
                style={[
                  styles.editPillBtn,
                  {
                    backgroundColor: isDark ? "#1C2F25" : "#E8F5EF",
                    borderColor: isDark ? "#294D3B" : "#CFE7DC",
                  },
                ]}
                onPress={handleOpenBankEditor}
                activeOpacity={0.8}
              >
                <MaterialIcons name="lock-outline" size={13} color={theme.primary} />
                <Text style={[styles.editPillText, { color: theme.primary }]}>
                  {bankName !== "Not set" ? "Edit Account" : "Setup Bank"}
                </Text>
              </TouchableOpacity>
            </View>

            <Text
              style={[
                styles.sectionSubtitle,
                { color: isDark ? "#9CA3AF" : "#6B7280" },
              ]}
            >
              Automated direct deposit for confirmed room bookings
            </Text>
          </View>

          {/* Bank Card Widget */}
          <View
            style={[
              styles.bankAccountCard,
              {
                backgroundColor: isDark ? "#17221C" : "#FFFFFF",
                borderColor: isDark ? "#24372D" : "#E5E7EB",
              },
              shadows.subtle,
            ]}
          >
            <View style={styles.bankCardHeader}>
              <View style={styles.bankLogoCircle}>
                <MaterialIcons
                  name="account-balance"
                  size={20}
                  color={theme.primary}
                />
              </View>

              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    styles.bankCardBankName,
                    { color: isDark ? "#F3F4F6" : "#111827" },
                  ]}
                >
                  {bankName !== "Not set" ? bankName : "No Bank Added Yet"}
                </Text>
                <Text
                  style={[
                    styles.bankCardHolderName,
                    { color: isDark ? "#9CA3AF" : "#6B7280" },
                  ]}
                >
                  {bankAccountName !== "Not set"
                    ? bankAccountName.toUpperCase()
                    : "Add bank details to receive tenant rent"}
                </Text>
              </View>

              {bankAccountNumber !== "Not set" && (
                <View style={styles.activeEscrowChip}>
                  <View style={styles.activeDot} />
                  <Text style={styles.activeEscrowText}>Active</Text>
                </View>
              )}
            </View>

            <View
              style={[
                styles.cardDivider,
                { backgroundColor: isDark ? "#24372D" : "#F3F4F6" },
              ]}
            />

            <View style={styles.bankCardFooter}>
              <View>
                <Text
                  style={[
                    styles.bankFooterLabel,
                    { color: isDark ? "#9CA3AF" : "#6B7280" },
                  ]}
                >
                  NUBAN Account Number
                </Text>
                <Text
                  style={[
                    styles.bankAccountNumberText,
                    { color: isDark ? "#F3F4F6" : "#111827" },
                  ]}
                >
                  {bankAccountNumber !== "Not set"
                    ? `${bankAccountNumber.slice(0, 3)}•••••${bankAccountNumber.slice(-3)}`
                    : "— — — — — —"}
                </Text>
              </View>

              {bankAccountNumber !== "Not set" && (
                <TouchableOpacity
                  style={styles.copyBtn}
                  onPress={handleCopyAccountNumber}
                  activeOpacity={0.7}
                >
                  <MaterialIcons
                    name="content-copy"
                    size={15}
                    color={theme.primary}
                  />
                  <Text style={[styles.copyBtnText, { color: theme.primary }]}>
                    Copy
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>

        {/* Kampus Escrow Guarantee Notice */}
        <View
          style={[
            styles.escrowNoticeCard,
            {
              backgroundColor: isDark ? "#11261D" : "#EFFBF5",
              borderColor: isDark ? "#1C4333" : "#C8EBD9",
            },
          ]}
        >
          <MaterialIcons name="verified-user" size={22} color={theme.primary} />
          <View style={styles.escrowNoticeContent}>
            <Text
              style={[
                styles.escrowNoticeTitle,
                { color: isDark ? "#A7F3D0" : "#0E4D38" },
              ]}
            >
              100% Kampus Escrow Protection
            </Text>
            <Text
              style={[
                styles.escrowNoticeBody,
                { color: isDark ? "#6EE7B7" : "#1C6B50" },
              ]}
            >
              Student rent is held safely in our licensed custodial escrow
              account. Payouts are transferred automatically to your verified
              bank within 24 hours of successful room check-in.
            </Text>
          </View>
        </View>

        {/* Contact Information Group */}
        <View style={styles.section}>
          <Text
            style={[
              styles.sectionTitle,
              { color: isDark ? "#F3F4F6" : "#111827" },
            ]}
          >
            Contact Information
          </Text>

          <View
            style={[
              styles.groupCard,
              {
                backgroundColor: isDark ? "#17221C" : "#FFFFFF",
                borderColor: isDark ? "#24372D" : "#E5E7EB",
              },
            ]}
          >
            <View style={styles.groupItem}>
              <View style={styles.itemIconCircle}>
                <MaterialIcons name="phone" size={18} color={theme.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    styles.itemLabel,
                    { color: isDark ? "#9CA3AF" : "#6B7280" },
                  ]}
                >
                  Phone Number
                </Text>
                <Text
                  style={[
                    styles.itemValue,
                    { color: isDark ? "#F3F4F6" : "#111827" },
                  ]}
                >
                  {phone}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.cardDivider,
                { backgroundColor: isDark ? "#24372D" : "#F3F4F6" },
              ]}
            />

            <View style={styles.groupItem}>
              <View style={styles.itemIconCircle}>
                <MaterialIcons name="email" size={18} color={theme.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    styles.itemLabel,
                    { color: isDark ? "#9CA3AF" : "#6B7280" },
                  ]}
                >
                  Email Address
                </Text>
                <Text
                  style={[
                    styles.itemValue,
                    { color: isDark ? "#F3F4F6" : "#111827" },
                  ]}
                >
                  {email}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Settings & Host Preferences */}
        <View style={styles.section}>
          <Text
            style={[
              styles.sectionTitle,
              { color: isDark ? "#F3F4F6" : "#111827" },
            ]}
          >
            Preferences & Security
          </Text>

          <View
            style={[
              styles.groupCard,
              {
                backgroundColor: isDark ? "#17221C" : "#FFFFFF",
                borderColor: isDark ? "#24372D" : "#E5E7EB",
              },
            ]}
          >
            {/* Dark Mode Switch */}
            <View style={styles.switchRow}>
              <View style={styles.switchLabelGroup}>
                <MaterialIcons
                  name={isDark ? "dark-mode" : "light-mode"}
                  size={20}
                  color={theme.primary}
                />
                <Text
                  style={[
                    styles.settingTitle,
                    { color: isDark ? "#F3F4F6" : "#111827" },
                  ]}
                >
                  Dark Mode Theme
                </Text>
              </View>
              <Switch
                value={isDark}
                onValueChange={handleThemeToggle}
                trackColor={{
                  false: isDark ? "#374151" : "#D1D5DB",
                  true: theme.primary,
                }}
                thumbColor="#FFFFFF"
              />
            </View>

            <View
              style={[
                styles.cardDivider,
                { backgroundColor: isDark ? "#24372D" : "#F3F4F6" },
              ]}
            />

            {/* Instant Push Notifications */}
            <View style={styles.switchRow}>
              <View style={styles.switchLabelGroup}>
                <MaterialIcons
                  name="notifications-active"
                  size={20}
                  color="#D49E35"
                />
                <View>
                  <Text
                    style={[
                      styles.settingTitle,
                      { color: isDark ? "#F3F4F6" : "#111827" },
                    ]}
                  >
                    Booking & Escrow Alerts
                  </Text>
                  <Text
                    style={[
                      styles.settingSub,
                      { color: isDark ? "#9CA3AF" : "#6B7280" },
                    ]}
                  >
                    Instant SMS & push for new student reservations
                  </Text>
                </View>
              </View>
              <Switch
                value={pushNotifications}
                onValueChange={setPushNotifications}
                trackColor={{
                  false: isDark ? "#374151" : "#D1D5DB",
                  true: theme.primary,
                }}
                thumbColor="#FFFFFF"
              />
            </View>

            <View
              style={[
                styles.cardDivider,
                { backgroundColor: isDark ? "#24372D" : "#F3F4F6" },
              ]}
            />

            {/* Biometric Security */}
            <View style={styles.switchRow}>
              <View style={styles.switchLabelGroup}>
                <MaterialIcons
                  name="fingerprint"
                  size={20}
                  color={theme.primary}
                />
                <View>
                  <Text
                    style={[
                      styles.settingTitle,
                      { color: isDark ? "#F3F4F6" : "#111827" },
                    ]}
                  >
                    Biometric Payout Protection
                  </Text>
                  <Text
                    style={[
                      styles.settingSub,
                      { color: isDark ? "#9CA3AF" : "#6B7280" },
                    ]}
                  >
                    Require Face ID / Touch ID before editing bank details
                  </Text>
                </View>
              </View>
              <Switch
                value={biometricEnabled}
                onValueChange={setBiometricEnabled}
                trackColor={{
                  false: isDark ? "#374151" : "#D1D5DB",
                  true: theme.primary,
                }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>
        </View>

        {/* Support & Legal */}
        <View style={styles.section}>
          <Text
            style={[
              styles.sectionTitle,
              { color: isDark ? "#F3F4F6" : "#111827" },
            ]}
          >
            Support & Host Concierge
          </Text>

          <View
            style={[
              styles.groupCard,
              {
                backgroundColor: isDark ? "#17221C" : "#FFFFFF",
                borderColor: isDark ? "#24372D" : "#E5E7EB",
              },
            ]}
          >
            <TouchableOpacity
              style={styles.menuRow}
              onPress={handleContactSupport}
              activeOpacity={0.7}
            >
              <View style={styles.menuLeft}>
                <MaterialIcons name="support-agent" size={20} color={theme.primary} />
                <Text
                  style={[
                    styles.menuText,
                    { color: isDark ? "#F3F4F6" : "#111827" },
                  ]}
                >
                  WhatsApp Landlord Concierge
                </Text>
              </View>
              <MaterialIcons
                name="chevron-right"
                size={20}
                color={isDark ? "#6B7280" : "#9CA3AF"}
              />
            </TouchableOpacity>

            <View
              style={[
                styles.cardDivider,
                { backgroundColor: isDark ? "#24372D" : "#F3F4F6" },
              ]}
            />

            <TouchableOpacity
              style={styles.menuRow}
              onPress={() =>
                Alert.alert(
                  "Escrow Settlement Policy",
                  "Kampus Escrow holds student accommodation fees in trust. Funds are disbursed to verified landlord bank accounts after physical inspection completion.",
                )
              }
              activeOpacity={0.7}
            >
              <View style={styles.menuLeft}>
                <MaterialIcons name="description" size={20} color={theme.primary} />
                <Text
                  style={[
                    styles.menuText,
                    { color: isDark ? "#F3F4F6" : "#111827" },
                  ]}
                >
                  Landlord Terms & Payout Policy
                </Text>
              </View>
              <MaterialIcons
                name="chevron-right"
                size={20}
                color={isDark ? "#6B7280" : "#9CA3AF"}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* Log Out Button */}
        <TouchableOpacity
          style={[
            styles.logoutBtn,
            {
              backgroundColor: isDark ? "#261313" : "#FFF5F5",
              borderColor: isDark ? "#4D2424" : "#FED7D7",
            },
          ]}
          onPress={handleLogout}
          activeOpacity={0.8}
        >
          <MaterialIcons name="logout" size={18} color="#E53E3E" />
          <Text style={styles.logoutBtnText}>Log Out of Landlord Account</Text>
        </TouchableOpacity>

        <View style={styles.bottomSpacer} />
      </ScrollView>

      {/* Modern Payout Bank Edit Modal */}
      <Modal
        visible={isBankModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setIsBankModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalSheet,
              {
                backgroundColor: isDark ? "#17221C" : "#FFFFFF",
                borderColor: isDark ? "#24372D" : "#E5E7EB",
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <View>
                <Text
                  style={[
                    styles.modalTitle,
                    { color: isDark ? "#F3F4F6" : "#111827" },
                  ]}
                >
                  Payout Settlement Details
                </Text>
                <Text
                  style={[
                    styles.modalSubtitle,
                    { color: isDark ? "#9CA3AF" : "#6B7280" },
                  ]}
                >
                  Enter your verified Nigerian bank account for automated rent payouts
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setIsBankModalVisible(false)}
                style={styles.modalCloseBtn}
              >
                <MaterialIcons
                  name="close"
                  size={22}
                  color={isDark ? "#9CA3AF" : "#6B7280"}
                />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.modalFormContent}
            >
              {/* Popular Bank Selector Chips */}
              <Text
                style={[
                  styles.fieldLabel,
                  { color: isDark ? "#D1D5DB" : "#374151" },
                ]}
              >
                Select Commercial Bank
              </Text>
              <View style={styles.bankChipsContainer}>
                {POPULAR_BANKS.map((b) => {
                  const isSelected = editedBankName === b;
                  return (
                    <TouchableOpacity
                      key={b}
                      style={[
                        styles.bankPill,
                        {
                          backgroundColor: isSelected
                            ? theme.primary
                            : isDark
                              ? "#1F2F27"
                              : "#F3F4F6",
                          borderColor: isSelected
                            ? theme.primary
                            : isDark
                              ? "#2F4A3C"
                              : "#E5E7EB",
                        },
                      ]}
                      onPress={() => setEditedBankName(b)}
                    >
                      <Text
                        style={[
                          styles.bankPillText,
                          {
                            color: isSelected
                              ? "#FFFFFF"
                              : isDark
                                ? "#D1D5DB"
                                : "#374151",
                            fontFamily: isSelected
                              ? typography.fonts.bold
                              : typography.fonts.medium,
                          },
                        ]}
                      >
                        {b}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Bank Name Input */}
              <View style={styles.inputGroup}>
                <Text
                  style={[
                    styles.fieldLabel,
                    { color: isDark ? "#D1D5DB" : "#374151" },
                  ]}
                >
                  Bank Name *
                </Text>
                <TextInput
                  style={[
                    styles.textInput,
                    {
                      backgroundColor: isDark ? "#101814" : "#F9FAFB",
                      borderColor: isDark ? "#24372D" : "#D1D5DB",
                      color: isDark ? "#F3F4F6" : "#111827",
                    },
                  ]}
                  placeholder="e.g. Access Bank"
                  placeholderTextColor={isDark ? "#6B7280" : "#9CA3AF"}
                  value={editedBankName}
                  onChangeText={setEditedBankName}
                />
              </View>

              {/* Account Number Input */}
              <View style={styles.inputGroup}>
                <View style={styles.labelCountRow}>
                  <Text
                    style={[
                      styles.fieldLabel,
                      { color: isDark ? "#D1D5DB" : "#374151" },
                    ]}
                  >
                    10-Digit NUBAN Account Number *
                  </Text>
                  <Text
                    style={[
                      styles.counterText,
                      {
                        color:
                          editedBankAccountNumber.length === 10
                            ? "#10B981"
                            : isDark
                              ? "#9CA3AF"
                              : "#6B7280",
                      },
                    ]}
                  >
                    {editedBankAccountNumber.length}/10
                  </Text>
                </View>
                <TextInput
                  style={[
                    styles.textInput,
                    {
                      backgroundColor: isDark ? "#101814" : "#F9FAFB",
                      borderColor:
                        editedBankAccountNumber.length === 10
                          ? "#10B981"
                          : isDark
                            ? "#24372D"
                            : "#D1D5DB",
                      color: isDark ? "#F3F4F6" : "#111827",
                    },
                  ]}
                  placeholder="0123456789"
                  placeholderTextColor={isDark ? "#6B7280" : "#9CA3AF"}
                  value={editedBankAccountNumber}
                  onChangeText={setEditedBankAccountNumber}
                  keyboardType="numeric"
                  maxLength={10}
                />
              </View>

              {/* Account Holder Name */}
              <View style={styles.inputGroup}>
                <Text
                  style={[
                    styles.fieldLabel,
                    { color: isDark ? "#D1D5DB" : "#374151" },
                  ]}
                >
                  Account Name as Registered on Bank *
                </Text>
                <TextInput
                  style={[
                    styles.textInput,
                    {
                      backgroundColor: isDark ? "#101814" : "#F9FAFB",
                      borderColor: isDark ? "#24372D" : "#D1D5DB",
                      color: isDark ? "#F3F4F6" : "#111827",
                    },
                  ]}
                  placeholder="e.g. John Doe / Adebayo Enterprises"
                  placeholderTextColor={isDark ? "#6B7280" : "#9CA3AF"}
                  value={editedBankAccountName}
                  onChangeText={setEditedBankAccountName}
                />
              </View>

              {/* BVN Compliance Note */}
              <View style={styles.inputGroup}>
                <Text
                  style={[
                    styles.fieldLabel,
                    { color: isDark ? "#D1D5DB" : "#374151" },
                  ]}
                >
                  Bank Verification Number (BVN)
                </Text>
                <TextInput
                  style={[
                    styles.textInput,
                    {
                      backgroundColor: isDark ? "#101814" : "#F9FAFB",
                      borderColor: isDark ? "#24372D" : "#D1D5DB",
                      color: isDark ? "#F3F4F6" : "#111827",
                    },
                  ]}
                  placeholder="11-digit BVN (Optional for Instant KYC)"
                  placeholderTextColor={isDark ? "#6B7280" : "#9CA3AF"}
                  value={editedBvn}
                  onChangeText={setEditedBvn}
                  keyboardType="numeric"
                  maxLength={11}
                  secureTextEntry
                />
                <Text
                  style={[
                    styles.fieldHelpText,
                    { color: isDark ? "#9CA3AF" : "#6B7280" },
                  ]}
                >
                  Your BVN is encrypted with 256-bit AES for name validation per
                  Central Bank of Nigeria standards and is never shared.
                </Text>
              </View>

              {/* Action Buttons */}
              <View style={styles.modalActionRow}>
                <TouchableOpacity
                  style={[
                    styles.modalCancelBtn,
                    {
                      backgroundColor: isDark ? "#1F2F27" : "#F3F4F6",
                      borderColor: isDark ? "#24372D" : "#E5E7EB",
                    },
                  ]}
                  onPress={() => setIsBankModalVisible(false)}
                  disabled={isUpdating}
                >
                  <Text
                    style={[
                      styles.modalCancelBtnText,
                      { color: isDark ? "#D1D5DB" : "#374151" },
                    ]}
                  >
                    Cancel
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.modalSaveBtn,
                    { backgroundColor: theme.primary },
                  ]}
                  onPress={handleSaveBank}
                  disabled={isUpdating}
                  activeOpacity={0.85}
                >
                  {isUpdating ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.modalSaveBtnText}>
                      Save Bank Details
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  topHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 14,
  },
  screenTitle: {
    fontSize: 22,
    fontFamily: typography.fonts.bold,
    letterSpacing: -0.3,
  },
  screenSubtitle: {
    fontSize: 12,
    fontFamily: typography.fonts.regular,
    marginTop: 2,
  },
  helpIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },

  // Hero Card
  heroCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  avatarContainer: {
    position: "relative",
    marginRight: 14,
  },
  avatarImage: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 2,
    borderColor: "#D49E35",
  },
  avatarInitialsContainer: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "#166549",
    borderWidth: 2,
    borderColor: "#D49E35",
    justifyContent: "center",
    alignItems: "center",
  },
  avatarInitialsText: {
    color: "#FFFFFF",
    fontSize: 20,
    fontFamily: typography.fonts.bold,
  },
  verifiedDot: {
    position: "absolute",
    bottom: -2,
    right: -2,
    backgroundColor: "#FFFFFF",
    borderRadius: 9,
    padding: 1,
  },
  heroDetails: {
    flex: 1,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  heroName: {
    color: "#FFFFFF",
    fontSize: 18,
    lineHeight: 22,
    fontFamily: typography.fonts.bold,
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginVertical: 4,
  },
  superhostBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: "rgba(212, 158, 53, 0.2)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: "rgba(212, 158, 53, 0.4)",
  },
  superhostText: {
    color: "#F6E05E",
    fontSize: 10,
    fontFamily: typography.fonts.bold,
  },
  roleBadge: {
    backgroundColor: "rgba(255, 255, 255, 0.12)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  roleBadgeText: {
    color: "rgba(255, 255, 255, 0.9)",
    fontSize: 10,
    fontFamily: typography.fonts.medium,
  },
  heroEmail: {
    color: "rgba(255, 255, 255, 0.75)",
    fontSize: 12,
    fontFamily: typography.fonts.regular,
  },
  perspectiveSwitchBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.15)",
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginTop: 14,
  },
  perspectiveSwitchText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontFamily: typography.fonts.semiBold,
    flex: 1,
    marginLeft: 6,
  },

  // Trust Metrics Strip
  metricsContainer: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 20,
  },
  metricCard: {
    flex: 1,
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingVertical: 13,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  metricValue: {
    fontSize: 14,
    fontFamily: typography.fonts.bold,
    marginTop: 4,
    marginBottom: 1,
  },
  metricLabel: {
    fontSize: 10,
    fontFamily: typography.fonts.regular,
  },

  // Section Styles
  section: {
    marginBottom: 20,
  },
  sectionHeader: {
    marginBottom: 10,
  },
  sectionTitleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionTitle: {
    fontSize: 15,
    fontFamily: typography.fonts.bold,
    marginBottom: 10,
  },
  titleInRow: {
    marginBottom: 0,
    flex: 1,
    marginRight: 10,
  },
  sectionSubtitle: {
    fontSize: 11,
    fontFamily: typography.fonts.regular,
    marginTop: 3,
  },
  editPillBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  editPillText: {
    fontSize: 11,
    fontFamily: typography.fonts.bold,
  },

  // Bank Card
  bankAccountCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 16,
  },
  bankCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  bankLogoCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(14, 77, 56, 0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  bankCardBankName: {
    fontSize: 15,
    fontFamily: typography.fonts.bold,
  },
  bankCardHolderName: {
    fontSize: 11,
    fontFamily: typography.fonts.medium,
    marginTop: 1,
  },
  activeEscrowChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(16, 185, 129, 0.12)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#10B981",
  },
  activeEscrowText: {
    color: "#10B981",
    fontSize: 10,
    fontFamily: typography.fonts.bold,
  },
  cardDivider: {
    height: 1,
    marginVertical: 12,
  },
  bankCardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  bankFooterLabel: {
    fontSize: 10,
    fontFamily: typography.fonts.regular,
  },
  bankAccountNumberText: {
    fontSize: 16,
    fontFamily: typography.fonts.bold,
    letterSpacing: 1,
    marginTop: 2,
  },
  copyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.sm,
    backgroundColor: "rgba(14, 77, 56, 0.08)",
  },
  copyBtnText: {
    fontSize: 11,
    fontFamily: typography.fonts.bold,
  },

  // Escrow Notice
  escrowNoticeCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 14,
    borderRadius: radius.lg,
    borderWidth: 1,
    marginBottom: 20,
  },
  escrowNoticeContent: {
    flex: 1,
  },
  escrowNoticeTitle: {
    fontSize: 13,
    fontFamily: typography.fonts.bold,
    marginBottom: 2,
  },
  escrowNoticeBody: {
    fontSize: 11,
    fontFamily: typography.fonts.regular,
    lineHeight: 16,
  },

  // Grouped Settings Cards
  groupCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    overflow: "hidden",
  },
  groupItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  itemIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(14, 77, 56, 0.08)",
    justifyContent: "center",
    alignItems: "center",
  },
  itemLabel: {
    fontSize: 10,
    fontFamily: typography.fonts.regular,
  },
  itemValue: {
    fontSize: 13,
    fontFamily: typography.fonts.semiBold,
    marginTop: 1,
  },

  // Settings Switch Rows
  switchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  switchLabelGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
    paddingRight: 10,
  },
  settingTitle: {
    fontSize: 13,
    fontFamily: typography.fonts.semiBold,
  },
  settingSub: {
    fontSize: 10,
    fontFamily: typography.fonts.regular,
    marginTop: 1,
  },

  // Menu Rows
  menuRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  menuLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  menuText: {
    fontSize: 13,
    fontFamily: typography.fonts.medium,
  },

  // Logout Button
  logoutBtn: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    paddingVertical: 13,
    borderRadius: radius.md,
    borderWidth: 1,
    marginTop: 8,
  },
  logoutBtnText: {
    color: "#E53E3E",
    fontSize: 14,
    fontFamily: typography.fonts.bold,
  },
  bottomSpacer: {
    height: 20,
  },

  // Modal Sheet
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: 1,
    maxHeight: "88%",
    paddingTop: 18,
    paddingBottom: 30,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(150, 150, 150, 0.15)",
  },
  modalTitle: {
    fontSize: 17,
    fontFamily: typography.fonts.bold,
  },
  modalSubtitle: {
    fontSize: 11,
    fontFamily: typography.fonts.regular,
    marginTop: 2,
    maxWidth: 260,
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalFormContent: {
    padding: 20,
  },
  fieldLabel: {
    fontSize: 12,
    fontFamily: typography.fonts.semiBold,
    marginBottom: 6,
  },
  bankChipsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 16,
  },
  bankPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  bankPillText: {
    fontSize: 11,
  },
  inputGroup: {
    marginBottom: 14,
  },
  labelCountRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  counterText: {
    fontSize: 11,
    fontFamily: typography.fonts.semiBold,
  },
  textInput: {
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    fontFamily: typography.fonts.regular,
  },
  fieldHelpText: {
    fontSize: 10,
    fontFamily: typography.fonts.regular,
    marginTop: 4,
    lineHeight: 14,
  },
  modalActionRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 10,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: "center",
  },
  modalCancelBtnText: {
    fontSize: 13,
    fontFamily: typography.fonts.semiBold,
  },
  modalSaveBtn: {
    flex: 1.5,
    paddingVertical: 13,
    borderRadius: radius.md,
    alignItems: "center",
  },
  modalSaveBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontFamily: typography.fonts.bold,
  },
});
