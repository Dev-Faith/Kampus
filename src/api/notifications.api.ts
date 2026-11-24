/**
 * RTK Query API for notifications endpoints
 */

import type { NotificationsResponse } from "@/types";
import { normalizeNotifications } from "@/utils/notification-state";
import { createApi } from "@reduxjs/toolkit/query/react";
import { baseQueryWithReauth } from "./baseQuery";

export const notificationsApi = createApi({
  reducerPath: "notificationsApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["Notifications"],
  endpoints: (builder) => ({
    getNotifications: builder.query<NotificationsResponse, void>({
      query: () => "/notifications",
      transformResponse: normalizeNotifications,
      providesTags: ["Notifications"],
    }),

    markNotificationAsRead: builder.mutation<unknown, { id: string }>({
      query: ({ id }) => ({
        url: `/notifications/${id}/read`,
        method: "POST",
      }),
      async onQueryStarted({ id }, { dispatch, queryFulfilled }) {
        // Navigation is independent; only acknowledge a read after the server saves it.
        try {
          await queryFulfilled;
        } catch {
          return;
        }
        dispatch(
          notificationsApi.util.updateQueryData(
            "getNotifications",
            undefined,
            (draft) => {
              const notification = draft.items.find((n) => n.id === id);
              if (notification && !notification.isRead) {
                notification.isRead = true;
                draft.unreadCount = Math.max(0, draft.unreadCount - 1);
              }
            },
          ),
        );
      },
      invalidatesTags: (_result, error) => (error ? [] : ["Notifications"]),
    }),

    markAllNotificationsAsRead: builder.mutation<void, void>({
      query: () => ({
        url: "/notifications/read-all",
        method: "POST",
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
        } catch {
          return;
        }
        dispatch(
          notificationsApi.util.updateQueryData(
            "getNotifications",
            undefined,
            (draft) => {
              draft.items.forEach((item) => {
                item.isRead = true;
              });
              draft.unreadCount = 0;
            },
          ),
        );
      },
      invalidatesTags: (_result, error) => (error ? [] : ["Notifications"]),
    }),
  }),
});

export const {
  useGetNotificationsQuery,
  useMarkNotificationAsReadMutation,
  useMarkAllNotificationsAsReadMutation,
} = notificationsApi;
