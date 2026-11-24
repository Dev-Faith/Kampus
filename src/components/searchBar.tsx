import { radius, shadows, typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

export interface SearchBarProps {
  searchQuery: string;
  onSearch: (text: string) => void;
  onOpenFilters?: () => void;
  placeholder?: string;
  activeFilterCount?: number;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  searchQuery,
  onSearch,
  onOpenFilters,
  placeholder = "Search lodges or areas...",
  activeFilterCount = 0,
}) => {
  const { theme } = useTheme();

  return (
    <View
      style={[
        styles.container,
        shadows.subtle,
        {
          backgroundColor: theme.surface,
          borderColor: theme.cardBorder,
        },
      ]}
    >
      <View style={styles.leftItems}>
        <Ionicons name="search" size={20} color={theme.accentCoral} />
        <TextInput
          style={[
            styles.input,
            {
              color: theme.text,
              fontFamily: typography.fonts.regular,
            },
          ]}
          onChangeText={onSearch}
          accessibilityLabel="Search homes"
          placeholder={placeholder}
          placeholderTextColor={theme.inputPlaceholder}
          value={searchQuery}
          returnKeyType="search"
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity
            onPress={() => onSearch("")}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            hitSlop={8}
            style={styles.clearButton}
          >
            <Ionicons
              name="close-circle"
              size={18}
              color={theme.textTertiary}
            />
          </TouchableOpacity>
        )}
      </View>

      {onOpenFilters && (
        <Pressable
          onPress={onOpenFilters}
          accessibilityRole="button"
          accessibilityLabel={
            activeFilterCount
              ? `Filters, ${activeFilterCount} active`
              : "Open filters"
          }
          hitSlop={8}
          style={[
            styles.filterButton,
            {
              backgroundColor:
                activeFilterCount > 0 ? theme.accentCoral : theme.primary,
            },
          ]}
        >
          <Ionicons
            name="options-outline"
            size={18}
            color={activeFilterCount > 0 ? theme.textOn : theme.buttonText}
          />
          {activeFilterCount > 0 && (
            <View style={styles.filterCount}>
              <Text style={styles.filterCountText}>{activeFilterCount}</Text>
            </View>
          )}
        </Pressable>
      )}
    </View>
  );
};

export default SearchBar;

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 18,
    minHeight: 58,
    borderWidth: 1,
  },
  leftItems: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 14,
    height: "100%",
    paddingVertical: 8,
  },
  clearButton: {
    padding: 4,
  },
  filterButton: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
  filterCount: {
    position: "absolute",
    right: -3,
    top: -3,
    backgroundColor: "#201B17",
    borderRadius: 9,
    minWidth: 17,
    height: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  filterCountText: {
    color: "#FFFFFF",
    fontSize: 9,
    fontFamily: typography.fonts.bold,
  },
});
