/**
 * Authentication Redux slice
 */

import type { AuthState, AuthUser, Student } from "@/types";
import { createSlice, PayloadAction } from "@reduxjs/toolkit";

const initialState: AuthState = {
  user: null,
  accessToken: null,
  refreshToken: null,
  userRole: null,
  isAuthenticated: false,
  isLoading: false,
  error: null,
  onboardingCompleted: false,
  loginMethod: null, // Track login method: "otp" or "password"
};

export const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.isLoading = action.payload;
    },
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
    },
    loginSuccess: (
      state,
      action: PayloadAction<{
        user: AuthUser | Student;
        accessToken: string;
        refreshToken: string;
        userRole?: "student" | "landlord";
        loginMethod?: "otp" | "password";
      }>,
    ) => {
      state.user = action.payload.user;
      state.accessToken = action.payload.accessToken;
      state.refreshToken = action.payload.refreshToken;
      state.isAuthenticated = true;
      state.isLoading = false;
      state.error = null;
      // Preserve userRole if provided, otherwise keep existing role
      if (action.payload.userRole) {
        state.userRole = action.payload.userRole;
      }
      // Set loginMethod if provided
      if (action.payload.loginMethod) {
        state.loginMethod = action.payload.loginMethod;
      }
    },
    loginFailure: (state, action: PayloadAction<string>) => {
      state.error = action.payload;
      state.isLoading = false;
    },
    setAccessToken: (state, action: PayloadAction<string>) => {
      state.accessToken = action.payload;
    },
    setRefreshToken: (state, action: PayloadAction<string>) => {
      state.refreshToken = action.payload;
    },
    setUser: (state, action: PayloadAction<AuthUser | Student>) => {
      state.user = action.payload;
    },
    setUserRole: (state, action: PayloadAction<"student" | "landlord">) => {
      state.userRole = action.payload;
    },
    setOnboardingCompleted: (state, action: PayloadAction<boolean>) => {
      state.onboardingCompleted = action.payload;
    },
    logout: (state) => {
      state.user = null;
      state.accessToken = null;
      state.refreshToken = null;
      state.userRole = null;
      state.isAuthenticated = false;
      state.error = null;
      state.isLoading = false;
      state.onboardingCompleted = false;
      state.loginMethod = null;
    },
    restoreSession: (
      state,
      action: PayloadAction<{
        user: AuthUser | Student;
        accessToken: string;
        refreshToken: string;
        userRole?: "student" | "landlord" | null;
        onboardingCompleted?: boolean;
        loginMethod?: "otp" | "password" | null;
      }>,
    ) => {
      state.user = action.payload.user;
      state.accessToken = action.payload.accessToken;
      state.refreshToken = action.payload.refreshToken;
      state.isAuthenticated = true;
      state.isLoading = false;
      // Restore userRole - use the provided value even if it's null
      if (action.payload.userRole !== undefined) {
        state.userRole = action.payload.userRole;
      }
      if (action.payload.onboardingCompleted !== undefined) {
        state.onboardingCompleted = action.payload.onboardingCompleted;
      }
      if (action.payload.loginMethod !== undefined) {
        state.loginMethod = action.payload.loginMethod;
      }
    },
    clearError: (state) => {
      state.error = null;
    },
  },
});

export const {
  setLoading,
  setError,
  loginSuccess,
  loginFailure,
  setAccessToken,
  setRefreshToken,
  setUser,
  setUserRole,
  setOnboardingCompleted,
  logout,
  restoreSession,
  clearError,
} = authSlice.actions;

export default authSlice.reducer;
