import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { MaterialIcons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import { useTheme } from "@/contexts/ThemeContext";
import { typography } from "@/constants/theme";
import type { Theme } from "@/constants/colors";
import { Sheet } from "@/components/ui/Sheet";
import { DoorwayIllustration } from "@/components/property/DoorwayIllustration";
import { AppUpdatesRow } from "@/updates/UpdateNotice";
import { pickProfilePhoto } from "@/services/profile-photo";
import { AccountRow } from "./AccountRow";

type SheetName =
  | "photo"
  | "booking"
  | "hosting"
  | "privacy"
  | "guidelines"
  | "logout"
  | null;
export type ProfileHomeProps = {
  signedIn: boolean;
  loading: boolean;
  refreshing: boolean;
  profileError: boolean;
  fullName: string;
  email: string;
  phone: string;
  photo?: string | null;
  photoBusy: boolean;
  department: string;
  matricNumber: string;
  university: string;
  complete: boolean;
  savedCount?: number;
  bookingCount?: number;
  savedError: boolean;
  bookingsError: boolean;
  biometricEnabled: boolean;
  isHostAccount: boolean;
  version: string;
  signingOut: boolean;
  onRefresh: () => void;
  onEdit: () => void;
  onPhotoSelected: (photoUri: string) => Promise<void>;
  onSaved: () => void;
  onBookings: () => void;
  onRoommates: () => void;
  onNotifications: () => void;
  onBiometrics: () => void;
  onLogin: () => void;
  onSignup: () => void;
  onHostLogin: () => void;
  onHostSignup: () => void;
  onLogout: () => void;
};

export function ProfileHome(p: ProfileHomeProps) {
  const { theme, isDark, setTheme } = useTheme();
  const s = useMemo(() => styles(theme), [theme]);
  const [sheet, setSheet] = useState<SheetName>(null);
  const [failedPhoto, setFailedPhoto] = useState<string>();
  const [photoPicking, setPhotoPicking] = useState(false);
  const photoBusy = p.photoBusy || photoPicking;
  const initials =
    p.fullName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "K";
  const close = () => {
    if (!p.signingOut && !photoBusy) setSheet(null);
  };
  const choosePhoto = async (source: "gallery" | "camera") => {
    if (photoBusy) return;
    setSheet(null);
    setPhotoPicking(true);
    try {
      const uri = await pickProfilePhoto(source);
      if (uri) await p.onPhotoSelected(uri);
    } catch {
      Toast.show({
        type: "error",
        text1: "Couldn’t choose that photo",
        text2: "Try another photo or use the other option.",
      });
    } finally {
      setPhotoPicking(false);
    }
  };
  const primary = (label: string, action: () => void, busy = false) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: busy, busy }}
      disabled={busy}
      onPress={action}
      style={({ pressed }) => [
        s.primary,
        { opacity: pressed || busy ? 0.7 : 1 },
      ]}
    >
      <Text style={s.primaryText}>{label}</Text>
      {busy ? (
        <ActivityIndicator color={theme.buttonText} size="small" />
      ) : (
        <MaterialIcons
          name="arrow-forward"
          size={18}
          color={theme.buttonText}
        />
      )}
    </Pressable>
  );
  const heading = (label: string) => (
    <Text style={s.sectionLabel}>{label}</Text>
  );
  const shortcut = (
    icon: "favorite-border" | "event-note",
    title: string,
    count: number | undefined,
    failed: boolean,
    onPress: () => void,
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={
        failed
          ? "Count unavailable. Open to retry."
          : count === undefined
            ? "Loading count"
            : count + (count === 1 ? " item" : " items")
      }
      onPress={onPress}
      style={({ pressed }) => [s.shortcut, pressed && s.pressed]}
    >
      <View style={s.shortcutTop}>
        <MaterialIcons name={icon} size={21} color={theme.accent} />
        <MaterialIcons name="north-east" size={16} color={theme.textTertiary} />
      </View>
      <View style={s.shortcutBottom}>
        <Text style={s.shortcutCount}>
          {failed || count === undefined ? "—" : count}
        </Text>
        <Text style={s.shortcutLabel}>{title}</Text>
      </View>
      {failed && <Text style={s.countError}>Tap to refresh</Text>}
    </Pressable>
  );
  const sheetLabel = (
    {
      booking: "Booking guide",
      photo: "Profile photo",
      hosting: "Hosting with Kampus",
      privacy: "Privacy and account details",
      guidelines: "Using Kampus",
      logout: "Sign out",
    } as const
  )[sheet || "booking"];

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={s.screen}>
      <View style={s.header}>
        <View style={s.flex}>
          <Text style={s.eyebrow}>MY KAMPUS</Text>
          <Text style={s.pageTitle}>Your corner.</Text>
        </View>
        {p.signedIn && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open notifications"
            onPress={p.onNotifications}
            style={({ pressed }) => [s.headerButton, pressed && s.pressed]}
          >
            <MaterialIcons
              name="notifications-none"
              color={theme.text}
              size={24}
            />
          </Pressable>
        )}
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={s.content}
        refreshControl={
          p.signedIn ? (
            <RefreshControl
              refreshing={p.refreshing}
              onRefresh={p.onRefresh}
              tintColor={theme.accent}
              colors={[theme.accent]}
            />
          ) : undefined
        }
      >
        {p.profileError && p.signedIn && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Refresh profile"
            onPress={p.onRefresh}
            style={s.refreshNote}
          >
            <MaterialIcons name="sync-problem" size={18} color={theme.accent} />
            <Text style={s.refreshText}>
              Your latest details couldn’t load. Tap to retry.
            </Text>
            <MaterialIcons name="refresh" size={18} color={theme.accent} />
          </Pressable>
        )}
        {p.loading && !p.fullName ? (
          <View style={s.loadingCard}>
            <ActivityIndicator color={theme.accent} />
            <Text style={s.body}>Getting your corner ready…</Text>
          </View>
        ) : p.signedIn ? (
          <>
            <View style={s.identity}>
              <View
                pointerEvents="none"
                accessible={false}
                importantForAccessibility="no-hide-descendants"
                style={s.identityPattern}
              >
                <View style={s.archOne} />
                <View style={s.archTwo} />
                <View style={s.archThree} />
                <View style={s.patternDot} />
              </View>
              <View style={s.identityTop}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Choose profile photo"
                  accessibilityHint="Opens camera and gallery options"
                  accessibilityState={{ disabled: photoBusy, busy: photoBusy }}
                  disabled={photoBusy}
                  onPress={() => setSheet("photo")}
                  style={({ pressed }) => [s.avatarRing, pressed && s.pressed]}
                >
                  {!!p.photo && failedPhoto !== p.photo ? (
                    <Image
                      source={{ uri: p.photo }}
                      contentFit="cover"
                      style={s.avatar}
                      onError={() => setFailedPhoto(p.photo!)}
                    />
                  ) : (
                    <View style={[s.avatar, s.initialsBackground]}>
                      <Text style={s.initials}>{initials}</Text>
                    </View>
                  )}
                  <View style={s.camera}>
                    {photoBusy ? (
                      <ActivityIndicator size="small" color="#213B2D" />
                    ) : (
                      <MaterialIcons
                        name="photo-camera"
                        size={14}
                        color="#213B2D"
                      />
                    )}
                  </View>
                </Pressable>
                <View style={s.identityRole}>
                  <MaterialIcons
                    name={p.isHostAccount ? "apartment" : "school"}
                    size={15}
                    color="#E5C2A9"
                  />
                  <Text style={s.identityRoleText}>
                    {p.isHostAccount ? "HOST ACCOUNT" : "STUDENT ACCOUNT"}
                  </Text>
                </View>
              </View>
              <Text style={s.name}>{p.fullName || "Your Kampus profile"}</Text>
              {!!(p.email || p.phone) && (
                <Text style={s.contact}>{p.email || p.phone}</Text>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Edit profile"
                onPress={p.onEdit}
                style={({ pressed }) => [s.editButton, pressed && s.pressed]}
              >
                <Text style={s.editButtonText}>
                  {p.complete ? "Edit profile" : "Complete your profile"}
                </Text>
                <MaterialIcons name="arrow-forward" size={18} color="#213B2D" />
              </Pressable>
            </View>
            {!p.isHostAccount && (
              <View style={s.academic}>
                <View style={s.academicIcon}>
                  <MaterialIcons
                    name="school"
                    size={21}
                    color={theme.accentBlue}
                  />
                </View>
                <View style={s.flex}>
                  <Text style={s.academicTitle}>
                    {p.department || "A little more about you"}
                  </Text>
                  <Text style={s.academicSubtitle}>
                    {p.matricNumber
                      ? "Matric · " + p.matricNumber
                      : "Add your department and matric number."}
                  </Text>
                  {!!p.university && (
                    <Text style={s.academicSubtitle}>{p.university}</Text>
                  )}
                </View>
              </View>
            )}
            {!p.complete && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Complete student details"
                onPress={p.onEdit}
                style={s.completion}
              >
                <View style={s.completionDot} />
                <Text style={s.completionText}>
                  Finish your details to get ready for booking.
                </Text>
                <MaterialIcons
                  name="north-east"
                  size={15}
                  color={theme.accent}
                />
              </Pressable>
            )}
            {heading("YOUR STUDENT LIFE")}
            <View style={s.shortcuts}>
              {shortcut(
                "favorite-border",
                "Saved homes",
                p.savedCount,
                p.savedError,
                p.onSaved,
              )}
              {shortcut(
                "event-note",
                "Bookings",
                p.bookingCount,
                p.bookingsError,
                p.onBookings,
              )}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Roommates and conversations"
              onPress={p.onRoommates}
              style={({ pressed }) => [s.roommate, pressed && s.pressed]}
            >
              <View style={s.roommateArt} accessible={false}>
                <View style={s.personOne}>
                  <MaterialIcons
                    name="person-outline"
                    size={22}
                    color={theme.accentBlue}
                  />
                </View>
                <View style={s.personTwo}>
                  <MaterialIcons
                    name="person-outline"
                    size={22}
                    color={theme.accent}
                  />
                </View>
              </View>
              <View style={s.flex}>
                <Text style={s.rowTitle}>Find your people.</Text>
                <Text style={s.rowDescription}>Roommates & conversations</Text>
              </View>
              <MaterialIcons
                name="arrow-forward"
                size={18}
                color={theme.textSecondary}
              />
            </Pressable>
          </>
        ) : (
          <View style={s.guestCard}>
            <View style={s.guestTop}>
              <Text style={s.guestEyebrow}>A PLACE FOR YOU</Text>
              <DoorwayIllustration small />
            </View>
            <Text style={s.guestTitle}>
              Your next chapter{"\n"}starts here.
            </Text>
            <Text style={s.guestBody}>
              Save the spaces you love, meet a roommate, and keep your move in
              one place.
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Sign in to Kampus"
              onPress={p.onLogin}
              style={s.guestButton}
            >
              <Text style={s.editButtonText}>Sign in to Kampus</Text>
              <MaterialIcons name="arrow-forward" size={18} color="#213B2D" />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Create a student account"
              onPress={p.onSignup}
              style={s.guestSecondary}
            >
              <Text style={s.guestSecondaryText}>
                New around here? Create an account
              </Text>
            </Pressable>
          </View>
        )}

        {heading("MAKE IT FEEL LIKE YOU")}
        <View style={s.group}>
          <View style={s.appearanceTop}>
            <View style={s.appearanceIcon}>
              <MaterialIcons
                name="palette"
                size={21}
                color={theme.accentBlue}
              />
            </View>
            <View style={s.flex}>
              <Text style={s.rowTitle}>Appearance</Text>
              <Text style={s.rowDescription}>
                A lighter day. A calmer night.
              </Text>
            </View>
          </View>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Appearance"
            style={s.themeOptions}
          >
            {[false, true].map((dark) => (
              <Pressable
                key={String(dark)}
                accessibilityRole="radio"
                accessibilityLabel={dark ? "Dark theme" : "Light theme"}
                accessibilityState={{ checked: dark === isDark }}
                aria-checked={dark === isDark}
                onPress={() => setTheme(dark)}
                style={({ pressed }) => [
                  s.themeOption,
                  dark === isDark && s.themeSelected,
                  pressed && s.pressed,
                ]}
              >
                <MaterialIcons
                  name={dark ? "dark-mode" : "light-mode"}
                  size={18}
                  color={dark === isDark ? theme.accent : theme.textSecondary}
                />
                <Text
                  style={[
                    s.themeLabel,
                    {
                      color: dark === isDark ? theme.text : theme.textSecondary,
                    },
                  ]}
                >
                  {dark ? "Dark" : "Light"}
                </Text>
                {dark === isDark && <View style={s.themeDot} />}
              </Pressable>
            ))}
          </View>
          {p.signedIn && (
            <AccountRow
              title="Notifications"
              description="Bookings, inspections and conversations"
              icon="notifications-none"
              onPress={p.onNotifications}
              last={Platform.OS === "web"}
            />
          )}
          {p.signedIn && Platform.OS !== "web" && (
            <AccountRow
              title="Biometric unlock"
              description={
                p.biometricEnabled
                  ? "Enabled on this device"
                  : "Set up fingerprint or face unlock"
              }
              icon="fingerprint"
              onPress={p.onBiometrics}
              last
            />
          )}
          <AppUpdatesRow />
        </View>

        {heading("A LITTLE GUIDANCE")}
        <View style={s.group}>
          <AccountRow
            title="Booking & inspection guide"
            description="From your first payment to your keys"
            icon="key"
            tone="clay"
            onPress={() => setSheet("booking")}
          />
          <AccountRow
            title="Privacy & account details"
            description="Understand the information in your profile"
            icon="lock-outline"
            onPress={() => setSheet("privacy")}
          />
          <AccountRow
            title="Using Kampus"
            description="A few things to keep in mind"
            icon="description"
            onPress={() => setSheet("guidelines")}
            last
          />
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Hosting with Kampus"
          onPress={() => setSheet("hosting")}
          style={({ pressed }) => [s.hostCard, pressed && s.pressed]}
        >
          <View style={s.hostIcon}>
            <MaterialIcons name="apartment" size={25} color={theme.accent} />
          </View>
          <View style={s.flex}>
            <Text style={s.rowTitle}>
              {p.isHostAccount
                ? "Back to your host account"
                : "Have a space to share?"}
            </Text>
            <Text style={s.rowDescription}>
              {p.isHostAccount
                ? "Open your landlord dashboard"
                : "Explore hosting with a separate Agent / Landlord account."}
            </Text>
          </View>
          <MaterialIcons name="north-east" size={19} color={theme.accent} />
        </Pressable>

        {p.signedIn && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sign out"
            onPress={() => setSheet("logout")}
            style={({ pressed }) => [s.signOut, pressed && s.pressed]}
          >
            <MaterialIcons
              name="logout"
              size={18}
              color={theme.textSecondary}
            />
            <Text style={s.signOutText}>Sign out</Text>
          </Pressable>
        )}
        <View style={s.footer}>
          <Text style={s.footerBrand}>
            kampus<Text style={{ color: theme.accent }}>.</Text>
          </Text>
          <Text style={s.footerCaption}>Find your space. Feel at home.</Text>
          <Text style={s.version}>Version {p.version}</Text>
        </View>
      </ScrollView>

      <Sheet
        visible={sheet !== null}
        onClose={close}
        label={sheetLabel}
        closeButton
        compact={sheet === "logout" || sheet === "hosting" || sheet === "photo"}
        fitContent={sheet === "photo"}
      >
        <ScrollView contentContainerStyle={s.sheetContent}>
          {sheet === "photo" ? (
            <>
              <View style={s.sheetIcon}>
                <MaterialIcons
                  name="photo-camera"
                  size={29}
                  color={theme.accent}
                />
              </View>
              <Text style={s.sheetEyebrow}>PROFILE PHOTO</Text>
              <Text style={s.sheetTitle}>Choose your photo.</Text>
              <Text style={s.body}>
                Pick a photo from your gallery or take one now. It will appear
                on your Kampus profile.
              </Text>
              <View style={s.photoOptions}>
                <AccountRow
                  title="Choose from gallery"
                  description="Select a photo already on your device"
                  icon="photo-library"
                  onPress={() => void choosePhoto("gallery")}
                  busy={photoBusy}
                />
                <AccountRow
                  title="Take a photo"
                  description="Use your camera"
                  icon="photo-camera"
                  onPress={() => void choosePhoto("camera")}
                  busy={photoBusy}
                  last
                />
              </View>
            </>
          ) : sheet === "booking" ? (
            <>
              <View style={s.guideArt}>
                <DoorwayIllustration small />
                <View style={s.guideCopy}>
                  <Text style={s.guideEyebrow}>YOUR MOVE, STEP BY STEP</Text>
                  <Text style={s.guideTitle}>
                    From booking{"\n"}to belonging.
                  </Text>
                </View>
              </View>
              <Text style={s.body}>
                Your booking keeps payment, inspection and any dispute updates
                together.
              </Text>
              {[
                {
                  n: "01",
                  title: "Make your booking",
                  body: "Review the room and its costs. After payment is confirmed, follow its status in Bookings.",
                },
                {
                  n: "02",
                  title: "Take a proper look",
                  body: "Inspect the room and receive the keys before sharing your private inspection code with the landlord.",
                },
                {
                  n: "03",
                  title: "Approve your move-in",
                  body: "The landlord verifies your code. Kampus then processes payout when the required checks pass.",
                },
              ].map((step) => (
                <View style={s.guideStep} key={step.n}>
                  <View style={s.stepBadge}>
                    <Text style={s.stepNumber}>{step.n}</Text>
                  </View>
                  <View style={s.flex}>
                    <Text style={s.rowTitle}>{step.title}</Text>
                    <Text style={s.body}>{step.body}</Text>
                  </View>
                </View>
              ))}
              <View style={s.guideNote}>
                <MaterialIcons
                  name="schedule"
                  size={20}
                  color={theme.accentBlue}
                />
                <Text style={[s.body, s.flex]}>
                  You have 3 calendar days from your move-in date to inspect.
                  After the deadline, you can buy up to four one-day extensions
                  at ₦1,000 each, to a maximum of 7 calendar days.
                </Text>
              </View>
              <Text style={s.body}>
                Something doesn’t match the listing? Open a dispute from your
                booking before approving move-in. The deadline alone does not
                approve payout.
              </Text>
              <Text style={s.smallPrint}>
                Kampus manages landlord payouts. Flutterwave processes payments
                and does not provide escrow.
              </Text>
            </>
          ) : sheet === "hosting" ? (
            <>
              <View style={s.sheetIcon}>
                <MaterialIcons
                  name="apartment"
                  size={29}
                  color={theme.accent}
                />
              </View>
              <Text style={s.sheetEyebrow}>ROOM FOR SOMETHING MORE</Text>
              <Text style={s.sheetTitle}>
                {p.isHostAccount
                  ? "Welcome back, host."
                  : "Make room for students."}
              </Text>
              <Text style={s.body}>
                {p.isHostAccount
                  ? "Return to your landlord dashboard to manage your units, bookings and payout details."
                  : "List rooms and flats, speak with students, and manage bookings from a separate Agent / Landlord account."}
              </Text>
              {p.signedIn && !p.isHostAccount && (
                <View style={s.guideNote}>
                  <MaterialIcons
                    name="info-outline"
                    size={19}
                    color={theme.accentBlue}
                  />
                  <Text style={[s.body, s.flex]}>
                    Continuing signs you out of your student account. You can
                    then sign in with your Agent / Landlord account.
                  </Text>
                </View>
              )}
              {primary(
                p.isHostAccount
                  ? "Open landlord dashboard"
                  : "Continue to Agent / Landlord sign in",
                () => {
                  setSheet(null);
                  p.onHostLogin();
                },
              )}
              {!p.signedIn && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Create Agent / Landlord account"
                  onPress={() => {
                    setSheet(null);
                    p.onHostSignup();
                  }}
                  style={s.secondary}
                >
                  <Text style={s.secondaryText}>Create an Agent / Landlord account</Text>
                </Pressable>
              )}
            </>
          ) : sheet === "privacy" ? (
            <>
              <View style={s.sheetIcon}>
                <MaterialIcons
                  name="lock-outline"
                  size={29}
                  color={theme.accent}
                />
              </View>
              <Text style={s.sheetEyebrow}>YOUR INFORMATION</Text>
              <Text style={s.sheetTitle}>
                Know what’s in{"\n"}your profile.
              </Text>
              <Text style={s.body}>
                Your profile contains your name, photo and contact details,
                along with your department and matric number. Review these in
                Edit profile and keep them up to date.
              </Text>
              <Text style={s.body}>
                Keep your password and verification codes private. Your
                booking’s inspection code should only be shared with the
                landlord after you inspect the room and receive the keys.
              </Text>
              <Text style={s.smallPrint}>
                This is an account overview, not a full privacy policy.
              </Text>
              {p.signedIn &&
                primary("Review my profile", () => {
                  setSheet(null);
                  p.onEdit();
                })}
            </>
          ) : sheet === "guidelines" ? (
            <>
              <View style={s.sheetIcon}>
                <MaterialIcons
                  name="description"
                  size={29}
                  color={theme.accent}
                />
              </View>
              <Text style={s.sheetEyebrow}>GOOD TO KNOW</Text>
              <Text style={s.sheetTitle}>
                A better experience,{"\n"}together.
              </Text>
              {[
                [
                  "Be yourself.",
                  "Keep your profile accurate and communicate respectfully with landlords and other students.",
                ],
                [
                  "Know your space.",
                  "Read the listing and house rules. Confirm the room, facilities and keys during inspection.",
                ],
                [
                  "Keep track.",
                  "Use your booking for payment updates, inspection extensions and disputes.",
                ],
              ].map(([title, body]) => (
                <View key={title} style={s.guideline}>
                  <Text style={s.rowTitle}>{title}</Text>
                  <Text style={s.body}>{body}</Text>
                </View>
              ))}
              <Text style={s.smallPrint}>
                These are practical tips for using Kampus, not a replacement for
                the terms of your booking.
              </Text>
            </>
          ) : sheet === "logout" ? (
            <>
              <View style={s.sheetIcon}>
                <MaterialIcons name="logout" size={29} color={theme.accent} />
              </View>
              <Text style={s.sheetEyebrow}>SEE YOU AROUND</Text>
              <Text style={s.sheetTitle}>Heading out?</Text>
              <Text style={s.body}>
                You’ll be signed out on this device. Your saved homes and
                bookings will be here when you sign back in.
              </Text>
              {primary(
                p.signingOut ? "Signing out…" : "Yes, sign me out",
                p.onLogout,
                p.signingOut,
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Stay signed in"
                onPress={close}
                disabled={p.signingOut}
                style={s.secondary}
              >
                <Text style={s.secondaryText}>Stay signed in</Text>
              </Pressable>
            </>
          ) : null}
        </ScrollView>
      </Sheet>
    </SafeAreaView>
  );
}

const font = typography.fonts;
const styles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.background },
    flex: { flex: 1, minWidth: 0 },
    pressed: { opacity: 0.72 },
    header: {
      paddingHorizontal: 22,
      paddingTop: 14,
      paddingBottom: 18,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    eyebrow: {
      fontFamily: font.bold,
      fontSize: 9,
      lineHeight: 16,
      letterSpacing: 2,
      color: t.accent,
    },
    pageTitle: {
      fontFamily: font.bold,
      fontSize: 30,
      lineHeight: 39,
      letterSpacing: -1.2,
      color: t.text,
      marginTop: 3,
    },
    headerButton: {
      width: 46,
      height: 46,
      borderRadius: 23,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    content: {
      paddingHorizontal: 22,
      paddingBottom: 26,
      maxWidth: 640,
      width: "100%",
      alignSelf: "center",
    },
    identity: {
      backgroundColor: "#213B2D",
      padding: 23,
      borderRadius: 27,
      overflow: "hidden",
    },
    identityPattern: {
      position: "absolute",
      right: -55,
      top: -32,
      width: 225,
      height: 285,
      transform: [{ rotate: "-20deg" }],
      opacity: 0.6,
    },
    archOne: {
      position: "absolute",
      width: 220,
      height: 260,
      borderWidth: 1,
      borderColor: "#47604D",
      borderTopLeftRadius: 120,
      borderTopRightRadius: 120,
    },
    archTwo: {
      position: "absolute",
      top: 18,
      left: 18,
      width: 184,
      height: 250,
      borderWidth: 1,
      borderColor: "#47604D",
      borderTopLeftRadius: 100,
      borderTopRightRadius: 100,
    },
    archThree: {
      position: "absolute",
      top: 36,
      left: 36,
      width: 148,
      height: 235,
      borderWidth: 1,
      borderColor: "#47604D",
      borderTopLeftRadius: 80,
      borderTopRightRadius: 80,
    },
    patternDot: {
      position: "absolute",
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: "#CF936F",
      left: 34,
      top: 112,
    },
    identityTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 14,
      marginBottom: 18,
    },
    avatarRing: {
      padding: 4,
      borderRadius: 42,
      borderWidth: 1,
      borderColor: "#8A9D83",
    },
    avatar: { width: 68, height: 68, borderRadius: 34 },
    initialsBackground: {
      backgroundColor: "#E5D8BD",
      alignItems: "center",
      justifyContent: "center",
    },
    initials: { fontFamily: font.bold, fontSize: 24, color: "#213B2D" },
    camera: {
      position: "absolute",
      bottom: 0,
      right: -1,
      width: 25,
      height: 25,
      borderRadius: 13,
      backgroundColor: "#F5F0E6",
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 2,
      borderColor: "#213B2D",
    },
    identityRole: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      flexShrink: 1,
      backgroundColor: "#2C4837",
      borderRadius: 30,
      paddingVertical: 8,
      paddingHorizontal: 11,
    },
    identityRoleText: {
      fontFamily: font.semiBold,
      color: "#E5C2A9",
      fontSize: 8,
      letterSpacing: 0.9,
      lineHeight: 14,
      flexShrink: 1,
    },
    name: {
      fontFamily: font.bold,
      fontSize: 27,
      lineHeight: 36,
      letterSpacing: -0.7,
      color: "#F5F0E6",
    },
    contact: {
      fontFamily: font.regular,
      fontSize: 12,
      lineHeight: 21,
      color: "#C3CFC2",
      marginTop: 5,
    },
    editButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
      backgroundColor: "#F5F0E6",
      minHeight: 46,
      borderRadius: 14,
      paddingHorizontal: 16,
      paddingVertical: 12,
      marginTop: 22,
    },
    editButtonText: {
      fontFamily: font.semiBold,
      fontSize: 12,
      lineHeight: 19,
      color: "#213B2D",
      flexShrink: 1,
    },
    academic: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 4,
      paddingVertical: 19,
    },
    academicIcon: {
      width: 38,
      height: 38,
      borderRadius: 13,
      backgroundColor: t.accentBlueLight,
      alignItems: "center",
      justifyContent: "center",
    },
    academicTitle: {
      fontFamily: font.semiBold,
      fontSize: 12,
      lineHeight: 20,
      color: t.text,
    },
    academicSubtitle: {
      fontFamily: font.regular,
      fontSize: 11,
      lineHeight: 18,
      color: t.textSecondary,
      marginTop: 3,
    },
    completion: {
      flexDirection: "row",
      gap: 8,
      alignItems: "center",
      backgroundColor: t.accentLight,
      padding: 13,
      borderRadius: 12,
      minHeight: 48,
    },
    completionDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: t.accent,
    },
    completionText: {
      fontFamily: font.medium,
      color: t.accentText,
      fontSize: 11,
      lineHeight: 18,
      flex: 1,
    },
    sectionLabel: {
      fontFamily: font.bold,
      fontSize: 9,
      lineHeight: 16,
      letterSpacing: 1.6,
      color: t.textSecondary,
      marginTop: 25,
      marginBottom: 12,
      marginLeft: 2,
    },
    shortcuts: { flexDirection: "row", gap: 12 },
    shortcut: {
      flex: 1,
      backgroundColor: t.surface,
      borderRadius: 20,
      padding: 17,
      borderWidth: 1,
      borderColor: t.borderLight,
      minHeight: 112,
    },
    shortcutTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 17,
    },
    shortcutBottom: {
      flexDirection: "row",
      alignItems: "baseline",
      flexWrap: "wrap",
      gap: 8,
    },
    shortcutCount: {
      fontFamily: font.bold,
      color: t.text,
      fontSize: 24,
      lineHeight: 31,
    },
    shortcutLabel: {
      fontFamily: font.medium,
      color: t.textSecondary,
      fontSize: 11,
      lineHeight: 18,
    },
    countError: {
      fontFamily: font.regular,
      color: t.accent,
      fontSize: 10,
      marginTop: 4,
    },
    roommate: {
      flexDirection: "row",
      alignItems: "center",
      gap: 13,
      backgroundColor: t.surfaceVariant,
      borderRadius: 18,
      padding: 15,
      marginTop: 12,
    },
    roommateArt: { width: 58, height: 46, justifyContent: "center" },
    personOne: {
      width: 36,
      height: 40,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      borderBottomLeftRadius: 10,
      borderBottomRightRadius: 10,
      backgroundColor: t.accentBlueLight,
      alignItems: "center",
      justifyContent: "center",
      transform: [{ rotate: "-10deg" }],
      borderWidth: 2,
      borderColor: t.surfaceVariant,
    },
    personTwo: {
      position: "absolute",
      left: 24,
      top: 6,
      width: 34,
      height: 40,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      borderBottomLeftRadius: 10,
      borderBottomRightRadius: 10,
      backgroundColor: t.accentLight,
      alignItems: "center",
      justifyContent: "center",
      transform: [{ rotate: "10deg" }],
      borderWidth: 2,
      borderColor: t.surfaceVariant,
    },
    rowTitle: {
      fontFamily: font.semiBold,
      fontSize: 13,
      lineHeight: 20,
      color: t.text,
    },
    rowDescription: {
      fontFamily: font.regular,
      fontSize: 11,
      lineHeight: 18,
      color: t.textSecondary,
      marginTop: 3,
    },
    group: {
      backgroundColor: t.surface,
      borderRadius: 21,
      borderWidth: 1,
      borderColor: t.borderLight,
      overflow: "hidden",
    },
    appearanceTop: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 17,
      paddingBottom: 14,
    },
    appearanceIcon: {
      width: 39,
      height: 39,
      borderRadius: 13,
      backgroundColor: t.accentBlueLight,
      alignItems: "center",
      justifyContent: "center",
    },
    themeOptions: {
      marginHorizontal: 17,
      marginBottom: 17,
      padding: 4,
      flexDirection: "row",
      gap: 4,
      borderRadius: 16,
      backgroundColor: t.surfaceVariant,
    },
    themeOption: {
      flex: 1,
      minHeight: 44,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: "transparent",
    },
    themeSelected: { backgroundColor: t.surface, borderColor: t.border },
    themeLabel: { fontFamily: font.semiBold, fontSize: 12 },
    themeDot: {
      width: 5,
      height: 5,
      borderRadius: 3,
      backgroundColor: t.accent,
    },
    hostCard: {
      marginTop: 28,
      padding: 18,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: 20,
      flexDirection: "row",
      alignItems: "center",
      gap: 13,
      backgroundColor: t.surfaceVariant,
    },
    hostIcon: {
      width: 43,
      height: 49,
      borderTopLeftRadius: 23,
      borderTopRightRadius: 23,
      borderBottomLeftRadius: 10,
      borderBottomRightRadius: 10,
      backgroundColor: t.accentLight,
      alignItems: "center",
      justifyContent: "center",
    },
    signOut: {
      alignSelf: "center",
      flexDirection: "row",
      alignItems: "center",
      gap: 9,
      minHeight: 48,
      paddingHorizontal: 20,
      marginTop: 22,
    },
    signOutText: {
      fontFamily: font.medium,
      color: t.textSecondary,
      fontSize: 12,
    },
    footer: { alignItems: "center", paddingTop: 18, gap: 5 },
    footerBrand: {
      fontFamily: font.extraBold,
      color: t.text,
      fontSize: 25,
      letterSpacing: -1,
    },
    footerCaption: {
      fontFamily: font.regular,
      color: t.textSecondary,
      fontSize: 10,
      lineHeight: 18,
    },
    version: {
      fontFamily: font.regular,
      color: t.textTertiary,
      fontSize: 9,
      lineHeight: 16,
      marginTop: 4,
    },
    guestCard: {
      padding: 24,
      borderRadius: 27,
      backgroundColor: "#213B2D",
      overflow: "hidden",
    },
    guestTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    guestEyebrow: {
      fontFamily: font.bold,
      color: "#E5C2A9",
      fontSize: 9,
      letterSpacing: 1.2,
      flex: 1,
      lineHeight: 18,
    },
    guestTitle: {
      fontFamily: font.bold,
      color: "#F5F0E6",
      fontSize: 28,
      lineHeight: 37,
      letterSpacing: -1,
      marginTop: 12,
    },
    guestBody: {
      fontFamily: font.regular,
      color: "#C3CFC2",
      fontSize: 13,
      lineHeight: 23,
      marginTop: 14,
    },
    guestButton: {
      minHeight: 48,
      backgroundColor: "#F5F0E6",
      borderRadius: 14,
      padding: 15,
      marginTop: 23,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    guestSecondary: {
      minHeight: 46,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 9,
    },
    guestSecondaryText: {
      color: "#E5C2A9",
      fontFamily: font.medium,
      fontSize: 11,
      lineHeight: 19,
      textAlign: "center",
    },
    body: {
      fontFamily: font.regular,
      color: t.textSecondary,
      fontSize: 13,
      lineHeight: 23,
    },
    loadingCard: {
      minHeight: 270,
      borderRadius: 27,
      backgroundColor: t.surfaceVariant,
      alignItems: "center",
      justifyContent: "center",
      gap: 15,
    },
    refreshNote: {
      backgroundColor: t.accentLight,
      padding: 13,
      marginBottom: 16,
      borderRadius: 15,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    refreshText: {
      fontFamily: font.medium,
      color: t.accentText,
      fontSize: 11,
      lineHeight: 18,
      flex: 1,
    },
    sheetContent: { padding: 24, paddingTop: 8, paddingBottom: 30, gap: 19 },
    photoOptions: {
      marginTop: 12,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: t.borderLight,
      backgroundColor: t.surface,
      overflow: "hidden",
    },
    sheetIcon: {
      width: 58,
      height: 63,
      borderTopLeftRadius: 29,
      borderTopRightRadius: 29,
      borderBottomLeftRadius: 14,
      borderBottomRightRadius: 14,
      backgroundColor: t.accentLight,
      alignItems: "center",
      justifyContent: "center",
    },
    sheetEyebrow: {
      fontFamily: font.bold,
      color: t.accent,
      fontSize: 9,
      letterSpacing: 1.4,
      lineHeight: 16,
    },
    sheetTitle: {
      fontFamily: font.bold,
      color: t.text,
      fontSize: 29,
      lineHeight: 38,
      letterSpacing: -0.8,
    },
    primary: {
      backgroundColor: t.primary,
      minHeight: 52,
      borderRadius: 15,
      paddingHorizontal: 17,
      paddingVertical: 14,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 12,
    },
    primaryText: {
      fontFamily: font.semiBold,
      color: t.buttonText,
      fontSize: 12,
      lineHeight: 20,
      textAlign: "center",
      flexShrink: 1,
    },
    secondary: {
      minHeight: 44,
      alignItems: "center",
      justifyContent: "center",
    },
    secondaryText: {
      fontFamily: font.semiBold,
      color: t.textSecondary,
      fontSize: 12,
      lineHeight: 20,
    },
    guideArt: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 9,
      alignItems: "center",
      backgroundColor: "#213B2D",
      padding: 15,
      borderRadius: 22,
    },
    guideCopy: { flexGrow: 1, flexBasis: 140, minWidth: 140 },
    guideEyebrow: {
      color: "#E5C2A9",
      fontFamily: font.bold,
      fontSize: 8,
      lineHeight: 15,
      letterSpacing: 1,
    },
    guideTitle: {
      color: "#F5F0E6",
      fontFamily: font.bold,
      fontSize: 22,
      lineHeight: 29,
      letterSpacing: -0.6,
      marginTop: 10,
    },
    guideStep: { flexDirection: "row", gap: 14 },
    stepBadge: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: t.accentLight,
      alignItems: "center",
      justifyContent: "center",
    },
    stepNumber: { color: t.accent, fontFamily: font.bold, fontSize: 11 },
    guideNote: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 10,
      padding: 16,
      borderRadius: 17,
      backgroundColor: t.accentBlueLight,
    },
    smallPrint: {
      fontFamily: font.regular,
      fontSize: 11,
      lineHeight: 19,
      color: t.textSecondary,
    },
    guideline: { gap: 6 },
  });
