import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as ImagePicker from "expo-image-picker";
import { Platform } from "react-native";
import type { MobileFileUpload } from "../api";

export async function pickImageFile(): Promise<MobileFileUpload | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new Error("Photo library permission is required to choose an image.");
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    quality: 0.85,
  });
  if (result.canceled || !result.assets?.[0]) return null;
  const asset = result.assets[0];
  const rawType = asset.mimeType ?? (asset.uri.toLowerCase().endsWith(".png") ? "image/png" : "image/jpeg");
  if (rawType !== "image/jpeg" && rawType !== "image/png") {
    throw new Error("Unsupported format, please upload a valid image");
  }
  const ext = rawType === "image/png" ? "png" : "jpg";
  return {
    uri: asset.uri,
    name: asset.fileName ?? `upload.${ext}`,
    type: rawType,
  };
}

export async function pickCsvText(): Promise<{ name: string; text: string } | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ["text/csv", "text/comma-separated-values", "application/csv", "text/plain", "*/*"],
    copyToCacheDirectory: true,
  });
  if (result.canceled || !result.assets?.[0]) return null;
  const asset = result.assets[0];
  const name = asset.name ?? "import.csv";
  if (!name.toLowerCase().endsWith(".csv") && asset.mimeType !== "text/csv") {
    throw new Error("Upload a CSV file.");
  }
  if (Platform.OS === "web") {
    const resp = await fetch(asset.uri);
    const text = await resp.text();
    return { name, text };
  }
  const text = await FileSystem.readAsStringAsync(asset.uri);
  return { name, text };
}
