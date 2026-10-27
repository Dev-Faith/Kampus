/**
 * RTK Query API for authentication endpoints
 */

import type {
  CurrentUserResponse,
  LoginRequest,
  LoginResponse,
  OTPRequest,
  OTPRequestResponse,
  OTPResponse,
  OTPVerificationRequest,
  ProfileSetupRequest,
  Student,
} from "@/types";
import { createApi } from "@reduxjs/toolkit/query/react";
import { baseQueryWithReauth } from "./baseQuery";

type CompleteProfileMutationRequest = {
  profileData: ProfileSetupRequest;
  accessToken?: string;
};

export const authApi = createApi({
  reducerPath: "authApi",
  baseQuery: baseQueryWithReauth,
  endpoints: (builder) => ({
    login: builder.mutation<LoginResponse, LoginRequest>({
      query: (credentials) => ({
        url: "/auth/login",
        method: "POST",
        body: credentials,
        headers: {
          "x-skip-auth": "true",
        },
      }),
      transformResponse: (response: any) => response.data,
    }),

    sendOTP: builder.mutation<OTPRequestResponse, OTPRequest>({
      query: (data) => ({
        url: "/auth/send-otp",
        method: "POST",
        body: data,
        headers: {
          "x-skip-auth": "true",
        },
      }),
    }),

    verifyOTP: builder.mutation<OTPResponse, OTPVerificationRequest>({
      query: (data) => ({
        url: "/auth/verify-otp",
        method: "POST",
        body: data,
        headers: {
          "x-skip-auth": "true",
        },
      }),
    }),

    completeProfile: builder.mutation<Student, CompleteProfileMutationRequest>({
      query: ({ profileData, accessToken }) => ({
        url: "/auth/profile",
        method: "PUT",
        body: profileData,
        headers: accessToken
          ? {
              Authorization: `Bearer ${accessToken}`,
            }
          : undefined,
      }),
      transformResponse: (response: any) => response.data,
    }),

    getCurrentUser: builder.query<CurrentUserResponse, string | void>({
      query: (accessToken) => ({
        url: "/auth/me",
        headers: accessToken
          ? {
              Authorization: `Bearer ${accessToken}`,
            }
          : undefined,
      }),
      transformResponse: (response: any) => response.data,
    }),

    logout: builder.mutation<void, void>({
      query: () => ({
        url: "/auth/logout",
        method: "POST",
      }),
    }),

    refreshToken: builder.mutation<LoginResponse, { refreshToken: string }>({
      query: (data) => ({
        url: "/auth/refresh",
        method: "POST",
        body: data,
        headers: {
          "x-skip-auth": "true",
        },
      }),
    }),

  }),
});

export const {
  useLoginMutation,
  useSendOTPMutation,
  useVerifyOTPMutation,
  useCompleteProfileMutation,
  useLazyGetCurrentUserQuery,
  useGetCurrentUserQuery,
  useLogoutMutation,
  useRefreshTokenMutation,
} = authApi;
