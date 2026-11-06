/**
 * Authentication service for login, logout, and token management
 */

import type {
  LoginRequest,
  LoginResponse,
  OTPVerificationRequest,
  ProfileSetupRequest,
  Student,
} from "@/types";
import { apiClient } from "./api-client";
import { StorageService } from "./storage.service";

export class AuthService {
  static async login(credentials: LoginRequest): Promise<LoginResponse> {
    try {
      const response = await apiClient.post<{ data: LoginResponse }>(
        "/auth/login",
        credentials,
      );
      return response.data.data;
    } catch (error) {
      throw error;
    }
  }

  static async sendOTP(
    email: string,
    password: string,
    userType: "STUDENT" | "LANDLORD",
  ): Promise<{ requestId: string; expiresIn: number }> {
    try {
      const response = await apiClient.post("/auth/email/send-otp", {
        email,
        password,
        userType,
      });
      return response.data.data;
    } catch (error) {
      throw error;
    }
  }

  static async verifyOTP(data: OTPVerificationRequest): Promise<LoginResponse> {
    try {
      const response = await apiClient.post<{ data: LoginResponse }>(
        "/auth/email/verify-otp",
        data,
      );
      return response.data.data;
    } catch (error) {
      throw error;
    }
  }

  static async completeProfile(data: ProfileSetupRequest): Promise<Student> {
    try {
      const response = await apiClient.put<{ data: Student }>(
        "/auth/profile",
        data,
      );
      return response.data.data;
    } catch (error) {
      throw error;
    }
  }

  static async getCurrentUser(): Promise<Student> {
    try {
      const response = await apiClient.get<{ data: Student }>("/auth/me");
      return response.data.data;
    } catch (error) {
      throw error;
    }
  }

  static async logout(): Promise<void> {
    try {
      await apiClient.post("/auth/logout");
    } finally {
      // Clear local storage regardless of API response
      await StorageService.clearAuthData();
    }
  }

  static async refreshToken(refreshToken: string) {
    try {
      const response = await apiClient.post("/auth/refresh", { refreshToken });
      return response.data.data;
    } catch (error) {
      throw error;
    }
  }

  static async validateToken(token: string): Promise<boolean> {
    try {
      const response = await apiClient.get("/auth/validate", {
        headers: { Authorization: `Bearer ${token}` },
      });
      return response.status === 200;
    } catch {
      return false;
    }
  }
}

export default AuthService;
