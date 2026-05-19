import { useGetLodgesQuery } from "@/api/lodges.api";
import CategoryTab from "@/components/categoryTab";
import LodgeListing from "@/components/lodgeListing";
import SearchBar from "@/components/searchBar";
import TopBar from "@/components/topBar";
import { useTheme } from "@/contexts/ThemeContext";
import useDebounce from "@/hooks/useDebounce";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  resetFilters,
  setCategory,
  setPriceRange,
} from "@/store/slices/filtersSlice";
import { Lodge } from "@/types/lodge.types";
import { MaterialIcons } from "@expo/vector-icons";
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetTextInput,
} from "@gorhom/bottom-sheet";
import { skipToken } from "@reduxjs/toolkit/query";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function Index() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { theme } = useTheme();
  const isSessionRestored = useAppSelector(
    (state) => state.auth.isSessionRestored,
  );
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const biometricUnlocked = useAppSelector(
    (state) => state.auth.biometricUnlocked,
  );
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const user = useAppSelector((state) => state.auth.user);
  const userRole = useAppSelector((state) => state.auth.userRole);
  const profileCompleted = useAppSelector(
    (state) => state.auth.profileCompleted,
  );
  const isCompleteStudentProfile = Boolean(
    user &&
    (user as any).fullName &&
    (user as any).matricNumber &&
    (user as any).department,
  );
  const canViewStudentDashboard =
    isSessionRestored &&
    isAuthenticated &&
    biometricUnlocked &&
    !!accessToken &&
    !!user &&
    userRole === "student" &&
    profileCompleted;
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 500);
  const [refreshing, setRefreshing] = useState(false);
  const [draftPriceMin, setDraftPriceMin] = useState("");
  const [draftPriceMax, setDraftPriceMax] = useState("");
  const [sortBy, setSortBy] = useState<
    "price-asc" | "price-desc" | "newest" | "popularity"
  >("popularity");
  const filterSheetRef = useRef<BottomSheetModal>(null);
  const sortSheetRef = useRef<BottomSheetModal>(null);
  const snapPoints = useMemo(() => ["55%", "88%"], []);
  const sortSnapPoints = useMemo(() => ["35%"], []);
  const dynamicStyles = useMemo(() => createDynamicStyles(theme), [theme]);

  // Get filters from Redux
  const { category, priceMin, priceMax } = useAppSelector(
    (state) => state.filters,
  );

  // Fetch lodges from RTK Query
  const {
    data: lodgesData,
    isLoading,
    error,
    refetch,
  } = useGetLodgesQuery(
    canViewStudentDashboard
      ? {
          page: 1,
          pageSize: 20,
          filters: {
            search: debouncedSearchQuery || undefined,
            category:
              category && category.toLowerCase() !== "all"
                ? category
                : undefined,
            minPrice: priceMin,
            maxPrice: priceMax,
            sortBy:
              sortBy === "price-asc"
                ? "price_asc"
                : sortBy === "price-desc"
                  ? "price_desc"
                  : sortBy === "newest"
                    ? "new"
                    : "rating",
          },
        }
      : skipToken,
  );

  const [filteredLodges, setFilteredLodges] = useState<Lodge[]>([]);

  // Keep a small client-side sort pass for deterministic ordering,
  // but let the backend handle search and filtering.
  useEffect(() => {
    if (lodgesData?.items) {
      let filtered = [...lodgesData.items];

      // Apply sorting
      switch (sortBy) {
        case "price-asc":
          filtered.sort((a, b) => a.rent - b.rent);
          break;
        case "price-desc":
          filtered.sort((a, b) => b.rent - a.rent);
          break;
        case "newest":
          filtered.sort(
            (a, b) =>
              new Date(b.createdAt ?? 0).getTime() -
              new Date(a.createdAt ?? 0).getTime(),
          );
          break;
        case "popularity":
        default:
          // Sort by landlord rating, highest first
          filtered.sort(
            (a, b) => (b.landlord?.rating ?? 0) - (a.landlord?.rating ?? 0),
          );
          break;
      }

      setFilteredLodges(filtered);
    }
  }, [lodgesData, debouncedSearchQuery, category, priceMin, priceMax, sortBy]);

  const handleSearch = (text: string) => {
    setSearchQuery(text);
  };

  const handleCategoryChange = (selectedCategory: string) => {
    dispatch(setCategory(selectedCategory));
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (!isSessionRestored) {
      return;
    }

    if (!isAuthenticated || !accessToken || !user) {
      router.replace("/(auth)/splash");
      return;
    }

    if (userRole === "landlord") {
      router.replace("/(landlord)/dashboard");
      return;
    }

    if (!biometricUnlocked) {
      router.replace("/(auth)/splash");
      return;
    }

    // Only enforce profile setup when the explicit `profileCompleted` flag is false.
    if (!profileCompleted) {
      router.replace("/(auth)/profile-setup");
    }
  }, [
    accessToken,
    biometricUnlocked,
    isAuthenticated,
    isCompleteStudentProfile,
    isSessionRestored,
    profileCompleted,
    router,
    user,
    userRole,
  ]);

  if (!canViewStudentDashboard) {
    return null;
  }

  const handleLodgePress = (lodge: Lodge) => {
    // Navigate to property detail screen
    router.push(`/property-detail/${lodge.id}`);
  };

  const handleOpenFilters = () => {
    setDraftPriceMin(String(priceMin ?? 0));
    setDraftPriceMax(String(priceMax ?? 1000000));
    filterSheetRef.current?.present();
  };

  const handleApplyFilters = () => {
    const min = Number(draftPriceMin);
    const max = Number(draftPriceMax);

    dispatch(
      setPriceRange({
        min: Number.isFinite(min) && min >= 0 ? min : 0,
        max: Number.isFinite(max) && max > 0 ? max : 1000000,
      }),
    );

    filterSheetRef.current?.dismiss();
  };

  const handleResetFilters = () => {
    dispatch(resetFilters());
    setSearchQuery("");
    setDraftPriceMin("0");
    setDraftPriceMax("1000000");
    filterSheetRef.current?.dismiss();
  };

  const handleOpenSort = () => {
    sortSheetRef.current?.present();
  };

  const handleSortChange = (
    sortOption: "price-asc" | "price-desc" | "newest" | "popularity",
  ) => {
    setSortBy(sortOption);
    sortSheetRef.current?.dismiss();
  };

  const renderBackdrop = useCallback(
    (props: any) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        pressBehavior="close"
      />
    ),
    [],
  );

  const handleOpenMap = () => {
    // TODO: Navigate to map view
    console.log("Open map view");
  };

  // Empty state
  const renderEmptyState = () => {
    if (isLoading) {
      return (
        <View style={styles.centeredContainer}>
          <ActivityIndicator size="large" color="#1D1D1D" />
          <Text style={styles.loadingText}>Loading lodges...</Text>
        </View>
      );
    }

    if (error) {
      return (
        <View style={styles.centeredContainer}>
          <Text style={styles.errorText}>Failed to load lodges</Text>
          <Text style={styles.errorSubtext}>Please try again</Text>
        </View>
      );
    }

    if (filteredLodges.length === 0) {
      return (
        <View style={styles.centeredContainer}>
          <Text style={styles.emptyText}>No lodges found</Text>
          <Text style={styles.emptySubtext}>Try adjusting your search</Text>
        </View>
      );
    }

    return null;
  };

  const renderDashboardHeader = () => (
    <View style={styles.headerContainer}>
      {/* Top Bar */}
      <View style={styles.topBarSection}>
        <TopBar />
      </View>

      {/* Dashboard Hero Section */}
      {/* <View style={styles.heroSection}>
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{lodgesData?.total || 0}</Text>
            <Text style={styles.statLabel}>Available</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>
              {lodgesData?.items?.filter((l) => l.landlord?.isVerified)
                .length || 0}
            </Text>
            <Text style={styles.statLabel}>Verified</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>
              ₦
              {Math.min(
                ...(lodgesData?.items?.map((l) => l.rent) || [100000]),
              ).toLocaleString()}
            </Text>
            <Text style={styles.statLabel}>Min Price</Text>
          </View>
        </View>
      </View> */}

      {/* Quick Actions */}
      {/* <View style={styles.quickActionsContainer}>
        <TouchableOpacity
          style={styles.quickActionButton}
          onPress={handleOpenFilters}
          activeOpacity={0.7}
        >
          <MaterialIcons name="filter-list" size={18} color="#1D1D1D" />
          <Text style={styles.quickActionText}>Filters</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.quickActionButton}
          onPress={handleOpenMap}
          activeOpacity={0.7}
        >
          <MaterialIcons name="map" size={18} color="#1D1D1D" />
          <Text style={styles.quickActionText}>Map</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.quickActionButton} activeOpacity={0.7}>
          <MaterialIcons name="favorite" size={18} color="#1D1D1D" />
          <Text style={styles.quickActionText}>Saved</Text>
        </TouchableOpacity>
      </View> */}

      {/* Search Bar */}
      <SearchBar
        onSearch={handleSearch}
        searchQuery={searchQuery}
        onOpenFilters={handleOpenFilters}
      />

      {/* Category Tab */}
      <CategoryTab onCategoryChange={handleCategoryChange} />

      {/* Browse Section with Sort */}
      <View style={styles.browseSectionHeader}>
        <View style={styles.browseSection}>
          <Text style={[styles.browseTitle, dynamicStyles.textColor]}>
            Browse Lodges
          </Text>
          <Text style={styles.browseSubtitle}>
            {filteredLodges.length} result
            {filteredLodges.length !== 1 ? "s" : ""}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.sortButton}
          onPress={handleOpenSort}
          activeOpacity={0.7}
        >
          <MaterialIcons name="sort" size={20} color="#1D1D1D" />
        </TouchableOpacity>
      </View>
    </View>
  );

  const emptyStateNode = renderEmptyState();

  return (
    <SafeAreaView
      style={[styles.container, dynamicStyles.container]}
      edges={["top"]}
    >
      <View style={styles.pageContent}>
        {renderDashboardHeader()}

        {emptyStateNode ? (
          emptyStateNode
        ) : (
          <LodgeListing
            lodges={filteredLodges}
            onLodgePress={handleLodgePress}
            refreshing={refreshing}
            onRefresh={handleRefresh}
          />
        )}
      </View>

      <BottomSheetModal
        ref={filterSheetRef}
        index={0}
        snapPoints={snapPoints}
        enablePanDownToClose
        keyboardBehavior="extend"
        keyboardBlurBehavior="restore"
        android_keyboardInputMode="adjustResize"
        backdropComponent={renderBackdrop}
        handleIndicatorStyle={dynamicStyles.sheetHandle}
        backgroundStyle={dynamicStyles.sheetBackground}
      >
        <BottomSheetScrollView
          style={[styles.sheetContent, dynamicStyles.sheetContent]}
          contentContainerStyle={styles.sheetScrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.modalHeader}>
            <Text style={[styles.modalTitle, dynamicStyles.modalTitle]}>
              Filters
            </Text>
            <TouchableOpacity
              onPress={() => filterSheetRef.current?.dismiss()}
              activeOpacity={0.7}
            >
              <MaterialIcons name="close" size={22} color={theme.text} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.modalLabel, dynamicStyles.modalLabel]}>
            Min Price (NGN)
          </Text>
          <BottomSheetTextInput
            value={draftPriceMin}
            onChangeText={setDraftPriceMin}
            keyboardType="numeric"
            placeholder="0"
            placeholderTextColor={theme.inputPlaceholder}
            style={[styles.modalInput, dynamicStyles.modalInput]}
          />

          <Text style={[styles.modalLabel, dynamicStyles.modalLabel]}>
            Max Price (NGN)
          </Text>
          <BottomSheetTextInput
            value={draftPriceMax}
            onChangeText={setDraftPriceMax}
            keyboardType="numeric"
            placeholder="1000000"
            placeholderTextColor={theme.inputPlaceholder}
            style={[styles.modalInput, dynamicStyles.modalInput]}
          />

          <View style={styles.modalActions}>
            <TouchableOpacity
              style={[styles.resetButton, dynamicStyles.resetButton]}
              onPress={handleResetFilters}
              activeOpacity={0.8}
            >
              <Text
                style={[styles.resetButtonText, dynamicStyles.resetButtonText]}
              >
                Reset
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.applyButton, dynamicStyles.applyButton]}
              onPress={handleApplyFilters}
              activeOpacity={0.8}
            >
              <Text
                style={[styles.applyButtonText, dynamicStyles.applyButtonText]}
              >
                Apply
              </Text>
            </TouchableOpacity>
          </View>
        </BottomSheetScrollView>
      </BottomSheetModal>

      <BottomSheetModal
        ref={sortSheetRef}
        index={0}
        snapPoints={sortSnapPoints}
        enablePanDownToClose
        backdropComponent={renderBackdrop}
        handleIndicatorStyle={dynamicStyles.sheetHandle}
        backgroundStyle={dynamicStyles.sheetBackground}
      >
        <BottomSheetScrollView
          style={[styles.sheetContent, dynamicStyles.sheetContent]}
          contentContainerStyle={styles.sortSheetContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.sortModalHeader}>
            <Text style={[styles.sortModalTitle, dynamicStyles.sortModalTitle]}>
              Sort By
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.sortOption,
              dynamicStyles.sortOption,
              sortBy === "popularity" && styles.sortOptionSelected,
              sortBy === "popularity" && dynamicStyles.sortOptionSelected,
            ]}
            onPress={() => handleSortChange("popularity")}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.sortOptionText,
                dynamicStyles.sortOptionText,
                sortBy === "popularity" && styles.sortOptionTextSelected,
                sortBy === "popularity" && dynamicStyles.sortOptionTextSelected,
              ]}
            >
              Most Popular
            </Text>
            {sortBy === "popularity" && (
              <MaterialIcons name="check" size={20} color={theme.text} />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.sortOption,
              dynamicStyles.sortOption,
              sortBy === "newest" && styles.sortOptionSelected,
              sortBy === "newest" && dynamicStyles.sortOptionSelected,
            ]}
            onPress={() => handleSortChange("newest")}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.sortOptionText,
                dynamicStyles.sortOptionText,
                sortBy === "newest" && styles.sortOptionTextSelected,
                sortBy === "newest" && dynamicStyles.sortOptionTextSelected,
              ]}
            >
              Newest
            </Text>
            {sortBy === "newest" && (
              <MaterialIcons name="check" size={20} color={theme.text} />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.sortOption,
              dynamicStyles.sortOption,
              sortBy === "price-asc" && styles.sortOptionSelected,
              sortBy === "price-asc" && dynamicStyles.sortOptionSelected,
            ]}
            onPress={() => handleSortChange("price-asc")}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.sortOptionText,
                dynamicStyles.sortOptionText,
                sortBy === "price-asc" && styles.sortOptionTextSelected,
                sortBy === "price-asc" && dynamicStyles.sortOptionTextSelected,
              ]}
            >
              Price: Low to High
            </Text>
            {sortBy === "price-asc" && (
              <MaterialIcons name="check" size={20} color={theme.text} />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.sortOption,
              dynamicStyles.sortOption,
              sortBy === "price-desc" && styles.sortOptionSelected,
              sortBy === "price-desc" && dynamicStyles.sortOptionSelected,
            ]}
            onPress={() => handleSortChange("price-desc")}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.sortOptionText,
                dynamicStyles.sortOptionText,
                sortBy === "price-desc" && styles.sortOptionTextSelected,
                sortBy === "price-desc" && dynamicStyles.sortOptionTextSelected,
              ]}
            >
              Price: High to Low
            </Text>
            {sortBy === "price-desc" && (
              <MaterialIcons name="check" size={20} color={theme.text} />
            )}
          </TouchableOpacity>
        </BottomSheetScrollView>
      </BottomSheetModal>
    </SafeAreaView>
  );
}

const createDynamicStyles = (theme: any) =>
  StyleSheet.create({
    container: {
      backgroundColor: theme.background,
    },
    sheetHandle: {
      backgroundColor: theme.sheetHandle,
    },
    sheetBackground: {
      backgroundColor: theme.sheetBackground,
    },
    sheetContent: {
      backgroundColor: theme.sheetBackground,
    },
    modalTitle: {
      color: theme.text,
    },
    modalLabel: {
      color: theme.text,
    },
    modalInput: {
      backgroundColor: theme.input,
      borderColor: theme.inputBorder,
      color: theme.text,
    },
    resetButton: {
      borderColor: theme.button,
      backgroundColor: theme.surface,
    },
    resetButtonText: {
      color: theme.button,
    },
    applyButton: {
      backgroundColor: theme.button,
    },
    applyButtonText: {
      color: theme.buttonText,
    },
    sortModalTitle: {
      color: theme.text,
    },
    sortOption: {
      backgroundColor: theme.listItem,
      borderColor: theme.border,
    },
    sortOptionSelected: {
      borderColor: theme.button,
      backgroundColor: theme.surfaceVariant,
    },
    sortOptionText: {
      color: theme.textSecondary,
    },
    sortOptionTextSelected: {
      color: theme.button,
    },
    textColor: {
      color: theme.text,
    },
  });

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: "#FFF",
  },
  headerContainer: {
    gap: 24,
  },
  topBarSection: {
    marginBottom: 4,
  },
  heroSection: {
    // backgroundColor: "#F5F5F5",
    borderRadius: 12,
    padding: 12,
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
  },
  statCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 8,
    padding: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E8E8E8",
  },
  statValue: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 12,
    fontFamily: "Atkinson-Regular",
    color: "#666",
    textAlign: "center",
  },
  quickActionsContainer: {
    flexDirection: "row",
    gap: 8,
  },
  quickActionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1D1D1D",
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderColor: "#1D1D1D",
    gap: 4,
  },
  quickActionText: {
    fontSize: 10,
    fontFamily: "Atkinson-Bold",
    color: "#FFFFFF",
  },
  browseSection: {
    marginTop: 16,
    marginBottom: 8,
    flex: 1,
  },
  browseSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 16,
    marginBottom: 8,
  },
  browseTitle: {
    fontSize: 18,
    fontFamily: "Atkinson-Bold",
    color: "#1B1B1B",
    marginBottom: 2,
  },
  browseSubtitle: {
    fontSize: 12,
    fontFamily: "Atkinson-Regular",
    color: "#888",
  },
  sortButton: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: "#F3F3F3",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  centeredContainer: {
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 80,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: "#666",
    fontFamily: "Atkinson-Regular",
  },
  errorText: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
    color: "#D32F2F",
    marginBottom: 4,
  },
  errorSubtext: {
    fontSize: 12,
    color: "#999",
    fontFamily: "Atkinson-Regular",
  },
  emptyText: {
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
    color: "#333",
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 12,
    color: "#999",
    fontFamily: "Atkinson-Regular",
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  listContent: {
    paddingBottom: 80,
    gap: 20,
  },
  pageContent: {
    flex: 1,
  },
  sheetBackground: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  sheetContent: {
    paddingHorizontal: 20,
    paddingTop: 6,
  },
  sheetScrollContent: {
    paddingBottom: 28,
  },
  sheetHandle: {
    width: 44,
    height: 5,
    borderRadius: 999,
    backgroundColor: "#D6D6D6",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 20,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
  },
  modalLabel: {
    fontSize: 13,
    fontFamily: "Atkinson-Regular",
    color: "#666",
    marginBottom: 6,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    fontFamily: "Atkinson-Regular",
    color: "#1D1D1D",
    marginBottom: 12,
  },
  modalActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 6,
  },
  resetButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#1D1D1D",
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  resetButtonText: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
  },
  applyButton: {
    flex: 1,
    backgroundColor: "#1D1D1D",
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  applyButtonText: {
    fontSize: 14,
    fontFamily: "Atkinson-Bold",
    color: "#fff",
  },
  sortSheetContent: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  sortModalHeader: {
    marginBottom: 16,
  },
  sortModalTitle: {
    fontSize: 18,
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
  },
  sortOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: "#F9F9F9",
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  sortOptionSelected: {
    backgroundColor: "#F0F0F0",
    borderColor: "#1D1D1D",
  },
  sortOptionText: {
    fontSize: 14,
    fontFamily: "Atkinson-Regular",
    color: "#555",
  },
  sortOptionTextSelected: {
    fontFamily: "Atkinson-Bold",
    color: "#1D1D1D",
  },
});
