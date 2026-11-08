import Constants, { ExecutionEnvironment } from "expo-constants";
import * as Application from "expo-application";
import { API_BASE_URL } from "@/utils/constants";
import { findAndroidUpdate } from "./release";

export const supported =
  Constants.executionEnvironment !== ExecutionEnvironment.StoreClient &&
  Application.applicationId === "com.faithadebayo.kampusmobile";

export const taskName = "kampus-android-release-check";
export const channelId = "app-updates";
export const notificationId = "kampus-latest-apk";
export const notifiedKey = "@kampus/updates/last-notified-build";

export function checkInstalledBuild() {
  return findAndroidUpdate(
    API_BASE_URL,
    Number(Application.nativeBuildVersion),
  );
}
