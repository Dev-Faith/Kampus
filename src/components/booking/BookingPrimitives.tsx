import { typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { MaterialIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import React, { type ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

type Icon = ComponentProps<typeof MaterialIcons>["name"];
type Tone = "clay" | "sage" | "gold" | "danger" | "neutral";

export const getBookingPalette = (isDark: boolean) =>
  isDark
    ? {
        forest: "#203126",
        forestBorder: "#35483A",
        forestText: "#F4F1EA",
        forestMuted: "#B0B0A7",
        forestAccent: "#F0A181",
        clay: "#38271F",
        clayBorder: "#56392D",
        claySoft: "#30241F",
        clayText: "#F0A181",
        connector: "#425548",
      }
    : {
        forest: "#213B2D",
        forestBorder: "#3B5544",
        forestText: "#F5F0E6",
        forestMuted: "#C3CFC2",
        forestAccent: "#E5C2A9",
        clay: "#E5C2A9",
        clayBorder: "#D5AA8E",
        claySoft: "#F4DECD",
        clayText: "#64412E",
        connector: "#46604D",
      };

const tone = (theme: any, value: Tone) =>
  ({
    clay: { background: theme.accentLight, foreground: theme.accent },
    sage: { background: theme.accentBlueLight, foreground: theme.accentBlue },
    gold: { background: theme.goldLight, foreground: theme.accentText },
    danger: { background: theme.errorLight, foreground: theme.error },
    neutral: {
      background: theme.surfaceVariant,
      foreground: theme.textSecondary,
    },
  })[value];

export function BookingTopBar({
  title,
  subtitle,
  onBack,
  onRefresh,
  refreshing,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  onRefresh?: () => void;
  refreshing?: boolean;
}) {
  const { theme } = useTheme();
  return (
    <View style={[s.topBar, { borderBottomColor: theme.border }]}>
      {onBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={onBack}
          style={({ pressed }) => [
            s.roundButton,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              opacity: pressed ? 0.65 : 1,
            },
          ]}
        >
          <MaterialIcons name="arrow-back" size={20} color={theme.text} />
        </Pressable>
      ) : null}
      <View style={s.heading}>
        <Text
          accessibilityRole="header"
          style={[s.pageTitle, { color: theme.text }]}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text style={[s.pageSubtitle, { color: theme.textSecondary }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {onRefresh ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refresh booking"
          accessibilityState={{ busy: refreshing }}
          onPress={onRefresh}
          style={({ pressed }) => [
            s.roundButton,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              opacity: pressed ? 0.65 : 1,
            },
          ]}
        >
          <MaterialIcons name="refresh" size={19} color={theme.textSecondary} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function BookingStatusPill({
  label,
  icon = "schedule",
  value = "neutral",
}: {
  label: string;
  icon?: Icon;
  value?: Tone;
}) {
  const { theme } = useTheme();
  const colors = tone(theme, value);
  return (
    <View style={[s.pill, { backgroundColor: colors.background }]}>
      <MaterialIcons name={icon} size={13} color={colors.foreground} />
      <Text
        numberOfLines={1}
        style={[s.pillText, { color: colors.foreground }]}
      >
        {label}
      </Text>
    </View>
  );
}

export function BookingCard({
  children,
  forest = false,
  style,
}: {
  children: React.ReactNode;
  forest?: boolean;
  style?: object;
}) {
  const { theme, isDark } = useTheme();
  const palette = getBookingPalette(isDark);
  return (
    <View
      style={[
        s.card,
        {
          backgroundColor: forest ? palette.forest : theme.surface,
          borderColor: forest ? palette.forestBorder : theme.border,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function PropertyThumb({
  uri,
  size = 76,
}: {
  uri?: string | null;
  size?: number;
}) {
  const { theme, isDark } = useTheme();
  const palette = getBookingPalette(isDark);
  const [failedUri, setFailedUri] = React.useState<string | null>(null);

  return uri && failedUri !== uri ? (
    <Image
      source={uri}
      contentFit="cover"
      transition={180}
      onError={() => setFailedUri(uri)}
      style={{ width: size, height: size, borderRadius: 18 }}
    />
  ) : (
    <View
      style={[
        s.placeholder,
        {
          width: size,
          height: size,
          borderRadius: 18,
          backgroundColor: theme.accentBlueLight,
        },
      ]}
    >
      <View style={[s.doorArch, { backgroundColor: palette.clay }]}>
        <View style={[s.door, { backgroundColor: theme.accent }]} />
      </View>
      <MaterialIcons name="auto-awesome" size={12} color={theme.accent} />
    </View>
  );
}

export function BookingJourney({
  current,
  compact = false,
}: {
  current: 0 | 1 | 2 | 3;
  compact?: boolean;
}) {
  const { theme, isDark } = useTheme();
  const palette = getBookingPalette(isDark);
  const items = [
    { label: "Reserved", icon: "bookmark-added" },
    { label: "Payment", icon: "credit-card" },
    { label: "Inspect", icon: "visibility" },
    { label: "Move in", icon: "vpn-key" },
  ] as const;
  return (
    <View
      accessibilityLabel={`Booking progress: ${items[current].label}`}
      style={[s.journey, compact && s.journeyCompact]}
    >
      {items.map((item, index) => (
        <React.Fragment key={item.label}>
          <View style={s.journeyStep}>
            <View
              style={[
                s.journeyDot,
                {
                  backgroundColor:
                    index <= current ? palette.forest : theme.surfaceVariant,
                  borderColor:
                    index === current
                      ? theme.accent
                      : index < current
                        ? palette.forest
                        : theme.border,
                },
              ]}
            >
              {index < current ? (
                <MaterialIcons
                  name="check"
                  size={12}
                  color={palette.forestText}
                />
              ) : (
                <MaterialIcons
                  name={item.icon}
                  size={compact ? 12 : 14}
                  color={
                    index === current ? palette.forestText : theme.textSecondary
                  }
                />
              )}
            </View>
            {!compact ? (
              <Text
                style={[
                  s.journeyLabel,
                  {
                    color: index === current ? theme.text : theme.textSecondary,
                  },
                ]}
              >
                {item.label}
              </Text>
            ) : null}
          </View>
          {index < items.length - 1 ? (
            <View
              style={[
                s.journeyLine,
                compact && s.journeyLineCompact,
                {
                  backgroundColor:
                    index < current ? palette.forest : theme.border,
                },
              ]}
            />
          ) : null}
        </React.Fragment>
      ))}
    </View>
  );
}

export function PriceRow({
  label,
  value,
  total = false,
  action,
}: {
  label: string;
  value: string;
  total?: boolean;
  action?: () => void;
}) {
  const { theme } = useTheme();
  const content = (
    <>
      <Text
        style={[
          total ? s.totalLabel : s.priceLabel,
          { color: total ? theme.text : theme.textSecondary },
        ]}
      >
        {label}
      </Text>
      <Text
        style={[total ? s.totalValue : s.priceValue, { color: theme.text }]}
      >
        {value}
      </Text>
    </>
  );
  return action ? (
    <Pressable accessibilityRole="button" onPress={action} style={s.priceRow}>
      {content}
    </Pressable>
  ) : (
    <View style={s.priceRow}>{content}</View>
  );
}

export function StoryStep({
  number,
  icon,
  title,
  copy,
  last = false,
  inverse = false,
}: {
  number: string;
  icon: Icon;
  title: string;
  copy: string;
  last?: boolean;
  inverse?: boolean;
}) {
  const { theme, isDark } = useTheme();
  const palette = getBookingPalette(isDark);
  return (
    <View style={s.storyRow}>
      <View style={s.storyTrack}>
        <View
          style={[
            s.storyIcon,
            {
              backgroundColor: inverse ? palette.clay : theme.accentLight,
            },
          ]}
        >
          <MaterialIcons
            name={icon}
            size={18}
            color={inverse ? palette.clayText : theme.accent}
          />
        </View>
        {!last ? (
          <View
            style={[
              s.storyLine,
              {
                backgroundColor: inverse ? palette.connector : theme.border,
              },
            ]}
          />
        ) : null}
      </View>
      <View style={s.storyBody}>
        <Text
          style={[
            s.storyNumber,
            { color: inverse ? palette.forestAccent : theme.accent },
          ]}
        >
          {number}
        </Text>
        <Text
          style={[
            s.storyTitle,
            { color: inverse ? palette.forestText : theme.text },
          ]}
        >
          {title}
        </Text>
        <Text
          style={[
            s.storyCopy,
            { color: inverse ? palette.forestMuted : theme.textSecondary },
          ]}
        >
          {copy}
        </Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  topBar: {
    minHeight: 66,
    paddingHorizontal: 16,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderBottomWidth: 1,
  },
  roundButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  heading: { flex: 1, gap: 2 },
  pageTitle: {
    fontFamily: typography.fonts.extraBold,
    fontSize: 20,
    letterSpacing: -0.5,
  },
  pageSubtitle: {
    fontFamily: typography.fonts.regular,
    fontSize: 11,
    lineHeight: 15,
  },
  pill: {
    maxWidth: "100%",
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 999,
  },
  pillText: {
    flexShrink: 1,
    fontFamily: typography.fonts.bold,
    fontSize: 9,
    lineHeight: 13,
  },
  card: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    gap: 12,
    overflow: "hidden",
  },
  placeholder: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  doorArch: {
    position: "absolute",
    bottom: 12,
    width: 33,
    height: 43,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    alignItems: "center",
    justifyContent: "flex-end",
    padding: 5,
  },
  door: {
    width: 24,
    height: 30,
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
  },
  journey: { flexDirection: "row", alignItems: "flex-start" },
  journeyCompact: { alignItems: "center" },
  journeyStep: { alignItems: "center", gap: 6 },
  journeyDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  journeyLine: { flex: 1, height: 1, marginTop: 15, minWidth: 8 },
  journeyLineCompact: { marginTop: 0 },
  journeyLabel: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 10,
    lineHeight: 13,
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },
  priceLabel: {
    fontFamily: typography.fonts.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  priceValue: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 12,
    lineHeight: 18,
  },
  totalLabel: {
    fontFamily: typography.fonts.bold,
    fontSize: 13,
    lineHeight: 20,
  },
  totalValue: {
    fontFamily: typography.fonts.extraBold,
    fontSize: 17,
    lineHeight: 22,
  },
  storyRow: { flexDirection: "row", gap: 10, minHeight: 56 },
  storyTrack: { alignItems: "center" },
  storyIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  storyLine: { width: 1, flex: 1, marginVertical: 5 },
  storyBody: { flex: 1, paddingBottom: 8, gap: 2 },
  storyNumber: {
    fontFamily: typography.fonts.bold,
    fontSize: 9,
    letterSpacing: 1.4,
  },
  storyTitle: {
    fontFamily: typography.fonts.bold,
    fontSize: 12,
    lineHeight: 17,
  },
  storyCopy: {
    fontFamily: typography.fonts.regular,
    fontSize: 11,
    lineHeight: 16,
  },
});
