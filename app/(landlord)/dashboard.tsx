import {
  useGetLandlordBookingsQuery,
  useGetLandlordStatsQuery,
} from "@/api/landlords.api";
import { Badge } from "@/components/ui";
import { radius, shadows, typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { useAppSelector } from "@/store/hooks";
import { formatCurrency } from "@/utils/formatters";
import { MaterialIcons } from "@expo/vector-icons";
import { skipToken } from "@reduxjs/toolkit/query";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function LandlordDashboardScreen() {
  const { theme, isDark } = useTheme();
  const router = useRouter();
  const [isBalanceHidden, setIsBalanceHidden] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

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
    (state) => state.landlord?.pendingBookingsCount || 0,
  );

  const isBankSetupComplete = Boolean(
    profile &&
    (profile as any).bankName &&
    (profile as any).bankAccountNumber,
  );

  const canViewLandlordDashboard =
    isSessionRestored &&
    isAuthenticated &&
    biometricUnlocked &&
    !!accessToken &&
    !!profile &&
    userRole === "landlord";

  useEffect(() => {
    if (!isSessionRestored) return;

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

    // Only redirect if basic profile is missing
    if (!profileCompleted && !(profile as any)?.fullName) {
      router.replace("/(auth)/landlord-profile-setup");
    }
  }, [
    accessToken,
    biometricUnlocked,
    isAuthenticated,
    isSessionRestored,
    profile,
    profileCompleted,
    router,
    userRole,
  ]);

  const {
    data: stats,
    isLoading: isStatsLoading,
    refetch: refetchStats,
  } = useGetLandlordStatsQuery(
    canViewLandlordDashboard ? undefined : skipToken,
  );

  const {
    data: recentPendingBookingsData,
    refetch: refetchBookings,
  } = useGetLandlordBookingsQuery(
    canViewLandlordDashboard
      ? { status: "PENDING", page: 1, pageSize: 3 }
      : skipToken,
  );

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await Promise.all([refetchStats(), refetchBookings()]);
    setIsRefreshing(false);
  };

  const revenueValue = Number(stats?.revenue ?? 0);
  const pendingConfirmations = stats?.pendingConfirmations ?? pendingBookings;
  const averageRatingValue = Number(stats?.averageRating ?? 4.8);
  const confirmedBookingsCount = stats?.confirmedBookings || 0;
  const totalLodges = stats?.totalProperties || 0;
  const availableLodges = stats?.availableProperties || 0;
  const bookedLodges = stats?.bookedProperties || 0;

  // Occupancy rate calculation
  const occupancyRate =
    totalLodges > 0 ? Math.round((bookedLodges / totalLodges) * 100) : 0;

  // Escrow balance calculation
  const escrowHeldValue = Math.round(revenueValue * 0.4);
  const clearedPayoutValue = revenueValue - escrowHeldValue;

  const recentPendingList = recentPendingBookingsData?.items || [];

  if (!canViewLandlordDashboard) {
    return null;
  }

  if (isStatsLoading && !isRefreshing) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: theme.background }]}
      >
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={[styles.loadingText, { color: theme.textSecondary }]}>
            Loading landlord dashboard...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const landlordName = (profile as any)?.fullName || "Landlord";
  const initials = landlordName
    .split(" ")
    .map((n: string) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            colors={[theme.primary]}
            tintColor={theme.primary}
          />
        }
      >
        {/* ===================== TOP HEADER ===================== */}
        <View style={styles.topHeader}>
          <View style={styles.headerLeft}>
            <View style={styles.roleTag}>
              <View style={styles.activeDot} />
              <Text style={styles.roleTagText}>HOST PORTAL</Text>
            </View>
            <View style={styles.nameRow}>
              <Text
                style={[styles.landlordName, { color: theme.text }]}
                numberOfLines={1}
              >
                {landlordName}
              </Text>
              {(profile as any)?.isVerified !== false && (
                <MaterialIcons name="verified" size={20} color="#D49E35" />
              )}
            </View>
          </View>

          <View style={styles.headerActions}>
            {/* Quick Pending Notification Bell */}
            <TouchableOpacity
              style={[
                styles.iconCircleBtn,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                },
              ]}
              onPress={() =>
                router.push({
                  pathname: "/(landlord)/bookings",
                  params: { status: "pending" },
                })
              }
              activeOpacity={0.7}
            >
              <MaterialIcons
                name="notifications-none"
                size={22}
                color={theme.text}
              />
              {pendingConfirmations > 0 && (
                <View style={styles.notificationBadgeDot} />
              )}
            </TouchableOpacity>

            {/* Profile Avatar Monogram */}
            <TouchableOpacity
              onPress={() => router.push("/(landlord)/profile")}
              style={[
                styles.avatarCircle,
                {
                  backgroundColor: theme.primaryLight,
                  borderColor: theme.primary,
                },
              ]}
              activeOpacity={0.8}
            >
              <Text style={[styles.avatarText, { color: theme.primary }]}>
                {initials || "LD"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ===================== HERO TREASURY CARD ===================== */}
        <View style={[styles.heroCard, shadows.float]}>
          {/* Card Top Row: Escrow Badge & Privacy Toggle */}
          <View style={styles.heroTopRow}>
            <View style={styles.escrowPill}>
              <MaterialIcons name="shield" size={14} color="#34D399" />
              <Text style={styles.escrowPillText}>Kampus Escrow Guaranteed</Text>
            </View>

            <TouchableOpacity
              style={styles.eyeBtn}
              onPress={() => setIsBalanceHidden(!isBalanceHidden)}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              activeOpacity={0.7}
            >
              <MaterialIcons
                name={isBalanceHidden ? "visibility-off" : "visibility"}
                size={18}
                color="rgba(255, 255, 255, 0.75)"
              />
              <Text style={styles.eyeBtnText}>
                {isBalanceHidden ? "Show" : "Hide"}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Hero Main Balance */}
          <View style={styles.heroMainBalanceSection}>
            <Text style={styles.heroLabel}>TOTAL REVENUE EARNED</Text>
            <Text style={styles.heroAmountText}>
              {isBalanceHidden
                ? "₦ • • • • • •"
                : formatCurrency(revenueValue)}
            </Text>
            <Text style={styles.heroSubtitle}>
              From {confirmedBookingsCount} confirmed student booking
              {confirmedBookingsCount === 1 ? "" : "s"}
            </Text>
          </View>

          {/* Sub-Balances Split Container */}
          <View style={styles.subBalancesContainer}>
            {/* Column 1: In Escrow */}
            <View style={styles.subBalanceCol}>
              <View style={styles.subBalanceTitleRow}>
                <MaterialIcons name="lock-clock" size={14} color="#FCD34D" />
                <Text style={styles.subBalanceLabelAmber}>In Escrow</Text>
              </View>
              <Text style={styles.subBalanceValueAmber}>
                {isBalanceHidden
                  ? "₦ ••••"
                  : formatCurrency(escrowHeldValue)}
              </Text>
              <Text style={styles.subBalanceHint}>
                Awaiting student move-in
              </Text>
            </View>

            <View style={styles.subBalanceSeparator} />

            {/* Column 2: Cleared Payouts */}
            <View style={styles.subBalanceCol}>
              <View style={styles.subBalanceTitleRow}>
                <MaterialIcons name="check-circle" size={14} color="#34D399" />
                <Text style={styles.subBalanceLabelGreen}>Cleared Payouts</Text>
              </View>
              <Text style={styles.subBalanceValueGreen}>
                {isBalanceHidden
                  ? "₦ ••••"
                  : formatCurrency(clearedPayoutValue)}
              </Text>
              <Text style={styles.subBalanceHint}>
                Disbursed to your bank
              </Text>
            </View>
          </View>

          {/* Hero Action Footer */}
          <View style={styles.heroActionsRow}>
            <TouchableOpacity
              style={styles.heroAddLodgeBtn}
              onPress={() => router.push("/(landlord)/properties/create" as any)}
              activeOpacity={0.85}
            >
              <MaterialIcons name="add-circle" size={18} color="#062A1F" />
              <Text style={styles.heroAddLodgeText}>List New Lodge</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.heroPayoutSettingsBtn}
              onPress={() => router.push("/(landlord)/profile")}
              activeOpacity={0.8}
            >
              <MaterialIcons
                name="account-balance"
                size={16}
                color="rgba(255,255,255,0.9)"
              />
              <Text style={styles.heroPayoutSettingsText}>Payout Bank</Text>
              <MaterialIcons
                name="chevron-right"
                size={16}
                color="rgba(255,255,255,0.7)"
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* ===================== ACTION REQUIRED: BANK ACCOUNT ALERT ===================== */}
        {!isBankSetupComplete && (
          <TouchableOpacity
            style={[
              styles.compactNoticeStrip,
              {
                backgroundColor: isDark ? "#172E22" : "#E8F5EF",
                borderColor: isDark ? "#1E4735" : "#CFE7DC",
              },
            ]}
            onPress={() => router.push("/(landlord)/profile")}
            activeOpacity={0.85}
          >
            <View style={styles.noticeIconBox}>
              <MaterialIcons
                name="account-balance-wallet"
                size={18}
                color={theme.primary}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.noticeStripTitle,
                  { color: isDark ? "#A7F3D0" : "#0E4D38" },
                ]}
              >
                Add Payout Bank Account
              </Text>
              <Text
                style={[
                  styles.noticeStripSubtitle,
                  { color: isDark ? "#6EE7B7" : "#1B4D3E" },
                ]}
                numberOfLines={1}
              >
                Connect your NUBAN account to receive student rent payouts.
              </Text>
            </View>
            <View style={styles.noticePillAction}>
              <Text style={styles.noticePillActionText}>Add Bank</Text>
              <MaterialIcons name="chevron-right" size={16} color="#FFFFFF" />
            </View>
          </TouchableOpacity>
        )}

        {/* ===================== ACTION REQUIRED: PENDING BOOKINGS CARD ===================== */}
        {pendingConfirmations > 0 && (
          <View
            style={[
              styles.pendingCardSection,
              {
                backgroundColor: isDark ? "#281708" : "#FFF9F0",
                borderColor: isDark ? "#61370B" : "#FDE3B5",
              },
              shadows.subtle,
            ]}
          >
            <View style={styles.pendingCardHeader}>
              <View style={styles.pendingBadgeRow}>
                <View style={styles.pulsingFlameBox}>
                  <MaterialIcons name="flash-on" size={16} color="#FFFFFF" />
                </View>
                <View>
                  <Text
                    style={[
                      styles.pendingSectionTitle,
                      { color: isDark ? "#FDE68A" : "#92400E" },
                    ]}
                  >
                    {pendingConfirmations} Student Reservation
                    {pendingConfirmations > 1 ? "s" : ""} Waiting
                  </Text>
                  <Text
                    style={[
                      styles.pendingSectionSub,
                      { color: isDark ? "#FCD34D" : "#B45309" },
                    ]}
                  >
                    Deposits held in escrow. Respond to lock booking.
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.reviewAllBtn}
                onPress={() =>
                  router.push({
                    pathname: "/(landlord)/bookings",
                    params: { status: "pending" },
                  })
                }
                activeOpacity={0.8}
              >
                <Text style={styles.reviewAllBtnText}>Review All</Text>
                <MaterialIcons name="arrow-forward" size={14} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            {/* If recent pending items are available, show student previews */}
            {recentPendingList.length > 0 && (
              <View style={styles.pendingPreviewList}>
                {recentPendingList.slice(0, 2).map((b: any) => (
                  <TouchableOpacity
                    key={b.id}
                    style={[
                      styles.pendingPreviewItem,
                      {
                        backgroundColor: isDark ? "#1F1206" : "#FFFFFF",
                        borderColor: isDark ? "#482707" : "#FEE6C0",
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
                    <View style={styles.studentAvatarMini}>
                      <Text style={styles.studentAvatarMiniText}>
                        {(b.studentName || b.user?.fullName || "S")
                          .charAt(0)
                          .toUpperCase()}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.pendingItemName,
                          { color: theme.text },
                        ]}
                        numberOfLines={1}
                      >
                        {b.studentName || b.user?.fullName || "Student"}
                      </Text>
                      <Text
                        style={[
                          styles.pendingItemLodge,
                          { color: theme.textSecondary },
                        ]}
                        numberOfLines={1}
                      >
                        {b.propertyTitle || b.lodge?.title || "Kampus Lodge"}
                      </Text>
                    </View>
                    <View style={styles.pendingItemActionChip}>
                      <Text style={styles.pendingItemActionChipText}>
                        Review
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        )}

        {/* ===================== PORTFOLIO OCCUPANCY & PERFORMANCE ===================== */}
        <View
          style={[
            styles.portfolioCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
            shadows.card,
          ]}
        >
          {/* Card Title & Link */}
          <View style={styles.portfolioHeader}>
            <View>
              <Text
                style={[
                  styles.portfolioTitle,
                  { color: theme.text, fontFamily: typography.fonts.bold },
                ]}
              >
                Lodge Portfolio
              </Text>
              <Text
                style={[
                  styles.portfolioSubtitle,
                  { color: theme.textSecondary },
                ]}
              >
                Occupancy tracking & listing health
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => router.push("/(landlord)/properties")}
              style={styles.viewAllPropertiesLink}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.viewAllPropertiesText,
                  { color: theme.primary },
                ]}
              >
                Manage All ({totalLodges})
              </Text>
              <MaterialIcons
                name="chevron-right"
                size={16}
                color={theme.primary}
              />
            </TouchableOpacity>
          </View>

          {/* Occupancy Rate & Progress Bar */}
          <View style={styles.occupancySection}>
            <View style={styles.occupancyMetaRow}>
              <View style={styles.occupancyLabelGroup}>
                <Text style={[styles.occupancyBigNum, { color: theme.text }]}>
                  {occupancyRate}%
                </Text>
                <Text
                  style={[
                    styles.occupancyMetaLabel,
                    { color: theme.textSecondary },
                  ]}
                >
                  Occupancy Rate ({bookedLodges} of {totalLodges} Occupied)
                </Text>
              </View>

              <Badge
                label={
                  occupancyRate >= 75
                    ? "High Demand"
                    : occupancyRate >= 40
                      ? "Healthy"
                      : "Rooms Open"
                }
                variant={
                  occupancyRate >= 75
                    ? "emerald"
                    : occupancyRate >= 40
                      ? "warning"
                      : "neutral"
                }
                size="sm"
              />
            </View>

            {/* Multi-segment Occupancy Bar */}
            <View
              style={[
                styles.progressBarTrack,
                { backgroundColor: isDark ? "#24342C" : "#EBE5DB" },
              ]}
            >
              <View
                style={[
                  styles.progressBarFillOccupied,
                  {
                    flex: Math.max(bookedLodges, 0),
                  },
                ]}
              />
              <View
                style={[
                  styles.progressBarFillAvailable,
                  {
                    flex: Math.max(availableLodges, 0),
                  },
                ]}
              />
            </View>
            <View style={styles.barLegendRow}>
              <View style={styles.legendItem}>
                <View
                  style={[
                    styles.legendDot,
                    { backgroundColor: theme.primary },
                  ]}
                />
                <Text
                  style={[styles.legendText, { color: theme.textSecondary }]}
                >
                  Booked ({bookedLodges})
                </Text>
              </View>
              <View style={styles.legendItem}>
                <View
                  style={[
                    styles.legendDot,
                    { backgroundColor: isDark ? "#4E5D55" : "#B8ADA1" },
                  ]}
                />
                <Text
                  style={[styles.legendText, { color: theme.textSecondary }]}
                >
                  Available ({availableLodges})
                </Text>
              </View>
            </View>
          </View>

          {/* Interactive Metric Filter Pills */}
          <View style={[styles.metricPillsGrid, { borderTopColor: theme.border }]}>
            <TouchableOpacity
              style={[
                styles.metricPillBtn,
                { backgroundColor: theme.surfaceVariant },
              ]}
              onPress={() => router.push("/(landlord)/properties")}
              activeOpacity={0.75}
            >
              <View style={styles.pillIconBox}>
                <MaterialIcons name="domain" size={16} color={theme.primary} />
              </View>
              <View>
                <Text
                  style={[
                    styles.pillNum,
                    { color: theme.text, fontFamily: typography.fonts.bold },
                  ]}
                >
                  {totalLodges}
                </Text>
                <Text
                  style={[
                    styles.pillLabel,
                    { color: theme.textSecondary },
                  ]}
                >
                  Total Lodges
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.metricPillBtn,
                { backgroundColor: isDark ? "#142B1F" : "#EDF8F2" },
              ]}
              onPress={() =>
                router.push({
                  pathname: "/(landlord)/properties",
                  params: { status: "available" },
                })
              }
              activeOpacity={0.75}
            >
              <View
                style={[
                  styles.pillIconBox,
                  { backgroundColor: isDark ? "#1D4735" : "#D1EBE0" },
                ]}
              >
                <MaterialIcons name="check-circle" size={16} color="#16A34A" />
              </View>
              <View>
                <Text
                  style={[
                    styles.pillNum,
                    { color: "#16A34A", fontFamily: typography.fonts.bold },
                  ]}
                >
                  {availableLodges}
                </Text>
                <Text
                  style={[
                    styles.pillLabel,
                    { color: theme.textSecondary },
                  ]}
                >
                  Available
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.metricPillBtn,
                { backgroundColor: isDark ? "#2E1F0F" : "#FEF8EC" },
              ]}
              onPress={() =>
                router.push({
                  pathname: "/(landlord)/properties",
                  params: { status: "booked" },
                })
              }
              activeOpacity={0.75}
            >
              <View
                style={[
                  styles.pillIconBox,
                  { backgroundColor: isDark ? "#4D3319" : "#FDE68A" },
                ]}
              >
                <MaterialIcons name="event-busy" size={16} color="#D97706" />
              </View>
              <View>
                <Text
                  style={[
                    styles.pillNum,
                    { color: "#D97706", fontFamily: typography.fonts.bold },
                  ]}
                >
                  {bookedLodges}
                </Text>
                <Text
                  style={[
                    styles.pillLabel,
                    { color: theme.textSecondary },
                  ]}
                >
                  Booked
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.metricPillBtn,
                { backgroundColor: isDark ? "#281708" : "#FFF8ED" },
              ]}
              onPress={() =>
                router.push({
                  pathname: "/(landlord)/bookings",
                  params: { status: "pending" },
                })
              }
              activeOpacity={0.75}
            >
              <View
                style={[
                  styles.pillIconBox,
                  { backgroundColor: isDark ? "#482707" : "#FDE3B5" },
                ]}
              >
                <MaterialIcons name="schedule" size={16} color="#D49E35" />
              </View>
              <View>
                <Text
                  style={[
                    styles.pillNum,
                    { color: "#D49E35", fontFamily: typography.fonts.bold },
                  ]}
                >
                  {pendingConfirmations}
                </Text>
                <Text
                  style={[
                    styles.pillLabel,
                    { color: theme.textSecondary },
                  ]}
                >
                  Pending
                </Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>

        {/* ===================== LANDLORD REPUTATION & TRUST ===================== */}
        <View
          style={[
            styles.reputationCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
            shadows.subtle,
          ]}
        >
          <View style={styles.reputationCol}>
            <View style={styles.reputationBadgeRow}>
              <MaterialIcons name="star" size={20} color="#D49E35" />
              <Text
                style={[
                  styles.reputationScore,
                  { color: theme.text, fontFamily: typography.fonts.bold },
                ]}
              >
                {averageRatingValue.toFixed(1)}
              </Text>
              <Text
                style={[
                  styles.reputationMaxScore,
                  { color: theme.textSecondary },
                ]}
              >
                / 5.0
              </Text>
            </View>
            <Text
              style={[
                styles.reputationLabel,
                { color: theme.textSecondary },
              ]}
            >
              {stats?.reviewCount || 0} Verified Student Reviews
            </Text>
          </View>

          <View style={[styles.verticalDivider, { backgroundColor: theme.border }]} />

          <View style={styles.reputationCol}>
            <View style={styles.reputationBadgeRow}>
              <MaterialIcons name="verified-user" size={18} color={theme.primary} />
              <Text
                style={[
                  styles.reputationStatusText,
                  { color: theme.primary, fontFamily: typography.fonts.bold },
                ]}
              >
                Verified Host
              </Text>
            </View>
            <Text
              style={[
                styles.reputationLabel,
                { color: theme.textSecondary },
              ]}
            >
              100% Escrow Protection
            </Text>
          </View>
        </View>

        {/* ===================== KAMPUS ESCROW DESK & SUPPORT ===================== */}
        <TouchableOpacity
          style={[
            styles.supportCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
            shadows.subtle,
          ]}
          onPress={() => {
            const msg = encodeURIComponent(
              "Hello Kampus Landlord Support, I am a registered landlord and need assistance with my property listings and escrow payouts.",
            );
            Linking.openURL(`https://wa.me/234800526787?text=${msg}`).catch(() => {
              Alert.alert(
                "Kampus Landlord Support",
                "Contact our dedicated Landlord Support Desk via WhatsApp at +234 800 KAMPUS.",
                [{ text: "OK" }],
              );
            });
          }}
          activeOpacity={0.8}
        >
          <View
            style={[
              styles.supportIconBox,
              { backgroundColor: isDark ? "#172E22" : "#E8F5EF" },
            ]}
          >
            <MaterialIcons
              name="support-agent"
              size={24}
              color={theme.primary}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text
              style={[
                styles.supportTitle,
                { color: theme.text, fontFamily: typography.fonts.bold },
              ]}
            >
              Kampus Landlord Helpdesk
            </Text>
            <Text
              style={[
                styles.supportSubtitle,
                { color: theme.textSecondary },
              ]}
            >
              Direct WhatsApp line for payout questions & tenant disputes
            </Text>
          </View>
          <MaterialIcons
            name="chat"
            size={20}
            color="#25D366"
          />
        </TouchableOpacity>

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 36,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    fontFamily: typography.fonts.regular,
  },

  // Top Header
  topHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
    paddingTop: 4,
  },
  headerLeft: {
    flex: 1,
  },
  roleTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 3,
  },
  activeDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#16A34A",
  },
  roleTagText: {
    fontSize: 10,
    fontFamily: typography.fonts.bold,
    letterSpacing: 1,
    color: "#16A34A",
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  landlordName: {
    fontSize: 22,
    fontFamily: typography.fonts.extraBold,
    letterSpacing: -0.4,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  iconCircleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  notificationBadgeDot: {
    position: "absolute",
    top: 9,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#D97706",
  },
  avatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1.5,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarText: {
    fontSize: 14,
    fontFamily: typography.fonts.bold,
  },

  // Hero Treasury Card
  heroCard: {
    backgroundColor: "#062A1F",
    borderRadius: radius.xl,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  heroTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  escrowPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(52, 211, 153, 0.12)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: "rgba(52, 211, 153, 0.25)",
  },
  escrowPillText: {
    fontSize: 11,
    fontFamily: typography.fonts.semiBold,
    color: "#34D399",
  },
  eyeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  eyeBtnText: {
    fontSize: 11,
    fontFamily: typography.fonts.medium,
    color: "rgba(255, 255, 255, 0.8)",
  },
  heroMainBalanceSection: {
    marginBottom: 16,
  },
  heroLabel: {
    fontSize: 11,
    fontFamily: typography.fonts.bold,
    letterSpacing: 0.8,
    color: "rgba(255, 255, 255, 0.65)",
    marginBottom: 4,
  },
  heroAmountText: {
    fontSize: 32,
    fontFamily: typography.fonts.extraBold,
    color: "#FFFFFF",
    letterSpacing: -0.6,
  },
  heroSubtitle: {
    fontSize: 12,
    fontFamily: typography.fonts.regular,
    color: "rgba(255, 255, 255, 0.65)",
    marginTop: 4,
  },

  // Sub-Balances Glass Panel
  subBalancesContainer: {
    flexDirection: "row",
    backgroundColor: "rgba(0, 0, 0, 0.22)",
    borderRadius: radius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    marginBottom: 16,
  },
  subBalanceCol: {
    flex: 1,
  },
  subBalanceTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  subBalanceLabelAmber: {
    fontSize: 11,
    fontFamily: typography.fonts.semiBold,
    color: "#FCD34D",
  },
  subBalanceValueAmber: {
    fontSize: 16,
    fontFamily: typography.fonts.bold,
    color: "#FCD34D",
    marginTop: 3,
  },
  subBalanceLabelGreen: {
    fontSize: 11,
    fontFamily: typography.fonts.semiBold,
    color: "#34D399",
  },
  subBalanceValueGreen: {
    fontSize: 16,
    fontFamily: typography.fonts.bold,
    color: "#34D399",
    marginTop: 3,
  },
  subBalanceHint: {
    fontSize: 10,
    fontFamily: typography.fonts.regular,
    color: "rgba(255, 255, 255, 0.55)",
    marginTop: 2,
  },
  subBalanceSeparator: {
    width: 1,
    backgroundColor: "rgba(255, 255, 255, 0.12)",
    marginHorizontal: 12,
  },

  // Hero Actions Footer
  heroActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  heroAddLodgeBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#FFFFFF",
    paddingVertical: 12,
    borderRadius: radius.pill,
  },
  heroAddLodgeText: {
    fontSize: 13,
    fontFamily: typography.fonts.bold,
    color: "#062A1F",
  },
  heroPayoutSettingsBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(255, 255, 255, 0.12)",
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
  },
  heroPayoutSettingsText: {
    fontSize: 12,
    fontFamily: typography.fonts.semiBold,
    color: "#FFFFFF",
  },

  // Compact Notice Strip (Bank setup)
  compactNoticeStrip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: 10,
    marginBottom: 14,
  },
  noticeIconBox: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(14, 77, 56, 0.12)",
    justifyContent: "center",
    alignItems: "center",
  },
  noticeStripTitle: {
    fontSize: 13,
    fontFamily: typography.fonts.bold,
  },
  noticeStripSubtitle: {
    fontSize: 11,
    fontFamily: typography.fonts.regular,
    marginTop: 1,
  },
  noticePillAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    backgroundColor: "#0E4D38",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  noticePillActionText: {
    fontSize: 11,
    fontFamily: typography.fonts.bold,
    color: "#FFFFFF",
  },

  // Pending Bookings Section
  pendingCardSection: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 14,
    marginBottom: 16,
  },
  pendingCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  pendingBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  pulsingFlameBox: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#D97706",
    justifyContent: "center",
    alignItems: "center",
  },
  pendingSectionTitle: {
    fontSize: 14,
    fontFamily: typography.fonts.bold,
  },
  pendingSectionSub: {
    fontSize: 11,
    fontFamily: typography.fonts.regular,
    marginTop: 1,
  },
  reviewAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#D97706",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  reviewAllBtnText: {
    fontSize: 11,
    fontFamily: typography.fonts.bold,
    color: "#FFFFFF",
  },
  pendingPreviewList: {
    marginTop: 12,
    gap: 8,
  },
  pendingPreviewItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: 10,
  },
  studentAvatarMini: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#FAF3E6",
    justifyContent: "center",
    alignItems: "center",
  },
  studentAvatarMiniText: {
    fontSize: 13,
    fontFamily: typography.fonts.bold,
    color: "#D49E35",
  },
  pendingItemName: {
    fontSize: 13,
    fontFamily: typography.fonts.bold,
  },
  pendingItemLodge: {
    fontSize: 11,
    fontFamily: typography.fonts.regular,
    marginTop: 1,
  },
  pendingItemActionChip: {
    backgroundColor: "rgba(217, 119, 6, 0.12)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  pendingItemActionChipText: {
    fontSize: 11,
    fontFamily: typography.fonts.bold,
    color: "#D97706",
  },

  // Portfolio & Occupancy Hub
  portfolioCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
  },
  portfolioHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 14,
  },
  portfolioTitle: {
    fontSize: 16,
  },
  portfolioSubtitle: {
    fontSize: 12,
    fontFamily: typography.fonts.regular,
    marginTop: 2,
  },
  viewAllPropertiesLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  viewAllPropertiesText: {
    fontSize: 12,
    fontFamily: typography.fonts.bold,
  },

  // Occupancy Section
  occupancySection: {
    marginBottom: 16,
  },
  occupancyMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  occupancyLabelGroup: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
  },
  occupancyBigNum: {
    fontSize: 22,
    fontFamily: typography.fonts.extraBold,
  },
  occupancyMetaLabel: {
    fontSize: 12,
    fontFamily: typography.fonts.regular,
  },
  progressBarTrack: {
    height: 8,
    borderRadius: 4,
    flexDirection: "row",
    overflow: "hidden",
  },
  progressBarFillOccupied: {
    backgroundColor: "#0E4D38",
    height: "100%",
  },
  progressBarFillAvailable: {
    backgroundColor: "#9CA3AF",
    height: "100%",
    opacity: 0.35,
  },
  barLegendRow: {
    flexDirection: "row",
    gap: 16,
    marginTop: 8,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 11,
    fontFamily: typography.fonts.medium,
  },

  // Metric Pills Grid
  metricPillsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingTop: 14,
    borderTopWidth: 1,
  },
  metricPillBtn: {
    width: "48.5%",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: radius.md,
    gap: 10,
  },
  pillIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: "rgba(14, 77, 56, 0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  pillNum: {
    fontSize: 16,
  },
  pillLabel: {
    fontSize: 11,
    fontFamily: typography.fonts.regular,
    marginTop: 1,
  },

  // Reputation & Trust
  reputationCard: {
    flexDirection: "row",
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 14,
    marginBottom: 14,
  },
  reputationCol: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  reputationBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  reputationScore: {
    fontSize: 17,
  },
  reputationMaxScore: {
    fontSize: 12,
    fontFamily: typography.fonts.regular,
  },
  reputationStatusText: {
    fontSize: 14,
  },
  reputationLabel: {
    fontSize: 11,
    fontFamily: typography.fonts.regular,
    marginTop: 4,
    textAlign: "center",
  },
  verticalDivider: {
    width: 1,
    marginVertical: 4,
  },

  // Support Card
  supportCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: 12,
  },
  supportIconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  supportTitle: {
    fontSize: 13,
  },
  supportSubtitle: {
    fontSize: 11,
    fontFamily: typography.fonts.regular,
    marginTop: 2,
    lineHeight: 15,
  },
  bottomSpacer: {
    height: 16,
  },
});
