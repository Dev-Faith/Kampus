/**
 * Validation functions for forms
 */

export const validateEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

export const validatePhone = (phone: string): boolean => {
  // Nigerian phone number format
  const phoneRegex = /^(\+234|0)[0-9]{10}$/;
  return phoneRegex.test(phone.replace(/\s/g, ""));
};

export const formatPhoneToInternational = (phone: string): string => {
  // Remove any spaces and special characters
  const cleaned = phone.replace(/\s/g, "").replace(/[^\d+]/g, "");

  // If already in international format, return as is
  if (cleaned.startsWith("+234")) {
    return cleaned;
  }

  // Convert local format (0) to international format (+234)
  if (cleaned.startsWith("0")) {
    return "+234" + cleaned.substring(1);
  }

  // If starts with 234 (without +), add +
  if (cleaned.startsWith("234")) {
    return "+" + cleaned;
  }

  // Default: assume it's a local number starting with 0
  return "+234" + cleaned;
};

export const validatePassword = (password: string): boolean => {
  // At least 8 characters, 1 uppercase, 1 lowercase, 1 number
  const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
  return passwordRegex.test(password);
};

export const validateOTP = (otp: string): boolean => {
  // 4-6 digits
  const otpRegex = /^\d{4,6}$/;
  return otpRegex.test(otp);
};

export const validateMatricNumber = (matricNumber: string): boolean => {
  // Basic format validation (adjust based on your school's format)
  return matricNumber.length >= 5 && matricNumber.length <= 20;
};

export const getPasswordErrorMessage = (password: string): string | null => {
  if (password.length < 8) {
    return "Password must be at least 8 characters";
  }
  if (!/[A-Z]/.test(password)) {
    return "Password must contain an uppercase letter";
  }
  if (!/[a-z]/.test(password)) {
    return "Password must contain a lowercase letter";
  }
  if (!/\d/.test(password)) {
    return "Password must contain a number";
  }
  return null;
};
