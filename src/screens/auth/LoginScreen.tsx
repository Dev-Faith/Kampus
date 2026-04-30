/**
 * Login Screen - Phone/Email and password authentication
 */

import { useSendOTPMutation } from "@/api/auth.api";
import { useAppDispatch } from "@/store/hooks";
import { validateEmail, validatePhone } from "@/utils/validators";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Toast from "react-native-toast-message";

interface LoginFormData {
  emailOrPhone: string;
  password?: string;
}

const LoginScreen: React.FC = () => {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    defaultValues: { emailOrPhone: "", password: "" },
  });
  const [usePasswordless, setUsePasswordless] = useState(true);
  const [sendOTP, { isLoading }] = useSendOTPMutation();

  const onSubmit = async (data: LoginFormData) => {
    try {
      const isPhone = validatePhone(data.emailOrPhone);
      const isEmail = validateEmail(data.emailOrPhone);

      if (!isPhone && !isEmail) {
        Toast.show({
          type: "error",
          text1: "Invalid Input",
          text2: "Please enter a valid phone number or email",
        });
        return;
      }

      if (usePasswordless) {
        // Passwordless OTP flow
        if (!isPhone) {
          Toast.show({
            type: "error",
            text1: "Phone Only",
            text2: "Passwordless login requires a phone number",
          });
          return;
        }

        await sendOTP({ phone: data.emailOrPhone }).unwrap();
        router.push({
          pathname: "/(auth)/otp",
          params: { phone: data.emailOrPhone },
        });
      } else {
        // Password-based login (standard)
        // Implementation would call login mutation here
        router.push("/(auth)/profile-setup");
      }
    } catch (error: any) {
      Toast.show({
        type: "error",
        text1: "Login Failed",
        text2: error?.data?.message || "Please try again",
      });
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={styles.container}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerContainer}>
          <Text style={styles.title}>Welcome Back</Text>
          <Text style={styles.subtitle}>Sign in to continue to Kampus</Text>
        </View>

        <View style={styles.formContainer}>
          <Controller
            control={control}
            name="emailOrPhone"
            rules={{
              required: "Phone or email is required",
              validate: (value) => {
                if (validatePhone(value) || validateEmail(value)) {
                  return true;
                }
                return "Invalid phone or email format";
              },
            }}
            render={({ field: { onChange, value } }) => (
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Phone or Email</Text>
                <TextInput
                  style={[
                    styles.input,
                    errors.emailOrPhone && styles.inputError,
                  ]}
                  placeholder="Enter your phone or email"
                  value={value}
                  onChangeText={onChange}
                  keyboardType={
                    value.includes("@") ? "email-address" : "phone-pad"
                  }
                  editable={!isLoading}
                />
                {errors.emailOrPhone && (
                  <Text style={styles.errorText}>
                    {errors.emailOrPhone.message}
                  </Text>
                )}
              </View>
            )}
          />

          {!usePasswordless && (
            <Controller
              control={control}
              name="password"
              rules={{ required: "Password is required" }}
              render={({ field: { onChange, value } }) => (
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Password</Text>
                  <TextInput
                    style={[styles.input, errors.password && styles.inputError]}
                    placeholder="Enter your password"
                    value={value}
                    onChangeText={onChange}
                    secureTextEntry
                    editable={!isLoading}
                  />
                  {errors.password && (
                    <Text style={styles.errorText}>
                      {errors.password.message}
                    </Text>
                  )}
                </View>
              )}
            />
          )}

          <TouchableOpacity
            style={styles.loginButton}
            onPress={handleSubmit(onSubmit)}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={styles.loginButtonText}>
                {usePasswordless ? "Send OTP" : "Login"}
              </Text>
            )}
          </TouchableOpacity>

          <View style={styles.toggleContainer}>
            <Text style={styles.toggleLabel}>
              {usePasswordless
                ? "Have a password? "
                : "Use passwordless login? "}
            </Text>
            <TouchableOpacity
              onPress={() => setUsePasswordless(!usePasswordless)}
            >
              <Text style={styles.toggleLink}>
                {usePasswordless ? "Sign in with Password" : "Use OTP instead"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.socialContainer}>
          <Text style={styles.socialLabel}>Or continue with</Text>
          {/* Social login buttons would go here */}
        </View>

        <View style={styles.signupContainer}>
          <Text style={styles.signupText}>Don't have an account? </Text>
          <TouchableOpacity onPress={() => router.push("/(auth)/signup")}>
            <Text style={styles.signupLink}>Create one</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 40,
    paddingBottom: 20,
  },
  headerContainer: {
    marginBottom: 32,
  },
  title: {
    fontSize: 28,
    fontFamily: "Atkinson-Bold",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: "#666",
    fontFamily: "Atkinson-Regular",
  },
  formContainer: {
    marginBottom: 24,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
    marginBottom: 8,
    color: "#000",
  },
  input: {
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily: "Atkinson-Regular",
  },
  inputError: {
    borderColor: "#FF3B30",
  },
  errorText: {
    color: "#FF3B30",
    fontSize: 12,
    marginTop: 4,
    fontFamily: "Atkinson-Regular",
  },
  loginButton: {
    backgroundColor: "#1D1D1D",
    paddingVertical: 14,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 20,
  },
  loginButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
  },
  toggleContainer: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 16,
  },
  toggleLabel: {
    color: "#666",
    fontSize: 14,
    fontFamily: "Atkinson-Regular",
  },
  toggleLink: {
    color: "#1D1D1D",
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
  },
  socialContainer: {
    alignItems: "center",
    marginVertical: 24,
  },
  socialLabel: {
    color: "#999",
    fontSize: 14,
    marginBottom: 12,
    fontFamily: "Atkinson-Regular",
  },
  signupContainer: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: "auto",
  },
  signupText: {
    color: "#666",
    fontSize: 14,
    fontFamily: "Atkinson-Regular",
  },
  signupLink: {
    color: "#1D1D1D",
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
  },
});

export default LoginScreen;
