/**
 * AsyncStorage-based token and data persistence
 */

import type { AuthUser, CurrentUserResponse, Student } from "@/types";
import { STORAGE_KEYS } from "@/utils/constants";
import AsyncStorage from "@react-native-async-storage/async-storage";

export class StorageService {
  private static async withRetry<T>(
    operation: () => Promise<T>,
    fallback: T,
  ): Promise<T> {
    try {
      return await operation();
    } catch {
      try {
        await new Promise((resolve) => setTimeout(resolve, 500));
        return await operation();
      } catch {
        return fallback;
      }
    }
  }

  static async setAccessToken(token: string): Promise<void> {
    await this.withRetry(async () => {
      await AsyncStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, token);
    }, undefined);
  }

  static async getAccessToken(): Promise<string | null> {
    return this.withRetry(
      () => AsyncStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN),
      null,
    );
  }

  static async setRefreshToken(token: string): Promise<void> {
    await this.withRetry(async () => {
      await AsyncStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, token);
    }, undefined);
  }

  static async getRefreshToken(): Promise<string | null> {
    return this.withRetry(
      () => AsyncStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN),
      null,
    );
  }

  static async getTokens(): Promise<{
    accessToken: string | null;
    refreshToken: string | null;
  }> {
    return this.withRetry(
      async () => {
        const [accessToken, refreshToken] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN),
          AsyncStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN),
        ]);
        return { accessToken, refreshToken };
      },
      { accessToken: null, refreshToken: null },
    );
  }

  static async setUser(
    user: AuthUser | Student | CurrentUserResponse,
  ): Promise<void> {
    await this.withRetry(async () => {
      await AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
    }, undefined);
  }

  static async getUser(): Promise<
    (AuthUser | Student | CurrentUserResponse) | null
  > {
    return this.withRetry(async () => {
      const user = await AsyncStorage.getItem(STORAGE_KEYS.USER);
      return user ? JSON.parse(user) : null;
    }, null);
  }

  static async setUserRole(role: "student" | "landlord"): Promise<void> {
    await this.withRetry(async () => {
      await AsyncStorage.setItem(
        STORAGE_KEYS.USER_ROLE,
        String(role).toLowerCase(),
      );
    }, undefined);
  }

  static async getUserRole(): Promise<"student" | "landlord" | null> {
    return this.withRetry(async () => {
      const stored = await AsyncStorage.getItem(STORAGE_KEYS.USER_ROLE);
      if (!stored) return null;
      const normalized = String(stored).toLowerCase();
      return (normalized === "landlord" ? "landlord" : "student") as
        | "student"
        | "landlord"
        | null;
    }, null);
  }

  // Per-user role storage: stores role keyed by user id so multiple users
  // on the same device can have their preferred role persisted.
  static async setUserRoleFor(
    userId: string,
    role: "student" | "landlord",
  ): Promise<void> {
    await this.withRetry(async () => {
      await AsyncStorage.setItem(
        `${STORAGE_KEYS.USER_ROLE}:${userId}`,
        String(role).toLowerCase(),
      );
    }, undefined);
  }

  static async getUserRoleFor(
    userId: string,
  ): Promise<"student" | "landlord" | null> {
    return this.withRetry(async () => {
      const stored = await AsyncStorage.getItem(
        `${STORAGE_KEYS.USER_ROLE}:${userId}`,
      );
      if (!stored) return null;
      const normalized = String(stored).toLowerCase();
      return (normalized === "landlord" ? "landlord" : "student") as
        | "student"
        | "landlord"
        | null;
    }, null);
  }

  static async clearUserRoleFor(userId: string): Promise<void> {
    await this.withRetry(async () => {
      await AsyncStorage.removeItem(`${STORAGE_KEYS.USER_ROLE}:${userId}`);
    }, undefined);
  }

  static async setOnboardingCompleted(completed: boolean): Promise<void> {
    await this.withRetry(async () => {
      await AsyncStorage.setItem(
        STORAGE_KEYS.ONBOARDING_COMPLETED,
        JSON.stringify(completed),
      );
    }, undefined);
  }

  static async getOnboardingCompleted(): Promise<boolean> {
    return this.withRetry(async () => {
      const completed = await AsyncStorage.getItem(
        STORAGE_KEYS.ONBOARDING_COMPLETED,
      );
      return completed ? JSON.parse(completed) : false;
    }, false);
  }

  static async setProfileCompleted(completed: boolean): Promise<void> {
    await this.withRetry(async () => {
      await AsyncStorage.setItem(
        STORAGE_KEYS.PROFILE_COMPLETED,
        JSON.stringify(completed),
      );
    }, undefined);
  }

  static async getProfileCompleted(): Promise<boolean> {
    return this.withRetry(async () => {
      const completed = await AsyncStorage.getItem(
        STORAGE_KEYS.PROFILE_COMPLETED,
      );
      return completed ? JSON.parse(completed) : false;
    }, false);
  }

  static async clearAuthData(): Promise<void> {
    await this.withRetry(async () => {
      await Promise.all([
        AsyncStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN),
        AsyncStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN),
        AsyncStorage.removeItem(STORAGE_KEYS.USER),
        AsyncStorage.removeItem(STORAGE_KEYS.USER_ROLE),
        AsyncStorage.removeItem(STORAGE_KEYS.PROFILE_COMPLETED),
        AsyncStorage.removeItem(STORAGE_KEYS.BIOMETRIC_USER_ID),
      ]);
    }, undefined);
  }

  static async clearAll(): Promise<void> {
    await this.withRetry(async () => {
      await AsyncStorage.clear();
    }, undefined);
  }

  static async setSavedLodges(lodgeIds: string[]): Promise<void> {
    await this.withRetry(async () => {
      await AsyncStorage.setItem(
        STORAGE_KEYS.SAVED_LODGES,
        JSON.stringify(lodgeIds),
      );
    }, undefined);
  }

  static async getSavedLodges(): Promise<string[]> {
    return this.withRetry(async () => {
      const saved = await AsyncStorage.getItem(STORAGE_KEYS.SAVED_LODGES);
      return saved ? JSON.parse(saved) : [];
    }, []);
  }

  static async setFilters(filters: Record<string, any>): Promise<void> {
    await this.withRetry(async () => {
      await AsyncStorage.setItem(STORAGE_KEYS.FILTERS, JSON.stringify(filters));
    }, undefined);
  }

  static async getFilters(): Promise<Record<string, any> | null> {
    return this.withRetry(async () => {
      const filters = await AsyncStorage.getItem(STORAGE_KEYS.FILTERS);
      return filters ? JSON.parse(filters) : null;
    }, null);
  }

  static async setItem(key: string, value: string): Promise<void> {
    await this.withRetry(async () => {
      await AsyncStorage.setItem(key, value);
    }, undefined);
  }

  static async getItem(key: string): Promise<string | null> {
    return this.withRetry(() => AsyncStorage.getItem(key), null);
  }

  static async setBiometricEnabled(enabled: boolean): Promise<void> {
    await this.withRetry(async () => {
      await AsyncStorage.setItem(
        STORAGE_KEYS.BIOMETRIC_ENABLED,
        JSON.stringify(enabled),
      );
    }, undefined);
  }

  static async getBiometricEnabled(): Promise<boolean> {
    return this.withRetry(async () => {
      const enabled = await AsyncStorage.getItem(
        STORAGE_KEYS.BIOMETRIC_ENABLED,
      );
      return enabled ? JSON.parse(enabled) : false;
    }, false);
  }

  static async setBiometricEnrolled(enrolled: boolean): Promise<void> {
    await this.withRetry(async () => {
      await AsyncStorage.setItem(
        STORAGE_KEYS.BIOMETRIC_ENROLLED,
        JSON.stringify(enrolled),
      );
    }, undefined);
  }

  static async getBiometricEnrolled(): Promise<boolean> {
    return this.withRetry(async () => {
      const enrolled = await AsyncStorage.getItem(
        STORAGE_KEYS.BIOMETRIC_ENROLLED,
      );
      return enrolled ? JSON.parse(enrolled) : false;
    }, false);
  }

  static async disableBiometric(): Promise<void> {
    await this.withRetry(async () => {
      await AsyncStorage.removeItem(STORAGE_KEYS.BIOMETRIC_ENABLED);
      await AsyncStorage.removeItem(STORAGE_KEYS.BIOMETRIC_ENROLLED);
    }, undefined);
  }

  static async setBiometricUserId(userId: string): Promise<void> {
    await this.withRetry(async () => {
      await AsyncStorage.setItem(STORAGE_KEYS.BIOMETRIC_USER_ID, userId);
    }, undefined);
  }

  static async getBiometricUserId(): Promise<string | null> {
    return this.withRetry(
      () => AsyncStorage.getItem(STORAGE_KEYS.BIOMETRIC_USER_ID),
      null,
    );
  }

  static async clearBiometricUserId(): Promise<void> {
    await this.withRetry(async () => {
      await AsyncStorage.removeItem(STORAGE_KEYS.BIOMETRIC_USER_ID);
    }, undefined);
  }

  static async setThemePreference(theme: "dark" | "light"): Promise<void> {
    await this.withRetry(async () => {
      await Promise.all([
        AsyncStorage.setItem(STORAGE_KEYS.THEME_PREFERENCE, theme),
        AsyncStorage.setItem("theme_preference", theme),
      ]);
    }, undefined);
  }

  static async getThemePreference(): Promise<"dark" | "light" | null> {
    return this.withRetry(async () => {
      const stored =
        (await AsyncStorage.getItem(STORAGE_KEYS.THEME_PREFERENCE)) ||
        (await AsyncStorage.getItem("theme_preference"));
      if (stored === "dark" || stored === "light") {
        return stored;
      }
      return null;
    }, null);
  }
}
