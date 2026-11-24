import { useCallback, useState } from "react";
import { Alert } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import Constants from "expo-constants";
import { skipToken } from "@reduxjs/toolkit/query/react";
import { useGetCurrentUserQuery } from "@/api/auth.api";
import { useGetBookingsQuery } from "@/api/bookings.api";
import { useGetSavedLodgesQuery } from "@/api/lodges.api";
import { ProfileHome } from "@/components/profile/ProfileHome";
import { clearAuthTokenCache } from "@/services/authTokenCache";
import { BiometricService } from "@/services/biometric.service";
import { StorageService } from "@/services/storage.service";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { logout, setUserRole } from "@/store/slices/authSlice";

export default function Profile() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const {
    user: storedUser,
    accessToken,
    isAuthenticated,
    isSessionRestored,
    userRole,
  } = useAppSelector((s) => s.auth);
  const signedIn = Boolean(isSessionRestored && isAuthenticated && accessToken);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  // Scope this cache to the current user, including on shared devices.
  const profileQuery = useGetCurrentUserQuery(
    signedIn && storedUser?.id ? { userId: storedUser.id } : skipToken,
  );
  const freshUser =
    profileQuery.currentData?.id === storedUser?.id
      ? profileQuery.currentData
      : undefined;
  const user = freshUser || storedUser;
  const actualRole =
    user && "role" in user
      ? String(user.role).toUpperCase()
      : userRole?.toUpperCase();
  const isHostAccount = actualRole === "LANDLORD";
  const savedQuery = useGetSavedLodgesQuery(
    signedIn ? { page: 1, pageSize: 1 } : skipToken,
  );
  const bookingsQuery = useGetBookingsQuery(
    signedIn && !isHostAccount ? { page: 1, pageSize: 1 } : skipToken,
  );
  const student = user && "student" in user ? user.student : null;
  const fullName = user?.fullName?.trim() || "";
  const department =
    student?.department ||
    (user && "department" in user ? user.department : "") ||
    "";
  const matricNumber =
    student?.matricNumber ||
    (user && "matricNumber" in user ? user.matricNumber : "") ||
    "";
  const university =
    student?.university ||
    (user && "university" in user ? user.university : "") ||
    "";
  const complete = Boolean(
    fullName && (isHostAccount || (department && matricNumber)),
  );
  const { refetch: reloadProfile, isUninitialized: profileUninitialized } =
    profileQuery;
  const { refetch: reloadSaved, isUninitialized: savedUninitialized } =
    savedQuery;
  const { refetch: reloadBookings, isUninitialized: bookingsUninitialized } =
    bookingsQuery;

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void BiometricService.isBiometricEnabled()
        .then((enabled) => {
          if (active) setBiometricEnabled(enabled);
        })
        .catch(() => {});
      if (!profileUninitialized) void reloadProfile();
      if (!savedUninitialized) void reloadSaved();
      if (!bookingsUninitialized) void reloadBookings();
      return () => {
        active = false;
      };
    }, [
      profileUninitialized,
      savedUninitialized,
      bookingsUninitialized,
      reloadProfile,
      reloadSaved,
      reloadBookings,
    ]),
  );

  const refresh = async () => {
    setRefreshing(true);
    try {
      await Promise.allSettled([
        ...(!profileUninitialized ? [reloadProfile()] : []),
        ...(!savedUninitialized ? [reloadSaved()] : []),
        ...(!bookingsUninitialized ? [reloadBookings()] : []),
      ]);
    } finally {
      setRefreshing(false);
    }
  };
  const clearSession = async () => {
    await StorageService.clearAuthData();
    clearAuthTokenCache();
    dispatch(logout());
  };
  const signOut = async (hostLogin = false) => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await clearSession();
      if (hostLogin) {
        await StorageService.setUserRole("landlord");
        dispatch(setUserRole("landlord"));
        router.replace("/(auth)/login");
      } else {
        router.replace("/(auth)/login");
      }
    } catch {
      Alert.alert("Couldn’t sign out", "Please try again.");
    } finally {
      setSigningOut(false);
    }
  };
  const chooseAccount = async (
    role: "student" | "landlord",
    signup: boolean,
  ) => {
    try {
      await StorageService.setUserRole(role);
      dispatch(setUserRole(role));
      router.push(signup ? "/(auth)/signup" : "/(auth)/login");
    } catch {
      Alert.alert("Couldn’t continue", "Please try again.");
    }
  };
  const hostLogin = async () => {
    if (signedIn && isHostAccount) {
      await StorageService.setUserRole("landlord");
      if (user?.id) await StorageService.setUserRoleFor(user.id, "landlord");
      dispatch(setUserRole("landlord"));
      router.replace("/(landlord)/dashboard");
    } else if (signedIn) await signOut(true);
    else await chooseAccount("landlord", false);
  };

  return (
    <ProfileHome
      key={signedIn ? storedUser?.id : "guest"}
      signedIn={signedIn}
      loading={!isSessionRestored || (signedIn && profileQuery.isLoading)}
      refreshing={refreshing}
      profileError={profileQuery.isError}
      fullName={fullName}
      email={user?.email?.trim() || ""}
      phone={user?.phone?.trim() || ""}
      photo={user?.profilePicture}
      department={department}
      matricNumber={matricNumber}
      university={university}
      complete={complete}
      savedCount={savedQuery.data?.total}
      bookingCount={bookingsQuery.data?.data?.pagination?.total}
      savedError={savedQuery.isError}
      bookingsError={bookingsQuery.isError}
      biometricEnabled={biometricEnabled}
      isHostAccount={isHostAccount}
      version={Constants.expoConfig?.version || "1.0.0"}
      signingOut={signingOut}
      onRefresh={() => void refresh()}
      onEdit={() =>
        router.push({
          pathname: isHostAccount
            ? "/(auth)/landlord-profile-setup"
            : "/(auth)/profile-setup",
          params: { mode: "edit" },
        })
      }
      onSaved={() => router.push("/saved-lodges")}
      onBookings={() => router.push("/(tabs)/bookings")}
      onRoommates={() => router.push("/roommates")}
      onNotifications={() => router.push("/notifications")}
      onBiometrics={() => router.push("/(auth)/biometric-setup")}
      onLogin={() => void chooseAccount("student", false)}
      onSignup={() => void chooseAccount("student", true)}
      onHostLogin={() =>
        void hostLogin().catch(() =>
          Alert.alert("Couldn’t open the host account", "Please try again."),
        )
      }
      onHostSignup={() => void chooseAccount("landlord", true)}
      onLogout={() => void signOut()}
    />
  );
}
