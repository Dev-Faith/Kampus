import {
  useGetNotificationsQuery,
  useMarkAllNotificationsAsReadMutation,
  useMarkNotificationAsReadMutation,
} from "@/api/notifications.api";
import { radius, spacing, typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { useAppSelector } from "@/store/hooks";
import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const iconForType = (type: string): keyof typeof MaterialIcons.glyphMap => {
  switch (type) {
    case "payment": return "payments";
    case "inspection": return "fact-check";
    case "roommate": return "groups";
    case "booking": return "event-available";
    default: return "notifications-none";
  }
};

export default function NotificationsScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const { data, isLoading, isFetching, error, refetch } = useGetNotificationsQuery(undefined, { skip: !isAuthenticated });
  const [markRead] = useMarkNotificationAsReadMutation();
  const [markAllRead, { isLoading: isMarkingAll }] = useMarkAllNotificationsAsReadMutation();

  const openNotification = async (id: string, bookingId?: string, connectionId?: string) => {
    await markRead({ id });
    if (connectionId) router.push({pathname:"/roommates",params:{connectionId}});
    else if (bookingId) router.push(`/booking/${bookingId}`);
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={["top"]}>
      <View style={[styles.header, { backgroundColor: theme.surface, borderBottomColor: theme.border }]}>
        <TouchableOpacity style={[styles.backButton, { backgroundColor: theme.surfaceVariant, borderColor: theme.border }]} onPress={() => router.back()} accessibilityLabel="Back">
          <MaterialIcons name="chevron-left" size={24} color={theme.text} />
        </TouchableOpacity>
        <View style={styles.heading}>
          <Text style={[styles.title, { color: theme.text }]}>Notifications</Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            {data?.unreadCount ? `${data.unreadCount} unread` : "Updates about bookings and your account"}
          </Text>
        </View>
        {Boolean(data?.unreadCount) && (
          <TouchableOpacity onPress={() => markAllRead()} disabled={isMarkingAll} accessibilityLabel="Mark all as read">
            <Text style={[styles.markAll, { color: theme.accentDark }]}>{isMarkingAll ? "Saving…" : "Mark all read"}</Text>
          </TouchableOpacity>
        )}
      </View>

      {isLoading ? (
        <View style={styles.state}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={[styles.stateText, { color: theme.textSecondary }]}>Loading notifications</Text>
        </View>
      ) : error ? (
        <View style={styles.state}>
          <MaterialIcons name="cloud-off" size={38} color={theme.textTertiary} />
          <Text style={[styles.stateTitle, { color: theme.text }]}>Couldn’t load notifications</Text>
          <TouchableOpacity onPress={() => refetch()}><Text style={[styles.markAll, { color: theme.accentDark }]}>Try again</Text></TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={data?.items ?? []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={data?.items.length ? styles.list : styles.emptyList}
          refreshControl={<RefreshControl refreshing={isFetching && !isLoading} onRefresh={refetch} tintColor={theme.primary} />}
          ListEmptyComponent={
            <View style={styles.state}>
              <View style={[styles.emptyIcon, { backgroundColor: theme.surfaceVariant }]}>
                <MaterialIcons name="notifications-none" size={30} color={theme.textTertiary} />
              </View>
              <Text style={[styles.stateTitle, { color: theme.text }]}>No notifications yet</Text>
              <Text style={[styles.stateText, { color: theme.textSecondary }]}>Booking and account updates will appear here.</Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => openNotification(item.id, item.data?.bookingId, item.type==="roommate"?item.data?.connectionId:undefined)}
              style={[styles.row, { backgroundColor: theme.surface, borderColor: theme.border }, !item.isRead && { borderLeftColor: theme.accentCoral, borderLeftWidth: 3 }]}
            >
              <View style={[styles.rowIcon, { backgroundColor: theme.surfaceVariant }]}>
                <MaterialIcons name={iconForType(item.type)} size={20} color={theme.accentDark} />
              </View>
              <View style={styles.rowCopy}>
                <View style={styles.rowHeading}>
                  <Text style={[styles.rowTitle, { color: theme.text }]} numberOfLines={1}>{item.title}</Text>
                  {!item.isRead && <View style={[styles.unreadDot, { backgroundColor: theme.accentCoral }]} />}
                </View>
                <Text style={[styles.message, { color: theme.textSecondary }]}>{item.message}</Text>
                <Text style={[styles.time, { color: theme.textTertiary }]}>{new Date(item.timestamp).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}</Text>
              </View>
            </TouchableOpacity>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: 1 },
  backButton: { width: 40, height: 40, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", borderWidth: 1 },
  heading: { flex: 1 },
  title: { fontFamily: typography.fonts.bold, fontSize: 18 },
  subtitle: { fontFamily: typography.fonts.regular, fontSize: 12, marginTop: 2 },
  markAll: { fontFamily: typography.fonts.semiBold, fontSize: 12 },
  list: { padding: spacing.lg, gap: spacing.sm },
  emptyList: { flexGrow: 1, justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1 },
  rowIcon: { width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: radius.pill },
  rowCopy: { flex: 1, gap: 4 },
  rowHeading: { flexDirection: "row", alignItems: "center", gap: 8 },
  rowTitle: { flex: 1, fontFamily: typography.fonts.semiBold, fontSize: 14 },
  message: { fontFamily: typography.fonts.regular, fontSize: 13, lineHeight: 19 },
  time: { fontFamily: typography.fonts.regular, fontSize: 11, marginTop: 2 },
  unreadDot: { width: 7, height: 7, borderRadius: radius.pill },
  state: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: spacing.xxl, gap: spacing.sm },
  stateTitle: { fontFamily: typography.fonts.semiBold, fontSize: 16, textAlign: "center" },
  stateText: { fontFamily: typography.fonts.regular, fontSize: 13, textAlign: "center" },
  emptyIcon: { width: 64, height: 64, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", marginBottom: spacing.sm },
});
