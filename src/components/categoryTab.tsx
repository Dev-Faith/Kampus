import { useTheme } from "@/contexts/ThemeContext";
import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

interface CategoryTabProps {
  onCategoryChange?: (category: string) => void;
}

const CategoryTab = ({ onCategoryChange }: CategoryTabProps) => {
  const [activeCategory, setActiveCategory] = useState("All");
  const { theme } = useTheme();
  const dynamicStyles = useMemo(() => createDynamicStyles(theme), [theme]);

  const categories = [
    { id: "1", name: "All" },
    { id: "2", name: "Lodges" },
    { id: "3", name: "Rooms" },
    { id: "4", name: "Apartments" },
    { id: "5", name: "Hostels" },
    { id: "6", name: "Premium" },
    { id: "7", name: "Flats" },
  ];

  const handleCategoryPress = (categoryName: string) => {
    setActiveCategory(categoryName);
    if (onCategoryChange) {
      onCategoryChange(categoryName);
    }
  };

  const handleSort = () => {
    // TODO: Open sort modal/menu
    console.log("Open sort options");
  };

  return (
    <View style={styles.categoryContainer}>
      {/* Sort Button */}
      <TouchableOpacity
        style={[styles.sortButton, dynamicStyles.sortButton]}
        onPress={handleSort}
        activeOpacity={0.7}
      >
        <Ionicons name="swap-vertical" size={16} color={theme.text} />
        <Text style={[styles.sortText, dynamicStyles.sortText]}>Sort</Text>
        <View
          style={{
            height: 16,
            width: 1,
            backgroundColor: theme.text,
            marginLeft: 4,
          }}
        ></View>
      </TouchableOpacity>

      {/* Categories */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.ScrollViewStyle}
      >
        {categories.map((cat) => (
          <Pressable
            style={[
              styles.pill,
              dynamicStyles.pill,
              activeCategory === cat.name && styles.activePill,
              activeCategory === cat.name && dynamicStyles.activePill,
            ]}
            key={cat.id}
            onPress={() => handleCategoryPress(cat.name)}
          >
            <Text
              style={[
                styles.pillText,
                dynamicStyles.pillText,
                activeCategory === cat.name && styles.activePillText,
                activeCategory === cat.name && dynamicStyles.activePillText,
              ]}
            >
              {cat.name}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
};

export default CategoryTab;

const createDynamicStyles = (theme: any) =>
  StyleSheet.create({
    sortButton: {
      backgroundColor: theme.background,
      borderColor: theme.sortButtonBorder,
    },
    sortText: {
      color: theme.text,
    },
    pill: {
      // backgroundColor: theme.surface,
      borderColor: theme.border,
    },
    pillText: {
      color: theme.textSecondary,
    },
    activePill: {
      // backgroundColor: theme.button,
      borderColor: theme.button,
    },
    activePillText: {
      color: theme.text,
    },
  });

const styles = StyleSheet.create({
  categoryContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sortButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: "#fff",
    // borderWidth: 1,
    // borderColor: "#C8E6C9",
    minWidth: 50,
    justifyContent: "center",
  },
  sortText: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
    color: "#black",
  },
  ScrollViewStyle: {
    flexDirection: "row",
    gap: 8,
    paddingRight: 0,
  },
  pill: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    // borderRadius: 20,
    // backgroundColor: "transparent",
  },
  pillText: {
    fontSize: 14,
    color: "#999",
    fontFamily: "Atkinson-Regular",
  },
  activePill: {
    // backgroundColor: "#F0F8F4",
    borderBottomWidth: 1,
    borderColor: "black",
  },
  activePillText: {
    color: "black",
    fontFamily: "Atkinson-Bold",
  },
});
