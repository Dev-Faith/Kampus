// Isolated mobile editor checks: all API reads and writes are intercepted.
const assert = require("node:assert/strict");
const { Buffer } = require("node:buffer");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const { spawn } = require("node:child_process");
const { createFixtures, user } = require("./notification-fixtures.cjs");
const fixture = createFixtures();
let failSave = false,
  failLoad = false,
  failRefreshAfterSave = false;
const writes = [];
const makeUser = (role = "student", completed = true) => ({
  ...user(role),
  role: role.toUpperCase(),
  id: "qa-user",
  fullName: "Oluwatemilade Adebayo",
  email: "student@example.invalid",
  phone: "+2348012345678",
  profilePicture: null,
  profileStatus: completed ? "COMPLETED" : "UNCOMPLETED",
  emailVerifiedAt: "2026-11-01",
  hasPassword: completed,
  student:
    role === "student"
      ? {
          id: "student-fixture",
          userId: "qa-user",
          matricNumber: completed ? "2026/123456ST" : "",
          department: completed ? "Food Science and Technology" : "",
          university: "FUTMINNA",
        }
      : null,
  landlord:
    role === "landlord"
      ? {
          id: "host-fixture",
          userId: "qa-user",
          businessName: "Campus Homes",
          businessRegistration: "BN/123",
          bankName: "Test Bank",
          bankAccountNumber: "0123456789",
          bankAccountName: "Test Host",
          bvn: "12345678901",
        }
      : null,
});
let fixtureUser = makeUser();
const currentUser = () => fixtureUser;
const originalHandle = fixture.handle;
fixture.handle = async (url, method, body) => {
  const route = new URL(url).pathname.replace(/^\/api/, "");
  if (route === "/auth/me")
    return {
      status: failLoad ? 503 : 200,
      body: { success: !failLoad, data: fixtureUser },
    };
  if (
    method === "PUT" &&
    ["/auth/profile", "/auth/landlord/profile"].includes(route)
  ) {
    writes.push({ route, body });
    if (failSave)
      return {
        status: 409,
        body: {
          message: "This phone number is already used by another account.",
        },
      };
    const {
      matricNumber,
      department,
      university,
      businessName,
      businessRegistration,
      password,
      ...common
    } = body;
    fixtureUser = {
      ...fixtureUser,
      ...common,
      hasPassword: fixtureUser.hasPassword || !!password,
      profileStatus: "COMPLETED",
      student: fixtureUser.student
        ? { ...fixtureUser.student, matricNumber, department, university }
        : null,
      landlord: fixtureUser.landlord
        ? { ...fixtureUser.landlord, businessName, businessRegistration }
        : null,
    };
    if (failRefreshAfterSave) failLoad = true;
    return {
      status: 200,
      body: {
        success: true,
        data: {
          ...fixtureUser,
          ...fixtureUser.student,
          ...fixtureUser.landlord,
          id: "qa-user",
        },
      },
    };
  }
  if (route === "/landlords/profile")
    return {
      status: 200,
      body: {
        data: { ...fixtureUser, ...fixtureUser.landlord, id: "qa-user" },
      },
    };
  return originalHandle(url, method, body);
};
const origin = process.env.KAMPUS_UI_BASE_URL || "http://localhost:8081";
const out = path.join(os.tmpdir(), "kampus-edit-profile-check");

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
    "--remote-debugging-port=9359",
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
    "@kampus_profile_completed": String(
      fixtureUser.profileStatus === "COMPLETED",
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
          await fetch("http://127.0.0.1:9359/json/new?about:blank", {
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
    const input = (label) =>
      "document.querySelector('input[aria-label=" +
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
    async function editor(
      role = "student",
      theme = "light",
      width = 390,
      setup = false,
    ) {
      await load(
        role,
        theme,
        width,
        "/(auth)/" +
          (role === "student" ? "profile-setup" : "landlord-profile-setup") +
          (setup ? "" : "?mode=edit"),
      );
      await until(input("Full name") + "?.value === 'Oluwatemilade Adebayo'");
    }
    await editor();
    assert(
      await ev(
        input("Email address") +
          ".readOnly || " +
          input("Email address") +
          ".disabled",
      ),
      "Verified email must be locked",
    );
    assert(
      !(await ev(visible("Step 1 of"))),
      "Editor is not a registration wizard",
    );
    assert(
      await ev(
        "document.querySelector('[aria-label=\"Save changes\"]').getAttribute('aria-disabled')==='true'",
      ),
    );
    await shot("student-edit-light");
    await clickLabel("Choose profile photo");
    await until(visible("Choose from gallery"));
    await shot("photo-options");
    await clickLabel("Close Profile photo");
    await fill("Full name", "Updated Student");
    await clickLabel("Back to profile");
    await until(visible("Keep your changes?"));
    await shot("discard-sheet");
    await clickLabel("Keep editing");
    assert.equal(await ev(input("Full name") + ".value"), "Updated Student");
    await fill("Contact phone number", "123");
    await clickLabel("Save changes");
    await until(visible("Use a Nigerian number"));
    assert.equal(writes.length, 0, "Invalid form must not reach API");
    await shot("inline-validation");
    await fill("Contact phone number", "08012345678");
    failSave = true;
    await clickLabel("Save changes");
    await until(visible("This phone number is already used"));
    await shot("save-failed");
    assert.equal(
      await ev(input("Full name") + ".value"),
      "Updated Student",
      "Keep draft after failure",
    );
    failSave = false;
    await clickLabel("Save changes");
    await until(
      "location.pathname.includes('profile') && !location.pathname.includes('setup')",
    );
    assert.equal(writes.at(-1).body.phone, "+2348012345678");
    assert.equal(writes.at(-1).body.email, "student@example.invalid");
    assert.equal(writes.at(-1).body.password, undefined);
    assert(!writes.at(-1).body.profileStatus, "Server determines completion");
    assert(!(await ev("location.pathname.includes('biometric')")));
    fixtureUser = makeUser();
    await editor("student", "dark", 320);
    await shot("student-edit-dark-small");
    await fill("University", "");
    await clickLabel("Save changes");
    await until("!location.pathname.includes('setup')");
    assert.equal(
      writes.at(-1).body.university,
      "",
      "Optional university can be cleared",
    );
    fixtureUser = makeUser();
    fixtureUser.profilePicture = "https://example.invalid/photo.jpg";
    await editor();
    await clickLabel("Choose profile photo");
    await clickLabel("Remove photo");
    await until(visible("Photo removed"));
    await clickLabel("Undo photo change");
    assert(!(await ev(visible("Photo removed"))));
    await clickLabel("Choose profile photo");
    await clickLabel("Remove photo");
    await clickLabel("Save changes");
    await until("!location.pathname.includes('setup')");
    assert.equal(writes.at(-1).body.profilePicture, "");
    fixtureUser = makeUser("landlord");
    await editor("landlord");
    await shot("landlord-edit-light");
    assert(
      !(await ev("!!" + input("BVN"))),
      "Routine profile edit must not ask for BVN",
    );
    await fill("Business name", "Updated Homes");
    await fill("Registration number", "");
    failRefreshAfterSave = true;
    await clickLabel("Save changes");
    await until("!location.pathname.includes('setup')");
    const host = writes.at(-1);
    assert.equal(host.route, "/auth/landlord/profile");
    for (const field of [
      "bankName",
      "bankAccountNumber",
      "bankAccountName",
      "bvn",
      "password",
    ])
      assert.equal(
        host.body[field],
        undefined,
        field + " should not be resent",
      );
    assert.equal(host.body.businessRegistration, "");
    assert.equal(
      await ev(
        "JSON.parse(localStorage.getItem('@kampus_user')).landlord.businessName",
      ),
      "Updated Homes",
      "A refresh failure must not erase a confirmed save",
    );
    failRefreshAfterSave = false;
    failLoad = false;
    fixtureUser = makeUser("student", false);
    await editor("student", "light", 390, true);
    await fill("Department", "Computer Science");
    await fill("Matric number", "2026/123");
    await fill("Create password", "Testonly123");
    await clickLabel("Show password");
    assert.equal(await ev(input("Create password") + ".type"), "text");
    await shot("student-onboarding");
    await clickLabel("Hide password");
    await clickLabel("Finish profile");
    await until("!location.pathname.includes('setup')");
    assert.equal(writes.at(-1).body.password, "Testonly123");
    fixtureUser = makeUser("landlord", false);
    await editor("landlord", "dark", 320, true);
    await fill("Account number", "123");
    await clickLabel("Finish profile");
    await until(visible("Enter a 10-digit account number"));
    await shot("landlord-setup-validation");
    await clickLabel("Back to profile");
    await until(visible("Keep your changes?"));
    await clickLabel("Discard changes");
    await until("!location.pathname.includes('setup')");
    fixtureUser = makeUser();
    failLoad = true;
    await load("student", "light", 390, "/(auth)/profile-setup?mode=edit");
    await until(visible("Your profile couldn’t load"));
    await shot("profile-load-retry");
    failLoad = false;
    await clickLabel("Retry loading profile");
    await until(input("Full name") + "?.value === 'Oluwatemilade Adebayo'");
    assert.equal(errors.length, 0, errors.join("\n"));
    console.log(
      JSON.stringify({
        passed: true,
        checks: [
          "student and landlord editor",
          "verified email",
          "validation, failure and retry",
          "photo removal and undo",
          "discard guard",
          "onboarding password",
          "separate payout settings",
          "light/dark/320px",
          "server-confirmed save, no biometric detour",
        ],
        simulatedWrites: writes.length,
        screenshots: out,
      }),
    );
  } catch (e) {
    console.error(e);
    console.error(
      "UI:",
      await ev("document.body?.innerText?.slice(-1800)").catch(() => "?"),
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
