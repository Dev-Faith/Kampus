/**
 * RTK Query base configuration with auth interceptor
 */

import { ENABLE_MOCK_API, mockApiHandler } from "@/mocks/mockApiHandler";
import {
  clearAuthTokenCache,
  getAuthAccessTokenCache,
  getAuthRefreshTokenCache,
  setAuthTokenCache,
} from "@/services/authTokenCache";
import { StorageService } from "@/services/storage.service";
import {
  logout,
  setAccessToken,
  setRefreshToken,
} from "@/store/slices/authSlice";
import type { RootState } from "@/store/store";
import { API_BASE_URL } from "@/utils/constants";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  BaseQueryFn,
  FetchArgs,
  fetchBaseQuery,
  FetchBaseQueryError,
} from "@reduxjs/toolkit/query";

export const baseQuery = fetchBaseQuery({
  baseUrl: API_BASE_URL,
  timeout: 30000,
  prepareHeaders: async (headers, { getState }) => {
    // Skip AsyncStorage when using mock API to avoid initialization issues
    if (!ENABLE_MOCK_API) {
      const state = getState() as RootState;
      const tokenFromState = state.auth?.accessToken;

      try {
        const token =
          tokenFromState ||
          getAuthAccessTokenCache() ||
          (await AsyncStorage.getItem("@kampus_access_token"));
        if (token) {
          headers.set("Authorization", `Bearer ${token}`);
        }
      } catch (error) {
        // AsyncStorage not initialized yet, continue without token
        // This is normal for initial requests like OTP send
        console.debug("[baseQuery] AsyncStorage not ready for token injection");
      }
    }
    headers.set("Content-Type", "application/json");
    return headers;
  },
});

/**
 * Base query with re-auth handling
 */
export const baseQueryWithReauth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  const url = typeof args === "string" ? args : args.url;
  const method =
    typeof args === "string" ? "GET" : (args.method || "GET").toString();
  const isPublicAuthEndpoint = [
    "/auth/login",
    "/auth/send-otp",
    "/auth/verify-otp",
    "/auth/refresh",
  ].includes(url);

  // Check for mock API first
  const mockResponse = mockApiHandler({
    url,
    method: ((typeof args === "string" ? "GET" : args.method) || "GET") as
      | "GET"
      | "POST"
      | "PUT"
      | "DELETE"
      | "PATCH",
    body: typeof args === "object" ? args.body : undefined,
  });

  if (mockResponse) {
    return { data: mockResponse.body };
  }

  console.log("[baseQuery] calling baseQuery with args:", args);
  let result = await baseQuery(args, api, extraOptions);

  // Log request and response for debugging
  if (result.error) {
    console.log(`[baseQuery] ${url} failed:`, {
      method,
      status: result.error.status,
      statusText: (result.error as any).statusText,
      data: (result.error as any).data,
      fetchError: (result.error as any).error,
    });

    if (result.error.status === 401) {
      const errorData = (result.error as any).data;
      console.warn("[baseQuery] Unauthorized request (401):", {
        method,
        url,
        message: errorData?.message || "Invalid or missing token",
        error: errorData?.error,
        requestId: errorData?.requestId,
      });
    }
  } else {
    console.log(`[baseQuery] ${url} success:`, {
      method,
      data: result.data,
    });
  }

  if (result.error && result.error.status === 401) {
    // Token expired, try refresh - skip in mock mode
    if (!ENABLE_MOCK_API) {
      try {
        const state = api.getState() as RootState;
        const refreshToken =
          state.auth?.refreshToken ||
          getAuthRefreshTokenCache() ||
          (await AsyncStorage.getItem("@kampus_refresh_token"));

        if (refreshToken) {
          const refreshResult = await baseQuery(
            {
              url: "/auth/refresh",
              method: "POST",
              body: { refreshToken },
            },
            api,
            extraOptions,
          );

          if (refreshResult.data) {
            const refreshPayload =
              (refreshResult.data as any)?.data ?? refreshResult.data;
            const { accessToken, refreshToken: newRefreshToken } =
              refreshPayload ?? {};

            if (!accessToken || !newRefreshToken) {
              console.debug(
                "[baseQuery] Refresh response missing token pair, skipping retry",
                refreshPayload,
              );
            } else {
              // Store new tokens
              await AsyncStorage.setItem("@kampus_access_token", accessToken);
              await AsyncStorage.setItem(
                "@kampus_refresh_token",
                newRefreshToken,
              );
              setAuthTokenCache({
                accessToken,
                refreshToken: newRefreshToken,
              });
              api.dispatch(setAccessToken(accessToken));
              api.dispatch(setRefreshToken(newRefreshToken));

              // Retry original request
              result = await baseQuery(args, api, extraOptions);
            }
          }
        }
      } catch (error) {
        // AsyncStorage error on token refresh, return original error
        console.debug(
          "[baseQuery] AsyncStorage error during token refresh:",
          error,
        );
      }
    }
  }

  if (result.error && result.error.status === 401 && !isPublicAuthEndpoint) {
    const errorData = (result.error as any).data;
    const state = api.getState() as RootState;
    const hasActiveSession =
      !!state.auth?.isAuthenticated ||
      !!state.auth?.accessToken ||
      !!getAuthAccessTokenCache();

    // Only force logout and wipe storage if an active session was verified and refresh failed
    if (hasActiveSession) {
      console.warn("[baseQuery] Active session expired, logging out:", {
        method,
        url,
        message: errorData?.message || "Invalid or missing token",
      });

      await StorageService.clearAuthData();
      clearAuthTokenCache();
      api.dispatch(logout());
    } else {
      console.debug(
        "[baseQuery] 401 on unauthenticated request, skipping forced logout wipe:",
        url,
      );
    }
  }

  return result;
};
