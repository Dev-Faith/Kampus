import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Application from "expo-application";
import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";
import { MaterialIcons } from "@expo/vector-icons";
import { useEffect, useState, useSyncExternalStore } from "react";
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
import {
  getAvailableUpdate,
  reportAvailableUpdate,
  subscribeToUpdates,
} from "./availability";
import { UpdateBanner } from "./UpdateBanner";

const permissionKey = "@kampus/updates/asked-permission";
let checking: ReturnType<typeof checkInstalledBuild> | undefined;
function latestRelease() {
  checking ??= checkInstalledBuild()
    .then((release) => {
      reportAvailableUpdate(release);
      return release;
    })
    .finally(() => {
      checking = undefined;
    });
  return checking;
}

async function downloadLatest() {
  try {
    const release = await latestRelease();
    if (release) await openDownload(release);
    else Alert.alert("Kampus is up to date");
  } catch {
    Alert.alert(
      "Couldn’t check for an update",
      "Please try again when you’re online.",
    );
  }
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
          void downloadLatest();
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
  const release = useSyncExternalStore(
    subscribeToUpdates,
    getAvailableUpdate,
    () => null,
  );
  const [dismissedBuild, setDismissedBuild] = useState(0);
  const [downloading, setDownloading] = useState(false);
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
    // Long app sessions also discover releases; inactive sessions use WorkManager.
    const interval = setInterval(() => {
      void onActive();
    }, 300000);
    void start().catch(() => {
      void onActive();
    });
    return () => {
      mounted = false;
      state.remove();
      clearInterval(interval);
      subscription?.remove();
    };
  }, []);
  if (!supported || !release || release.versionCode <= dismissedBuild)
    return null;
  return (
    <UpdateBanner
      release={release}
      busy={downloading}
      dismiss={() => setDismissedBuild(release.versionCode)}
      download={() => {
        if (downloading) return;
        setDownloading(true);
        void downloadLatest().finally(() => setDownloading(false));
      }}
    />
  );
}

export function AppUpdatesRow() {
  const { theme } = useTheme();
  const [busy, setBusy] = useState(false);
  const release = useSyncExternalStore(
    subscribeToUpdates,
    getAvailableUpdate,
    () => null,
  );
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
          ? "Update notifications are enabled. Android controls when background checks run."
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
            : release
              ? "Version " + release.version + " available · Download update"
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
