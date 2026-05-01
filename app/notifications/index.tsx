import {
  useGetNotificationsQuery,
  useMarkNotificationAsReadMutation,
} from "@/api/notifications.api";
import { useTheme } from "@/contexts/ThemeContext";
import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useMemo } from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Helper function to format relative time
const formatRelativeTime = (timestamp: string): string => {
  const now = new Date();
  const time = new Date(timestamp);
  const diffMs = now.getTime() - time.getTime();
  const diffMins = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;

  return time.toLocaleDateString();
};

export default function NotificationsScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const dynamicStyles = useMemo(() => createDynamicStyles(theme), [theme]);

  // Fetch notifications
  const { data: notificationsData, isLoading } = useGetNotificationsQuery();
  const [markAsRead] = useMarkNotificationAsReadMutation();

  const notifications = notificationsData?.items ?? [];

  const handleMarkAsRead = async (notificationId: string) => {
    try {
      await markAsRead({ id: notificationId }).unwrap();
    } catch (error) {
      console.error("Failed to mark notification as read:", error);
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView
        style={[styles.container, dynamicStyles.container]}
        edges={["top"]}
      >
        <View style={[styles.header, dynamicStyles.header]}>
          <TouchableOpacity
            style={[styles.backButton, dynamicStyles.backButton]}
            onPress={() => router.back()}
            activeOpacity={0.7}
          >
            <MaterialIcons name="chevron-left" size={24} color={theme.text} />
          </TouchableOpacity>
          <Text style={[styles.title, dynamicStyles.title]}>Notifications</Text>
          <View style={styles.backButtonSpacer} />
        </View>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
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
        <TouchableOpacity
          style={[styles.backButton, dynamicStyles.backButton]}
          onPress={() => router.back()}
          activeOpacity={0.7}
        >
          <MaterialIcons name="chevron-left" size={24} color={theme.text} />
        </TouchableOpacity>
        <Text style={[styles.title, dynamicStyles.title]}>Notifications</Text>
        <View style={styles.backButtonSpacer} />
      </View>

      {notifications.length === 0 ? (
        <View style={styles.emptyContainer}>
          <MaterialIcons
            name="notifications-off"
            size={48}
            color={theme.border}
            style={styles.emptyIcon}
          />
          <Text style={[styles.emptyText, dynamicStyles.emptyText]}>
            No notifications yet
          </Text>
          <Text style={[styles.emptySubtext, dynamicStyles.emptySubtext]}>
            You'll see updates about your bookings here
          </Text>
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <View
              style={[
                styles.card,
                dynamicStyles.card,
                !item.isRead && dynamicStyles.cardUnread,
              ]}
            >
              <View style={styles.cardHeader}>
                <View style={styles.cardTitleContainer}>
                  <Text style={[styles.cardTitle, dynamicStyles.cardTitle]}>
                    {item.title}
                  </Text>
                  {!item.isRead ? <View style={styles.unreadDot} /> : null}
                </View>
              </View>
              <Text style={[styles.cardMessage, dynamicStyles.cardMessage]}>
                {item.message}
              </Text>
              <View style={styles.cardFooter}>
                <Text style={[styles.cardTime, dynamicStyles.cardTime]}>
                  {formatRelativeTime(item.timestamp)}
                </Text>
                {!item.isRead && (
                  <TouchableOpacity
                    style={[
                      styles.markReadButton,
                      dynamicStyles.markReadButton,
                    ]}
                    onPress={() => handleMarkAsRead(item.id)}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[styles.markReadText, dynamicStyles.markReadText]}
                    >
                      Mark as read
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F5F5",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F3F3F3",
  },
  backButtonSpacer: {
    width: 40,
  },
  title: {
    fontSize: 22,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
  },
  centerContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  emptyIcon: {
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
    marginBottom: 4,
  },
  emptySubtext: {
    fontSize: 13,
    fontFamily: "Atkinson-Regular",
    color: "#999",
    textAlign: "center",
  },
  listContent: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 10,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    // borderColor: "#E0E0E0",
    padding: 14,
  },
  cardUnread: {
    backgroundColor: "#F9F9F9",
    // borderColor: "#D0D0D0",
  },
  cardHeader: {
    marginBottom: 8,
  },
  cardTitleContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardTitle: {
    fontSize: 15,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
    flex: 1,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#F44336",
    marginLeft: 8,
  },
  cardMessage: {
    fontSize: 13,
    fontFamily: "Atkinson-Regular",
    color: "#555",
    marginBottom: 10,
  },
  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardTime: {
    fontSize: 12,
    fontFamily: "Atkinson-Regular",
    color: "#999",
  },
  markReadButton: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: "#1D1D1D",
    borderRadius: 6,
  },
  markReadText: {
    fontSize: 11,
    fontFamily: "Atkinson-Bold",
    color: "#fff",
  },
});

const createDynamicStyles = (theme: any) =>
  StyleSheet.create({
    container: {
      backgroundColor: theme.background,
    },
    header: {
      backgroundColor: theme.surface,
      borderBottomColor: theme.border,
    },
    backButton: {
      backgroundColor: theme.surfaceSecondary,
    },
    title: {
      color: theme.text,
    },
    emptyText: {
      color: theme.text,
    },
    emptySubtext: {
      color: theme.textSecondary,
    },
    card: {
      backgroundColor: theme.surfaceSecondary,
      borderColor: theme.cardBorder,
    },
    cardUnread: {
      backgroundColor: theme.surfaceBackground,
      borderColor: theme.cardBorder,
    },
    cardTitle: {
      color: theme.text,
    },
    cardMessage: {
      color: theme.textSecondary,
    },
    cardTime: {
      color: theme.textTertiary,
    },
    markReadButton: {
      backgroundColor: theme.primary,
    },
    markReadText: {
      color: theme.buttonText,
    },
  });
