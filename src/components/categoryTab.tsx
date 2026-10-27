import { radius, shadows, typography } from "@/constants/theme";
import { ACCOMMODATION_CATEGORIES } from "@/utils/constants";
import { useTheme } from "@/contexts/ThemeContext";
import { MotionPressable } from "@/components/ui/MotionPressable";
import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

interface CategoryTabProps {
  onCategoryChange?: (category: string) => void;
  selectedCategory?: string;
}

export const CategoryTab: React.FC<CategoryTabProps> = ({
  onCategoryChange,
  selectedCategory,
}) => {
  const [activeCategory, setActiveCategory] = useState("all");
  const { theme, isDark } = useTheme();

  const current = (selectedCategory || activeCategory).toLowerCase();

  const handleCategoryPress = (categoryId: string) => {
    setActiveCategory(categoryId);
    onCategoryChange?.(categoryId);
  };

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {ACCOMMODATION_CATEGORIES.map((cat) => {
          const isActive = current === cat.id;

          return (
            <MotionPressable
              key={cat.id}
              scaleTo={0.95}
              style={[
                styles.pill,
                isActive ? shadows.subtle : shadows.none,
                {
                  backgroundColor: isActive
                    ? theme.primary
                    : isDark
                      ? theme.surface
                      : "#FFFFFF",
                  borderColor: isActive ? theme.primary : theme.cardBorder,
                },
              ]}
              onPress={() => handleCategoryPress(cat.id)}
            >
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
            </MotionPressable>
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
                  letterSpacing: 0,
  },
});
