import React, { useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type ScrollViewInstance,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { Image } from "expo-image";
import { MaterialIcons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useReducedMotion } from "react-native-reanimated";
import { useTheme } from "@/contexts/ThemeContext";
import { typography } from "@/constants/theme";
import type { Theme } from "@/constants/colors";
import type { Lodge } from "@/types/lodge.types";
import { useGetLandlordReviewsQuery } from "@/api/bookings.api";
import { accommodationCategoryLabel, FUTMINNA_AREAS } from "@/utils/constants";
import { formatCurrency } from "@/utils/formatters";
import type { unitAvailability } from "@/utils/booking-state";
import { Sheet } from "@/components/ui/Sheet";
import { DoorwayIllustration } from "./DoorwayIllustration";

type Icon = keyof typeof MaterialIcons.glyphMap;
type Props = {
  lodge: Lodge;
  availability: ReturnType<typeof unitAvailability>;
  saved: boolean;
  saving: boolean;
  hasBooking: boolean;
  isLandlord: boolean;
  checkingBooking: boolean;
  bookingCheckFailed: boolean;
  onRetryBooking: () => void;
  onBack: () => void;
  onSave: () => void;
  onShare: () => void;
  onMaps: () => void;
  onContact: (channel: "whatsapp" | "phone" | "email") => void;
  onReserve: (date: string, notes: string) => void;
};

function amenityIcon(name: string): Icon {
  const value = name.toLowerCase();
  if (/internet|wifi|starlink/.test(value)) return "wifi";
  if (/electric|generator|meter|solar|power/.test(value)) return "bolt";
  if (/borehole|water/.test(value)) return "water-drop";
  if (/toilet|wc/.test(value)) return "wc";
  if (/bath|shower/.test(value)) return "shower";
  if (/wardrobe|closet/.test(value)) return "checkroom";
  if (/cabinet/.test(value)) return "storage";
  if (/kitchen/.test(value)) return "countertops";
  if (/fan/.test(value)) return "air";
  if (/air condition|ac-unit/.test(value)) return "ac-unit";
  if (/fenc|barb/.test(value)) return "fence";
  if (/security|guard|gateman|cctv/.test(value)) return "shield";
  if (/parking/.test(value)) return "local-parking";
  if (/pool/.test(value)) return "pool";
  if (/gym/.test(value)) return "fitness-center";
  return "check-circle-outline";
}

const dateValue = (date: Date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
const nextDate = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(12, 0, 0, 0);
  return date;
};

export function PropertyDetails(props: Props) {
  const {
    lodge,
    availability,
    saved,
    saving,
    hasBooking,
    isLandlord,
    checkingBooking,
    bookingCheckFailed,
  } = props;
  const { theme } = useTheme();
  const s = useMemo(() => styles(theme), [theme]);
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const [photo, setPhoto] = useState(0);
  const [gallery, setGallery] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [contact, setContact] = useState(false);
  const [reservation, setReservation] = useState(false);
  const [date, setDate] = useState(() => nextDate(7));
  const [datePicker, setDatePicker] = useState(false);
  const [notes, setNotes] = useState("");
  const [dateError, setDateError] = useState("");
  const galleryRef = useRef<ScrollViewInstance>(null);
  const images = useMemo(() => {
    const all = [...(lodge.images || [])];
    if (
      lodge.primaryImage?.url &&
      !all.some((i) => i.url === lodge.primaryImage?.url)
    )
      all.unshift(lodge.primaryImage);
    return all
      .filter((i) => i.url)
      .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
  }, [lodge.images, lodge.primaryImage]);
  const selectedPhoto = Math.min(photo, Math.max(0, images.length - 1));
  const area = FUTMINNA_AREAS.find(
    (a) => a.id === lodge.campusArea || a.name === lodge.campusArea,
  );
  const location = area?.name || lodge.campusArea || lodge.city;
  const building = [lodge.building?.name, lodge.unitLabel || null]
    .filter(Boolean)
    .join(" · ");
  const landlord = lodge.landlord;
  const { data: hostReviews = [] } = useGetLandlordReviewsQuery(
    landlord?.id || "",
    { skip: !landlord?.id },
  );
  const hasPhone = !!landlord?.phone && landlord.phone !== "N/A";
  const hasEmail = !!landlord?.email && landlord.email !== "N/A";
  const feeKnown =
    typeof lodge.serviceFee === "number" && Number.isFinite(lodge.serviceFee);
  const disabled =
    availability.actionDisabled || checkingBooking || bookingCheckFailed;
  const actionLabel = checkingBooking
    ? "Checking…"
    : bookingCheckFailed
      ? "Retry booking check"
      : availability.actionLabel;

  const iconButton = (
    icon: Icon,
    label: string,
    onPress: () => void,
    active = false,
    busy = false,
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: busy }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [
        s.iconButton,
        active && s.savedIcon,
        pressed && s.pressed,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={theme.accent} size="small" />
      ) : (
        <MaterialIcons
          name={icon}
          size={22}
          color={active ? theme.accent : theme.text}
        />
      )}
    </Pressable>
  );
  const primary = (label: string, onPress: () => void, disable = false) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disable }}
      disabled={disable}
      onPress={onPress}
      style={({ pressed }) => [
        s.primary,
        disable && s.disabled,
        pressed && s.pressed,
      ]}
    >
      <Text style={s.primaryText}>{label}</Text>
      {!disable && (
        <MaterialIcons
          name="arrow-forward"
          size={19}
          color={theme.buttonText}
        />
      )}
    </Pressable>
  );
  const sectionTitle = (eyebrow: string, title: string) => (
    <View style={s.sectionTitle}>
      <Text style={s.eyebrow}>{eyebrow}</Text>
      <Text style={s.heading}>{title}</Text>
    </View>
  );
  const openReservation = () => {
    if (bookingCheckFailed) {
      props.onRetryBooking();
      return;
    }
    if (hasBooking) {
      props.onReserve(dateValue(date), notes);
      return;
    }
    if (!disabled) setReservation(true);
  };
  const continueReservation = () => {
    if (
      Number.isNaN(date.getTime()) ||
      dateValue(date) < dateValue(new Date())
    ) {
      setDateError("Choose today or a future move-in date.");
      return;
    }
    if (disabled) {
      setReservation(false);
      return;
    }
    setReservation(false);
    props.onReserve(dateValue(date), notes.trim());
  };

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={s.screen}>
      <View style={s.nav}>
        {iconButton("arrow-back", "Back to homes", props.onBack)}
        <View style={s.navTitle}>
          <Text style={s.navEyebrow}>YOUR NEXT CHAPTER</Text>
          <Text style={s.navText}>The space, in detail.</Text>
        </View>
        {iconButton("ios-share", "Share this unit", props.onShare)}
        {iconButton(
          saved ? "favorite" : "favorite-border",
          saved ? "Unsave this unit" : "Save this unit",
          props.onSave,
          saved,
          saving,
        )}
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={s.content}
      >
        <View style={s.gallery}>
          {images.length ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                "Open photo " + (selectedPhoto + 1) + " of " + images.length
              }
              onPress={() => setGallery(true)}
              style={s.heroPhoto}
            >
              <PropertyPhoto
                uri={images[selectedPhoto].url}
                style={s.heroImage}
              />
              <View style={s.photoCaption}>
                <MaterialIcons name="photo-library" size={16} color="#F8F6F1" />
                <Text style={s.photoCaptionText}>
                  {selectedPhoto + 1} / {images.length}
                </Text>
                <MaterialIcons name="open-in-full" size={15} color="#F8F6F1" />
              </View>
            </Pressable>
          ) : (
            <View style={s.noPhotos}>
              <DoorwayIllustration small />
              <Text style={s.noPhotosTitle}>A space waiting to be seen.</Text>
              <Text style={s.noPhotosText}>
                The landlord hasn’t added photos yet.
              </Text>
            </View>
          )}
          {images.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={s.thumbnails}
            >
              {images.map((item, index) => (
                <Pressable
                  key={item.id || item.url}
                  accessibilityRole="button"
                  accessibilityLabel={"Show photo " + (index + 1)}
                  accessibilityState={{ selected: selectedPhoto === index }}
                  onPress={() => setPhoto(index)}
                  style={[s.thumb, selectedPhoto === index && s.selectedThumb]}
                >
                  <Image
                    source={{ uri: item.url }}
                    style={s.thumbImage}
                    contentFit="cover"
                  />
                </Pressable>
              ))}
            </ScrollView>
          )}
          {images.length > 0 && (
            <Text style={s.galleryNote}>
              Photos provided by the landlord · Tap to explore
            </Text>
          )}
        </View>

        <View style={s.summary}>
          <View style={s.flexRow}>
            <View style={s.locationLabel}>
              <MaterialIcons
                name="location-on"
                color={theme.accent}
                size={16}
              />
              <Text style={s.locationText}>
                {location || "Location not provided"}
              </Text>
            </View>
            <View
              style={[
                s.status,
                {
                  backgroundColor: availability.available
                    ? theme.successLight
                    : theme.surfaceVariant,
                },
              ]}
            >
              <View
                style={[
                  s.statusDot,
                  {
                    backgroundColor: availability.available
                      ? theme.success
                      : theme.textSecondary,
                  },
                ]}
              />
              <Text
                style={[
                  s.statusText,
                  {
                    color: availability.available
                      ? theme.success
                      : theme.textSecondary,
                  },
                ]}
              >
                {availability.label}
              </Text>
            </View>
          </View>
          <Text style={s.title}>{lodge.title}</Text>
          {!!building && <Text style={s.building}>{building}</Text>}
          <Text style={s.category}>
            {accommodationCategoryLabel(lodge.category)}
          </Text>
          <View style={s.priceRow}>
            <View>
              <Text style={s.eyebrow}>ANNUAL RENT</Text>
              <View style={s.baseline}>
                <Text style={s.price}>{formatCurrency(lodge.rent)}</Text>
                <Text style={s.perYear}>/ year</Text>
              </View>
            </View>
            <View style={s.priceMark}>
              <MaterialIcons name="door-front" size={25} color={theme.accent} />
            </View>
          </View>
          <View style={s.facts}>
            <View style={s.fact}>
              <MaterialIcons
                name="meeting-room"
                size={20}
                color={theme.accentBlue}
              />
              <Text style={s.factValue}>
                {lodge.numberOfRooms != null
                  ? lodge.numberOfRooms +
                    (lodge.numberOfRooms === 1 ? " room" : " rooms")
                  : "Room count unlisted"}
              </Text>
            </View>
            <View style={s.factDivider} />
            <View style={s.fact}>
              <MaterialIcons
                name="people-outline"
                size={21}
                color={theme.accentBlue}
              />
              <Text style={s.factValue}>
                {lodge.capacity > 0
                  ? "Up to " +
                    lodge.capacity +
                    (lodge.capacity === 1 ? " person" : " people")
                  : "Capacity unlisted"}
              </Text>
            </View>
          </View>
        </View>

        <View style={s.section}>
          {sectionTitle("MAKE YOURSELF AT HOME", "About this space")}
          <Text style={s.body} numberOfLines={expanded ? undefined : 4}>
            {lodge.description?.trim() ||
              "The landlord hasn’t added a description yet. Get in touch to ask about the room."}
          </Text>
          {lodge.description?.length > 180 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                expanded
                  ? "Read less about this space"
                  : "Read more about this space"
              }
              accessibilityState={{ expanded }}
              onPress={() => setExpanded(!expanded)}
              style={s.textButton}
            >
              <Text style={s.textButtonLabel}>
                {expanded ? "Read less" : "Read more"}
              </Text>
              <MaterialIcons
                name={expanded ? "keyboard-arrow-up" : "keyboard-arrow-down"}
                size={19}
                color={theme.accent}
              />
            </Pressable>
          )}
        </View>

        <View style={s.inspection}>
          <View style={s.storyTop}>
            <View style={s.storyHeading}>
              <Text style={s.storyEyebrow}>BEFORE YOU SETTLE IN</Text>
              <Text style={[s.storyTitle, width < 360 && s.storyTitleSmall]}>
                See the room.{"\n"}Feel at home.
              </Text>
            </View>
            <View style={s.art}>
              <DoorwayIllustration small />
            </View>
          </View>
          <Text style={s.storyBody}>
            Your next chapter deserves a proper look around. Inspect the space
            and receive your keys before sharing your private inspection code.
          </Text>
          <View style={s.storySteps}>
            {(
              [
                ["01", "Book", "event-available"],
                ["02", "Inspect", "visibility"],
                ["03", "Get your keys", "vpn-key"],
              ] as const
            ).map(([n, title, icon]) => (
              <View key={n} style={s.storyStep}>
                <View style={s.storyStepIcon}>
                  <MaterialIcons name={icon} size={20} color="#E9BEA4" />
                </View>
                <View style={s.stepCaption}>
                  <Text style={s.stepNumber}>{n}</Text>
                  <Text style={s.storyStepText}>{title}</Text>
                </View>
              </View>
            ))}
          </View>
          <View style={s.storyFoot}>
            <MaterialIcons name="schedule" size={17} color="#C3CFC2" />
            <Text style={s.storyFootText}>
              3 calendar days to inspect from your move-in date. Manage any
              extension in your booking.
            </Text>
          </View>
        </View>

        <View style={s.section}>
          {sectionTitle("THE EVERYDAY ESSENTIALS", "What’s included")}
          {lodge.amenities?.length ? (
            <View style={s.amenities}>
              {lodge.amenities.map((a) => (
                <View key={a.id} style={s.amenity}>
                  <View style={s.amenityIcon}>
                    <MaterialIcons
                      name={amenityIcon(a.name)}
                      size={21}
                      color={theme.accentBlue}
                    />
                  </View>
                  <Text style={s.amenityText}>{a.name}</Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={s.body}>
              No amenities listed yet. Confirm what’s included with the
              landlord.
            </Text>
          )}
        </View>

        <View style={s.section}>
          {sectionTitle("GET TO KNOW THE AREA", "Around the neighbourhood")}
          <View style={s.addressCard}>
            <View style={s.mapStamp}>
              <View style={s.mapLineA} />
              <View style={s.mapLineB} />
              <View style={s.mapLineC} />
              <View style={s.mapPin}>
                <MaterialIcons
                  name="location-on"
                  size={25}
                  color={theme.accent}
                />
              </View>
            </View>
            <View style={s.addressCopy}>
              <Text style={s.addressTitle}>
                {location || lodge.city || "Location"}
              </Text>
              {!!area && (
                <Text style={s.caption}>{area.campus} · FUTMINNA</Text>
              )}
              <Text style={s.address}>
                {[lodge.address, lodge.city, lodge.state]
                  .filter(Boolean)
                  .join(", ") || "Ask the landlord for the address."}
              </Text>
            </View>
          </View>
          {Boolean(
            lodge.address ||
            (lodge.latitude != null && lodge.longitude != null),
          ) && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open location in maps"
              onPress={props.onMaps}
              style={s.textButton}
            >
              <Text style={s.textButtonLabel}>Open in maps</Text>
              <MaterialIcons name="north-east" size={17} color={theme.accent} />
            </Pressable>
          )}
        </View>

        {!!lodge.rules?.length && (
          <View style={s.section}>
            {sectionTitle("GOOD TO KNOW", "House rules")}
            {lodge.rules.map((rule, index) => (
              <View style={s.rule} key={index}>
                <MaterialIcons
                  name="check"
                  size={18}
                  color={theme.accentBlue}
                />
                <Text style={[s.body, s.flex]}>{rule}</Text>
              </View>
            ))}
          </View>
        )}

        <View style={s.hostCard}>
          <Text style={s.eyebrow}>MEET YOUR LANDLORD</Text>
          <View style={s.hostRow}>
            {landlord?.profilePicture ? (
              <Image
                source={{ uri: landlord.profilePicture }}
                style={s.avatar}
              />
            ) : (
              <View style={s.avatar}>
                <Text style={s.initials}>
                  {(landlord?.fullName || "Host")
                    .split(" ")
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((n) => n[0])
                    .join("")}
                </Text>
              </View>
            )}
            <View style={s.flex}>
              <Text style={s.hostName}>
                {landlord?.fullName || "Property host"}
              </Text>
              <View style={s.hostMeta}>
                {landlord?.isVerified ? (
                  <>
                    <MaterialIcons
                      name="verified"
                      color={theme.accentBlue}
                      size={15}
                    />
                    <Text style={s.caption}>Verified host</Text>
                  </>
                ) : (
                  <Text style={s.caption}>Listed on Kampus</Text>
                )}
              </View>
              {typeof landlord?.rating === "number" &&
                (landlord.reviewCount || 0) > 0 && (
                  <Text style={s.caption}>
                    {landlord.rating.toFixed(1)} · {landlord.reviewCount}{" "}
                    reviews
                  </Text>
                )}
            </View>
          </View>
          <Text style={s.body}>
            Ask about the space, what’s included, or a good time to visit.
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Contact landlord"
            onPress={() => setContact(true)}
            style={({ pressed }) => [s.outlineButton, pressed && s.pressed]}
          >
            <MaterialIcons
              name="chat-bubble-outline"
              size={19}
              color={theme.text}
            />
            <Text style={s.outlineText}>Let’s talk about the room</Text>
            <MaterialIcons name="arrow-forward" size={18} color={theme.text} />
          </Pressable>
        </View>
        {hostReviews.length > 0 && (
          <View style={s.hostCard}>
            <Text style={s.eyebrow}>STUDENT REVIEWS</Text>
            {hostReviews.slice(0, 5).map((review) => (
              <View key={review.id} style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.border }}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                  <Text style={s.hostName}>{review.studentName}</Text>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                    <MaterialIcons name="star" size={15} color={theme.gold} />
                    <Text style={s.caption}>{review.rating}/5 · Verified booking</Text>
                  </View>
                </View>
                {review.comment ? <Text style={[s.body, { marginTop: 7 }]}>{review.comment}</Text> : null}
              </View>
            ))}
          </View>
        )}
        <View style={s.endNote}>
          <MaterialIcons
            name="outlined-flag"
            size={17}
            color={theme.textSecondary}
          />
          <Text style={s.endNoteText}>
            Take your time. Ask questions. Find your fit.
          </Text>
        </View>
      </ScrollView>

      <View style={[s.footer, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        {isLandlord ? (
          <Text style={s.body}>
            You’re viewing this unit with an Agent / Landlord account.
          </Text>
        ) : (
          <>
            <View style={s.footerTop}>
              <Text style={s.footerCaption}>
                {hasBooking ? "YOUR RESERVATION" : "ANNUAL RENT"}
              </Text>
              <Text style={s.footerCaption}>
                {hasBooking
                  ? "Continue your booking"
                  : "Review costs at checkout"}
              </Text>
            </View>
            <View style={s.footerMain}>
              <View style={s.footerPriceBlock}>
                <Text
                  style={s.footerPrice}
                  adjustsFontSizeToFit
                  numberOfLines={1}
                >
                  {formatCurrency(lodge.rent)}
                </Text>
                <Text style={s.caption}>per year</Text>
              </View>
              <View style={s.footerAction}>
                {primary(
                  actionLabel,
                  openReservation,
                  disabled && !bookingCheckFailed,
                )}
              </View>
            </View>
          </>
        )}
      </View>

      <Sheet
        visible={reservation}
        onClose={() => {
          setReservation(false);
          setDatePicker(false);
        }}
        label="Plan your move"
        closeButton
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={s.sheetContent}
        >
          <Text style={s.eyebrow}>ONE STEP CLOSER</Text>
          <Text style={s.sheetTitle}>Plan your move.</Text>
          <Text style={s.body}>
            Choose a date. Review the full booking details before you pay.
          </Text>
          <View style={s.bookingUnit}>
            <MaterialIcons name="door-front" size={24} color={theme.accent} />
            <View style={s.flex}>
              <Text style={s.hostName}>{lodge.title}</Text>
              <Text style={s.caption}>{building || location}</Text>
            </View>
          </View>
          <Text style={s.label}>When would you like to move in?</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Choose move-in date"
            onPress={() => setDatePicker(!datePicker)}
            style={s.dateField}
          >
            <MaterialIcons
              name="calendar-today"
              size={20}
              color={theme.accent}
            />
            <Text style={[s.fieldValue, s.flex]}>
              {date.toLocaleDateString("en-NG", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </Text>
            <MaterialIcons
              name="expand-more"
              size={22}
              color={theme.textSecondary}
            />
          </Pressable>
          {datePicker && Platform.OS !== "web" && (
            <DateTimePicker
              value={date}
              mode="date"
              display={Platform.OS === "ios" ? "spinner" : "default"}
              minimumDate={new Date()}
              onChange={(event, value) => {
                if (Platform.OS === "android") setDatePicker(false);
                if (event.type === "set" && value) {
                  setDate(value);
                  setDateError("");
                }
              }}
            />
          )}
          {datePicker && Platform.OS === "web" && (
            <TextInput
              accessibilityLabel="Move-in date YYYY-MM-DD"
              placeholder="YYYY-MM-DD"
              placeholderTextColor={theme.textTertiary}
              style={s.input}
              defaultValue={dateValue(date)}
              onChangeText={(value) => {
                const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
                const parsed = match
                  ? new Date(
                      Number(match[1]),
                      Number(match[2]) - 1,
                      Number(match[3]),
                      12,
                    )
                  : null;
                if (parsed && dateValue(parsed) === value) {
                  setDate(parsed);
                  setDateError("");
                } else setDateError("Enter a valid date as YYYY-MM-DD.");
              }}
            />
          )}
          <View style={s.presets}>
            {[7, 14, 30].map((days) => (
              <Pressable
                key={days}
                accessibilityRole="button"
                accessibilityLabel={"Move in in " + days + " days"}
                accessibilityState={{
                  selected: dateValue(date) === dateValue(nextDate(days)),
                }}
                onPress={() => {
                  setDate(nextDate(days));
                  setDateError("");
                }}
                style={[
                  s.preset,
                  dateValue(date) === dateValue(nextDate(days)) &&
                    s.presetSelected,
                ]}
              >
                <Text
                  style={[
                    s.presetText,
                    dateValue(date) === dateValue(nextDate(days)) && {
                      color: theme.accent,
                    },
                  ]}
                >
                  In {days} days
                </Text>
              </Pressable>
            ))}
          </View>
          {!!dateError && (
            <Text accessibilityRole="alert" style={s.errorText}>
              {dateError}
            </Text>
          )}
          <Text style={s.label}>
            Anything the landlord should know?{" "}
            <Text style={s.caption}>(optional)</Text>
          </Text>
          <TextInput
            accessibilityLabel="Note for the landlord"
            value={notes}
            onChangeText={setNotes}
            placeholder="For example, when you’re available to inspect…"
            placeholderTextColor={theme.textTertiary}
            multiline
            maxLength={500}
            style={[s.input, s.notes]}
          />
          <View style={s.costs}>
            <View style={s.costRow}>
              <Text style={s.body}>Annual rent</Text>
              <Text style={s.costAmount}>{formatCurrency(lodge.rent)}</Text>
            </View>
            <View style={s.costRow}>
              <Text style={s.body}>Agent fee ({lodge.agentFeePercent ?? 0}%)</Text>
              <Text style={s.costAmount}>
                {formatCurrency(Math.round(lodge.rent * (lodge.agentFeePercent ?? 0)) / 100)}
              </Text>
            </View>
            <View style={s.costRow}>
              <Text style={s.body}>Kampus protection fee (3% of rent)</Text>
              <Text style={s.costAmount}>
                {feeKnown ? formatCurrency(lodge.serviceFee!) : "At checkout"}
              </Text>
            </View>
            {feeKnown && (
              <View style={s.totalRow}>
                <Text style={s.hostName}>Booking total</Text>
                <Text style={s.hostName}>
                  {formatCurrency(lodge.rent + lodge.serviceFee! + Math.round(lodge.rent * (lodge.agentFeePercent ?? 0)) / 100)}
                </Text>
              </View>
            )}
          </View>
        </ScrollView>
        <View style={s.sheetActions}>
          {primary(
            "Continue to booking",
            continueReservation,
            !!dateError || disabled,
          )}
          <Text style={s.sheetFoot}>You won’t be charged on this screen.</Text>
        </View>
      </Sheet>

      <Sheet
        visible={contact}
        onClose={() => setContact(false)}
        label="Contact landlord"
        closeButton
        compact
      >
        <ScrollView contentContainerStyle={s.sheetContent}>
          <Text style={s.eyebrow}>A CONVERSATION STARTS HERE</Text>
          <Text style={s.sheetTitle}>Say hello.</Text>
          <Text style={s.body}>
            Get in touch with {landlord?.fullName || "the landlord"} about this
            space.
          </Text>
          {(
            [
              {
                channel: "whatsapp",
                title: "Chat on WhatsApp",
                detail: "Ask a quick question",
                icon: "chat-bubble-outline",
                available: hasPhone,
              },
              {
                channel: "phone",
                title: "Call landlord",
                detail: "Talk through the details",
                icon: "call",
                available: hasPhone,
              },
              {
                channel: "email",
                title: "Send an email",
                detail: "Keep the conversation in writing",
                icon: "mail-outline",
                available: hasEmail,
              },
            ] as const
          )
            .filter((item) => item.available)
            .map((item) => (
              <Pressable
                key={item.channel}
                accessibilityRole="button"
                accessibilityLabel={item.title}
                onPress={() => {
                  setContact(false);
                  props.onContact(item.channel);
                }}
                style={({ pressed }) => [s.contactOption, pressed && s.pressed]}
              >
                <View style={s.contactIcon}>
                  <MaterialIcons
                    name={item.icon}
                    color={theme.accent}
                    size={23}
                  />
                </View>
                <View style={s.flex}>
                  <Text style={s.hostName}>{item.title}</Text>
                  <Text style={s.caption}>{item.detail}</Text>
                </View>
                <MaterialIcons
                  name="north-east"
                  size={18}
                  color={theme.textSecondary}
                />
              </Pressable>
            ))}
          {!hasPhone && !hasEmail && (
            <Text style={s.body}>Contact details haven’t been added yet.</Text>
          )}
          <View style={s.contactNote}>
            <MaterialIcons
              name="info-outline"
              size={19}
              color={theme.accentBlue}
            />
            <Text style={[s.body, s.flex]}>
              Keep your booking and payment in Kampus so you can track each step
              of your move.
            </Text>
          </View>
        </ScrollView>
      </Sheet>

      <Modal
        visible={gallery}
        onRequestClose={() => setGallery(false)}
        animationType={reducedMotion ? "none" : "fade"}
      >
        <SafeAreaView style={s.galleryScreen}>
          <View style={s.galleryNav}>
            <Text style={s.galleryTitle}>A closer look</Text>
            <Text style={s.galleryCount}>
              {selectedPhoto + 1} / {images.length}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close photo gallery"
              onPress={() => setGallery(false)}
              style={s.galleryClose}
            >
              <MaterialIcons name="close" color="#F8F6F1" size={25} />
            </Pressable>
          </View>
          <ScrollView
            ref={galleryRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            contentOffset={{ x: width * selectedPhoto, y: 0 }}
            onLayout={() =>
              galleryRef.current?.scrollTo({
                x: width * selectedPhoto,
                animated: false,
              })
            }
            onMomentumScrollEnd={(event) =>
              setPhoto(
                Math.max(
                  0,
                  Math.min(
                    images.length - 1,
                    Math.round(event.nativeEvent.contentOffset.x / width),
                  ),
                ),
              )
            }
          >
            {images.map((item) => (
              <View
                key={item.id || item.url}
                style={{ width, justifyContent: "center" }}
              >
                <PropertyPhoto uri={item.url} style={s.fullImage} />
              </View>
            ))}
          </ScrollView>
          <Text style={s.galleryHint}>
            {images.length > 1 ? "Swipe to see more · " : ""}Photos provided by
            the landlord
          </Text>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

function PropertyPhoto({
  uri,
  style,
}: {
  uri: string;
  style: React.ComponentProps<typeof Image>["style"];
}) {
  const [failedUri, setFailedUri] = useState<string>();
  if (failedUri === uri)
    return (
      <View
        style={[
          style,
          {
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "#EAE5DA",
          },
        ]}
      >
        <MaterialIcons name="hide-image" size={30} color="#716C65" />
        <Text style={{ color: "#716C65", marginTop: 10 }}>
          Photo couldn’t load
        </Text>
      </View>
    );
  return (
    <Image
      source={{ uri }}
      style={style}
      contentFit="contain"
      onError={() => setFailedUri(uri)}
      accessibilityLabel="Landlord’s property photo"
    />
  );
}

export function PropertyDetailState({
  loading,
  onBack,
  onRetry,
}: {
  loading: boolean;
  onBack: () => void;
  onRetry?: () => void;
}) {
  const { theme } = useTheme();
  const s = useMemo(() => styles(theme), [theme]);
  return (
    <SafeAreaView style={s.screen}>
      <View style={s.nav}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to homes"
          onPress={onBack}
          style={s.iconButton}
        >
          <MaterialIcons name="arrow-back" color={theme.text} size={22} />
        </Pressable>
      </View>
      <View style={s.state}>
        <View style={s.stateArt}>
          <DoorwayIllustration />
        </View>
        <Text style={s.sheetTitle}>
          {loading ? "Opening the door…" : "Let’s try that again."}
        </Text>
        <Text style={[s.body, { textAlign: "center" }]}>
          {loading
            ? "Getting the details of this space ready for you."
            : "We couldn’t load this unit. Check your connection and try again."}
        </Text>
        {loading ? (
          <ActivityIndicator style={{ marginTop: 24 }} color={theme.accent} />
        ) : (
          onRetry && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Retry loading unit"
              onPress={onRetry}
              style={s.primary}
            >
              <Text style={s.primaryText}>Try again</Text>
              <MaterialIcons
                name="refresh"
                size={20}
                color={theme.buttonText}
              />
            </Pressable>
          )
        )}
      </View>
    </SafeAreaView>
  );
}

const font = typography.fonts;
const styles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.background },
    nav: {
      paddingHorizontal: 20,
      paddingVertical: 12,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    navTitle: { flex: 1, paddingLeft: 3 },
    navEyebrow: {
      color: t.accent,
      fontFamily: font.bold,
      fontSize: 8,
      letterSpacing: 1.4,
      lineHeight: 14,
    },
    navText: {
      fontFamily: font.semiBold,
      color: t.text,
      fontSize: 12,
      lineHeight: 19,
    },
    iconButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderLight,
    },
    savedIcon: { backgroundColor: t.accentLight, borderColor: t.accentLight },
    pressed: { opacity: 0.7 },
    content: {
      paddingHorizontal: 22,
      paddingBottom: 22,
      maxWidth: 660,
      width: "100%",
      alignSelf: "center",
    },
    gallery: { marginTop: 4, marginBottom: 24 },
    heroPhoto: {
      borderRadius: 24,
      overflow: "hidden",
      backgroundColor: t.surfaceVariant,
      aspectRatio: 1.2,
    },
    heroImage: { width: "100%", height: "100%" },
    photoCaption: {
      position: "absolute",
      right: 13,
      bottom: 13,
      borderRadius: 22,
      backgroundColor: "#25392FEB",
      flexDirection: "row",
      alignItems: "center",
      gap: 9,
      paddingVertical: 9,
      paddingHorizontal: 13,
    },
    photoCaptionText: {
      color: "#F8F6F1",
      fontFamily: font.semiBold,
      fontSize: 11,
    },
    galleryNote: {
      color: t.textTertiary,
      fontSize: 10,
      fontFamily: font.medium,
      marginTop: 10,
      textAlign: "center",
      lineHeight: 16,
    },
    thumbnails: { gap: 9, paddingTop: 10 },
    thumb: {
      width: 56,
      height: 56,
      padding: 3,
      borderWidth: 1.5,
      borderColor: "transparent",
      borderRadius: 14,
    },
    selectedThumb: { borderColor: t.accent },
    thumbImage: { width: "100%", height: "100%", borderRadius: 9 },
    noPhotos: {
      alignItems: "center",
      justifyContent: "center",
      padding: 20,
      borderRadius: 24,
      backgroundColor: "#243D2F",
      minHeight: 260,
    },
    noPhotosTitle: {
      fontFamily: font.semiBold,
      fontSize: 16,
      color: "#F4F1EA",
      marginTop: 8,
    },
    noPhotosText: {
      fontFamily: font.regular,
      color: "#C3CFC2",
      fontSize: 12,
      marginTop: 6,
      textAlign: "center",
    },
    summary: { gap: 10 },
    flexRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 9,
      flexWrap: "wrap",
    },
    locationLabel: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      flexShrink: 1,
    },
    locationText: {
      color: t.accent,
      fontFamily: font.semiBold,
      fontSize: 12,
      flexShrink: 1,
    },
    status: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      borderRadius: 30,
      paddingHorizontal: 9,
      paddingVertical: 6,
      maxWidth: "100%",
    },
    statusDot: { width: 5, height: 5, borderRadius: 3 },
    statusText: { fontFamily: font.semiBold, fontSize: 10, flexShrink: 1 },
    title: {
      fontFamily: font.bold,
      fontSize: 28,
      lineHeight: 36,
      letterSpacing: -1,
      color: t.text,
      marginTop: 4,
    },
    building: {
      fontFamily: font.medium,
      fontSize: 14,
      lineHeight: 22,
      color: t.textSecondary,
    },
    category: {
      fontFamily: font.regular,
      fontSize: 12,
      color: t.textSecondary,
      lineHeight: 19,
    },
    priceRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingTop: 18,
      paddingBottom: 12,
    },
    eyebrow: {
      fontFamily: font.bold,
      color: t.accent,
      fontSize: 9,
      letterSpacing: 1.5,
      lineHeight: 16,
    },
    baseline: {
      flexDirection: "row",
      alignItems: "baseline",
      gap: 7,
      flexWrap: "wrap",
    },
    price: {
      fontFamily: font.bold,
      color: t.text,
      fontSize: 29,
      lineHeight: 40,
      letterSpacing: -1,
    },
    perYear: { fontFamily: font.regular, color: t.textSecondary, fontSize: 13 },
    priceMark: {
      backgroundColor: t.accentLight,
      width: 48,
      height: 48,
      borderRadius: 24,
      alignItems: "center",
      justifyContent: "center",
    },
    facts: {
      flexDirection: "row",
      gap: 12,
      alignItems: "center",
      paddingVertical: 17,
      borderTopWidth: 1,
      borderBottomWidth: 1,
      borderColor: t.border,
    },
    fact: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
    factValue: {
      fontFamily: font.medium,
      fontSize: 12,
      lineHeight: 18,
      color: t.text,
      flexShrink: 1,
    },
    factDivider: { width: 1, height: 23, backgroundColor: t.border },
    section: { paddingTop: 30, gap: 14 },
    sectionTitle: { gap: 6 },
    heading: {
      fontFamily: font.bold,
      fontSize: 21,
      lineHeight: 29,
      letterSpacing: -0.5,
      color: t.text,
    },
    body: {
      fontFamily: font.regular,
      fontSize: 13,
      lineHeight: 23,
      color: t.textSecondary,
    },
    textButton: {
      alignSelf: "flex-start",
      minHeight: 44,
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
    },
    textButtonLabel: {
      fontFamily: font.semiBold,
      fontSize: 12,
      color: t.accent,
    },
    inspection: {
      marginTop: 28,
      padding: 22,
      backgroundColor: "#213B2D",
      borderRadius: 24,
      overflow: "hidden",
    },
    storyTop: { flexDirection: "row", alignItems: "center", marginBottom: 10 },
    storyHeading: { flex: 1, zIndex: 1 },
    storyEyebrow: {
      fontFamily: font.bold,
      fontSize: 8,
      letterSpacing: 1.1,
      color: "#E9BEA4",
      lineHeight: 16,
      marginBottom: 12,
    },
    storyTitle: {
      fontFamily: font.bold,
      fontSize: 24,
      lineHeight: 31,
      color: "#F5F0E6",
      letterSpacing: -0.8,
    },
    art: { width: 112, marginRight: -15, marginLeft: -8, alignItems: "center" },
    storyBody: {
      fontFamily: font.regular,
      fontSize: 12,
      lineHeight: 21,
      color: "#D4DDD0",
    },
    storySteps: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: 6,
      marginTop: 23,
      marginBottom: 20,
    },
    storyStep: { flex: 1, gap: 9 },
    storyStepIcon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: "#35513F",
      justifyContent: "center",
      alignItems: "center",
    },
    storyTitleSmall: { fontSize: 19, lineHeight: 27 },
    stepCaption: { flexDirection: "row", gap: 4, alignItems: "baseline" },
    storyStepText: {
      flexShrink: 1,
      fontFamily: font.semiBold,
      color: "#F5F0E6",
      fontSize: 10,
      lineHeight: 17,
    },
    stepNumber: {
      color: "#A8B9A7",
      fontFamily: font.regular,
      fontSize: 10,
      lineHeight: 17,
    },
    storyFoot: {
      flexDirection: "row",
      gap: 9,
      paddingTop: 16,
      borderTopWidth: 1,
      borderColor: "#415748",
    },
    storyFootText: {
      flex: 1,
      fontFamily: font.regular,
      color: "#C3CFC2",
      fontSize: 10,
      lineHeight: 18,
    },
    amenities: {
      flexDirection: "row",
      flexWrap: "wrap",
      columnGap: "4%",
      rowGap: 12,
    },
    amenity: {
      width: "48%",
      flexDirection: "row",
      alignItems: "center",
      gap: 9,
      paddingVertical: 5,
    },
    amenityIcon: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: t.accentBlueLight,
      alignItems: "center",
      justifyContent: "center",
    },
    amenityText: {
      flex: 1,
      fontFamily: font.medium,
      fontSize: 12,
      lineHeight: 18,
      color: t.text,
    },
    addressCard: { flexDirection: "row", alignItems: "center", gap: 14 },
    mapStamp: {
      width: 78,
      height: 90,
      borderRadius: 17,
      backgroundColor: t.surfaceVariant,
      overflow: "hidden",
      alignItems: "center",
      justifyContent: "center",
    },
    mapLineA: {
      position: "absolute",
      width: 130,
      height: 12,
      backgroundColor: t.background,
      transform: [{ rotate: "-40deg" }],
    },
    mapLineB: {
      position: "absolute",
      width: 12,
      height: 140,
      backgroundColor: t.background,
      transform: [{ rotate: "-25deg" }],
    },
    mapLineC: {
      position: "absolute",
      top: 18,
      width: 130,
      height: 3,
      backgroundColor: t.border,
      transform: [{ rotate: "-10deg" }],
    },
    mapPin: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: t.accentLight,
      alignItems: "center",
      justifyContent: "center",
    },
    addressCopy: { flex: 1, gap: 5 },
    addressTitle: { fontFamily: font.semiBold, color: t.text, fontSize: 15 },
    address: {
      fontFamily: font.regular,
      color: t.textSecondary,
      fontSize: 12,
      lineHeight: 20,
    },
    caption: {
      fontFamily: font.regular,
      color: t.textSecondary,
      fontSize: 11,
      lineHeight: 18,
    },
    rule: { flexDirection: "row", gap: 10 },
    flex: { flex: 1 },
    hostCard: {
      backgroundColor: t.surface,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: t.borderLight,
      padding: 20,
      marginTop: 30,
      gap: 17,
    },
    hostRow: { flexDirection: "row", gap: 13, alignItems: "center" },
    avatar: {
      width: 54,
      height: 54,
      borderRadius: 27,
      backgroundColor: t.accentLight,
      alignItems: "center",
      justifyContent: "center",
    },
    initials: { color: t.accent, fontFamily: font.semiBold, fontSize: 18 },
    hostName: {
      fontFamily: font.semiBold,
      fontSize: 14,
      lineHeight: 21,
      color: t.text,
    },
    hostMeta: {
      flexDirection: "row",
      gap: 4,
      alignItems: "center",
      marginTop: 4,
    },
    outlineButton: {
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: 14,
      minHeight: 50,
      padding: 12,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 9,
    },
    outlineText: {
      fontFamily: font.semiBold,
      color: t.text,
      fontSize: 12,
      flexShrink: 1,
    },
    endNote: {
      flexDirection: "row",
      gap: 7,
      marginTop: 22,
      justifyContent: "center",
      alignItems: "center",
    },
    endNoteText: {
      fontFamily: font.regular,
      fontSize: 10,
      lineHeight: 18,
      color: t.textSecondary,
      flexShrink: 1,
    },
    footer: {
      paddingHorizontal: 22,
      paddingTop: 12,
      borderTopWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surface,
    },
    footerTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 10,
      marginBottom: 7,
    },
    footerCaption: {
      fontFamily: font.medium,
      color: t.textSecondary,
      fontSize: 9,
      lineHeight: 15,
      flexShrink: 1,
    },
    footerMain: { flexDirection: "row", alignItems: "center", gap: 14 },
    footerPriceBlock: { flex: 0.85 },
    footerPrice: {
      fontFamily: font.bold,
      color: t.text,
      fontSize: 21,
      lineHeight: 28,
      letterSpacing: -0.6,
    },
    footerAction: { flex: 1.2 },
    primary: {
      borderRadius: 16,
      backgroundColor: t.primary,
      minHeight: 52,
      paddingHorizontal: 17,
      paddingVertical: 13,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 9,
    },
    primaryText: {
      fontFamily: font.semiBold,
      color: t.buttonText,
      fontSize: 12,
      lineHeight: 19,
      flexShrink: 1,
      textAlign: "center",
    },
    disabled: { opacity: 0.45 },
    sheetContent: { padding: 24, paddingTop: 6, gap: 16 },
    sheetActions: {
      paddingHorizontal: 24,
      paddingTop: 14,
      paddingBottom: 4,
      borderTopWidth: 1,
      borderColor: t.border,
      gap: 8,
      backgroundColor: t.sheetBackground,
    },
    sheetTitle: {
      fontFamily: font.bold,
      color: t.text,
      fontSize: 29,
      lineHeight: 38,
      letterSpacing: -1,
    },
    bookingUnit: {
      borderRadius: 16,
      backgroundColor: t.surfaceVariant,
      padding: 16,
      gap: 13,
      flexDirection: "row",
      alignItems: "center",
      marginVertical: 4,
    },
    label: {
      fontFamily: font.semiBold,
      color: t.text,
      fontSize: 13,
      lineHeight: 21,
      marginTop: 4,
    },
    dateField: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 15,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: 14,
      backgroundColor: t.surface,
    },
    fieldValue: { fontFamily: font.medium, color: t.text, fontSize: 13 },
    presets: { flexDirection: "row", gap: 8 },
    preset: {
      paddingHorizontal: 13,
      paddingVertical: 12,
      minHeight: 44,
      borderRadius: 30,
      borderWidth: 1,
      borderColor: t.border,
    },
    presetSelected: {
      backgroundColor: t.accentLight,
      borderColor: t.accentLight,
    },
    presetText: {
      fontFamily: font.medium,
      color: t.textSecondary,
      fontSize: 11,
    },
    input: {
      color: t.text,
      fontFamily: font.regular,
      fontSize: 13,
      lineHeight: 22,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: 14,
      padding: 14,
    },
    notes: { minHeight: 95, textAlignVertical: "top" },
    errorText: {
      fontFamily: font.medium,
      color: t.error,
      fontSize: 12,
      lineHeight: 20,
    },
    costs: { gap: 12, paddingVertical: 8 },
    costRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 12,
    },
    costAmount: { fontFamily: font.semiBold, color: t.text, fontSize: 13 },
    totalRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: 12,
      paddingTop: 14,
      marginTop: 4,
      borderTopWidth: 1,
      borderColor: t.border,
    },
    sheetFoot: {
      fontFamily: font.regular,
      color: t.textSecondary,
      textAlign: "center",
      fontSize: 11,
      lineHeight: 19,
    },
    contactOption: {
      flexDirection: "row",
      alignItems: "center",
      gap: 13,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderColor: t.borderLight,
      minHeight: 72,
    },
    contactIcon: {
      width: 46,
      height: 46,
      borderRadius: 16,
      backgroundColor: t.accentLight,
      alignItems: "center",
      justifyContent: "center",
    },
    contactNote: {
      flexDirection: "row",
      gap: 10,
      backgroundColor: t.accentBlueLight,
      padding: 15,
      borderRadius: 16,
    },
    galleryScreen: { flex: 1, backgroundColor: "#111713" },
    galleryNav: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 20,
      paddingVertical: 10,
      gap: 15,
    },
    galleryTitle: {
      color: "#F8F6F1",
      fontFamily: font.semiBold,
      fontSize: 17,
      flex: 1,
    },
    galleryCount: { color: "#B0B0A7", fontFamily: font.medium, fontSize: 12 },
    galleryClose: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: "#26392D",
      alignItems: "center",
      justifyContent: "center",
    },
    fullImage: { width: "100%", height: "90%" },
    galleryHint: {
      textAlign: "center",
      fontFamily: font.regular,
      color: "#B0B0A7",
      fontSize: 11,
      padding: 20,
    },
    state: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: 32,
      gap: 14,
    },
    stateArt: {
      borderRadius: 100,
      backgroundColor: "#213B2D",
      padding: 20,
      marginBottom: 15,
    },
  });
