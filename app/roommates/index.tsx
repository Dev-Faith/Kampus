import { useState, type ReactNode } from "react";
import {
  Alert,
  Modal,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTheme } from "@/contexts/ThemeContext";
import { useAppSelector } from "@/store/hooks";
import { FUTMINNA_AREAS } from "@/utils/constants";
import {
  INTENTS,
  postLabel,
  requestLabel,
  rentShare,
  type RoommateListing,
  type HousingIntent,
  type Introduction,
} from "@/types/roommate.types";
import {
  useGetRoommatesQuery,
  useGetMyRoommateListingQuery,
  useRoommateInboxQuery,
  useDecideRoommateMutation,
  useRoommateMessagesQuery,
  useSendRoommateMessageMutation,
  useHideRoommateListingMutation,
  useConnectRoommateMutation,
  useSaveRoommateListingMutation,
} from "@/api/roommates.api";

function Copy({
  children,
  title = false,
}: {
  children: ReactNode;
  title?: boolean;
}) {
  const { theme } = useTheme();
  return (
    <Text
      style={{
        color: title ? theme.text : theme.textSecondary,
        fontFamily: title ? "Jakarta-Bold" : "Jakarta-Regular",
        fontSize: title ? 18 : 14,
        lineHeight: title ? 25 : 21,
      }}
    >
      {children}
    </Text>
  );
}
function Action({
  label,
  onPress,
  active = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  active?: boolean;
  disabled?: boolean;
}) {
  const { theme } = useTheme();
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityState={{ disabled, selected: active }}
      disabled={disabled}
      onPress={onPress}
      style={{
        alignSelf: "flex-start",
        borderRadius: 22,
        borderWidth: 1,
        borderColor: theme.border,
        backgroundColor: active ? theme.primary : theme.surface,
        paddingHorizontal: 14,
        paddingVertical: 10,
        opacity: disabled ? 0.55 : 1,
      }}
    >
      <Text
        style={{
          color: active ? theme.buttonText : theme.text,
          fontFamily: "Jakarta-SemiBold",
        }}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}
function Field({
  label,
  value,
  change,
  numeric = false,
  maxLength = 1000,
  multi = false,
}: {
  label: string;
  value: string;
  change: (s: string) => void;
  numeric?: boolean;
  maxLength?: number;
  multi?: boolean;
}) {
  const { theme } = useTheme();
  return (
    <View style={{ gap: 5 }}>
      <Copy>{label}</Copy>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={change}
        keyboardType={numeric ? "decimal-pad" : "default"}
        maxLength={maxLength}
        multiline={multi}
        style={{
          color: theme.text,
          backgroundColor: theme.surface,
          borderColor: theme.border,
          borderWidth: 1,
          borderRadius: 12,
          padding: 12,
          minHeight: multi ? 75 : 44,
        }}
      />
    </View>
  );
}
function Card({ children }: { children: ReactNode }) {
  const { theme } = useTheme();
  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: theme.border,
        backgroundColor: theme.surface,
        borderRadius: 18,
        padding: 16,
        gap: 10,
      }}
    >
      {children}
    </View>
  );
}
const row = { flexDirection: "row", flexWrap: "wrap", gap: 8 } as const;
function Options({
  items,
  value,
  select,
}: {
  items: [string, string][];
  value: string;
  select: (s: string) => void;
}) {
  return (
    <View style={row}>
      {items.map(([id, label]) => (
        <Action
          key={id}
          active={value === id}
          label={label}
          onPress={() => select(id)}
        />
      ))}
    </View>
  );
}
const areaOptions: [string, string][] = FUTMINNA_AREAS.map((a) => [
  a.id,
  a.campusGroup === "bosso" ? "Bosso · " + a.name : a.name,
]);
function problem(e: unknown) {
  const msg = (e as { data?: { message?: unknown } })?.data?.message;
  Alert.alert(
    "Couldn’t complete the request",
    typeof msg === "string" ? msg : "Please try again.",
  );
}
function Sheet({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const { theme } = useTheme();
  return (
    <Modal visible animationType="slide" onRequestClose={close}>
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 16, padding: 20 }}
        >
          <View
            style={{
              ...row,
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <Copy title>{title}</Copy>
            <Action label="Back" onPress={close} />
          </View>
          {children}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
export default function RoommatesScreen() {
  const { user, isAuthenticated, userRole } = useAppSelector((s) => s.auth);
  const params = useLocalSearchParams<{ connectionId?: string }>();
  const serverRole = user && "role" in user ? user.role : undefined;
  const student =
    isAuthenticated &&
    (serverRole ? serverRole === "STUDENT" : userRole === "student");
  const department =
    user && "student" in user
      ? user.student?.department
      : user && "department" in user
        ? user.department
        : "";
  return (
    <Roommates
      key={(user?.id ?? "guest") + ":" + (params.connectionId ?? "")}
      userId={student ? user?.id : undefined}
      guest={!isAuthenticated}
      initialRequest={params.connectionId}
      department={department ?? ""}
    />
  );
}
function Roommates({
  userId,
  guest,
  initialRequest,
  department,
}: {
  userId?: string;
  guest: boolean;
  initialRequest?: string;
  department: string;
}) {
  const router = useRouter(),
    { theme } = useTheme();
  const [tab, setTab] = useState(initialRequest ? "requests" : "browse"),
    [filters, setFilters] = useState(false),
    [intent, setIntent] = useState(""),
    [area, setArea] = useState(""),
    [budget, setBudget] = useState(""),
    [max, setMax] = useState<number>(),
    [page, setPage] = useState(1);
  const [edit, setEdit] = useState(false),
    [target, setTarget] = useState<RoommateListing | null>(null),
    [note, setNote] = useState("");
  const feed = useGetRoommatesQuery(
    {
      university: "FUTMINNA",
      page,
      pageSize: 12,
      housingIntent: intent || undefined,
      area: area || undefined,
      maxAnnualShare: max,
    },
    { refetchOnMountOrArgChange: true },
  );
  const own = useGetMyRoommateListingQuery(userId || "", {
    skip: !userId,
    refetchOnMountOrArgChange: true,
  });
  const inbox = useRoommateInboxQuery(userId || "", {
    skip: !userId,
    refetchOnMountOrArgChange: true,
    pollingInterval: tab === "requests" ? 30000 : 0,
  });
  const [pause, { isLoading: pausing }] = useHideRoommateListingMutation(),
    [connect, { isLoading: sending }] = useConnectRoommateMutation();
  const p = own.currentData,
    items = feed.currentData?.items || [],
    requests = inbox.currentData || [];
  const start = (action: () => void) => {
    if (guest) router.push("/(auth)/login");
    else if (userId) action();
  };
  const refresh = () => {
    void feed.refetch();
    if (userId) {
      void inbox.refetch();
      void own.refetch();
    }
  };
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.background }}
      edges={["top", "bottom"]}
    >
      <ScrollView
        contentContainerStyle={{ padding: 18, gap: 16 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={feed.isFetching && !feed.isLoading}
            onRefresh={refresh}
          />
        }
      >
        <Action label="Back" onPress={() => router.back()} />
        <Copy title>Find a roommate</Copy>
        <Copy>
          Share a room near FUTMINNA or find someone to house-hunt with.
        </Copy>
        <View style={row}>
          <Action
            label="Browse posts"
            active={tab === "browse"}
            onPress={() => setTab("browse")}
          />
          {userId && (
            <Action
              label={
                "My requests" +
                (requests.some(
                  (r) => r.direction === "RECEIVED" && r.status === "PENDING",
                )
                  ? " · New"
                  : "")
              }
              active={tab === "requests"}
              onPress={() => setTab("requests")}
            />
          )}
        </View>
        {tab === "browse" ? (
          <>
            {(guest || userId) && (
              <Action
                label={p ? "Edit my post" : "Create a post"}
                active
                disabled={!!userId && (own.isLoading || own.isError)}
                onPress={() => start(() => setEdit(true))}
              />
            )}
            {userId && (own.isError || inbox.isError) && (
              <Action
                label="Couldn’t load your post or requests · Retry"
                onPress={refresh}
              />
            )}
            {p && (
              <Card>
                <Copy>
                  {p.isHidden
                    ? "Your post is under moderation"
                    : p.isActive
                      ? "Your post is visible"
                      : "Your post is paused"}
                </Copy>
                {p.isActive && !p.isHidden && (
                  <Action
                    label="Pause post"
                    disabled={pausing}
                    onPress={() => {
                      void pause().unwrap().catch(problem);
                    }}
                  />
                )}
              </Card>
            )}
            <Action
              label={
                (filters ? "Hide filters" : "Filter posts") +
                (area || intent || max ? " · Active" : "")
              }
              onPress={() => setFilters(!filters)}
            />
            {filters && (
              <Card>
                <Copy>Housing situation</Copy>
                <Options
                  value={intent}
                  select={(v) => {
                    setIntent(v);
                    setPage(1);
                  }}
                  items={[
                    ["", "Either"],
                    ["HAS_ROOM", "Has a room"],
                    ["SEARCH_TOGETHER", "Searching together"],
                  ]}
                />
                <Copy>FUTMINNA area</Copy>
                <Options
                  items={[["", "All areas"], ...areaOptions]}
                  value={area}
                  select={(v) => {
                    setArea(v);
                    setPage(1);
                  }}
                />
                <Field
                  label="Maximum yearly share (₦)"
                  value={budget}
                  change={setBudget}
                  numeric
                />
                <Action
                  label="Apply budget"
                  onPress={() => {
                    const n = Number(budget);
                    if (
                      budget &&
                      (!Number.isFinite(n) || n < 1 || n > 9999999999999)
                    )
                      return Alert.alert("Enter a valid yearly amount.");
                    setMax(budget ? n : undefined);
                    setPage(1);
                  }}
                />
              </Card>
            )}
            {feed.isError ? (
              <Action label="Couldn’t load posts · Retry" onPress={refresh} />
            ) : !feed.currentData ? (
              <Copy>Loading posts…</Copy>
            ) : !items.length ? (
              <Card>
                <Copy title>No posts for this search</Copy>
                <Copy>Try another area or post what you’re looking for.</Copy>
                {area || intent || max ? (
                  <Action
                    label="Clear filters"
                    onPress={() => {
                      setIntent("");
                      setArea("");
                      setMax(undefined);
                      setBudget("");
                      setPage(1);
                    }}
                  />
                ) : null}
              </Card>
            ) : (
              items.map((post) => {
                const existing = requests.find(
                  (r) => r.direction === "SENT" && r.listingId === post.id,
                );
                return (
                  <Card key={post.id}>
                    <Copy>{postLabel(post.housingIntent)}</Copy>
                    <Copy title>{post.name}</Copy>
                    <Copy>
                      {areaOptions.find(([id]) => id === post.area)?.[1] ||
                        "Area not specified"}{" "}
                      · {post.university}
                    </Copy>
                    <Copy>
                      {rentShare(post)} ·{" "}
                      {post.housingIntent === "HAS_ROOM"
                        ? "per roommate"
                        : "personal budget"}
                    </Copy>
                    {[
                      post.department,
                      post.level,
                      post.sleepSchedule,
                      post.cleanliness,
                      post.cookingHabits,
                    ].filter(Boolean).length > 0 && (
                      <Copy>
                        {[
                          post.department,
                          post.level,
                          post.sleepSchedule,
                          post.cleanliness,
                          post.cookingHabits,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </Copy>
                    )}
                    {!!post.bio && <Copy>{post.bio}</Copy>}
                    {post.id === p?.id ? (
                      <Copy>Your post</Copy>
                    ) : existing ? (
                      <Action
                        label={
                          requestLabel(existing.status) + " · View request"
                        }
                        onPress={() => setTab("requests")}
                      />
                    ) : guest || userId ? (
                      <Action
                        label="Introduce myself"
                        disabled={
                          !!userId &&
                          (own.isLoading ||
                            own.isError ||
                            !inbox.currentData ||
                            inbox.isError)
                        }
                        onPress={() =>
                          start(() => {
                            setNote("");
                            setTarget(post);
                          })
                        }
                      />
                    ) : null}
                  </Card>
                );
              })
            )}
            {feed.currentData && feed.currentData.pagination.totalPages > 1 && (
              <View style={row}>
                <Action
                  label="Previous"
                  disabled={page === 1}
                  onPress={() => setPage(page - 1)}
                />
                <Copy>
                  Page {page} of {feed.currentData.pagination.totalPages}
                </Copy>
                <Action
                  label="Next"
                  disabled={page >= feed.currentData.pagination.totalPages}
                  onPress={() => setPage(page + 1)}
                />
              </View>
            )}
          </>
        ) : (
          <>
            {inbox.isError ? (
              <Action
                label="Couldn’t load requests · Retry"
                onPress={refresh}
              />
            ) : !inbox.currentData ? (
              <Copy>Loading requests…</Copy>
            ) : requests.length ? (
              requests
                .slice()
                .sort(
                  (a, b) =>
                    Number(b.id === initialRequest) -
                    Number(a.id === initialRequest),
                )
                .map((r) => (
                  <Request
                    key={r.id}
                    r={r}
                    userId={userId!}
                    initial={r.id === initialRequest}
                  />
                ))
            ) : (
              <Copy>Your introductions and replies will appear here.</Copy>
            )}
          </>
        )}
      </ScrollView>
      {target && (
        <Sheet
          title={"Introduce yourself to " + target.name}
          close={() => {
            if (!sending) setTarget(null);
          }}
        >
          <Field
            label="Private introduction"
            value={note}
            change={setNote}
            multi
            maxLength={500}
          />
          <Copy>They can accept to start a private conversation.</Copy>
          <Action
            label="Send introduction"
            active
            disabled={sending || !note.trim()}
            onPress={async () => {
              try {
                await connect({ id: target.id, message: note.trim() }).unwrap();
                setTarget(null);
                setTab("requests");
              } catch (e) {
                problem(e);
              }
            }}
          />
        </Sheet>
      )}
      {edit && (
        <PostForm
          post={p}
          department={department}
          close={() => setEdit(false)}
        />
      )}
    </SafeAreaView>
  );
}
function Request({
  r,
  userId,
  initial,
}: {
  r: Introduction;
  userId: string;
  initial: boolean;
}) {
  const [open, setOpen] = useState(initial && r.status === "ACCEPTED"),
    [body, setBody] = useState("");
  const [decide, { isLoading }] = useDecideRoommateMutation(),
    [send, { isLoading: sending }] = useSendRoommateMessageMutation();
  const chat = useRoommateMessagesQuery(
    { id: r.id, userId },
    {
      skip: !open,
      refetchOnMountOrArgChange: true,
      pollingInterval: open ? 30000 : 0,
    },
  );
  const change = (status: string) => {
    void decide({ id: r.id, status }).unwrap().catch(problem);
  };
  return (
    <Card>
      <Copy title>
        {r.direction === "SENT" ? "To" : "From"} {r.otherName}
      </Copy>
      <Copy>{requestLabel(r.status)}</Copy>
      {r.status === "PENDING" && !r.listingActive && (
        <Copy>
          {r.direction === "RECEIVED"
            ? "Your post is paused. Publish it again before accepting."
            : "This post is paused. You can withdraw this request."}
        </Copy>
      )}
      {!!r.message && <Copy>{r.message}</Copy>}
      <View style={row}>
        {r.status === "PENDING" &&
          (r.direction === "RECEIVED" ? (
            <>
              <Action
                label="Accept"
                active
                disabled={isLoading || !r.listingActive}
                onPress={() => change("ACCEPTED")}
              />
              <Action
                label="Decline"
                disabled={isLoading}
                onPress={() => change("DECLINED")}
              />
            </>
          ) : (
            <Action
              label="Withdraw"
              disabled={isLoading}
              onPress={() => change("CLOSED")}
            />
          ))}
        {(r.status === "ACCEPTED" || r.status === "CLOSED") && (
          <Action
            label={open ? "Hide conversation" : "View conversation"}
            onPress={() => setOpen(!open)}
          />
        )}
        {r.status === "ACCEPTED" && (
          <Action
            label="Close conversation"
            disabled={isLoading}
            onPress={() =>
              Alert.alert("Close this conversation for both students?", "", [
                { text: "Keep open", style: "cancel" },
                { text: "Close", onPress: () => change("CLOSED") },
              ])
            }
          />
        )}
      </View>
      {open && (
        <>
          <Copy>Latest 50 private messages</Copy>
          {chat.isError ? (
            <Action
              label="Couldn’t load messages · Retry"
              onPress={() => chat.refetch()}
            />
          ) : !chat.currentData ? (
            <Copy>Loading…</Copy>
          ) : chat.currentData.length ? (
            chat.currentData.map((m) => (
              <Copy key={m.id}>
                {m.mine ? "You" : r.otherName} · {m.body}
              </Copy>
            ))
          ) : (
            <Copy>No messages yet.</Copy>
          )}
          {r.status === "ACCEPTED" && (
            <>
              <Field label="Message" value={body} change={setBody} multi />
              <Action
                label="Send message"
                active
                disabled={!body.trim() || sending}
                onPress={async () => {
                  try {
                    await send({ id: r.id, body: body.trim() }).unwrap();
                    setBody("");
                  } catch (e) {
                    problem(e);
                  }
                }}
              />
            </>
          )}
        </>
      )}
    </Card>
  );
}
function PostForm({
  post,
  department,
  close,
}: {
  post?: RoommateListing | null;
  department: string;
  close: () => void;
}) {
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
  const labels = {
    department: "Department",
    level: "Study level",
    sleepSchedule: "Sleep schedule",
    cleanliness: "Cleaning routine",
    cookingHabits: "Cooking habits",
  };
  return (
    <Sheet
      title={post ? "Edit your post" : "Create a roommate post"}
      close={() => {
        if (!isLoading) close();
      }}
    >
      <Copy>What’s your situation?</Copy>
      <Options
        items={Object.entries(INTENTS)}
        value={intent}
        select={(s) => setIntent(s as HousingIntent)}
      />
      <Copy>
        {intent === "HAS_ROOM"
          ? "Where is the room?"
          : "Where would you like to live?"}
      </Copy>
      <Options items={areaOptions} value={area} select={setArea} />
      <Field
        label={
          (intent === "HAS_ROOM"
            ? "Roommate’s yearly rent share"
            : "Your maximum yearly rent share") + " (₦)"
        }
        numeric
        value={amount}
        change={setAmount}
      />
      {post && post.annualShare == null && (
        <Copy>
          Your old post lists {rentShare(post)}. Enter the yearly amount you
          want to publish.
        </Copy>
      )}
      <Field
        label="What should a roommate know?"
        value={bio}
        change={setBio}
        multi
      />
      <Copy>Leave private contact details out of your public post.</Copy>
      <Action
        label={
          more ? "Hide optional details" : "Add study and living preferences"
        }
        onPress={() => setMore(!more)}
      />
      {more &&
        (Object.keys(labels) as (keyof typeof labels)[]).map((k) => (
          <Field
            key={k}
            label={labels[k]}
            value={extra[k]}
            change={(v) => setExtra({ ...extra, [k]: v })}
            maxLength={k === "department" ? 255 : 100}
          />
        ))}
      <Action
        active
        disabled={isLoading}
        label={
          post?.isHidden
            ? "Save changes"
            : post && !post.isActive
              ? "Publish again"
              : "Publish post"
        }
        onPress={async () => {
          const n = Number(amount);
          if (
            !intent ||
            !area ||
            !Number.isFinite(n) ||
            n < 1 ||
            n > 9999999999999
          )
            return Alert.alert(
              "Choose a housing situation, area and valid yearly rent share.",
            );
          try {
            await save({
              university: "FUTMINNA",
              housingIntent: intent,
              area,
              annualShare: n,
              bio,
              ...extra,
            }).unwrap();
            close();
          } catch (e) {
            problem(e);
          }
        }}
      />
    </Sheet>
  );
}
