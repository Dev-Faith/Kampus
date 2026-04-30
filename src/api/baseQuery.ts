/**
 * RTK Query base configuration with auth interceptor
 */

import { ENABLE_MOCK_API, mockApiHandler } from "@/mocks/mockApiHandler";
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
  prepareHeaders: async (headers) => {
    // Skip AsyncStorage when using mock API to avoid initialization issues
    if (!ENABLE_MOCK_API) {
      const token = await AsyncStorage.getItem("@kampus_access_token");
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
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
  FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  // Check for mock API first
  const mockResponse = mockApiHandler({
    url: typeof args === "string" ? args : args.url,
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

  let result = await baseQuery(args, api, extraOptions);

  if (result.error && result.error.status === 401) {
    // Token expired, try refresh - skip in mock mode
    if (!ENABLE_MOCK_API) {
      const refreshToken = await AsyncStorage.getItem("@kampus_refresh_token");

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
          const { accessToken, refreshToken: newRefreshToken } =
            refreshResult.data as any;

          // Store new tokens
          await AsyncStorage.setItem("@kampus_access_token", accessToken);
          await AsyncStorage.setItem("@kampus_refresh_token", newRefreshToken);

          // Retry original request
          result = await baseQuery(args, api, extraOptions);
        }
      }
    }
  }

  return result;
};
