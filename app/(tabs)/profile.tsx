import { useCallback, useState } from "react";
import { Alert } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import Constants from "expo-constants";
import { skipToken } from "@reduxjs/toolkit/query/react";
import {
  authApi,
  useCompleteProfileMutation as useSaveStudentProfile,
  useGetCurrentUserQuery,
} from "@/api/auth.api";
import { useCompleteProfileMutation as useSaveLandlordProfile } from "@/api/landlords.api";
import { useGetBookingsQuery } from "@/api/bookings.api";
import { useGetSavedLodgesQuery } from "@/api/lodges.api";
import { ProfileHome } from "@/components/profile/ProfileHome";
import { clearAuthTokenCache } from "@/services/authTokenCache";
import { BiometricService } from "@/services/biometric.service";
import { CloudinaryService } from "@/services/cloudinary.service";
import { StorageService } from "@/services/storage.service";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { logout, setUser, setUserRole } from "@/store/slices/authSlice";
import Toast from "react-native-toast-message";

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
  const [photoBusy, setPhotoBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [saveStudentProfile] = useSaveStudentProfile();
  const [saveLandlordProfile] = useSaveLandlordProfile();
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
  const saveProfilePhoto = async (photoUri: string) => {
    const name = user?.fullName?.trim();
    const email = user?.email?.trim();
    if (!user || !name || !email) {
      Alert.alert(
        "Complete your profile first",
        "Add your name and email before saving a profile photo.",
        [
          { text: "Not now", style: "cancel" },
          {
            text: "Complete profile",
            onPress: () =>
              router.push({
                pathname: isHostAccount
                  ? "/(auth)/landlord-profile-setup"
                  : "/(auth)/profile-setup",
                params: { mode: "edit" },
              }),
          },
        ],
      );
      return;
    }

    setPhotoBusy(true);
    try {
      const photoUrl = await CloudinaryService.uploadFromUriWithProgress(
        photoUri,
        `kampus/${isHostAccount ? "landlord" : "student"}-profiles`,
      );
      const profileData = {
        fullName: name,
        email,
        phone: user.phone || undefined,
        profilePicture: photoUrl,
      };
      if (isHostAccount) {
        await saveLandlordProfile({ profileData }).unwrap();
      } else {
        await saveStudentProfile({ profileData }).unwrap();
      }

      const updatedUser = { ...user, profilePicture: photoUrl };
      dispatch(
        authApi.util.updateQueryData(
          "getCurrentUser",
          { userId: user.id },
          (current) => {
            current.profilePicture = photoUrl;
          },
        ),
      );
      dispatch(setUser(updatedUser));
      await StorageService.setUser(updatedUser);
      Toast.show({
        type: "success",
        text1: "Profile photo updated",
        text2: "Your new photo is now on your Kampus profile.",
      });
      void profileQuery.refetch();
    } catch {
      Toast.show({
        type: "error",
        text1: "Photo not saved",
        text2: "Check your connection and try again.",
      });
    } finally {
      setPhotoBusy(false);
    }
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
      photoBusy={photoBusy}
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
      onPhotoSelected={saveProfilePhoto}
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
