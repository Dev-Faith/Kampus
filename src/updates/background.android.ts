import AsyncStorage from "@react-native-async-storage/async-storage";
import * as TaskManager from "expo-task-manager";
import * as BackgroundTask from "expo-background-task";
import {
  channelId,
  checkInstalledBuild,
  notificationId,
  notifiedKey,
  supported,
  taskName,
} from "./androidRuntime";
import { checkUpdateNotification } from "./notificationCheck";

if (supported && !TaskManager.isTaskDefined(taskName)) {
  TaskManager.defineTask(taskName, async () => {
    try {
      const Notifications = await import("expo-notifications");
      await checkUpdateNotification({
        canNotify: async () => {
          if (!(await Notifications.getPermissionsAsync()).granted)
            return false;
          const channel =
            await Notifications.getNotificationChannelAsync(channelId);
          return (
            !!channel &&
            channel.importance !== Notifications.AndroidImportance.NONE
          );
        },
        findUpdate: checkInstalledBuild,
        lastNotified: async () =>
          Number(await AsyncStorage.getItem(notifiedKey)) || 0,
        notify: (latest) =>
          Notifications.scheduleNotificationAsync({
            identifier: notificationId,
            content: {
              title: "Kampus " + latest.version + " is available",
              body: "Tap to download the Android update.",
              data: {
                kind: "kampus-android-update",
                versionCode: latest.versionCode,
              },
            },
            trigger: { channelId },
          }),
        remember: (build) => AsyncStorage.setItem(notifiedKey, String(build)),
        dismiss: () => Notifications.dismissNotificationAsync(notificationId),
      });
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}
