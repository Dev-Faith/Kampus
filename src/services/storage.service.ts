/**
 * AsyncStorage-based token and data persistence
 */

import type { Student } from "@/types";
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

  static async setUser(user: Student): Promise<void> {
    await AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
  }

  static async getUser(): Promise<Student | null> {
    const user = await AsyncStorage.getItem(STORAGE_KEYS.USER);
    return user ? JSON.parse(user) : null;
  }

  static async clearAuthData(): Promise<void> {
    await Promise.all([
      AsyncStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN),
      AsyncStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN),
      AsyncStorage.removeItem(STORAGE_KEYS.USER),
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
}

export default StorageService;
