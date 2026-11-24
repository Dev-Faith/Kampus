// Exercise the mobile React Native screen in a browser, with every API request intercepted.
const assert = require("node:assert/strict");
const { Buffer } = require("node:buffer");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const { spawn } = require("node:child_process");
const { createFixtures, user } = require("./notification-fixtures.cjs");
const fixture = createFixtures();
const origin = process.env.KAMPUS_UI_BASE_URL || "http://localhost:8081";
const out = path.join(os.tmpdir(), "kampus-explore-check");
const edgeOnly = process.env.KAMPUS_UI_EDGE_ONLY === "1";
// Exercise the mobile client independently of Expo's development SSR cache.
const clientHtml = fs
  .readFileSync(require.resolve("@expo/cli/static/template/index.html"), "utf8")
  .replace("%LANG_ISO_CODE%", "en")
  .replace("%WEB_TITLE%", "Kampus Explore check")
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
    "--remote-debugging-port=9356",
    "--user-data-dir=" + path.join(out, "profile-" + Date.now()),
    "about:blank",
  ],
  { windowsHide: true, stdio: "ignore" },
);
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let socket,
  sequence = 0,
  script,
  failHomes = false;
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
          await fetch("http://127.0.0.1:9356/json/new?about:blank", {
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
          const r =
            failHomes &&
            p.request.method === "GET" &&
            new URL(p.request.url).pathname === "/api/lodges"
              ? { status: 503, body: { message: "Fixture unavailable" } }
              : await fixture.handle(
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
      `document.body.textContent.includes(${JSON.stringify(text)})`;
    const cards =
      "[...document.querySelectorAll('[aria-label^=\"View \" ]')].filter(e=>e.getAttribute('role')==='button')";
    const scrollTo = async (label) =>
      ev(
        `document.querySelector('[aria-label=${JSON.stringify(label)}]')?.scrollIntoView({block:'center'})`,
      );
    const setInput = async (label, value) => {
      await ev(
        `(()=>{const el=document.querySelector('[aria-label=${JSON.stringify(label)}]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,${JSON.stringify(value)});el.dispatchEvent(new Event('input',{bubbles:true}));})()`,
      );
      await delay(500);
    };
    if (!edgeOnly) {
      await load("student", "light", 390, "/?preview=sample");
      await until(visible("4 sample homes shown"));
      console.log("Explore loaded; checking cards and interactions.");
      await shot("explore-light");
      await scrollTo("View Your own quiet corner");
      await shot("card-light");
      await clickLabel("Save Your own quiet corner");
      await until(
        "!!document.querySelector('[aria-label=\"Unsave Your own quiet corner\"]')",
      );
      assert.equal(
        requests.filter(
          (r) =>
            !["GET", "HEAD", "OPTIONS"].includes(r.method) &&
            r.url.includes("/lodges"),
        ).length,
        0,
        "samples must not write to API",
      );
      await clickLabel("View Your own quiet corner");
      await until(visible("SAMPLE HOME · DESIGN PREVIEW"));
      await delay(500);
      await shot("sample-details");
      assert(
        !(await ev("location.pathname.includes('property-detail')")),
        "sample must not navigate to real booking",
      );
      await clickLabel("Close sample home");
      await delay(500);
      await clickLabel("Filter by Single room");
      await until(visible("1 sample home shown"));
      assert.equal(
        await ev(cards + ".map(e=>e.getAttribute('aria-label')).join('|')"),
        "View A simple space. A fresh start.",
      );
      await clickLabel("Filter by All homes");
      await until(visible("4 sample homes shown"));
      await clickLabel("Sort homes");
      await delay(500);
      await shot("sort-sheet");
      await clickLabel("Rent: low to high");
      await delay(500);
      assert.equal(
        await ev(cards + "[0].getAttribute('aria-label')"),
        "View A simple space. A fresh start.",
      );
      await clickLabel("Open filters");
      await delay(500);
      await shot("filters-light");
      await setInput("Minimum (₦)", "600000");
      await setInput("Maximum (₦)", "100000");
      await clickLabel("Show homes");
      await until(visible("Enter a valid range."));
      await clickLabel("Reset");
      await clickLabel("Area: Front of school");
      await until(
        "document.querySelector('[aria-label=\"Area: Front of school\"]')?.getAttribute('aria-selected') === 'true'",
      );
      await clickLabel("Show homes");
      await until(visible("1 sample home shown"));
      await clickLabel("Clear all filters");
      await setInput("Search homes", "Courtyard");
      await until(visible("1 sample home shown"));
      await setInput("Search homes", "no-such-home");
      await until(visible("Your place is still out there."));
      await shot("no-matches");
      await clickLabel("Clear search");
      console.log(
        "Sample interactions passed; checking themes and narrow screens.",
      );
      await load("student", "dark", 390, "/?preview=sample");
      await until(visible("4 sample homes shown"));
      await shot("explore-dark");
      await scrollTo("View Your own quiet corner");
      await shot("card-dark");
      await load("student", "light", 320, "/?preview=sample");
      await until(visible("4 sample homes shown"));
      await shot("explore-small");
      await scrollTo("View Your own quiet corner");
      await shot("card-small");
      await clickLabel("Open filters");
      await delay(500);
      await shot("filters-small");
      await clickLabel("Close filters");
      await delay(500);
    } else {
      await load("student", "light", 390, "/?preview=sample");
      await until(visible("4 sample homes shown"));
    }
    console.log("Checking preview to live transition, empty and error states.");
    await clickLabel("Show live listings");
    await until(visible("Good things are moving in."));
    assert(
      !(await ev(visible("Your own quiet corner"))),
      "no samples in live empty results",
    );
    failHomes = true;
    await load("student", "light", 390, "/?preview=live");
    await until(visible("A little connection hiccup."));
    await shot("network-error");
    assert.deepEqual(errors, []);
    assert.equal(
      requests.filter(
        (r) =>
          !["GET", "HEAD", "OPTIONS"].includes(r.method) &&
          r.url.includes("/lodges"),
      ).length,
      0,
    );
    console.log(
      JSON.stringify({
        passed: true,
        checks: [
          ...(edgeOnly
            ? []
            : [
                "light/dark/320px",
                "sample save without API writes",
                "sample detail sheet without real booking",
                "category/search/area filters",
                "budget validation",
                "price sort",
              ]),
          "live empty and error states",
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
