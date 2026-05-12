/**
 * RTK Query API for lodge/property endpoints
 */

import type { Amenity, Lodge, LodgesResponse } from "@/types";
import { createApi } from "@reduxjs/toolkit/query/react";
import { baseQueryWithReauth } from "./baseQuery";

const unwrapResponse = (response: any) => response.data?.data ?? response.data;

export const lodgesApi = createApi({
  reducerPath: "lodgesApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["Lodges", "Lodge", "Amenities"],
  endpoints: (builder) => ({
    getLodges: builder.query<
      LodgesResponse,
      { page?: number; pageSize?: number; filters?: Record<string, any> }
    >({
      query: ({ page = 1, pageSize = 20, filters = {} }) => {
        const params = new URLSearchParams({
          page: String(page),
          pageSize: String(pageSize),
          ...Object.entries(filters).reduce(
            (acc, [key, value]) => {
              if (
                value !== undefined &&
                value !== null &&
                value !== "" &&
                (!Array.isArray(value) || value.length > 0)
              ) {
                acc[key] = Array.isArray(value)
                  ? value.join(",")
                  : String(value);
              }
              return acc;
            },
            {} as Record<string, string>,
          ),
        });

        return `/lodges?${params.toString()}`;
      },
      transformResponse: unwrapResponse,
      providesTags: ["Lodges"],
    }),

    searchLodges: builder.query<
      LodgesResponse,
      { query: string; page?: number; pageSize?: number }
    >({
      query: ({ query, page = 1, pageSize = 20 }) => {
        const params = new URLSearchParams({
          q: query,
          page: String(page),
          pageSize: String(pageSize),
        });
        return `/lodges/search?${params.toString()}`;
      },
      transformResponse: unwrapResponse,
      providesTags: ["Lodges"],
    }),

    getLodgeById: builder.query<Lodge, string>({
      query: (id) => `/lodges/${id}`,
      transformResponse: unwrapResponse,
      providesTags: (result, error, id) => [{ type: "Lodge", id }],
    }),

    getAmenities: builder.query<Amenity[], void>({
      query: () => "/amenities",
      transformResponse: (response: any) => response.data ?? response,
      providesTags: ["Amenities"],
    }),

    saveLodge: builder.mutation<void, string>({
      query: (lodgeId) => ({
        url: `/lodges/${lodgeId}/save`,
        method: "POST",
      }),
      invalidatesTags: (result, error, lodgeId) => [
        "Lodges",
        { type: "Lodge", id: lodgeId },
      ],
    }),

    unsaveLodge: builder.mutation<void, string>({
      query: (lodgeId) => ({
        url: `/lodges/${lodgeId}/unsave`,
        method: "POST",
      }),
      invalidatesTags: (result, error, lodgeId) => [
        "Lodges",
        { type: "Lodge", id: lodgeId },
      ],
    }),

    getSavedLodges: builder.query<
      LodgesResponse,
      { page?: number; pageSize?: number }
    >({
      query: ({ page = 1, pageSize = 20 }) => {
        const params = new URLSearchParams({
          page: String(page),
          pageSize: String(pageSize),
        });
        return `/lodges/saved?${params.toString()}`;
      },
      transformResponse: unwrapResponse,
      providesTags: ["Lodges"],
    }),

    rateLodge: builder.mutation<
      void,
      { lodgeId: string; rating: number; comment?: string }
    >({
      query: ({ lodgeId, rating, comment }) => ({
        url: `/lodges/${lodgeId}/rate`,
        method: "POST",
        body: { rating, comment },
      }),
      invalidatesTags: (result, error, { lodgeId }) => [
        { type: "Lodge", id: lodgeId },
      ],
    }),
  }),
});

export const {
  useGetLodgesQuery,
  useSearchLodgesQuery,
  useGetLodgeByIdQuery,
  useGetAmenitiesQuery,
  useSaveLodgeMutation,
  useUnsaveLodgeMutation,
  useGetSavedLodgesQuery,
  useRateLodgeMutation,
} = lodgesApi;
