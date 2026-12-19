/**
 * RTK Query API for booking and escrow endpoints
 */

import type { Booking, BookingRequest, BookingResponse, DisputeInitiationRequest, EscrowTransaction, PaymentInitRequest, PaymentInitResponse } from "@/types";
import { createApi } from "@reduxjs/toolkit/query/react";
import { baseQueryWithReauth } from "./baseQuery";
import { normalizeBookingsResponse } from "@/utils/booking-response";
import { lodgesApi } from "./lodges.api";

export const bookingsApi = createApi({
  reducerPath: "bookingsApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["Bookings", "Booking", "Escrow"],
  endpoints: (builder) => ({
    createBooking: builder.mutation<BookingResponse, BookingRequest>({
      query: (data) => ({
        url: "/bookings",
        method: "POST",
        body: data,
      }),
      transformResponse: (response: any): BookingResponse => {
        const root = response?.data ?? response;
        const payload = root?.data ?? root;
        const booking = payload?.booking ?? (payload?.id ? payload : undefined);
        const escrow = payload?.escrow;
        const paymentUrl = payload?.paymentUrl;

        return {
          booking,
          escrow,
          paymentUrl,
        };
      },
      invalidatesTags: ["Bookings"],
      async onQueryStarted(_args, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
          dispatch(lodgesApi.util.invalidateTags(["Lodges", "Lodge"]));
        } catch { /* A rejected reservation does not change availability. */ }
      },
    }),

    getBookings: builder.query<
      {
        data: {
          items: Booking[];
          pagination: {
            page: number;
            pageSize: number;
            total: number;
            totalPages: number;
          };
        };
        message: string;
        statusCode: number;
        success: boolean;
      },
      { page?: number; pageSize?: number; view?: "active" | "history"; lodgeId?: string }
    >({
      query: ({ page = 1, pageSize = 20, view, lodgeId }) => {
        const params = new URLSearchParams({
          page: String(page),
          pageSize: String(pageSize),
        });
        if (view) params.set("view", view);
        if (lodgeId) params.set("lodgeId", lodgeId);
        return `/bookings?${params.toString()}`;
      },
      transformResponse: normalizeBookingsResponse,
      providesTags: ["Bookings"],
    }),

    getBookingById: builder.query<
      {
        data: Booking;
        message: string;
        statusCode: number;
        success: boolean;
      },
      string
    >({
      query: (id) => `/bookings/${id}`,
      providesTags: (result, error, id) => [{ type: "Booking", id }],
    }),

    getLandlordReviews: builder.query<
      { id: string; rating: number; comment?: string | null; createdAt: string; studentName: string; verifiedBooking: boolean }[],
      string
    >({
      query: (landlordId) => `/landlords/${landlordId}/reviews`,
      transformResponse: (response: any) => response?.data?.data ?? response?.data ?? response ?? [],
    }),

    submitLandlordReview: builder.mutation<
      any,
      { bookingId: string; rating: number; comment?: string }
    >({
      query: ({ bookingId, ...body }) => ({
        url: `/bookings/${bookingId}/review`,
        method: "POST",
        body,
      }),
      transformResponse: (response: any) => response?.data?.data ?? response?.data ?? response,
      invalidatesTags: (result, error, { bookingId }) => [
        { type: "Booking", id: bookingId },
        "Bookings",
      ],
    }),

    cancelBooking: builder.mutation<void, string>({
      query: (bookingId) => ({
        url: `/bookings/${bookingId}/cancel`,
        method: "POST",
      }),
      async onQueryStarted(_args, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
          dispatch(lodgesApi.util.invalidateTags(["Lodges", "Lodge"]));
        } catch { /* Keep current availability after a rejected cancellation. */ }
      },
      invalidatesTags: (result, error, id) => [
        { type: "Booking", id },
        "Bookings",
      ],
    }),

    getEscrowTransaction: builder.query<EscrowTransaction, string>({
      query: (escrowId) => `/escrow/${escrowId}`,
      providesTags: (result, error, id) => [{ type: "Escrow", id }],
    }),

    initializePayment: builder.mutation<
      PaymentInitResponse,
      PaymentInitRequest
    >({
      query: (data) => ({
        url: "/payments/init",
        method: "POST",
        body: data,
      }),
      transformResponse: (response: any) => response?.data ?? response,
    }),

    initializeInspectionExtension: builder.mutation<
      PaymentInitResponse,
      PaymentInitRequest
    >({
      query: (data) => ({
        url: "/payments/inspection-extension/init",
        method: "POST",
        body: data,
      }),
      transformResponse: (response: any) => response?.data ?? response,
      invalidatesTags: (result, error, { bookingId }) => [
        { type: "Booking", id: bookingId },
        "Bookings",
      ],
    }),

    completeTestPayment: builder.mutation<any, string>({
      query: (reference) => ({
        url: "/payments/test/complete",
        method: "POST",
        body: { reference },
      }),
      transformResponse: (response: any) => response?.data ?? response,
      invalidatesTags: ["Bookings", "Booking"],
    }),

    initiateDispute: builder.mutation<any, DisputeInitiationRequest>({
      query: ({ bookingId, reason, category, description, evidence }) => ({
        url: `/bookings/${bookingId}/dispute`,
        method: "POST",
        body: { reason: [category, reason, description].filter(Boolean).join(" — "), evidence: evidence ?? [] },
      }),
      invalidatesTags: (result, error, { bookingId }) => [
        { type: "Booking", id: bookingId },
        "Bookings",
      ],
    }),
  }),
});

export const {
  useCreateBookingMutation,
  useGetBookingsQuery,
  useGetBookingByIdQuery,
  useGetLandlordReviewsQuery,
  useSubmitLandlordReviewMutation,
  useCancelBookingMutation,
  useGetEscrowTransactionQuery,
  useInitializePaymentMutation,
  useInitializeInspectionExtensionMutation,
  useCompleteTestPaymentMutation,
  useInitiateDisputeMutation,
} = bookingsApi;
