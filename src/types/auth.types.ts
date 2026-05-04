/**
 * Authentication-related types and interfaces
 */

export interface Student {
  id: string;
  email: string;
  phone: string;
  fullName: string;
  matricNumber: string;
  department: string;
  profilePicture?: string;
  createdAt: string;
  updatedAt: string;
}

// User object returned after OTP verification (before profile setup)
export interface AuthUser {
  id: string;
  email?: string;
  phone: string;
  fullName?: string;
  profilePicture?: string;
  createdAt?: string;
  updatedAt?: string;
  // Student-specific fields are optional (filled during profile setup)
  matricNumber?: string;
  department?: string;
}

export interface LoginRequest {
  emailOrPhone: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: Student;
}

export interface OTPVerificationRequest {
  phone: string;
  code: string;
}

export interface OTPResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser; // Use partial user that requires profile setup
}

export interface ProfileSetupRequest {
  fullName: string;
  matricNumber: string;
  department: string;
  profilePicture?: string;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

export interface RefreshTokenResponse {
  accessToken: string;
  refreshToken: string;
}

export interface AuthState {
  user: (AuthUser | Student) | null;
  accessToken: string | null;
  refreshToken: string | null;
  userRole: "student" | "landlord" | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  onboardingCompleted: boolean;
  loginMethod: "otp" | "password" | null;
}
