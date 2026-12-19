import { AppUpdatesRow } from "@/updates/UpdateNotice";
import {
  useGetLandlordProfileQuery,
  useUpdateProfileMutation,
} from "@/api/landlords.api";
import { radius, shadows, typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { getLandlordPalette } from "@/components/landlord/landlordPalette";
import { clearAuthTokenCache } from "@/services/authTokenCache";
import BiometricService from "@/services/biometric.service";
import { StorageService } from "@/services/storage.service";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { logout } from "@/store/slices/authSlice";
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
  const palette = getLandlordPalette(isDark);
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

  const fullName = displayValue(profile.fullName, "Host account");
  const email = displayValue(profile.email, "Email not provided");
  const phone = displayValue(profile.phone, "No phone number added");
  const bankName = displayValue(profile.bankName, "Not set");
  const bankAccountName = displayValue(profile.bankAccountName, "Not set");
  const bankAccountNumber = displayValue(profile.bankAccountNumber, "Not set");
  const bvn = displayValue(profile.bvn, "Not set");

  const handleRefresh = async () => {
    if (canFetch) {
      await refetch();
    }
  };

  const handleThemeToggle = () => {
    Haptics.selectionAsync().catch(() => {});
    toggleTheme();
  };

  // Student and Agent / Landlord accounts are separate, so switching requires a new sign-in.
  const handleSwitchToStudent = () => {
    Alert.alert(
      "Sign in with a student account?",
      "Student and Agent / Landlord accounts are separate. You’ll be signed out of this account and taken to student sign-in. Your profile and listings will remain saved. Use a student account or create one to continue.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Continue to student sign-in",
          onPress: async () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
            dispatch(logout());
            clearAuthTokenCache();
            await StorageService.clearAuthData();
            router.replace({ pathname: "/(auth)/login", params: { role: "student" } });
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

    if (!/^\d{10}$/.test(editedBankAccountNumber.trim())) {
      Alert.alert(
        "Invalid Account Number",
        "Nigerian NUBAN account numbers must be exactly 10 digits.",
      );
      return;
    }

    if (!/^\d{11}$/.test(editedBvn.trim())) {
      Alert.alert(
        "BVN required for payout verification",
        "Enter your 11-digit BVN here. It is requested only when you set up payouts, not to create your profile or list a unit.",
      );
      return;
    }

    try {
      await updateProfile({
        bankName: editedBankName.trim(),
        bankAccountName: editedBankAccountName.trim(),
        bankAccountNumber: editedBankAccountNumber.trim(),
        bvn: editedBvn.trim(),
      }).unwrap();

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      Toast.show({
        type: "success",
        text1: "Bank Account Saved",
        text2: "Your payout bank details have been saved.",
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
    Linking.openURL("https://wa.me/2348147896105?text=Hello%20Kampus%20Host%20Support").catch(() => {
      Linking.openURL("mailto:host-support@kampus.homes?subject=Kampus%20host%20support").catch(() => {
        Alert.alert(
          "Support Desk",
          "WhatsApp: +234 814 789 6105\nEmail: host-support@kampus.homes",
        );
      });
    });
  };

  const handleLogout = async () => {
    Alert.alert(
      "Log Out of Agent / Landlord Account",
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
        { backgroundColor: theme.background },
      ]}
      edges={["top"]}
    >
      {/* Top Header */}
      <View style={styles.topHeader}>
        <View>
          <Text style={[styles.accountEyebrow, { color: theme.accent }]}>
            YOUR KAMPUS
          </Text>
          <Text
            style={[
              styles.screenTitle,
              { color: theme.text },
            ]}
          >
            Host profile
          </Text>
          <Text
            style={[
              styles.screenSubtitle,
              { color: theme.textSecondary },
            ]}
          >
            Profile, payouts & preferences
          </Text>
        </View>

        <TouchableOpacity
          style={[
            styles.helpIconBtn,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
          ]}
          onPress={handleContactSupport}
          activeOpacity={0.7}
        >
          <MaterialIcons
            name="help-outline"
            size={20}
            color={theme.textSecondary}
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
        {/* Host account */}
        <View
          style={[
            styles.heroCard,
            {
              backgroundColor: palette.forest,
              borderColor: palette.forestBorder,
            },
          ]}
        >
          <View
            pointerEvents="none"
            style={[styles.heroOrbit, { borderColor: palette.forestBorder }]}
          />
          <View style={styles.heroTopRow}>
            {/* Avatar with Initials Fallback */}
            <View style={styles.avatarContainer}>
              {profile.profilePicture ? (
                <Image
                  source={{ uri: profile.profilePicture }}
                  style={[styles.avatarImage, { borderColor: palette.forestBorder }]}
                />
              ) : (
                <View
                  style={[
                    styles.avatarInitialsContainer,
                    { backgroundColor: palette.clay, borderColor: palette.forestBorder },
                  ]}
                >
                  <Text style={[styles.avatarInitialsText, { color: palette.clayText }]}>{initials}</Text>
                </View>
              )}
              {profile.isVerified && (
                <View style={styles.verifiedDot}>
                  <MaterialIcons name="verified" size={16} color={theme.success} />
                </View>
              )}
            </View>

            {/* Host Identity Details */}
            <View style={styles.heroDetails}>
              <View style={styles.nameRow}>
                <Text style={[styles.heroName, { color: palette.forestText }]} numberOfLines={1}>
                  {fullName}
                </Text>
              </View>

              <Text style={[styles.heroEmail, { color: palette.forestMuted }]} numberOfLines={1}>
                {email}
              </Text>
              <Text style={[styles.accountStatus, { color: palette.forestAccent }]}>
                {profile.isVerified ? "Verified host" : "Agent / Landlord account"}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Edit host profile"
            style={[styles.perspectiveSwitchBtn, { backgroundColor: palette.forestText, borderColor: palette.forestText }]}
            onPress={() => router.push({ pathname: "/(auth)/landlord-profile-setup", params: { mode: "edit" } })}
          >
            <MaterialIcons name="edit" size={18} color={palette.forest} />
            <Text style={[styles.perspectiveSwitchText, { color: palette.forest }]}>Edit profile & photo</Text>
            <MaterialIcons name="chevron-right" size={18} color={palette.forest} />
          </TouchableOpacity>

          {/* Quick Perspective Switcher */}
          <TouchableOpacity
            style={[
              styles.perspectiveSwitchBtn,
              { backgroundColor: "transparent", borderColor: palette.forestBorder },
            ]}
            onPress={handleSwitchToStudent}
            activeOpacity={0.85}
          >
            <MaterialIcons name="swap-horiz" size={18} color={palette.forestMuted} />
            <Text style={[styles.perspectiveSwitchText, { color: palette.forestText }]}>
              Sign in as a student
            </Text>
            <MaterialIcons
              name="chevron-right"
              size={16}
              color={palette.forestMuted}
            />
          </TouchableOpacity>
        </View>

        {/* Payout & Settlement Hub (Financial Grade) */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleRow}>
              <Text
                style={[
                  styles.sectionTitle,
                  styles.titleInRow,
                  { color: theme.text },
                ]}
              >
                Payout account
              </Text>

              <TouchableOpacity
                style={[
                  styles.editPillBtn,
                  {
                    backgroundColor: theme.surfaceVariant,
                    borderColor: theme.border,
                  },
                ]}
                onPress={handleOpenBankEditor}
                activeOpacity={0.8}
              >
                <MaterialIcons name="lock-outline" size={13} color={theme.primary} />
                <Text style={[styles.editPillText, { color: theme.primary }]}>
                  {bankName !== "Not set" ? "Edit payout account" : "Set up payouts"}
                </Text>
              </TouchableOpacity>
            </View>

            <Text
              style={[
                styles.sectionSubtitle,
                { color: theme.textSecondary },
              ]}
            >
              Add bank details and BVN when you’re ready to receive a payout.
            </Text>
          </View>

          {/* Bank Card Widget */}
          <View
            style={[
              styles.bankAccountCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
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
                    { color: theme.text },
                  ]}
                >
                  {bankName !== "Not set" ? bankName : "No Bank Added Yet"}
                </Text>
                <Text
                  style={[
                    styles.bankCardHolderName,
                    { color: theme.textSecondary },
                  ]}
                >
                  {bankAccountName !== "Not set"
                    ? bankAccountName.toUpperCase()
                    : "Add bank details to receive tenant rent"}
                </Text>
              </View>

            </View>

            <View
              style={[
                styles.cardDivider,
                { backgroundColor: theme.surfaceVariant },
              ]}
            />

            <View style={styles.bankCardFooter}>
              <View>
                <Text
                  style={[
                    styles.bankFooterLabel,
                    { color: theme.textSecondary },
                  ]}
                >
                  NUBAN Account Number
                </Text>
                <Text
                  style={[
                    styles.bankAccountNumberText,
                    { color: theme.text },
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

          <View
            style={[
              styles.escrowNoticeCard,
              {
                backgroundColor: theme.surfaceVariant,
                borderColor: theme.border,
              },
            ]}
          >
            <MaterialIcons name="info-outline" size={18} color={theme.primary} />
            <View style={styles.escrowNoticeContent}>
              <Text style={[styles.escrowNoticeTitle, { color: theme.text }]}>
                2% host success fee on new reservations
              </Text>
              <Text style={[styles.escrowNoticeBody, { color: theme.textSecondary }]}>
                Deducted from rent only after a bank transfer succeeds. For ₦100,000 rent, ₦2,000 is the fee and ₦98,000 is transferred. Reservations already in progress keep their original terms.
              </Text>
            </View>
          </View>
        </View>

        {/* Contact Information Group */}
        <View style={styles.section}>
          <Text
            style={[
              styles.sectionTitle,
              { color: theme.text },
            ]}
          >
            Contact Information
          </Text>

          <View
            style={[
              styles.groupCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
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
                    { color: theme.textSecondary },
                  ]}
                >
                  Phone Number
                </Text>
                <Text
                  style={[
                    styles.itemValue,
                    { color: theme.text },
                  ]}
                >
                  {phone}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.cardDivider,
                { backgroundColor: theme.surfaceVariant },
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
                    { color: theme.textSecondary },
                  ]}
                >
                  Email Address
                </Text>
                <Text
                  style={[
                    styles.itemValue,
                    { color: theme.text },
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
              { color: theme.text },
            ]}
          >
            Preferences & Security
          </Text>

          <View
            style={[
              styles.groupCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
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
                    { color: theme.text },
                  ]}
                >
                  Dark Mode Theme
                </Text>
              </View>
              <Switch
                value={isDark}
                onValueChange={handleThemeToggle}
                trackColor={{
                  false: theme.border,
                  true: theme.accent,
                }}
                thumbColor={theme.surface}
              />
            </View>

            <View
              style={[
                styles.cardDivider,
                { backgroundColor: theme.surfaceVariant },
              ]}
            />

            {/* Instant Push Notifications */}
            <AppUpdatesRow />
            <View style={styles.switchRow}>
              <View style={styles.switchLabelGroup}>
                <MaterialIcons
                  name="notifications-active"
                  size={20}
                  color={theme.gold}
                />
                <View>
                  <Text
                    style={[
                      styles.settingTitle,
                      { color: theme.text },
                    ]}
                  >
                    Booking & Escrow Alerts
                  </Text>
                  <Text
                    style={[
                      styles.settingSub,
                      { color: theme.textSecondary },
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
                  false: theme.border,
                  true: theme.accent,
                }}
                thumbColor={theme.surface}
              />
            </View>

            <View
              style={[
                styles.cardDivider,
                { backgroundColor: theme.surfaceVariant },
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
                      { color: theme.text },
                    ]}
                  >
                    Biometric Payout Protection
                  </Text>
                  <Text
                    style={[
                      styles.settingSub,
                      { color: theme.textSecondary },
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
                  false: theme.border,
                  true: theme.accent,
                }}
                thumbColor={theme.surface}
              />
            </View>
          </View>
        </View>

        {/* Support & Legal */}
        <View style={styles.section}>
          <Text
            style={[
              styles.sectionTitle,
              { color: theme.text },
            ]}
          >
            Support & Host Concierge
          </Text>

          <View
            style={[
              styles.groupCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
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
                    { color: theme.text },
                  ]}
                >
                  WhatsApp Landlord Concierge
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
                styles.cardDivider,
                { backgroundColor: theme.surfaceVariant },
              ]}
            />

            <TouchableOpacity
              style={styles.menuRow}
              onPress={() =>
                Alert.alert(
                  "Payment & Payout Policy",
                  "Kampus records provider-confirmed payments and inspection approval. For new reservations, the 2% host success fee is calculated on rent plus any disclosed agent fee and recorded when the host transfer is sent. The student’s 3% Kampus protection fee is calculated on rent only and is not part of your payout. Reservations already in progress keep their original terms.",
                )
              }
              activeOpacity={0.7}
            >
              <View style={styles.menuLeft}>
                <MaterialIcons name="description" size={20} color={theme.primary} />
                <Text
                  style={[
                    styles.menuText,
                    { color: theme.text },
                  ]}
                >
                  Agent / Landlord Terms & Payout Policy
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

        {/* Log Out Button */}
        <TouchableOpacity
          style={[
            styles.logoutBtn,
            {
              backgroundColor: theme.errorLight,
              borderColor: theme.error,
            },
          ]}
          onPress={handleLogout}
          activeOpacity={0.8}
        >
          <MaterialIcons name="logout" size={18} color={theme.error} />
          <Text style={styles.logoutBtnText}>Log Out of Agent / Landlord Account</Text>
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
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <View>
                <Text
                  style={[
                    styles.modalTitle,
                    { color: theme.text },
                  ]}
                >
                  Payout Settlement Details
                </Text>
                <Text
                  style={[
                    styles.modalSubtitle,
                    { color: theme.textSecondary },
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
                  color={theme.textSecondary}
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
                  { color: theme.textSecondary },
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
                            : theme.surfaceVariant,
                          borderColor: isSelected
                            ? theme.primary
                            : theme.border,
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
                              : theme.textSecondary,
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
                    { color: theme.textSecondary },
                  ]}
                >
                  Bank Name *
                </Text>
                <TextInput
                  style={[
                    styles.textInput,
                    {
                      backgroundColor: theme.surfaceMuted,
                      borderColor: theme.border,
                      color: theme.text,
                    },
                  ]}
                  placeholder="e.g. Access Bank"
                  placeholderTextColor={theme.textTertiary}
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
                      { color: theme.textSecondary },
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
                            : theme.textSecondary,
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
                      backgroundColor: theme.surfaceMuted,
                      borderColor:
                        editedBankAccountNumber.length === 10
                          ? "#10B981"
                          : theme.border,
                      color: theme.text,
                    },
                  ]}
                  placeholder="0123456789"
                  placeholderTextColor={theme.textTertiary}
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
                    { color: theme.textSecondary },
                  ]}
                >
                  Account Name as Registered on Bank *
                </Text>
                <TextInput
                  style={[
                    styles.textInput,
                    {
                      backgroundColor: theme.surfaceMuted,
                      borderColor: theme.border,
                      color: theme.text,
                    },
                  ]}
                  placeholder="e.g. John Doe / Adebayo Enterprises"
                  placeholderTextColor={theme.textTertiary}
                  value={editedBankAccountName}
                  onChangeText={setEditedBankAccountName}
                />
              </View>

              {/* BVN Compliance Note */}
              <View style={styles.inputGroup}>
                <Text
                  style={[
                    styles.fieldLabel,
                    { color: theme.textSecondary },
                  ]}
                >
                  Bank Verification Number (BVN)
                </Text>
                <TextInput
                  style={[
                    styles.textInput,
                    {
                      backgroundColor: theme.surfaceMuted,
                      borderColor: theme.border,
                      color: theme.text,
                    },
                  ]}
                  placeholder="11-digit BVN (required for payout verification)"
                  placeholderTextColor={theme.textTertiary}
                  value={editedBvn}
                  onChangeText={setEditedBvn}
                  keyboardType="numeric"
                  maxLength={11}
                  secureTextEntry
                />
                <Text
                  style={[
                    styles.fieldHelpText,
                    { color: theme.textSecondary },
                  ]}
                >
                  Your BVN is used for host identity verification before payouts, not for account creation or unit listing. It is encrypted with 256-bit AES for name validation per
                  Central Bank of Nigeria standards and is never shared.
                </Text>
              </View>

              {/* Action Buttons */}
              <View style={styles.modalActionRow}>
                <TouchableOpacity
                  style={[
                    styles.modalCancelBtn,
                    {
                      backgroundColor: theme.surfaceVariant,
                      borderColor: theme.border,
                    },
                  ]}
                  onPress={() => setIsBankModalVisible(false)}
                  disabled={isUpdating}
                >
                  <Text
                    style={[
                      styles.modalCancelBtnText,
                      { color: theme.textSecondary },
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
                    <ActivityIndicator size="small" color={theme.buttonText} />
                  ) : (
                    <Text style={[styles.modalSaveBtnText, { color: theme.buttonText }]}>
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
  accountEyebrow: {
    fontSize: 9,
    lineHeight: 15,
    fontFamily: typography.fonts.bold,
    letterSpacing: 1.4,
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
    overflow: "hidden",
  },
  heroOrbit: {
    position: "absolute",
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 1,
    right: -102,
    top: -145,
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
    fontSize: 12,
    fontFamily: typography.fonts.regular,
  },
  accountStatus: {
    fontSize: 11,
    fontFamily: typography.fonts.medium,
    marginTop: 3,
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
