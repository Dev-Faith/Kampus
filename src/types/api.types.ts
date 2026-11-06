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
  email: string;
  password: string;
  userType: "STUDENT" | "LANDLORD";
}

export interface OTPRequestResponse {
  requestId: string;
  expiresIn: number; // seconds
  resendAfterSeconds: number;
}

export interface PaymentInitRequest {
  bookingId: string;
}

export interface PaymentInitResponse {
  paymentReference: string;
  paymentUrl: string | null;
  paymentMode?: "test" | "flutterwave";
  amount: number;
  currency: string;
}

export interface ToastNotification {
  id: string;
  type: "success" | "error" | "info" | "warning";
  message: string;
  duration?: number;
}
