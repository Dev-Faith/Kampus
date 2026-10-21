/**
 * Authentication Redux slice
 */

import type {
  AuthState,
  AuthUser,
  CurrentUserResponse,
  Student,
} from "@/types";
import { createSlice, PayloadAction } from "@reduxjs/toolkit";

const hasCompletedProfile = (
  user: AuthUser | Student | CurrentUserResponse | null,
  userRole: "student" | "landlord" | null,
) => {
  if (!user) return false;

  const explicitStatus = String(
    (user as any)?.profileStatus ?? "",
  ).toLowerCase();
  if (explicitStatus === "completed") return true;
  if (explicitStatus === "uncompleted") return false;

  if (userRole === "landlord") {
    const landlordUser = user as any;
    return Boolean(
      landlordUser.fullName &&
      landlordUser.bankName &&
      landlordUser.bankAccountName &&
      landlordUser.bankAccountNumber &&
      landlordUser.bvn,
    );
  }

  const studentUser = user as any;
  return Boolean(
    studentUser.fullName && studentUser.matricNumber && studentUser.department,
  );
};

const initialState: AuthState = {
  user: null,
  accessToken: null,
  refreshToken: null,
  userRole: null,
  profileCompleted: false,
  biometricUnlocked: true,
  isSessionRestored: false,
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
        user: AuthUser | Student | CurrentUserResponse;
        accessToken: string;
        refreshToken: string;
        userRole?: "student" | "landlord";
        profileCompleted?: boolean;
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
        state.userRole = String(action.payload.userRole).toLowerCase() as
          | "student"
          | "landlord";
      }
      state.profileCompleted =
        action.payload.profileCompleted ??
        hasCompletedProfile(
          action.payload.user,
          action.payload.userRole ?? state.userRole,
        );
      state.biometricUnlocked = true;
      state.isSessionRestored = true;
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
    setUser: (
      state,
      action: PayloadAction<AuthUser | Student | CurrentUserResponse>,
    ) => {
      state.user = action.payload;
    },
    setUserRole: (state, action: PayloadAction<"student" | "landlord">) => {
      state.userRole = String(action.payload).toLowerCase() as
        | "student"
        | "landlord";
    },
    setProfileCompleted: (state, action: PayloadAction<boolean>) => {
      state.profileCompleted = action.payload;
    },
    setBiometricUnlocked: (state, action: PayloadAction<boolean>) => {
      state.biometricUnlocked = action.payload;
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
      state.profileCompleted = false;
      state.biometricUnlocked = true;
      state.isSessionRestored = true;
    },
    restoreSession: (
      state,
      action: PayloadAction<{
        user: AuthUser | Student | CurrentUserResponse;
        accessToken: string;
        refreshToken: string;
        userRole?: "student" | "landlord" | null;
        profileCompleted?: boolean;
        onboardingCompleted?: boolean;
        loginMethod?: "otp" | "password" | null;
        biometricUnlocked?: boolean;
      }>,
    ) => {
      state.user = action.payload.user;
      state.accessToken = action.payload.accessToken;
      state.refreshToken = action.payload.refreshToken;
      state.isAuthenticated = true;
      state.isLoading = false;
      // Restore userRole - use the provided value even if it's null
      if (action.payload.userRole !== undefined) {
        state.userRole = action.payload.userRole
          ? (String(action.payload.userRole).toLowerCase() as
              | "student"
              | "landlord")
          : null;
      }
      state.profileCompleted =
        action.payload.profileCompleted ??
        hasCompletedProfile(
          action.payload.user,
          action.payload.userRole ?? state.userRole,
        );
      if (action.payload.biometricUnlocked !== undefined) {
        state.biometricUnlocked = action.payload.biometricUnlocked;
      } else {
        state.biometricUnlocked = true;
      }
      state.isSessionRestored = true;
      if (action.payload.onboardingCompleted !== undefined) {
        state.onboardingCompleted = action.payload.onboardingCompleted;
      }
      if (action.payload.loginMethod !== undefined) {
        state.loginMethod = action.payload.loginMethod;
      }
    },
    setSessionRestored: (state, action: PayloadAction<boolean>) => {
      state.isSessionRestored = action.payload;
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
  setProfileCompleted,
  setBiometricUnlocked,
  setOnboardingCompleted,
  setSessionRestored,
  logout,
  restoreSession,
  clearError,
} = authSlice.actions;

export default authSlice.reducer;
