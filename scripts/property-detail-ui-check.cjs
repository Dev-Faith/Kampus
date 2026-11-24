// Exercise the mobile React Native screen in a browser, with every API request intercepted.
/* global __dirname */
const assert = require("node:assert/strict");
const { Buffer } = require("node:buffer");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const { spawn } = require("node:child_process");
const { createFixtures, user } = require("./notification-fixtures.cjs");
const fixture = createFixtures();
const photo =
  "data:image/jpeg;base64," +
  fs
    .readFileSync(path.join(__dirname, "../assets/img/Dee.jpg"))
    .toString("base64");
const unit = {
  id: "unit-fixture",
  title: "A quieter corner of campus",
  category: "self_contained",
  landlordId: "host-fixture",
  landlord: {
    id: "host-fixture",
    fullName: "Sample Host",
    phone: "+2348010000000",
    email: "host@example.invalid",
    isVerified: false,
  },
  building: { name: "Courtyard Lodge" },
  unitLabel: "Room 4",
  rent: 250000,
  description:
    "A light-filled room with space to settle in, study and make yourself at home. This is an isolated interface fixture, not a real listing. Ask your landlord about the room and confirm the facilities during your inspection. A longer description lets us check the read-more interaction.",
  address: "Sample street",
  city: "Minna",
  state: "Niger",
  campusArea: "gidankwano",
  numberOfRooms: 1,
  capacity: 2,
  status: "available",
  saved: false,
  images: [
    { id: "one", url: photo, isPrimary: true },
    { id: "two", url: photo, isPrimary: false },
  ],
  amenities: [
    "Toilet",
    "Kitchen",
    "Electricity",
    "Borehole",
    "Wardrobe",
    "Security Guard / Gateman",
  ].map((name, id) => ({ id: String(id), name })),
  rules: ["No smoking indoors", "Please keep shared spaces clean"],
};
const originalHandle = fixture.handle;
fixture.handle = async (url, method, body) => {
  const route = new URL(url).pathname.replace(/^\/api/, "");
  if (route === "/lodges/unit-fixture")
    return {
      status: failUnit ? 503 : 200,
      body: {
        success: !failUnit,
        data: {
          ...unit,
          status: unavailable ? "booked" : "available",
          images: noPhotos ? [] : unit.images,
        },
      },
    };
  if (route === "/bookings")
    return {
      status: 200,
      body: {
        success: true,
        data: {
          items: ownBooking
            ? [
                {
                  id: "booking-fixture",
                  lodgeId: "unit-fixture",
                  lodge: { id: "unit-fixture" },
                  status: "PENDING",
                },
              ]
            : [],
          pagination: {
            total: ownBooking ? 1 : 0,
            totalPages: 1,
            page: 1,
            pageSize: 20,
          },
        },
      },
    };
  return originalHandle(url, method, body);
};
const origin = process.env.KAMPUS_UI_BASE_URL || "http://localhost:8081";
const out = path.join(os.tmpdir(), "kampus-property-check");

// Exercise the mobile client independently of Expo's development SSR cache.
const clientHtml = fs
  .readFileSync(require.resolve("@expo/cli/static/template/index.html"), "utf8")
  .replace("%LANG_ISO_CODE%", "en")
  .replace("%WEB_TITLE%", "Kampus property check")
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
    "--remote-debugging-port=9357",
    "--user-data-dir=" + path.join(out, "profile-" + Date.now()),
    "about:blank",
  ],
  { windowsHide: true, stdio: "ignore" },
);
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let socket,
  sequence = 0,
  script,
  failUnit = false,
  ownBooking = false,
  unavailable = false,
  noPhotos = false;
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
  for (let i = 0; i < 1200; i++) {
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
    "@kampus_user": JSON.stringify(user(role)),
    "@kampus_user_role": role,
    "@kampus_onboarding_completed": "true",
    "@kampus_profile_completed": "true",
    "@kampus_biometric_enabled": "false",
    "@kampus_theme_preference": theme,
  };
  const added = await call("Page.addScriptToEvaluateOnNewDocument", {
    source: `localStorage.clear();for(const [k,v] of Object.entries(${JSON.stringify(values)}))localStorage.setItem(k,v);`,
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
          await fetch("http://127.0.0.1:9357/json/new?about:blank", {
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
      ],
    });

    const visible = (text) =>
      "document.body.textContent.includes(" + JSON.stringify(text) + ")";
    const scrollToText = async (text) => {
      await ev(
        "(()=>{const e=[...document.querySelectorAll('div')].find(e=>e.textContent===" +
          JSON.stringify(text) +
          "&& e.children.length===0);e?.scrollIntoView({block:'center'});})()",
      );
      await delay(400);
    };
    if (process.env.KAMPUS_UI_EDGE_ONLY !== "1") {
      await load("student", "light", 390, "/property-detail/unit-fixture");
      await until(visible(unit.title));
      await until(
        '!!document.querySelector(\'[aria-label="Reserve unit"]:not([aria-disabled="true"])\')',
      );
      await shot("detail-light");
      await clickLabel("Open photo 1 of 2");
      await until(visible("A closer look"));
      await shot("gallery");
      await clickLabel("Close photo gallery");
      await clickLabel("Show photo 2");
      await until(
        "!!document.querySelector('[aria-label=\"Open photo 2 of 2\"]')",
      );
      await scrollToText("See the room.\nFeel at home.");
      await shot("inspection-light");
      await clickLabel("Read more about this space");
      await until(
        "!!document.querySelector('[aria-label=\"Read less about this space\"]')",
      );
      await clickLabel("Contact landlord");
      await until(visible("Say hello."));
      await shot("contact-light");
      assert(
        await ev(
          "!!document.querySelector('[aria-label=\"Chat on WhatsApp\"]')",
        ),
      );
      await clickLabel("Close Contact landlord");
      await clickLabel("Reserve unit");
      await until(visible("Plan your move."));
      await shot("reservation-light");
      assert(
        await ev(visible("At checkout")),
        "Do not invent a missing service fee",
      );
      assert(!(await ev(visible("₦15,000"))));
      await clickLabel("Choose move-in date");
      await ev(
        "(()=>{const e=document.querySelector('[aria-label=\"Move-in date YYYY-MM-DD\"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'not-a-date');e.dispatchEvent(new Event('input',{bubbles:true}));})()",
      );
      await until(visible("Enter a valid date"));
      assert(
        await ev(
          "document.querySelector('[aria-label=\"Continue to booking\"]').getAttribute('aria-disabled')==='true'",
        ),
      );
      await clickLabel("Move in in 14 days");
      await clickLabel("Continue to booking");
      await until("location.pathname.includes('/checkout/unit-fixture')");
      assert(
        await ev("new URLSearchParams(location.search).has('moveInDate')"),
        "Pass move-in date to checkout",
      );
      assert.equal(
        requests.filter(
          (r) => r.method === "POST" && /\/bookings|\/payments/.test(r.url),
        ).length,
        0,
        "Form must not create or charge a booking",
      );
      console.log(
        "Gallery, description, contact, fee display, date validation and checkout routing passed.",
      );

      await load("student", "dark", 390, "/property-detail/unit-fixture");
      await until(visible(unit.title));
      await shot("detail-dark");
      await scrollToText("See the room.\nFeel at home.");
      await shot("inspection-dark");
      await clickLabel("Reserve unit");
      await until(visible("Plan your move."));
      await shot("reservation-dark");
      await clickLabel("Close Plan your move");
      await load("student", "light", 320, "/property-detail/unit-fixture");
      await until(visible(unit.title));
      await shot("detail-small");
      await scrollToText("See the room.\nFeel at home.");
      await shot("inspection-small");
      await clickLabel("Reserve unit");
      await until(visible("Plan your move."));
      await shot("reservation-small");
      await clickLabel("Close Plan your move");
    }
    unavailable = true;
    await load("student", "light", 390, "/property-detail/unit-fixture");
    await until(visible("Reserved / unavailable"));
    assert(
      await ev(
        "document.querySelector('[aria-label=\"Unavailable\"]').getAttribute('aria-disabled')==='true'",
      ),
    );
    ownBooking = true;
    await load("student", "light", 390, "/property-detail/unit-fixture");
    await until(visible("Reserved by you"));
    await clickLabel("View booking");
    await until("location.pathname.includes('/booking/booking-fixture')");
    ownBooking = false;
    unavailable = false;
    noPhotos = true;
    await load("student", "light", 390, "/property-detail/unit-fixture");
    await until(visible("A space waiting to be seen."));
    await shot("empty-gallery");
    failUnit = true;
    await load("student", "light", 390, "/property-detail/unit-fixture");
    await until(visible("Let’s try that again."));
    await shot("load-error");
    failUnit = false;
    await clickLabel("Retry loading unit");
    await until(visible(unit.title));
    await load("landlord", "dark", 390, "/property-detail/unit-fixture");
    await until(visible("You’re viewing this unit with a landlord account."));
    assert(
      !(await ev("!!document.querySelector('[aria-label=\"Reserve unit\"]')")),
    );
    assert.equal(
      requests.filter((r) => !["GET", "HEAD", "OPTIONS"].includes(r.method))
        .length,
      0,
      "Read-only UI checks",
    );
    assert.equal(errors.length, 0, errors.join("\n"));
    console.log(
      JSON.stringify({
        passed: true,
        checks: [
          ...(process.env.KAMPUS_UI_EDGE_ONLY === "1"
            ? []
            : [
                "light/dark/320px layouts",
                "gallery and thumbnails",
                "description expansion",
                "contact sheet",
                "reservation form and checkout routing",
                "missing fee shown honestly",
                "date validation",
              ]),
          "unavailable and own reservation states",
          "empty gallery",
          "retry after load failure",
          "landlord account state",
          "no API mutations",
        ],
        screenshots: out,
      }),
    );
  } catch (e) {
    console.error(e);
    console.error(
      "Requests:",
      requests.map((r) => r.method + " " + new URL(r.url).pathname),
    );
    if (socket) {
      try {
        await shot("failure");
      } catch {}
    }
    process.exitCode = 1;
  } finally {
    socket?.close();
    browser.kill();
  }
})();
