/**
 * RTK Query API for booking and escrow endpoints
 */

import type {
  Booking,
  BookingRequest,
  BookingResponse,
  Dispute,
  DisputeInitiationRequest,
  EscrowTransaction,
  PaymentInitRequest,
  PaymentInitResponse,
} from "@/types";
import { createApi } from "@reduxjs/toolkit/query/react";
import { baseQueryWithReauth } from "./baseQuery";

export const bookingsApi = createApi({
  reducerPath: "bookingsApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["Bookings", "Booking", "Escrow", "Disputes"],
  endpoints: (builder) => ({
    createBooking: builder.mutation<BookingResponse, BookingRequest>({
      query: (data) => ({
        url: "/bookings",
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["Bookings"],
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
      { page?: number; pageSize?: number }
    >({
      query: ({ page = 1, pageSize = 20 }) => {
        const params = new URLSearchParams({
          page: String(page),
          pageSize: String(pageSize),
        });
        return `/bookings?${params.toString()}`;
      },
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

    cancelBooking: builder.mutation<void, string>({
      query: (bookingId) => ({
        url: `/bookings/${bookingId}/cancel`,
        method: "POST",
      }),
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
    }),

    verifyPayment: builder.mutation<
      { success: boolean },
      { reference: string; amount: number }
    >({
      query: (data) => ({
        url: "/payments/verify",
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["Bookings", "Escrow"],
    }),

    submitInspection: builder.mutation<
      void,
      {
        bookingId: string;
        inspectionCode: string;
        evidence?: { imageUri: string }[];
      }
    >({
      query: ({ bookingId, inspectionCode, evidence }) => ({
        url: `/bookings/${bookingId}/submit-inspection`,
        method: "POST",
        body: { inspectionCode, evidence },
      }),
      invalidatesTags: (result, error, { bookingId }) => [
        { type: "Booking", id: bookingId },
        "Bookings",
        "Escrow",
      ],
    }),

    initiateDispute: builder.mutation<Dispute, DisputeInitiationRequest>({
      query: (data) => ({
        url: "/disputes",
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["Disputes", "Bookings"],
    }),

    getDisputes: builder.query<
      { items: Dispute[]; total: number },
      { page?: number; pageSize?: number }
    >({
      query: ({ page = 1, pageSize = 20 }) => {
        const params = new URLSearchParams({
          page: String(page),
          pageSize: String(pageSize),
        });
        return `/disputes?${params.toString()}`;
      },
      providesTags: ["Disputes"],
    }),

    getDisputeById: builder.query<Dispute, string>({
      query: (id) => `/disputes/${id}`,
      providesTags: (result, error, id) => [{ type: "Disputes", id }],
    }),
  }),
});

export const {
  useCreateBookingMutation,
  useGetBookingsQuery,
  useGetBookingByIdQuery,
  useCancelBookingMutation,
  useGetEscrowTransactionQuery,
  useInitializePaymentMutation,
  useVerifyPaymentMutation,
  useSubmitInspectionMutation,
  useInitiateDisputeMutation,
  useGetDisputesQuery,
  useGetDisputeByIdQuery,
} = bookingsApi;
