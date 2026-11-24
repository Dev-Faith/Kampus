import { useGetLodgesQuery } from "@/api/lodges.api";
import { CategoryTab } from "@/components/categoryTab";
import { LodgeListing } from "@/components/lodgeListing";
import { SearchBar } from "@/components/searchBar";
import { TopBar } from "@/components/topBar";
import { MotionPressable } from "@/components/ui/MotionPressable";
import { typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import useDebounce from "@/hooks/useDebounce";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  resetFilters,
  setCategory,
  setCampusArea,
  setPriceRange,
  setUniversity,
} from "@/store/slices/filtersSlice";
import type { Lodge } from "@/types/lodge.types";
import {
  FUTMINNA_AREAS,
  NIGERIAN_UNIVERSITIES,
  shortUnitCategory,
} from "@/utils/constants";
import { MaterialIcons } from "@expo/vector-icons";
import { Sheet as ExploreSheet } from "@/components/ui/Sheet";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  TextInput,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Animated, { FadeInDown, ReduceMotion } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

// Metro removes this development-only branch in release builds.
const preview = __DEV__
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    (require("@/utils/explore-preview") as typeof import("@/utils/explore-preview"))
  : undefined;
const sorts = [
  {
    id: "popularity",
    label: "Recommended",
    detail: "Ordered by landlord rating",
    icon: "auto-awesome",
  },
  {
    id: "newest",
    label: "Just listed",
    detail: "The newest homes first",
    icon: "schedule",
  },
  {
    id: "price-asc",
    label: "Rent: low to high",
    detail: "Start with a smaller budget",
    icon: "trending-up",
  },
  {
    id: "price-desc",
    label: "Rent: high to low",
    detail: "Explore the upper end first",
    icon: "trending-down",
  },
] as const;
type Sort = (typeof sorts)[number]["id"];

function ExploreButton({
  label,
  onPress,
  secondary = false,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
}) {
  const { theme } = useTheme();
  return (
    <MotionPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        styles.button,
        { backgroundColor: secondary ? theme.surfaceVariant : theme.primary },
      ]}
    >
      <Text
        style={[
          styles.buttonText,
          { color: secondary ? theme.text : theme.buttonText },
        ]}
      >
        {label}
      </Text>
    </MotionPressable>
  );
}

export default function Explore() {
  const router = useRouter();
  const params = useLocalSearchParams<{ preview?: string }>();
  const demo = __DEV__ && params.preview === "sample";
  const { theme, isDark } = useTheme();
  const dispatch = useAppDispatch();
  const auth = useAppSelector((state) => state.auth);
  const { category, priceMin, priceMax, university, campusArea } =
    useAppSelector((state) => state.filters);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 350);
  const [sort, setSort] = useState<Sort>("popularity");
  const [refreshing, setRefreshing] = useState(false);
  const [draftMin, setDraftMin] = useState("");
  const [draftMax, setDraftMax] = useState("");
  const [draftArea, setDraftArea] = useState("");
  const [filterError, setFilterError] = useState("");
  const [campusSearch, setCampusSearch] = useState("");
  const [selectedPreview, setSelectedPreview] = useState<Lodge | null>(null);
  const [sheet, setSheet] = useState<
    "filters" | "sort" | "campus" | "preview" | null
  >(null);
  const selectedCampus =
    NIGERIAN_UNIVERSITIES.find((c) => c.id === university && c.id !== "all") ||
    NIGERIAN_UNIVERSITIES[1];
  const activeFilters =
    Number(Boolean(campusArea)) +
    Number((priceMin ?? 0) > 0 || (priceMax ?? 1000000) < 1000000);
  const hasFilters =
    activeFilters > 0 ||
    Boolean(category && category !== "all") ||
    Boolean(search);
  const {
    currentData: data,
    isFetching,
    error,
    refetch,
  } = useGetLodgesQuery(
    {
      page: 1,
      pageSize: 20,
      filters: {
        search: debouncedSearch || undefined,
        category: category && category !== "all" ? category : undefined,
        minPrice: (priceMin ?? 0) > 0 ? priceMin : undefined,
        maxPrice: (priceMax ?? 1000000) < 1000000 ? priceMax : undefined,
        university:
          university && university !== "all" ? university : "futminna",
        area: campusArea || undefined,
        sortBy:
          sort === "price-asc"
            ? "price_asc"
            : sort === "price-desc"
              ? "price_desc"
              : sort === "newest"
                ? "new"
                : "rating",
      },
    },
    { skip: demo },
  );

  const lodges = useMemo(() => {
    let items = [
      ...(demo ? (preview?.explorePreviewLodges ?? []) : (data?.items ?? [])),
    ];
    if (demo) {
      const query = debouncedSearch.trim().toLowerCase();
      items = items.filter(
        (lodge) =>
          (!category || category === "all" || category === lodge.category) &&
          (!campusArea || campusArea === lodge.campusArea) &&
          lodge.rent >= (priceMin ?? 0) &&
          ((priceMax ?? 1000000) >= 1000000 ||
            lodge.rent <= (priceMax ?? 1000000)) &&
          (!query ||
            [
              lodge.title,
              lodge.building?.name,
              lodge.campusArea,
              shortUnitCategory(lodge.category),
              FUTMINNA_AREAS.find((a) => a.id === lodge.campusArea)?.name,
            ]
              .join(" ")
              .toLowerCase()
              .includes(query)),
      );
    }
    if (sort === "price-asc") items.sort((a, b) => a.rent - b.rent);
    if (sort === "price-desc") items.sort((a, b) => b.rent - a.rent);
    if (sort === "newest")
      items.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    return items;
  }, [
    demo,
    data,
    debouncedSearch,
    category,
    campusArea,
    priceMin,
    priceMax,
    sort,
  ]);

  useEffect(() => {
    if (!auth.isSessionRestored) return;
    if (auth.isAuthenticated && auth.userRole === "landlord")
      router.replace("/(landlord)/dashboard");
    else if (auth.isAuthenticated && !auth.biometricUnlocked)
      router.replace("/(auth)/splash");
  }, [
    auth.isSessionRestored,
    auth.isAuthenticated,
    auth.userRole,
    auth.biometricUnlocked,
    router,
  ]);

  const refresh = async () => {
    if (demo) return;
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  };
  const openFilters = () => {
    setDraftMin(String(priceMin ?? 0));
    setDraftMax(String(priceMax ?? 1000000));
    setDraftArea(campusArea ?? "");
    setFilterError("");
    setSheet("filters");
  };
  const applyFilters = () => {
    const min = Number(draftMin || 0),
      max = Number(draftMax || 1000000);
    if (
      !Number.isFinite(min) ||
      !Number.isFinite(max) ||
      min < 0 ||
      max <= 0 ||
      min > max
    ) {
      setFilterError(
        "Enter a valid range. Maximum rent should be at least the minimum.",
      );
      return;
    }
    dispatch(setPriceRange({ min, max }));
    dispatch(setCampusArea(draftArea || undefined));
    setSheet(null);
  };
  const clearFilters = () => {
    dispatch(resetFilters());
    setSearch("");
    setDraftMin("0");
    setDraftMax("1000000");
    setDraftArea("");
    setFilterError("");
  };
  const viewLodge = (lodge: Lodge) => {
    if (lodge.id.startsWith("demo-")) {
      if (demo) {
        setSelectedPreview(lodge);
        setSheet("preview");
      }
      return;
    }
    router.push(`/property-detail/${lodge.id}`);
  };
  const loading = !demo && isFetching && !data;
  const failed = !demo && Boolean(error) && !data;
  const areaLabel = FUTMINNA_AREAS.find((a) => a.id === campusArea)?.name;

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: theme.background }]}
      edges={["top"]}
    >
      <View
        style={[
          styles.pinned,
          {
            backgroundColor: theme.background,
            borderBottomColor: theme.borderLight,
          },
        ]}
      >
        <TopBar
          selectedCampusName={selectedCampus.shortName}
          onPressCampus={() => setSheet("campus")}
        />
        <SearchBar
          searchQuery={search}
          onSearch={setSearch}
          onOpenFilters={openFilters}
          activeFilterCount={activeFilters}
          placeholder="Try an area or a lodge name"
        />
      </View>
      <LodgeListing
        lodges={lodges}
        onLodgePress={viewLodge}
        demoMode={demo}
        previewImages={preview?.explorePreviewImages}
        refreshing={refreshing}
        onRefresh={refresh}
        ListHeaderComponent={
          <View>
            {__DEV__ && (
              <View
                style={[
                  styles.demoBar,
                  {
                    backgroundColor: demo
                      ? theme.accentCoralLight
                      : theme.surfaceVariant,
                  },
                ]}
              >
                <View style={styles.row}>
                  <MaterialIcons
                    name="science"
                    size={15}
                    color={theme.accentDark}
                  />
                  <Text style={[styles.demoText, { color: theme.accentDark }]}>
                    {demo
                      ? "Preview · 4 sample homes"
                      : "Explore design preview"}
                  </Text>
                </View>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={
                    demo ? "Show live listings" : "Show sample listings"
                  }
                  onPress={() => {
                    clearFilters();
                    router.setParams({ preview: demo ? "live" : "sample" });
                  }}
                  style={styles.demoToggle}
                >
                  <Text
                    style={[styles.demoAction, { color: theme.accentDark }]}
                  >
                    {demo ? "Go live" : "Try samples"}
                  </Text>
                  <MaterialIcons
                    name="arrow-forward"
                    size={14}
                    color={theme.accentDark}
                  />
                </TouchableOpacity>
              </View>
            )}
            <Animated.View
              entering={FadeInDown.duration(380).reduceMotion(
                ReduceMotion.System,
              )}
              style={[
                styles.hero,
                {
                  backgroundColor: isDark ? "#202D25" : "#EAF0E8",
                  borderColor: isDark ? "#344338" : "#DFE6DC",
                },
              ]}
            >
              <View
                pointerEvents="none"
                accessible={false}
                style={styles.heroArt}
              >
                {[0, 1, 2].map((i) => (
                  <View
                    key={i}
                    style={[
                      styles.arch,
                      {
                        right: -53 + i * 18,
                        top: 15 + i * 18,
                        borderColor: isDark ? "#526B56" : "#BDCDBB",
                      },
                    ]}
                  />
                ))}
                <View
                  style={[
                    styles.sun,
                    { backgroundColor: isDark ? "#E7A07B" : "#DFA17B" },
                  ]}
                />
              </View>
              <View style={styles.heroEyebrowRow}>
                <View
                  style={[
                    styles.eyebrowDash,
                    { backgroundColor: theme.accentCoral },
                  ]}
                />
                <Text
                  style={[
                    styles.eyebrow,
                    { color: isDark ? "#C2D2C4" : "#536C5C" },
                  ]}
                >
                  ROOM FOR YOUR NEXT CHAPTER
                </Text>
              </View>
              <Text style={[styles.headline, { color: theme.text }]}>
                Find your place.{"\n"}
                <Text style={{ color: isDark ? "#AFC6B3" : "#536C5C" }}>
                  Make it home.
                </Text>
              </Text>
              <Text
                style={[
                  styles.heroDescription,
                  { color: isDark ? "#C0C9BE" : "#5E6C5E" },
                ]}
              >
                Student spaces. Familiar neighbourhoods.{"\n"}A fresh start
                around {selectedCampus.shortName}.
              </Text>
            </Animated.View>
            <View style={styles.browseLabel}>
              <Text style={[styles.eyebrow, { color: theme.textSecondary }]}>
                WHAT FEELS LIKE YOU?
              </Text>
            </View>
            <CategoryTab
              selectedCategory={category || "all"}
              onCategoryChange={(value) => dispatch(setCategory(value))}
            />
            <View
              style={[
                styles.sectionHeading,
                { borderTopColor: theme.borderLight },
              ]}
            >
              <View style={styles.sectionTitleBlock}>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>
                  Spaces to call yours
                  <Text style={{ color: theme.accentCoral }}>.</Text>
                </Text>
                <Text
                  style={[
                    styles.sectionSubtitle,
                    { color: theme.textSecondary },
                  ]}
                >
                  {loading
                    ? "Finding your next home…"
                    : failed
                      ? "Let’s get you reconnected"
                      : `${lodges.length} ${demo ? "sample " : ""}home${lodges.length === 1 ? "" : "s"} shown · ${areaLabel || selectedCampus.shortName}`}
                </Text>
              </View>
              <MotionPressable
                onPress={() => setSheet("sort")}
                accessibilityRole="button"
                accessibilityLabel="Sort homes"
                style={[
                  styles.sortButton,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <MaterialIcons name="sort" size={21} color={theme.text} />
                <Text style={[styles.sortLabel, { color: theme.text }]}>
                  Sort
                </Text>
              </MotionPressable>
            </View>
            {hasFilters && (
              <View style={styles.activeFilters}>
                <Text
                  style={[
                    styles.activeFilterText,
                    { color: theme.textSecondary },
                  ]}
                >
                  {[
                    category && category !== "all"
                      ? shortUnitCategory(category)
                      : "",
                    areaLabel,
                    activeFilters > Number(Boolean(campusArea))
                      ? "Budget selected"
                      : "",
                    search ? `“${search}”` : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </Text>
                <TouchableOpacity
                  onPress={clearFilters}
                  accessibilityRole="button"
                  accessibilityLabel="Clear all filters"
                  style={styles.clearFilters}
                >
                  <Text style={[styles.clearText, { color: theme.accentDark }]}>
                    Clear
                  </Text>
                  <MaterialIcons
                    name="close"
                    size={15}
                    color={theme.accentDark}
                  />
                </TouchableOpacity>
              </View>
            )}
            {!demo && error && data && (
              <View style={styles.inlineError}>
                <Text style={{ color: theme.error }}>
                  Couldn’t refresh. Showing the last loaded homes.
                </Text>
                <ExploreButton label="Try again" onPress={refresh} secondary />
              </View>
            )}
          </View>
        }
        ListEmptyComponent={
          <View
            style={[
              styles.empty,
              { borderColor: theme.border, backgroundColor: theme.surface },
            ]}
          >
            {loading ? (
              <ActivityIndicator color={theme.accentCoral} size="large" />
            ) : (
              <View
                style={[
                  styles.emptyIcon,
                  { backgroundColor: theme.accentBlueLight },
                ]}
              >
                <MaterialIcons
                  name={failed ? "wifi-off" : "home-work"}
                  color={theme.accentBlue}
                  size={32}
                />
              </View>
            )}
            <Text style={[styles.emptyTitle, { color: theme.text }]}>
              {loading
                ? "Making room for possibilities."
                : failed
                  ? "A little connection hiccup."
                  : hasFilters
                    ? "Your place is still out there."
                    : "Good things are moving in."}
            </Text>
            <Text
              style={[styles.emptyDescription, { color: theme.textSecondary }]}
            >
              {loading
                ? "We’re finding homes around your campus."
                : failed
                  ? "We couldn’t load homes. Check your connection and try again."
                  : hasFilters
                    ? "Try another area or a wider budget to see more homes."
                    : "There are no homes to show here yet. Check back soon, or find someone to search with."}
            </Text>
            {!loading &&
              (failed ? (
                <ExploreButton label="Try again" onPress={refresh} />
              ) : hasFilters ? (
                <ExploreButton
                  label="Clear all filters"
                  onPress={clearFilters}
                />
              ) : (
                <ExploreButton
                  label="Find a roommate"
                  onPress={() => router.push("/roommates")}
                />
              ))}
          </View>
        }
        ListFooterComponent={
          lodges.length ? (
            <View style={styles.listFooter}>
              <MotionPressable
                accessibilityRole="button"
                accessibilityLabel="Find a roommate"
                onPress={() => router.push("/roommates")}
                style={[
                  styles.roommate,
                  { backgroundColor: theme.accentCoralLight },
                ]}
              >
                <View
                  style={[
                    styles.roommateIcon,
                    { backgroundColor: theme.accentCoral },
                  ]}
                >
                  <MaterialIcons
                    name="people-outline"
                    color={isDark ? "#201B17" : "#FFFFFF"}
                    size={25}
                  />
                </View>
                <View style={styles.roommateCopy}>
                  <Text style={[styles.roommateTitle, { color: theme.text }]}>
                    Better, together.
                  </Text>
                  <Text
                    style={[
                      styles.roommateDescription,
                      { color: theme.textSecondary },
                    ]}
                  >
                    Find someone to share the search.
                  </Text>
                </View>
                <MaterialIcons
                  name="arrow-forward"
                  size={22}
                  color={theme.accentDark}
                />
              </MotionPressable>
              <Text style={[styles.endNote, { color: theme.textSecondary }]}>
                {demo
                  ? "Sample homes for design preview. No bookings or payments."
                  : "Found a place? Inspect the room before sharing your inspection code."}
              </Text>
            </View>
          ) : null
        }
      />

      <ExploreSheet
        visible={sheet === "filters"}
        onClose={() => setSheet(null)}
        label="filters"
      >
        <ScrollView
          contentContainerStyle={styles.sheet}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.sheetHeader}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.eyebrow, { color: theme.accentDark }]}>
                A PLACE THAT FITS
              </Text>
              <Text style={[styles.sheetTitle, { color: theme.text }]}>
                Make it your search.
              </Text>
            </View>
            <MotionPressable
              accessibilityRole="button"
              accessibilityLabel="Close filters"
              onPress={() => setSheet(null)}
              style={[styles.close, { backgroundColor: theme.surfaceVariant }]}
            >
              <MaterialIcons name="close" size={21} color={theme.text} />
            </MotionPressable>
          </View>
          <Text style={[styles.fieldTitle, { color: theme.text }]}>
            Your neighbourhood
          </Text>
          <Text style={[styles.fieldHelp, { color: theme.textSecondary }]}>
            Choose an area around FUTMINNA.
          </Text>
          <View style={styles.chips}>
            {[{ id: "", name: "Anywhere" }, ...FUTMINNA_AREAS].map((area) => (
              <MotionPressable
                key={area.id}
                accessibilityRole="button"
                accessibilityLabel={`Area: ${area.name}`}
                accessibilityState={{ selected: draftArea === area.id }}
                aria-selected={draftArea === area.id}
                onPress={() => setDraftArea(area.id)}
                style={[
                  styles.chip,
                  {
                    backgroundColor:
                      draftArea === area.id ? theme.primary : theme.surface,
                    borderColor:
                      draftArea === area.id ? theme.primary : theme.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    {
                      color:
                        draftArea === area.id ? theme.buttonText : theme.text,
                    },
                  ]}
                >
                  {area.name}
                  {area.id.startsWith("bosso") ? " · Bosso" : ""}
                </Text>
              </MotionPressable>
            ))}
          </View>
          <Text style={[styles.fieldTitle, { color: theme.text }]}>
            Annual rent budget
          </Text>
          <Text style={[styles.fieldHelp, { color: theme.textSecondary }]}>
            Rent only. Additional fees appear before booking.
          </Text>
          <View style={styles.budgetRow}>
            {[
              { label: "Minimum (₦)", value: draftMin, set: setDraftMin },
              { label: "Maximum (₦)", value: draftMax, set: setDraftMax },
            ].map((field) => (
              <View style={styles.budgetField} key={field.label}>
                <Text
                  style={[styles.inputLabel, { color: theme.textSecondary }]}
                >
                  {field.label}
                </Text>
                <TextInput
                  accessibilityLabel={field.label}
                  value={field.value}
                  onChangeText={field.set}
                  keyboardType="number-pad"
                  placeholderTextColor={theme.inputPlaceholder}
                  style={[
                    styles.input,
                    {
                      color: theme.text,
                      backgroundColor: theme.input,
                      borderColor: filterError ? theme.error : theme.border,
                    },
                  ]}
                />
              </View>
            ))}
          </View>
          <View style={styles.chips}>
            {[250000, 400000, 600000].map((amount) => (
              <MotionPressable
                key={amount}
                accessibilityRole="button"
                onPress={() => {
                  setDraftMin("0");
                  setDraftMax(String(amount));
                  setFilterError("");
                }}
                style={[
                  styles.chip,
                  {
                    backgroundColor:
                      Number(draftMax) === amount && Number(draftMin) === 0
                        ? theme.accentCoralLight
                        : theme.surfaceVariant,
                    borderColor: theme.border,
                  },
                ]}
              >
                <Text style={[styles.chipText, { color: theme.text }]}>
                  Up to ₦{amount / 1000}k
                </Text>
              </MotionPressable>
            ))}
          </View>
          {filterError ? (
            <Text
              accessibilityRole="alert"
              style={[styles.validation, { color: theme.error }]}
            >
              {filterError}
            </Text>
          ) : null}
          <View style={styles.sheetActions}>
            <ExploreButton
              label="Reset"
              secondary
              onPress={() => {
                setDraftMin("0");
                setDraftMax("1000000");
                setDraftArea("");
                setFilterError("");
              }}
            />
            <ExploreButton label="Show homes" onPress={applyFilters} />
          </View>
        </ScrollView>
      </ExploreSheet>

      <ExploreSheet
        visible={sheet === "sort"}
        onClose={() => setSheet(null)}
        label="sort options"
        closeButton
        compact
      >
        <ScrollView contentContainerStyle={styles.sheet}>
          <Text style={[styles.eyebrow, { color: theme.accentDark }]}>
            YOUR SEARCH, YOUR WAY
          </Text>
          <Text
            style={[styles.sheetTitle, { color: theme.text, marginBottom: 20 }]}
          >
            Find your kind of home.
          </Text>
          {sorts.map((option) => (
            <MotionPressable
              key={option.id}
              accessibilityRole="button"
              accessibilityLabel={option.label}
              accessibilityState={{ selected: sort === option.id }}
              onPress={() => {
                setSort(option.id);
                setSheet(null);
              }}
              style={[
                styles.sortOption,
                {
                  backgroundColor:
                    sort === option.id ? theme.accentBlueLight : theme.surface,
                  borderColor:
                    sort === option.id ? theme.accentBlue : theme.border,
                },
              ]}
            >
              <MaterialIcons
                name={option.icon}
                size={22}
                color={theme.accentBlue}
              />
              <View style={styles.optionCopy}>
                <Text style={[styles.optionTitle, { color: theme.text }]}>
                  {option.label}
                </Text>
                <Text
                  style={[styles.optionHelp, { color: theme.textSecondary }]}
                >
                  {option.detail}
                </Text>
              </View>
              <MaterialIcons
                name={
                  sort === option.id
                    ? "radio-button-checked"
                    : "radio-button-unchecked"
                }
                size={21}
                color={
                  sort === option.id ? theme.accentBlue : theme.textTertiary
                }
              />
            </MotionPressable>
          ))}
        </ScrollView>
      </ExploreSheet>

      <ExploreSheet
        visible={sheet === "campus"}
        onClose={() => setSheet(null)}
        label="campus selection"
        closeButton
      >
        <ScrollView
          contentContainerStyle={styles.sheet}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={[styles.eyebrow, { color: theme.accentDark }]}>
            STAY CLOSE TO YOUR WORLD
          </Text>
          <Text
            style={[styles.sheetTitle, { color: theme.text, marginBottom: 18 }]}
          >
            Choose your campus.
          </Text>
          <TextInput
            accessibilityLabel="Search campuses"
            placeholder="Search campuses"
            placeholderTextColor={theme.inputPlaceholder}
            value={campusSearch}
            onChangeText={setCampusSearch}
            style={[
              styles.input,
              {
                backgroundColor: theme.input,
                color: theme.text,
                borderColor: theme.border,
                marginBottom: 18,
              },
            ]}
          />
          {NIGERIAN_UNIVERSITIES.filter(
            (c) =>
              c.id !== "all" &&
              [c.name, c.shortName, c.state]
                .join(" ")
                .toLowerCase()
                .includes(campusSearch.toLowerCase()),
          ).map((campus) => (
            <MotionPressable
              key={campus.id}
              accessibilityRole="button"
              accessibilityState={{
                disabled: campus.comingSoon,
                selected: campus.id === selectedCampus.id,
              }}
              disabled={campus.comingSoon}
              onPress={() => {
                dispatch(setUniversity(campus.id));
                setSheet(null);
              }}
              style={[
                styles.sortOption,
                {
                  backgroundColor:
                    campus.id === selectedCampus.id
                      ? theme.accentBlueLight
                      : theme.surface,
                  borderColor: theme.border,
                },
              ]}
            >
              <MaterialIcons name="school" size={23} color={theme.accentBlue} />
              <View style={styles.optionCopy}>
                <Text style={[styles.optionTitle, { color: theme.text }]}>
                  {campus.shortName}
                </Text>
                <Text
                  style={[styles.optionHelp, { color: theme.textSecondary }]}
                >
                  {campus.name}
                </Text>
              </View>
              {campus.comingSoon ? (
                <Text
                  style={[styles.comingSoon, { color: theme.textSecondary }]}
                >
                  Coming{"\n"}soon
                </Text>
              ) : (
                <MaterialIcons
                  name="check-circle"
                  size={22}
                  color={theme.accentBlue}
                />
              )}
            </MotionPressable>
          ))}
        </ScrollView>
      </ExploreSheet>

      {__DEV__ && (
        <ExploreSheet
          visible={sheet === "preview"}
          onClose={() => setSheet(null)}
          label="sample home"
        >
          <ScrollView contentContainerStyle={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text
                style={[styles.eyebrow, { color: theme.accentDark, flex: 1 }]}
              >
                SAMPLE HOME · DESIGN PREVIEW
              </Text>
              <MotionPressable
                accessibilityRole="button"
                accessibilityLabel="Close sample home"
                onPress={() => setSheet(null)}
                style={[
                  styles.close,
                  { backgroundColor: theme.surfaceVariant },
                ]}
              >
                <MaterialIcons name="close" size={20} color={theme.text} />
              </MotionPressable>
            </View>
            {selectedPreview && (
              <>
                <Image
                  source={preview?.explorePreviewImages[selectedPreview.id]}
                  style={styles.previewPhoto}
                  contentFit="cover"
                />
                <Text
                  style={[
                    styles.sheetTitle,
                    { color: theme.text, marginTop: 18 },
                  ]}
                >
                  {selectedPreview.title}
                </Text>
                <Text
                  style={[styles.fieldHelp, { color: theme.textSecondary }]}
                >
                  {selectedPreview.building?.name} ·{" "}
                  {shortUnitCategory(selectedPreview.category)}
                </Text>
                <Text style={[styles.previewPrice, { color: theme.text }]}>
                  ₦{selectedPreview.rent.toLocaleString("en-NG")} / year
                </Text>
                <View style={styles.chips}>
                  {selectedPreview.amenities.map((a) => (
                    <View
                      key={a.id}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: theme.surfaceVariant,
                          borderColor: theme.border,
                        },
                      ]}
                    >
                      <Text style={[styles.chipText, { color: theme.text }]}>
                        {a.name}
                      </Text>
                    </View>
                  ))}
                </View>
                <Text
                  style={[
                    styles.previewDescription,
                    { color: theme.textSecondary },
                  ]}
                >
                  {selectedPreview.description}
                </Text>
                {selectedPreview.category === "single_room_shared" && (
                  <Text
                    style={[
                      styles.previewDescription,
                      { color: theme.textSecondary },
                    ]}
                  >
                    Single room: toilet outside the room; no kitchen.
                  </Text>
                )}
                <ExploreButton
                  label="Keep exploring"
                  onPress={() => setSheet(null)}
                />
              </>
            )}
          </ScrollView>
        </ExploreSheet>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  pinned: {
    paddingHorizontal: 22,
    paddingBottom: 12,
    paddingTop: 4,
    gap: 8,
    borderBottomWidth: 1,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 5 },
  demoBar: {
    marginHorizontal: 22,
    marginTop: 14,
    paddingLeft: 10,
    paddingRight: 3,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
  },
  demoText: { fontSize: 10, fontFamily: typography.fonts.medium },
  demoAction: { fontSize: 10, fontFamily: typography.fonts.bold },
  demoToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 8,
  },
  hero: {
    margin: 22,
    marginBottom: 25,
    padding: 23,
    borderRadius: 27,
    borderWidth: 1,
    overflow: "hidden",
  },
  heroArt: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    opacity: 0.75,
  },
  arch: {
    width: 146,
    height: 230,
    borderWidth: 1,
    borderTopLeftRadius: 100,
    borderTopRightRadius: 100,
    position: "absolute",
    transform: [{ rotate: "24deg" }],
  },
  sun: {
    position: "absolute",
    width: 35,
    height: 35,
    borderRadius: 18,
    right: 20,
    top: 66,
    opacity: 0.65,
  },
  heroEyebrowRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginBottom: 16,
  },
  eyebrowDash: { width: 15, height: 2 },
  eyebrow: {
    fontSize: 9,
    letterSpacing: 1.4,
    lineHeight: 15,
    fontFamily: typography.fonts.bold,
  },
  headline: {
    fontSize: 35,
    lineHeight: 40,
    letterSpacing: -1.7,
    fontFamily: typography.fonts.extraBold,
  },
  heroDescription: {
    fontSize: 11,
    lineHeight: 19,
    marginTop: 14,
    fontFamily: typography.fonts.medium,
  },
  browseLabel: { marginHorizontal: 22, marginBottom: 14 },
  sectionHeading: {
    marginTop: 14,
    marginHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 20,
    borderTopWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  sectionTitleBlock: { flex: 1 },
  sectionTitle: {
    fontSize: 21,
    lineHeight: 28,
    letterSpacing: -0.8,
    fontFamily: typography.fonts.bold,
  },
  sectionSubtitle: {
    fontSize: 11,
    lineHeight: 18,
    marginTop: 6,
    fontFamily: typography.fonts.medium,
  },
  sortButton: {
    borderRadius: 14,
    borderWidth: 1,
    minWidth: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    padding: 7,
  },
  sortLabel: {
    fontSize: 9,
    fontFamily: typography.fonts.semiBold,
    marginTop: 2,
  },
  activeFilters: {
    marginHorizontal: 22,
    marginBottom: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  activeFilterText: {
    flex: 1,
    fontSize: 11,
    fontFamily: typography.fonts.medium,
    lineHeight: 18,
  },
  clearFilters: {
    flexDirection: "row",
    gap: 4,
    alignItems: "center",
    minHeight: 44,
    paddingLeft: 8,
  },
  clearText: { fontSize: 12, fontFamily: typography.fonts.bold },
  inlineError: { marginHorizontal: 22, gap: 8, paddingBottom: 16 },
  empty: {
    marginHorizontal: 22,
    borderWidth: 1,
    borderRadius: 26,
    padding: 25,
    gap: 14,
    alignItems: "center",
    marginBottom: 24,
  },
  emptyIcon: {
    width: 70,
    height: 70,
    borderRadius: 25,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    fontSize: 21,
    lineHeight: 29,
    textAlign: "center",
    fontFamily: typography.fonts.bold,
  },
  emptyDescription: {
    fontSize: 13,
    lineHeight: 22,
    textAlign: "center",
    fontFamily: typography.fonts.regular,
  },
  button: {
    minHeight: 50,
    paddingHorizontal: 21,
    paddingVertical: 14,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: { fontFamily: typography.fonts.bold, fontSize: 13 },
  listFooter: { marginHorizontal: 22, gap: 22 },
  roommate: {
    padding: 18,
    borderRadius: 23,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  roommateIcon: {
    width: 44,
    height: 44,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  roommateCopy: { flex: 1, gap: 4 },
  roommateTitle: {
    fontSize: 17,
    fontFamily: typography.fonts.bold,
    letterSpacing: -0.4,
  },
  roommateDescription: {
    fontSize: 11,
    lineHeight: 18,
    fontFamily: typography.fonts.regular,
  },
  endNote: {
    fontSize: 11,
    lineHeight: 18,
    textAlign: "center",
    fontFamily: typography.fonts.medium,
    paddingHorizontal: 16,
  },
  sheet: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 45 },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 22,
    gap: 10,
  },
  sheetTitle: {
    fontSize: 26,
    lineHeight: 34,
    letterSpacing: -0.8,
    fontFamily: typography.fonts.bold,
    marginTop: 7,
  },
  close: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  fieldTitle: {
    fontSize: 16,
    fontFamily: typography.fonts.bold,
    marginBottom: 6,
  },
  fieldHelp: {
    fontSize: 12,
    lineHeight: 19,
    fontFamily: typography.fonts.regular,
    marginBottom: 16,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 24 },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    minHeight: 44,
    justifyContent: "center",
  },
  chipText: { fontSize: 12, fontFamily: typography.fonts.medium },
  budgetRow: { flexDirection: "row", gap: 12, marginBottom: 14 },
  budgetField: { flex: 1, gap: 7 },
  inputLabel: { fontSize: 11, fontFamily: typography.fonts.medium },
  input: {
    borderWidth: 1,
    borderRadius: 15,
    minHeight: 52,
    paddingHorizontal: 13,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: typography.fonts.medium,
  },
  validation: { fontSize: 12, lineHeight: 19, marginBottom: 16 },
  sheetActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  sortOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    padding: 16,
    borderWidth: 1,
    borderRadius: 19,
    marginBottom: 12,
  },
  optionCopy: { flex: 1, gap: 5 },
  optionTitle: { fontSize: 14, fontFamily: typography.fonts.semiBold },
  optionHelp: {
    fontSize: 11,
    lineHeight: 17,
    fontFamily: typography.fonts.regular,
  },
  comingSoon: {
    fontSize: 10,
    lineHeight: 15,
    textAlign: "right",
    fontFamily: typography.fonts.medium,
  },
  previewPhoto: { width: "100%", aspectRatio: 1.5, borderRadius: 22 },
  previewPrice: {
    fontSize: 24,
    fontFamily: typography.fonts.bold,
    marginBottom: 18,
  },
  previewDescription: {
    fontSize: 13,
    lineHeight: 22,
    fontFamily: typography.fonts.regular,
    marginBottom: 20,
  },
});
