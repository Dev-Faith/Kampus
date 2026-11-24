import type {
  Notification,
  NotificationsResponse,
} from "../types/notification.types";

const object = (value: unknown): Record<string, unknown> | undefined =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;

/** Accept the API's envelope, including older deployments with a second envelope. */
export function normalizeNotifications(
  response: unknown,
): NotificationsResponse {
  let payload = object(response);
  for (
    let depth = 0;
    depth < 4 && payload && !Array.isArray(payload.items);
    depth++
  ) {
    payload = object(payload.data);
  }
  if (!payload || !Array.isArray(payload.items))
    throw new Error("Invalid notifications response");
  const items = payload.items.map((value): Notification => {
    const row = object(value);
    if (!row || typeof row.id !== "string")
      throw new Error("Invalid notification");
    return {
      id: row.id,
      title: typeof row.title === "string" ? row.title : "Kampus update",
      message: typeof row.message === "string" ? row.message : "",
      type: typeof row.type === "string" ? row.type.toLowerCase() : "other",
      timestamp:
        typeof row.timestamp === "string"
          ? row.timestamp
          : typeof row.createdAt === "string"
            ? row.createdAt
            : "",
      isRead:
        typeof row.isRead === "boolean" ? row.isRead : Boolean(row.readAt),
      data: object(row.data),
    };
  });
  const count = (value: unknown, fallback: number) =>
    typeof value === "number" && Number.isFinite(value) && value >= 0
      ? Math.floor(value)
      : fallback;
  return {
    items,
    unreadCount: count(
      payload.unreadCount,
      items.filter((item) => !item.isRead).length,
    ),
    total: count(payload.total, items.length),
  };
}

const id = (value: unknown) =>
  typeof value === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/.test(value)
    ? value
    : undefined;

export function notificationDestination(
  item: Notification,
  role: string | null,
) {
  const landlord = role?.toLowerCase() === "landlord";
  const bookingId = id(item.data?.bookingId);
  const connectionId = id(item.data?.connectionId);
  const lodgeId = id(item.data?.lodgeId);
  if (connectionId)
    return {
      label: "Open conversation",
      href: { pathname: "/roommates" as const, params: { connectionId } },
    };
  if (bookingId)
    return landlord
      ? {
          label: "View booking",
          href: {
            pathname: "/(landlord)/bookings" as const,
            params: { bookingId },
          },
        }
      : {
          label: "View booking",
          href: {
            pathname: "/booking/[id]" as const,
            params: { id: bookingId },
          },
        };
  if (lodgeId)
    return landlord
      ? {
          label: "View property",
          href: {
            pathname: "/(landlord)/properties/[id]" as const,
            params: { id: lodgeId },
          },
        }
      : {
          label: "View unit",
          href: {
            pathname: "/property-detail/[id]" as const,
            params: { id: lodgeId },
          },
        };
  switch (item.type.toLowerCase()) {
    case "booking":
    case "payment":
    case "inspection":
    case "dispute":
      return {
        label: "View bookings",
        href: {
          pathname: landlord
            ? ("/(landlord)/bookings" as const)
            : ("/(tabs)/bookings" as const),
        },
      };
    case "roommate":
      return {
        label: "View roommates",
        href: { pathname: "/roommates" as const },
      };
    // General announcements and security notices open their full text in the inbox.
    // Never follow arbitrary URLs supplied in notification data.
    default:
      return null;
  }
}

export function notificationCategory(item: Notification) {
  if (item.data?.disputeId || item.type === "dispute") return "Dispute";
  switch (item.type) {
    case "booking":
      return "Booking";
    case "payment":
      return "Payment";
    case "inspection":
      return "Inspection";
    case "roommate":
      return "Roommates";
    case "security":
      return "Account";
    case "listing":
      return "Property";
    default:
      return "Kampus";
  }
}

export type NotificationFilter = "all" | "unread" | "bookings" | "roommates";

export function notificationSections(
  items: Notification[],
  filter: NotificationFilter,
  now = new Date(),
) {
  const today = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();
  const yesterday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - 1,
  ).getTime();
  const sections = ["Today", "Yesterday", "Earlier"].map((title) => ({
    title,
    data: [] as Notification[],
  }));
  items
    .filter(
      (item) =>
        filter === "all" ||
        (filter === "unread"
          ? !item.isRead
          : filter === "roommates"
            ? item.type === "roommate" || Boolean(item.data?.connectionId)
            : Boolean(item.data?.bookingId) ||
              ["booking", "payment", "inspection", "dispute"].includes(
                item.type,
              )),
    )
    .sort(
      (a, b) => (Date.parse(b.timestamp) || 0) - (Date.parse(a.timestamp) || 0),
    )
    .forEach((item) => {
      const time = Date.parse(item.timestamp);
      sections[time >= today ? 0 : time >= yesterday ? 1 : 2].data.push(item);
    });
  return sections.filter((section) => section.data.length);
}

export function notificationTime(timestamp: string, now = Date.now()) {
  const time = Date.parse(timestamp);
  if (!Number.isFinite(time)) return "";
  const minutes = Math.max(0, Math.floor((now - time) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  return new Date(time).toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    ...(new Date(time).getFullYear() !== new Date(now).getFullYear()
      ? ({ year: "numeric" } as const)
      : {}),
  });
}

/** Opening a destination must never wait for the read receipt. */
export function activateNotification(
  item: Notification,
  open: () => void,
  markRead: (id: string) => Promise<unknown>,
  onReadError: () => void,
) {
  open();
  if (!item.isRead) void markRead(item.id).catch(onReadError);
}
