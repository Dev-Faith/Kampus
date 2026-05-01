import { useTheme } from "@/contexts/ThemeContext";
import { Ionicons } from "@expo/vector-icons";
import React, { useMemo } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";

const SearchBar = ({
  onSearch,
  searchQuery,
  onOpenFilters,
}: {
  searchQuery: string;
  onSearch: (text: string) => void;
  onOpenFilters?: () => void;
}) => {
  const { theme } = useTheme();
  const dynamicStyles = useMemo(() => createDynamicStyles(theme), [theme]);

  return (
    <View style={[styles.container, dynamicStyles.container]}>
      <View style={styles.leftItems}>
        <Ionicons name="search" size={18} color={theme.textSecondary} />
        <TextInput
          style={[styles.input, dynamicStyles.input]}
          onChangeText={(text) => onSearch(text)}
          placeholder="Search lodges..."
          placeholderTextColor={theme.inputPlaceholder}
          value={searchQuery}
        />
      </View>
      <Pressable onPress={onOpenFilters} hitSlop={8}>
        <Ionicons name="options" size={18} color={theme.textSecondary} />
      </Pressable>
    </View>
  );
};

export default SearchBar;

const createDynamicStyles = (theme: any) =>
  StyleSheet.create({
    container: {
      backgroundColor: theme.surfaceVariant,
    },
    input: {
      color: theme.text,
    },
  });

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#E8E8E8",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 25,
    height: 42,
  },
  leftItems: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 16,
    fontFamily: "Atkinson-Regular",
    color: "#333",
    height: "100%",
  },
});
