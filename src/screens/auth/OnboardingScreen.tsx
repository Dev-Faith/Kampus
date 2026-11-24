/**
 * Onboarding Carousel - Industry-grade value propositions introduction
 * Features tangible visual proof mockups, instant guest discovery on Skip, and tactile haptics.
 */

import { Button } from "@/components/ui";
import { radius, shadows, typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { StorageService } from "@/services/storage.service";
import { useAppDispatch } from "@/store/hooks";
import { setOnboardingCompleted } from "@/store/slices/authSlice";
import { MaterialIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import Animated, { FadeInDown } from "react-native-reanimated";
import React, { useRef, useState } from "react";
import {
  Dimensions,
  FlatList,
  type FlatListInstance,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const { width } = Dimensions.get("window");

type SlideType = "inspected_lodge" | "escrow_vault" | "verified_amenities";

interface OnboardingSlide {
  id: string;
  type: SlideType;
  badge: string;
  title: string;
  subtitle: string;
  description: string;
  accentColor: string;
}

const ONBOARDING_SLIDES: OnboardingSlide[] = [
  {
    id: "1",
    type: "inspected_lodge",
    badge: "CHECKED BY KAMPUS",
    title: "Find a lodge with confidence",
    subtitle: "Clear details, reviewed hosts",
    description:
      "Browse rooms and lodges near campus. Compare prices, amenities and host details before booking.",
    accentColor: "#201B17",
  },
  {
    id: "2",
    type: "escrow_vault",
    badge: "PAYMENT STATUS",
    title: "Rent with clear steps",
    subtitle: "Payment held while you inspect",
    description:
      "Kampus records provider-confirmed payment and tracks inspection status. Fund custody and settlement follow the payment provider's arrangement.",
    accentColor: "#D49E35",
  },
  {
    id: "3",
    type: "verified_amenities",
    badge: "SEE THE DETAILS",
    title: "Know what comes with the room",
    subtitle: "Amenities checked before you book",
    description:
      "Review power, water and security details before you decide. Contact the host if there is anything you would like to confirm.",
    accentColor: "#1B7A5A",
  },
];

const OnboardingScreen: React.FC = () => {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { theme, isDark } = useTheme();
  const [currentIndex, setCurrentIndex] = useState(0);
  const flatListRef = useRef<FlatListInstance>(null);

  const markOnboardingCompleted = async () => {
    try {
      await StorageService.setOnboardingCompleted(true);
    } catch (error) {
      console.debug(
        "Storage unavailable during onboarding, continuing anyway",
        error,
      );
    }
    dispatch(setOnboardingCompleted(true));
  };

  /**
   * Industry Standard: Skip is a fast escape hatch to immediate Value (Discovery Feed).
   * It drops the student directly into the lodge listings without a forced registration wall.
   */
  const handleSkip = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    await markOnboardingCompleted();
    router.replace("/(tabs)");
  };

  const handleNext = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (currentIndex < ONBOARDING_SLIDES.length - 1) {
      flatListRef.current?.scrollToIndex({
        index: currentIndex + 1,
        animated: true,
      });
    } else {
      await markOnboardingCompleted();
      router.push("/(auth)/role-selection");
    }
  };

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = Math.round(event.nativeEvent.contentOffset.x / width);
    if (index !== currentIndex && index >= 0 && index < ONBOARDING_SLIDES.length) {
      setCurrentIndex(index);
      Haptics.selectionAsync().catch(() => {});
    }
  };

  // Render tangible visual mockup for each slide
  const renderSlideMockup = (type: SlideType) => {
    switch (type) {
      case "inspected_lodge":
        return (
          <View
            style={[
              styles.mockCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.cardBorder,
              },
            ]}
          >
            {/* Mock Lodge Visual Header */}
            <View
              style={[
                styles.mockHeaderBanner,
                {
                  backgroundColor: theme.primaryLight,
                  borderBottomColor: theme.primarySubtle,
                },
              ]}
            >
              <View style={styles.mockBadgeRow}>
                <View
                  style={[
                    styles.mockVerifyPill,
                    {
                      backgroundColor: theme.infoLight,
                      borderColor: theme.primarySubtle,
                    },
                  ]}
                >
                  <MaterialIcons
                    name="verified"
                    size={14}
                    color={theme.info}
                  />
                  <Text
                    style={[
                      styles.mockVerifyPillText,
                      { color: theme.info },
                    ]}
                  >
                    PHYSICALLY INSPECTED
                  </Text>
                </View>
                <View
                  style={[
                    styles.mockRatingPill,
                    { backgroundColor: isDark ? "#2A200B" : "#FBF5E8" },
                  ]}
                >
                  <MaterialIcons name="star" size={13} color="#D49E35" />
                  <Text
                    style={[
                      styles.mockRatingText,
                      { color: isDark ? "#FBBF24" : "#A67417" },
                    ]}
                  >
                    4.9
                  </Text>
                </View>
              </View>

              <View style={styles.mockBuildingVisual}>
                <Image
                  source={require("../../../assets/img/sky_palace.jpg")}
                  style={styles.mockBuildingImage}
                  contentFit="cover"
                  transition={240}
                />
                <View style={styles.mockPhotoCaption}>
                  <MaterialIcons name="verified" size={13} color="#FFFFFF" />
                  <Text style={styles.mockPhotoCaptionText}>
                    Listing photos
                  </Text>
                </View>
              </View>
            </View>

            {/* Lodge Content */}
            <View style={styles.mockBody}>
              <View style={styles.mockTitleRow}>
                <Text
                  style={[
                    styles.mockLodgeTitle,
                    {
                      color: theme.text,
                      fontFamily: typography.fonts.bold,
                    },
                  ]}
                >
                  Emerald Crest Lodge
                </Text>
                <Text
                  style={[
                    styles.mockPrice,
                    {
                      color: theme.primary,
                      fontFamily: typography.fonts.extraBold,
                    },
                  ]}
                >
                  ₦380k
                  <Text
                    style={[
                      styles.mockPriceUnit,
                      { color: theme.textTertiary },
                    ]}
                  >
                    /yr
                  </Text>
                </Text>
              </View>

              <View style={styles.mockMetaRow}>
                <MaterialIcons
                  name="location-on"
                  size={14}
                  color={theme.primary}
                />
                <Text
                  style={[
                    styles.mockLocation,
                    {
                      color: theme.textSecondary,
                      fontFamily: typography.fonts.medium,
                    },
                  ]}
                >
                  University Main Gate • 3 min walk
                </Text>
              </View>

              <View
                style={[
                  styles.mockInspectionFooter,
                  {
                    backgroundColor: theme.surfaceMuted,
                    borderColor: theme.border,
                  },
                ]}
              >
                <MaterialIcons
                  name="shield"
                  size={14}
                  color={theme.primary}
                />
                <Text
                  style={[
                    styles.mockInspectionText,
                    {
                      color: theme.textSecondary,
                      fontFamily: typography.fonts.regular,
                    },
                  ]}
                >
                  Verified listings with clear booking payment and inspection status
                </Text>
              </View>
            </View>
          </View>
        );

      case "escrow_vault":
        return (
          <View
            style={[
              styles.mockCard,
              {
                backgroundColor: theme.surface,
                borderColor: isDark ? "#3B2E15" : "#EEDBB0",
              },
            ]}
          >
            {/* Escrow Header */}
            <View
              style={[
                styles.mockHeaderBanner,
                {
                  backgroundColor: isDark ? "#281E0D" : "#FBF5E8",
                  borderBottomColor: isDark ? "#453416" : "#EEDBB0",
                },
              ]}
            >
              <View style={styles.vaultHeaderRow}>
                <View
                  style={[
                    styles.vaultIconCircle,
                    { backgroundColor: isDark ? "#3E2E14" : "#F3E3C3" },
                  ]}
                >
                  <MaterialIcons name="lock" size={20} color={theme.accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.vaultHeaderText,
                      {
                        color: theme.accentText,
                        fontFamily: typography.fonts.bold,
                      },
                    ]}
                  >
                    PAYMENT & INSPECTION STATUS
                  </Text>
                  <Text
                    style={[
                      styles.vaultSubheaderText,
                      {
                        color: theme.textTertiary,
                        fontFamily: typography.fonts.regular,
                      },
                    ]}
                  >
                    100% Regulated Trust Account
                  </Text>
                </View>
                <View
                  style={[
                    styles.vaultLockStatus,
                    {
                      backgroundColor: isDark ? "#122B1E" : "#E4F5EB",
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.vaultLockStatusText,
                      { color: isDark ? "#34D399" : "#201B17" },
                    ]}
                  >
                    LOCKED
                  </Text>
                </View>
              </View>
            </View>

            {/* Escrow Body */}
            <View style={styles.mockBody}>
              <View style={styles.vaultAmountBox}>
                <Text
                  style={[
                    styles.vaultAmountLabel,
                    {
                      color: theme.textSecondary,
                      fontFamily: typography.fonts.medium,
                    },
                  ]}
                >
                  Student Rent in Safe Custody
                </Text>
                <Text
                  style={[
                    styles.vaultAmountValue,
                    {
                      color: theme.text,
                      fontFamily: typography.fonts.extraBold,
                    },
                  ]}
                >
                  ₦450,000
                  <Text style={{ fontSize: 13, color: theme.textTertiary }}>
                    .00
                  </Text>
                </Text>
              </View>

              {/* 3 Step Flow */}
              <View style={styles.escrowStepsRow}>
                <View style={styles.escrowStep}>
                  <View
                    style={[
                      styles.escrowStepCircle,
                      {
                        backgroundColor: isDark ? "#132D20" : "#EAF1EB",
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.escrowStepNum,
                        { color: theme.primary },
                      ]}
                    >
                      1
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.escrowStepLabel,
                      { color: theme.textSecondary },
                    ]}
                  >
                    You Pay Safe
                  </Text>
                </View>

                <MaterialIcons
                  name="arrow-forward"
                  size={14}
                  color={theme.textTertiary}
                />

                <View style={styles.escrowStep}>
                  <View
                    style={[
                      styles.escrowStepCircle,
                      {
                        backgroundColor: isDark ? "#2A200B" : "#FBF5E8",
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.escrowStepNum,
                        { color: theme.accent },
                      ]}
                    >
                      2
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.escrowStepLabel,
                      { color: theme.textSecondary },
                    ]}
                  >
                    Inspect Lodge
                  </Text>
                </View>

                <MaterialIcons
                  name="arrow-forward"
                  size={14}
                  color={theme.textTertiary}
                />

                <View style={styles.escrowStep}>
                  <View
                    style={[
                      styles.escrowStepCircle,
                      {
                        backgroundColor: isDark ? "#132D20" : "#EAF1EB",
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.escrowStepNum,
                        { color: theme.primary },
                      ]}
                    >
                      3
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.escrowStepLabel,
                      { color: theme.textSecondary },
                    ]}
                  >
                    Keys Handed
                  </Text>
                </View>
              </View>
            </View>
          </View>
        );

      case "verified_amenities":
        return (
          <View
            style={[
              styles.mockCard,
              {
                backgroundColor: theme.surface,
                borderColor: isDark ? "#1E3B2C" : "#D4E8DD",
              },
            ]}
          >
            {/* Checklist Header */}
            <View
              style={[
                styles.mockHeaderBanner,
                {
                  backgroundColor: isDark ? theme.primarySubtle : theme.infoLight,
                  borderBottomColor: isDark ? "#2A342D" : "#D3ECFA",
                },
              ]}
            >
              <View style={styles.checklistHeaderRow}>
                <MaterialIcons
                  name="fact-check"
                  size={20}
                  color={theme.primary}
                />
                <Text
                  style={[
                    styles.checklistHeaderText,
                    {
                      color: theme.text,
                      fontFamily: typography.fonts.bold,
                    },
                  ]}
                >
                  Live Amenity Inspection Audit
                </Text>
                <View
                  style={[
                    styles.mockVerifyPill,
                    {
                      backgroundColor: isDark ? "#0D3D2A" : "#D6F2E2",
                      borderColor: isDark ? "#2B6282" : "#B4DFFA",
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.mockVerifyPillText,
                      { color: isDark ? "#34D399" : "#201B17" },
                    ]}
                  >
                    PASSED
                  </Text>
                </View>
              </View>
            </View>

            {/* Checklist Grid */}
            <View style={styles.mockBody}>
              <View style={styles.amenitiesGrid}>
                {[
                  {
                    icon: "bolt" as const,
                    title: "24/7 Power",
                    desc: "Solar + Generator",
                  },
                  {
                    icon: "water-drop" as const,
                    title: "Borehole Water",
                    desc: "Constant Pressure",
                  },
                  {
                    icon: "security" as const,
                    title: "Gated Security",
                    desc: "Uniformed Guard",
                  },
                  {
                    icon: "wifi" as const,
                    title: "Broadband",
                    desc: "Campus Fiber Ready",
                  },
                ].map((item, idx) => (
                  <View
                    key={idx}
                    style={[
                      styles.amenityTile,
                      {
                        backgroundColor: isDark ? "#38271F" : "#F4F2ED",
                        borderColor: isDark ? "#1A382A" : "#E2EFE7",
                      },
                    ]}
                  >
                    <MaterialIcons
                      name={item.icon}
                      size={18}
                      color={theme.primary}
                    />
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.amenityTitle,
                          {
                            color: theme.text,
                            fontFamily: typography.fonts.semiBold,
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {item.title}
                      </Text>
                      <Text
                        style={[
                          styles.amenityDesc,
                          {
                            color: theme.textTertiary,
                            fontFamily: typography.fonts.regular,
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {item.desc}
                      </Text>
                    </View>
                    <MaterialIcons
                      name="check-circle"
                      size={16}
                      color={isDark ? "#34D399" : "#201B17"}
                    />
                  </View>
                ))}
              </View>
            </View>
          </View>
        );
    }
  };

  const renderSlide = ({ item }: { item: OnboardingSlide }) => (
    <View style={[styles.slide, { width }]}>
      {/* Tangible Mockup Visual Preview Component */}
      <Animated.View entering={FadeInDown.duration(360)} style={styles.visualContainer}>
        {renderSlideMockup(item.type)}
      </Animated.View>

      {/* Pill Badge */}
      <View
        style={[
          styles.badgePill,
          {
            backgroundColor: isDark ? "#232616" : "#FBF5E8",
            borderColor: isDark ? "#453818" : "#EEDBB0",
          },
        ]}
      >
        <Text
          style={[
            styles.badgeText,
            {
              color: isDark ? "#FBBF24" : "#A67417",
              fontFamily: typography.fonts.bold,
            },
          ]}
        >
          {item.badge}
        </Text>
      </View>

      {/* Typography Hierarchy */}
      <Text
        style={[
          styles.title,
          {
            color: theme.text,
            fontFamily: typography.fonts.extraBold,
          },
        ]}
      >
        {item.title}
      </Text>

      <Text
        style={[
          styles.subtitle,
          {
                  color: theme.info,
            fontFamily: typography.fonts.semiBold,
          },
        ]}
      >
        {item.subtitle}
      </Text>

      <Text
        style={[
          styles.description,
          {
            color: theme.textSecondary,
            fontFamily: typography.fonts.regular,
          },
        ]}
      >
        {item.description}
      </Text>
    </View>
  );

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      {/* Top Header Row with Skip Action */}
      <View style={styles.topHeader}>
        <View style={styles.brandRow}>
          <MaterialIcons name="roofing" size={24} color={theme.primary} />
          <Text
            style={[
              styles.brandTitle,
              {
                color: theme.text,
                fontFamily: typography.fonts.extraBold,
              },
            ]}
          >
            Kampus
          </Text>
        </View>

        <TouchableOpacity
          onPress={handleSkip}
          style={[
            styles.skipPill,
            {
                backgroundColor: theme.primaryLight,
                borderColor: theme.primarySubtle,
            },
          ]}
          activeOpacity={0.7}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Text
            style={[
              styles.skipPillText,
              {
                color: theme.info,
                fontFamily: typography.fonts.bold,
              },
            ]}
          >
            Skip to Lodges
          </Text>
          <MaterialIcons name="chevron-right" size={16} color={theme.info} />
        </TouchableOpacity>
      </View>

      {/* Main Slide Carousel */}
      <FlatList
        ref={flatListRef}
        data={ONBOARDING_SLIDES}
        renderItem={renderSlide}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        scrollEventThrottle={16}
        onScroll={handleScroll}
        showsHorizontalScrollIndicator={false}
      />

      {/* Bottom Controls */}
      <View style={styles.bottomContainer}>
        {/* Dynamic Expanding Pill Indicators */}
        <View style={styles.dotsContainer}>
          {ONBOARDING_SLIDES.map((_, index) => {
            const isActive = index === currentIndex;
            return (
              <View
                key={index}
                style={[
                  styles.dot,
                  {
                    width: isActive ? 28 : 8,
                    backgroundColor: isActive
                      ? theme.primary
                      : isDark
                        ? "#2D3B33"
                        : theme.border,
                  },
                ]}
              />
            );
          })}
        </View>

        {/* Action Buttons */}
        <View style={styles.buttonContainer}>
          <TouchableOpacity
            onPress={handleSkip}
            style={[
              styles.guestExploreButton,
              {
                borderColor: theme.border,
                backgroundColor: theme.surface,
              },
            ]}
            activeOpacity={0.75}
          >
            <Text
              style={[
                styles.guestExploreText,
                {
                  color: theme.textSecondary,
                  fontFamily: typography.fonts.semiBold,
                },
              ]}
            >
              Explore as Guest
            </Text>
          </TouchableOpacity>

          <Button
            title={
              currentIndex === ONBOARDING_SLIDES.length - 1
                ? "Get Started"
                : "Next"
            }
            variant="primary"
            size="md"
            iconRight={
              <MaterialIcons
                name="arrow-forward"
                size={18}
                color={theme.buttonText}
              />
            }
            onPress={handleNext}
            style={styles.nextButton}
          />
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 8,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  brandTitle: {
    fontSize: 20,
    letterSpacing: -0.5,
  },
  skipPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
    gap: 2,
  },
  skipPillText: {
    fontSize: 12,
  },
  slide: {
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 28,
  },
  visualContainer: {
    width: "100%",
    maxWidth: 340,
    marginBottom: 18,
    alignItems: "center",
  },
  // Mock Cards Common
  mockCard: {
    width: "100%",
    borderRadius: radius.lg,
    borderWidth: 1,
    overflow: "hidden",
    ...shadows.md,
  },
  mockHeaderBanner: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  mockBadgeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  mockVerifyPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  mockVerifyPillText: {
    fontSize: 10,
    fontFamily: typography.fonts.bold,
    letterSpacing: 0.5,
  },
  mockRatingPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  mockRatingText: {
    fontSize: 11,
    fontFamily: typography.fonts.bold,
  },
  mockBuildingVisual: {
    height: 118,
    position: "relative",
    overflow: "hidden",
  },
  mockBuildingImage: {
    width: "100%",
    height: "100%",
  },
  mockPhotoCaption: {
    position: "absolute",
    left: 10,
    bottom: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: "rgba(11, 22, 30, 0.72)",
  },
  mockPhotoCaptionText: {
    fontSize: 10,
    color: "#FFFFFF",
    fontFamily: typography.fonts.medium,
  },
  mockBody: {
    padding: 16,
  },
  mockTitleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  mockLodgeTitle: {
    fontSize: 16,
  },
  mockPrice: {
    fontSize: 16,
  },
  mockPriceUnit: {
    fontSize: 11,
  },
  mockMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 12,
  },
  mockLocation: {
    fontSize: 12,
  },
  mockInspectionFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  mockInspectionText: {
    fontSize: 11,
  },
  // Escrow Vault Mock Styles
  vaultHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  vaultIconCircle: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  vaultHeaderText: {
    fontSize: 12,
    letterSpacing: 0.5,
  },
  vaultSubheaderText: {
    fontSize: 11,
  },
  vaultLockStatus: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  vaultLockStatusText: {
    fontSize: 9,
    fontFamily: typography.fonts.bold,
    letterSpacing: 0.5,
  },
  vaultAmountBox: {
    alignItems: "center",
    marginBottom: 16,
  },
  vaultAmountLabel: {
    fontSize: 12,
    marginBottom: 4,
  },
  vaultAmountValue: {
    fontSize: 26,
    letterSpacing: -0.5,
  },
  escrowStepsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 8,
  },
  escrowStep: {
    alignItems: "center",
    gap: 4,
  },
  escrowStepCircle: {
    width: 26,
    height: 26,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  escrowStepNum: {
    fontSize: 12,
    fontFamily: typography.fonts.bold,
  },
  escrowStepLabel: {
    fontSize: 10,
    fontFamily: typography.fonts.medium,
  },
  // Checklist Mock Styles
  checklistHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  checklistHeaderText: {
    fontSize: 12,
  },
  amenitiesGrid: {
    gap: 8,
  },
  amenityTile: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  amenityTitle: {
    fontSize: 12,
  },
  amenityDesc: {
    fontSize: 10,
  },
  // Slide Typography
  badgePill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
    marginBottom: 10,
  },
  badgeText: {
    fontSize: 11,
    letterSpacing: 0.8,
  },
  title: {
    fontSize: 24,
    marginBottom: 6,
    textAlign: "center",
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 14,
    marginBottom: 10,
    textAlign: "center",
  },
  description: {
    fontSize: 13,
    textAlign: "center",
    lineHeight: 20,
    maxWidth: 320,
  },
  bottomContainer: {
    paddingBottom: 32,
    paddingHorizontal: 24,
  },
  dotsContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 24,
    height: 8,
  },
  dot: {
    height: 8,
    borderRadius: 4,
    marginHorizontal: 4,
  },
  buttonContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  guestExploreButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
    minHeight: 46,
  },
  guestExploreText: {
    fontSize: 13,
  },
  nextButton: {
    flex: 1.2,
  },
});

export default OnboardingScreen;
