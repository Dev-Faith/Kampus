import {
  useGetLandlordProfileQuery,
  useUpdateProfileMutation,
} from "@/api/landlords.api";
import { useTheme } from "@/contexts/ThemeContext";
import { StorageService } from "@/services/storage.service";
import { useAppDispatch } from "@/store/hooks";
import { logout } from "@/store/slices/authSlice";
import { MaterialIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function LandlordProfileScreen() {
  const { theme, isDark, setTheme } = useTheme();
  const router = useRouter();
  const dispatch = useAppDispatch();

  const { data: profile, isLoading, error } = useGetLandlordProfileQuery();
  const [updateProfile, { isLoading: isUpdating }] = useUpdateProfileMutation();

  const [isEditingBank, setIsEditingBank] = useState(false);
  const [editedBankName, setEditedBankName] = useState(profile?.bankName || "");
  const [editedBankAccountName, setEditedBankAccountName] = useState(
    profile?.bankAccountName || "",
  );
  const [editedBankAccountNumber, setEditedBankAccountNumber] = useState(
    profile?.bankAccountNumber || "",
  );
  const [editedBvn, setEditedBvn] = useState(profile?.bvn || "");

  const displayValue = (value?: string | null) => {
    const trimmed = value?.trim();
    return trimmed ? trimmed : "Yet to be filled";
  };

  const fullName = displayValue(profile?.fullName);
  const email = displayValue(profile?.email);
  const phone = displayValue(profile?.phone);
  const bankName = displayValue(profile?.bankName);
  const bankAccountName = displayValue(profile?.bankAccountName);
  const bankAccountNumber = displayValue(profile?.bankAccountNumber);
  const bvn = displayValue(profile?.bvn);
  const isProfileComplete =
    profile?.profileStatus?.toLowerCase() === "completed" ||
    (fullName !== "Yet to be filled" &&
      bankName !== "Yet to be filled" &&
      bankAccountName !== "Yet to be filled" &&
      bankAccountNumber !== "Yet to be filled");
  const dynamicStyles = {
    container: { backgroundColor: theme.background },
    headerText: { color: theme.text },
    subtitleText: { color: theme.textSecondary },
    card: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
    infoValue: { color: theme.text },
  };

  const handleLogout = async () => {
    Alert.alert("Logout", "Are you sure you want to logout?", [
      { text: "Cancel", onPress: () => {}, style: "cancel" },
      {
        text: "Logout",
        onPress: async () => {
          dispatch(logout());
          await StorageService.clearAuthData();
          router.replace("/(auth)/splash");
        },
        style: "destructive",
      },
    ]);
  };

  const getKycStatusColor = (status: string) => {
    switch (status) {
      case "approved":
        return "#4CAF50";
      case "rejected":
        return "#F44336";
      case "pending":
        return "#FF9800";
      default:
        return theme.textSecondary;
    }
  };

  const getKycStatusIcon = (status: string) => {
    switch (status) {
      case "approved":
        return "check-circle";
      case "rejected":
        return "cancel";
      case "pending":
        return "schedule";
      default:
        return "help";
    }
  };

  const handleEditBank = () => {
    setEditedBankName(profile?.bankName || "");
    setEditedBankAccountName(profile?.bankAccountName || "");
    setEditedBankAccountNumber(profile?.bankAccountNumber || "");
    setEditedBvn(profile?.bvn || "");
    setIsEditingBank(true);
  };

  const handleCancelEdit = () => {
    setIsEditingBank(false);
  };

  const handleSaveBank = async () => {
    if (
      !editedBankName.trim() ||
      !editedBankAccountName.trim() ||
      !editedBankAccountNumber.trim()
    ) {
      Alert.alert("Validation Error", "Please fill in all required fields");
      return;
    }

    try {
      await updateProfile({
        bankName: editedBankName,
        bankAccountName: editedBankAccountName,
        bankAccountNumber: editedBankAccountNumber,
        bvn: editedBvn || undefined,
      }).unwrap();

      Alert.alert("Success", "Bank details updated successfully");
      setIsEditingBank(false);
    } catch (error: any) {
      Alert.alert(
        "Error",
        error?.data?.message || "Failed to update bank details",
      );
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.container, dynamicStyles.container]}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (error || !profile) {
    console.error("[LandlordProfile] Error loading profile:", error);
    return (
      <SafeAreaView style={[styles.container, dynamicStyles.container]}>
        <View style={styles.centerContainer}>
          <Text style={[styles.sectionTitle, dynamicStyles.headerText]}>
            Unable to load profile
          </Text>
          <Text
            style={[
              styles.infoLabel,
              dynamicStyles.subtitleText,
              { marginTop: 16, textAlign: "center" },
            ]}
          >
            {(error as any)?.status === "FETCH_ERROR"
              ? "Please check your internet connection"
              : "Please try again later"}
          </Text>
          <TouchableOpacity
            style={[styles.settingItem, dynamicStyles.card, { marginTop: 24 }]}
            onPress={() => router.replace("/(landlord)/dashboard")}
            activeOpacity={0.7}
          >
            <Text
              style={{
                color: theme.primary,
                fontFamily: "Atkinson-Bold",
                textAlign: "center",
                flex: 1,
              }}
            >
              Go Back to Dashboard
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, dynamicStyles.container]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View
          style={[
            styles.profileStatusBanner,
            isProfileComplete
              ? styles.profileStatusBannerComplete
              : styles.profileStatusBannerIncomplete,
          ]}
        >
          <MaterialIcons
            name={isProfileComplete ? "check-circle" : "warning"}
            size={22}
            color={isProfileComplete ? "#4CAF50" : "#FF9800"}
          />
          <View style={styles.profileStatusText}>
            <Text style={[styles.profileStatusTitle, dynamicStyles.headerText]}>
              {isProfileComplete ? "Profile complete" : "Profile incomplete"}
            </Text>
            <Text
              style={[
                styles.profileStatusDescription,
                dynamicStyles.subtitleText,
              ]}
            >
              {isProfileComplete
                ? "All required landlord fields are filled."
                : "Missing required fields are shown as placeholders below."}
            </Text>
          </View>
        </View>

        {/* Profile Header */}
        <View style={[styles.profileHeader, dynamicStyles.card]}>
          <View style={styles.avatarContainer}>
            {profile?.profilePicture ? (
              <Image
                source={profile.profilePicture}
                style={styles.avatar}
                contentFit="cover"
              />
            ) : (
              <View style={[styles.avatar, { backgroundColor: theme.surface }]}>
                <MaterialIcons
                  name="person"
                  size={48}
                  color={theme.textSecondary}
                />
              </View>
            )}
            {profile?.isVerified && (
              <View style={styles.verifiedBadge}>
                <MaterialIcons name="verified" size={20} color="#fff" />
              </View>
            )}
          </View>
          <View style={styles.profileInfo}>
            <Text style={[styles.profileName, dynamicStyles.headerText]}>
              {fullName}
            </Text>
            <View style={styles.verificationRow}>
              <MaterialIcons
                name={profile?.isVerified ? "check-circle" : "circle"}
                size={14}
                color={profile?.isVerified ? "#4CAF50" : theme.textSecondary}
              />
              <Text
                style={[styles.verificationText, dynamicStyles.subtitleText]}
              >
                {profile?.isVerified ? "Verified" : "Not Verified"}
              </Text>
            </View>
            {profile?.rating && (
              <View style={styles.ratingRow}>
                <MaterialIcons name="star" size={14} color="#FFB800" />
                <Text style={[styles.ratingText, dynamicStyles.subtitleText]}>
                  {profile.rating} ({profile.reviewCount} reviews)
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Personal Information */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, dynamicStyles.headerText]}>
            Personal Information
          </Text>
          <View style={[styles.infoCard, dynamicStyles.card]}>
            <View style={styles.infoRow}>
              <View style={styles.infoIconContainer}>
                <MaterialIcons name="email" size={20} color={theme.primary} />
              </View>
              <View style={styles.infoContent}>
                <Text style={[styles.infoLabel, dynamicStyles.subtitleText]}>
                  Email
                </Text>
                <Text style={[styles.infoValue, dynamicStyles.infoValue]}>
                  {email}
                </Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.infoRow}>
              <View style={styles.infoIconContainer}>
                <MaterialIcons name="phone" size={20} color={theme.primary} />
              </View>
              <View style={styles.infoContent}>
                <Text style={[styles.infoLabel, dynamicStyles.subtitleText]}>
                  Phone
                </Text>
                <Text style={[styles.infoValue, dynamicStyles.infoValue]}>
                  {phone}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Bank Information */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, dynamicStyles.headerText]}>
              Bank Details
            </Text>
            {!isEditingBank && (
              <TouchableOpacity activeOpacity={0.7} onPress={handleEditBank}>
                <MaterialIcons name="edit" size={20} color={theme.primary} />
              </TouchableOpacity>
            )}
          </View>
          {!isEditingBank ? (
            <View style={[styles.infoCard, dynamicStyles.card]}>
              <View style={styles.infoRow}>
                <View style={styles.infoIconContainer}>
                  <MaterialIcons
                    name="account-balance"
                    size={20}
                    color={theme.primary}
                  />
                </View>
                <View style={styles.infoContent}>
                  <Text style={[styles.infoLabel, dynamicStyles.subtitleText]}>
                    Bank Name
                  </Text>
                  <Text style={[styles.infoValue, dynamicStyles.infoValue]}>
                    {bankName}
                  </Text>
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.infoRow}>
                <View style={styles.infoIconContainer}>
                  <MaterialIcons
                    name="credit-card"
                    size={20}
                    color={theme.primary}
                  />
                </View>
                <View style={styles.infoContent}>
                  <Text style={[styles.infoLabel, dynamicStyles.subtitleText]}>
                    Account Name
                  </Text>
                  <Text style={[styles.infoValue, dynamicStyles.infoValue]}>
                    {bankAccountName}
                  </Text>
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.infoRow}>
                <View style={styles.infoIconContainer}>
                  <MaterialIcons
                    name="numbers"
                    size={20}
                    color={theme.primary}
                  />
                </View>
                <View style={styles.infoContent}>
                  <Text style={[styles.infoLabel, dynamicStyles.subtitleText]}>
                    Account Number
                  </Text>
                  <Text style={[styles.infoValue, dynamicStyles.infoValue]}>
                    {bankAccountNumber}
                  </Text>
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.infoRow}>
                <View style={styles.infoIconContainer}>
                  <MaterialIcons
                    name="verified-user"
                    size={20}
                    color={theme.primary}
                  />
                </View>
                <View style={styles.infoContent}>
                  <Text style={[styles.infoLabel, dynamicStyles.subtitleText]}>
                    BVN
                  </Text>
                  <Text style={[styles.infoValue, dynamicStyles.infoValue]}>
                    {bvn}
                  </Text>
                </View>
              </View>
            </View>
          ) : (
            <View style={[styles.editCard, dynamicStyles.card]}>
              <View style={styles.editSection}>
                <Text style={[styles.editLabel, dynamicStyles.subtitleText]}>
                  Bank Name *
                </Text>
                <TextInput
                  style={[styles.editInput, { color: theme.text }]}
                  placeholder="Bank Name"
                  placeholderTextColor={theme.textSecondary}
                  value={editedBankName}
                  onChangeText={setEditedBankName}
                  editable={!isUpdating}
                />
              </View>

              <View style={styles.editSection}>
                <Text style={[styles.editLabel, dynamicStyles.subtitleText]}>
                  Account Name *
                </Text>
                <TextInput
                  style={[styles.editInput, { color: theme.text }]}
                  placeholder="Account Name"
                  placeholderTextColor={theme.textSecondary}
                  value={editedBankAccountName}
                  onChangeText={setEditedBankAccountName}
                  editable={!isUpdating}
                />
              </View>

              <View style={styles.editSection}>
                <Text style={[styles.editLabel, dynamicStyles.subtitleText]}>
                  Account Number *
                </Text>
                <TextInput
                  style={[styles.editInput, { color: theme.text }]}
                  placeholder="Account Number"
                  placeholderTextColor={theme.textSecondary}
                  value={editedBankAccountNumber}
                  onChangeText={setEditedBankAccountNumber}
                  editable={!isUpdating}
                  keyboardType="numeric"
                />
              </View>

              <View style={styles.editSection}>
                <Text style={[styles.editLabel, dynamicStyles.subtitleText]}>
                  BVN (optional)
                </Text>
                <TextInput
                  style={[styles.editInput, { color: theme.text }]}
                  placeholder="BVN"
                  placeholderTextColor={theme.textSecondary}
                  value={editedBvn}
                  onChangeText={setEditedBvn}
                  editable={!isUpdating}
                  keyboardType="numeric"
                />
              </View>

              <View style={styles.editButtonsContainer}>
                <TouchableOpacity
                  style={[styles.cancelButton, { borderColor: theme.primary }]}
                  onPress={handleCancelEdit}
                  disabled={isUpdating}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[styles.cancelButtonText, { color: theme.primary }]}
                  >
                    Cancel
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.saveButton,
                    { backgroundColor: theme.primary },
                  ]}
                  onPress={handleSaveBank}
                  disabled={isUpdating}
                  activeOpacity={0.7}
                >
                  {isUpdating ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text style={styles.saveButtonText}>Save Changes</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        {/* KYC Status */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, dynamicStyles.headerText]}>
            Verification Status
          </Text>
          <View style={[styles.kycCard, dynamicStyles.card]}>
            <View style={styles.kycContent}>
              <View
                style={[
                  styles.kycIconContainer,
                  {
                    backgroundColor:
                      getKycStatusColor(profile?.kycStatus || "") + "20",
                  },
                ]}
              >
                <MaterialIcons
                  name={getKycStatusIcon(profile?.kycStatus || "")}
                  size={24}
                  color={getKycStatusColor(profile?.kycStatus || "")}
                />
              </View>
              <View style={styles.kycTextContent}>
                <Text style={[styles.kycLabel, dynamicStyles.subtitleText]}>
                  KYC Status
                </Text>
                <Text
                  style={[
                    styles.kycStatus,
                    { color: getKycStatusColor(profile?.kycStatus || "") },
                  ]}
                >
                  {profile?.kycStatus
                    ? profile.kycStatus.charAt(0).toUpperCase() +
                      profile.kycStatus.slice(1)
                    : "Pending"}
                </Text>
              </View>
            </View>
            {profile?.kycStatus === "pending" && (
              <TouchableOpacity activeOpacity={0.7} style={{ marginTop: 12 }}>
                <Text
                  style={{ color: theme.primary, fontFamily: "Atkinson-Bold" }}
                >
                  Complete KYC →
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Settings */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, dynamicStyles.headerText]}>
            Settings
          </Text>
          <TouchableOpacity
            style={[styles.settingItem, dynamicStyles.card]}
            activeOpacity={0.7}
          >
            <MaterialIcons
              name="notifications"
              size={20}
              color={theme.primary}
            />
            <Text style={[styles.settingLabel, dynamicStyles.headerText]}>
              Notifications
            </Text>
            <MaterialIcons
              name="chevron-right"
              size={20}
              color={theme.textSecondary}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.settingItem, dynamicStyles.card]}
            activeOpacity={0.7}
          >
            <MaterialIcons name="security" size={20} color={theme.primary} />
            <Text style={[styles.settingLabel, dynamicStyles.headerText]}>
              Security & Privacy
            </Text>
            <MaterialIcons
              name="chevron-right"
              size={20}
              color={theme.textSecondary}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.settingItem, dynamicStyles.card]}
            activeOpacity={0.7}
          >
            <MaterialIcons name="help" size={20} color={theme.primary} />
            <Text style={[styles.settingLabel, dynamicStyles.headerText]}>
              Help & Support
            </Text>
            <MaterialIcons
              name="chevron-right"
              size={20}
              color={theme.textSecondary}
            />
          </TouchableOpacity>

          <View
            style={[
              styles.settingItem,
              dynamicStyles.card,
              {
                opacity: 0.6,
                justifyContent: "space-between",
              },
            ]}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                flex: 1,
              }}
            >
              <MaterialIcons name="dark-mode" size={20} color={theme.primary} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.settingLabel, dynamicStyles.headerText]}>
                  Dark Mode
                </Text>
                <Text
                  style={[
                    styles.settingItemSubtext,
                    dynamicStyles.subtitleText,
                    { fontSize: 12, marginTop: 4 },
                  ]}
                >
                  Coming soon
                </Text>
              </View>
            </View>
            <View
              style={{
                backgroundColor: theme.primary + "20",
                paddingVertical: 4,
                paddingHorizontal: 10,
                borderRadius: 12,
              }}
            >
              <Text
                style={{
                  fontSize: 11,
                  fontFamily: "Atkinson-Bold",
                  color: theme.primary,
                }}
              >
                Soon
              </Text>
            </View>
          </View>
        </View>

        {/* Logout Button */}
        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleLogout}
          activeOpacity={0.8}
        >
          <MaterialIcons name="logout" size={20} color="#F44336" />
          <Text style={styles.logoutButtonText}>Logout</Text>
        </TouchableOpacity>

        <View style={styles.spacer} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  profileHeader: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
    borderWidth: 1,
    gap: 16,
  },
  profileStatusBanner: {
    marginBottom: 16,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  profileStatusBannerComplete: {
    backgroundColor: "rgba(76, 175, 80, 0.12)",
    borderColor: "rgba(76, 175, 80, 0.24)",
  },
  profileStatusBannerIncomplete: {
    backgroundColor: "rgba(255, 152, 0, 0.12)",
    borderColor: "rgba(255, 152, 0, 0.24)",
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
  avatarContainer: {
    position: "relative",
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  verifiedBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#4CAF50",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#fff",
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 18,
    fontFamily: "Atkinson-Bold",
    marginBottom: 8,
  },
  verificationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 6,
  },
  verificationText: {
    fontSize: 12,
    fontFamily: "Atkinson-Regular",
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  ratingText: {
    fontSize: 12,
    fontFamily: "Atkinson-Regular",
  },
  section: {
    marginBottom: 24,
    marginTop: 16,
    display: "flex",
    gap: 16,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
  },
  infoCard: {
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    gap: 12,
  },
  infoIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  infoContent: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 12,
    fontFamily: "Atkinson-Regular",
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 14,
    fontFamily: "Atkinson-Regular",
  },
  divider: {
    height: 1,
    backgroundColor: "#E0E0E0",
  },
  emptyBankState: {
    alignItems: "center",
    paddingVertical: 32,
  },
  emptyStateText: {
    fontSize: 14,
    fontFamily: "Atkinson-Regular",
    marginTop: 8,
  },
  kycCard: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
  },
  kycContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  kycIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  kycTextContent: {
    flex: 1,
  },
  kycLabel: {
    fontSize: 12,
    fontFamily: "Atkinson-Regular",
    marginBottom: 4,
  },
  kycStatus: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
  },
  settingItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    gap: 12,
  },
  settingLabel: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Atkinson-Regular",
  },
  logoutButton: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: "#F44336",
    backgroundColor: "rgba(244, 67, 54, 0.1)",
    marginBottom: 24,
  },
  logoutButtonText: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
    color: "#F44336",
  },
  spacer: {
    height: 40,
  },
  editCard: {
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    padding: 16,
  },
  editSection: {
    marginBottom: 16,
  },
  editLabel: {
    fontSize: 12,
    fontFamily: "Atkinson-Bold",
    marginBottom: 8,
  },
  editInput: {
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: "Atkinson-Regular",
    fontSize: 14,
  },
  editButtonsContainer: {
    flexDirection: "row",
    gap: 12,
    marginTop: 20,
  },
  cancelButton: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelButtonText: {
    fontFamily: "Atkinson-Bold",
    fontSize: 14,
  },
  saveButton: {
    flex: 1,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  saveButtonText: {
    fontFamily: "Atkinson-Bold",
    fontSize: 14,
    color: "#fff",
  },
});
