import { useTheme } from "@/contexts/ThemeContext";
import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useMemo } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function NotificationsScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const dynamicStyles = useMemo(() => createDynamicStyles(theme), [theme]);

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
          You'll see booking updates here when notifications are available.
        </Text>
      </View>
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
    borderBottomWidth: 1,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  backButtonSpacer: {
    width: 40,
  },
  title: {
    fontSize: 22,
    fontFamily: "Atkinson-Bold",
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
      backgroundColor: theme.surfaceVariant,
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
  });
