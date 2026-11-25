import { useLazyGetCurrentUserQuery, useLoginMutation } from "@/api/auth.api";
import {
  AccountChoice,
  AuthAction,
  AuthCard,
  AuthField,
  AuthLayout,
  AuthLink,
  AuthNotice,
  authError,
  type AccountRole,
} from "@/components/auth/AuthLayout";
import { setAuthTokenCache } from "@/services/authTokenCache";
import { BiometricService } from "@/services/biometric.service";
import { StorageService } from "@/services/storage.service";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { loginSuccess } from "@/store/slices/authSlice";
import {
  formatPhoneToInternational,
  validateEmail,
  validatePhone,
} from "@/utils/validators";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { type ComponentRef, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { TextInput, View } from "react-native";

interface LoginFormData {
  emailOrPhone: string;
  password: string;
}
const isProfileComplete = (user: any, role: string | null): boolean => {
  const explicitStatus = String(user?.profileStatus ?? "").toLowerCase();
  if (explicitStatus === "completed") return true;
  if (explicitStatus === "uncompleted") return false;

  if (!user) return false;

  if (role === "landlord") {
    return Boolean(
      user.fullName &&
      user.bankName &&
      user.bankAccountName &&
      user.bankAccountNumber &&
      user.bvn,
    );
  }

  return Boolean(user.fullName && user.matricNumber && user.department);
};

const LoginScreen = () => {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const userRole = useAppSelector((state) => state.auth.userRole);
  const params = useLocalSearchParams<{ role?: string }>();
  const [selectedPasswordRole, setSelectedPasswordRole] =
    useState<AccountRole | null>(
      params.role === "landlord" || params.role === "student"
        ? params.role
        : userRole,
    );
  const [fetchCurrentUser] = useLazyGetCurrentUserQuery();
  const [login] = useLoginMutation();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    defaultValues: { emailOrPhone: "", password: "" },
  });

  async function onSubmit(data: LoginFormData) {
    if (isLoading) return;
    setError("");
    if (!selectedPasswordRole) {
      setError("Choose the account type you registered with.");
      return;
    }
    setIsLoading(true);
    try {
      const identifier = data.emailOrPhone.trim();
      await performPasswordLogin(
        data,
        validatePhone(identifier)
          ? formatPhoneToInternational(identifier)
          : identifier.toLowerCase(),
        selectedPasswordRole,
      );
    } catch (error) {
      setError(authError(error, "We couldn't sign you in. Please try again."));
    } finally {
      setIsLoading(false);
    }
  }
  const performPasswordLogin = async (
    data: LoginFormData,
    loginIdentifier: string,
    role: "student" | "landlord",
  ) => {
    const result = await login({
      emailOrPhone: loginIdentifier,
      password: data.password || "",
      role: String(role).toUpperCase() as "STUDENT" | "LANDLORD",
    }).unwrap();

    const accessToken = result.accessToken;
    if (!accessToken) {
      throw new Error("Login did not return an access token");
    }

    dispatch(
      loginSuccess({
        user: result.user,
        accessToken,
        refreshToken: result.refreshToken,
        userRole: role as "student" | "landlord",
        profileCompleted: isProfileComplete(result.user, role),
        loginMethod: "password",
      }),
    );
    setAuthTokenCache({
      accessToken,
      refreshToken: result.refreshToken,
    });

    // Save auth data to storage
    try {
      await Promise.all([
        StorageService.setAccessToken(accessToken),
        StorageService.setRefreshToken(result.refreshToken),
        StorageService.setUser(result.user),
        StorageService.setProfileCompleted(
          isProfileComplete(result.user, role),
        ),
        StorageService.setUserRole(role),
      ]);
    } catch {}

    const currentUserResult = await fetchCurrentUser(accessToken).unwrap();
    const profileIsComplete = isProfileComplete(currentUserResult, role);

    dispatch(
      loginSuccess({
        user: currentUserResult,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        userRole: role as "student" | "landlord",
        profileCompleted: profileIsComplete,
        loginMethod: "password",
      }),
    );

    await Promise.all([
      StorageService.setUser(currentUserResult),
      StorageService.setProfileCompleted(profileIsComplete),
    ]);

    // Persist role for this specific user so it can be recalled later
    try {
      if (currentUserResult?.id) {
        await StorageService.setUserRoleFor(
          currentUserResult.id,
          role as "student" | "landlord",
        );
      }
    } catch {}

    // Check if logged-in user is the same as the one who set up biometric

    const storedBiometricUserId = await StorageService.getBiometricUserId();
    const currentUserId = currentUserResult?.id;
    const biometricEnabled = await BiometricService.isBiometricEnabled();

    if (biometricEnabled && storedBiometricUserId && currentUserId) {
      if (storedBiometricUserId !== currentUserId) {
        // Disable biometric for this device since a different user logged in
        await StorageService.disableBiometric();
        await StorageService.clearBiometricUserId();
      }
    } else if (biometricEnabled && !storedBiometricUserId && currentUserId) {
      // Store the current user ID as the biometric user ID if not already set

      await StorageService.setBiometricUserId(currentUserId);
    }

    if (profileIsComplete) {
      const isBiometricEnabled = await BiometricService.isBiometricEnabled();

      if (isBiometricEnabled) {
        router.replace(
          role === "landlord" ? "/(landlord)/dashboard" : "/(tabs)",
        );
      } else {
        router.push("/(auth)/biometric-setup");
      }
    } else {
      if (role === "landlord") {
        router.push("/(auth)/landlord-profile-setup");
      } else {
        router.push("/(auth)/profile-setup");
      }
    }
  };

  return (
    <AuthLayout
      eyebrow="YOUR NEXT CHAPTER"
      title="Welcome home."
      description="Your room, your people, your plans. Sign in to pick up where you left off."
      onBack={() =>
        router.canGoBack() ? router.back() : router.replace("/(tabs)")
      }
      backDisabled={isLoading}
    >
      <AuthCard>
        <AccountChoice
          value={selectedPasswordRole}
          onChange={(role) => {
            setSelectedPasswordRole(role);
            setError("");
          }}
          disabled={isLoading}
        />
        <Controller
          control={control}
          name="emailOrPhone"
          rules={{
            required: "Enter your email or phone number.",
            validate: (value) =>
              validateEmail(value.trim()) ||
              validatePhone(value.trim()) ||
              "Enter a valid email or phone number.",
          }}
          render={({ field: { value, onChange, onBlur } }) => (
            <AuthField
              label="Email or phone number"
              icon="alternate-email"
              placeholder="you@example.com"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.emailOrPhone?.message}
              autoComplete="username"
              textContentType="username"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              editable={!isLoading}
            />
          )}
        />
        <Controller
          control={control}
          name="password"
          rules={{ required: "Enter your password." }}
          render={({ field: { value, onChange, onBlur } }) => (
            <AuthField
              label="Password"
              icon="lock-outline"
              password
              inputRef={passwordRef}
              placeholder="Your password"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.password?.message}
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={() => void handleSubmit(onSubmit)()}
              editable={!isLoading}
            />
          )}
        />
        <AuthNotice message={error} error />
        <AuthAction
          label="Sign in"
          onPress={() => void handleSubmit(onSubmit)()}
          loading={isLoading}
        />
      </AuthCard>
      <View style={{ gap: 2 }}>
        <AuthLink
          label="New here? Create an account"
          disabled={isLoading}
          onPress={() =>
            router.push({
              pathname: "/(auth)/signup",
              params: selectedPasswordRole
                ? { role: selectedPasswordRole }
                : {},
            })
          }
        />
        <AuthLink
          label="Just looking? Explore rooms"
          disabled={isLoading}
          onPress={() => router.replace("/(tabs)")}
        />
      </View>
    </AuthLayout>
  );
};
export default LoginScreen;
