import { radius, shadows, spacing, typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { MaterialIcons } from "@expo/vector-icons";
import React from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

interface EscrowExplainerModalProps {
  visible: boolean;
  onClose: () => void;
}

export const EscrowExplainerModal: React.FC<EscrowExplainerModalProps> = ({
  visible,
  onClose,
}) => {
  const { theme, isDark } = useTheme();

  const steps = [
    {
      icon: "account-balance" as const,
      title: "1. Payment Status",
      subtitle:
        "Kampus records your payment after the provider confirms it. Kampus receives the payment through Flutterwave and delays landlord payout until inspection approval or a reviewed dispute decision. Flutterwave processes payments and does not provide escrow.",
      badge: "Provider Confirmed",
    },
    {
      icon: "fact-check" as const,
      title: "2. Inspect the Room",
      subtitle:
        "Inspect within 3 calendar days from your move-in date. You can defer one day at a time for ₦1,000, up to 4 times and 7 days in total. Your booking shows the exact deadline.",
      badge: "Deadline in Booking",
    },
    {
      icon: "vpn-key" as const,
      title: "3. Approve the Room",
      subtitle:
        "Share the unique inspection code with the host only after you have inspected the room and received the keys. The host enters it to record approval and queue payout processing.",
      badge: "Student Code, Host Entry",
    },
    {
      icon: "shield" as const,
      title: "4. Dispute Review",
      subtitle:
        "If there is a problem, open a dispute from your booking. This pauses payout decisions in Kampus while support reviews the case; it does not itself freeze or reverse a provider charge.",
      badge: "Support Review",
    },
    {
      icon: "handshake" as const,
      title: "5. Payout Processing",
      subtitle:
        "After inspection approval, Kampus pays the host once settlement and balance checks pass. If you have not inspected by day 7, Kampus reviews the booking and keeps payout paused.",
      badge: "No Automatic Release",
    },
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <SafeAreaView edges={["bottom"]} style={styles.sheetContainer}>
          <View
            style={[
              styles.contentCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
              shadows.float,
            ]}
          >
            {/* Modal Handle */}
            <View style={styles.handleRow}>
              <View
                style={[
                  styles.sheetHandle,
                  { backgroundColor: isDark ? "#4B5563" : "#D1D5DB" },
                ]}
              />
            </View>

            {/* Header */}
            <View style={styles.header}>
              <View style={styles.headerTitleRow}>
                <View
                  style={[
                    styles.shieldBadge,
                    { backgroundColor: theme.primaryLight },
                  ]}
                >
                  <MaterialIcons
                    name="verified-user"
                    size={24}
                    color={theme.primary}
                  />
                </View>
                <View style={styles.titleTextWrap}>
                  <Text style={[styles.title, { color: theme.text }]}>
                    Kampus Booking Protection
                  </Text>
                  <Text
                    style={[styles.subtitle, { color: theme.textSecondary }]}
                  >
                    Pay, inspect, then approve landlord payout
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                onPress={onClose}
                style={[
                  styles.closeBtn,
                  {
                    backgroundColor: theme.surfaceBackground,
                    borderColor: theme.border,
                  },
                ]}
                activeOpacity={0.7}
              >
                <MaterialIcons name="close" size={20} color={theme.text} />
              </TouchableOpacity>
            </View>

            {/* Trust Pill */}
            <View
              style={[
                styles.trustPill,
                {
                  backgroundColor: isDark ? theme.primarySubtle : theme.infoLight,
                  borderColor: isDark ? "#1E4733" : "#D3ECFA",
                },
              ]}
            >
              <MaterialIcons name="lock" size={16} color={theme.primary} />
              <Text style={[styles.trustPillText, { color: theme.primary }]}>
                Payment Status • Inspection Code • Dispute Review
              </Text>
            </View>

            {/* Step list */}
            <ScrollView
              style={styles.scrollList}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
            >
              {steps.map((step, index) => (
                <View
                  key={index}
                  style={[
                    styles.stepCard,
                    {
                      backgroundColor: isDark
                        ? theme.surfaceVariant
                        : "#FDFCFB",
                      borderColor: theme.borderLight,
                    },
                  ]}
                >
                  <View style={styles.stepHeader}>
                    <View
                      style={[
                        styles.stepIconWrap,
                        { backgroundColor: theme.primaryLight },
                      ]}
                    >
                      <MaterialIcons
                        name={step.icon}
                        size={18}
                        color={theme.primary}
                      />
                    </View>
                    <Text
                      style={[
                        styles.stepTitle,
                        {
                          color: theme.text,
                          fontFamily: typography.fonts.bold,
                        },
                      ]}
                    >
                      {step.title}
                    </Text>
                  </View>

                  <Text
                    style={[
                      styles.stepSubtitle,
                      {
                        color: theme.textSecondary,
                        fontFamily: typography.fonts.regular,
                      },
                    ]}
                  >
                    {step.subtitle}
                  </Text>

                  <View style={styles.badgeWrapper}>
                    <View
                      style={[
                        styles.miniBadge,
                        {
                          backgroundColor: isDark ? "#2A2A1A" : "#FBF5E8",
                          borderColor: theme.gold,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.miniBadgeText,
                          { color: theme.accentText },
                        ]}
                      >
                        {step.badge}
                      </Text>
                    </View>
                  </View>
                </View>
              ))}

              <View
                style={[
                  styles.mediationNote,
                  {
                    backgroundColor: theme.surfaceBackground,
                    borderColor: theme.borderLight,
                  },
                ]}
              >
                <MaterialIcons
                  name="support-agent"
                  size={20}
                  color={theme.primary}
                />
                <Text
                  style={[styles.mediationText, { color: theme.textSecondary }]}
                >
                  Need arbitration or have questions? Kampus Housing Support is
                  available 24/7 to inspect properties and resolve disputes.
                </Text>
              </View>
            </ScrollView>

            {/* Bottom Button */}
            <View
              style={[
                styles.footer,
                {
                  borderTopColor: theme.borderLight,
                  backgroundColor: theme.surface,
                },
              ]}
            >
              <TouchableOpacity
                style={[
                  styles.confirmBtn,
                  { backgroundColor: theme.primary },
                  shadows.subtle,
                ]}
                onPress={onClose}
                activeOpacity={0.85}
              >
                <MaterialIcons name="check" size={20} color={theme.buttonText} />
                <Text
                  style={[
                    styles.confirmBtnText,
                    { color: theme.buttonText, fontFamily: typography.fonts.bold },
                  ]}
                >
                  Got It
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    justifyContent: "flex-end",
  },
  sheetContainer: {
    maxHeight: "90%",
  },
  contentCard: {
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    borderWidth: 1,
    paddingTop: spacing.xs,
    overflow: "hidden",
  },
  handleRow: {
    alignItems: "center",
    paddingVertical: spacing.xs,
  },
  sheetHandle: {
    width: 44,
    height: 5,
    borderRadius: radius.pill,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  headerTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    flex: 1,
  },
  shieldBadge: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  titleTextWrap: {
    flex: 1,
  },
  title: {
    fontSize: typography.sizes.h3,
    fontFamily: typography.fonts.bold,
  },
  subtitle: {
    fontSize: typography.sizes.caption,
    marginTop: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: spacing.sm,
  },
  trustPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    marginHorizontal: spacing.xl,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    marginBottom: spacing.md,
  },
  trustPillText: {
    fontSize: typography.sizes.caption,
    fontFamily: typography.fonts.semiBold,
  },
  scrollList: {
    maxHeight: 460,
  },
  scrollContent: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.lg,
    gap: spacing.md,
  },
  stepCard: {
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  stepHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  stepIconWrap: {
    width: 30,
    height: 30,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  stepTitle: {
    fontSize: typography.sizes.body,
    flex: 1,
  },
  stepSubtitle: {
    fontSize: typography.sizes.bodySm,
    lineHeight: typography.lineHeights.bodySm,
    marginTop: 2,
  },
  badgeWrapper: {
    flexDirection: "row",
    marginTop: spacing.sm,
  },
  miniBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.xs,
    borderWidth: 1,
  },
  miniBadgeText: {
    fontSize: typography.sizes.micro,
    fontFamily: typography.fonts.bold,
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  mediationNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  mediationText: {
    fontSize: typography.sizes.caption,
    lineHeight: typography.lineHeights.caption,
    flex: 1,
    fontFamily: typography.fonts.regular,
  },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
  },
  confirmBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
  },
  confirmBtnText: {
    color: "#FFFFFF",
    fontSize: typography.sizes.body,
  },
});
