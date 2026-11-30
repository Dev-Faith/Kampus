// Isolated booking-journey UI checks. Every API request is intercepted.
const assert = require("node:assert/strict");
const { Buffer } = require("node:buffer");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const { spawn } = require("node:child_process");
const { createFixtures, user } = require("./notification-fixtures.cjs");
const fixture = createFixtures();
const lodge = {
  id: "unit-fixture",
  landlordId: "landlord-fixture",
  title: "Sunlit self-contained apartment",
  unitLabel: "Room B12",
  description: "A calm room close to campus.",
  address: "Gidankwano Road",
  city: "Minna",
  state: "Niger",
  university: "FUTMINNA",
  campusArea: "Gidankwano",
  latitude: null,
  longitude: null,
  rent: 340000,
  serviceFee: 10000,
  numberOfRooms: 1,
  capacity: 2,
  category: "self_contained",
  status: "available",
  occupancyStatus: "AVAILABLE",
  building: {
    id: "building-fixture",
    name: "Maple House",
    city: "Minna",
    state: "Niger",
    university: "FUTMINNA",
    campusArea: "Gidankwano",
    address: "Gidankwano Road",
    latitude: null,
    longitude: null,
  },
  landlord: {
    id: "landlord-fixture",
    fullName: "Test Host",
    email: "host@example.invalid",
    phone: "+2348010000000",
    isVerified: true,
    kycStatus: "approved",
  },
  amenities: [
    { id: "power", name: "Electricity" },
    { id: "toilet", name: "Toilet" },
  ],
  images: [],
  createdAt: "2026-11-01",
  updatedAt: "2026-11-01",
};
const booking = {
  id: "booking-fixture",
  studentId: "qa-student",
  lodgeId: lodge.id,
  lodge,
  status: "PENDING",
  moveInDate: "2026-12-05T10:00:00.000Z",
  specialRequests: "I expect to arrive in the afternoon.",
  rent: 340000,
  serviceFee: 10000,
  totalAmount: 350000,
  createdAt: "2026-11-25T10:00:00.000Z",
  updatedAt: "2026-11-25T10:00:00.000Z",
  paymentMode: "flutterwave",
  escrowCheckoutEnabled: true,
  canExtendInspection: false,
  canResumeInspectionExtension: false,
  inspectionExtensionFee: 1000,
  escrow: {
    id: "escrow-fixture",
    bookingId: "booking-fixture",
    amount: 350000,
    status: "PENDING",
    studentId: "qa-student",
    landlordId: "landlord-fixture",
    createdAt: "2026-11-25T10:00:00.000Z",
    inspectionCode: "INSP-75A26A1B",
    inspectionDeadline: "2026-12-08T10:00:00.000Z",
    isInspected: false,
    reviewRequired: false,
  },
};
const writes = [];
const currentUser = () => ({ ...user("student"), profileStatus: "COMPLETED" });
const base = fixture.handle;
fixture.handle = async (url, method = "GET", body = {}) => {
  const route = new URL(url).pathname.replace(/^\/api/, "");
  const ok = (data) => ({
    status: 200,
    body: { success: true, statusCode: 200, message: "OK", data },
  });
  if (method === "OPTIONS") return ok({});
  if (method !== "GET") writes.push({ route, method, body });
  if (route === "/auth/me") return ok(currentUser());
  if (route === "/bookings")
    return ok({
      items: [structuredClone(booking)],
      pagination: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
    });
  if (route === "/bookings/booking-fixture")
    return ok(structuredClone(booking));
  if (route === "/lodges/unit-fixture") return ok(structuredClone(lodge));
  if (route === "/payments/init")
    return ok({
      paymentMode: "flutterwave",
      paymentUrl: "https://example.invalid/pay",
      amount: 350000,
    });
  return base(url, method, body);
};
const origin = process.env.KAMPUS_UI_BASE_URL || "http://localhost:8081";
const out = path.join(os.tmpdir(), "kampus-booking-check");

// Exercise the mobile client independently of Expo's development SSR cache.
const clientHtml = fs
  .readFileSync(require.resolve("@expo/cli/static/template/index.html"), "utf8")
  .replace("%LANG_ISO_CODE%", "en")
  .replace("%WEB_TITLE%", "Kampus profile check")
  .replace(
    "</body>",
    '<script src="/index.bundle?platform=web&dev=true&hot=false&lazy=true&transform.routerRoot=app"></script></body>',
  );
fs.mkdirSync(out, { recursive: true });
const browser = spawn(
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  [
    "--headless=new",
    "--disable-gpu",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--no-first-run",
    "--remote-debugging-port=9361",
    "--user-data-dir=" + path.join(out, "profile-" + Date.now()),
    "about:blank",
  ],
  { windowsHide: true, stdio: "ignore" },
);
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let socket,
  sequence = 0,
  script,
  guest = false;
const requests = [];
const pending = new Map(),
  errors = [];
function call(method, params = {}) {
  const id = ++sequence;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
    setTimeout(
      () => {
        if (pending.delete(id)) reject(Error("Timeout: " + method));
      },
      method === "Page.navigate" ? 180000 : 30000,
    ).unref();
  });
}
async function ev(expression) {
  const r = await call("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (r.exceptionDetails)
    throw Error(
      r.exceptionDetails.exception?.description || r.exceptionDetails.text,
    );
  return r.result.value;
}
async function until(expression) {
  for (let i = 0; i < 400; i++) {
    if (await ev(expression)) return;
    await delay(150);
  }
  throw Error(
    "Not ready: " +
      expression +
      "\n" +
      (await ev("document.body?.innerText?.slice(0,1800)")) +
      "\n" +
      errors.join("\n"),
  );
}
async function clickLabel(label, prefix = false) {
  const selector = `[...document.querySelectorAll('[role=button]')].find(e=>e.checkVisibility() && !e.closest('[aria-hidden="true"],[inert]') && ${prefix ? "(e.getAttribute('aria-label')||'').startsWith" : "e.getAttribute('aria-label')==="}${prefix ? "(" : ""}${JSON.stringify(label)}${prefix ? ")" : ""})`;
  assert(
    await ev(
      `(()=>{const e=${selector};if(!e)return false;e.scrollIntoView({block:'center',inline:'nearest'});return true;})()`,
    ),
    "Missing button: " + label,
  );
  await delay(200);
  const box = await ev(
    `(()=>{const r=(${selector}).getBoundingClientRect();return {x:r.x+r.width/2,y:Math.max(1,Math.min(innerHeight-1,r.y+r.height/2))};})()`,
  );
  await call("Input.dispatchMouseEvent", {
    type: "mousePressed",
    ...box,
    button: "left",
    clickCount: 1,
  });
  await call("Input.dispatchMouseEvent", {
    type: "mouseReleased",
    ...box,
    button: "left",
    clickCount: 1,
  });
  await delay(200);
}
async function shot(name) {
  await delay(700);
  assert(
    await ev("document.documentElement.scrollWidth <= innerWidth"),
    "Horizontal overflow: " + name,
  );
  let result;
  try {
    result = await call("Page.captureScreenshot", { format: "png" });
  } catch (error) {
    // A headless compositor can miss the first frame after opening an Android-style modal.
    if (!String(error).includes("Timeout: Page.captureScreenshot")) throw error;
    console.warn("Retrying screenshot after compositor timeout:", name);
    result = await call("Page.captureScreenshot", { format: "png" });
  }
  fs.writeFileSync(
    path.join(out, name + ".png"),
    Buffer.from(result.data, "base64"),
  );
}
async function load(
  role = "student",
  theme = "light",
  width = 390,
  pathname = "/notifications",
) {
  fixture.state.role = role;
  if (script)
    await call("Page.removeScriptToEvaluateOnNewDocument", {
      identifier: script,
    });
  const values = {
    "@kampus_access_token": "local-fixture-only",
    "@kampus_refresh_token": "local-fixture-only",
    "@kampus_user": JSON.stringify(currentUser()),
    "@kampus_user_role": role,
    "@kampus_onboarding_completed": "true",
    "@kampus_profile_completed": String(
      currentUser().profileStatus === "COMPLETED",
    ),
    "@kampus_biometric_enabled": "false",
    "@kampus_theme_preference": theme,
  };
  const added = await call("Page.addScriptToEvaluateOnNewDocument", {
    source: `localStorage.clear();for(const [k,v] of Object.entries(${JSON.stringify(values)}))localStorage.setItem(k,v);${guest ? 'localStorage.removeItem("@kampus_access_token");localStorage.removeItem("@kampus_refresh_token");localStorage.removeItem("@kampus_user");' : ""}`,
  });
  script = added.identifier;
  await call("Emulation.setDeviceMetricsOverride", {
    width,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await call("Page.navigate", { url: origin + pathname });
  if (pathname === "/notifications")
    await until(
      "document.body.textContent.includes('Your payment is confirmed')",
    );
}
(async () => {
  try {
    let tab;
    for (let i = 0; i < 100; i++) {
      try {
        tab = await (
          await fetch("http://127.0.0.1:9361/json/new?about:blank", {
            method: "PUT",
          })
        ).json();
        break;
      } catch {
        await delay(150);
      }
    }
    if (!tab) throw Error("Browser unavailable");
    socket = new WebSocket(tab.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      socket.onopen = resolve;
      socket.onerror = reject;
    });
    socket.onmessage = (event) => {
      const message = JSON.parse(event.data),
        p = pending.get(message.id);
      if (p) {
        pending.delete(message.id);
        if (message.error) p.reject(Error(message.error.message));
        else p.resolve(message.result);
      } else if (message.method === "Runtime.exceptionThrown")
        errors.push(
          message.params.exceptionDetails.exception?.description ||
            message.params.exceptionDetails.text,
        );
      else if (message.method === "Fetch.requestPaused") {
        const p = message.params;
        void (async () => {
          if (
            p.resourceType === "Document" &&
            new URL(p.request.url).origin === origin
          ) {
            await call("Fetch.fulfillRequest", {
              requestId: p.requestId,
              responseCode: 200,
              responseHeaders: [
                { name: "Content-Type", value: "text/html; charset=utf-8" },
              ],
              body: Buffer.from(clientHtml).toString("base64"),
            });
            return;
          }
          requests.push({ url: p.request.url, method: p.request.method });
          const r = await fixture.handle(
            p.request.url,
            p.request.method,
            JSON.parse(p.request.postData || "{}"),
          );
          await call("Fetch.fulfillRequest", {
            requestId: p.requestId,
            responseCode: r.status,
            responseHeaders: [
              { name: "Content-Type", value: "application/json" },
              { name: "Access-Control-Allow-Origin", value: origin },
              { name: "Access-Control-Allow-Headers", value: "*" },
              { name: "Access-Control-Allow-Methods", value: "*" },
            ],
            body: Buffer.from(JSON.stringify(r.body)).toString("base64"),
          });
        })().catch((e) => errors.push(e.message));
      }
    };
    await call("Page.enable");
    await call("Runtime.enable");
    // Async Redux updates are animation-frame batched; keep this tab foregrounded.
    await call("Page.bringToFront");
    await call("Emulation.setFocusEmulationEnabled", { enabled: true });
    await call("Network.enable");
    await call("Network.setCacheDisabled", { cacheDisabled: true });
    await call("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    });
    await call("Fetch.enable", {
      patterns: [
        { urlPattern: origin + "/*", resourceType: "Document" },
        { urlPattern: "https://kampus-backend.vercel.app/*" },
        { urlPattern: "http://127.0.0.1:8099/*" },
        { urlPattern: "https://www.kampus.homes/*" },
        { urlPattern: "https://kampus.homes/*" },
      ],
    });

    const visible = (text) =>
      "document.body.textContent.includes(" + JSON.stringify(text) + ")";
    const input = (label) =>
      "document.querySelector('input[aria-label=" +
      JSON.stringify(label) +
      "], textarea[aria-label=" +
      JSON.stringify(label) +
      "]')";
    async function fill(label, value) {
      const selector = input(label);
      assert(await ev("!!" + selector), "Missing input " + label);
      await ev(selector + ".scrollIntoView({block:'center'})");
      await ev(selector + ".focus()");
      await ev(selector + ".select()");
      if (value) await call("Input.insertText", { text: value });
      else {
        await call("Input.dispatchKeyEvent", {
          type: "keyDown",
          key: "Backspace",
          code: "Backspace",
          windowsVirtualKeyCode: 8,
        });
        await call("Input.dispatchKeyEvent", {
          type: "keyUp",
          key: "Backspace",
          code: "Backspace",
          windowsVirtualKeyCode: 8,
        });
      }
      await ev(selector + ".blur()");
      await delay(150);
    }

    async function open(
      pathname,
      theme = "light",
      width = 390,
      textToWait = "Every booking",
    ) {
      await load("student", theme, width, pathname);
      await until(visible(textToWait));
      assert(
        await ev("document.documentElement.scrollWidth <= innerWidth"),
        "Horizontal overflow: " + pathname,
      );
    }
    await open("/(tabs)/bookings");
    await shot("bookings-active");
    assert(
      await ev(
        "document.body.textContent.includes('Sunlit self-contained apartment')",
      ),
    );
    await clickLabel("Open Sunlit self-contained apartment. Awaiting payment");
    await until(visible("From reservation to keys"));
    await shot("booking-detail-payment");
    assert(
      await ev("document.body.textContent.includes('Complete your payment.')"),
    );
    assert.equal(writes.length, 0);

    booking.escrow.status = "HELD";
    booking.status = "CONFIRMED";
    booking.canExtendInspection = true;
    await open(
      "/booking/booking-fixture",
      "light",
      390,
      "Your private handover code",
    );
    await shot("booking-detail-inspection");
    assert(await ev("document.body.textContent.includes('INSP-75A26A1B')"));
    assert(await ev("document.body.textContent.includes('Need another day?')"));

    await open("/checkout/unit-fixture", "light", 390, "Review your booking");
    await until(visible("A clear path to your keys."));
    await shot("checkout-light");
    await fill("Message to landlord", "Please call when the room is ready.");
    assert.equal(
      await ev(input("Message to landlord") + ".value"),
      "Please call when the room is ready.",
    );
    assert.equal(writes.length, 0);

    await open("/(tabs)/bookings", "dark", 320, "Every booking");
    await shot("bookings-dark-320");
    await open(
      "/booking/booking-fixture",
      "dark",
      320,
      "Your private handover code",
    );
    await shot("booking-detail-dark-320");
    await open("/checkout/unit-fixture", "dark", 320, "Review your booking");
    await shot("checkout-dark-320");
    assert.deepEqual(errors, []);
    console.log(
      JSON.stringify({
        result: "PASS",
        screens: [
          "bookings",
          "booking detail payment",
          "booking detail inspection",
          "checkout",
        ],
        viewports: ["390 light", "320 dark"],
        apiWrites: writes.length,
        screenshots: out,
      }),
    );
  } catch (e) {
    console.error(e);
    console.error("Recent requests:", requests.slice(-12));
    console.error("Runtime errors:", errors);
    console.error(
      "UI:",
      await ev("document.body?.innerText?.slice(-2200)").catch(() => "?"),
    );
    if (socket)
      try {
        await shot("failure");
      } catch {}
    process.exitCode = 1;
  } finally {
    socket?.close();
    browser.kill();
  }
})();
