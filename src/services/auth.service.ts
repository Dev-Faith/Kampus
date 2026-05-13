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
      const response = await apiClient.post<LoginResponse>(
        "/auth/login",
        credentials,
      );
      return response.data;
    } catch (error) {
      throw error;
    }
  }

  static async sendOTP(
    phone: string,
  ): Promise<{ requestId: string; expiresIn: number }> {
    try {
      const response = await apiClient.post("/auth/send-otp", { phone });
      return response.data;
    } catch (error) {
      throw error;
    }
  }

  static async verifyOTP(data: OTPVerificationRequest): Promise<LoginResponse> {
    try {
      const response = await apiClient.post<LoginResponse>(
        "/auth/verify-otp",
        data,
      );
      return response.data;
    } catch (error) {
      throw error;
    }
  }

  static async completeProfile(data: ProfileSetupRequest): Promise<Student> {
    try {
      const response = await apiClient.put<Student>("/auth/profile", data);
      return response.data;
    } catch (error) {
      throw error;
    }
  }

  static async getCurrentUser(): Promise<Student> {
    try {
      const response = await apiClient.get<Student>("/auth/me");
      return response.data;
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
      return response.data;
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
