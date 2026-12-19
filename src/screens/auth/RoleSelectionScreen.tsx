import {
  AccountChoice,
  AuthAction,
  AuthCard,
  AuthLayout,
  AuthLink,
  AuthNotice,
  type AccountRole,
} from "@/components/auth/AuthLayout";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useState } from "react";

export default function RoleSelectionScreen() {
  const router = useRouter();
  const [role, setRole] = useState<AccountRole | null>(null);
  return (
    <AuthLayout
      eyebrow="FIND YOUR PLACE"
      title="A little about you."
      description="Looking for a home, or opening your doors? Choose how you'd like to use Kampus."
      icon="home-work"
      onBack={() =>
        router.canGoBack() ? router.back() : router.replace("/(tabs)")
      }
    >
      <AuthCard>
        <AccountChoice
          detailed
          value={role}
          onChange={(value) => {
            setRole(value);
            void Haptics.selectionAsync().catch(() => {});
          }}
        />
        <AuthNotice
          message={
            role === "landlord"
                ? "List rooms or flats, manage student reservations, and track your bookings as an Agent / Landlord."
              : role === "student"
                ? "Explore rooms around campus, save your favourites, and connect with potential roommates."
                : "Student and Agent / Landlord accounts are separate. Choose the one you need today."
          }
        />
        <AuthAction
          label="Create an account"
          disabled={!role}
          onPress={() =>
            role &&
            router.push({ pathname: "/(auth)/signup", params: { role } })
          }
        />
      </AuthCard>
      <AuthLink
        label="Already a member? Sign in"
        onPress={() =>
          router.push({
            pathname: "/(auth)/login",
            params: role ? { role } : {},
          })
        }
      />
      <AuthLink
        label="Explore rooms first"
        onPress={() => router.replace("/(tabs)")}
      />
    </AuthLayout>
  );
}
