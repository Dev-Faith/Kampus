/**
 * Protected Route Wrapper - Redirects to auth if not authenticated
 */

import { StorageService } from "@/services/storage.service";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { restoreSession } from "@/store/slices/authSlice";
import { useRouter, useSegments } from "expo-router";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";

interface ProtectedRouteProps {
  children: React.ReactNode;
}

/**
 * This component protects routes that require authentication.
 * It checks Redux state and localStorage to restore sessions.
 */
export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const segments = useSegments();
  const { isAuthenticated, isLoading, userRole } = useAppSelector(
    (state) => state.auth,
  );
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  useEffect(() => {
    // On app init, try to restore session from storage
    const restoreAuth = async () => {
      try {
        const [token, refreshToken, user] = await Promise.all([
          StorageService.getAccessToken(),
          StorageService.getRefreshToken(),
          StorageService.getUser(),
        ]);
        const profileCompleted = await StorageService.getProfileCompleted();

        if (token && refreshToken && user) {
          dispatch(
            restoreSession({
              user,
              accessToken: token,
              refreshToken,
              profileCompleted,
            }),
          );
        } else {
          // No session found, redirect to auth
          router.replace("/(auth)/login" as any);
        }
      } catch (error) {
        console.error("Error restoring auth:", error);
        router.replace("/(auth)/login" as any);
      } finally {
        setIsCheckingAuth(false);
      }
    };

    restoreAuth();
  }, []);

  useEffect(() => {
    // Redirect based on auth status
    if (!isCheckingAuth && !isLoading) {
      const inAuthGroup = segments[0] === "(auth)";

      if (!isAuthenticated && !inAuthGroup) {
        router.replace("/(auth)/login" as any);
      } else if (isAuthenticated && inAuthGroup) {
        router.replace(
          (userRole === "landlord" ? "/(landlord)" : "/(tabs)") as any,
        );
      }
    }
  }, [isAuthenticated, isCheckingAuth, isLoading]);

  // Show loading while checking auth
  if (isCheckingAuth || isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#1D1D1D" />
      </View>
    );
  }

  return <>{children}</>;
};

export default ProtectedRoute;
