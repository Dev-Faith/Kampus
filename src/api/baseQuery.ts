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
import {
  BaseQueryFn,
  FetchArgs,
  fetchBaseQuery,
  FetchBaseQueryError,
} from "@reduxjs/toolkit/query";

export const baseQuery = fetchBaseQuery({
  baseUrl: API_BASE_URL,
  timeout: 30000,
  prepareHeaders: async (headers, { getState, endpoint }) => {
    // Check if auth header injection should be bypassed (e.g. for refresh or public auth endpoints)
    const isPublicEndpoint =
      endpoint === "login" ||
      endpoint === "sendOTP" ||
      endpoint === "verifyOTP" ||
      endpoint === "resendOTP" ||
      endpoint === "registrationStatus" ||
      endpoint === "refreshToken";

    const shouldSkipAuth =
      headers.get("x-skip-auth") === "true" ||
      headers.get("Authorization") === "none" ||
      isPublicEndpoint;

    if (shouldSkipAuth) {
      headers.delete("x-skip-auth");
      if (headers.get("Authorization") === "none") {
        headers.delete("Authorization");
      }
      headers.set("Content-Type", "application/json");
      return headers;
    }

    // Skip AsyncStorage / token injection when using mock API to avoid initialization issues
    if (!ENABLE_MOCK_API) {
      // If the caller already provided an explicit Authorization header, preserve it
      if (!headers.has("Authorization")) {
        const state = getState() as RootState;
        const tokenFromState = state.auth?.accessToken;

        try {
          const token =
            tokenFromState ||
            getAuthAccessTokenCache() ||
            (await StorageService.getAccessToken());

          if (token) {
            headers.set("Authorization", `Bearer ${token}`);
          }
        } catch (error) {
          console.debug("[baseQuery] Storage not ready for token injection");
        }
      }
    }
    headers.set("Content-Type", "application/json");
    return headers;
  },
});

const isPublicAuthUrl = (rawUrl?: string): boolean => {
  if (!rawUrl) return false;
  const cleanUrl = rawUrl.split("?")[0].replace(/\/+$/, "").toLowerCase();
  return (
    cleanUrl === "/auth/login" ||
    cleanUrl === "/auth/send-otp" ||
    cleanUrl === "/auth/verify-otp" ||
    cleanUrl.startsWith('/auth/email/') ||
    cleanUrl === '/auth/registration-status' ||
    cleanUrl === "/auth/refresh"
  );
};

// Singleton mutex lock for handling concurrent 401 token refreshes gracefully
let refreshPromise: Promise<boolean> | null = null;

const executeTokenRefresh = async (api: any): Promise<boolean> => {
  try {
    const state = api.getState() as RootState;
    const refreshToken =
      state.auth?.refreshToken ||
      getAuthRefreshTokenCache() ||
      (await StorageService.getRefreshToken());

    if (!refreshToken) {
      console.debug(
        "[baseQuery] No refresh token found in state, cache, or storage",
      );
      return false;
    }

    // Call /auth/refresh cleanly WITHOUT sending expired Authorization header
    const refreshResult = await baseQuery(
      {
        url: "/auth/refresh",
        method: "POST",
        body: { refreshToken },
        headers: {
          "x-skip-auth": "true",
        },
      },
      api,
      {} as any,
    );

    if (refreshResult.data) {
      const payload =
        (refreshResult.data as any)?.data ?? refreshResult.data;
      const newAccessToken = payload?.accessToken || payload?.token;
      const newRefreshToken = payload?.refreshToken || refreshToken;

      if (newAccessToken) {
        // Persist new credentials across storage, memory cache, and Redux
        await Promise.all([
          StorageService.setAccessToken(newAccessToken),
          StorageService.setRefreshToken(newRefreshToken),
        ]);

        setAuthTokenCache({
          accessToken: newAccessToken,
          refreshToken: newRefreshToken,
        });

        api.dispatch(setAccessToken(newAccessToken));
        api.dispatch(setRefreshToken(newRefreshToken));
        console.log("[baseQuery] Successfully refreshed token pair");
        return true;
      }
    }

    console.warn(
      "[baseQuery] Refresh endpoint returned no access token:",
      refreshResult,
    );
    return false;
  } catch (error) {
    console.warn("[baseQuery] Exception during token refresh:", error);
    return false;
  }
};

/**
 * Base query with re-auth handling and concurrent refresh queue
 */
export const baseQueryWithReauth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  const url = typeof args === "string" ? args : args.url;
  const method =
    typeof args === "string" ? "GET" : (args.method || "GET").toString();
  const isPublicAuthEndpoint = isPublicAuthUrl(url);

  // If public endpoint, explicitly pass x-skip-auth so prepareHeaders leaves out Authorization
  let requestArgs = args;
  if (isPublicAuthEndpoint) {
    if (typeof args === "string") {
      requestArgs = {
        url: args,
        headers: { "x-skip-auth": "true" },
      };
    } else {
      const existingHeaders =
        args.headers instanceof Headers
          ? Object.fromEntries((args.headers as any).entries())
          : (args.headers as Record<string, string>) || {};
      requestArgs = {
        ...args,
        headers: {
          ...existingHeaders,
          "x-skip-auth": "true",
        },
      };
    }
  }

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

  let result = await baseQuery(requestArgs, api, extraOptions);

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
      data: url.startsWith('/auth/') || url.startsWith('/roommates/connections') ? '[private response omitted]' : result.data,
    });
  }

  // Handle 401 Unauthorized for non-public endpoints
  if (result.error && result.error.status === 401 && !isPublicAuthEndpoint) {
    if (!ENABLE_MOCK_API) {
      const state = api.getState() as RootState;
      const refreshToken =
        state.auth?.refreshToken ||
        getAuthRefreshTokenCache() ||
        (await StorageService.getRefreshToken());

      if (refreshToken) {
        if (!refreshPromise) {
          refreshPromise = executeTokenRefresh(api).finally(() => {
            refreshPromise = null;
          });
        }

        const refreshSuccess = await refreshPromise;

        if (refreshSuccess) {
          // Retry original request with fresh token
          const freshToken = getAuthAccessTokenCache();
          let retryArgs = requestArgs;
          if (
            typeof requestArgs === "object" &&
            requestArgs !== null &&
            freshToken
          ) {
            if (requestArgs.headers) {
              if (requestArgs.headers instanceof Headers) {
                requestArgs.headers.set(
                  "Authorization",
                  `Bearer ${freshToken}`,
                );
                retryArgs = { ...requestArgs };
              } else {
                retryArgs = {
                  ...requestArgs,
                  headers: {
                    ...(requestArgs.headers as Record<string, string>),
                    Authorization: `Bearer ${freshToken}`,
                  },
                };
              }
            }
          }

          result = await baseQuery(retryArgs, api, extraOptions);
        } else {
          // Refresh definitively failed. Only force logout if session was active
          const currentState = api.getState() as RootState;
          const hadActiveSession =
            Boolean(currentState.auth?.isAuthenticated) ||
            Boolean(currentState.auth?.accessToken);

          if (hadActiveSession) {
            console.warn(
              "[baseQuery] Refresh token rejected or expired, logging out:",
              { method, url },
            );
            await StorageService.clearAuthData();
            clearAuthTokenCache();
            api.dispatch(logout());
          }
        }
      } else {
        // No refresh token available to recover the session
        const hadActiveSession =
          Boolean(state.auth?.isAuthenticated) ||
          Boolean(state.auth?.accessToken);

        if (hadActiveSession) {
          console.warn("[baseQuery] 401 with no refresh token, logging out:", {
            method,
            url,
          });
          await StorageService.clearAuthData();
          clearAuthTokenCache();
          api.dispatch(logout());
        }
      }
    }
  }

  return result;
};
