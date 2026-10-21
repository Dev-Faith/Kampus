/**
 * App-wide constants
 */

export const AMENITIES = [
  { id: "prepaid_meter", name: "Prepaid Meter", icon: "flash" },
  { id: "borehole", name: "Borehole", icon: "water" },
  { id: "starlink", name: "Starlink Internet", icon: "wifi" },
  { id: "ac", name: "Air Conditioning", icon: "thermometer" },
  { id: "kitchen", name: "Kitchen", icon: "utensils" },
  { id: "parking", name: "Parking Space", icon: "car" },
  { id: "security", name: "24/7 Security", icon: "shield" },
  { id: "generator", name: "Generator", icon: "bolt" },
  { id: "pool", name: "Swimming Pool", icon: "water-pool" },
  { id: "gym", name: "Gym", icon: "dumbbell" },
];

export const LODGE_CATEGORIES = [
  { id: "all", name: "All", icon: "apps" },
  { id: "lodge", name: "Lodges", icon: "home" },
  { id: "room", name: "Rooms", icon: "door" },
  { id: "apartment", name: "Apartments", icon: "building" },
  { id: "hostel", name: "Hostels", icon: "bed" },
  { id: "premium", name: "Premium", icon: "star" },
  { id: "flat", name: "Flats", icon: "layers" },
];

export const NIGERIAN_UNIVERSITIES = [
  { id: "all", name: "All Campuses", shortName: "All Campuses", state: "All" },
  { id: "unilag", name: "University of Lagos", shortName: "UNILAG (Akoka)", state: "Lagos" },
  { id: "ui", name: "University of Ibadan", shortName: "UI (Agodi)", state: "Oyo" },
  { id: "oau", name: "Obafemi Awolowo University", shortName: "OAU (Ile-Ife)", state: "Osun" },
  { id: "futa", name: "Federal Univ. of Tech, Akure", shortName: "FUTA (Akure)", state: "Ondo" },
  { id: "unn", name: "University of Nigeria, Nsukka", shortName: "UNN (Nsukka)", state: "Enugu" },
  { id: "unilorin", name: "University of Ilorin", shortName: "UNILORIN", state: "Kwara" },
  { id: "uniben", name: "University of Benin", shortName: "UNIBEN (Ugbowo)", state: "Edo" },
  { id: "covenant", name: "Covenant University", shortName: "Covenant (Ota)", state: "Ogun" },
  { id: "lasu", name: "Lagos State University", shortName: "LASU (Ojo)", state: "Lagos" },
  { id: "abu", name: "Ahmadu Bello University", shortName: "ABU (Zaria)", state: "Kaduna" },
  { id: "futminna", name: "Federal Univ. of Tech, Minna", shortName: "FUTMINNA", state: "Niger" },
];

export const OTP_EXPIRY_SECONDS = 300; // 5 minutes
export const OTP_RESEND_COOLDOWN_SECONDS = 30;
export const INSPECTION_WINDOW_DAYS = 14;
export const TOKEN_REFRESH_BUFFER_SECONDS = 60; // Refresh 1 minute before expiry

const normalizeApiBaseUrl = (url?: string): string => {
  if (!url || !url.trim()) return "https://kampus-backend.vercel.app/api";
  let cleaned = url.trim().replace(/\/+$/, "");
  if (!cleaned.endsWith("/api")) {
    cleaned = `${cleaned}/api`;
  }
  return cleaned;
};

export const API_BASE_URL = normalizeApiBaseUrl(
  process.env.EXPO_PUBLIC_API_BASE_URL,
);

export const STATUS_CODES = {
  SUCCESS: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  SERVER_ERROR: 500,
};

export const PAYMENT_GATEWAYS = {
  PAYSTACK: "paystack",
  FLUTTERWAVE: "flutterwave",
};

export const STORAGE_KEYS = {
  ACCESS_TOKEN: "@kampus_access_token",
  REFRESH_TOKEN: "@kampus_refresh_token",
  USER: "@kampus_user",
  FILTERS: "@kampus_filters",
  SAVED_LODGES: "@kampus_saved_lodges",
  USER_ROLE: "@kampus_user_role",
  ONBOARDING_COMPLETED: "@kampus_onboarding_completed",
  PROFILE_COMPLETED: "@kampus_profile_completed",
  BIOMETRIC_ENABLED: "@kampus_biometric_enabled",
  BIOMETRIC_ENROLLED: "@kampus_biometric_enrolled",
  BIOMETRIC_USER_ID: "@kampus_biometric_user_id",
  THEME_PREFERENCE: "@kampus_theme_preference",
};
