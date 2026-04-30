import { useGetLodgesQuery } from "@/api/lodges.api";
import CategoryTab from "@/components/categoryTab";
import LodgeListing from "@/components/lodgeListing";
import SearchBar from "@/components/searchBar";
import TopBar from "@/components/topBar";
import useDebounce from "@/hooks/useDebounce";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setCategory } from "@/store/slices/filtersSlice";
import { Lodge } from "@/types/lodge.types";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function Index() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 500);
  const [refreshing, setRefreshing] = useState(false);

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
      if (category && category !== "All") {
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
    // TODO: Open filter modal
    console.log("Open filters");
  };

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
      <SearchBar onSearch={handleSearch} searchQuery={searchQuery} />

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
});
