import { useGetSavedLodgesQuery } from "@/api/lodges.api";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { logout } from "@/store/slices/authSlice";
import { MaterialIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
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

  // Get user from auth state
  const user = useAppSelector((state) => state.auth.user);
  const { data: savedLodgesData } = useGetSavedLodgesQuery({
    page: 1,
    pageSize: 1,
  });
  const savedLodgesCount =
    savedLodgesData?.total ?? savedLodgesData?.items?.length ?? 0;

  const handleEditProfile = () => {
    // TODO: Navigate to edit profile screen
    console.log("Edit profile");
  };

  const handleViewSavedLodges = () => {
    router.push("/saved-lodges/index");
  };

  const handleNotificationSettings = () => {
    // TODO: Navigate to notification settings
    console.log("Notification settings");
  };

  const handlePrivacyPolicy = () => {
    // TODO: Open privacy policy
    console.log("Privacy policy");
  };

  const handleTermsOfService = () => {
    // TODO: Open terms of service
    console.log("Terms of service");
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
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Profile Header */}
        <View style={styles.profileHeader}>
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
              <View style={[styles.avatar, styles.avatarPlaceholder]}>
                <MaterialIcons name="person" size={48} color="#999" />
              </View>
            )}
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.userName}>{user?.fullName}</Text>
            <Text style={styles.userEmail}>{user?.email}</Text>
            <View style={styles.userDetails}>
              <MaterialIcons name="school" size={14} color="#666" />
              <Text style={styles.detailText}>{user?.department}</Text>
            </View>
            <View style={styles.userDetails}>
              <MaterialIcons name="badge" size={14} color="#666" />
              <Text style={styles.detailText}>{user?.matricNumber}</Text>
            </View>
          </View>
        </View>

        {/* Edit Profile Button */}
        <TouchableOpacity
          style={styles.editButton}
          onPress={handleEditProfile}
          activeOpacity={0.7}
        >
          <MaterialIcons name="edit" size={20} color="#1D1D1D" />
          <Text style={styles.editButtonText}>Edit Profile</Text>
        </TouchableOpacity>

        {/* Quick Actions */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <MaterialIcons name="favorite" size={20} color="#1D1D1D" />
            <Text style={styles.sectionTitle}>Saved Lodges</Text>
          </View>
          <TouchableOpacity
            style={styles.sectionItem}
            onPress={handleViewSavedLodges}
            activeOpacity={0.7}
          >
            <View style={styles.sectionItemContent}>
              <Text style={styles.sectionItemText}>View Your Saved Lodges</Text>
              <Text style={styles.sectionItemSubtext}>
                {savedLodgesCount} properties saved
              </Text>
            </View>
            <MaterialIcons name="chevron-right" size={24} color="#999" />
          </TouchableOpacity>
        </View>

        {/* Account Settings */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <MaterialIcons name="settings" size={20} color="#1D1D1D" />
            <Text style={styles.sectionTitle}>Settings</Text>
          </View>

          <TouchableOpacity
            style={styles.sectionItem}
            onPress={handleNotificationSettings}
            activeOpacity={0.7}
          >
            <View style={styles.sectionItemContent}>
              <Text style={styles.sectionItemText}>Notifications</Text>
              <Text style={styles.sectionItemSubtext}>
                Manage notification preferences
              </Text>
            </View>
            <MaterialIcons name="chevron-right" size={24} color="#999" />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.sectionItem}
            onPress={handlePrivacyPolicy}
            activeOpacity={0.7}
          >
            <View style={styles.sectionItemContent}>
              <Text style={styles.sectionItemText}>Privacy Policy</Text>
              <Text style={styles.sectionItemSubtext}>
                How we protect your data
              </Text>
            </View>
            <MaterialIcons name="chevron-right" size={24} color="#999" />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.sectionItem}
            onPress={handleTermsOfService}
            activeOpacity={0.7}
          >
            <View style={styles.sectionItemContent}>
              <Text style={styles.sectionItemText}>Terms of Service</Text>
              <Text style={styles.sectionItemSubtext}>
                Our terms and conditions
              </Text>
            </View>
            <MaterialIcons name="chevron-right" size={24} color="#999" />
          </TouchableOpacity>
        </View>

        {/* Account Info */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <MaterialIcons name="info" size={20} color="#1D1D1D" />
            <Text style={styles.sectionTitle}>Account</Text>
          </View>

          <View style={styles.infoBox}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Phone Number</Text>
              <Text style={styles.infoValue}>{user?.phone}</Text>
            </View>
            <View
              style={[
                styles.infoRow,
                {
                  borderTopWidth: 1,
                  borderTopColor: "#E0E0E0",
                  paddingTop: 12,
                  marginTop: 12,
                },
              ]}
            >
              <Text style={styles.infoLabel}>Member Since</Text>
              <Text style={styles.infoValue}>
                {user?.createdAt
                  ? new Date(user.createdAt).toLocaleDateString("en-NG", {
                      month: "short",
                      year: "numeric",
                    })
                  : "N/A"}
              </Text>
            </View>
          </View>
        </View>

        {/* Logout Button */}
        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleLogout}
          disabled={isLoggingOut}
          activeOpacity={0.7}
        >
          <MaterialIcons name="logout" size={20} color="#F44336" />
          <Text style={styles.logoutButtonText}>
            {isLoggingOut ? "Logging out..." : "Logout"}
          </Text>
        </TouchableOpacity>

        <View style={styles.spacer} />
      </ScrollView>
    </SafeAreaView>
  );
}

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
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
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
});
