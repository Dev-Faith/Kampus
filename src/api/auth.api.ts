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
  profileData: Pick<ProfileSetupRequest, "fullName" | "email"> &
    Partial<Omit<ProfileSetupRequest, "fullName" | "email">>;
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
        url: "/auth/email/send-otp",
        method: "POST",
        body: data,
        headers: {
          "x-skip-auth": "true",
        },
      }),
      transformResponse: (response: any) => response.data,
    }),

    registrationStatus: builder.query<
      { emailVerificationAvailable: boolean; message: string },
      void
    >({
      query: () => ({
        url: "/auth/registration-status",
        headers: { "x-skip-auth": "true" },
      }),
      transformResponse: (response: any) => response.data,
    }),

    resendOTP: builder.mutation<
      OTPRequestResponse,
      { email: string; requestId: string }
    >({
      query: (data) => ({
        url: "/auth/email/resend-otp",
        method: "POST",
        body: data,
        headers: { "x-skip-auth": "true" },
      }),
      transformResponse: (response: any) => response.data,
    }),

    verifyOTP: builder.mutation<OTPResponse, OTPVerificationRequest>({
      query: (data) => ({
        url: "/auth/email/verify-otp",
        method: "POST",
        body: data,
        headers: {
          "x-skip-auth": "true",
        },
      }),
      transformResponse: (response: any) => response.data,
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

    getCurrentUser: builder.query<CurrentUserResponse, string | { userId: string } | void>({
      // Scope profile setup caches to the signed-in account, even on a shared device.
      query: (identity) => ({
        url: "/auth/me",
        headers: typeof identity === "string"
          ? {
              Authorization: `Bearer ${identity}`,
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
  useResendOTPMutation,
  useRegistrationStatusQuery,
  useVerifyOTPMutation,
  useCompleteProfileMutation,
  useLazyGetCurrentUserQuery,
  useGetCurrentUserQuery,
  useLogoutMutation,
  useRefreshTokenMutation,
} = authApi;
