import test from "node:test";
import assert from "node:assert/strict";
import {
  activateNotification,
  normalizeNotifications,
  notificationDestination,
  notificationSections,
  notificationTime,
} from "../src/utils/notification-state.ts";
import { landlordBookingDetail } from "../src/utils/landlord-booking-detail.ts";

const note = (changes = {}) => ({
  id: "n1",
  title: "Update",
  message: "Your booking changed.",
  type: "booking",
  timestamp: "2026-11-15T09:00:00Z",
  isRead: false,
  data: { bookingId: "booking-1" },
  ...changes,
});

test("single and double response envelopes keep rows, metadata and counts together", () => {
  const payload = { items: [note()], unreadCount: 1, total: 1 };
  for (const response of [
    payload,
    { data: payload },
    { data: { data: payload } },
  ]) {
    assert.deepEqual(normalizeNotifications(response), payload);
  }
  assert.throws(() => normalizeNotifications({ success: true, data: {} }));
});
test("older notification fields and unknown types remain readable", () => {
  const result = normalizeNotifications({
    items: [
      {
        id: "old",
        type: "NEW_TYPE",
        createdAt: "2026-11-15",
        readAt: "2026-11-15",
        data: null,
      },
    ],
  });
  assert.equal(result.items[0].type, "new_type");
  assert.equal(result.items[0].timestamp, "2026-11-15");
  assert.equal(result.unreadCount, 0);
  assert.equal(notificationDestination(result.items[0], "student"), null);
});
test("booking, payment, inspection and disputes open the correct account’s booking", () => {
  for (const type of ["booking", "payment", "inspection", "security"]) {
    const item = note({ type });
    assert.deepEqual(notificationDestination(item, "student").href, {
      pathname: "/booking/[id]",
      params: { id: "booking-1" },
    });
    assert.deepEqual(notificationDestination(item, "landlord").href, {
      pathname: "/(landlord)/bookings",
      params: { bookingId: "booking-1" },
    });
  }
});
test("roommate connections and properties have specific destinations", () => {
  assert.deepEqual(
    notificationDestination(
      note({ type: "roommate", data: { connectionId: "connection-1" } }),
      "student",
    ).href,
    { pathname: "/roommates", params: { connectionId: "connection-1" } },
  );
  assert.deepEqual(
    notificationDestination(
      note({ type: "listing", data: { lodgeId: "lodge-1" } }),
      "landlord",
    ).href,
    { pathname: "/(landlord)/properties/[id]", params: { id: "lodge-1" } },
  );
});
test("legacy missing IDs fall back to relevant lists; announcements open details", () => {
  assert.equal(
    notificationDestination(note({ data: undefined }), "student").href.pathname,
    "/(tabs)/bookings",
  );
  assert.equal(
    notificationDestination(note({ type: "roommate", data: {} }), "student")
      .href.pathname,
    "/roommates",
  );
  assert.equal(
    notificationDestination(
      note({ type: "system", data: { url: "https://untrusted.invalid" } }),
      "student",
    ),
    null,
  );
  assert.equal(
    notificationDestination(
      note({ data: { bookingId: "../../admin" } }),
      "student",
    ).href.pathname,
    "/(tabs)/bookings",
  );
});
test("navigation happens before a pending read receipt and remains open on failure", async () => {
  const events = [];
  let fail;
  activateNotification(
    note(),
    () => events.push("opened"),
    () => {
      events.push("saving");
      return new Promise((_, reject) => {
        fail = reject;
      });
    },
    () => events.push("read-error"),
  );
  assert.deepEqual(events, ["opened", "saving"]);
  fail(new Error("offline"));
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(events, ["opened", "saving", "read-error"]);
});
test("already read notifications still open without another write", () => {
  let opened = false;
  activateNotification(
    note({ isRead: true }),
    () => {
      opened = true;
    },
    () => {
      throw new Error("Unexpected write");
    },
    () => {},
  );
  assert.equal(opened, true);
});
test("sections use local calendar dates, sort newest first and filter related updates", () => {
  const now = new Date(2026, 10, 15, 12);
  const rows = [
    note({
      id: "yesterday",
      timestamp: new Date(2026, 10, 14, 23).toISOString(),
    }),
    note({
      id: "today",
      timestamp: new Date(2026, 10, 15, 1).toISOString(),
      isRead: true,
    }),
    note({
      id: "roommate",
      type: "roommate",
      data: { connectionId: "c1" },
      timestamp: new Date(2026, 10, 13).toISOString(),
    }),
  ];
  assert.deepEqual(
    notificationSections(rows, "all", now).map((s) => s.title),
    ["Today", "Yesterday", "Earlier"],
  );
  assert.deepEqual(
    notificationSections(rows, "unread", now).flatMap((s) =>
      s.data.map((n) => n.id),
    ),
    ["yesterday", "roommate"],
  );
  assert.equal(
    notificationSections(rows, "bookings", now).flatMap((s) => s.data).length,
    2,
  );
  assert.equal(
    notificationSections(rows, "roommates", now)[0].data[0].id,
    "roommate",
  );
  assert.equal(rows[0].id, "yesterday", "does not mutate the API cache");
  assert.equal(notificationTime("bad"), "");
});
test("landlord deep links adapt the owned detail endpoint, including cancelled bookings", () => {
  const result = landlordBookingDetail({
    data: {
      data: {
        id: "b1",
        status: "CANCELLED",
        tenant: {
          name: "Student",
          email: "qa@example.invalid",
          phone: "00000000000",
        },
        rent: 120000,
        totalAmount: 120000,
        escrow: { status: "REFUNDED" },
      },
    },
  });
  assert.equal(result.status, "CANCELLED");
  assert.equal(result.tenantName, "Student");
  assert.equal(result.estimatedRent, 120000);
  assert.equal(result.escrow.status, "REFUNDED");
  assert.throws(() => landlordBookingDetail({ data: { id: "student-only" } }));
});
