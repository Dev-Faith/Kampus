/**
 * Onboarding Carousel - Value propositions introduction
 */

import { useTheme } from "@/contexts/ThemeContext";
import StorageService from "@/services/storage.service";
import { useAppDispatch } from "@/store/hooks";
import { setOnboardingCompleted } from "@/store/slices/authSlice";
import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useMemo, useRef, useState } from "react";
import {
  Dimensions,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

const { width } = Dimensions.get("window");

interface OnboardingSlide {
  id: string;
  icon: string;
  title: string;
  description: string;
  color: string;
}

const ONBOARDING_SLIDES: OnboardingSlide[] = [
  {
    id: "1",
    icon: "security",
    title: "Zero Scams",
    description:
      "All landlords are verified and properties are inspected for your safety",
    color: "#0052CC",
  },
  {
    id: "2",
    icon: "verified-user",
    title: "Escrow Protection",
    description:
      "Your money is held securely until you physically verify the property",
    color: "#D97706",
  },
  {
    id: "3",
    icon: "check-circle",
    title: "Verified Amenities",
    description:
      "Every listed amenity is verified and guaranteed by the platform",
    color: "#22C55E",
  },
];

const OnboardingScreen: React.FC = () => {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { theme } = useTheme();
  const [currentIndex, setCurrentIndex] = useState(0);
  const flatListRef = useRef<FlatList>(null);
  const dynamicStyles = useMemo(() => createDynamicStyles(theme), [theme]);

  const markOnboardingCompleted = async () => {
    try {
      await StorageService.setOnboardingCompleted(true);
    } catch (error) {
      // AsyncStorage may not be fully initialized yet - that's ok
      // We still update Redux so the state is correct in memory
      console.debug(
        "Storage unavailable during onboarding, continuing anyway",
        error,
      );
    }
    dispatch(setOnboardingCompleted(true));
  };

  const handleSkip = async () => {
    await markOnboardingCompleted();
    router.push("/(auth)/role-selection");
  };

  const handleNext = async () => {
    if (currentIndex < ONBOARDING_SLIDES.length - 1) {
      flatListRef.current?.scrollToIndex({
        index: currentIndex + 1,
        animated: true,
      });
    } else {
      await markOnboardingCompleted();
      router.push("/(auth)/role-selection");
    }
  };

  const handleScroll = (event: any) => {
    const index = Math.round(event.nativeEvent.contentOffset.x / width);
    setCurrentIndex(index);
  };

  const renderSlide = ({ item }: { item: OnboardingSlide }) => (
    <View style={[styles.slide, { width }]}>
      <MaterialIcons
        name={item.icon as any}
        size={80}
        color={item.color}
        style={styles.icon}
      />
      <Text style={[styles.title, dynamicStyles.title]}>{item.title}</Text>
      <Text style={[styles.description, dynamicStyles.description]}>
        {item.description}
      </Text>
    </View>
  );

  return (
    <View style={[styles.container, dynamicStyles.container]}>
      <FlatList
        ref={flatListRef}
        data={ONBOARDING_SLIDES}
        renderItem={renderSlide}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        scrollEventThrottle={16}
        onScroll={handleScroll}
        showsHorizontalScrollIndicator={false}
      />

      <View style={styles.bottomContainer}>
        <View style={styles.dotsContainer}>
          {ONBOARDING_SLIDES.map((_, index) => (
            <View
              key={index}
              style={[
                styles.dot,
                {
                  backgroundColor:
                    index === currentIndex ? theme.button : theme.border,
                },
              ]}
            />
          ))}
        </View>

        <View style={styles.buttonContainer}>
          <TouchableOpacity
            onPress={handleSkip}
            style={[styles.skipButton, dynamicStyles.skipButton]}
          >
            <Text style={[styles.skipButtonText, dynamicStyles.skipButtonText]}>
              Skip
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleNext}
            style={[styles.nextButton, dynamicStyles.nextButton]}
          >
            <Text style={[styles.nextButtonText, dynamicStyles.nextButtonText]}>
              {currentIndex === ONBOARDING_SLIDES.length - 1
                ? "Get Started"
                : "Next"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  slide: {
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 30,
  },
  icon: {
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontFamily: "Atkinson-Bold",
    marginBottom: 12,
    textAlign: "center",
  },
  description: {
    fontSize: 16,
    textAlign: "center",
    lineHeight: 24,
    fontFamily: "Atkinson-Regular",
  },
  bottomContainer: {
    paddingBottom: 40,
    paddingHorizontal: 20,
  },
  dotsContainer: {
    flexDirection: "row",
    justifyContent: "center",
    marginBottom: 32,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginHorizontal: 4,
  },
  buttonContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  skipButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  skipButtonText: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
  },
  nextButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  nextButtonText: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
  },
});

const createDynamicStyles = (theme: any) =>
  StyleSheet.create({
    container: {
      backgroundColor: theme.background,
    },
    title: {
      color: theme.text,
    },
    description: {
      color: theme.textSecondary,
    },
    skipButton: {
      borderColor: theme.button,
      backgroundColor: theme.surface,
    },
    skipButtonText: {
      color: theme.button,
    },
    nextButton: {
      backgroundColor: theme.button,
    },
    nextButtonText: {
      color: theme.buttonText,
    },
  });

export default OnboardingScreen;
