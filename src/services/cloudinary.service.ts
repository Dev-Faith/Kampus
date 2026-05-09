/**
 * Cloudinary Image Upload Service
 * Handles uploading images to Cloudinary and returning the secure URL
 * Uses React Native's native FormData support for file:// URIs
 */

import * as FileSystem from "expo-file-system/legacy";

// Configure these with your Cloudinary credentials
const CLOUDINARY_CLOUD_NAME = "dp4g1u5dy"; // e.g., "dxyz12345"
const CLOUDINARY_UPLOAD_PRESET = "kampus_mobile"; // Must be an unsigned preset created in Cloudinary dashboard

interface CloudinaryUploadResponse {
  public_id: string;
  url: string;
  secure_url: string;
  width: number;
  height: number;
  format: string;
  resource_type: string;
  created_at: string;
  bytes: number;
  type: string;
}

interface CloudinaryError {
  error: {
    message: string;
  };
}

const CLOUDINARY_UPLOAD_URL = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;

const parseCloudinaryError = async (response: Response) => {
  try {
    return ((await response.json()) as CloudinaryError).error?.message;
  } catch {
    try {
      return await response.text();
    } catch {
      return response.statusText;
    }
  }
};

const uploadWithFormData = async (imageUri: string, folder: string) => {
  const formData = new FormData();
  formData.append("file", {
    uri: imageUri,
    type: "image/jpeg",
    name: "profile-image.jpg",
  } as any);
  formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
  formData.append("folder", folder);
  formData.append("resource_type", "auto");

  return fetch(CLOUDINARY_UPLOAD_URL, {
    method: "POST",
    body: formData,
  });
};

const uploadWithFileSystem = async (imageUri: string, folder: string) => {
  return FileSystem.uploadAsync(CLOUDINARY_UPLOAD_URL, imageUri, {
    httpMethod: "POST",
    uploadType: FileSystem.FileSystemUploadType.MULTIPART,
    fieldName: "file",
    parameters: {
      upload_preset: CLOUDINARY_UPLOAD_PRESET,
      folder,
      resource_type: "auto",
    },
  });
};

export const CloudinaryService = {
  /**
   * Upload image to Cloudinary using file URI
   * React Native supports file:// URIs directly in FormData
   * @param imageUri - File URI (e.g., file://...)
   * @param folder - Cloudinary folder to organize uploads (e.g., "kampus/profiles")
   * @returns Promise<string> - Secure URL of uploaded image
   */
  uploadImage: async (
    imageUri: string,
    folder: string = "kampus/profiles",
  ): Promise<string> => {
    try {
      if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_UPLOAD_PRESET) {
        throw new Error(
          "Cloudinary credentials not configured. Please ensure CLOUDINARY_CLOUD_NAME and a whitelisted CLOUDINARY_UPLOAD_PRESET are set. Create an unsigned preset in your Cloudinary dashboard.",
        );
      }

      console.log("[CloudinaryService] Uploading image to Cloudinary:", {
        uri: imageUri,
        folder,
      });

      let response: Response | FileSystem.FileSystemUploadResult;

      try {
        response = await uploadWithFormData(imageUri, folder);
      } catch (formError) {
        console.warn(
          "[CloudinaryService] FormData upload failed, retrying with FileSystem:",
          formError,
        );
        response = await uploadWithFileSystem(imageUri, folder);
      }

      if ("ok" in response) {
        if (!response.ok) {
          const message = await parseCloudinaryError(response);
          throw new Error(
            `Cloudinary upload failed: ${message || response.statusText}`,
          );
        }

        const data = (await response.json()) as CloudinaryUploadResponse;

        console.log("[CloudinaryService] Image uploaded successfully:", {
          publicId: data.public_id,
          url: data.secure_url,
          size: `${data.width}x${data.height}`,
        });

        // Return secure_url (HTTPS)
        return data.secure_url;
      }

      const data = JSON.parse(
        response.body ?? "{}",
      ) as CloudinaryUploadResponse;

      if (!data?.secure_url) {
        throw new Error(
          "Cloudinary upload failed: Missing secure_url in upload response",
        );
      }

      console.log("[CloudinaryService] Image uploaded successfully:", {
        publicId: data.public_id,
        url: data.secure_url,
        size: `${data.width}x${data.height}`,
      });

      // Return secure_url (HTTPS)
      return data.secure_url;
    } catch (error: any) {
      console.error("[CloudinaryService] Upload error:", {
        message: error?.message,
        name: error?.name,
        stack: error?.stack,
        error,
      });
      throw new Error(`Failed to upload image: ${error.message}`);
    }
  },

  /**
   * Upload image from URI directly
   * @param imageUri - Local image URI (file://, data:, http://, https://)
   * @param folder - Cloudinary folder
   * @returns Promise<string> - Secure URL of uploaded image
   */
  uploadFromUri: async (
    imageUri: string,
    folder: string = "kampus/profiles",
  ): Promise<string> => {
    console.log("[CloudinaryService] Starting uploadFromUri:", {
      folder,
      imageUriPreview: imageUri?.slice(0, 80),
    });

    // React Native can handle file:// URIs directly in FormData
    // No need to convert to Blob
    return CloudinaryService.uploadImage(imageUri, folder);
  },
};

export default CloudinaryService;
