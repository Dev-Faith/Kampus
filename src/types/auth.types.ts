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

export interface LoginRequest {
  email?: string;
  phone?: string;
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
  user: Student;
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
  user: Student | null;
  accessToken: string | null;
  refreshToken: string | null;
  userRole: "student" | "landlord" | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
}
