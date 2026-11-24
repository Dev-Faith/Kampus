import { useGetNotificationsQuery } from "@/api/notifications.api";
import { useAppSelector } from "@/store/hooks";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";

/** Keep the bell and inbox on one cache, refreshed when the app returns to view. */
export function useNotificationInbox() {
  const enabled = useAppSelector(
    (state) => state.auth.isAuthenticated && state.auth.isSessionRestored,
  );
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  const [active, setActive] = useState(AppState.currentState === "active");
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) =>
      setActive(state === "active"),
    );
    return () => listener.remove();
  }, []);
  const query = useGetNotificationsQuery(undefined, {
    skip: !enabled,
    refetchOnMountOrArgChange: 30,
    pollingInterval: enabled && focused && active ? 30000 : 0,
  });
  const { refetch } = query;
  useEffect(() => {
    if (enabled && focused && active) void refetch();
  }, [enabled, focused, active, refetch]);
  return query;
}
