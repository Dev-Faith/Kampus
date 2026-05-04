/**
 * Biometric Authentication Service
 * Handles fingerprint/face recognition authentication using expo-local-authentication
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import * as LocalAuthentication from "expo-local-authentication";

export interface BiometricAvailability {
  available: boolean;
  compatible: boolean;
  enrolled: boolean;
  type: "fingerprint" | "faceRecognition" | "iris" | "unknown";
}

export class BiometricService {
  /**
   * Check if biometric authentication is available on the device
   */
  static async checkBiometricAvailability(): Promise<BiometricAvailability> {
    try {
      const compatible = await LocalAuthentication.hasHardwareAsync();

      if (!compatible) {
        return {
          available: false,
          compatible: false,
          enrolled: false,
          type: "unknown",
        };
      }

      const enrolled = await LocalAuthentication.isEnrolledAsync();

      if (!enrolled) {
        return {
          available: false,
          compatible: true,
          enrolled: false,
          type: "unknown",
        };
      }

      // Get the type of biometric available
      const types =
        await LocalAuthentication.supportedAuthenticationTypesAsync();
      let type: "fingerprint" | "faceRecognition" | "iris" | "unknown" =
        "unknown";

      if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
        type = "fingerprint";
      } else if (
        types.includes(
          LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION,
        )
      ) {
        type = "faceRecognition";
      } else if (types.includes(LocalAuthentication.AuthenticationType.IRIS)) {
        type = "iris";
      }

      return {
        available: true,
        compatible: true,
        enrolled: true,
        type,
      };
    } catch (error) {
      console.error("[BiometricService] Error checking biometric:", error);
      return {
        available: false,
        compatible: false,
        enrolled: false,
        type: "unknown",
      };
    }
  }

  /**
   * Authenticate user with biometric
   * @param reason - Message to show to the user
   * @returns boolean indicating if authentication was successful
   */
  static async authenticate(
    reason: string = "Verify your identity",
  ): Promise<boolean> {
    try {
      const result = await LocalAuthentication.authenticateAsync({
        reason,
        fallbackLabel: "Use passcode",
        disableDeviceFallback: false,
        requireConfirmation: true,
      });

      return result.success;
    } catch (error) {
      console.error("[BiometricService] Authentication error:", error);
      return false;
    }
  }

  /**
   * Enroll user for biometric authentication
   * This doesn't actually enroll - user does that in device settings
   * This just marks that the user has enabled biometric in the app
   */
  static async enableBiometric(): Promise<boolean> {
    try {
      const availability = await this.checkBiometricAvailability();

      if (!availability.available) {
        return false;
      }

      // Store that user has enabled biometric authentication
      await AsyncStorage.setItem(
        "@kampus_biometric_enabled",
        JSON.stringify(true),
      );
      await AsyncStorage.setItem(
        "@kampus_biometric_enrolled",
        JSON.stringify(true),
      );

      return true;
    } catch (error) {
      console.error("[BiometricService] Error enabling biometric:", error);
      return false;
    }
  }

  /**
   * Disable biometric authentication for the app
   */
  static async disableBiometric(): Promise<void> {
    try {
      await AsyncStorage.removeItem("@kampus_biometric_enabled");
      await AsyncStorage.removeItem("@kampus_biometric_enrolled");
    } catch (error) {
      console.error("[BiometricService] Error disabling biometric:", error);
    }
  }

  /**
   * Check if user has enabled biometric in the app
   */
  static async isBiometricEnabled(): Promise<boolean> {
    try {
      const enabled = await AsyncStorage.getItem("@kampus_biometric_enabled");
      return enabled ? JSON.parse(enabled) : false;
    } catch (error) {
      console.error(
        "[BiometricService] Error checking biometric enabled:",
        error,
      );
      return false;
    }
  }

  /**
   * Get biometric type name for display
   */
  static getBiometricTypeName(type: string): string {
    switch (type) {
      case "fingerprint":
        return "Fingerprint";
      case "faceRecognition":
        return "Face Recognition";
      case "iris":
        return "Iris Recognition";
      default:
        return "Biometric Authentication";
    }
  }
}

export default BiometricService;
