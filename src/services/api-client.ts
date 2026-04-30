/**
 * Axios instance and HTTP client configuration
 */

import { logout, setAccessToken } from "@/store/slices/authSlice";
import { store } from "@/store/store";
import { API_BASE_URL } from "@/utils/constants";
import AsyncStorage from "@react-native-async-storage/async-storage";
import axios, { AxiosError, AxiosInstance } from "axios";

export class ApiClient {
  private static instance: AxiosInstance;
  private static isRefreshing = false;
  private static failedQueue: any[] = [];

  static getInstance(): AxiosInstance {
    if (!ApiClient.instance) {
      ApiClient.instance = axios.create({
        baseURL: API_BASE_URL,
        timeout: 30000,
        headers: {
          "Content-Type": "application/json",
        },
      });

      // Request interceptor to inject token
      ApiClient.instance.interceptors.request.use(
        async (config) => {
          const token = await AsyncStorage.getItem("@kampus_access_token");
          if (token) {
            config.headers.Authorization = `Bearer ${token}`;
          }
          return config;
        },
        (error) => Promise.reject(error),
      );

      // Response interceptor for handling 401 and token refresh
      ApiClient.instance.interceptors.response.use(
        (response) => response,
        async (error: AxiosError) => {
          const originalRequest = error.config as any;

          if (error.response?.status === 401 && !originalRequest._retry) {
            if (ApiClient.isRefreshing) {
              return new Promise((resolve, reject) => {
                ApiClient.failedQueue.push({ resolve, reject });
              }).then((token) => {
                originalRequest.headers.Authorization = `Bearer ${token}`;
                return ApiClient.instance(originalRequest);
              });
            }

            originalRequest._retry = true;
            ApiClient.isRefreshing = true;

            try {
              const refreshToken = await AsyncStorage.getItem(
                "@kampus_refresh_token",
              );
              if (!refreshToken) {
                throw new Error("No refresh token available");
              }

              const response = await axios.post(
                `${API_BASE_URL}/auth/refresh`,
                { refreshToken },
                { headers: { "Content-Type": "application/json" } },
              );

              const { accessToken, refreshToken: newRefreshToken } =
                response.data;

              await AsyncStorage.setItem("@kampus_access_token", accessToken);
              await AsyncStorage.setItem(
                "@kampus_refresh_token",
                newRefreshToken,
              );

              store.dispatch(setAccessToken(accessToken));

              originalRequest.headers.Authorization = `Bearer ${accessToken}`;

              ApiClient.failedQueue.forEach(({ resolve }) =>
                resolve(accessToken),
              );
              ApiClient.failedQueue = [];

              return ApiClient.instance(originalRequest);
            } catch (refreshError) {
              ApiClient.failedQueue = [];
              store.dispatch(logout());
              return Promise.reject(refreshError);
            } finally {
              ApiClient.isRefreshing = false;
            }
          }

          return Promise.reject(error);
        },
      );
    }

    return ApiClient.instance;
  }
}

export const apiClient = ApiClient.getInstance();
