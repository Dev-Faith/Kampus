import { useRef, useState, type ComponentRef } from "react";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Controller,
  useForm,
  type Control,
  type RegisterOptions,
} from "react-hook-form";
import { useLocalSearchParams, usePreventRemove, useRouter } from "expo-router";
import { Image } from "expo-image";
import { MaterialIcons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import {
  authApi,
  useGetCurrentUserQuery,
  useCompleteProfileMutation as useSaveStudent,
} from "@/api/auth.api";
import { useCompleteProfileMutation as useSaveLandlord } from "@/api/landlords.api";
import { useTheme } from "@/contexts/ThemeContext";
import type { Theme } from "@/constants/colors";
import { typography } from "@/constants/theme";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setProfileCompleted, setUser } from "@/store/slices/authSlice";
import { StorageService } from "@/services/storage.service";
import { CloudinaryService } from "@/services/cloudinary.service";
import { pickProfilePhoto } from "@/services/profile-photo";
import { BiometricService } from "@/services/biometric.service";
import { profileErrorMessage } from "@/utils/profile-error";
import { validateEmail, validatePhone } from "@/utils/validators";
import type { CurrentUserResponse, ProfileSetupRequest } from "@/types";
import { Sheet } from "@/components/ui/Sheet";
import { AccountRow } from "./AccountRow";
import {
  profileDefaults,
  profilePayload,
  type ProfileFields,
  type ProfileKind,
} from "./profile-editor";

type FieldName = keyof ProfileFields;
type EditorStyles = ReturnType<typeof createStyles>;
type FieldProps = {
  name: FieldName;
  label: string;
  helper?: string;
  optional?: boolean;
  control: Control<ProfileFields>;
  rules?: RegisterOptions<ProfileFields, FieldName>;
  theme: Theme;
  styles: EditorStyles;
  disabled: boolean;
  locked?: boolean;
  inputRef: (input: ComponentRef<typeof TextInput> | null) => void;
  next?: () => void;
} & Pick<
  TextInputProps,
  | "keyboardType"
  | "autoCapitalize"
  | "maxLength"
  | "placeholder"
  | "autoComplete"
>;

function Field({
  name,
  label,
  helper,
  optional,
  control,
  rules,
  theme,
  styles: s,
  disabled,
  locked,
  inputRef,
  next,
  ...inputProps
}: FieldProps) {
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  const password = name === "password" || name === "bvn";
  return (
    <Controller
      control={control}
      name={name}
      rules={rules}
      render={({ field, fieldState }) => (
        <View style={s.field}>
          <View style={s.labelRow}>
            <Text style={s.label}>{label}</Text>
            {optional && <Text style={s.optional}>Optional</Text>}
            {locked && (
              <MaterialIcons
                name="lock-outline"
                size={14}
                color={theme.textSecondary}
              />
            )}
          </View>
          <View
            style={[
              s.inputWrap,
              focused && s.inputFocused,
              locked && s.inputLocked,
              !!fieldState.error && s.inputError,
            ]}
          >
            <TextInput
              {...inputProps}
              ref={(input) => {
                field.ref(input);
                inputRef(input);
              }}
              accessibilityLabel={label}
              accessibilityHint={fieldState.error?.message || helper}
              accessibilityState={{ disabled: disabled || locked }}
              value={field.value}
              onChangeText={field.onChange}
              onFocus={() => setFocused(true)}
              onBlur={() => {
                setFocused(false);
                field.onBlur();
              }}
              editable={!disabled && !locked}
              autoCorrect={false}
              autoCapitalize={
                inputProps.autoCapitalize || (password ? "none" : "words")
              }
              secureTextEntry={password && !visible}
              placeholderTextColor={theme.inputPlaceholder}
              style={s.input}
              returnKeyType={next ? "next" : "done"}
              onSubmitEditing={next || Keyboard.dismiss}
              blurOnSubmit={!next}
            />
            {password && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  (visible ? "Hide " : "Show ") +
                  (name === "bvn" ? "BVN" : "password")
                }
                onPress={() => setVisible((v) => !v)}
                style={s.eye}
                disabled={disabled}
              >
                <MaterialIcons
                  name={visible ? "visibility-off" : "visibility"}
                  size={21}
                  color={theme.textSecondary}
                />
              </Pressable>
            )}
          </View>
          {!!fieldState.error && (
            <Text accessibilityRole="alert" style={s.fieldError}>
              {fieldState.error.message}
            </Text>
          )}
          {!!helper && !fieldState.error && (
            <Text style={s.helper}>{helper}</Text>
          )}
        </View>
      )}
    />
  );
}

export function ProfileEditorScreen({ kind }: { kind: ProfileKind }) {
  const auth = useAppSelector((state) => state.auth);
  const router = useRouter();
  const { theme } = useTheme();
  const s = createStyles(theme);
  const query = useGetCurrentUserQuery(
    { userId: auth.user?.id || "" },
    {
      skip: !auth.accessToken || !auth.user?.id,
      refetchOnMountOrArgChange: true,
    },
  );
  const user = query.currentData;
  if (user && user.id === auth.user?.id) {
    // A keyed editor owns its draft; background query updates cannot reset it.
    return (
      <ProfileEditorForm
        key={user.id}
        kind={kind}
        initialUser={user}
        query={query}
      />
    );
  }
  const failed = query.isError || !auth.accessToken;
  return (
    <SafeAreaView style={s.screen}>
      <View style={s.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to profile"
          style={s.back}
          onPress={() =>
            router.canGoBack()
              ? router.back()
              : router.replace(
                  kind === "landlord"
                    ? "/(landlord)/profile"
                    : "/(tabs)/profile",
                )
          }
        >
          <MaterialIcons name="arrow-back" size={22} color={theme.text} />
        </Pressable>
        <Text style={s.headerTitle}>Your profile</Text>
      </View>
      <View style={s.loading}>
        {failed ? (
          <>
            <MaterialIcons name="cloud-off" size={36} color={theme.accent} />
            <Text style={s.sectionTitle}>Your profile couldn’t load</Text>
            <Text style={s.body}>Check your connection and try again.</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Retry loading profile"
              style={s.button}
              onPress={() =>
                auth.accessToken
                  ? void query.refetch()
                  : router.replace("/(auth)/login")
              }
            >
              <Text style={s.buttonText}>Try again</Text>
            </Pressable>
          </>
        ) : (
          <>
            <ActivityIndicator color={theme.accent} />
            <Text style={s.body}>Getting your details ready…</Text>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

function ProfileEditorForm({
  kind,
  initialUser,
  query,
}: {
  kind: ProfileKind;
  initialUser: CurrentUserResponse;
  query: ReturnType<typeof useGetCurrentUserQuery>;
}) {
  const router = useRouter();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const dispatch = useAppDispatch();
  const auth = useAppSelector((state) => state.auth);
  const { theme } = useTheme();
  const s = createStyles(theme);
  const [initial, setInitial] = useState<CurrentUserResponse>(initialUser);
  const [photo, setPhoto] = useState<string>();
  const [failedPhoto, setFailedPhoto] = useState<string>();
  const [status, setStatus] = useState<
    "idle" | "picking" | "uploading" | "saving"
  >("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [sheet, setSheet] = useState<"photo" | "discard" | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [businessOpen, setBusinessOpen] = useState(
    Boolean(
      initialUser.landlord?.businessName ||
      initialUser.landlord?.businessRegistration,
    ),
  );
  const pendingLeave = useRef<(() => void) | null>(null);
  const uploadCache = useRef<{ uri: string; url: string } | null>(null);
  const saving = useRef(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const content = useRef<ComponentRef<typeof View>>(null);
  const inputs = useRef<
    Partial<Record<FieldName, ComponentRef<typeof TextInput>>>
  >({});
  const [saveStudent] = useSaveStudent();
  const [saveLandlord] = useSaveLandlord();
  const form = useForm<ProfileFields>({
    defaultValues: profileDefaults(initialUser),
    mode: "onTouched",
  });
  const {
    reset,
    formState: { isDirty },
    control,
  } = form;
  const busy = status !== "idle";
  const editing = mode === "edit" || initial?.profileStatus === "COMPLETED";
  // Bank and identity details are collected when a host configures withdrawals.
  const needsBank = false;
  const needsPassword = Boolean(
    initial && !initial.hasPassword && auth.loginMethod !== "password",
  );
  const selectedPhoto = photo === undefined ? initial?.profilePicture : photo;
  const dirty =
    isDirty ||
    (photo !== undefined && photo !== (initial?.profilePicture || ""));
  const ready = !!initial && initial.id === auth.user?.id;
  const saveDisabled = !ready || busy || (editing && !dirty && !needsPassword);
  const initials = (initial?.fullName || "K")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((v) => v[0])
    .join("")
    .toUpperCase();

  const disablePrevention = usePreventRemove(
    !leaving && (dirty || busy),
    ({ repeat }) => {
      if (busy) return;
      pendingLeave.current = repeat;
      setSheet("discard");
      Keyboard.dismiss();
    },
  );
  const leave = () => {
    if (busy) return;
    if (router.canGoBack()) router.back();
    else
      router.replace(
        kind === "landlord" ? "/(landlord)/profile" : "/(tabs)/profile",
      );
  };
  const requestLeave = () => {
    Keyboard.dismiss();
    if (dirty) {
      pendingLeave.current = leave;
      setSheet("discard");
    } else leave();
  };
  const discard = () => {
    setLeaving(true);
    disablePrevention();
    setSheet(null);
    pendingLeave.current?.();
  };
  const focus = (name: FieldName) => {
    const input = inputs.current[name];
    if (input && content.current) {
      input.measureLayout(
        content.current,
        (_x, y) =>
          scroll.current?.scrollTo({ y: Math.max(0, y - 75), animated: true }),
        () => {},
      );
      input.focus();
    }
  };
  const pick = async (source: "gallery" | "camera") => {
    if (busy) return;
    setSheet(null);
    setStatus("picking");
    setError("");
    try {
      const uri = await pickProfilePhoto(source);
      if (uri) {
        setPhoto(uri);
        uploadCache.current = null;
      }
    } catch {
      setError(
        "We couldn’t prepare that photo. Choose another image or try the camera.",
      );
    } finally {
      setStatus("idle");
    }
  };
  const submit = () =>
    form.handleSubmit(
      async (values) => {
        if (!initial || saving.current || busy) return;
        saving.current = true;
        setStatus("saving");
        setError("");
        Keyboard.dismiss();
        try {
          let photoUrl = photo;
          if (photo && !/^https?:\/\//i.test(photo)) {
            setStatus("uploading");
            setProgress(0);
            if (uploadCache.current?.uri === photo)
              photoUrl = uploadCache.current.url;
            else {
              photoUrl = await CloudinaryService.uploadFromUriWithProgress(
                photo,
                "kampus/" + kind + "-profiles",
                setProgress,
              );
              uploadCache.current = { uri: photo, url: photoUrl };
            }
          }
          setStatus("saving");
          const payload = profilePayload(
            values,
            initial,
            kind,
            needsBank,
            needsPassword,
            photoUrl,
          );
          const result =
            kind === "student"
              ? await saveStudent({
                  profileData: payload as ProfileSetupRequest,
                }).unwrap()
              : await saveLandlord({ profileData: payload }).unwrap();
          // The mutation response confirms these values even if the subsequent refresh is offline.
          const confirmed: CurrentUserResponse = {
            ...initial,
            id: result.id,
            fullName: result.fullName,
            email: result.email,
            phone: result.phone,
            profilePicture: result.profilePicture || null,
            profileStatus:
              String(result.profileStatus).toUpperCase() === "COMPLETED"
                ? "COMPLETED"
                : "UNCOMPLETED",
            hasPassword: initial.hasPassword || needsPassword,
            phoneVerifiedAt:
              result.phone === initial.phone ? initial.phoneVerifiedAt : null,
            student:
              kind === "student" && "matricNumber" in result
                ? {
                    id: initial.student?.id || "",
                    userId: initial.id,
                    matricNumber: result.matricNumber,
                    department: result.department,
                    university: result.university,
                  }
                : initial.student,
            landlord:
              kind === "landlord" &&
              "businessName" in result &&
              initial.landlord
                ? {
                    ...initial.landlord,
                    businessName: result.businessName || null,
                    businessRegistration: result.businessRegistration || null,
                  }
                : initial.landlord,
          };
          const latest = await query
            .refetch()
            .unwrap()
            .catch(() => confirmed);
          await dispatch(
            authApi.util.upsertQueryData(
              "getCurrentUser",
              { userId: initial.id },
              latest,
            ),
          );
          dispatch(setUser(latest));
          const completed = latest.profileStatus === "COMPLETED";
          dispatch(setProfileCompleted(completed));
          await Promise.allSettled([
            StorageService.setUser(latest),
            StorageService.setProfileCompleted(completed),
          ]);
          setInitial(latest);
          reset(profileDefaults(latest));
          setPhoto(undefined);
          uploadCache.current = null;
          if (!completed && !editing) {
            setError(
              "Your details are saved. Complete the remaining required fields to finish setup.",
            );
            return;
          }
          setLeaving(true);
          disablePrevention();
          Toast.show({
            type: "success",
            text1: editing ? "Profile updated" : "You’re all set",
            text2: editing
              ? "Your changes have been saved."
              : "Welcome to Kampus.",
          });
          if (editing) {
            if (router.canGoBack()) router.back();
            else
              router.replace(
                kind === "landlord" ? "/(landlord)/profile" : "/(tabs)/profile",
              );
          } else if (
            Platform.OS !== "web" &&
            !(await BiometricService.isBiometricEnabled().catch(() => false))
          ) {
            router.replace("/(auth)/biometric-setup");
          } else
            router.replace(
              kind === "landlord" ? "/(landlord)/dashboard" : "/(tabs)",
            );
        } catch (err) {
          setError(profileErrorMessage(err));
        } finally {
          saving.current = false;
          setStatus("idle");
        }
      },
      (errors) => {
        const first = Object.keys(errors)[0] as FieldName;
        if (first === "businessName" || first === "businessRegistration")
          setBusinessOpen(true);
        setError("Check the highlighted fields, then save again.");
        requestAnimationFrame(() => focus(first));
      },
    )();

  const field = (
    name: FieldName,
    label: string,
    config: Partial<
      Omit<
        FieldProps,
        "name" | "label" | "control" | "theme" | "styles" | "inputRef"
      >
    > = {},
  ) => (
    <Field
      key={name}
      name={name}
      label={label}
      control={control}
      theme={theme}
      styles={s}
      disabled={busy}
      inputRef={(input) => {
        if (input) inputs.current[name] = input;
        else delete inputs.current[name];
      }}
      {...config}
    />
  );
  const required = (label: string) => ({
    validate: (v: string) => !!v.trim() || label + " is required.",
  });
  const sectionHead = (number: string, title: string, description: string) => (
    <View style={s.sectionHead}>
      <Text style={s.sectionNumber}>{number}</Text>
      <View style={s.flex}>
        <Text style={s.sectionTitle}>{title}</Text>
        <Text style={s.sectionDescription}>{description}</Text>
      </View>
    </View>
  );
  const button = (label: string, onPress: () => void, secondary = false) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[s.button, secondary && s.secondaryButton]}
    >
      <Text style={[s.buttonText, secondary && { color: theme.text }]}>
        {label}
      </Text>
    </Pressable>
  );

  return (
    <SafeAreaView style={s.screen} edges={["top", "left", "right", "bottom"]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={s.flex}
      >
        <View style={s.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to profile"
            onPress={requestLeave}
            disabled={busy}
            style={s.back}
          >
            <MaterialIcons name="arrow-back" size={22} color={theme.text} />
          </Pressable>
          <View style={s.flex}>
            <Text style={s.eyebrow}>
              {kind === "student"
                ? "YOUR KAMPUS IDENTITY"
                : "YOUR HOST IDENTITY"}
            </Text>
            <Text style={s.headerTitle}>
              {editing ? "Edit profile" : "Make yourself at home."}
            </Text>
          </View>
        </View>
        <ScrollView
          ref={scroll}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={s.scroll}
        >
          <View ref={content} collapsable={false} style={s.content}>
            <View style={s.photoCard}>
              <View pointerEvents="none" style={s.photoArch} />
              <View style={s.photoTop}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Change profile photo"
                  onPress={() => {
                    Keyboard.dismiss();
                    setSheet("photo");
                  }}
                  disabled={busy}
                  style={s.avatarButton}
                >
                  <View style={[s.avatar, s.avatarPlaceholder]}>
                    <Text style={s.initials}>{initials}</Text>
                    {!!selectedPhoto && failedPhoto !== selectedPhoto && (
                      <Image
                        source={{ uri: selectedPhoto }}
                        style={[StyleSheet.absoluteFill, { borderRadius: 40 }]}
                        contentFit="cover"
                        onError={() => setFailedPhoto(selectedPhoto)}
                      />
                    )}
                  </View>
                  <View style={s.camera}>
                    <MaterialIcons
                      name="photo-camera"
                      size={18}
                      color="#213B2D"
                    />
                  </View>
                </Pressable>
                <View style={s.photoCopy}>
                  <Text style={s.photoEyebrow}>A FACE TO THE NAME</Text>
                  <Text style={s.photoTitle}>Make it yours.</Text>
                  <Text style={s.photoDescription}>
                    A clear photo helps people recognise you.
                  </Text>
                </View>
              </View>
              <View style={s.photoActions}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Choose profile photo"
                  onPress={() => setSheet("photo")}
                  disabled={busy}
                  style={s.photoButton}
                >
                  <MaterialIcons
                    name="add-photo-alternate"
                    size={18}
                    color="#213B2D"
                  />
                  <Text style={s.photoButtonText}>
                    {selectedPhoto ? "Change photo" : "Add a photo"}
                  </Text>
                </Pressable>
                <Text style={s.photoHint}>
                  {status === "picking"
                    ? "Preparing photo…"
                    : photo !== undefined
                      ? photo
                        ? "New photo · save to apply"
                        : "Photo removed · save to apply"
                      : "Optional · square crop"}
                </Text>
              </View>
              {photo !== undefined && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Undo photo change"
                  onPress={() => {
                    setPhoto(undefined);
                    setError("");
                  }}
                  disabled={busy}
                  style={s.undo}
                >
                  <Text style={s.undoText}>Undo photo change</Text>
                </Pressable>
              )}
            </View>
            {sectionHead(
              "01",
              "The essentials",
              "The details people know you by.",
            )}
            <View style={s.card}>
              {field("fullName", "Full name", {
                maxLength: 255,
                placeholder: "Your full name",
                autoComplete: "name",
                rules: required("Full name"),
                next: () => focus(initial.emailVerifiedAt ? "phone" : "email"),
              })}
              {field("email", "Email address", {
                maxLength: 255,
                autoCapitalize: "none",
                keyboardType: "email-address",
                autoComplete: "email",
                locked: !!initial.emailVerifiedAt,
                helper: initial.emailVerifiedAt
                  ? "Your verified sign-in email. It can’t be changed here."
                  : "The email address you use for Kampus.",
                rules: {
                  validate: (v) =>
                    validateEmail(v.trim()) || "Enter a valid email address.",
                },
                next: () => focus("phone"),
              })}
              {field("phone", "Contact phone number", {
                maxLength: 20,
                keyboardType: "phone-pad",
                autoComplete: "tel",
                placeholder: "0801 234 5678",
                helper:
                  "For booking conversations. Changing it doesn’t verify ownership.",
                rules: {
                  validate: (v) =>
                    validatePhone(v) ||
                    "Use a Nigerian number, e.g. 08012345678 or +2348012345678.",
                },
                next:
                  kind === "student" ? () => focus("department") : undefined,
              })}
            </View>
            {kind === "student" ? (
              <>
                {sectionHead(
                  "02",
                  "Your student details",
                  "Keep your academic information up to date.",
                )}
                <View style={s.card}>
                  {field("department", "Department", {
                    maxLength: 100,
                    placeholder: "e.g. Computer Science",
                    rules: required("Department"),
                    next: () => focus("matricNumber"),
                  })}
                  {field("matricNumber", "Matric number", {
                    maxLength: 50,
                    placeholder: "Your student matric number",
                    autoCapitalize: "characters",
                    rules: required("Matric number"),
                    next: () => focus("university"),
                  })}
                  {field("university", "University", {
                    maxLength: 255,
                    optional: true,
                    placeholder: "Your university",
                  })}
                </View>
              </>
            ) : (
              <>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Business details"
                  accessibilityState={{ expanded: businessOpen }}
                  onPress={() => setBusinessOpen((v) => !v)}
                  style={s.expand}
                >
                  <View style={s.flex}>
                    <Text style={s.sectionTitle}>Business details</Text>
                    <Text style={s.sectionDescription}>
                      Optional for individual Agent / Landlords.
                    </Text>
                  </View>
                  <MaterialIcons
                    name={businessOpen ? "expand-less" : "expand-more"}
                    size={24}
                    color={theme.accent}
                  />
                </Pressable>
                {businessOpen && (
                  <View style={s.card}>
                    {field("businessName", "Agency, business, or lodge name", {
                      optional: true,
                      maxLength: 255,
                      placeholder: "Your business or lodge name",
                      next: () => form.setFocus("businessRegistration"),
                    })}
                    {field("businessRegistration", "Registration number", {
                      optional: true,
                      maxLength: 100,
                      placeholder: "Business registration number",
                      autoCapitalize: "characters",
                    })}
                  </View>
                )}
                {needsBank ? (
                  <>
                    {sectionHead(
                      "02",
                      "Payout details",
                      "Add these details only when you’re ready to request a payout.",
                    )}
                    <View style={s.card}>
                      {field("bankName", "Bank name", {
                        maxLength: 100,
                        placeholder: "Official bank name",
                        rules: required("Bank name"),
                        next: () => focus("bankAccountNumber"),
                      })}
                      {field("bankAccountNumber", "Account number", {
                        maxLength: 10,
                        keyboardType: "number-pad",
                        placeholder: "10-digit account number",
                        rules: {
                          pattern: {
                            value: /^\d{10}$/,
                            message: "Enter a 10-digit account number.",
                          },
                          ...required("Account number"),
                        },
                        next: () => focus("bankAccountName"),
                      })}
                      {field("bankAccountName", "Account holder name", {
                        maxLength: 255,
                        placeholder: "Name on the bank account",
                        rules: required("Account holder name"),
                        next: () => focus("bvn"),
                      })}
                      {field("bvn", "BVN", {
                        maxLength: 11,
                        keyboardType: "number-pad",
                        placeholder: "11-digit BVN",
                        rules: {
                          pattern: {
                            value: /^\d{11}$/,
                            message: "Enter an 11-digit BVN.",
                          },
                          ...required("BVN"),
                        },
                      })}
                    </View>
                  </>
                ) : (
                  <View style={s.note}>
                    <MaterialIcons
                      name="account-balance"
                      size={21}
                      color={theme.accentBlue}
                    />
                    <Text style={[s.body, s.flex]}>
                      Bank details and BVN are requested when you set up a
                      withdrawal. You can list units without them.
                    </Text>
                  </View>
                )}
              </>
            )}
            {needsPassword && (
              <>
                {sectionHead(
                  kind === "student" ? "03" : "04",
                  "Secure your account",
                  "Create a password for your next sign-in.",
                )}
                <View style={s.card}>
                  {field("password", "Create password", {
                    maxLength: 255,
                    autoComplete: "new-password",
                    helper: "Use at least 6 characters.",
                    rules: {
                      required: "Create a password.",
                      minLength: {
                        value: 6,
                        message: "Use at least 6 characters.",
                      },
                    },
                  })}
                </View>
              </>
            )}
            {!editing && (
              <View style={s.note}>
                <MaterialIcons
                  name="check-circle-outline"
                  size={21}
                  color={theme.accentBlue}
                />
                <Text style={[s.body, s.flex]}>
                  Check your details, then tap Finish profile. Your photo is
                  optional.
                </Text>
              </View>
            )}
            <View style={s.bottomSpace} />
          </View>
        </ScrollView>
        {!!error && (
          <View accessibilityRole="alert" style={s.errorBanner}>
            <MaterialIcons name="error-outline" size={20} color={theme.error} />
            <Text style={s.errorBannerText}>{error}</Text>
          </View>
        )}
        <View style={s.footer}>
          {ready && (
            <Text accessibilityLiveRegion="polite" style={s.saveHint}>
              {status === "uploading"
                ? "Uploading photo · " + Math.round(progress * 100) + "%"
                : status === "saving"
                  ? "Saving your details…"
                  : dirty
                    ? "Changes haven’t been saved yet"
                    : editing
                      ? "Your profile is up to date"
                      : "Required fields help us get you ready"}
            </Text>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={editing ? "Save changes" : "Finish profile"}
            accessibilityState={{ disabled: saveDisabled, busy }}
            disabled={saveDisabled}
            onPress={() => void submit()}
            style={({ pressed }) => [
              s.button,
              saveDisabled && !busy && s.disabledButton,
              pressed && { opacity: 0.8 },
            ]}
          >
            {busy ? (
              <ActivityIndicator color={theme.buttonText} size="small" />
            ) : (
              <MaterialIcons
                name="check"
                size={20}
                color={saveDisabled ? theme.textTertiary : theme.buttonText}
              />
            )}
            <Text
              style={[
                s.buttonText,
                saveDisabled && !busy && { color: theme.textTertiary },
              ]}
            >
              {busy
                ? status === "uploading"
                  ? "Uploading photo…"
                  : status === "picking"
                    ? "Preparing photo…"
                    : "Saving changes…"
                : editing
                  ? "Save changes"
                  : "Finish profile"}
            </Text>
          </Pressable>
        </View>
        <Sheet
          visible={sheet !== null}
          onClose={() => setSheet(null)}
          closeButton
          compact
          fitContent
          label={sheet === "photo" ? "Profile photo" : "Unsaved changes"}
        >
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={s.sheet}>
            <View style={s.sheetIcon}>
              <MaterialIcons
                name={sheet === "photo" ? "photo-camera" : "edit-note"}
                size={30}
                color={theme.accent}
              />
            </View>
            <Text style={s.sheetTitle}>
              {sheet === "photo" ? "A little more you." : "Keep your changes?"}
            </Text>
            <Text style={s.body}>
              {sheet === "photo"
                ? "Choose a clear photo of yourself. You can crop it before saving."
                : "You have unsaved edits. Keep editing, or leave without applying them."}
            </Text>
            {sheet === "photo" ? (
              <View style={s.photoChoices}>
                <AccountRow
                  title="Choose from gallery"
                  description="Pick and crop a photo"
                  icon="photo-library"
                  onPress={() => void pick("gallery")}
                />
                <AccountRow
                  title="Take a photo"
                  description="Use your camera"
                  icon="photo-camera"
                  onPress={() => void pick("camera")}
                  last={!selectedPhoto}
                />
                {!!selectedPhoto && (
                  <AccountRow
                    title="Remove photo"
                    description="Use your initials instead"
                    icon="person-outline"
                    onPress={() => {
                      setPhoto("");
                      setSheet(null);
                      setError("");
                    }}
                    last
                  />
                )}
              </View>
            ) : (
              <>
                {button("Keep editing", () => setSheet(null))}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Discard changes"
                  onPress={discard}
                  style={[s.button, s.secondaryButton]}
                >
                  <Text style={[s.buttonText, { color: theme.text }]}>
                    Discard changes
                  </Text>
                </Pressable>
              </>
            )}
          </ScrollView>
        </Sheet>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const f = typography.fonts;
const createStyles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.background },
    flex: { flex: 1, minWidth: 0 },
    header: {
      paddingHorizontal: 22,
      paddingTop: 12,
      paddingBottom: 18,
      flexDirection: "row",
      alignItems: "center",
      gap: 13,
    },
    back: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: "center",
      justifyContent: "center",
    },
    eyebrow: {
      fontFamily: f.bold,
      color: t.accent,
      fontSize: 8,
      lineHeight: 15,
      letterSpacing: 1.5,
    },
    headerTitle: {
      fontFamily: f.bold,
      fontSize: 24,
      lineHeight: 33,
      letterSpacing: -0.7,
      color: t.text,
    },
    scroll: { flexGrow: 1 },
    content: {
      paddingHorizontal: 22,
      maxWidth: 640,
      width: "100%",
      alignSelf: "center",
    },
    photoCard: {
      padding: 20,
      borderRadius: 25,
      backgroundColor: "#213B2D",
      overflow: "hidden",
    },
    photoArch: {
      position: "absolute",
      right: -28,
      top: -55,
      width: 160,
      height: 260,
      borderWidth: 1,
      borderColor: "#47604D",
      borderRadius: 90,
      transform: [{ rotate: "-24deg" }],
      opacity: 0.6,
    },
    photoTop: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: 17,
    },
    avatarButton: {
      width: 84,
      height: 84,
      borderRadius: 42,
      padding: 3,
      borderWidth: 1,
      borderColor: "#B5B187",
    },
    avatar: { width: "100%", height: "100%", borderRadius: 40 },
    avatarPlaceholder: {
      backgroundColor: "#E7D9BF",
      alignItems: "center",
      justifyContent: "center",
    },
    initials: { fontFamily: f.bold, fontSize: 27, color: "#213B2D" },
    camera: {
      position: "absolute",
      right: -1,
      bottom: 0,
      backgroundColor: "#F5F0E6",
      borderRadius: 16,
      borderWidth: 3,
      borderColor: "#213B2D",
      padding: 5,
    },
    photoCopy: { flexGrow: 1, flexBasis: 130 },
    photoEyebrow: {
      fontFamily: f.bold,
      fontSize: 8,
      lineHeight: 15,
      letterSpacing: 1,
      color: "#E5C2A9",
    },
    photoTitle: {
      fontFamily: f.bold,
      fontSize: 23,
      lineHeight: 31,
      letterSpacing: -0.7,
      color: "#F5F0E6",
      marginTop: 3,
    },
    photoDescription: {
      fontFamily: f.regular,
      fontSize: 11,
      lineHeight: 18,
      color: "#C3CFC2",
      marginTop: 5,
    },
    photoActions: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: 12,
      marginTop: 20,
    },
    photoButton: {
      minHeight: 42,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 7,
      backgroundColor: "#F5F0E6",
      paddingHorizontal: 13,
      paddingVertical: 10,
      borderRadius: 13,
    },
    photoButtonText: { fontFamily: f.semiBold, fontSize: 11, color: "#213B2D" },
    photoHint: {
      color: "#C3CFC2",
      fontFamily: f.regular,
      fontSize: 10,
      lineHeight: 17,
      flexGrow: 1,
      flexBasis: 100,
    },
    undo: {
      alignSelf: "flex-start",
      minHeight: 40,
      justifyContent: "center",
      marginTop: 4,
    },
    undoText: {
      color: "#E5C2A9",
      fontFamily: f.medium,
      fontSize: 11,
      textDecorationLine: "underline",
    },
    sectionHead: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 12,
      marginTop: 29,
      marginBottom: 16,
    },
    sectionNumber: {
      color: t.accent,
      fontFamily: f.bold,
      fontSize: 11,
      lineHeight: 24,
    },
    sectionTitle: {
      color: t.text,
      fontFamily: f.bold,
      fontSize: 17,
      lineHeight: 25,
      letterSpacing: -0.3,
    },
    sectionDescription: {
      color: t.textSecondary,
      fontFamily: f.regular,
      fontSize: 11,
      lineHeight: 19,
      marginTop: 3,
    },
    card: {
      backgroundColor: t.surface,
      borderRadius: 21,
      borderWidth: 1,
      borderColor: t.borderLight,
      padding: 18,
      gap: 21,
    },
    field: { gap: 7 },
    labelRow: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
      gap: 8,
    },
    label: {
      fontFamily: f.semiBold,
      fontSize: 12,
      lineHeight: 20,
      color: t.text,
    },
    optional: { fontFamily: f.regular, fontSize: 10, color: t.textTertiary },
    inputWrap: {
      minHeight: 52,
      borderWidth: 1,
      borderColor: t.inputBorder,
      borderRadius: 13,
      backgroundColor: t.input,
      flexDirection: "row",
      alignItems: "center",
    },
    inputFocused: { borderColor: t.accent, backgroundColor: t.surfaceMuted },
    inputError: { borderColor: t.error },
    inputLocked: { backgroundColor: t.surfaceVariant },
    input: {
      flex: 1,
      minWidth: 0,
      fontFamily: f.medium,
      fontSize: 14,
      lineHeight: 22,
      paddingHorizontal: 13,
      paddingVertical: 14,
      color: t.text,
    },
    eye: {
      width: 44,
      minHeight: 48,
      alignItems: "center",
      justifyContent: "center",
    },
    helper: {
      fontFamily: f.regular,
      fontSize: 10,
      lineHeight: 17,
      color: t.textSecondary,
    },
    fieldError: {
      fontFamily: f.medium,
      fontSize: 11,
      lineHeight: 18,
      color: t.error,
    },
    expand: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 23,
    },
    note: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 12,
      backgroundColor: t.accentBlueLight,
      borderRadius: 17,
      padding: 17,
      marginTop: 22,
    },
    body: {
      color: t.textSecondary,
      fontFamily: f.regular,
      fontSize: 12,
      lineHeight: 21,
    },
    bottomSpace: { height: 28 },
    footer: {
      paddingHorizontal: 22,
      paddingTop: 12,
      paddingBottom: 10,
      backgroundColor: t.background,
      borderTopWidth: 1,
      borderTopColor: t.borderLight,
      gap: 9,
    },
    saveHint: {
      fontFamily: f.regular,
      fontSize: 10,
      lineHeight: 17,
      color: t.textSecondary,
      textAlign: "center",
    },
    button: {
      minHeight: 50,
      paddingHorizontal: 18,
      paddingVertical: 14,
      borderRadius: 15,
      backgroundColor: t.primary,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 9,
    },
    buttonText: {
      fontFamily: f.semiBold,
      fontSize: 13,
      lineHeight: 21,
      color: t.buttonText,
      textAlign: "center",
      flexShrink: 1,
    },
    disabledButton: { backgroundColor: t.surfaceVariant },
    secondaryButton: {
      backgroundColor: t.surfaceVariant,
      borderWidth: 1,
      borderColor: t.border,
    },
    errorBanner: {
      padding: 12,
      marginHorizontal: 22,
      marginBottom: 6,
      borderRadius: 13,
      backgroundColor: t.errorLight,
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 9,
    },
    errorBannerText: {
      flex: 1,
      fontFamily: f.medium,
      fontSize: 11,
      lineHeight: 18,
      color: t.error,
    },
    loading: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: 28,
      gap: 17,
    },
    sheet: { padding: 24, gap: 17, paddingTop: 8 },
    sheetIcon: {
      width: 58,
      height: 62,
      borderRadius: 19,
      backgroundColor: t.accentLight,
      alignItems: "center",
      justifyContent: "center",
    },
    sheetTitle: {
      fontFamily: f.bold,
      fontSize: 28,
      lineHeight: 37,
      letterSpacing: -0.8,
      color: t.text,
    },
    photoChoices: {
      backgroundColor: t.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: t.borderLight,
      overflow: "hidden",
    },
  });
