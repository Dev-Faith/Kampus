/**
 * Notifications Redux slice
 */

import type { Notification, NotificationsState } from "@/types";
import { createSlice, PayloadAction } from "@reduxjs/toolkit";

const initialState: NotificationsState = {
  items: [],
  unreadCount: 0,
  isLoading: false,
  error: null,
};

export const notificationsSlice = createSlice({
  name: "notifications",
  initialState,
  reducers: {
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.isLoading = action.payload;
    },
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
    },
    setNotifications: (
      state,
      action: PayloadAction<{ items: Notification[]; unreadCount: number }>,
    ) => {
      state.items = action.payload.items;
      state.unreadCount = action.payload.unreadCount;
      state.isLoading = false;
    },
    markAsRead: (state, action: PayloadAction<string>) => {
      const notification = state.items.find((n) => n.id === action.payload);
      if (notification && !notification.isRead) {
        notification.isRead = true;
        state.unreadCount = Math.max(0, state.unreadCount - 1);
      }
    },
    addNotification: (state, action: PayloadAction<Notification>) => {
      state.items.unshift(action.payload);
      if (!action.payload.isRead) {
        state.unreadCount += 1;
      }
    },
    clearAll: (state) => {
      state.items = [];
      state.unreadCount = 0;
    },
  },
});

export const {
  setLoading,
  setError,
  setNotifications,
  markAsRead,
  addNotification,
  clearAll,
} = notificationsSlice.actions;

export default notificationsSlice.reducer;
