import { useSendOTPMutation, useRegistrationStatusQuery } from "@/api/auth.api";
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
import { useAppSelector } from "@/store/hooks";
import { validateEmail } from "@/utils/validators";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { type ComponentRef, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { TextInput } from "react-native";

interface SignupFormData {
  email: string;
  password: string;
  confirmPassword: string;
}

export default function SignupScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string; role?: string }>();
  const savedRole = useAppSelector((state) => state.auth.userRole);
  const [role, setRole] = useState<AccountRole | null>(
    params.role === "landlord" || params.role === "student"
      ? params.role
      : savedRole,
  );
  const [error, setError] = useState("");
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const confirmRef = useRef<ComponentRef<typeof TextInput>>(null);
  const {
    control,
    handleSubmit,
    getValues,
    resetField,
    formState: { errors },
  } = useForm<SignupFormData>({
    defaultValues: {
      email: typeof params.email === "string" ? params.email : "",
      password: "",
      confirmPassword: "",
    },
  });
  const [sendOTP, { isLoading, reset }] = useSendOTPMutation();
  const {
    data: readiness,
    isError: readinessFailed,
    isFetching: checking,
    refetch,
  } = useRegistrationStatusQuery();
  const available = !!readiness?.emailVerificationAvailable;

  async function onSubmit(data: SignupFormData) {
    if (isLoading || !available) return;
    setError("");
    if (!role) {
      setError("Choose a student or Agent / Landlord account to continue.");
      return;
    }
    try {
      const email = data.email.trim().toLowerCase();
      const result = await sendOTP({
        email,
        password: data.password,
        userType: role.toUpperCase() as "STUDENT" | "LANDLORD",
      }).unwrap();
      resetField("password");
      resetField("confirmPassword");
      reset();
      router.push({
        pathname: "/(auth)/otp",
        params: {
          email,
          role,
          requestId: result.requestId,
          expiresAt: String(Date.now() + result.expiresIn * 1000),
          resendAt: String(Date.now() + result.resendAfterSeconds * 1000),
        },
      });
    } catch (error) {
      setError(
        authError(
          error,
          "We couldn't send your verification email. Please try again.",
        ),
      );
    }
  }

  const submitForm = () => {
    void handleSubmit(onSubmit)();
  };

  return (
    <AuthLayout
      eyebrow="A PLACE TO START"
      icon="person-add-alt"
      title="Make yourself at home."
      description="Create your account, verify your email, then add a few details about yourself."
      step={1}
      onBack={() =>
        router.canGoBack() ? router.back() : router.replace("/(auth)/login")
      }
      backDisabled={isLoading}
    >
      <AuthCard>
        <AccountChoice
          detailed
          value={role}
          disabled={isLoading}
          onChange={(value) => {
            setRole(value);
            setError("");
          }}
        />
        <Controller
          control={control}
          name="email"
          rules={{
            required: "Enter your email address.",
            validate: (value) =>
              validateEmail(value.trim()) || "Enter a valid email address.",
          }}
          render={({ field: { onChange, onBlur, value } }) => (
            <AuthField
              label="Email address"
              icon="mail-outline"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoComplete="email"
              textContentType="emailAddress"
              maxLength={255}
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              error={errors.email?.message}
              editable={!isLoading}
            />
          )}
        />
        <Controller
          control={control}
          name="password"
          rules={{
            required: "Create a password.",
            minLength: { value: 8, message: "Use at least 8 characters." },
            deps: ["confirmPassword"],
          }}
          render={({ field: { onChange, onBlur, value } }) => (
            <AuthField
              label="Create a password"
              icon="lock-outline"
              password
              inputRef={passwordRef}
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              placeholder="At least 8 characters"
              hint="Use a password you don't use elsewhere."
              autoComplete="new-password"
              textContentType="newPassword"
              maxLength={72}
              returnKeyType="next"
              onSubmitEditing={() => confirmRef.current?.focus()}
              error={errors.password?.message}
              editable={!isLoading}
            />
          )}
        />
        <Controller
          control={control}
          name="confirmPassword"
          rules={{
            required: "Confirm your password.",
            validate: (value) =>
              value === getValues("password") || "Your passwords don't match.",
          }}
          render={({ field: { onChange, onBlur, value } }) => (
            <AuthField
              label="Confirm password"
              icon="lock-outline"
              password
              inputRef={confirmRef}
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              placeholder="Enter it once more"
              autoComplete="new-password"
              textContentType="newPassword"
              maxLength={72}
              returnKeyType="go"
              onSubmitEditing={submitForm}
              error={errors.confirmPassword?.message}
              editable={!isLoading}
            />
          )}
        />
        {!available ? (
          <AuthNotice
            message={
              checking
                ? "Checking email registration…"
                : readiness?.message ||
                  "We couldn't check registration availability."
            }
            error={readinessFailed}
          />
        ) : null}
        {!checking && !available ? (
          <AuthLink
            label="Check availability again"
            onPress={() => void refetch()}
          />
        ) : null}
        <AuthNotice message={error} error />
        <AuthAction
          label="Send verification code"
          onPress={submitForm}
          disabled={!available}
          loading={isLoading}
        />
        <AuthNotice message="We'll email a six-digit code. Student and Agent / Landlord accounts need separate emails and phone numbers." />
      </AuthCard>
      <AuthLink
        label="Already a member? Sign in"
        disabled={isLoading}
        onPress={() =>
          router.replace({
            pathname: "/(auth)/login",
            params: role ? { role } : {},
          })
        }
      />
    </AuthLayout>
  );
}
