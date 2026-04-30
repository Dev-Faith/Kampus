/**
 * RTK Query API for authentication endpoints
 */

import type {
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

export const authApi = createApi({
  reducerPath: "authApi",
  baseQuery: baseQueryWithReauth,
  endpoints: (builder) => ({
    login: builder.mutation<LoginResponse, LoginRequest>({
      query: (credentials) => ({
        url: "/auth/login",
        method: "POST",
        body: credentials,
      }),
    }),

    sendOTP: builder.mutation<OTPRequestResponse, OTPRequest>({
      query: (data) => ({
        url: "/auth/send-otp",
        method: "POST",
        body: data,
      }),
    }),

    verifyOTP: builder.mutation<OTPResponse, OTPVerificationRequest>({
      query: (data) => ({
        url: "/auth/verify-otp",
        method: "POST",
        body: data,
      }),
    }),

    completeProfile: builder.mutation<Student, ProfileSetupRequest>({
      query: (data) => ({
        url: "/auth/profile",
        method: "PUT",
        body: data,
      }),
    }),

    getCurrentUser: builder.query<Student, void>({
      query: () => "/auth/me",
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
      }),
    }),

    validateToken: builder.query<{ valid: boolean }, string>({
      query: (token) => ({
        url: "/auth/validate",
        headers: {
          Authorization: `Bearer ${token}`,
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
  useGetCurrentUserQuery,
  useLogoutMutation,
  useRefreshTokenMutation,
  useValidateTokenQuery,
} = authApi;
