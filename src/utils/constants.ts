/**
 * App-wide constants
 */

export const WEBSITE_URL = "https://www.kampus.homes";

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

export const ACCOMMODATION_CATEGORIES = [
  { id: "all", name: "All", icon: "apps" },
  {
    id: "single_room_shared",
    name: "Single room (toilet outside the room, no kitchen)",
    icon: "door",
  },
  { id: "self_contained", name: "Self-contained apartment", icon: "home" },
  {
    id: "one_bedroom_flat",
    name: "One-bedroom flat (room and parlour)",
    icon: "building",
  },
  { id: "two_bedroom_flat", name: "Two-bedroom flat", icon: "layers" },
];

export const NIGERIAN_UNIVERSITIES = [
  {
    id: "all",
    name: "All Campuses",
    shortName: "All Campuses",
    state: "All",
    comingSoon: false,
  },
  {
    id: "futminna",
    name: "Federal University of Technology, Minna",
    shortName: "FUTMINNA",
    state: "Niger",
    comingSoon: false,
  },
  {
    id: "unilag",
    name: "University of Lagos",
    shortName: "UNILAG",
    state: "Lagos",
    comingSoon: true,
  },
  {
    id: "ui",
    name: "University of Ibadan",
    shortName: "UI",
    state: "Oyo",
    comingSoon: true,
  },
  {
    id: "oau",
    name: "Obafemi Awolowo University",
    shortName: "OAU",
    state: "Osun",
    comingSoon: true,
  },
  {
    id: "futa",
    name: "Federal University of Technology, Akure",
    shortName: "FUTA",
    state: "Ondo",
    comingSoon: true,
  },
  {
    id: "unn",
    name: "University of Nigeria, Nsukka",
    shortName: "UNN",
    state: "Enugu",
    comingSoon: true,
  },
  {
    id: "unilorin",
    name: "University of Ilorin",
    shortName: "UNILORIN",
    state: "Kwara",
    comingSoon: true,
  },
  {
    id: "uniben",
    name: "University of Benin",
    shortName: "UNIBEN",
    state: "Edo",
    comingSoon: true,
  },
  {
    id: "covenant",
    name: "Covenant University",
    shortName: "Covenant",
    state: "Ogun",
    comingSoon: true,
  },
  {
    id: "lasu",
    name: "Lagos State University",
    shortName: "LASU",
    state: "Lagos",
    comingSoon: true,
  },
  {
    id: "abu",
    name: "Ahmadu Bello University",
    shortName: "ABU",
    state: "Kaduna",
    comingSoon: true,
  },
];

export const FUTMINNA_AREAS = [
  {
    id: "gidankwano",
    name: "Gidankwano",
    campus: "Gidankwano Campus",
    campusGroup: "gidan-kwano",
  },
  {
    id: "gidanpainti",
    name: "Gidanpainti",
    campus: "Gidankwano Campus",
    campusGroup: "gidan-kwano",
  },
  {
    id: "gidanmangoro",
    name: "Gidanmangoro",
    campus: "Gidankwano Campus",
    campusGroup: "gidan-kwano",
  },
  {
    id: "dama",
    name: "Dama",
    campus: "Gidankwano Campus",
    campusGroup: "gidan-kwano",
  },
  {
    id: "bosso_front",
    name: "Front of school",
    campus: "Bosso Campus",
    campusGroup: "bosso",
  },
  {
    id: "bosso_back",
    name: "Back of school",
    campus: "Bosso Campus",
    campusGroup: "bosso",
  },
];

export const accommodationCategoryLabel = (
  category?: string | null,
): string => {
  const match = ACCOMMODATION_CATEGORIES.find((item) => item.id === category);
  return (
    match?.name ??
    (category ? category.replace(/[_-]+/g, " ") : "Accommodation")
  );
};

export const shortUnitCategory = (category?: string | null) =>
  ({
    all: "All homes",
    single_room_shared: "Single room",
    self_contained: "Self-contained",
    one_bedroom_flat: "1-bedroom flat",
    two_bedroom_flat: "2-bedroom flat",
  })[category ?? ""] ??
  category?.replace(/[_-]+/g, " ") ??
  "Accommodation";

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
