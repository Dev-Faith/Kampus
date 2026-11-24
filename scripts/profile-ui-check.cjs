// Exercise the mobile React Native screen in a browser, with every API request intercepted.
const assert = require("node:assert/strict");
const { Buffer } = require("node:buffer");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const { spawn } = require("node:child_process");
const { createFixtures, user } = require("./notification-fixtures.cjs");
const fixture = createFixtures();
let incomplete = false,
  failSaved = false,
  failProfile = false;
const currentUser = () => ({
  ...user("student"),
  fullName: "Oluwatemilade Adebayo",
  email: "student@example.invalid",
  profilePicture: null,
  matricNumber: incomplete ? "" : "2026/123456ST",
  department: incomplete ? "" : "Food Science and Technology",
  student: {
    id: "student-fixture",
    matricNumber: incomplete ? "" : "2026/123456ST",
    department: incomplete ? "" : "Food Science and Technology",
    university: "FUTMINNA",
  },
});
const originalHandle = fixture.handle;
fixture.handle = async (url, method, body) => {
  const route = new URL(url).pathname.replace(/^\/api/, "");
  if (route === "/auth/me")
    return {
      status: failProfile ? 503 : 200,
      body: { success: !failProfile, data: currentUser() },
    };
  if (route === "/lodges/saved")
    return {
      status: failSaved ? 503 : 200,
      body: {
        success: !failSaved,
        data: {
          items: [
            {
              id: "saved-unit",
              title: "Fixture home",
              rent: 250000,
              images: [],
              city: "Minna",
              amenities: [],
            },
          ],
          pagination: {
            page: 1,
            pageSize: 1,
            total: 6,
            totalPages: 6,
            hasMore: true,
          },
        },
      },
    };
  if (route === "/bookings")
    return {
      status: 200,
      body: {
        success: true,
        data: {
          items: [
            {
              id: "booking-fixture",
              lodgeId: "unit-fixture",
              lodge: { id: "unit-fixture", title: "Fixture home", images: [] },
              status: "PENDING",
              rent: 250000,
              totalAmount: 250000,
              moveInDate: "2026-12-01",
              escrow: { status: "PENDING" },
            },
          ],
          pagination: { page: 1, pageSize: 1, total: 4, totalPages: 4 },
        },
      },
    };
  return originalHandle(url, method, body);
};
const origin = process.env.KAMPUS_UI_BASE_URL || "http://localhost:8081";
const out = path.join(os.tmpdir(), "kampus-profile-check");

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
    "--remote-debugging-port=9358",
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
    "@kampus_user": JSON.stringify(currentUser()),
    "@kampus_user_role": role,
    "@kampus_onboarding_completed": "true",
    "@kampus_profile_completed": "true",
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
          await fetch("http://127.0.0.1:9358/json/new?about:blank", {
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
    const openProfile = async (theme = "light", width = 390) => {
      await load("student", theme, width, "/(tabs)/profile");
      await until(
        visible(guest ? "Your next chapter" : "Oluwatemilade Adebayo"),
      );
    };
    const chooseTheme = async (label) => {
      await ev(
        "document.querySelector('[aria-label=" +
          JSON.stringify(label) +
          "]').scrollIntoView({block:'center'})",
      );
      await delay(250);
      await ev(
        "document.querySelector('[aria-label=" +
          JSON.stringify(label) +
          "]').click()",
      );
      await until(
        "document.querySelector('[aria-label=" +
          JSON.stringify(label) +
          "]').getAttribute('aria-checked')==='true'",
      );
    };
    await openProfile();
    await until(
      "document.querySelector('[aria-label=\"Saved homes\"]')?.getAttribute('aria-describedby') || document.querySelector('[aria-label=\"Saved homes\"]')?.textContent.includes('6')",
    );
    assert(
      await ev(
        "document.querySelector('[aria-label=\"Saved homes\"]').textContent.includes('6')",
      ),
      "Use pagination total, not page length",
    );
    assert(
      await ev(
        "document.querySelector('[aria-label=\"Bookings\"][role=button]').textContent.includes('4')",
      ),
    );
    await shot("profile-light");
    await clickLabel("Edit profile");
    await until("location.pathname.includes('profile-setup')");
    await openProfile();
    await clickLabel("Saved homes");
    await until("location.pathname.includes('saved-lodges')");
    await openProfile();
    await clickLabel("Bookings");
    await until("location.pathname.includes('bookings')");
    await openProfile();
    await clickLabel("Roommates and conversations");
    await until("location.pathname.includes('roommates')");
    await openProfile();
    await clickLabel("Open notifications");
    await until(visible("Your payment is confirmed"));
    await openProfile();
    await chooseTheme("Dark theme");
    await shot("preferences-dark");
    await ev(
      "document.querySelector('[aria-label=\"Edit profile\"]').scrollIntoView({block:'center'})",
    );
    await shot("profile-dark");
    await chooseTheme("Light theme");
    await shot("preferences-light");
    await clickLabel("Booking & inspection guide");
    await until(visible("From booking"));
    await shot("booking-guide");
    await clickLabel("Close Booking guide");
    await clickLabel("Privacy & account details");
    await until(visible("Know what’s in"));
    await clickLabel("Close Privacy and account details");
    await clickLabel("Using Kampus");
    await until(visible("A better experience,"));
    await clickLabel("Close Using Kampus");
    await clickLabel("Hosting with Kampus");
    await until(visible("Continuing signs you out of your student account."));
    assert(
      !(await ev(
        "!!document.querySelector('[aria-label=\"Create landlord account\"]')",
      )),
      "Do not offer in-place student conversion",
    );
    await shot("host-sheet");
    await clickLabel("Close Hosting with Kampus");
    await clickLabel("Sign out");
    await until(visible("Heading out?"));
    await shot("sign-out-sheet");
    await clickLabel("Stay signed in");
    assert(await ev(visible("Oluwatemilade Adebayo")));
    console.log(
      "Profile routes, appearance, counts and account sheets passed.",
    );
    await openProfile("light", 320);
    await shot("profile-small");
    await clickLabel("Booking & inspection guide");
    await until(visible("From booking"));
    await shot("guide-small");
    await clickLabel("Close Booking guide");
    incomplete = true;
    await openProfile();
    await until(visible("Finish your details"));
    await shot("incomplete-profile");
    incomplete = false;
    failSaved = true;
    failProfile = true;
    await openProfile();
    await until(visible("Your latest details couldn’t load."));
    assert(
      await ev(
        "document.querySelector('[aria-label=\"Saved homes\"]').textContent.includes('—')",
      ),
      "Unknown counts should not masquerade as zero",
    );
    await shot("profile-retry");
    failSaved = false;
    failProfile = false;
    await clickLabel("Refresh profile");
    await until(
      "!document.body.textContent.includes('Your latest details couldn’t load.')",
    );
    await clickLabel("Sign out");
    await clickLabel("Yes, sign me out");
    await until("location.pathname.includes('login')");
    assert(await ev("!localStorage.getItem('@kampus_access_token')"));
    guest = true;
    await openProfile("light", 390);
    await shot("guest-profile");
    assert(
      !(await ev(visible("Oluwatemilade Adebayo"))),
      "No previous user in guest profile",
    );
    assert(
      !(await ev(
        "!!document.querySelector('[aria-label=\"Biometric unlock\"]')",
      )),
    );
    await clickLabel("Create a student account");
    await until("location.pathname.includes('signup')");
    assert.equal(
      requests.filter((r) => !["GET", "HEAD", "OPTIONS"].includes(r.method))
        .length,
      0,
      "Do not mutate API data during UI checks",
    );
    assert.equal(errors.length, 0, errors.join("\n"));
    console.log(
      JSON.stringify({
        passed: true,
        checks: [
          "Android-client profile routes",
          "light/dark/320px",
          "saved/bookings totals",
          "guide/privacy/hosting/sign-out sheets",
          "separate host accounts",
          "incomplete and error states",
          "logout and guest state",
          "no API writes",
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
