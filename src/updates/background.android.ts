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

if (supported && !TaskManager.isTaskDefined(taskName)) {
  TaskManager.defineTask(taskName, async () => {
    try {
      const Notifications = await import("expo-notifications");
      if (!(await Notifications.getPermissionsAsync()).granted)
        return BackgroundTask.BackgroundTaskResult.Success;
      const channel =
        await Notifications.getNotificationChannelAsync(channelId);
      if (channel?.importance === Notifications.AndroidImportance.NONE)
        return BackgroundTask.BackgroundTaskResult.Success;
      const latest = await checkInstalledBuild();
      if (!latest) {
        await Notifications.dismissNotificationAsync(notificationId);
        return BackgroundTask.BackgroundTaskResult.Success;
      }
      if (
        Number(await AsyncStorage.getItem(notifiedKey)) < latest.versionCode
      ) {
        await Notifications.scheduleNotificationAsync({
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
        });
        await AsyncStorage.setItem(notifiedKey, String(latest.versionCode));
      }
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}
