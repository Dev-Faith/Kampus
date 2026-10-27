/**
 * Redux store configuration
 */

import { authApi } from "@/api/auth.api";
import { bookingsApi } from "@/api/bookings.api";
import { landlordApi } from "@/api/landlords.api";
import { lodgesApi } from "@/api/lodges.api";
import { notificationsApi } from "@/api/notifications.api";
import { roommatesApi } from "@/api/roommates.api";
import { combineReducers, configureStore } from "@reduxjs/toolkit";
import { setupListeners } from "@reduxjs/toolkit/query";
import authReducer from "./slices/authSlice";
import bookingsReducer from "./slices/bookingsSlice";
import filtersReducer from "./slices/filtersSlice";
import landlordReducer from "./slices/landlordSlice";
import notificationsReducer from "./slices/notificationsSlice";
import uiReducer from "./slices/uiSlice";

const appReducer = combineReducers({
  auth: authReducer,
  filters: filtersReducer,
  bookings: bookingsReducer,
  notifications: notificationsReducer,
  ui: uiReducer,
  landlord: landlordReducer,
  // RTK Query APIs
  [lodgesApi.reducerPath]: lodgesApi.reducer,
  [authApi.reducerPath]: authApi.reducer,
  [bookingsApi.reducerPath]: bookingsApi.reducer,
  [notificationsApi.reducerPath]: notificationsApi.reducer,
  [roommatesApi.reducerPath]: roommatesApi.reducer,
  [landlordApi.reducerPath]: landlordApi.reducer,
});

const rootReducer = (state: any, action: any) => {
  if (action.type === "auth/logout") {
    // SECURITY: Purge all RTK Query API caches and user state on logout
    // so no subsequent user on the same device ever sees previous account data!
    const isDarkTheme = state?.ui?.isDarkTheme;
    state = {
      ui: { isDarkTheme: isDarkTheme ?? false },
    };
  }
  return appReducer(state, action);
};

export const store = configureStore({
  reducer: rootReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: ["auth/loginSuccess", "auth/restoreSession"],
        ignoredPaths: ["auth.user"],
      },
    })
      .concat(lodgesApi.middleware)
      .concat(authApi.middleware)
      .concat(bookingsApi.middleware)
      .concat(notificationsApi.middleware)
      .concat(roommatesApi.middleware)
      .concat(landlordApi.middleware),
});

setupListeners(store.dispatch);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
