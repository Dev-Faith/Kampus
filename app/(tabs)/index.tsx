import { useGetLodgesQuery } from "@/api/lodges.api";
import CategoryTab from "@/components/categoryTab";
import LodgeListing from "@/components/lodgeListing";
import SearchBar from "@/components/searchBar";
import TopBar from "@/components/topBar";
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
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function Index() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 500);
  const [refreshing, setRefreshing] = useState(false);
  const [draftPriceMin, setDraftPriceMin] = useState("");
  const [draftPriceMax, setDraftPriceMax] = useState("");
  const filterSheetRef = useRef<BottomSheetModal>(null);
  const snapPoints = useMemo(() => ["55%", "88%"], []);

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
  } = useGetLodgesQuery({
    page: 1,
    pageSize: 20,
  });

  const [filteredLodges, setFilteredLodges] = useState<Lodge[]>([]);

  // Filter lodges based on search, category, and price
  useEffect(() => {
    if (lodgesData?.items) {
      let filtered = [...lodgesData.items];

      // Filter by search query
      if (debouncedSearchQuery) {
        filtered = filtered.filter(
          (lodge) =>
            lodge.title
              .toLowerCase()
              .includes(debouncedSearchQuery.toLowerCase()) ||
            lodge.description
              .toLowerCase()
              .includes(debouncedSearchQuery.toLowerCase()) ||
            lodge.city
              .toLowerCase()
              .includes(debouncedSearchQuery.toLowerCase()),
        );
      }

      // Filter by category (if not "All")
      if (category && category.toLowerCase() !== "all") {
        filtered = filtered.filter(
          (lodge) => lodge.category.toLowerCase() === category.toLowerCase(),
        );
      }

      // Filter by price range
      if (priceMin !== undefined) {
        filtered = filtered.filter((lodge) => lodge.rent >= priceMin);
      }
      if (priceMax !== undefined) {
        filtered = filtered.filter((lodge) => lodge.rent <= priceMax);
      }

      setFilteredLodges(filtered);
    }
  }, [lodgesData, debouncedSearchQuery, category, priceMin, priceMax]);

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

      {/* Browse Section Label */}
      <View style={styles.browseSection}>
        <Text style={styles.browseTitle}>Browse Lodges</Text>
        <Text style={styles.browseSubtitle}>
          {filteredLodges.length} result{filteredLodges.length !== 1 ? "s" : ""}
        </Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <FlatList
        data={[filteredLodges]} // Wrap in array to have one section
        keyExtractor={() => "lodges"}
        renderItem={() => (
          <LodgeListing
            lodges={filteredLodges}
            onLodgePress={handleLodgePress}
          />
        )}
        ListHeaderComponent={renderDashboardHeader()}
        ListEmptyComponent={renderEmptyState()}
        scrollEnabled
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={["#1D1D1D"]}
            tintColor="#1D1D1D"
          />
        }
        contentContainerStyle={[
          filteredLodges.length === 0
            ? styles.emptyListContent
            : styles.listContent,
        ]}
      />

      <BottomSheetModal
        ref={filterSheetRef}
        index={0}
        snapPoints={snapPoints}
        enablePanDownToClose
        keyboardBehavior="extend"
        keyboardBlurBehavior="restore"
        android_keyboardInputMode="adjustResize"
        backdropComponent={renderBackdrop}
        handleIndicatorStyle={styles.sheetHandle}
        backgroundStyle={styles.sheetBackground}
      >
        <BottomSheetScrollView
          style={styles.sheetContent}
          contentContainerStyle={styles.sheetScrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Filters</Text>
            <TouchableOpacity
              onPress={() => filterSheetRef.current?.dismiss()}
              activeOpacity={0.7}
            >
              <MaterialIcons name="close" size={22} color="#1D1D1D" />
            </TouchableOpacity>
          </View>

          <Text style={styles.modalLabel}>Min Price (NGN)</Text>
          <BottomSheetTextInput
            value={draftPriceMin}
            onChangeText={setDraftPriceMin}
            keyboardType="numeric"
            placeholder="0"
            placeholderTextColor="#999"
            style={styles.modalInput}
          />

          <Text style={styles.modalLabel}>Max Price (NGN)</Text>
          <BottomSheetTextInput
            value={draftPriceMax}
            onChangeText={setDraftPriceMax}
            keyboardType="numeric"
            placeholder="1000000"
            placeholderTextColor="#999"
            style={styles.modalInput}
          />

          <View style={styles.modalActions}>
            <TouchableOpacity
              style={styles.resetButton}
              onPress={handleResetFilters}
              activeOpacity={0.8}
            >
              <Text style={styles.resetButtonText}>Reset</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.applyButton}
              onPress={handleApplyFilters}
              activeOpacity={0.8}
            >
              <Text style={styles.applyButtonText}>Apply</Text>
            </TouchableOpacity>
          </View>
        </BottomSheetScrollView>
      </BottomSheetModal>
    </SafeAreaView>
  );
}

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
    // flexGrow: 1,
    // justifyContent: "center",
    // alignItems: "center",
  },
  listContent: {
    // paddingBottom: 80,
    gap: 20,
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
});
