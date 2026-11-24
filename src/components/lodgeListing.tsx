import { useSaveLodgeMutation, useUnsaveLodgeMutation } from "@/api/lodges.api";
import { typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { useAppSelector } from "@/store/hooks";
import type { Lodge } from "@/types/lodge.types";
import { FUTMINNA_AREAS, shortUnitCategory } from "@/utils/constants";
import { MaterialIcons } from "@expo/vector-icons";
import { Image, type ImageSource } from "expo-image";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useRef, useState } from "react";
import { Alert, FlatList, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown, ReduceMotion } from "react-native-reanimated";
import { MotionPressable } from "./ui/MotionPressable";

type Props = {
  lodges: Lodge[];
  onLodgePress?: (lodge: Lodge) => void;
  refreshing?: boolean;
  onRefresh?: () => void | Promise<void>;
  ListHeaderComponent?: React.ReactElement | null;
  ListEmptyComponent?: React.ReactElement | null;
  ListFooterComponent?: React.ReactElement | null;
  demoMode?: boolean;
  previewImages?: Record<string, ImageSource>;
};

function amenityIcon(name: string): keyof typeof MaterialIcons.glyphMap {
  const n = name.toLowerCase();
  if (/water|borehole/.test(n)) return "water-drop";
  if (/electric|meter|generator/.test(n)) return "bolt";
  if (/toilet/.test(n)) return "wc";
  if (/kitchen|cabinet/.test(n)) return "countertops";
  if (/guard|security/.test(n)) return "shield";
  if (/fenc|barb/.test(n)) return "fence";
  if (/internet|wifi/.test(n)) return "wifi";
  if (/parking/.test(n)) return "local-parking";
  return "check-circle-outline";
}

export function LodgeListing({
  lodges,
  onLodgePress,
  refreshing = false,
  onRefresh,
  ListHeaderComponent,
  ListEmptyComponent,
  ListFooterComponent,
  demoMode = false,
  previewImages,
}: Props) {
  const { theme } = useTheme();
  const router = useRouter();
  const authenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const [save] = useSaveLodgeMutation();
  const [unsave] = useUnsaveLodgeMutation();
  const [saved, setSaved] = useState<
    Record<string, { value: boolean; source: boolean }>
  >({});
  const pending = useRef(new Set<string>());
  const isSaved = (lodge: Lodge) => {
    const override = saved[lodge.id];
    return override && override.source === Boolean(lodge.saved)
      ? override.value
      : Boolean(lodge.saved);
  };
  const toggleSaved = async (lodge: Lodge) => {
    if (pending.current.has(lodge.id)) return;
    const previous = isSaved(lodge);
    const preview = __DEV__ && demoMode;
    // Sample IDs must never reach save/booking APIs, even if a caller forgets demoMode.
    if (lodge.id.startsWith("demo-") && !preview) return;
    if (!preview && !authenticated) {
      Alert.alert(
        "Keep your favourites close",
        "Sign in to save homes for later.",
        [
          { text: "Not now", style: "cancel" },
          { text: "Sign in", onPress: () => router.push("/(auth)/login") },
        ],
      );
      return;
    }
    void Haptics.selectionAsync().catch(() => {});
    setSaved((current) => ({
      ...current,
      [lodge.id]: { value: !previous, source: Boolean(lodge.saved) },
    }));
    if (preview) return;
    pending.current.add(lodge.id);
    try {
      await (previous ? unsave(lodge.id) : save(lodge.id)).unwrap();
    } catch {
      setSaved((current) => ({
        ...current,
        [lodge.id]: { value: previous, source: Boolean(lodge.saved) },
      }));
      Alert.alert(
        "Couldn’t save that change",
        "Please try again when you’re connected.",
      );
    } finally {
      pending.current.delete(lodge.id);
    }
  };

  return (
    <FlatList
      style={styles.list}
      data={lodges}
      keyExtractor={(item) => item.id}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
      refreshing={refreshing}
      onRefresh={onRefresh}
      ListHeaderComponent={ListHeaderComponent ?? undefined}
      ListEmptyComponent={ListEmptyComponent ?? undefined}
      ListFooterComponent={ListFooterComponent ?? undefined}
      renderItem={({ item: lodge, index }) => {
        const primary =
          lodge.primaryImage ||
          lodge.images?.find((image) => image.isPrimary) ||
          lodge.images?.[0];
        const imageSource =
          (__DEV__ && demoMode ? previewImages?.[lodge.id] : undefined) ||
          primary?.url;
        const area = FUTMINNA_AREAS.find(
          (item) => item.id === lodge.campusArea,
        );
        const location = area
          ? `${area.name}${area.campusGroup === "bosso" ? " · Bosso" : ""}`
          : [lodge.city, lodge.state].filter(Boolean).join(", ");
        const status = (
          lodge.occupancyStatus ||
          lodge.status ||
          ""
        ).toLowerCase();
        const statusLabel =
          status === "available"
            ? "Available"
            : status === "booked" || status === "occupied"
              ? "Reserved"
              : status === "maintenance"
                ? "Under maintenance"
                : "Check availability";
        const amenities = lodge.amenities || [];
        const savedState = isSaved(lodge);
        return (
          <Animated.View
            entering={FadeInDown.delay(Math.min(index, 3) * 40)
              .duration(320)
              .reduceMotion(ReduceMotion.System)}
            style={[
              styles.card,
              { backgroundColor: theme.card, borderColor: theme.cardBorder },
            ]}
          >
            <MotionPressable
              accessibilityRole="button"
              accessibilityLabel={`View ${lodge.title}`}
              onPress={() => onLodgePress?.(lodge)}
              scaleTo={0.992}
            >
              <View
                style={[
                  styles.photo,
                  { backgroundColor: theme.surfaceVariant },
                ]}
              >
                {imageSource ? (
                  <Image
                    source={imageSource}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                    transition={180}
                    accessibilityLabel={
                      demoMode
                        ? "Illustrative sample property photo"
                        : lodge.title
                    }
                  />
                ) : (
                  <View style={styles.placeholder}>
                    <MaterialIcons
                      name="holiday-village"
                      size={52}
                      color={theme.textTertiary}
                    />
                    <Text style={[styles.meta, { color: theme.textSecondary }]}>
                      Photos coming soon
                    </Text>
                  </View>
                )}
                <LinearGradient
                  pointerEvents="none"
                  colors={["transparent", "rgba(17,23,19,0.7)"]}
                  style={styles.gradient}
                />
                <View style={styles.statusRow}>
                  <View style={styles.statusPill}>
                    <View
                      style={[
                        styles.dot,
                        {
                          backgroundColor:
                            status === "available" ? "#536C5C" : "#9A7743",
                        },
                      ]}
                    />
                    <Text style={styles.statusText}>{statusLabel}</Text>
                  </View>
                  {demoMode && (
                    <View style={styles.samplePill}>
                      <Text style={styles.sampleText}>SAMPLE</Text>
                    </View>
                  )}
                </View>
                <View style={styles.photoBottom}>
                  <Text style={styles.category}>
                    {shortUnitCategory(lodge.category)}
                  </Text>
                  {lodge.images?.length > 1 && (
                    <View style={styles.photoCount}>
                      <MaterialIcons
                        name="photo-library"
                        size={13}
                        color="#FFFFFF"
                      />
                      <Text style={styles.photoCountText}>
                        {lodge.images.length}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
              <View style={styles.body}>
                <View style={styles.locationRow}>
                  <MaterialIcons
                    name="place"
                    size={14}
                    color={theme.accentCoral}
                  />
                  <Text
                    style={[styles.location, { color: theme.accentDark }]}
                    numberOfLines={1}
                  >
                    {location || "Location to be confirmed"}
                  </Text>
                </View>
                <Text
                  style={[styles.title, { color: theme.text }]}
                  numberOfLines={2}
                >
                  {lodge.title}
                </Text>
                {lodge.building?.name && (
                  <Text
                    style={[styles.building, { color: theme.textSecondary }]}
                    numberOfLines={1}
                  >
                    {lodge.building.name}
                    {lodge.unitLabel ? ` · ${lodge.unitLabel}` : ""}
                  </Text>
                )}
                <View style={styles.amenities}>
                  {amenities.slice(0, 3).map((amenity) => (
                    <View
                      key={amenity.id}
                      style={[
                        styles.amenity,
                        { backgroundColor: theme.surfaceVariant },
                      ]}
                    >
                      <MaterialIcons
                        name={amenityIcon(amenity.name)}
                        size={14}
                        color={theme.textSecondary}
                      />
                      <Text
                        style={[
                          styles.amenityText,
                          { color: theme.textSecondary },
                        ]}
                      >
                        {amenity.name}
                      </Text>
                    </View>
                  ))}
                  {amenities.length > 3 && (
                    <Text style={[styles.more, { color: theme.textSecondary }]}>
                      +{amenities.length - 3}
                    </Text>
                  )}
                  {!amenities.length && lodge.numberOfRooms != null && (
                    <Text style={[styles.meta, { color: theme.textSecondary }]}>
                      {lodge.numberOfRooms} room
                      {lodge.numberOfRooms === 1 ? "" : "s"}
                    </Text>
                  )}
                </View>
                <View
                  style={[styles.footer, { borderTopColor: theme.borderLight }]}
                >
                  <View style={styles.priceBlock}>
                    <View style={styles.priceRow}>
                      <Text style={[styles.price, { color: theme.text }]}>
                        ₦
                        {Number(lodge.rent || 0).toLocaleString("en-NG", {
                          maximumFractionDigits: 0,
                        })}
                      </Text>
                      <Text
                        style={[styles.period, { color: theme.textSecondary }]}
                      >
                        / year
                      </Text>
                    </View>
                    <Text style={[styles.meta, { color: theme.textSecondary }]}>
                      {lodge.landlord?.isVerified
                        ? "Verified landlord"
                        : "Annual rent"}
                      {demoMode ? " · Sample" : ""}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.openButton,
                      { backgroundColor: theme.primary },
                    ]}
                  >
                    <MaterialIcons
                      name="north-east"
                      size={22}
                      color={theme.buttonText}
                    />
                  </View>
                </View>
              </View>
            </MotionPressable>
            <MotionPressable
              accessibilityRole="button"
              accessibilityLabel={
                savedState ? `Unsave ${lodge.title}` : `Save ${lodge.title}`
              }
              accessibilityState={{ selected: savedState }}
              aria-pressed={savedState}
              onPress={() => void toggleSaved(lodge)}
              style={styles.save}
            >
              <MaterialIcons
                name={savedState ? "favorite" : "favorite-border"}
                size={21}
                color={savedState ? "#B64F30" : "#201B17"}
              />
            </MotionPressable>
          </Animated.View>
        );
      }}
    />
  );
}
export default LodgeListing;
const styles = StyleSheet.create({
  list: { flex: 1 },
  content: { paddingBottom: 32, flexGrow: 1 },
  card: {
    marginHorizontal: 22,
    marginBottom: 24,
    borderWidth: 1,
    borderRadius: 26,
    overflow: "hidden",
  },
  photo: { width: "100%", aspectRatio: 1.5, overflow: "hidden" },
  placeholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  gradient: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: "50%",
  },
  statusRow: {
    position: "absolute",
    top: 14,
    left: 14,
    right: 70,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  statusPill: {
    backgroundColor: "#F8F8F2",
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 7,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  dot: { width: 5, height: 5, borderRadius: 3 },
  statusText: {
    color: "#28382E",
    fontSize: 10,
    fontFamily: typography.fonts.semiBold,
  },
  samplePill: {
    backgroundColor: "#201B17CC",
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 7,
  },
  sampleText: {
    fontSize: 9,
    letterSpacing: 1,
    color: "#FFFFFF",
    fontFamily: typography.fonts.semiBold,
  },
  save: {
    position: "absolute",
    right: 14,
    top: 12,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FFFFFFF0",
    alignItems: "center",
    justifyContent: "center",
  },
  photoBottom: {
    position: "absolute",
    bottom: 17,
    left: 18,
    right: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  category: {
    color: "#FFFFFF",
    fontFamily: typography.fonts.semiBold,
    fontSize: 14,
    flex: 1,
  },
  photoCount: { flexDirection: "row", gap: 5, alignItems: "center" },
  photoCountText: { color: "#FFFFFF", fontSize: 11 },
  body: { padding: 18, gap: 7 },
  locationRow: { flexDirection: "row", gap: 3, alignItems: "center" },
  location: {
    fontSize: 10,
    fontFamily: typography.fonts.bold,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    flex: 1,
  },
  title: {
    fontSize: 20,
    lineHeight: 27,
    letterSpacing: -0.6,
    fontFamily: typography.fonts.bold,
  },
  building: {
    fontSize: 12,
    lineHeight: 18,
    fontFamily: typography.fonts.medium,
  },
  amenities: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    alignItems: "center",
    marginTop: 6,
    marginBottom: 7,
  },
  amenity: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  amenityText: { fontSize: 10, fontFamily: typography.fonts.medium },
  more: { fontSize: 11, padding: 4 },
  footer: {
    borderTopWidth: 1,
    paddingTop: 14,
    marginTop: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  priceBlock: { flex: 1, gap: 4 },
  priceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    flexWrap: "wrap",
    gap: 4,
  },
  price: {
    fontFamily: typography.fonts.extraBold,
    fontSize: 22,
    letterSpacing: -0.6,
  },
  period: { fontFamily: typography.fonts.medium, fontSize: 11 },
  meta: { fontFamily: typography.fonts.medium, fontSize: 10, lineHeight: 16 },
  openButton: {
    width: 44,
    height: 44,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
});
