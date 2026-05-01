/**
 * UI Redux slice for modal states and global UI flags
 */

import type { ToastNotification } from "@/types";
import { createSlice, PayloadAction } from "@reduxjs/toolkit";

interface UIState {
  filterModalVisible: boolean;
  imageGalleryVisible: boolean;
  toasts: ToastNotification[];
  globalLoading: boolean;
  selectedLodgeId: string | null;
  isDarkTheme: boolean;
  navigationState: {
    currentTab: "home" | "bookings" | "profile";
  };
}

const initialState: UIState = {
  filterModalVisible: false,
  imageGalleryVisible: false,
  toasts: [],
  globalLoading: false,
  selectedLodgeId: null,
  isDarkTheme: false,
  navigationState: {
    currentTab: "home",
  },
};

export const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    openFilterModal: (state) => {
      state.filterModalVisible = true;
    },
    closeFilterModal: (state) => {
      state.filterModalVisible = false;
    },
    openImageGallery: (state) => {
      state.imageGalleryVisible = true;
    },
    closeImageGallery: (state) => {
      state.imageGalleryVisible = false;
    },
    addToast: (state, action: PayloadAction<ToastNotification>) => {
      state.toasts.push(action.payload);
    },
    removeToast: (state, action: PayloadAction<string>) => {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    },
    clearToasts: (state) => {
      state.toasts = [];
    },
    setGlobalLoading: (state, action: PayloadAction<boolean>) => {
      state.globalLoading = action.payload;
    },
    setSelectedLodgeId: (state, action: PayloadAction<string | null>) => {
      state.selectedLodgeId = action.payload;
    },
    setCurrentTab: (
      state,
      action: PayloadAction<"home" | "bookings" | "profile">,
    ) => {
      state.navigationState.currentTab = action.payload;
    },
    toggleDarkTheme: (state) => {
      state.isDarkTheme = !state.isDarkTheme;
    },
    setDarkTheme: (state, action: PayloadAction<boolean>) => {
      state.isDarkTheme = action.payload;
    },
  },
});

export const {
  openFilterModal,
  closeFilterModal,
  openImageGallery,
  closeImageGallery,
  addToast,
  removeToast,
  clearToasts,
  setGlobalLoading,
  setSelectedLodgeId,
  setCurrentTab,
  toggleDarkTheme,
  setDarkTheme,
} = uiSlice.actions;

export default uiSlice.reducer;
