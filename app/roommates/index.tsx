import { useState } from "react";
import {
  Action,
  Card,
  Copy,
  Field,
  Options,
  row,
} from "@/components/roommates/RoommateUI";
import {
  RoommatePostForm,
  RoommateIntroduction,
  roommateFormError,
} from "@/components/roommates/RoommateForms";
import { Alert, ScrollView, Text, View, RefreshControl } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTheme } from "@/contexts/ThemeContext";
import { useAppSelector } from "@/store/hooks";
import { FUTMINNA_AREAS } from "@/utils/constants";
import {
  postLabel,
  requestLabel,
  rentShare,
  type RoommateListing,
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
} from "@/api/roommates.api";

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
    [note, setNote] = useState(""),
    [noteError, setNoteError] = useState("");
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
        <View style={{ gap: 8, marginTop: 8 }}>
          <Text
            style={{
              color: theme.accentText,
              fontFamily: "Jakarta-SemiBold",
              fontSize: 11,
              letterSpacing: 1.6,
            }}
          >
            FUTMINNA · BETTER TOGETHER
          </Text>
          <Text
            accessibilityRole="header"
            style={{
              color: theme.text,
              fontFamily: "Jakarta-SemiBold",
              fontSize: 34,
              lineHeight: 42,
              letterSpacing: -1.2,
            }}
          >
            Find a roommate.
          </Text>
        </View>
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
                            setNoteError("");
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
        <RoommateIntroduction
          post={target}
          note={note}
          setNote={setNote}
          busy={sending}
          error={noteError}
          close={() => {
            if (!sending) setTarget(null);
          }}
          send={async () => {
            if (sending || !note.trim()) return;
            setNoteError("");
            try {
              await connect({ id: target.id, message: note.trim() }).unwrap();
              setTarget(null);
              setTab("requests");
            } catch (e) {
              setNoteError(roommateFormError(e));
            }
          }}
        />
      )}
      {edit && (
        <RoommatePostForm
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
  const { theme } = useTheme();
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
              <View
                key={m.id}
                style={{
                  alignSelf: m.mine ? "flex-end" : "flex-start",
                  maxWidth: "90%",
                  padding: 14,
                  borderRadius: 16,
                  backgroundColor: m.mine
                    ? theme.accentLight
                    : theme.surfaceVariant,
                }}
              >
                <Text
                  style={{
                    color: theme.accentText,
                    fontFamily: "Jakarta-SemiBold",
                    fontSize: 11,
                    marginBottom: 5,
                  }}
                >
                  {m.mine ? "You" : r.otherName}
                </Text>
                <Copy>{m.body}</Copy>
              </View>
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
