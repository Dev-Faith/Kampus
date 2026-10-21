import { radius, shadows, typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { MaterialIcons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

interface CategoryTabProps {
  onCategoryChange?: (category: string) => void;
  selectedCategory?: string;
}

const CATEGORIES: { id: string; name: string; icon: keyof typeof MaterialIcons.glyphMap }[] = [
  { id: "1", name: "All", icon: "dashboard" },
  { id: "2", name: "Lodges", icon: "home" },
  { id: "3", name: "Rooms", icon: "meeting-room" },
  { id: "4", name: "Apartments", icon: "apartment" },
  { id: "5", name: "Hostels", icon: "hotel" },
  { id: "6", name: "Premium", icon: "workspace-premium" },
  { id: "7", name: "Flats", icon: "domain" },
];

export const CategoryTab: React.FC<CategoryTabProps> = ({
  onCategoryChange,
  selectedCategory,
}) => {
  const [activeCategory, setActiveCategory] = useState("All");
  const { theme, isDark } = useTheme();

  const current = selectedCategory || activeCategory;

  const handleCategoryPress = (categoryName: string) => {
    setActiveCategory(categoryName);
    onCategoryChange?.(categoryName);
  };

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {CATEGORIES.map((cat) => {
          const isActive = current.toLowerCase() === cat.name.toLowerCase();

          return (
            <Pressable
              key={cat.id}
              style={[
                styles.pill,
                isActive ? shadows.subtle : shadows.none,
                {
                  backgroundColor: isActive
                    ? theme.primary
                    : isDark
                      ? "#151F1B"
                      : "#FFFFFF",
                  borderColor: isActive
                    ? theme.primary
                    : theme.cardBorder,
                },
              ]}
              onPress={() => handleCategoryPress(cat.name)}
            >
              <MaterialIcons
                name={cat.icon}
                size={16}
                color={
                  isActive
                    ? theme.buttonText
                    : cat.name === "Premium"
                      ? theme.accent
                      : theme.textSecondary
                }
              />
              <Text
                style={[
                  styles.pillText,
                  {
                    color: isActive ? theme.buttonText : theme.text,
                    fontFamily: isActive
                      ? typography.fonts.bold
                      : typography.fonts.medium,
                  },
                ]}
              >
                {cat.name}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
};

export default CategoryTab;

const styles = StyleSheet.create({
  container: {
    paddingVertical: 0,
  },
  scrollContent: {
    flexDirection: "row",
    gap: 8,
    paddingVertical: 2,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  pillText: {
    fontSize: 13,
    letterSpacing: 0.1,
  },
});
