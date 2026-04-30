import { Ionicons } from "@expo/vector-icons";
import React from "react";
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
  return (
    <View style={styles.container}>
      <View style={styles.leftItems}>
        <Ionicons name="search" size={18} color="gray" />
        <TextInput
          style={styles.input}
          onChangeText={(text) => onSearch(text)}
          placeholder="Search lodges..."
          placeholderTextColor="#999"
          value={searchQuery}
        />
      </View>
      <Pressable onPress={onOpenFilters} hitSlop={8}>
        <Ionicons name="options" size={18} color="gray" />
      </Pressable>
    </View>
  );
};

export default SearchBar;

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
