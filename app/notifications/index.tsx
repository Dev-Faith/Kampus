import { EmptyState } from "@/components/ui";
import { radius, typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function NotificationsScreen() {
  const router = useRouter();
  const { theme } = useTheme();

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
      edges={["top"]}
    >
      <View
        style={[
          styles.header,
          {
            backgroundColor: theme.surface,
            borderBottomColor: theme.border,
          },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.backButton,
            {
              backgroundColor: theme.surfaceVariant,
              borderColor: theme.border,
            },
          ]}
          onPress={() => router.back()}
          activeOpacity={0.7}
        >
          <MaterialIcons name="chevron-left" size={24} color={theme.text} />
        </TouchableOpacity>
        <Text
          style={[
            styles.title,
            {
              color: theme.text,
              fontFamily: typography.fonts.bold,
            },
          ]}
        >
          Notifications
        </Text>
        <View style={styles.backButtonSpacer} />
      </View>

      <View style={styles.content}>
        <EmptyState
          icon="notifications-none"
          title="No Notifications Yet"
          description="You're completely up to date. You will receive real-time alerts here when landlords respond to your inquiries or bookings change status."
          action={{
            title: "Back to Home",
            onPress: () => router.push("/(tabs)"),
            variant: "outline",
          }}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  backButtonSpacer: {
    width: 40,
  },
  title: {
    fontSize: 18,
    letterSpacing: -0.2,
  },
  content: {
    flex: 1,
    justifyContent: "center",
  },
});

