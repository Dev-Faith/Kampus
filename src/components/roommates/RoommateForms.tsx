import { useState } from "react";
import { Keyboard, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/contexts/ThemeContext";
import { FUTMINNA_AREAS } from "@/utils/constants";
import {
  INTENTS,
  postLabel,
  rentShare,
  type RoommateListing,
  type HousingIntent,
} from "@/types/roommate.types";
import { useSaveRoommateListingMutation } from "@/api/roommates.api";
import {
  Action,
  Copy,
  Field,
  FormError,
  Options,
  PrivacyNote,
  Sheet,
} from "./RoommateUI";

const steps = ["Your plan", "Place & budget", "About you"];
const fields = {
  department: ["Department", "e.g. Architecture"],
  level: ["Study level", "e.g. 300 level"],
  sleepSchedule: ["Sleep schedule", "e.g. Early riser"],
  cleanliness: ["Cleaning routine", "e.g. A weekly cleaning rota"],
  cookingHabits: ["Cooking habits", "e.g. I cook most evenings"],
} as const;
export function roommateFormError(error: unknown) {
  const message = (error as { data?: { message?: unknown } })?.data?.message;
  return typeof message === "string"
    ? message
    : "Couldn’t save your changes. Please try again.";
}
export function RoommatePostForm({
  post,
  department,
  close,
}: {
  post?: RoommateListing | null;
  department: string;
  close: () => void;
}) {
  const { theme } = useTheme();
  const [step, setStep] = useState(0),
    [error, setError] = useState("");
  const [intent, setIntent] = useState<HousingIntent | "">(
      post?.housingIntent || "",
    ),
    [area, setArea] = useState(post?.area || ""),
    [amount, setAmount] = useState(post?.annualShare?.toString() || ""),
    [bio, setBio] = useState(post?.bio || ""),
    [more, setMore] = useState(false);
  const [extra, setExtra] = useState({
    department: post?.department || department,
    level: post?.level || "",
    sleepSchedule: post?.sleepSchedule || "",
    cleanliness: post?.cleanliness || "",
    cookingHabits: post?.cookingHabits || "",
  });
  const [save, { isLoading }] = useSaveRoommateListingMutation();
  const action = post?.isHidden
    ? "Save changes"
    : post && !post.isActive
      ? "Publish again"
      : post
        ? "Save post"
        : "Publish post";
  const next = async () => {
    if (isLoading) return;
    setError("");
    if (!intent) {
      setStep(0);
      setError("Choose whether you have a room or want to search together.");
      return;
    }
    const n = Number(amount);
    if (
      step > 0 &&
      (!FUTMINNA_AREAS.some((a) => a.id === area) ||
        !Number.isFinite(n) ||
        n < 1 ||
        n > 9999999999999)
    ) {
      setStep(1);
      setError("Choose an area and enter a valid yearly rent share.");
      return;
    }
    Keyboard.dismiss();
    if (step < 2) {
      setStep(step + 1);
      return;
    }
    try {
      await save({
        university: "FUTMINNA",
        housingIntent: intent,
        area,
        annualShare: n,
        bio: bio.trim(),
        ...extra,
      }).unwrap();
      close();
    } catch (e) {
      setError(roommateFormError(e));
    }
  };
  return (
    <Sheet
      title={
        post ? "Make your post feel like you." : "Find your kind of roommate."
      }
      description="A few details help the right person say hello."
      close={close}
      busy={isLoading}
      scrollKey={step}
      progress={
        <View style={{ flexDirection: "row", gap: 8 }}>
          {steps.map((label, index) => (
            <View key={label} style={{ flex: 1, gap: 9 }}>
              <View
                style={{
                  height: 3,
                  borderRadius: 2,
                  backgroundColor: index <= step ? theme.accent : theme.border,
                }}
              />
              <Text
                accessibilityLabel={`${label}, step ${index + 1} of 3${index === step ? ", current step" : ""}`}
                style={{
                  color:
                    index === step ? theme.accentText : theme.textSecondary,
                  fontFamily:
                    index === step ? "Jakarta-SemiBold" : "Jakarta-Regular",
                  fontSize: 10,
                  lineHeight: 16,
                }}
              >
                {index + 1}. {label}
              </Text>
            </View>
          ))}
        </View>
      }
      footer={
        <>
          <FormError message={error} />
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Action
              label={step ? "Back" : "Cancel"}
              disabled={isLoading}
              onPress={() => {
                Keyboard.dismiss();
                if (step) {
                  setStep(step - 1);
                  setError("");
                } else close();
              }}
            />
            <View style={{ flex: 1 }}>
              <Action
                fullWidth
                active
                label={isLoading ? "Saving…" : step === 2 ? action : "Continue"}
                disabled={isLoading}
                onPress={() => {
                  void next();
                }}
              />
            </View>
          </View>
        </>
      }
    >
      <View style={{ gap: 7 }}>
        <Copy title>
          {
            [
              "What’s your plan?",
              "Let’s talk location and rent.",
              "A little about living with you.",
            ][step]
          }
        </Copy>
        <Copy>
          {
            [
              "Start with the situation that fits you today.",
              "Choose a campus area and the yearly amount for one person.",
              "Optional details make it easier to find common ground.",
            ][step]
          }
        </Copy>
      </View>
      {step === 0 && (
        <>
          {(Object.keys(INTENTS) as HousingIntent[]).map((value) => (
            <TouchableOpacity
              key={value}
              accessibilityRole="radio"
              accessibilityLabel={INTENTS[value]}
              accessibilityState={{ checked: intent === value }}
              onPress={() => {
                setIntent(value);
                setError("");
              }}
              activeOpacity={0.8}
              style={{
                flexDirection: "row",
                gap: 13,
                alignItems: "center",
                padding: 18,
                borderRadius: 20,
                borderWidth: 1,
                borderColor: intent === value ? theme.accent : theme.border,
                backgroundColor:
                  intent === value ? theme.accentLight : theme.surface,
              }}
            >
              <View
                style={{
                  width: 44,
                  height: 48,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: theme.background,
                  borderRadius: 14,
                }}
              >
                <Ionicons
                  name={
                    value === "HAS_ROOM" ? "home-outline" : "search-outline"
                  }
                  size={24}
                  color={theme.accentText}
                />
              </View>
              <View style={{ flex: 1, gap: 6 }}>
                <Text
                  style={{
                    color: theme.text,
                    fontFamily: "Jakarta-SemiBold",
                    fontSize: 14,
                    lineHeight: 22,
                  }}
                >
                  {INTENTS[value]}
                </Text>
                <Text
                  style={{
                    color: theme.textSecondary,
                    fontFamily: "Jakarta-Regular",
                    fontSize: 12,
                    lineHeight: 20,
                  }}
                >
                  {value === "HAS_ROOM"
                    ? "Invite someone to share your space and the rent."
                    : "Team up and find a place that suits you both."}
                </Text>
              </View>
              <Ionicons
                name={intent === value ? "checkmark-circle" : "ellipse-outline"}
                size={22}
                color={intent === value ? theme.accent : theme.border}
              />
            </TouchableOpacity>
          ))}
          <PrivacyNote>
            You choose who to connect with. A private conversation opens after
            an introduction is accepted.
          </PrivacyNote>
        </>
      )}
      {step === 1 && (
        <>
          <View style={{ gap: 14 }}>
            {(["gidan-kwano", "bosso"] as const).map((campus) => (
              <View key={campus} style={{ gap: 10 }}>
                <Text
                  style={{
                    color: theme.textSecondary,
                    fontFamily: "Jakarta-SemiBold",
                    fontSize: 11,
                    letterSpacing: 0.5,
                  }}
                >
                  {campus === "bosso" ? "BOSSO CAMPUS" : "GIDANKWANO CAMPUS"}
                </Text>
                <Options
                  items={FUTMINNA_AREAS.filter(
                    (a) => a.campusGroup === campus,
                  ).map((a) => [a.id, a.name])}
                  value={area}
                  select={setArea}
                />
              </View>
            ))}
          </View>
          <Field
            label={
              (intent === "HAS_ROOM"
                ? "Roommate’s yearly rent share"
                : "Your maximum yearly rent share") + " (₦)"
            }
            numeric
            value={amount}
            change={setAmount}
            placeholder="e.g. 250000"
            maxLength={16}
            hint="Enter one person’s contribution for a full year, not the total for everyone."
          />
          {post && post.annualShare == null && (
            <Copy>
              Your old post lists {rentShare(post)}. Enter the yearly amount you
              want to publish.
            </Copy>
          )}
          <PrivacyNote>
            Discuss service charges, utilities and other shared costs together
            before making a commitment.
          </PrivacyNote>
        </>
      )}
      {step === 2 && (
        <>
          <View
            style={{
              padding: 16,
              borderRadius: 16,
              gap: 5,
              backgroundColor: theme.accentLight,
            }}
          >
            <Text
              style={{
                color: theme.accentText,
                fontFamily: "Jakarta-SemiBold",
                fontSize: 12,
              }}
            >
              {postLabel(intent || undefined)}
            </Text>
            <Text
              style={{
                color: theme.text,
                fontFamily: "Jakarta-Medium",
                fontSize: 14,
              }}
            >
              {FUTMINNA_AREAS.find((a) => a.id === area)?.name} · ₦
              {Number(amount).toLocaleString("en-NG")} / year
            </Text>
          </View>
          <Field
            label="What should a roommate know?"
            value={bio}
            change={setBio}
            multi
            disabled={isLoading}
            placeholder="Your move-in plans, daily routine, or what makes a shared home work for you…"
            hint="Leave phone numbers and private contact details out of your public post."
          />
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={{ expanded: more }}
            disabled={isLoading}
            onPress={() => setMore(!more)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              paddingVertical: 16,
              borderTopWidth: 1,
              borderBottomWidth: 1,
              borderColor: theme.border,
            }}
          >
            <View style={{ flex: 1, gap: 4 }}>
              <Text
                style={{
                  color: theme.text,
                  fontFamily: "Jakarta-SemiBold",
                  fontSize: 14,
                }}
              >
                Study & daily life
              </Text>
              <Text
                style={{
                  color: theme.textSecondary,
                  fontFamily: "Jakarta-Regular",
                  fontSize: 12,
                }}
              >
                Optional · share a little more about your routine
              </Text>
            </View>
            <Ionicons
              name={more ? "chevron-up" : "chevron-down"}
              size={20}
              color={theme.accentText}
            />
          </TouchableOpacity>
          {more &&
            (Object.keys(fields) as (keyof typeof fields)[]).map((key) => (
              <Field
                key={key}
                label={fields[key][0]}
                placeholder={fields[key][1]}
                value={extra[key]}
                change={(value) => setExtra({ ...extra, [key]: value })}
                maxLength={key === "department" ? 255 : 100}
                disabled={isLoading}
              />
            ))}
        </>
      )}
    </Sheet>
  );
}

export function RoommateIntroduction({
  post,
  note,
  setNote,
  busy,
  error,
  close,
  send,
}: {
  post: RoommateListing;
  note: string;
  setNote: (value: string) => void;
  busy: boolean;
  error: string;
  close: () => void;
  send: () => void;
}) {
  const { theme } = useTheme();
  return (
    <Sheet
      title="A good match starts with hello."
      description="Keep your introduction simple and personal."
      close={close}
      busy={busy}
      compact
      footer={
        <>
          <FormError message={error} />
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Action label="Cancel" onPress={close} disabled={busy} />
            <View style={{ flex: 1 }}>
              <Action
                fullWidth
                active
                label={busy ? "Sending…" : "Send introduction"}
                disabled={busy || !note.trim()}
                onPress={send}
              />
            </View>
          </View>
        </>
      }
    >
      <View
        style={{
          flexDirection: "row",
          gap: 13,
          padding: 16,
          backgroundColor: theme.surfaceVariant,
          borderRadius: 18,
          alignItems: "center",
        }}
      >
        <View
          style={{
            width: 46,
            height: 46,
            borderRadius: 23,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: theme.accentLight,
          }}
        >
          <Text
            style={{
              color: theme.accentText,
              fontFamily: "Jakarta-SemiBold",
              fontSize: 20,
            }}
          >
            {post.name.trim().slice(0, 1).toUpperCase()}
          </Text>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Copy title>{post.name}</Copy>
          <Text
            style={{
              fontFamily: "Jakarta-Regular",
              color: theme.textSecondary,
              fontSize: 12,
              lineHeight: 20,
            }}
          >
            {FUTMINNA_AREAS.find((a) => a.id === post.area)?.name} ·{" "}
            {rentShare(post)}
          </Text>
        </View>
      </View>
      <Field
        label="Your private introduction"
        multi
        value={note}
        change={setNote}
        disabled={busy}
        maxLength={500}
        placeholder="Hi! I’m studying… I’m hoping to move in around… Your post caught my eye because…"
      />
      <PrivacyNote>
        Your introduction goes privately to {post.name}. If they accept, you can
        chat privately in My requests.
      </PrivacyNote>
    </Sheet>
  );
}
