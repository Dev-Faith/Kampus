import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { Alert, Linking } from "react-native";

/** The system gallery grants access to the selected photo without broad library access. */
export async function pickProfilePhoto(source: "gallery" | "camera") {
  if (source === "camera") {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Camera access",
        "Allow camera access in Settings, or choose a photo from your gallery.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Open settings", onPress: () => void Linking.openSettings() },
        ],
      );
      return null;
    }
  }
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  };
  const result =
    source === "camera"
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets?.[0]) return null;
  const asset = result.assets[0];
  // Convert PNG/HEIC and large camera images into the JPEG sent in the upload.
  const context = ImageManipulator.manipulate(asset.uri);
  let image: Awaited<ReturnType<typeof context.renderAsync>> | undefined;
  try {
    if (asset.width > 800 || asset.height > 800) {
      context.resize(
        asset.width >= asset.height ? { width: 800 } : { height: 800 },
      );
    }
    image = await context.renderAsync();
    return (await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 }))
      .uri;
  } finally {
    image?.release();
    context.release();
  }
}
