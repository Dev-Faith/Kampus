import {
  BookingConfirmationRequest,
  ConfirmBookingRequest,
  CreatePropertyRequest,
  LandlordBookingSummaryResponse,
  LandlordBookingsResponse,
  LandlordProperty,
  LandlordStats,
  LandlordUser,
  UpdatePropertyRequest,
} from "@/types/landlord.types";
import type { LodgeBuildingSummary } from "@/types/lodge.types";
import { createApi } from "@reduxjs/toolkit/query/react";
import { baseQueryWithReauth } from "./baseQuery";
import { landlordBookingDetail } from "@/utils/landlord-booking-detail";

type LandlordCompleteProfileRequest = {
  profileData: Partial<LandlordUser>;
  accessToken?: string;
};

export const landlordApi = createApi({
  reducerPath: "landlordApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["LandlordProfile", "Properties", "Buildings", "Bookings", "Stats"],
  endpoints: (builder) => ({
    /**
     * Landlord Profile Endpoints
     */
    completeProfile: builder.mutation<
      LandlordUser,
      LandlordCompleteProfileRequest
    >({
      query: ({ profileData, accessToken }) => ({
        url: "/auth/landlord/profile",
        method: "PUT",
        body: profileData,
        headers: accessToken
          ? {
              Authorization: `Bearer ${accessToken}`,
            }
          : undefined,
      }),
      transformResponse: (response: any) => response.data,
      invalidatesTags: ["LandlordProfile"],
    }),

    getLandlordProfile: builder.query<LandlordUser, void>({
      query: () => "/landlords/profile",
      transformResponse: (response: any) => response.data,
      providesTags: ["LandlordProfile"],
    }),

    updateProfile: builder.mutation<LandlordUser, Partial<LandlordUser>>({
      query: (profileData) => ({
        url: "/landlords/profile",
        method: "PATCH",
        body: profileData,
      }),
      transformResponse: (response: any) => response.data,
      invalidatesTags: ["LandlordProfile"],
    }),

    /**
     * Property Management Endpoints
     */
    createProperty: builder.mutation<LandlordProperty, CreatePropertyRequest>({
      query: (propertyData) => ({
        url: "/landlords/properties",
        method: "POST",
        body: propertyData,
      }),
      invalidatesTags: ["Properties", "Buildings", "Stats"],
    }),

    getLandlordBuildings: builder.query<LodgeBuildingSummary[], void>({
      query: () => "/landlords/buildings",
      transformResponse: (response: any) => response.data?.data ?? response.data ?? [],
      providesTags: ["Buildings"],
    }),

    getMyProperties: builder.query<
      {
        items: LandlordProperty[];
        total: number;
        pagination?: unknown;
      },
      { page?: number; pageSize?: number; status?: string }
    >({
      query: ({ page = 1, pageSize = 20, status }) => {
        let url = `/landlords/properties?page=${page}&pageSize=${pageSize}`;
        if (status) url += `&status=${status}`;
        return url;
      },
      transformResponse: (response: any) =>
        response.data?.data ?? response.data,
      providesTags: ["Properties"],
    }),

    getPropertyById: builder.query<LandlordProperty, string>({
      query: (id) => `/landlords/properties/${id}`,
      transformResponse: (response: any) =>
        response.data?.data ?? response.data,
      providesTags: ["Properties"],
    }),

    updateProperty: builder.mutation<LandlordProperty, UpdatePropertyRequest>({
      query: ({ id, ...updateData }) => ({
        url: `/landlords/properties/${id}`,
        method: "PATCH",
        body: updateData,
      }),
      invalidatesTags: ["Properties", "Buildings", "Stats"],
    }),

    deleteProperty: builder.mutation<void, string>({
      query: (id) => ({
        url: `/landlords/properties/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Properties", "Stats"],
    }),

    /**
     * Booking Confirmation Endpoints
     */
    getLandlordBookings: builder.query<
      LandlordBookingsResponse,
      {
        status?: "PENDING" | "CONFIRMED" | "REJECTED";
        page?: number;
        pageSize?: number;
      }
    >({
      query: ({ status = "PENDING", page = 1, pageSize = 20 }) =>
        `/landlords/bookings?status=${status}&page=${page}&pageSize=${pageSize}`,
      transformResponse: (response: any) =>
        response.data?.data ?? response.data,
      providesTags: ["Bookings"],
    }),

    getLandlordBooking: builder.query<BookingConfirmationRequest, string>({
      query: id => `/bookings/${encodeURIComponent(id)}`,
      transformResponse: landlordBookingDetail,
      providesTags: ["Bookings"],
    }),

    getLandlordBookingsSummary: builder.query<
      LandlordBookingSummaryResponse,
      void
    >({
      query: () => "/landlords/bookings/summary",
      transformResponse: (response: any) =>
        response.data?.data ?? response.data,
      providesTags: ["Bookings"],
    }),

    confirmBooking: builder.mutation<
      BookingConfirmationRequest,
      ConfirmBookingRequest
    >({
      query: ({ bookingId, ...confirmData }) => ({
        url: `/landlords/bookings/${bookingId}/confirm`,
        method: "POST",
        body: confirmData,
      }),
      invalidatesTags: ["Bookings", "Properties", "Stats"],
    }),

    rejectBooking: builder.mutation<
      BookingConfirmationRequest,
      ConfirmBookingRequest
    >({
      query: ({ bookingId, ...rejectData }) => ({
        url: `/landlords/bookings/${bookingId}/reject`,
        method: "POST",
        body: rejectData,
      }),
      invalidatesTags: ["Bookings", "Properties", "Stats"],
    }),

    verifyInspectionCode: builder.mutation<
      { success: boolean; message: string; data?: any },
      { bookingId: string; inspectionCode: string }
    >({
      query: ({ bookingId, inspectionCode }) => ({
        url: `/landlords/bookings/${bookingId}/verify-inspection`,
        method: "POST",
        body: { inspectionCode },
      }),
      invalidatesTags: ["Bookings", "Stats"],
    }),

    /**
     * Statistics & Analytics Endpoints
     */
    getLandlordStats: builder.query<LandlordStats, void>({
      query: () => "/landlords/stats",
      transformResponse: (response: any) =>
        response.data?.data ?? response.data,
      providesTags: ["Stats"],
    }),
  }),
});

export const {
  // Profile hooks
  useCompleteProfileMutation,
  useGetLandlordProfileQuery,
  useUpdateProfileMutation,
  // Properties hooks
  useCreatePropertyMutation,
  useGetLandlordBuildingsQuery,
  useGetMyPropertiesQuery,
  useGetPropertyByIdQuery,
  useUpdatePropertyMutation,
  useDeletePropertyMutation,
  // Bookings hooks
  useGetLandlordBookingsQuery,
  useGetLandlordBookingQuery,
  useGetLandlordBookingsSummaryQuery,
  useConfirmBookingMutation,
  useRejectBookingMutation,
  useVerifyInspectionCodeMutation,
  // Stats hooks
  useGetLandlordStatsQuery,
} = landlordApi;
