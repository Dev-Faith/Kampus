import {
  useMarkAllNotificationsAsReadMutation,
  useMarkNotificationAsReadMutation,
} from "@/api/notifications.api";
import { typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { useNotificationInbox } from "@/hooks/useNotificationInbox";
import { useAppSelector } from "@/store/hooks";
import type { Notification } from "@/types/notification.types";
import {
  activateNotification,
  notificationCategory,
  notificationDestination,
  notificationSections,
  notificationTime,
  type NotificationFilter,
} from "@/utils/notification-state";
import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import Toast from "react-native-toast-message";

const icons: Record<string, keyof typeof MaterialIcons.glyphMap> = {
  Booking: "event-available",
  Payment: "account-balance-wallet",
  Inspection: "key",
  Roommates: "forum",
  Dispute: "shield",
  Account: "verified-user",
  Property: "home-work",
  Kampus: "notifications-none",
};
const filters: { id: NotificationFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "bookings", label: "Bookings" },
  { id: "roommates", label: "Roommates" },
];

export default function NotificationsScreen() {
  const router = useRouter();
  const { theme, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { isAuthenticated, isSessionRestored, userRole } = useAppSelector(
    (state) => state.auth,
  );
  const { data, isLoading, isFetching, error, refetch } =
    useNotificationInbox();
  const [markRead] = useMarkNotificationAsReadMutation();
  const [markAllRead, { isLoading: isMarkingAll }] =
    useMarkAllNotificationsAsReadMutation();
  const [filter, setFilter] = useState<NotificationFilter>("all");
  const [detail, setDetail] = useState<Notification | null>(null);
  const unread = data?.unreadCount ?? 0;
  const sections = notificationSections(data?.items ?? [], filter);
  const loading = !isSessionRestored || isLoading;
  const initialError = Boolean(error && !data);
  const canRefresh = isAuthenticated && isSessionRestored;
  const showReadError = () =>
    Toast.show({
      type: "error",
      text1: "Read status wasn’t saved",
      text2: "You can still open updates. Refresh to try again.",
    });
  const open = (item: Notification) => {
    const destination = notificationDestination(item, userRole);
    activateNotification(
      item,
      () => {
        if (destination) router.push(destination.href);
        else setDetail(item);
      },
      (id) => markRead({ id }).unwrap(),
      showReadError,
    );
  };
  const markEverythingRead = async () => {
    try {
      await markAllRead().unwrap();
      Toast.show({
        type: "success",
        text1: "All caught up",
        text2: "Your notifications are marked as read.",
      });
    } catch {
      showReadError();
    }
  };
  const goBack = () =>
    router.canGoBack()
      ? router.back()
      : router.replace(
          userRole === "landlord" ? "/(landlord)/dashboard" : "/(tabs)",
        );

  const header = (
    <View>
      <View style={s.intro}>
        <Text style={[s.eyebrow, { color: theme.accentText }]}>
          YOUR KAMPUS, AT A GLANCE
        </Text>
        <Text
          accessibilityRole="header"
          style={[s.title, { color: theme.text }]}
        >
          Notifications<Text style={{ color: theme.accentCoral }}>.</Text>
        </Text>
        <Text style={[s.subtitle, { color: theme.textSecondary }]}>
          The latest on your next chapter.
        </Text>
      </View>
      {isAuthenticated && !loading && !initialError && (
        <>
          <View
            style={[
              s.summary,
              {
                backgroundColor: isDark ? theme.surface : "#172B22",
                borderColor: isDark ? theme.border : "#172B22",
              },
            ]}
          >
            <View pointerEvents="none" accessible={false} style={s.orbit} />
            <View style={s.summaryTop}>
              <View style={s.summaryIcon}>
                <MaterialIcons
                  name={unread ? "notifications-active" : "done-all"}
                  size={23}
                  color="#F0A181"
                />
              </View>
              <Text style={s.summaryEyebrow}>YOUR INBOX</Text>
              <View style={s.summaryCount}>
                <Text style={s.summaryCountText}>
                  {unread > 99 ? "99+" : unread}
                </Text>
              </View>
            </View>
            <Text style={s.summaryTitle}>
              {unread
                ? unread === 1
                  ? "One new update"
                  : unread + " new updates"
                : "You’re all caught up."}
            </Text>
            <Text style={s.summaryDescription}>
              {unread
                ? "A little closer to feeling at home."
                : "We’ll keep the important things right here."}
            </Text>
            {unread > 0 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Mark all notifications as read"
                accessibilityState={{
                  disabled: isMarkingAll,
                  busy: isMarkingAll,
                }}
                disabled={isMarkingAll}
                onPress={() => void markEverythingRead()}
                style={({ pressed }) => [
                  s.markAll,
                  { opacity: pressed || isMarkingAll ? 0.65 : 1 },
                ]}
              >
                {isMarkingAll ? (
                  <ActivityIndicator size="small" color="#F4F1EA" />
                ) : (
                  <MaterialIcons name="done-all" size={18} color="#F4F1EA" />
                )}
                <Text style={s.markAllText}>
                  {isMarkingAll ? "Marking as read…" : "Mark all as read"}
                </Text>
              </Pressable>
            )}
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.filters}
          >
            {filters.map((option) => {
              const selected = filter === option.id;
              return (
                <Pressable
                  key={option.id}
                  accessibilityRole="button"
                  accessibilityLabel={option.label + " notifications"}
                  accessibilityState={{ selected }}
                  onPress={() => setFilter(option.id)}
                  style={({ pressed }) => [
                    s.filter,
                    {
                      backgroundColor: selected ? theme.primary : theme.surface,
                      borderColor: selected ? theme.primary : theme.border,
                      opacity: pressed ? 0.7 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[
                      s.filterText,
                      { color: selected ? theme.textOn : theme.textSecondary },
                    ]}
                  >
                    {option.label}
                  </Text>
                  {option.id === "unread" && unread > 0 && (
                    <View
                      style={[
                        s.filterCount,
                        {
                          backgroundColor: selected
                            ? theme.primaryVariant
                            : theme.accentLight,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          s.filterCountText,
                          { color: selected ? theme.textOn : theme.accentText },
                        ]}
                      >
                        {unread > 99 ? "99+" : unread}
                      </Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        </>
      )}
      {Boolean(error && data) && (
        <View
          accessibilityRole="alert"
          style={[s.refreshError, { backgroundColor: theme.warningLight }]}
        >
          <MaterialIcons name="cloud-off" size={18} color={theme.warning} />
          <Text style={[s.refreshErrorText, { color: theme.text }]}>
            Couldn’t refresh. Showing your saved updates.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void refetch()}
            style={s.retry}
          >
            <Text style={[s.actionText, { color: theme.accentText }]}>
              Retry
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );

  const empty = (
    <View style={s.empty}>
      {loading ? (
        <ActivityIndicator size="large" color={theme.accentCoral} />
      ) : (
        <View style={[s.emptyArt, { borderColor: theme.border }]}>
          <View style={[s.emptyIcon, { backgroundColor: theme.accentLight }]}>
            <MaterialIcons
              name={
                !isAuthenticated
                  ? "lock-outline"
                  : initialError
                    ? "cloud-off"
                    : filter === "unread"
                      ? "done-all"
                      : "notifications-none"
              }
              size={32}
              color={theme.accentText}
            />
          </View>
          <View style={[s.emptySpark, { backgroundColor: theme.background }]}>
            <MaterialIcons
              name="auto-awesome"
              size={20}
              color={theme.accentCoral}
            />
          </View>
        </View>
      )}
      <Text
        accessibilityRole="header"
        style={[s.emptyTitle, { color: theme.text }]}
      >
        {loading
          ? "Getting your updates…"
          : !isAuthenticated
            ? "Your updates live here."
            : initialError
              ? "Let’s try that again."
              : filter === "unread"
                ? "Nothing left to catch up on."
                : filter === "all"
                  ? "Your story is just starting."
                  : "No " + filter + " updates yet."}
      </Text>
      <Text style={[s.emptyDescription, { color: theme.textSecondary }]}>
        {loading
          ? "Just a moment."
          : !isAuthenticated
            ? "Sign in for updates about your bookings, roommates, and account."
            : initialError
              ? "We couldn’t reach your inbox. Check your connection and try again."
              : filter === "unread"
                ? "You’ve read every update in this view. Your earlier updates are still in All."
                : "When there’s news about your bookings or roommates, you’ll find it here."}
      </Text>
      {!loading && (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            if (!isAuthenticated) router.push("/(auth)/login");
            else if (initialError) void refetch();
            else if (filter !== "all") setFilter("all");
            else
              router.push(
                userRole === "landlord" ? "/(landlord)/dashboard" : "/(tabs)",
              );
          }}
          style={({ pressed }) => [
            s.button,
            { backgroundColor: theme.primary, opacity: pressed ? 0.8 : 1 },
          ]}
        >
          <Text style={[s.buttonText, { color: theme.textOn }]}>
            {!isAuthenticated
              ? "Sign in"
              : initialError
                ? "Try again"
                : filter !== "all"
                  ? "View all updates"
                  : userRole === "landlord"
                    ? "Back to dashboard"
                    : "Explore homes"}
          </Text>
          <MaterialIcons name="arrow-forward" size={18} color={theme.textOn} />
        </Pressable>
      )}
    </View>
  );

  return (
    <SafeAreaView
      style={[s.screen, { backgroundColor: theme.background }]}
      edges={["top", "left", "right"]}
    >
      <View style={s.toolbar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={goBack}
          style={({ pressed }) => [
            s.toolButton,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              opacity: pressed ? 0.6 : 1,
            },
          ]}
        >
          <MaterialIcons name="arrow-back" size={22} color={theme.text} />
        </Pressable>
        <Text style={[s.toolbarTitle, { color: theme.textSecondary }]}>
          INBOX
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refresh notifications"
          accessibilityState={{ disabled: !canRefresh || isFetching }}
          disabled={!canRefresh || isFetching}
          onPress={() => void refetch()}
          style={({ pressed }) => [
            s.toolButton,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              opacity: !canRefresh || pressed ? 0.5 : 1,
            },
          ]}
        >
          {isFetching ? (
            <ActivityIndicator size="small" color={theme.accentCoral} />
          ) : (
            <MaterialIcons name="refresh" size={22} color={theme.text} />
          )}
        </Pressable>
      </View>
      <SectionList
        sections={isAuthenticated ? sections : []}
        keyExtractor={(item) => item.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{
          paddingBottom: Math.max(insets.bottom, 16) + 24,
          flexGrow: 1,
        }}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        refreshControl={
          canRefresh ? (
            <RefreshControl
              refreshing={isFetching && !isLoading}
              onRefresh={() => void refetch()}
              tintColor={theme.accentCoral}
              colors={[theme.accentCoral]}
              progressBackgroundColor={theme.surface}
            />
          ) : undefined
        }
        renderSectionHeader={({ section }) => (
          <View style={s.sectionHeader}>
            <Text
              accessibilityRole="header"
              style={[s.sectionTitle, { color: theme.textSecondary }]}
            >
              {section.title}
            </Text>
            <View style={[s.sectionRule, { backgroundColor: theme.border }]} />
            <Text style={[s.sectionCount, { color: theme.textTertiary }]}>
              {section.data.length}
            </Text>
          </View>
        )}
        renderItem={({ item }) => {
          const category = notificationCategory(item);
          const destination = notificationDestination(item, userRole);
          const personal = category === "Roommates" || category === "Account";
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                (item.isRead ? "" : "Unread. ") +
                item.title +
                ". " +
                item.message
              }
              accessibilityHint={
                destination?.label ?? "Read the full notification"
              }
              onPress={() => open(item)}
              style={({ pressed }) => [
                s.notification,
                {
                  backgroundColor: item.isRead
                    ? theme.surface
                    : theme.surfaceMuted,
                  borderColor: item.isRead
                    ? theme.borderLight
                    : theme.primarySubtle,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <View style={s.notificationTop}>
                <View
                  style={[
                    s.typeIcon,
                    {
                      backgroundColor: personal
                        ? theme.successLight
                        : theme.accentLight,
                    },
                  ]}
                >
                  <MaterialIcons
                    name={icons[category]}
                    size={20}
                    color={personal ? theme.success : theme.accentText}
                  />
                </View>
                <Text style={[s.category, { color: theme.textSecondary }]}>
                  {category}
                </Text>
                <Text style={[s.time, { color: theme.textSecondary }]}>
                  {notificationTime(item.timestamp)}
                </Text>
                {!item.isRead && (
                  <View
                    style={[
                      s.unreadDot,
                      { backgroundColor: theme.accentCoral },
                    ]}
                  />
                )}
              </View>
              <Text style={[s.notificationTitle, { color: theme.text }]}>
                {item.title}
              </Text>
              <Text
                numberOfLines={3}
                style={[s.message, { color: theme.textSecondary }]}
              >
                {item.message}
              </Text>
              <View
                style={[
                  s.notificationAction,
                  { borderTopColor: theme.borderLight },
                ]}
              >
                <Text style={[s.actionText, { color: theme.accentText }]}>
                  {destination?.label ?? "Read update"}
                </Text>
                <MaterialIcons
                  name="arrow-forward"
                  size={18}
                  color={theme.accentText}
                />
              </View>
            </Pressable>
          );
        }}
        ListFooterComponent={
          data && data.items.length > 0 ? (
            <View style={s.footer}>
              <View
                style={[s.footerDot, { backgroundColor: theme.accentCoral }]}
              />
              <Text style={[s.footerText, { color: theme.textTertiary }]}>
                {data.total > data.items.length
                  ? "Showing your latest " + data.items.length + " updates"
                  : "A little less guessing. A little more home."}
              </Text>
            </View>
          ) : undefined
        }
      />
      <Modal
        visible={Boolean(detail)}
        transparent
        animationType="fade"
        onRequestClose={() => setDetail(null)}
      >
        <View style={[s.modalOverlay, { backgroundColor: theme.modalScrim }]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setDetail(null)}
            accessibilityLabel="Close notification"
            accessibilityRole="button"
          />
          <View
            accessibilityViewIsModal
            style={[
              s.detailSheet,
              {
                backgroundColor: theme.surface,
                paddingBottom: Math.max(insets.bottom, 24),
              },
            ]}
          >
            <View style={s.detailHeader}>
              <Text style={[s.eyebrow, { color: theme.accentText }]}>
                {detail ? notificationCategory(detail).toUpperCase() : ""}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close notification details"
                onPress={() => setDetail(null)}
                style={s.toolButton}
              >
                <MaterialIcons name="close" size={24} color={theme.text} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text
                accessibilityRole="header"
                style={[s.detailTitle, { color: theme.text }]}
              >
                {detail?.title}
              </Text>
              <Text style={[s.detailTime, { color: theme.textSecondary }]}>
                {detail && Number.isFinite(Date.parse(detail.timestamp))
                  ? new Date(detail.timestamp).toLocaleString("en-NG", {
                      dateStyle: "long",
                      timeStyle: "short",
                    })
                  : ""}
              </Text>
              <Text
                selectable
                style={[s.detailMessage, { color: theme.textSecondary }]}
              >
                {detail?.message}
              </Text>
            </ScrollView>
            <Pressable
              accessibilityRole="button"
              onPress={() => setDetail(null)}
              style={[
                s.button,
                {
                  backgroundColor: theme.primary,
                  alignSelf: "stretch",
                  justifyContent: "center",
                },
              ]}
            >
              <Text style={[s.buttonText, { color: theme.textOn }]}>
                Got it
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1 },
  toolbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  toolButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  toolbarTitle: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 11,
    letterSpacing: 2,
  },
  intro: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 24, gap: 9 },
  eyebrow: {
    fontFamily: typography.fonts.bold,
    fontSize: 10,
    letterSpacing: 1.7,
  },
  title: {
    fontFamily: typography.fonts.bold,
    fontSize: 32,
    letterSpacing: -1.2,
    flexShrink: 1,
  },
  subtitle: {
    fontFamily: typography.fonts.regular,
    fontSize: 14,
    lineHeight: 22,
  },
  summary: {
    marginHorizontal: 22,
    padding: 22,
    borderRadius: 26,
    borderWidth: 1,
    overflow: "hidden",
  },
  orbit: {
    position: "absolute",
    width: 180,
    height: 180,
    borderRadius: 90,
    borderWidth: 1,
    borderColor: "rgba(240,161,129,0.16)",
    right: -65,
    top: 38,
  },
  summaryTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 18,
  },
  summaryIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "rgba(240,161,129,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  summaryEyebrow: {
    flex: 1,
    fontFamily: typography.fonts.semiBold,
    fontSize: 10,
    letterSpacing: 2,
    color: "#CED8CE",
  },
  summaryCount: {
    minWidth: 32,
    height: 32,
    borderRadius: 16,
    paddingHorizontal: 7,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EAA080",
  },
  summaryCountText: {
    fontFamily: typography.fonts.bold,
    fontSize: 13,
    color: "#201B17",
  },
  summaryTitle: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 23,
    letterSpacing: -0.6,
    color: "#F4F1EA",
  },
  summaryDescription: {
    fontFamily: typography.fonts.regular,
    fontSize: 13,
    lineHeight: 21,
    color: "#C4CFC5",
    marginTop: 7,
  },
  markAll: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
    alignSelf: "flex-start",
    marginTop: 10,
  },
  markAllText: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 12,
    color: "#F4F1EA",
  },
  filters: { paddingHorizontal: 22, paddingTop: 24, paddingBottom: 8, gap: 8 },
  filter: {
    minHeight: 44,
    paddingHorizontal: 17,
    paddingVertical: 10,
    borderRadius: 24,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  filterText: { fontFamily: typography.fonts.semiBold, fontSize: 12 },
  filterCount: {
    minWidth: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    paddingVertical: 2,
    alignItems: "center",
  },
  filterCountText: { fontFamily: typography.fonts.bold, fontSize: 10 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 26,
    paddingTop: 24,
    paddingBottom: 14,
  },
  sectionTitle: { fontFamily: typography.fonts.semiBold, fontSize: 12 },
  sectionRule: { flex: 1, height: StyleSheet.hairlineWidth },
  sectionCount: { fontFamily: typography.fonts.medium, fontSize: 11 },
  notification: {
    marginHorizontal: 22,
    marginBottom: 12,
    padding: 18,
    borderRadius: 22,
    borderWidth: 1,
  },
  notificationTop: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 9,
    marginBottom: 14,
  },
  typeIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  category: { flex: 1, fontFamily: typography.fonts.semiBold, fontSize: 11 },
  time: { fontFamily: typography.fonts.regular, fontSize: 10 },
  unreadDot: { width: 6, height: 6, borderRadius: 3 },
  notificationTitle: {
    fontFamily: typography.fonts.bold,
    fontSize: 16,
    lineHeight: 23,
    letterSpacing: -0.35,
  },
  message: {
    fontFamily: typography.fonts.regular,
    fontSize: 13,
    lineHeight: 21,
    marginTop: 6,
  },
  notificationAction: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginTop: 14,
    paddingTop: 13,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  actionText: { fontFamily: typography.fonts.semiBold, fontSize: 12 },
  empty: {
    paddingHorizontal: 32,
    paddingTop: 36,
    paddingBottom: 36,
    alignItems: "center",
  },
  emptyArt: {
    width: 110,
    height: 110,
    borderRadius: 55,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
  },
  emptyIcon: {
    width: 78,
    height: 78,
    borderRadius: 39,
    alignItems: "center",
    justifyContent: "center",
  },
  emptySpark: {
    position: "absolute",
    right: -3,
    top: 4,
    padding: 5,
    borderRadius: 16,
  },
  emptyTitle: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 21,
    lineHeight: 29,
    letterSpacing: -0.5,
    textAlign: "center",
  },
  emptyDescription: {
    fontFamily: typography.fonts.regular,
    fontSize: 13,
    lineHeight: 22,
    textAlign: "center",
    marginTop: 10,
    maxWidth: 310,
  },
  button: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 22,
    paddingVertical: 15,
    minHeight: 48,
    borderRadius: 28,
    marginTop: 24,
  },
  buttonText: { fontFamily: typography.fonts.semiBold, fontSize: 13 },
  refreshError: {
    marginHorizontal: 22,
    marginTop: 16,
    paddingHorizontal: 14,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  refreshErrorText: {
    flex: 1,
    fontFamily: typography.fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    paddingVertical: 12,
  },
  retry: { minHeight: 44, justifyContent: "center" },
  footer: {
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 8,
  },
  footerDot: { width: 4, height: 4, borderRadius: 2 },
  footerText: {
    fontFamily: typography.fonts.regular,
    fontSize: 11,
    textAlign: "center",
  },
  modalOverlay: { flex: 1, justifyContent: "flex-end" },
  detailSheet: {
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingHorizontal: 24,
    paddingTop: 16,
    maxHeight: "85%",
  },
  detailHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  detailTitle: {
    fontFamily: typography.fonts.bold,
    fontSize: 24,
    lineHeight: 32,
  },
  detailTime: {
    fontFamily: typography.fonts.medium,
    fontSize: 12,
    marginTop: 12,
    marginBottom: 20,
  },
  detailMessage: {
    fontFamily: typography.fonts.regular,
    fontSize: 15,
    lineHeight: 26,
  },
});
