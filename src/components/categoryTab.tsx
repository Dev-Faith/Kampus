import { typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { ACCOMMODATION_CATEGORIES, shortUnitCategory } from "@/utils/constants";
import { MaterialIcons } from "@expo/vector-icons";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { MotionPressable } from "./ui/MotionPressable";

const icons: Record<string, keyof typeof MaterialIcons.glyphMap> = {
  all: "grid-view",
  single_room_shared: "meeting-room",
  self_contained: "home",
  one_bedroom_flat: "weekend",
  two_bedroom_flat: "apartment",
};
export function CategoryTab({
  selectedCategory = "all",
  onCategoryChange,
}: {
  selectedCategory?: string;
  onCategoryChange?: (category: string) => void;
}) {
  const { theme } = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      {ACCOMMODATION_CATEGORIES.map((category) => {
        const selected = selectedCategory.toLowerCase() === category.id;
        return (
          <MotionPressable
            key={category.id}
            accessibilityRole="button"
            accessibilityLabel={`Filter by ${shortUnitCategory(category.id)}`}
            accessibilityState={{ selected }}
            aria-selected={selected}
            onPress={() => onCategoryChange?.(category.id)}
            style={styles.item}
          >
            <View
              style={[
                styles.icon,
                {
                  backgroundColor: selected
                    ? theme.primary
                    : theme.surfaceVariant,
                  borderColor: selected ? theme.primary : theme.border,
                },
              ]}
            >
              <MaterialIcons
                name={icons[category.id]}
                size={23}
                color={selected ? theme.buttonText : theme.textSecondary}
              />
            </View>
            <Text
              style={[
                styles.label,
                { color: selected ? theme.text : theme.textSecondary },
              ]}
            >
              {shortUnitCategory(category.id)}
            </Text>
            <View
              style={[
                styles.indicator,
                {
                  backgroundColor: selected ? theme.accentCoral : "transparent",
                },
              ]}
            />
          </MotionPressable>
        );
      })}
    </ScrollView>
  );
}
export default CategoryTab;
const styles = StyleSheet.create({
  row: { gap: 20, paddingHorizontal: 22, paddingTop: 4, paddingBottom: 0 },
  item: { alignItems: "center", gap: 9, minWidth: 66 },
  icon: {
    width: 48,
    height: 48,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  label: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 11,
    lineHeight: 17,
  },
  indicator: { height: 3, width: 20, borderRadius: 2, marginTop: 2 },
});
