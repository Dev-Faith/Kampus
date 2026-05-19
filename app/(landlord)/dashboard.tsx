import { useGetLandlordStatsQuery } from "@/api/landlords.api";
import { useTheme } from "@/contexts/ThemeContext";
import { useAppSelector } from "@/store/hooks";
import { MaterialIcons } from "@expo/vector-icons";
import { skipToken } from "@reduxjs/toolkit/query";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function LandlordDashboardScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const isSessionRestored = useAppSelector(
    (state) => state.auth.isSessionRestored,
  );
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const biometricUnlocked = useAppSelector(
    (state) => state.auth.biometricUnlocked,
  );
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const profile = useAppSelector((state) => state.auth.user);
  const userRole = useAppSelector((state) => state.auth.userRole);
  const profileCompleted = useAppSelector(
    (state) => state.auth.profileCompleted,
  );
  const pendingBookings = useAppSelector(
    (state) => state.landlord.pendingBookingsCount,
  );

  const isCompleteLandlordProfile = Boolean(
    profile &&
    (profile as any).fullName &&
    (profile as any).bankName &&
    (profile as any).bankAccountName &&
    (profile as any).bankAccountNumber &&
    (profile as any).bvn,
  );

  const canViewLandlordDashboard =
    isSessionRestored &&
    isAuthenticated &&
    biometricUnlocked &&
    !!accessToken &&
    !!profile &&
    userRole === "landlord" &&
    profileCompleted;

  useEffect(() => {
    if (!isSessionRestored) {
      return;
    }

    if (!isAuthenticated || !accessToken || !profile) {
      router.replace("/(auth)/splash");
      return;
    }

    if (userRole === "student") {
      router.replace("/(tabs)");
      return;
    }

    if (!biometricUnlocked) {
      router.replace("/(auth)/splash");
      return;
    }

    // Only enforce landlord profile setup when the explicit `profileCompleted` flag is false.
    if (!profileCompleted) {
      router.replace("/(auth)/landlord-profile-setup");
    }
  }, [
    accessToken,
    biometricUnlocked,
    isCompleteLandlordProfile,
    isAuthenticated,
    isSessionRestored,
    profile,
    profileCompleted,
    router,
    userRole,
  ]);

  const { data: stats, isLoading } = useGetLandlordStatsQuery(
    canViewLandlordDashboard ? undefined : skipToken,
  );
  const revenueValue = Number(stats?.revenue ?? 0);
  const averageRatingValue = Number(stats?.averageRating ?? 0);
  const pendingConfirmations = stats?.pendingConfirmations ?? pendingBookings;

  if (!canViewLandlordDashboard) {
    return null;
  }

  const dynamicStyles = {
    container: { backgroundColor: theme.background },
    headerText: { color: theme.text },
    subtitleText: { color: theme.textSecondary },
    card: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
    statNumber: { color: theme.text },
    statLabel: { color: theme.textSecondary },
    button: { backgroundColor: theme.button },
    buttonText: { color: theme.buttonText },
    badgeColor: { backgroundColor: theme.accent },
    divider: { backgroundColor: theme.border },
  };

  const renderStatCard = (
    icon: string,
    label: string,
    value: number | string,
    color: string,
    onPress?: () => void,
  ) => (
    <TouchableOpacity
      style={[styles.statCard, dynamicStyles.card]}
      activeOpacity={onPress ? 0.8 : 1}
      onPress={onPress}
      disabled={!onPress}
    >
      <View style={[styles.statIconContainer, { backgroundColor: color }]}>
        <MaterialIcons name={icon as any} size={24} color="#fff" />
      </View>
      <View style={styles.statContent}>
        <Text style={[styles.statLabel, dynamicStyles.statLabel]}>{label}</Text>
        <Text style={[styles.statNumber, dynamicStyles.statNumber]}>
          {value}
        </Text>
      </View>
    </TouchableOpacity>
  );

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.container, dynamicStyles.container]}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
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
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={[styles.greeting, dynamicStyles.headerText]}>
              Welcome back,
            </Text>
            <View style={styles.nameRow}>
              <Text style={[styles.name, dynamicStyles.headerText]}>
                {(profile as any)?.fullName || "Landlord"}
              </Text>
              {(profile as any)?.isVerified && (
                <MaterialIcons name="verified" size={20} color={theme.accent} />
              )}
            </View>
          </View>
          <TouchableOpacity
            onPress={() => router.push("/(landlord)/profile")}
            activeOpacity={0.7}
          >
            <MaterialIcons name="settings" size={24} color={theme.text} />
          </TouchableOpacity>
        </View>

        {/* Quick Stats Grid */}
        <View style={styles.statsGrid}>
          {renderStatCard(
            "apartment",
            "Total Properties",
            stats?.totalProperties || 0,
            theme.primary,
            () => router.push("/(landlord)/properties"),
          )}
          {renderStatCard(
            "check-circle",
            "Available",
            stats?.availableProperties || 0,
            "#4CAF50",
            () =>
              router.push({
                pathname: "/(landlord)/properties",
                params: { status: "available" },
              }),
          )}
          {renderStatCard(
            "event-busy",
            "Booked",
            stats?.bookedProperties || 0,
            "#FF9800",
            () =>
              router.push({
                pathname: "/(landlord)/properties",
                params: { status: "booked" },
              }),
          )}
          {renderStatCard(
            "pending-actions",
            "Pending",
            pendingConfirmations || 0,
            theme.accent,
            () =>
              router.push({
                pathname: "/(landlord)/bookings",
                params: { status: "pending" },
              }),
          )}
        </View>

        {/* Quick Actions */}
        <View style={styles.actionsSection}>
          <TouchableOpacity
            style={[styles.actionButton, dynamicStyles.button]}
            onPress={() => {
              // Navigate to property creation
              router.push("/(landlord)/properties");
            }}
            activeOpacity={0.8}
          >
            <MaterialIcons
              name="add"
              size={20}
              color={dynamicStyles.buttonText.color}
            />
            <Text style={[styles.actionButtonText, dynamicStyles.buttonText]}>
              Add New Property
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.actionButton,
              {
                backgroundColor: theme.surface,
                borderWidth: 1,
                borderColor: theme.border,
              },
            ]}
            onPress={() =>
              router.push({
                pathname: "/(landlord)/bookings",
                params: { status: "pending" },
              })
            }
            activeOpacity={0.8}
          >
            <MaterialIcons name="calendar-today" size={20} color={theme.text} />
            <Text style={[styles.actionButtonText, { color: theme.text }]}>
              View Bookings
            </Text>
            {pendingConfirmations > 0 && (
              <View style={[styles.badge, dynamicStyles.badgeColor]}>
                <Text style={styles.badgeText}>{pendingConfirmations}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* Revenue Section */}
        {stats && (
          <View style={[styles.revenueCard, dynamicStyles.card]}>
            <View style={styles.revenueHeader}>
              <Text style={[styles.revenueLabel, dynamicStyles.subtitleText]}>
                Monthly Revenue
              </Text>
              <MaterialIcons
                name="trending-up"
                size={20}
                color={theme.accent}
              />
            </View>
            <Text style={[styles.revenueAmount, dynamicStyles.headerText]}>
              ₦{revenueValue.toLocaleString()}
            </Text>
            <Text style={[styles.revenueSubtitle, dynamicStyles.subtitleText]}>
              From {stats.confirmedBookings} confirmed bookings
            </Text>
          </View>
        )}

        {/* Performance Section */}
        {stats && (
          <View style={styles.performanceSection}>
            <Text style={[styles.sectionTitle, dynamicStyles.headerText]}>
              Performance
            </Text>
            <View style={[styles.performanceCard, dynamicStyles.card]}>
              <View style={styles.performanceItem}>
                <View style={styles.performanceIconContainer}>
                  <MaterialIcons name="star" size={20} color={theme.accent} />
                </View>
                <View style={styles.performanceContent}>
                  <Text
                    style={[
                      styles.performanceLabel,
                      dynamicStyles.subtitleText,
                    ]}
                  >
                    Average Rating
                  </Text>
                  <Text
                    style={[styles.performanceValue, dynamicStyles.headerText]}
                  >
                    {averageRatingValue.toFixed(1)} / 5.0
                  </Text>
                </View>
              </View>

              <View style={[styles.divider, dynamicStyles.divider]} />

              <View style={styles.performanceItem}>
                <View style={styles.performanceIconContainer}>
                  <MaterialIcons
                    name="message"
                    size={20}
                    color={theme.accent}
                  />
                </View>
                <View style={styles.performanceContent}>
                  <Text
                    style={[
                      styles.performanceLabel,
                      dynamicStyles.subtitleText,
                    ]}
                  >
                    Reviews
                  </Text>
                  <Text
                    style={[styles.performanceValue, dynamicStyles.headerText]}
                  >
                    {stats.reviewCount} reviews
                  </Text>
                </View>
              </View>
            </View>
          </View>
        )}

        {/* Help Section */}
        <TouchableOpacity
          style={[styles.helpCard, dynamicStyles.card]}
          activeOpacity={0.7}
        >
          <MaterialIcons name="help-outline" size={24} color={theme.accent} />
          <View style={styles.helpContent}>
            <Text style={[styles.helpTitle, dynamicStyles.headerText]}>
              Need help?
            </Text>
            <Text style={[styles.helpSubtitle, dynamicStyles.subtitleText]}>
              Visit our help center for guides and support
            </Text>
          </View>
          <MaterialIcons
            name="chevron-right"
            size={24}
            color={theme.textSecondary}
          />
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
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 24,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  greeting: {
    fontSize: 14,
    fontFamily: "Atkinson-Regular",
    marginBottom: 4,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  name: {
    fontSize: 24,
    fontFamily: "Atkinson-Bold",
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 24,
  },
  statCard: {
    width: "48%",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 16,
    borderRadius: 12,
    borderWidth: 1,
    gap: 12,
  },
  statIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  statContent: {
    flex: 1,
  },
  statLabel: {
    fontSize: 11,
    fontFamily: "Atkinson-Regular",
    marginBottom: 4,
  },
  statNumber: {
    fontSize: 18,
    fontFamily: "Atkinson-Bold",
  },
  actionsSection: {
    gap: 12,
    marginBottom: 24,
  },
  actionButton: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    position: "relative",
  },
  actionButtonText: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
  },
  badge: {
    position: "absolute",
    right: 12,
    top: 6,
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  badgeText: {
    color: "#fff",
    fontSize: 11,
    fontFamily: "Atkinson-Bold",
  },
  revenueCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
    borderWidth: 1,
  },
  revenueHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  revenueLabel: {
    fontSize: 12,
    fontFamily: "Atkinson-Regular",
  },
  revenueAmount: {
    fontSize: 28,
    fontFamily: "Atkinson-Bold",
    marginBottom: 8,
  },
  revenueSubtitle: {
    fontSize: 13,
    fontFamily: "Atkinson-Regular",
  },
  performanceSection: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
    marginBottom: 12,
  },
  performanceCard: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: "hidden",
  },
  performanceItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  performanceIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  performanceContent: {
    flex: 1,
  },
  performanceLabel: {
    fontSize: 12,
    fontFamily: "Atkinson-Regular",
    marginBottom: 4,
  },
  performanceValue: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
  },
  divider: {
    height: 1,
    backgroundColor: "#E0E0E0",
  },
  helpCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    gap: 12,
    marginBottom: 24,
  },
  helpContent: {
    flex: 1,
  },
  helpTitle: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
    marginBottom: 4,
  },
  helpSubtitle: {
    fontSize: 12,
    fontFamily: "Atkinson-Regular",
  },
  spacer: {
    height: 40,
  },
});
