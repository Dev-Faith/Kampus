import {
  useCancelBookingMutation,
  useGetBookingsQuery,
} from "@/api/bookings.api";
import { useTheme } from "@/contexts/ThemeContext";
import { EmptyState } from "@/components/ui";
import { radius, typography } from "@/constants/theme";
import { useAppSelector } from "@/store/hooks";
import { Booking } from "@/types";
import { MaterialIcons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { bookingStatusLabel } from "@/utils/booking-state";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function Channels() {
  const router = useRouter();
  const { isAuthenticated, isSessionRestored, accessToken, userRole } =
    useAppSelector((state: any) => state.auth);
  const [bookingFilter, setBookingFilter] = useState<"active" | "past">(
    "active",
  );
  const [page, setPage] = useState(1);
  const [refreshing, setRefreshing] = useState(false);
  const [cancellingBookingId, setCancellingBookingId] = useState<string | null>(
    null,
  );
  const [cancelBooking] = useCancelBookingMutation();

  const { isDark, toggleTheme, theme } = useTheme();

  const dynamicStyles = useMemo(() => createDynamicStyles(theme), [theme]);

  const {
    currentData: bookingsData,
    isLoading,
    isFetching,
    isError,
    isUninitialized,
    refetch,
  } = useGetBookingsQuery(
    {
      page,
      pageSize: 20,
      view: bookingFilter === "active" ? "active" : "history",
    },
    {
      skip:
        !isSessionRestored ||
        !isAuthenticated ||
        !accessToken ||
        userRole === "landlord",
    },
  );

  const bookings = bookingsData?.data?.items ?? [];
  const totalPages = bookingsData?.data?.pagination?.totalPages ?? 1;

  useFocusEffect(React.useCallback(() => {
    if (!isUninitialized) void refetch();
  }, [isUninitialized, refetch]));

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  };

  const handleCancelBooking = (booking: Booking) => {
    Alert.alert(
      "Cancel booking",
      `Cancel ${booking.lodge.title}? This action can be reversed only by creating a new booking.`,
      [
        { text: "Keep booking", style: "cancel" },
        {
          text: "Cancel booking",
          style: "destructive",
          onPress: async () => {
            try {
              setCancellingBookingId(booking.id);
              await cancelBooking(booking.id).unwrap();
              await refetch();
            } catch {
              Alert.alert(
                "Cancel failed",
                "We couldn't cancel this booking right now.",
              );
            } finally {
              setCancellingBookingId(null);
            }
          },
        },
      ],
    );
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "confirmed":
      case "active":
        return "#4CAF50";
      case "pending":
        return "#FF9800";
      case "completed":
        return "#2196F3";
      case "cancelled":
      case "disputed":
        return "#F44336";
      default:
        return "#999";
    }
  };

  const getStatusLabel = (status: string) => {
    return status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, " ");
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-NG", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const renderBookingCard = ({ item: booking }: { item: Booking }) => (
    <TouchableOpacity
      style={[styles.bookingCard, dynamicStyles.bookingCard]}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={`View booking for ${booking.lodge.title}. ${bookingStatusLabel(booking)}`}
      onPress={() =>
        router.push({ pathname: "/booking/[id]", params: { id: booking.id } })
      }
    >
      <View style={styles.cardRow}>
        <View style={styles.cardHeading}>
          <View style={styles.cardLeft}>
            <Text
              style={[styles.lodgeTitle, dynamicStyles.lodgeTitle]}
              numberOfLines={2}
            >
              {booking.lodge.title}
            </Text>
            {!!booking.lodge.building?.name && (
              <Text style={[styles.subText, dynamicStyles.subText]} numberOfLines={2}>
                {booking.lodge.building.name}{booking.lodge.unitLabel ? ` · ${booking.lodge.unitLabel}` : ""}
              </Text>
            )}
          </View>
          <MaterialIcons name="chevron-right" size={22} color={theme.textSecondary} />
        </View>

        <View style={styles.bookingMeta}>
          <Text style={[styles.subText, dynamicStyles.subText]}>
            {formatDate(booking.moveInDate)}
          </Text>
          <Text style={[styles.rentText, { color: theme.text }]}>
            ₦{booking.rent.toLocaleString()}
          </Text>
        </View>

        <View
          style={[
            styles.statusBadge,
            { backgroundColor: getStatusColor(booking.status.toLowerCase()) },
          ]}
        >
          <Text style={styles.statusText}>
            {bookingStatusLabel(booking)}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  const renderEmptyState = () => {
    if (isLoading || isFetching) {
      return (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={[styles.loadingText, { color: theme.textSecondary }]}>
            Loading bookings...
          </Text>
        </View>
      );
    }

    if (isError) {
      return <EmptyState icon="error-outline" title="Bookings could not be loaded"
        description="Your reservations are still saved. Try refreshing to load their latest status."
        action={{ title: "Try again", onPress: handleRefresh, variant: "primary" }} />;
    }

    return (
      <EmptyState
        icon="event-busy"
        title={`No ${bookingFilter} bookings`}
        description={
          bookingFilter === "active"
            ? "Your ongoing or upcoming bookings will appear here once booked."
            : "Your past booking history will appear here once completed or cancelled."
        }
        action={{
          title: "Explore lodges",
          onPress: () => router.push("/(tabs)"),
          variant: "primary",
        }}
      />
    );
  };

  if (!isAuthenticated) {
    return (
      <SafeAreaView
        style={[styles.container, dynamicStyles.container]}
        edges={["top"]}
      >
        <View style={[styles.header, dynamicStyles.header]}>
          <Text style={[styles.headerTitle, dynamicStyles.headerTitle]}>
            Bookings
          </Text>
        </View>
        <View style={styles.guestContainer}>
          <View
            style={[
              styles.guestIconCircle,
              {
                backgroundColor: isDark ? theme.primarySubtle : theme.infoLight,
                borderColor: isDark ? "#2A342D" : "#D3ECFA",
              },
            ]}
          >
            <MaterialIcons
              name="receipt-long"
              size={48}
              color={theme.primary}
            />
          </View>
          <Text style={[styles.guestTitle, { color: theme.text }]}>
            Track Your Bookings
          </Text>
          <Text
            style={[styles.guestSubtitle, { color: theme.textSecondary }]}
          >
            Sign in to view your reservation status, track booking payments, and
            schedule lodge inspections.
          </Text>
          <TouchableOpacity
            style={[
              styles.guestButton,
              { backgroundColor: theme.primary },
            ]}
            onPress={() => router.push("/(auth)/login")}
            activeOpacity={0.85}
          >
            <MaterialIcons
              name="login"
              size={18}
              color={theme.buttonText}
            />
            <Text
              style={[
                styles.guestButtonText,
                { color: theme.buttonText },
              ]}
            >
              Sign In to Continue
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[styles.container, dynamicStyles.container]}
      edges={["top"]}
    >
      <View style={[styles.header, dynamicStyles.header]}>
        <Text style={[styles.headerTitle, dynamicStyles.headerTitle]}>
          Bookings
        </Text>
      </View>

      <View style={styles.filterTabs}>
        <TouchableOpacity
          style={[
            styles.filterTab,
            dynamicStyles.filterTab,
            bookingFilter === "active" && dynamicStyles.filterTabActive,
          ]}
          onPress={() => { setPage(1); setBookingFilter("active"); }}
          activeOpacity={0.7}
        >
          <Text
            style={[
              styles.filterTabText,
              dynamicStyles.filterTabText,
              bookingFilter === "active" && styles.filterTabTextActive,
              bookingFilter === "active" && dynamicStyles.filterTabTextActive,
            ]}
          >
            Active
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.filterTab,
            dynamicStyles.filterTab,
            bookingFilter === "past" && dynamicStyles.filterTabActive,
          ]}
          onPress={() => { setPage(1); setBookingFilter("past"); }}
          activeOpacity={0.7}
        >
          <Text
            style={[
              styles.filterTabText,
              dynamicStyles.filterTabText,
              bookingFilter === "past" && styles.filterTabTextActive,
              bookingFilter === "past" && dynamicStyles.filterTabTextActive,
            ]}
          >
            History
          </Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={bookings}
        renderItem={renderBookingCard}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        scrollEnabled={!isLoading}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
        ListEmptyComponent={renderEmptyState()}
        ListFooterComponent={totalPages > 1 ? (
          <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 16 }}>
            <TouchableOpacity disabled={page === 1 || isFetching} onPress={() => setPage(page - 1)}>
              <Text style={{ color: page === 1 ? theme.textSecondary : theme.primary }}>Previous</Text>
            </TouchableOpacity>
            <Text style={{ color: theme.textSecondary }}>Page {page} of {totalPages}</Text>
            <TouchableOpacity disabled={page >= totalPages || isFetching} onPress={() => setPage(page + 1)}>
              <Text style={{ color: page >= totalPages ? theme.textSecondary : theme.primary }}>Next</Text>
            </TouchableOpacity>
          </View>
        ) : undefined}
      />
    </SafeAreaView>
  );
}

const createDynamicStyles = (theme: any) => {
  return StyleSheet.create({
    container: {
      backgroundColor: theme.background,
    },
    header: {
      borderBottomColor: theme.border,
    },
    headerTitle: {
      color: theme.text,
    },
    filterTab: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
    },
    filterTabActive: {
      backgroundColor: theme.primary,
      borderColor: theme.primary,
    },
    filterTabText: {
      color: theme.textSecondary,
    },
    filterTabTextActive: {
      color: theme.buttonText,
    },
    bookingCard: {
      backgroundColor: theme.surface,
      borderColor: theme.cardBorder,
    },
    lodgeTitle: {
      color: theme.text,
    },
    subText: {
      color: theme.textSecondary,
    },
  });
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 24,
    fontFamily: "Jakarta-Bold",
  },
  filterTabs: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  filterTab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  filterTabActive: {},
  filterTabText: {
    fontSize: 13,
    fontFamily: "Jakarta-Medium",
  },
  filterTabTextActive: {
    fontFamily: "Jakarta-Bold",
  },
  listContent: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexGrow: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: "#666",
    fontFamily: "Atkinson-Regular",
  },
  emptyText: {
    marginTop: 16,
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
    color: "#201B17",
  },
  emptySubtext: {
    marginTop: 8,
    fontSize: 13,
    color: "#999",
    fontFamily: "Atkinson-Regular",
    textAlign: "center",
  },
  bookingCard: {
    // backgroundColor: "#FFF",
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    // borderColor: "#E0E0E0",
    overflow: "hidden",
  },
  cardRow: {
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  cardHeading: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  cardLeft: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  bookingMeta: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 16,
    rowGap: 4,
  },
  rentText: {
    fontSize: 13,
    fontFamily: typography.fonts.semiBold,
  },
  lodgeTitle: {
    fontSize: 15,
    fontFamily: typography.fonts.bold,
    color: "#201B17",
    marginBottom: 4,
  },
  subText: {
    fontSize: 13,
    fontFamily: typography.fonts.regular,
    color: "#666",
  },
  bookingId: {
    fontSize: 12,
    color: "#999",
    fontFamily: "Atkinson-Regular",
  },
  statusBadge: {
    alignSelf: "flex-start",
    maxWidth: "100%",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  statusText: {
    fontSize: 12,
    fontFamily: typography.fonts.semiBold,
    color: "#201B17",
  },
  divider: {
    height: 1,
    backgroundColor: "#E0E0E0",
  },
  cardDetails: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 12,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  detailItem: {
    flex: 1,
    alignItems: "center",
  },
  detailLabel: {
    fontSize: 11,
    color: "#999",
    fontFamily: "Atkinson-Regular",
    marginTop: 4,
    marginBottom: 2,
  },
  detailValue: {
    fontSize: 13,
    fontFamily: "Atkinson-Bold",
    color: "#201B17",
  },
  cardFooter: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: "#E0E0E0",
  },
  actionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 6,
    backgroundColor: "#F5F5F5",
  },
  actionText: {
    fontSize: 12,
    fontFamily: "Atkinson-Regular",
    color: "#201B17",
  },
  guestContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    marginTop: -40,
  },
  guestIconCircle: {
    width: 96,
    height: 96,
    borderRadius: radius.pill,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  guestTitle: {
    fontSize: 22,
    fontFamily: typography.fonts.bold,
    textAlign: "center",
    marginBottom: 8,
  },
  guestSubtitle: {
    fontSize: 14,
    lineHeight: 22,
    textAlign: "center",
    marginBottom: 24,
    fontFamily: typography.fonts.regular,
  },
  guestButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: radius.pill,
  },
  guestButtonText: {
    fontSize: 15,
    fontFamily: typography.fonts.bold,
  },
});
