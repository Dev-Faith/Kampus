import { AuthAction, AuthLink } from "@/components/auth/AuthLayout";
import { DoorwayIllustration } from "@/components/property/DoorwayIllustration";
import { typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { StorageService } from "@/services/storage.service";
import { useAppDispatch } from "@/store/hooks";
import { setOnboardingCompleted } from "@/store/slices/authSlice";
import { MaterialIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useRef, useState } from "react";
import {
  FlatList,
  type FlatListInstance,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useReducedMotion } from "react-native-reanimated";

const slides = [
  {
    kicker: "01 / FIND YOUR PLACE",
    title: "A room for your\nnext chapter.",
    description:
      "Find rooms and flats around FUTMINNA. Compare the rent, amenities and location before you choose.",
    detail: "Gidankwano · Bosso",
  },
  {
    kicker: "02 / KNOW YOUR NEXT STEP",
    title: "From booking\nto moving in.",
    description:
      "Follow your payment and inspection in one place. Inspect the room and receive your keys before sharing your private inspection code.",
    detail: "Book. Inspect. Settle in.",
  },
  {
    kicker: "03 / FIND YOUR PEOPLE",
    title: "Good company.\nBetter living.",
    description:
      "Create a roommate profile, compare preferences, and chat to see whether you'd be a good fit.",
    detail: "A connection starts with a conversation.",
  },
];
const fonts = typography.fonts;

function WelcomeIllustration({ index }: { index: number }) {
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={s.art}
    >
      <View style={s.orbit} />
      <View
        style={[s.orbit, { width: 290, height: 290, right: -100, top: 80 }]}
      />
      {index === 0 ? (
        <>
          <DoorwayIllustration />
          <View style={s.artCaption}>
            <MaterialIcons name="location-on" size={14} color="#E5C2A9" />
            <Text style={s.artCaptionText}>CLOSER TO CAMPUS</Text>
          </View>
        </>
      ) : index === 1 ? (
        <View style={s.journey}>
          {(
            [
              ["receipt-long", "Your booking"],
              ["door-front", "Room inspection"],
              ["vpn-key", "Keys in hand"],
            ] as const
          ).map(([icon, label], i) => (
            <View key={label} style={[s.journeyRow, { marginLeft: i * 10 }]}>
              <View style={s.journeyIcon}>
                <MaterialIcons name={icon} size={22} color="#64412E" />
              </View>
              <Text style={s.journeyText}>{label}</Text>
              <MaterialIcons name="check-circle" size={18} color="#A8C2AE" />
            </View>
          ))}
        </View>
      ) : (
        <View style={s.people}>
          <View style={s.peopleRow}>
            {(["#E5C2A9", "#B5C7AF"] as const).map((color, i) => (
              <View
                key={color}
                style={[
                  s.person,
                  {
                    backgroundColor: color,
                    transform: [{ rotate: i ? "8deg" : "-8deg" }],
                  },
                ]}
              >
                <MaterialIcons
                  name="person"
                  size={66}
                  color={i ? "#38513F" : "#805039"}
                />
                <View style={s.personLine} />
              </View>
            ))}
          </View>
          <View style={s.bubble}>
            <MaterialIcons name="forum" size={19} color="#805039" />
            <Text style={s.bubbleText}>Hey, future roomie.</Text>
          </View>
        </View>
      )}
    </View>
  );
}

export default function OnboardingScreen() {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const list = useRef<FlatListInstance>(null);
  const reducedMotion = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  async function finish(explore: boolean) {
    if (busy) return;
    setBusy(true);
    await StorageService.setOnboardingCompleted(true).catch(() => {});
    dispatch(setOnboardingCompleted(true));
    router.replace(explore ? "/(tabs)" : "/(auth)/role-selection");
  }
  function select(next: number) {
    list.current?.scrollToIndex({ index: next, animated: !reducedMotion });
    setIndex(next);
    void Haptics.selectionAsync().catch(() => {});
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }}>
      <View style={s.top}>
        <Text style={[s.brand, { color: theme.text }]}>
          kampus<Text style={{ color: theme.accent }}>.</Text>
        </Text>
        <AuthLink
          label="Explore first"
          disabled={busy}
          onPress={() => void finish(true)}
        />
      </View>
      <FlatList
        ref={list}
        data={slides}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => item.kicker}
        extraData={width}
        getItemLayout={(_, i) => ({
          length: width,
          offset: width * i,
          index: i,
        })}
        onMomentumScrollEnd={(event) =>
          setIndex(Math.round(event.nativeEvent.contentOffset.x / width))
        }
        renderItem={({ item, index: i }) => (
          <ScrollView
            style={{ width }}
            contentContainerStyle={s.slide}
            showsVerticalScrollIndicator={false}
          >
            <WelcomeIllustration index={i} />
            <Text style={[s.kicker, { color: theme.accent }]}>
              {item.kicker}
            </Text>
            <Text
              accessibilityRole="header"
              style={[s.title, { color: theme.text }]}
            >
              {item.title}
            </Text>
            <Text style={[s.description, { color: theme.textSecondary }]}>
              {item.description}
            </Text>
            <View style={[s.detail, { borderTopColor: theme.border }]}>
              <View style={[s.dot, { backgroundColor: theme.accentBlue }]} />
              <Text style={[s.detailText, { color: theme.accentBlue }]}>
                {item.detail}
              </Text>
            </View>
          </ScrollView>
        )}
      />
      <View style={[s.bottom, { borderTopColor: theme.border }]}>
        <View style={s.progress}>
          {slides.map((slide, i) => (
            <Pressable
              key={slide.kicker}
              accessibilityRole="button"
              accessibilityLabel={`Welcome page ${i + 1} of 3`}
              accessibilityState={{ selected: i === index }}
              onPress={() => select(i)}
              style={s.progressHit}
            >
              <View
                style={{
                  height: 4,
                  width: i === index ? 28 : 12,
                  borderRadius: 2,
                  backgroundColor: i === index ? theme.accent : theme.border,
                }}
              />
            </Pressable>
          ))}
        </View>
        <AuthAction
          label={index === 2 ? "Find my place" : "Next"}
          loading={busy}
          onPress={() => (index === 2 ? void finish(false) : select(index + 1))}
        />
      </View>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  top: {
    paddingHorizontal: 24,
    paddingTop: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brand: { fontFamily: fonts.extraBold, fontSize: 25, letterSpacing: -1 },
  slide: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 24,
    maxWidth: 520,
    width: "100%",
    alignSelf: "center",
    gap: 14,
  },
  art: {
    height: 248,
    borderRadius: 32,
    backgroundColor: "#213B2D",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    gap: 8,
  },
  orbit: {
    position: "absolute",
    width: 220,
    height: 220,
    borderRadius: 120,
    borderWidth: 1,
    borderColor: "#45624D",
    right: -45,
    top: -60,
  },
  artCaption: { flexDirection: "row", alignItems: "center", gap: 6 },
  artCaptionText: {
    fontFamily: fonts.bold,
    fontSize: 8,
    letterSpacing: 1.6,
    color: "#E5C2A9",
  },
  journey: { gap: 10, width: "82%" },
  journeyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    backgroundColor: "#314D3E",
    borderRadius: 16,
  },
  journeyIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "#E5C2A9",
    alignItems: "center",
    justifyContent: "center",
  },
  journeyText: {
    flex: 1,
    fontFamily: fonts.semiBold,
    fontSize: 11,
    color: "#F5F0E6",
  },
  people: { alignItems: "center", gap: 18 },
  peopleRow: { flexDirection: "row", gap: 14 },
  person: {
    width: 89,
    height: 111,
    borderRadius: 25,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  personLine: {
    width: 38,
    height: 3,
    borderRadius: 2,
    backgroundColor: "#213B2D",
    opacity: 0.2,
  },
  bubble: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    padding: 14,
    borderRadius: 18,
    backgroundColor: "#F5F0E6",
    borderBottomLeftRadius: 4,
  },
  bubbleText: { fontFamily: fonts.bold, fontSize: 12, color: "#213B2D" },
  kicker: {
    fontFamily: fonts.bold,
    fontSize: 9,
    letterSpacing: 1.7,
    marginTop: 10,
  },
  title: {
    fontFamily: fonts.extraBold,
    fontSize: 31,
    lineHeight: 39,
    letterSpacing: -1,
  },
  description: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 22 },
  detail: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderTopWidth: 1,
    paddingTop: 18,
    marginTop: 4,
  },
  detailText: {
    flex: 1,
    fontFamily: fonts.semiBold,
    fontSize: 10,
    lineHeight: 17,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  bottom: {
    paddingHorizontal: 24,
    paddingBottom: 16,
    borderTopWidth: 1,
    maxWidth: 520,
    width: "100%",
    alignSelf: "center",
  },
  progress: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  progressHit: {
    minWidth: 44,
    minHeight: 38,
    alignItems: "center",
    justifyContent: "center",
  },
});
