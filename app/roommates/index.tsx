import {
  useConnectRoommateMutation,
  useGetMyRoommateListingQuery,
  useGetRoommatesQuery,
  useHideRoommateListingMutation,
  useSaveRoommateListingMutation,
} from "@/api/roommates.api";
import { radius, spacing, typography } from "@/constants/theme";
import { useTheme } from "@/contexts/ThemeContext";
import { useAppSelector } from "@/store/hooks";
import { MaterialIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const CAMPUSES = [
  { label: "FUTMINNA", value: "FUTMINNA", comingSoon: false },
  { label: "UNILAG", value: "UNILAG", comingSoon: true },
  { label: "FUTA", value: "FUTA", comingSoon: true },
  { label: "UI", value: "University of Ibadan", comingSoon: true },
  { label: "UNIBEN", value: "UNIBEN", comingSoon: true },
  { label: "OAU", value: "OAU", comingSoon: true },
];

const INITIAL_FORM = {
  university: "FUTMINNA",
  department: "",
  level: "",
  budgetMax: "",
  sleepSchedule: "",
  cleanliness: "",
  cookingHabits: "",
  bio: "",
};

export default function RoommatesScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { user, isAuthenticated } = useAppSelector((state) => state.auth);
  const [selectedCampus, setSelectedCampus] = useState("FUTMINNA");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const universityFilter = useMemo(() => selectedCampus, [selectedCampus]);
  const { data, isLoading, isFetching, error, refetch } = useGetRoommatesQuery({ university: universityFilter, page: 1, pageSize: 50 });
  const { data: myListing } = useGetMyRoommateListingQuery(undefined, { skip: !isAuthenticated });
  const [saveListing, { isLoading: isSaving }] = useSaveRoommateListingMutation();
  const [hideListing, { isLoading: isHiding }] = useHideRoommateListingMutation();
  const [connect, { isLoading: isConnecting }] = useConnectRoommateMutation();

  useEffect(() => {
    if (!myListing) return;
    setForm({
      university: myListing.university,
      department: myListing.department,
      level: myListing.level,
      budgetMax: String(myListing.budgetMax),
      sleepSchedule: myListing.sleepSchedule,
      cleanliness: myListing.cleanliness,
      cookingHabits: myListing.cookingHabits,
      bio: myListing.bio,
    });
  }, [myListing]);

  const changeField = (field: keyof typeof INITIAL_FORM, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const openForm = () => {
    if (!isAuthenticated) {
      router.push("/(auth)/login");
      return;
    }
    setIsFormOpen(true);
  };

  const submitListing = async () => {
    const budget = Number(form.budgetMax);
    if (!form.university.trim() || !form.department.trim() || !form.level.trim() || !Number.isFinite(budget) || budget <= 0) {
      Alert.alert("Complete your profile", "Add your campus, department, level, and a valid budget to publish a listing.");
      return;
    }
    try {
      await saveListing({ ...form, budgetMax: budget }).unwrap();
      setIsFormOpen(false);
      Alert.alert("Listing published", "Students at your campus can now find and contact you.");
    } catch (err: any) {
      Alert.alert("Couldn’t publish listing", err?.data?.message || "Please try again.");
    }
  };

  const handleConnect = async (id: string, name: string) => {
    if (!isAuthenticated) {
      router.push("/(auth)/login");
      return;
    }
    try {
      await connect({ id }).unwrap();
      Alert.alert("Interest sent", `${name} has been notified. They can follow up through Kampus.`);
    } catch (err: any) {
      Alert.alert("Couldn’t send request", err?.data?.message || "Please try again.");
    }
  };

  const hideMine = async () => {
    try {
      await hideListing().unwrap();
      Alert.alert("Listing hidden", "Your roommate listing is no longer visible.");
    } catch (err: any) {
      Alert.alert("Couldn’t hide listing", err?.data?.message || "Please try again.");
    }
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.background }]} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={[styles.iconButton, { backgroundColor: theme.surface, borderColor: theme.border }]} onPress={() => router.back()} accessibilityLabel="Back">
          <MaterialIcons name="chevron-left" size={24} color={theme.text} />
        </TouchableOpacity>
        <View style={styles.headerCopy}>
          <Text style={[styles.eyebrow, { color: theme.accentDark }]}>KAMPUS COMMUNITY</Text>
          <Text style={[styles.title, { color: theme.text }]}>Find a roommate</Text>
        </View>
        <TouchableOpacity style={[styles.iconButton, { backgroundColor: theme.surface, borderColor: theme.border }]} onPress={() => refetch()} accessibilityLabel="Refresh listings">
          <MaterialIcons name="refresh" size={21} color={theme.text} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} refreshControl={undefined}>
        <Text style={[styles.intro, { color: theme.textSecondary }]}>Meet students looking to share a place near campus. Contact details stay private until you choose to share them.</Text>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.campusList}>
          {CAMPUSES.map((campus) => {
            const active = selectedCampus === campus.value;
            return (
              <TouchableOpacity key={campus.label} onPress={() => { if (!campus.comingSoon) setSelectedCampus(campus.value); }} disabled={campus.comingSoon} style={[styles.campusChip, { backgroundColor: active ? theme.primary : theme.surface, borderColor: active ? theme.primary : theme.border, opacity: campus.comingSoon ? 0.55 : 1 }]}>
                <Text style={[styles.campusText, { color: active ? theme.buttonText : theme.text }]}>{campus.label}{campus.comingSoon ? " · Coming Soon" : ""}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={styles.sectionHeading}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Students looking to share</Text>
            <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>{data?.pagination.total ?? 0} listings</Text>
          </View>
          <TouchableOpacity style={[styles.createButton, { backgroundColor: theme.primary }]} onPress={openForm}>
            <MaterialIcons name="add" size={18} color={theme.buttonText} />
            <Text style={[styles.createLabel, { color: theme.buttonText }]}>{myListing ? "Edit listing" : "Post listing"}</Text>
          </TouchableOpacity>
        </View>

        {myListing && (
          <View style={[styles.ownListing, { backgroundColor: theme.primaryLight, borderColor: theme.primarySubtle }]}>
            <Text style={[styles.ownText, { color: theme.text }]}>Your listing is visible to other students.</Text>
            <TouchableOpacity onPress={hideMine} disabled={isHiding}>
              <Text style={[styles.hideText, { color: theme.accentDark }]}>{isHiding ? "Hiding…" : "Hide it"}</Text>
            </TouchableOpacity>
          </View>
        )}

        {isLoading || (isFetching && !data) ? (
          <View style={styles.state}><ActivityIndicator size="large" color={theme.primary} /><Text style={[styles.stateText, { color: theme.textSecondary }]}>Loading roommate listings</Text></View>
        ) : error ? (
          <View style={styles.state}><MaterialIcons name="cloud-off" size={34} color={theme.textTertiary} /><Text style={[styles.stateTitle, { color: theme.text }]}>Couldn’t load listings</Text><TouchableOpacity onPress={() => refetch()}><Text style={[styles.hideText, { color: theme.accentDark }]}>Try again</Text></TouchableOpacity></View>
        ) : !data?.items.length ? (
          <View style={[styles.empty, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <MaterialIcons name="groups" size={28} color={theme.textTertiary} />
            <Text style={[styles.stateTitle, { color: theme.text }]}>No listings for this campus yet</Text>
            <Text style={[styles.stateText, { color: theme.textSecondary }]}>Post a listing to let nearby students know what you’re looking for.</Text>
            <TouchableOpacity style={[styles.createButton, { backgroundColor: theme.primary }]} onPress={openForm}><Text style={[styles.createLabel, { color: theme.buttonText }]}>Post a listing</Text></TouchableOpacity>
          </View>
        ) : (
          <View style={styles.cards}>
            {data.items.filter((item) => item.id !== myListing?.id).map((item) => (
              <View key={item.id} style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <View style={styles.personRow}>
                  {item.avatar ? <Image source={{ uri: item.avatar }} style={styles.avatar} contentFit="cover" /> : <View style={[styles.avatarFallback, { backgroundColor: theme.surfaceVariant }]}><MaterialIcons name="person-outline" size={23} color={theme.textSecondary} /></View>}
                  <View style={styles.personCopy}>
                    <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>{item.name}</Text>
                    <Text style={[styles.meta, { color: theme.textSecondary }]} numberOfLines={1}>{item.department} · {item.level}</Text>
                  </View>
                  <MaterialIcons name="school" size={19} color={theme.accentDark} />
                </View>
                <Text style={[styles.campusName, { color: theme.accentDark }]}>{item.university}</Text>
                {!!item.bio && <Text style={[styles.bio, { color: theme.textSecondary }]}>{item.bio}</Text>}
                <View style={[styles.preferences, { borderTopColor: theme.border }]}>
                  <Text style={[styles.preference, { color: theme.textSecondary }]}><Text style={{ color: theme.text }}>Sleep</Text> · {item.sleepSchedule}</Text>
                  <Text style={[styles.preference, { color: theme.textSecondary }]}><Text style={{ color: theme.text }}>Cleanliness</Text> · {item.cleanliness}</Text>
                  <Text style={[styles.preference, { color: theme.textSecondary }]}><Text style={{ color: theme.text }}>Cooking</Text> · {item.cookingHabits}</Text>
                </View>
                <View style={styles.cardFooter}>
                  <View><Text style={[styles.budgetLabel, { color: theme.textTertiary }]}>MONTHLY BUDGET</Text><Text style={[styles.budget, { color: theme.text }]}>Up to ₦{item.budgetMax.toLocaleString("en-NG")}</Text></View>
                  <TouchableOpacity style={[styles.connectButton, { backgroundColor: theme.primary }]} onPress={() => handleConnect(item.id, item.name)} disabled={isConnecting}>
                    <MaterialIcons name="chat-bubble-outline" size={16} color={theme.buttonText} /><Text style={[styles.connectLabel, { color: theme.buttonText }]}>{isConnecting ? "Sending…" : "Connect"}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <Modal visible={isFormOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setIsFormOpen(false)}>
        <SafeAreaView style={[styles.modal, { backgroundColor: theme.background }]} edges={["top", "bottom"]}>
          <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
            <TouchableOpacity onPress={() => setIsFormOpen(false)}><Text style={[styles.hideText, { color: theme.textSecondary }]}>Cancel</Text></TouchableOpacity>
            <Text style={[styles.modalTitle, { color: theme.text }]}>{myListing ? "Edit roommate listing" : "Your roommate listing"}</Text>
            <TouchableOpacity onPress={submitListing} disabled={isSaving}><Text style={[styles.hideText, { color: theme.accentDark }]}>{isSaving ? "Saving…" : "Save"}</Text></TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
            <Text style={[styles.stateText, { color: theme.textSecondary }]}>Your name and photo come from your Kampus profile. Only your public listing details appear here.</Text>
            {([
              ["university", "Campus / university"], ["department", "Department"], ["level", "Study level"], ["budgetMax", "Monthly budget (₦)"], ["sleepSchedule", "Sleep schedule"], ["cleanliness", "Cleanliness"], ["cookingHabits", "Cooking habits"], ["bio", "About the kind of place you want"],
            ] as const).map(([field, label]) => (
              <View key={field} style={styles.field}>
                <Text style={[styles.fieldLabel, { color: theme.text }]}>{field === "university" ? "Campus / university (FUTMINNA currently supported)" : label}</Text>
                <TextInput
                  value={form[field]}
                  onChangeText={(value) => changeField(field, value)}
                  placeholder={field === "bio" ? "Share what matters to you in a shared home" : label}
                  placeholderTextColor={theme.inputPlaceholder}
                  keyboardType={field === "budgetMax" ? "numeric" : "default"}
                  multiline={field === "bio"}
                  editable={field !== "university"}
                  style={[styles.input, { color: theme.text, borderColor: theme.border, backgroundColor: theme.surface }, field === "bio" && styles.bioInput]}
                />
              </View>
            ))}
            <TouchableOpacity style={[styles.saveButton, { backgroundColor: theme.primary }]} onPress={submitListing} disabled={isSaving}>
              <Text style={[styles.createLabel, { color: theme.buttonText }]}>{isSaving ? "Saving…" : "Publish listing"}</Text>
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.md },
  iconButton: { width: 40, height: 40, borderRadius: radius.pill, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  headerCopy: { flex: 1 },
  eyebrow: { fontFamily: typography.fonts.semiBold, fontSize: 10, letterSpacing: 1.1 },
  title: { fontFamily: typography.fonts.bold, fontSize: 22, marginTop: 2 },
  content: { paddingHorizontal: spacing.lg, paddingBottom: 36, gap: spacing.lg },
  intro: { fontFamily: typography.fonts.regular, fontSize: 13, lineHeight: 19 },
  campusList: { gap: spacing.sm, paddingVertical: 2 },
  campusChip: { paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderRadius: radius.pill },
  campusText: { fontFamily: typography.fonts.semiBold, fontSize: 12 },
  sectionHeading: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.sm },
  sectionTitle: { fontFamily: typography.fonts.bold, fontSize: 17 },
  sectionSubtitle: { fontFamily: typography.fonts.regular, fontSize: 12, marginTop: 3 },
  createButton: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 3, paddingHorizontal: 13, minHeight: 38, borderRadius: radius.pill },
  createLabel: { fontFamily: typography.fonts.semiBold, fontSize: 12 },
  ownListing: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.md, borderWidth: 1, borderRadius: radius.md },
  ownText: { fontFamily: typography.fonts.medium, fontSize: 12, flex: 1 },
  hideText: { fontFamily: typography.fonts.semiBold, fontSize: 12 },
  state: { alignItems: "center", justifyContent: "center", paddingVertical: spacing.xxxl, gap: spacing.sm },
  stateTitle: { fontFamily: typography.fonts.semiBold, fontSize: 15, textAlign: "center" },
  stateText: { fontFamily: typography.fonts.regular, fontSize: 12, lineHeight: 18, textAlign: "center" },
  empty: { alignItems: "center", gap: spacing.md, padding: spacing.xl, borderWidth: 1, borderRadius: radius.lg },
  cards: { gap: spacing.md },
  card: { borderWidth: 1, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  personRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  avatar: { height: 48, width: 48, borderRadius: radius.pill },
  avatarFallback: { height: 48, width: 48, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  personCopy: { flex: 1 },
  name: { fontFamily: typography.fonts.semiBold, fontSize: 15 },
  meta: { fontFamily: typography.fonts.regular, fontSize: 12, marginTop: 3 },
  campusName: { fontFamily: typography.fonts.semiBold, fontSize: 12 },
  bio: { fontFamily: typography.fonts.regular, fontSize: 13, lineHeight: 19 },
  preferences: { borderTopWidth: 1, paddingTop: spacing.md, gap: 5 },
  preference: { fontFamily: typography.fonts.regular, fontSize: 12 },
  cardFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  budgetLabel: { fontFamily: typography.fonts.semiBold, fontSize: 9, letterSpacing: 0.6 },
  budget: { fontFamily: typography.fonts.bold, fontSize: 14, marginTop: 3 },
  connectButton: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 9 },
  connectLabel: { fontFamily: typography.fonts.semiBold, fontSize: 12 },
  modal: { flex: 1 },
  modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: 1 },
  modalTitle: { fontFamily: typography.fonts.bold, fontSize: 16 },
  form: { padding: spacing.lg, gap: spacing.md },
  field: { gap: 6 },
  fieldLabel: { fontFamily: typography.fonts.semiBold, fontSize: 12 },
  input: { minHeight: 44, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: spacing.md, fontFamily: typography.fonts.regular, fontSize: 14 },
  bioInput: { minHeight: 88, paddingTop: spacing.md, textAlignVertical: "top" },
  saveButton: { alignItems: "center", justifyContent: "center", minHeight: 48, borderRadius: radius.pill, marginTop: spacing.sm },
});
