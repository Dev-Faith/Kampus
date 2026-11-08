import { createApi } from "@reduxjs/toolkit/query/react";
import type {
  RoommateListing,
  RoommateListingInput,
  Introduction,
  RoommateChatLine,
} from "@/types/roommate.types";
import { baseQueryWithReauth } from "./baseQuery";
type Page = {
  items: RoommateListing[];
  pagination: { page: number; total: number; totalPages: number };
};
const unpack = <T>(response: { data: T }) => response.data;
export const roommatesApi = createApi({
  reducerPath: "roommatesApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["Posts", "Requests", "Chat"],
  endpoints: (b) => ({
    getRoommates: b.query<
      Page,
      {
        university: string;
        page: number;
        pageSize: number;
        area?: string;
        housingIntent?: string;
        maxAnnualShare?: number;
      }
    >({
      query: (params) => ({ url: "/roommates", params }),
      transformResponse: unpack<Page>,
      providesTags: ["Posts"],
    }),
    getMyRoommateListing: b.query<RoommateListing | null, string>({
      query: () => "/roommates/me",
      transformResponse: unpack<RoommateListing | null>,
      providesTags: ["Posts"],
    }),
    saveRoommateListing: b.mutation<RoommateListing, RoommateListingInput>({
      query: (body) => ({ url: "/roommates/me", method: "PUT", body }),
      transformResponse: unpack<RoommateListing>,
      invalidatesTags: ["Posts"],
    }),
    hideRoommateListing: b.mutation<void, void>({
      query: () => ({ url: "/roommates/me", method: "DELETE" }),
      invalidatesTags: ["Posts", "Requests"],
    }),
    connectRoommate: b.mutation<unknown, { id: string; message: string }>({
      query: ({ id, message }) => ({
        url: "/roommates/" + id + "/connect",
        method: "POST",
        body: { message },
      }),
      invalidatesTags: ["Requests"],
    }),
    roommateInbox: b.query<Introduction[], string>({
      query: () => "/roommates/connections",
      transformResponse: unpack<Introduction[]>,
      providesTags: ["Requests"],
      keepUnusedDataFor: 0,
    }),
    decideRoommate: b.mutation<unknown, { id: string; status: string }>({
      query: ({ id, status }) => ({
        url: "/roommates/connections/" + id,
        method: "PUT",
        body: { status },
      }),
      invalidatesTags: ["Requests", "Chat"],
    }),
    roommateMessages: b.query<
      RoommateChatLine[],
      { id: string; userId: string }
    >({
      query: ({ id }) => "/roommates/connections/" + id + "/messages",
      transformResponse: unpack<RoommateChatLine[]>,
      providesTags: ["Chat"],
      keepUnusedDataFor: 0,
    }),
    sendRoommateMessage: b.mutation<unknown, { id: string; body: string }>({
      query: ({ id, body }) => ({
        url: "/roommates/connections/" + id + "/messages",
        method: "POST",
        body: { body },
      }),
      invalidatesTags: ["Chat"],
    }),
  }),
});
export const {
  useGetRoommatesQuery,
  useGetMyRoommateListingQuery,
  useSaveRoommateListingMutation,
  useHideRoommateListingMutation,
  useConnectRoommateMutation,
  useRoommateInboxQuery,
  useDecideRoommateMutation,
  useRoommateMessagesQuery,
  useSendRoommateMessageMutation,
} = roommatesApi;
