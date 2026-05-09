/**
 * General API types and responses
 */

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, any>;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: ApiError;
  timestamp: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface OTPRequest {
  phone: string;
  userType: "STUDENT" | "LANDLORD" | "ADMIN";
}

export interface OTPRequestResponse {
  requestId: string;
  expiresIn: number; // seconds
}

export interface PaymentInitRequest {
  bookingId: string;
  amount: number;
  email: string;
  phone: string;
}

export interface PaymentInitResponse {
  paymentReference: string;
  paymentUrl?: string;
  amount: number;
  currency: string;
}

export interface ToastNotification {
  id: string;
  type: "success" | "error" | "info" | "warning";
  message: string;
  duration?: number;
}
