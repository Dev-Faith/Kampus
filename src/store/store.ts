/**
 * Redux store configuration
 */

import { authApi } from "@/api/auth.api";
import { bookingsApi } from "@/api/bookings.api";
import { lodgesApi } from "@/api/lodges.api";
import { configureStore } from "@reduxjs/toolkit";
import { setupListeners } from "@reduxjs/toolkit/query";
import authReducer from "./slices/authSlice";
import bookingsReducer from "./slices/bookingsSlice";
import filtersReducer from "./slices/filtersSlice";
import uiReducer from "./slices/uiSlice";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    filters: filtersReducer,
    bookings: bookingsReducer,
    ui: uiReducer,
    // RTK Query APIs
    [lodgesApi.reducerPath]: lodgesApi.reducer,
    [authApi.reducerPath]: authApi.reducer,
    [bookingsApi.reducerPath]: bookingsApi.reducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: ["auth/loginSuccess", "auth/restoreSession"],
        ignoredPaths: ["auth.user"],
      },
    })
      .concat(lodgesApi.middleware)
      .concat(authApi.middleware)
      .concat(bookingsApi.middleware),
});

setupListeners(store.dispatch);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
