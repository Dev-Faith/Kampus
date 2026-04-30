/**
 * Bookings Redux slice for local booking state
 */

import type { Booking, BookingsState } from "@/types";
import { createSlice, PayloadAction } from "@reduxjs/toolkit";

const initialState: BookingsState = {
  items: [],
  currentBooking: null,
  filters: {},
  isLoading: false,
  error: null,
};

export const bookingsSlice = createSlice({
  name: "bookings",
  initialState,
  reducers: {
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.isLoading = action.payload;
    },
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
    },
    setBookings: (state, action: PayloadAction<Booking[]>) => {
      state.items = action.payload;
      state.isLoading = false;
    },
    setCurrentBooking: (state, action: PayloadAction<Booking | null>) => {
      state.currentBooking = action.payload;
    },
    addBooking: (state, action: PayloadAction<Booking>) => {
      state.items.unshift(action.payload);
    },
    updateBooking: (state, action: PayloadAction<Booking>) => {
      const index = state.items.findIndex((b) => b.id === action.payload.id);
      if (index !== -1) {
        state.items[index] = action.payload;
      }
      if (state.currentBooking?.id === action.payload.id) {
        state.currentBooking = action.payload;
      }
    },
    setStatusFilter: (
      state,
      action: PayloadAction<"active" | "past" | undefined>,
    ) => {
      state.filters.status = action.payload;
    },
    clearError: (state) => {
      state.error = null;
    },
  },
});

export const {
  setLoading,
  setError,
  setBookings,
  setCurrentBooking,
  addBooking,
  updateBooking,
  setStatusFilter,
  clearError,
} = bookingsSlice.actions;

export default bookingsSlice.reducer;
