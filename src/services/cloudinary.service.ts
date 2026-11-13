/**
 * Cloudinary Image Upload Service
 * Handles uploading images to Cloudinary and returning the secure URL
 * Uses React Native's native FormData support for file:// URIs
 */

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

const CLOUDINARY_UPLOAD_URL = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;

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
    return CloudinaryService.uploadFromUriWithProgress(imageUri, folder);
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
    // React Native can handle file:// URIs directly in FormData
    // No need to convert to Blob
    return CloudinaryService.uploadImage(imageUri, folder);
  },
  /**
   * Upload with progress callback using XMLHttpRequest
   * @param imageUri
   * @param folder
   * @param onProgress - receives number 0..1
   */
  uploadFromUriWithProgress: (
    imageUri: string,
    folder: string = "kampus/profiles",
    onProgress?: (progress: number) => void,
  ): Promise<string> => {
    return new Promise((resolve, reject) => {
      try {
        const formData = new FormData();
        formData.append("file", {
          uri: imageUri,
          type: "image/jpeg",
          name: "upload.jpg",
        } as any);
        formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
        formData.append("folder", folder);
        formData.append("resource_type", "auto");

        const xhr = new XMLHttpRequest();
        xhr.open("POST", CLOUDINARY_UPLOAD_URL);
        xhr.timeout = 60000;
        xhr.ontimeout = () =>
          reject(
            new Error(
              "Photo upload timed out. Please check your connection and retry.",
            ),
          );

        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable && typeof onProgress === "function") {
            onProgress(event.loaded / event.total);
          }
        };

        xhr.onabort = () =>
          reject(new Error("Photo upload was interrupted. Please retry."));
        xhr.onerror = () => {
          reject(new Error("Network error during Cloudinary upload"));
        };

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            try {
              const resp = JSON.parse(
                xhr.responseText,
              ) as CloudinaryUploadResponse;
              if (resp?.secure_url?.startsWith("https://")) {
                resolve(resp.secure_url);
                return;
              }
              reject(new Error("Cloudinary response missing secure_url"));
            } catch (err) {
              reject(err);
            }
          } else {
            // attempt to parse error
            try {
              const body = JSON.parse(xhr.responseText);
              reject(new Error(body?.error?.message || xhr.statusText));
            } catch {
              reject(new Error(xhr.statusText || "Cloudinary upload failed"));
            }
          }
        };

        xhr.send(formData as any);
      } catch (err) {
        reject(err);
      }
    });
  },
};

export default CloudinaryService;
