/**
 * RTK Query API for notifications endpoints
 */

import type { Notification, NotificationsResponse } from "@/types";
import { createApi } from "@reduxjs/toolkit/query/react";
import { baseQueryWithReauth } from "./baseQuery";

export const notificationsApi = createApi({
  reducerPath: "notificationsApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["Notifications"],
  endpoints: (builder) => ({
    getNotifications: builder.query<NotificationsResponse, void>({
      query: () => "/notifications",
      transformResponse: (response: any) => response?.data ?? response,
      providesTags: ["Notifications"],
    }),

    markNotificationAsRead: builder.mutation<Notification, { id: string }>({
      query: ({ id }) => ({
        url: `/notifications/${id}/read`,
        method: "POST",
      }),
      async onQueryStarted({ id }, { dispatch, queryFulfilled }) {
        // Optimistic update
        const patchResult = dispatch(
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
        try {
          await queryFulfilled;
        } catch {
          patchResult.undo();
        }
      },
      invalidatesTags: ["Notifications"],
    }),

    markAllNotificationsAsRead: builder.mutation<void, void>({
      query: () => ({
        url: "/notifications/read-all",
        method: "POST",
      }),
      invalidatesTags: ["Notifications"],
    }),
  }),
});

export const {
  useGetNotificationsQuery,
  useMarkNotificationAsReadMutation,
  useMarkAllNotificationsAsReadMutation,
} = notificationsApi;
