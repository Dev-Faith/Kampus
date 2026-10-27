/**
 * Filters Redux slice for lodge discovery
 */

import type { LodgeFilter } from "@/types";
import { createSlice, PayloadAction } from "@reduxjs/toolkit";

interface FiltersState extends LodgeFilter {
  selectedCategory: string;
}

const initialState: FiltersState = {
  priceMin: 0,
  priceMax: 1000000,
  category: "all",
  selectedCategory: "all",
  amenityIds: [],
  searchQuery: "",
  university: "futminna",
  campusArea: undefined,
};

export const filtersSlice = createSlice({
  name: "filters",
  initialState,
  reducers: {
    setPriceRange: (
      state,
      action: PayloadAction<{ min: number; max: number }>,
    ) => {
      state.priceMin = action.payload.min;
      state.priceMax = action.payload.max;
    },
    setCategory: (state, action: PayloadAction<string>) => {
      state.category = action.payload === "all" ? undefined : action.payload;
      state.selectedCategory = action.payload;
    },
    setUniversity: (state, action: PayloadAction<string | undefined>) => {
      state.university = action.payload === "all" ? undefined : action.payload;
    },
    setCampusArea: (state, action: PayloadAction<string | undefined>) => {
      state.campusArea = action.payload;
    },
    setAmenities: (state, action: PayloadAction<string[]>) => {
      state.amenityIds = action.payload;
    },
    toggleAmenity: (state, action: PayloadAction<string>) => {
      const amenityId = action.payload;
      const index = state.amenityIds?.indexOf(amenityId) ?? -1;
      if (index === -1) {
        state.amenityIds = [...(state.amenityIds || []), amenityId];
      } else {
        state.amenityIds = state.amenityIds?.filter((id) => id !== amenityId);
      }
    },
    setSearchQuery: (state, action: PayloadAction<string>) => {
      state.searchQuery = action.payload;
    },
    resetFilters: () => initialState,
    applyFilters: (state, action: PayloadAction<Partial<FiltersState>>) => {
      return { ...state, ...action.payload };
    },
  },
});

export const {
  setPriceRange,
  setCategory,
  setUniversity,
  setCampusArea,
  setAmenities,
  toggleAmenity,
  setSearchQuery,
  resetFilters,
  applyFilters,
} = filtersSlice.actions;

export default filtersSlice.reducer;
