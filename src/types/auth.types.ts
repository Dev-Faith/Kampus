/**
 * Authentication-related types and interfaces
 */

export type ProfileStatus = "UNCOMPLETED" | "COMPLETED";

export interface Student {
  hasPassword?: boolean;
  emailVerifiedAt?: string | null;
  phoneVerifiedAt?: string | null;
  id: string;
  email: string;
  phone: string;
  fullName: string;
  matricNumber: string;
  department: string;
  university?: string;
  profilePicture?: string;
  profileStatus?: ProfileStatus;
  createdAt: string;
  updatedAt: string;
}

export interface StudentProfile {
  id: string;
  userId: string;
  matricNumber: string;
  department: string;
  university?: string | null;
}

export interface LandlordProfile {
  id: string;
  userId: string;
  bankName?: string | null;
  bankAccountNumber?: string | null;
  bankAccountName?: string | null;
  bvn?: string | null;
  businessName?: string | null;
  businessRegistration?: string | null;
}

export interface CurrentUserResponse {
  hasPassword?: boolean;
  emailVerifiedAt?: string | null;
  phoneVerifiedAt?: string | null;
  id: string;
  phone: string | null;
  email: string | null;
  fullName: string;
  profileStatus?: ProfileStatus;
  role: "STUDENT" | "LANDLORD" | "ADMIN";
  profilePicture: string | null;
  student: StudentProfile | null;
  landlord: LandlordProfile | null;
  createdAt: string;
  updatedAt: string;
}

// User object returned after OTP verification (before profile setup)
export interface AuthUser {
  role?: "STUDENT" | "LANDLORD" | "ADMIN";
  hasPassword?: boolean;
  emailVerifiedAt?: string | null;
  phoneVerifiedAt?: string | null;
  id: string;
  email?: string;
  phone: string | null;
  fullName?: string;
  profileStatus?: ProfileStatus;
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
  role?: "STUDENT" | "LANDLORD";
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  // The backend may return a full current-user shape or student/auth user
  user: CurrentUserResponse | Student | AuthUser;
}

export interface OTPVerificationRequest {
  email: string;
  requestId: string;
  code: string;
}

export interface OTPResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser; // Use partial user that requires profile setup
}

export interface ProfileSetupRequest {
  email: string;
  phone: string;
  fullName: string;
  matricNumber: string;
  department: string;
  university?: string;
  profilePicture?: string;
  profileStatus?: ProfileStatus;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

export interface RefreshTokenResponse {
  accessToken: string;
  refreshToken: string;
}

export interface AuthState {
  user: (AuthUser | Student | CurrentUserResponse) | null;
  accessToken: string | null;
  refreshToken: string | null;
  userRole: "student" | "landlord" | null;
  profileCompleted: boolean;
  biometricUnlocked: boolean;
  isSessionRestored: boolean;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  onboardingCompleted: boolean;
  loginMethod: "otp" | "password" | null;
}
