import {
  BookingConfirmationRequest,
  LandlordProperty,
  LandlordStats,
  LandlordUser,
} from "@/types/landlord.types";
import { createSlice, PayloadAction } from "@reduxjs/toolkit";

interface CurrentEditingProperty extends Partial<LandlordProperty> {
  isNew?: boolean;
}

interface LandlordState {
  // Profile
  profile: LandlordUser | null;
  profileLoading: boolean;
  profileError: string | null;

  // Properties
  properties: LandlordProperty[];
  propertiesLoading: boolean;
  propertiesError: string | null;
  currentEditingProperty: CurrentEditingProperty | null;

  // Bookings
  bookings: BookingConfirmationRequest[];
  bookingsLoading: boolean;
  bookingsError: string | null;
  pendingBookingsCount: number;

  // Stats
  stats: LandlordStats | null;
  statsLoading: boolean;
  statsError: string | null;

  // UI State
  selectedPropertyId: string | null;
  showPropertyForm: boolean;
  confirmationModalBooking: BookingConfirmationRequest | null;
}

const initialState: LandlordState = {
  // Profile
  profile: null,
  profileLoading: false,
  profileError: null,

  // Properties
  properties: [],
  propertiesLoading: false,
  propertiesError: null,
  currentEditingProperty: null,

  // Bookings
  bookings: [],
  bookingsLoading: false,
  bookingsError: null,
  pendingBookingsCount: 0,

  // Stats
  stats: null,
  statsLoading: false,
  statsError: null,

  // UI
  selectedPropertyId: null,
  showPropertyForm: false,
  confirmationModalBooking: null,
};

const landlordSlice = createSlice({
  name: "landlord",
  initialState,
  reducers: {
    // Profile actions
    setLandlordProfile(state, action: PayloadAction<LandlordUser>) {
      state.profile = action.payload;
      state.profileError = null;
    },

    setProfileLoading(state, action: PayloadAction<boolean>) {
      state.profileLoading = action.payload;
    },

    setProfileError(state, action: PayloadAction<string | null>) {
      state.profileError = action.payload;
    },

    // Properties actions
    setProperties(state, action: PayloadAction<LandlordProperty[]>) {
      state.properties = action.payload;
      state.propertiesError = null;
    },

    addProperty(state, action: PayloadAction<LandlordProperty>) {
      state.properties.unshift(action.payload);
    },

    updateProperty(state, action: PayloadAction<LandlordProperty>) {
      const index = state.properties.findIndex(
        (p) => p.id === action.payload.id,
      );
      if (index !== -1) {
        state.properties[index] = action.payload;
      }
    },

    removeProperty(state, action: PayloadAction<string>) {
      state.properties = state.properties.filter(
        (p) => p.id !== action.payload,
      );
    },

    setPropertiesLoading(state, action: PayloadAction<boolean>) {
      state.propertiesLoading = action.payload;
    },

    setPropertiesError(state, action: PayloadAction<string | null>) {
      state.propertiesError = action.payload;
    },

    // Property editing
    setCurrentEditingProperty(
      state,
      action: PayloadAction<CurrentEditingProperty | null>,
    ) {
      state.currentEditingProperty = action.payload;
    },

    setShowPropertyForm(state, action: PayloadAction<boolean>) {
      state.showPropertyForm = action.payload;
    },

    setSelectedPropertyId(state, action: PayloadAction<string | null>) {
      state.selectedPropertyId = action.payload;
    },

    // Bookings actions
    setBookings(state, action: PayloadAction<BookingConfirmationRequest[]>) {
      state.bookings = action.payload;
      state.bookingsError = null;
      state.pendingBookingsCount = action.payload.filter(
        (b) => b.status === "pending" || b.status === "PENDING",
      ).length;
    },

    addBooking(state, action: PayloadAction<BookingConfirmationRequest>) {
      state.bookings.unshift(action.payload);
      if (
        action.payload.status === "pending" ||
        action.payload.status === "PENDING"
      ) {
        state.pendingBookingsCount += 1;
      }
    },

    updateBooking(state, action: PayloadAction<BookingConfirmationRequest>) {
      const index = state.bookings.findIndex((b) => b.id === action.payload.id);
      if (index !== -1) {
        const oldStatus = state.bookings[index].status;
        state.bookings[index] = action.payload;

        // Update pending count
        const wasPending = oldStatus === "pending" || oldStatus === "PENDING";
        const isNowPending =
          action.payload.status === "pending" ||
          action.payload.status === "PENDING";
        if (wasPending && !isNowPending) {
          state.pendingBookingsCount -= 1;
        } else if (!wasPending && isNowPending) {
          state.pendingBookingsCount += 1;
        }
      }
    },

    removeBooking(state, action: PayloadAction<string>) {
      const booking = state.bookings.find((b) => b.id === action.payload);
      if (
        booking &&
        (booking.status === "pending" || booking.status === "PENDING")
      ) {
        state.pendingBookingsCount -= 1;
      }
      state.bookings = state.bookings.filter((b) => b.id !== action.payload);
    },

    setBookingsLoading(state, action: PayloadAction<boolean>) {
      state.bookingsLoading = action.payload;
    },

    setBookingsError(state, action: PayloadAction<string | null>) {
      state.bookingsError = action.payload;
    },

    setConfirmationModalBooking(
      state,
      action: PayloadAction<BookingConfirmationRequest | null>,
    ) {
      state.confirmationModalBooking = action.payload;
    },

    // Stats actions
    setLandlordStats(state, action: PayloadAction<LandlordStats>) {
      state.stats = action.payload;
      state.statsError = null;
    },

    setStatsLoading(state, action: PayloadAction<boolean>) {
      state.statsLoading = action.payload;
    },

    setStatsError(state, action: PayloadAction<string | null>) {
      state.statsError = action.payload;
    },

    // Clear all landlord data (logout)
    resetLandlordState(state) {
      return initialState;
    },
  },
});

export const {
  // Profile
  setLandlordProfile,
  setProfileLoading,
  setProfileError,
  // Properties
  setProperties,
  addProperty,
  updateProperty,
  removeProperty,
  setPropertiesLoading,
  setPropertiesError,
  setCurrentEditingProperty,
  setShowPropertyForm,
  setSelectedPropertyId,
  // Bookings
  setBookings,
  addBooking,
  updateBooking,
  removeBooking,
  setBookingsLoading,
  setBookingsError,
  setConfirmationModalBooking,
  // Stats
  setLandlordStats,
  setStatsLoading,
  setStatsError,
  // Reset
  resetLandlordState,
} = landlordSlice.actions;

export default landlordSlice.reducer;
