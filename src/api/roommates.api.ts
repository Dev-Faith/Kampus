import type { RoommateListing, RoommateListingInput } from "@/types";
import { createApi } from "@reduxjs/toolkit/query/react";
import { baseQueryWithReauth } from "./baseQuery";

const unwrapResponse = (response: any) => response?.data?.data ?? response?.data ?? response;

export const roommatesApi = createApi({
  reducerPath: "roommatesApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["Roommates", "MyRoommateListing"],
  endpoints: (builder) => ({
    getRoommates: builder.query<
      { items: RoommateListing[]; pagination: { page: number; pageSize: number; total: number; totalPages: number } },
      { university?: string; page?: number; pageSize?: number }
    >({
      query: ({ university, page = 1, pageSize = 20 }) => ({
        url: "/roommates",
        params: { university, page, pageSize },
      }),
      transformResponse: unwrapResponse,
      providesTags: ["Roommates"],
    }),
    getMyRoommateListing: builder.query<RoommateListing | null, void>({
      query: () => "/roommates/me",
      transformResponse: unwrapResponse,
      providesTags: ["MyRoommateListing"],
    }),
    saveRoommateListing: builder.mutation<RoommateListing, RoommateListingInput>({
      query: (body) => ({ url: "/roommates/me", method: "PUT", body }),
      transformResponse: unwrapResponse,
      invalidatesTags: ["Roommates", "MyRoommateListing"],
    }),
    hideRoommateListing: builder.mutation<void, void>({
      query: () => ({ url: "/roommates/me", method: "DELETE" }),
      invalidatesTags: ["Roommates", "MyRoommateListing"],
    }),
    connectRoommate: builder.mutation<{ id: string; status: string }, { id: string; message?: string }>({
      query: ({ id, message }) => ({ url: `/roommates/${id}/connect`, method: "POST", body: { message } }),
      transformResponse: unwrapResponse,
    }),
  }),
});

export const {
  useGetRoommatesQuery,
  useGetMyRoommateListingQuery,
  useSaveRoommateListingMutation,
  useHideRoommateListingMutation,
  useConnectRoommateMutation,
} = roommatesApi;
