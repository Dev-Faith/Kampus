/**
 * AsyncStorage-based token and data persistence
 */

import type { AuthUser, Student } from "@/types";
import { STORAGE_KEYS } from "@/utils/constants";
import AsyncStorage from "@react-native-async-storage/async-storage";

export class StorageService {
  static async setAccessToken(token: string): Promise<void> {
    await AsyncStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, token);
  }

  static async getAccessToken(): Promise<string | null> {
    return AsyncStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
  }

  static async setRefreshToken(token: string): Promise<void> {
    await AsyncStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, token);
  }

  static async getRefreshToken(): Promise<string | null> {
    return AsyncStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
  }

  static async getTokens(): Promise<{
    accessToken: string | null;
    refreshToken: string | null;
  }> {
    const [accessToken, refreshToken] = await Promise.all([
      AsyncStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN),
      AsyncStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN),
    ]);
    return { accessToken, refreshToken };
  }

  static async setUser(user: AuthUser | Student): Promise<void> {
    await AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
  }

  static async getUser(): Promise<(AuthUser | Student) | null> {
    const user = await AsyncStorage.getItem(STORAGE_KEYS.USER);
    return user ? JSON.parse(user) : null;
  }

  static async setUserRole(role: "student" | "landlord"): Promise<void> {
    await AsyncStorage.setItem(STORAGE_KEYS.USER_ROLE, role);
  }

  static async getUserRole(): Promise<"student" | "landlord" | null> {
    return (await AsyncStorage.getItem(STORAGE_KEYS.USER_ROLE)) as
      | "student"
      | "landlord"
      | null;
  }

  static async setOnboardingCompleted(completed: boolean): Promise<void> {
    await AsyncStorage.setItem(
      STORAGE_KEYS.ONBOARDING_COMPLETED,
      JSON.stringify(completed),
    );
  }

  static async getOnboardingCompleted(): Promise<boolean> {
    const completed = await AsyncStorage.getItem(
      STORAGE_KEYS.ONBOARDING_COMPLETED,
    );
    return completed ? JSON.parse(completed) : false;
  }

  static async clearAuthData(): Promise<void> {
    await Promise.all([
      AsyncStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN),
      AsyncStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN),
      AsyncStorage.removeItem(STORAGE_KEYS.USER),
      AsyncStorage.removeItem(STORAGE_KEYS.USER_ROLE),
    ]);
  }

  static async clearAll(): Promise<void> {
    await AsyncStorage.clear();
  }

  static async setSavedLodges(lodgeIds: string[]): Promise<void> {
    await AsyncStorage.setItem(
      STORAGE_KEYS.SAVED_LODGES,
      JSON.stringify(lodgeIds),
    );
  }

  static async getSavedLodges(): Promise<string[]> {
    const saved = await AsyncStorage.getItem(STORAGE_KEYS.SAVED_LODGES);
    return saved ? JSON.parse(saved) : [];
  }

  static async setFilters(filters: Record<string, any>): Promise<void> {
    await AsyncStorage.setItem(STORAGE_KEYS.FILTERS, JSON.stringify(filters));
  }

  static async getFilters(): Promise<Record<string, any> | null> {
    const filters = await AsyncStorage.getItem(STORAGE_KEYS.FILTERS);
    return filters ? JSON.parse(filters) : null;
  }

  static async setItem(key: string, value: string): Promise<void> {
    await AsyncStorage.setItem(key, value);
  }

  static async getItem(key: string): Promise<string | null> {
    return AsyncStorage.getItem(key);
  }

  static async setBiometricEnabled(enabled: boolean): Promise<void> {
    try {
      await AsyncStorage.setItem(
        STORAGE_KEYS.BIOMETRIC_ENABLED,
        JSON.stringify(enabled),
      );
    } catch (error) {
      console.debug("[StorageService] setBiometricEnabled error:", error);
      // Continue even if storage fails
    }
  }

  static async getBiometricEnabled(): Promise<boolean> {
    try {
      const enabled = await AsyncStorage.getItem(
        STORAGE_KEYS.BIOMETRIC_ENABLED,
      );
      return enabled ? JSON.parse(enabled) : false;
    } catch (error) {
      console.debug("[StorageService] getBiometricEnabled error:", error);
      return false;
    }
  }

  static async setBiometricEnrolled(enrolled: boolean): Promise<void> {
    try {
      await AsyncStorage.setItem(
        STORAGE_KEYS.BIOMETRIC_ENROLLED,
        JSON.stringify(enrolled),
      );
    } catch (error) {
      console.debug("[StorageService] setBiometricEnrolled error:", error);
      // Continue even if storage fails
    }
  }

  static async getBiometricEnrolled(): Promise<boolean> {
    try {
      const enrolled = await AsyncStorage.getItem(
        STORAGE_KEYS.BIOMETRIC_ENROLLED,
      );
      return enrolled ? JSON.parse(enrolled) : false;
    } catch (error) {
      console.debug("[StorageService] getBiometricEnrolled error:", error);
      return false;
    }
  }

  static async disableBiometric(): Promise<void> {
    try {
      await AsyncStorage.removeItem(STORAGE_KEYS.BIOMETRIC_ENABLED);
      await AsyncStorage.removeItem(STORAGE_KEYS.BIOMETRIC_ENROLLED);
    } catch (error) {
      console.debug("[StorageService] disableBiometric error:", error);
      // Continue even if storage fails
    }
  }
}

export default StorageService;
