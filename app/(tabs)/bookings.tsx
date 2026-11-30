import { useGetBookingsQuery } from "@/api/bookings.api";
import {
  BookingCard,
  BookingJourney,
  BookingStatusPill,
  PropertyThumb,
  getBookingPalette,
} from "@/components/booking/BookingPrimitives";
import { EmptyState } from "@/components/ui";
import { typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { useAppSelector } from "@/store/hooks";
import type { Booking } from "@/types";
import { bookingStatusLabel } from "@/utils/booking-state";
import { MaterialIcons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Filter = "active" | "past";
const money = (value: number) =>
  new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(value || 0);
const date = (value: string) =>
  new Date(value).toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

function statusTone(booking: Booking) {
  const status = String(booking.status).toUpperCase(),
    payment = String(booking.escrow?.status || "").toUpperCase();
  if (booking.escrow?.reviewRequired || payment === "DISPUTED")
    return { value: "gold" as const, icon: "gavel" as const };
  if (status === "CANCELLED" || status === "REJECTED")
    return { value: "danger" as const, icon: "cancel" as const };
  if (payment === "HELD" || status === "CONFIRMED" || status === "ACTIVE")
    return { value: "sage" as const, icon: "verified-user" as const };
  if (payment === "PENDING")
    return { value: "gold" as const, icon: "schedule" as const };
  return { value: "neutral" as const, icon: "info-outline" as const };
}
function journeyIndex(booking: Booking): 0 | 1 | 2 | 3 {
  const payment = String(booking.escrow?.status || "").toUpperCase();
  if (
    booking.escrow?.isInspected ||
    ["PAYOUT_PENDING", "RELEASED"].includes(payment)
  )
    return 3;
  if (payment === "HELD") return 2;
  if (payment === "PENDING" || !payment) return 1;
  return 0;
}

export default function BookingsScreen() {
  const router = useRouter();
  const { theme, isDark } = useTheme();
  const palette = getBookingPalette(isDark);
  const { isAuthenticated, isSessionRestored, accessToken, userRole } =
    useAppSelector((state: any) => state.auth);
  const [filter, setFilter] = useState<Filter>("active");
  const [page, setPage] = useState(1);
  const [refreshing, setRefreshing] = useState(false);
  const query = useGetBookingsQuery(
    { page, pageSize: 20, view: filter === "active" ? "active" : "history" },
    {
      skip:
        !isSessionRestored ||
        !isAuthenticated ||
        !accessToken ||
        userRole === "landlord",
    },
  );
  const bookings = query.currentData?.data?.items ?? [];
  const pagination = query.currentData?.data?.pagination;
  const { isUninitialized, refetch } = query;
  useFocusEffect(
    useCallback(() => {
      if (!isUninitialized) void refetch();
    }, [isUninitialized, refetch]),
  );
  async function refresh() {
    setRefreshing(true);
    try {
      await query.refetch();
    } finally {
      setRefreshing(false);
    }
  }
  function change(next: Filter) {
    setPage(1);
    setFilter(next);
  }

  if (!isAuthenticated)
    return (
      <SafeAreaView
        edges={["top"]}
        style={[s.screen, { backgroundColor: theme.background }]}
      >
        <View style={s.simpleHeader}>
          <Text style={[s.kicker, { color: theme.accent }]}>
            YOUR KAMPUS JOURNEY
          </Text>
          <Text
            accessibilityRole="header"
            style={[s.title, { color: theme.text }]}
          >
            Bookings
          </Text>
        </View>
        <View style={s.guest}>
          <View style={[s.guestArt, { backgroundColor: palette.forest }]}>
            <View
              style={[
                s.ticket,
                {
                  backgroundColor: isDark ? theme.surfaceVariant : "#314D3E",
                  borderColor: isDark ? theme.border : "#58705F",
                },
              ]}
            >
              <MaterialIcons
                name="confirmation-number"
                size={42}
                color={palette.clay}
              />
              <View
                style={[s.ticketLine, { borderColor: palette.forestMuted }]}
              />
              <MaterialIcons
                name="vpn-key"
                size={24}
                color={palette.forestMuted}
              />
            </View>
          </View>
          <Text style={[s.guestTitle, { color: theme.text }]}>
            Your move, all in one place.
          </Text>
          <Text style={[s.guestCopy, { color: theme.textSecondary }]}>
            Sign in to follow payment, inspection, and key handover without
            losing track of the details.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/(auth)/login")}
            style={[s.primary, { backgroundColor: palette.forest }]}
          >
            <Text style={[s.primaryText, { color: palette.forestText }]}>
              Sign in to view bookings
            </Text>
            <MaterialIcons
              name="arrow-forward"
              size={18}
              color={palette.forestText}
            />
          </Pressable>
        </View>
      </SafeAreaView>
    );

  const header = (
    <>
      <View style={[s.hero, { backgroundColor: palette.forest }]}>
        <View style={[s.heroOrbit, { borderColor: palette.forestBorder }]} />
        <Text style={[s.heroKicker, { color: palette.clayText }]}>
          YOUR NEXT MOVE
        </Text>
        <Text style={[s.heroTitle, { color: palette.forestText }]}>
          Every booking,{"\n"}one clear journey.
        </Text>
        <Text style={[s.heroCopy, { color: palette.forestMuted }]}>
          Track the steps from reservation to keys.
        </Text>
        <View style={[s.heroMark, { backgroundColor: palette.clay }]}>
          <MaterialIcons name="vpn-key" size={28} color={palette.clayText} />
        </View>
      </View>
      <View
        accessibilityRole="tablist"
        style={[
          s.tabs,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        {(["active", "past"] as const).map((item) => (
          <Pressable
            key={item}
            accessibilityRole="tab"
            accessibilityState={{ selected: filter === item }}
            accessibilityLabel={
              item === "active" ? "Active bookings" : "Booking history"
            }
            onPress={() => change(item)}
            style={[
              s.tab,
              filter === item && { backgroundColor: palette.forest },
            ]}
          >
            <Text
              style={[
                s.tabText,
                {
                  color:
                    filter === item ? palette.forestText : theme.textSecondary,
                },
              ]}
            >
              {item === "active" ? "In progress" : "History"}
            </Text>
            {item === "active" && bookings.length ? (
              <View style={[s.count, { backgroundColor: palette.clay }]}>
                <Text style={[s.countText, { color: palette.clayText }]}>
                  {bookings.length}
                </Text>
              </View>
            ) : null}
          </Pressable>
        ))}
      </View>
      <View style={s.listHeading}>
        <View>
          <Text style={[s.sectionTitle, { color: theme.text }]}>
            {filter === "active" ? "Your current stays" : "Past bookings"}
          </Text>
          <Text style={[s.sectionCopy, { color: theme.textSecondary }]}>
            {filter === "active"
              ? "The latest status appears here."
              : "Completed, cancelled, or declined."}
          </Text>
        </View>
        {query.isFetching && !refreshing ? (
          <ActivityIndicator size="small" color={theme.accent} />
        ) : null}
      </View>
    </>
  );

  return (
    <SafeAreaView
      edges={["top"]}
      style={[s.screen, { backgroundColor: theme.background }]}
    >
      <FlatList
        data={bookings}
        keyExtractor={(item) => item.id}
        contentContainerStyle={s.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={theme.accent}
          />
        }
        ListHeaderComponent={header}
        renderItem={({ item }) => {
          const runtime = item as Booking & {
            lodge?: Booking["lodge"] & {
              images?: { url: string; isPrimary?: boolean }[];
              primaryImage?: { url: string };
              city?: string;
              state?: string;
            };
          };
          const image =
            runtime.lodge?.images?.find((value) => value.isPrimary)?.url ||
            runtime.lodge?.images?.[0]?.url ||
            runtime.lodge?.primaryImage?.url;
          const tone = statusTone(item);
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open ${item.lodge.title}. ${bookingStatusLabel(item)}`}
              onPress={() =>
                router.push({
                  pathname: "/booking/[id]",
                  params: { id: item.id },
                })
              }
              style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}
            >
              <BookingCard style={s.bookingCard}>
                <View style={s.cardTop}>
                  <PropertyThumb uri={image} size={64} />
                  <View style={s.cardMain}>
                    <BookingStatusPill
                      label={bookingStatusLabel(item)}
                      value={tone.value}
                      icon={tone.icon}
                    />
                    <Text
                      numberOfLines={3}
                      style={[s.cardTitle, { color: theme.text }]}
                    >
                      {item.lodge.title}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[s.cardPlace, { color: theme.textSecondary }]}
                    >
                      {[
                        item.lodge.building?.name,
                        item.lodge.unitLabel,
                        runtime.lodge?.city,
                        runtime.lodge?.state,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "FUTMINNA"}
                    </Text>
                  </View>
                </View>
                <View
                  style={[
                    s.metaStrip,
                    { backgroundColor: theme.surfaceVariant },
                  ]}
                >
                  <View>
                    <Text style={[s.metaLabel, { color: theme.textSecondary }]}>
                      MOVE-IN
                    </Text>
                    <Text style={[s.metaValue, { color: theme.text }]}>
                      {date(item.moveInDate)}
                    </Text>
                  </View>
                  <View
                    style={[s.metaDivider, { backgroundColor: theme.border }]}
                  />
                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={[s.metaLabel, { color: theme.textSecondary }]}>
                      BOOKING TOTAL
                    </Text>
                    <Text style={[s.metaValue, { color: theme.text }]}>
                      {money(item.totalAmount || item.rent)}
                    </Text>
                  </View>
                </View>
                <BookingJourney current={journeyIndex(item)} compact />
                <View style={s.openRow}>
                  <Text style={[s.openText, { color: theme.accent }]}>
                    View booking details
                  </Text>
                  <MaterialIcons
                    name="arrow-forward"
                    size={17}
                    color={theme.accent}
                  />
                </View>
              </BookingCard>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          query.isLoading || query.isFetching ? (
            <View style={s.loading}>
              <ActivityIndicator color={theme.accent} />
              <Text style={[s.sectionCopy, { color: theme.textSecondary }]}>
                Gathering your bookings…
              </Text>
            </View>
          ) : query.isError ? (
            <EmptyState
              icon="cloud-off"
              title="We couldn't load your bookings"
              description="Your bookings are still saved. Check your connection and try again."
              action={{
                title: "Try again",
                onPress: refresh,
                variant: "primary",
              }}
            />
          ) : (
            <EmptyState
              icon={filter === "active" ? "weekend" : "history"}
              title={
                filter === "active"
                  ? "No bookings in progress"
                  : "No booking history yet"
              }
              description={
                filter === "active"
                  ? "When you reserve a room, its payment and inspection journey will appear here."
                  : "Completed and cancelled bookings will remain here for reference."
              }
              action={
                filter === "active"
                  ? {
                      title: "Explore rooms",
                      onPress: () => router.push("/(tabs)"),
                      variant: "primary",
                    }
                  : undefined
              }
            />
          )
        }
        ListFooterComponent={
          pagination && pagination.totalPages > 1 ? (
            <View style={s.pagination}>
              <Pressable
                disabled={page <= 1 || query.isFetching}
                onPress={() => setPage((v) => v - 1)}
              >
                <Text
                  style={[
                    s.pageLink,
                    { color: page <= 1 ? theme.textMuted : theme.accent },
                  ]}
                >
                  Previous
                </Text>
              </Pressable>
              <Text style={[s.pageCount, { color: theme.textSecondary }]}>
                {page} / {pagination.totalPages}
              </Text>
              <Pressable
                disabled={page >= pagination.totalPages || query.isFetching}
                onPress={() => setPage((v) => v + 1)}
              >
                <Text
                  style={[
                    s.pageLink,
                    {
                      color:
                        page >= pagination.totalPages
                          ? theme.textMuted
                          : theme.accent,
                    },
                  ]}
                >
                  Next
                </Text>
              </Pressable>
            </View>
          ) : undefined
        }
      />
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, paddingBottom: 112, gap: 12 },
  simpleHeader: { padding: 18, gap: 4 },
  kicker: {
    fontFamily: typography.fonts.bold,
    fontSize: 9,
    letterSpacing: 1.7,
  },
  title: {
    fontFamily: typography.fonts.extraBold,
    fontSize: 29,
    letterSpacing: -1,
  },
  hero: {
    minHeight: 166,
    borderRadius: 24,
    padding: 18,
    overflow: "hidden",
    justifyContent: "flex-end",
    gap: 5,
  },
  heroOrbit: {
    position: "absolute",
    width: 190,
    height: 190,
    borderRadius: 95,
    borderWidth: 1,
    right: -55,
    top: -68,
  },
  heroKicker: {
    fontFamily: typography.fonts.bold,
    fontSize: 8,
    letterSpacing: 1.7,
  },
  heroTitle: {
    fontFamily: typography.fonts.extraBold,
    fontSize: 25,
    lineHeight: 30,
    letterSpacing: -0.8,
  },
  heroCopy: {
    fontFamily: typography.fonts.regular,
    fontSize: 10,
    lineHeight: 16,
  },
  heroMark: {
    position: "absolute",
    right: 24,
    top: 31,
    width: 46,
    height: 56,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    transform: [{ rotate: "9deg" }],
  },
  tabs: {
    marginTop: 12,
    padding: 4,
    borderWidth: 1,
    borderRadius: 18,
    flexDirection: "row",
    gap: 4,
  },
  tab: {
    flex: 1,
    minHeight: 40,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  tabText: { fontFamily: typography.fonts.bold, fontSize: 11 },
  count: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  countText: {
    fontFamily: typography.fonts.bold,
    fontSize: 8,
  },
  listHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 7,
    marginBottom: 1,
  },
  sectionTitle: { fontFamily: typography.fonts.bold, fontSize: 15 },
  sectionCopy: {
    fontFamily: typography.fonts.regular,
    fontSize: 10,
    lineHeight: 16,
  },
  bookingCard: { marginBottom: 1 },
  cardTop: { flexDirection: "row", gap: 11 },
  cardMain: { flex: 1, minWidth: 0, gap: 4 },
  cardTitle: {
    fontFamily: typography.fonts.bold,
    fontSize: 15,
    lineHeight: 20,
  },
  cardPlace: {
    fontFamily: typography.fonts.regular,
    fontSize: 10,
    lineHeight: 15,
  },
  metaStrip: {
    borderRadius: 13,
    padding: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  metaDivider: { width: 1, height: 23 },
  metaLabel: {
    fontFamily: typography.fonts.bold,
    fontSize: 7,
    letterSpacing: 1.1,
  },
  metaValue: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 11,
    marginTop: 3,
  },
  openRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 5,
  },
  openText: { fontFamily: typography.fonts.bold, fontSize: 10 },
  loading: { paddingVertical: 60, alignItems: "center", gap: 10 },
  pagination: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 18,
  },
  pageLink: { fontFamily: typography.fonts.bold, fontSize: 11 },
  pageCount: { fontFamily: typography.fonts.medium, fontSize: 10 },
  guest: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 28,
    gap: 14,
  },
  guestArt: {
    width: 210,
    height: 170,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  ticket: {
    width: 132,
    height: 82,
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
  },
  ticketLine: {
    height: 54,
    borderLeftWidth: 1,
    borderStyle: "dashed",
  },
  guestTitle: {
    fontFamily: typography.fonts.extraBold,
    fontSize: 23,
    letterSpacing: -0.7,
    textAlign: "center",
  },
  guestCopy: {
    fontFamily: typography.fonts.regular,
    fontSize: 12,
    lineHeight: 20,
    textAlign: "center",
    maxWidth: 310,
  },
  primary: {
    marginTop: 8,
    minHeight: 54,
    borderRadius: 16,
    paddingHorizontal: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  primaryText: {
    fontFamily: typography.fonts.bold,
    fontSize: 12,
  },
});
