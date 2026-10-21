import { useGetLodgesQuery } from "@/api/lodges.api";
import CategoryTab from "@/components/categoryTab";
import LodgeListing from "@/components/lodgeListing";
import SearchBar from "@/components/searchBar";
import TopBar from "@/components/topBar";
import { SectionHeader } from "@/components/ui";
import { radius, typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import useDebounce from "@/hooks/useDebounce";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  resetFilters,
  setCategory,
  setPriceRange,
  setUniversity,
} from "@/store/slices/filtersSlice";
import { Lodge } from "@/types/lodge.types";
import { NIGERIAN_UNIVERSITIES } from "@/utils/constants";
import { MaterialIcons } from "@expo/vector-icons";
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetTextInput,
} from "@gorhom/bottom-sheet";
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
  const { theme, isDark } = useTheme();
  const isSessionRestored = useAppSelector(
    (state) => state.auth.isSessionRestored,
  );
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const biometricUnlocked = useAppSelector(
    (state) => state.auth.biometricUnlocked,
  );
  const userRole = useAppSelector((state) => state.auth.userRole);

  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 500);
  const [refreshing, setRefreshing] = useState(false);
  const [draftPriceMin, setDraftPriceMin] = useState("");
  const [draftPriceMax, setDraftPriceMax] = useState("");
  const [campusSearchQuery, setCampusSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<
    "price-asc" | "price-desc" | "newest" | "popularity"
  >("popularity");
  const filterSheetRef = useRef<BottomSheetModal>(null);
  const sortSheetRef = useRef<BottomSheetModal>(null);
  const campusSheetRef = useRef<BottomSheetModal>(null);
  const snapPoints = useMemo(() => ["55%", "88%"], []);
  const sortSnapPoints = useMemo(() => ["35%"], []);
  const campusSnapPoints = useMemo(() => ["65%", "90%"], []);
  const dynamicStyles = useMemo(() => createDynamicStyles(theme), [theme]);

  // Get filters from Redux
  const { category, priceMin, priceMax, university } = useAppSelector(
    (state) => state.filters,
  );

  const selectedCampus = useMemo(
    () =>
      NIGERIAN_UNIVERSITIES.find((u) => u.id === university) ||
      NIGERIAN_UNIVERSITIES[0],
    [university],
  );

  const filteredUniversities = useMemo(() => {
    if (!campusSearchQuery.trim()) return NIGERIAN_UNIVERSITIES;
    const query = campusSearchQuery.toLowerCase();
    return NIGERIAN_UNIVERSITIES.filter(
      (u) =>
        u.name.toLowerCase().includes(query) ||
        u.shortName.toLowerCase().includes(query) ||
        u.state.toLowerCase().includes(query),
    );
  }, [campusSearchQuery]);

  // Fetch lodges from RTK Query (publicly accessible for guests & students)
  const {
    data: lodgesData,
    isLoading,
    error,
    refetch,
  } = useGetLodgesQuery({
    page: 1,
    pageSize: 20,
    filters: {
      search: debouncedSearchQuery || undefined,
      category:
        category && category.toLowerCase() !== "all"
          ? category
          : undefined,
      minPrice:
        typeof priceMin === "number" && priceMin > 0 ? priceMin : undefined,
      maxPrice:
        typeof priceMax === "number" && priceMax < 1000000
          ? priceMax
          : undefined,
      university: university && university !== "all" ? university : undefined,
      sortBy:
        sortBy === "price-asc"
          ? "price_asc"
          : sortBy === "price-desc"
            ? "price_desc"
            : sortBy === "newest"
              ? "new"
              : "rating",
    },
  });

  // Apply sorting and campus filtering synchronously via useMemo
  const filteredLodges = useMemo(() => {
    if (!lodgesData?.items) {
      return [];
    }

    let filtered = [...lodgesData.items];

    // Filter by university campus if selected
    if (university && university !== "all") {
      const campusObj = NIGERIAN_UNIVERSITIES.find((u) => u.id === university);
      const terms = [
        campusObj?.name.toLowerCase(),
        campusObj?.shortName.toLowerCase(),
        campusObj?.state.toLowerCase(),
        campusObj?.id.toLowerCase(),
      ].filter(Boolean) as string[];

      filtered = filtered.filter((l) => {
        const text =
          `${l.title} ${l.description} ${l.address} ${l.city} ${l.state} ${(l as any).university ?? ""}`.toLowerCase();
        return terms.some((t) => text.includes(t));
      });
    }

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
        filtered.sort(
          (a, b) => (b.landlord?.rating ?? 0) - (a.landlord?.rating ?? 0),
        );
        break;
    }

    return filtered;
  }, [
    lodgesData,
    debouncedSearchQuery,
    category,
    priceMin,
    priceMax,
    university,
    sortBy,
  ]);

  const handleSearch = (text: string) => {
    setSearchQuery(text);
  };

  const handleCategoryChange = (selectedCategory: string) => {
    dispatch(setCategory(selectedCategory));
  };

  const handleSelectCampus = (campusId: string) => {
    dispatch(setUniversity(campusId));
    campusSheetRef.current?.dismiss();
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

    // Only redirect if logged in as a landlord
    if (isAuthenticated && userRole === "landlord") {
      router.replace("/(landlord)/dashboard");
      return;
    }

    // If authenticated with biometrics enabled, verify unlock
    if (isAuthenticated && !biometricUnlocked) {
      router.replace("/(auth)/splash");
      return;
    }
  }, [
    biometricUnlocked,
    isAuthenticated,
    isSessionRestored,
    router,
    userRole,
  ]);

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
  return (
    <SafeAreaView
      style={[styles.container, dynamicStyles.container]}
      edges={["top"]}
    >
      <View style={styles.pageContent}>
        {/* Pinned Top Bar & Search */}
        <View
          style={[
            styles.topBarSection,
            {
              backgroundColor: theme.background,
              paddingBottom: 10,
              gap: 12,
            },
          ]}
        >
          <TopBar
            selectedCampusName={selectedCampus.shortName}
            onPressCampus={() => campusSheetRef.current?.present()}
          />
          <SearchBar
            onSearch={handleSearch}
            searchQuery={searchQuery}
            onOpenFilters={handleOpenFilters}
          />
        </View>

        {isLoading ? (
          <View style={styles.centeredContainer}>
            <ActivityIndicator size="large" color={theme.primary} />
            <Text style={[styles.loadingText, { color: theme.textSecondary }]}>
              Finding verified lodges...
            </Text>
          </View>
        ) : error ? (
          <View style={styles.centeredContainer}>
            <MaterialIcons name="error-outline" size={48} color={theme.error} />
            <Text style={[styles.errorText, { color: theme.text }]}>
              Failed to load lodges
            </Text>
            <Text style={[styles.errorSubtext, { color: theme.textSecondary }]}>
              Please check your connection and tap below to retry
            </Text>
            <TouchableOpacity
              style={{
                marginTop: 16,
                backgroundColor: theme.primary,
                paddingHorizontal: 24,
                paddingVertical: 12,
                borderRadius: radius.md,
              }}
              onPress={() => refetch()}
              activeOpacity={0.8}
            >
              <Text
                style={{
                  color: "#FFFFFF",
                  fontFamily: typography.fonts.bold,
                  fontSize: 14,
                }}
              >
                Retry
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <LodgeListing
            lodges={filteredLodges}
            onLodgePress={handleLodgePress}
            refreshing={refreshing}
            onRefresh={handleRefresh}
            ListHeaderComponent={
              <View style={{ paddingTop: 2, paddingBottom: 2, gap: 14 }}>
                <CategoryTab onCategoryChange={handleCategoryChange} />
                <SectionHeader
                  title="Browse Lodges"
                  subtitle={`${filteredLodges.length} lodge${filteredLodges.length !== 1 ? "s" : ""} available`}
                  count={filteredLodges.length}
                  rightElement={
                    <TouchableOpacity
                      style={[
                        styles.sortButton,
                        {
                          backgroundColor: theme.surfaceVariant,
                          borderColor: theme.border,
                        },
                      ]}
                      onPress={handleOpenSort}
                      activeOpacity={0.7}
                    >
                      <MaterialIcons
                        name="sort"
                        size={20}
                        color={theme.text}
                      />
                    </TouchableOpacity>
                  }
                />
              </View>
            }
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

      {/* Campus Selector Modal */}
      <BottomSheetModal
        ref={campusSheetRef}
        index={0}
        snapPoints={campusSnapPoints}
        enablePanDownToClose
        backdropComponent={renderBackdrop}
        handleIndicatorStyle={dynamicStyles.sheetHandle}
        backgroundStyle={dynamicStyles.sheetBackground}
      >
        <BottomSheetScrollView
          style={[styles.sheetContent, dynamicStyles.sheetContent]}
          contentContainerStyle={styles.campusSheetContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.sortModalHeader}>
            <Text style={[styles.sortModalTitle, dynamicStyles.sortModalTitle]}>
              Select Campus
            </Text>
            <Text
              style={[
                styles.campusModalSubtitle,
                { color: theme.textSecondary },
              ]}
            >
              Show verified student accommodations near your institution
            </Text>
          </View>

          <View
            style={[
              styles.campusSearchInputContainer,
              {
                backgroundColor: isDark ? "#16281F" : "#F0F4F2",
                borderColor: theme.border,
              },
            ]}
          >
            <MaterialIcons
              name="search"
              size={20}
              color={theme.textTertiary}
            />
            <BottomSheetTextInput
              placeholder="Search university or campus..."
              placeholderTextColor={theme.textTertiary}
              value={campusSearchQuery}
              onChangeText={setCampusSearchQuery}
              style={[styles.campusSearchInput, { color: theme.text }]}
            />
            {campusSearchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setCampusSearchQuery("")}>
                <MaterialIcons
                  name="close"
                  size={18}
                  color={theme.textSecondary}
                />
              </TouchableOpacity>
            )}
          </View>

          {filteredUniversities.map((uni) => {
            const isSelected = (university || "all") === uni.id;
            return (
              <TouchableOpacity
                key={uni.id}
                style={[
                  styles.campusItem,
                  {
                    backgroundColor: isSelected
                      ? isDark
                        ? "#153326"
                        : "#E8F5EF"
                      : theme.surface,
                    borderColor: isSelected ? theme.primary : theme.border,
                  },
                ]}
                onPress={() => handleSelectCampus(uni.id)}
                activeOpacity={0.7}
              >
                <View style={styles.campusItemLeft}>
                  <View
                    style={[
                      styles.campusIconBox,
                      {
                        backgroundColor: isSelected
                          ? theme.primary
                          : isDark
                            ? "#1F3329"
                            : "#EDE8E1",
                      },
                    ]}
                  >
                    <MaterialIcons
                      name={uni.id === "all" ? "public" : "school"}
                      size={20}
                      color={isSelected ? theme.buttonText : theme.primary}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.campusName,
                        {
                          color: isSelected ? theme.primary : theme.text,
                          fontFamily: isSelected
                            ? typography.fonts.bold
                            : typography.fonts.medium,
                        },
                      ]}
                    >
                      {uni.name}
                    </Text>
                    {uni.state !== "All" && (
                      <Text
                        style={[
                          styles.campusState,
                          { color: theme.textSecondary },
                        ]}
                      >
                        {uni.shortName} • {uni.state} State
                      </Text>
                    )}
                  </View>
                </View>
                {isSelected && (
                  <MaterialIcons
                    name="check-circle"
                    size={22}
                    color={theme.primary}
                  />
                )}
              </TouchableOpacity>
            );
          })}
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
    paddingTop: 4,
  },
  headerContainer: {
    gap: 24,
  },
  topBarSection: {
    marginBottom: 0,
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
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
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
  campusSheetContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  campusModalSubtitle: {
    fontSize: 13,
    marginTop: 4,
    marginBottom: 16,
    fontFamily: typography.fonts.regular,
  },
  campusSearchInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: 16,
  },
  campusSearchInput: {
    flex: 1,
    fontSize: 14,
    padding: 0,
    fontFamily: typography.fonts.medium,
  },
  campusItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: 8,
  },
  campusItemLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  campusIconBox: {
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  campusName: {
    fontSize: 14,
  },
  campusState: {
    fontSize: 11,
    marginTop: 2,
    fontFamily: typography.fonts.regular,
  },
});
