import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Application from "expo-application";
import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";
import { MaterialIcons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import {
  Alert,
  AppState,
  Linking,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useTheme } from "@/contexts/ThemeContext";
import {
  channelId,
  checkInstalledBuild,
  notificationId,
  supported,
  taskName,
} from "./androidRuntime";
import type { AndroidRelease } from "./release";
import type { NotificationResponse } from "expo-notifications";

const promptedKey = "@kampus/updates/last-prompted-build";
const permissionKey = "@kampus/updates/asked-permission";
let checking: ReturnType<typeof checkInstalledBuild> | undefined;
function latestRelease() {
  checking ??= checkInstalledBuild().finally(() => {
    checking = undefined;
  });
  return checking;
}

function openDownload(release: AndroidRelease) {
  return Linking.openURL(release.downloadUrl).catch(() => {
    Alert.alert(
      "Couldn’t open the download",
      "Check that a browser is installed, then try again from App updates.",
    );
  });
}

function offerDownload(release: AndroidRelease) {
  Alert.alert(
    "Kampus " + release.version + " is available",
    "Download the APK, then open it to finish updating.",
    [
      { text: "Later", style: "cancel" },
      {
        text: "Download update",
        onPress: () => {
          void openDownload(release);
        },
      },
    ],
    { cancelable: true },
  );
}

async function enableAlerts(manual = false) {
  const notifications = await import("expo-notifications");
  const channel = await notifications.setNotificationChannelAsync(channelId, {
    name: "App updates",
    importance: notifications.AndroidImportance.DEFAULT,
  });
  let permission = await notifications.getPermissionsAsync();
  if (
    !permission.granted &&
    permission.canAskAgain &&
    (manual || !(await AsyncStorage.getItem(permissionKey)))
  ) {
    await AsyncStorage.setItem(permissionKey, "1");
    permission = await notifications.requestPermissionsAsync();
  }
  if (
    !permission.granted ||
    channel?.importance === notifications.AndroidImportance.NONE
  ) {
    if (await TaskManager.isTaskRegisteredAsync(taskName))
      await BackgroundTask.unregisterTaskAsync(taskName);
    return false;
  }
  if (!(await TaskManager.isTaskRegisteredAsync(taskName))) {
    await BackgroundTask.registerTaskAsync(taskName, { minimumInterval: 360 });
  }
  return true;
}

export function UpdateNotice() {
  useEffect(() => {
    if (!supported) return;
    let mounted = true;
    let lastCheck = 0;
    let handledTap = false;
    let subscription: { remove(): void } | undefined;
    async function onActive() {
      if (
        !mounted ||
        AppState.currentState !== "active" ||
        Date.now() - lastCheck < 300000
      )
        return;
      lastCheck = Date.now();
      try {
        const release = await latestRelease();
        if (!release) {
          const notifications = await import("expo-notifications");
          await notifications.dismissNotificationAsync(notificationId);
          return;
        }
        const prompted = Number(await AsyncStorage.getItem(promptedKey));
        if (
          mounted &&
          !handledTap &&
          AppState.currentState === "active" &&
          prompted < release.versionCode
        ) {
          await AsyncStorage.setItem(promptedKey, String(release.versionCode));
          if (mounted) offerDownload(release);
        }
      } catch {
        // Offline checks are silent. The next foreground or background check retries.
      }
    }
    async function start() {
      const notifications = await import("expo-notifications");
      if (!mounted) return;
      const handleTap = (response: NotificationResponse | null) => {
        if (
          !response ||
          response.notification.request.content.data?.kind !==
            "kampus-android-update"
        )
          return;
        if (handledTap) return;
        handledTap = true;
        lastCheck = Date.now();
        notifications.clearLastNotificationResponse();
        // Fetch again so a stale notification follows the current publisher and never opens an older build.
        void latestRelease()
          .then(async (release) => {
            if (!mounted) return;
            if (release) {
              await AsyncStorage.setItem(
                promptedKey,
                String(release.versionCode),
              );
              await openDownload(release);
            } else Alert.alert("Kampus is up to date");
          })
          .catch(() =>
            Alert.alert(
              "Couldn’t check for an update",
              "Try again from App updates when you’re online.",
            ),
          )
          .finally(() => {
            handledTap = false;
          });
      };
      subscription =
        notifications.addNotificationResponseReceivedListener(handleTap);
      handleTap(notifications.getLastNotificationResponse());
      await enableAlerts().catch(() => false);
      await onActive();
    }
    const state = AppState.addEventListener("change", (next) => {
      if (next === "active") void onActive();
    });
    void start().catch(() => {
      void onActive();
    });
    return () => {
      mounted = false;
      state.remove();
      subscription?.remove();
    };
  }, []);
  return null;
}

export function AppUpdatesRow() {
  const { theme } = useTheme();
  const [busy, setBusy] = useState(false);
  if (!supported) return null;
  async function check() {
    setBusy(true);
    try {
      const release = await latestRelease();
      if (release) {
        offerDownload(release);
        return;
      }
      const enabled = await enableAlerts(true);
      Alert.alert(
        "You’re up to date",
        enabled
          ? "Kampus will notify you when a newer APK is available."
          : "To receive update alerts, allow App updates in your Android notification settings.",
        enabled
          ? [{ text: "Done" }]
          : [
              { text: "Later" },
              {
                text: "Open settings",
                onPress: () => {
                  void Linking.openSettings().catch(() => {});
                },
              },
            ],
      );
    } catch {
      Alert.alert(
        "Couldn’t check for an update",
        "Please try again when you’re online.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <TouchableOpacity
      accessibilityRole="button"
      disabled={busy}
      onPress={check}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        padding: 16,
        backgroundColor: theme.surface,
      }}
    >
      <MaterialIcons name="system-update" size={24} color={theme.accentDark} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: "Jakarta-SemiBold", color: theme.text }}>
          App updates
        </Text>
        <Text
          style={{ color: theme.textSecondary, fontSize: 12, marginTop: 2 }}
        >
          {busy
            ? "Checking…"
            : "Version " +
              Application.nativeApplicationVersion +
              " · Check for an update"}
        </Text>
      </View>
      <MaterialIcons
        name="chevron-right"
        size={20}
        color={theme.textSecondary}
      />
    </TouchableOpacity>
  );
}
