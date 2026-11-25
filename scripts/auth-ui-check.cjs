// Isolated auth checks: API requests are intercepted; no accounts or emails are created.
const assert = require("node:assert/strict");
const { Buffer } = require("node:buffer");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const { spawn } = require("node:child_process");
const { createFixtures, user } = require("./notification-fixtures.cjs");
const fixture = createFixtures();

let failLogin = false,
  failReadiness = false,
  failMe = false,
  registrations = 0,
  resends = 0;
const writes = [];
const makeUser = (role = "student", complete = true) => ({
  ...user(role),
  fullName: "Auth Preview",
  email: "auth@example.invalid",
  profileStatus: complete ? "COMPLETED" : "UNCOMPLETED",
  emailVerifiedAt: "2026-11-01",
  hasPassword: true,
});
let fixtureUser = makeUser();
const currentUser = () => fixtureUser;
const originalHandle = fixture.handle;
fixture.handle = async (url, method, body) => {
  const route = new URL(url).pathname.replace(/^\/api/, "");
  const ok = (data) => ({ status: 200, body: { success: true, data } });
  if (method === "OPTIONS") return ok({});
  if (method === "POST") writes.push({ route, body });
  if (route === "/auth/registration-status")
    return failReadiness
      ? { status: 503, body: { message: "Temporarily unavailable" } }
      : ok({ emailVerificationAvailable: true });
  if (route === "/auth/login") {
    if (failLogin)
      return {
        status: 401,
        body: { message: "Email, password or account type is incorrect." },
      };
    fixtureUser = makeUser(body.role.toLowerCase());
    return ok({
      user: fixtureUser,
      accessToken: "local-fixture-only",
      refreshToken: "local-fixture-only",
    });
  }
  if (route === "/auth/me")
    return failMe
      ? { status: 503, body: { message: "Offline" } }
      : ok(fixtureUser);
  if (route === "/auth/email/send-otp") {
    registrations++;
    return ok({
      requestId: "challenge-1",
      expiresIn: 300,
      resendAfterSeconds: 2,
    });
  }
  if (route === "/auth/email/resend-otp") {
    resends++;
    return ok({
      requestId: "challenge-" + (resends + 1),
      expiresIn: 300,
      resendAfterSeconds: 2,
    });
  }
  if (route === "/auth/email/verify-otp") {
    if (body.code !== "654321")
      return {
        status: 400,
        body: { message: "That code isn't correct. Try again." },
      };
    fixtureUser = makeUser(fixture.state.role, false);
    return ok({
      user: fixtureUser,
      accessToken: "local-fixture-only",
      refreshToken: "local-fixture-only",
    });
  }
  return originalHandle(url, method, body);
};
const origin = process.env.KAMPUS_UI_BASE_URL || "http://localhost:8081";
const out = path.join(os.tmpdir(), "kampus-auth-check");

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
    "--remote-debugging-port=9360",
    "--user-data-dir=" + path.join(out, "profile-" + Date.now()),
    "about:blank",
  ],
  { windowsHide: true, stdio: "ignore" },
);
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let socket,
  sequence = 0,
  script,
  guest = true;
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
          await fetch("http://127.0.0.1:9360/json/new?about:blank", {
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

    async function auth(route, theme = "light", width = 390) {
      await load(fixture.state.role, theme, width, "/(auth)/" + route);
      await until(visible("ROOM TO BELONG"));
    }
    async function chooseRole(label) {
      const selector = `[...document.querySelectorAll('[role=radio]')].find(e=>e.getAttribute('aria-label')===${JSON.stringify(label)})`;
      await ev(selector + ".click()");
      await delay(200);
    }
    async function top() {
      await ev(
        "document.querySelector('input')?.blur();document.querySelectorAll('div').forEach(e=>{if(e.scrollHeight>e.clientHeight)e.scrollTop=0;})",
      );
    }

    await auth("login");
    await until(input("Email or phone number") + "!==null");
    await shot("login-light");
    await clickLabel("Sign in");
    await until(visible("Enter your email or phone number."));
    assert.equal(writes.length, 0);
    await fill("Email or phone number", "auth@example.invalid");
    await fill("Password", "Preview-Password-123");
    await clickLabel("Show password");
    assert.equal(await ev(input("Password") + ".type"), "text");
    await clickLabel("Hide password");
    failLogin = true;
    await clickLabel("Sign in");
    await until(visible("Email, password or account type is incorrect."));
    assert.equal(
      await ev(input("Password") + ".value"),
      "Preview-Password-123",
    );
    failLogin = false;
    await clickLabel("Sign in");
    await until(visible("Your password works just fine."));
    await shot("quick-unlock");
    await clickLabel("Continue to Kampus");
    await until("!location.pathname.includes('(auth)')");
    console.log(
      "PASS student login, validation, visibility, rejection/retry and optional unlock",
    );

    await auth("signup");
    await until(input("Email address") + "!==null");
    await shot("signup-light");
    await fill("Email address", "not-an-email");
    await fill("Create a password", "Preview-Password-123");
    await fill("Confirm password", "does-not-match");
    await clickLabel("Send verification code");
    await until(visible("Your passwords don't match."));
    assert.equal(registrations, 0);
    await fill("Email address", "  auth@example.invalid  ");
    await fill("Confirm password", "Preview-Password-123");
    await clickLabel("Show create a password");
    await clickLabel("Show confirm password");
    assert.equal(await ev(input("Create a password") + ".type"), "text");
    assert.equal(await ev(input("Confirm password") + ".type"), "text");
    await clickLabel("Send verification code");
    await until(visible("You've got mail."));
    assert.equal(registrations, 1);
    assert.equal(
      writes.find((w) => w.route === "/auth/email/send-otp").body.email,
      "auth@example.invalid",
    );
    assert(!(await ev("location.href.includes('Preview-Password')")));
    await shot("verify-email");
    await fill("Verification code", "111111");
    await clickLabel("Verify email & continue");
    await until(visible("That code isn't correct."));
    await until("!!document.querySelector('[aria-label=\"Resend code\"]')");
    await clickLabel("Resend code");
    await until("location.search.includes('challenge-2')");
    assert.equal(await ev(input("Verification code") + ".value"), "");
    await fill("Verification code", "654321");
    await clickLabel("Verify email & continue");
    await until("location.pathname.includes('profile-setup')");
    assert.equal(
      writes.filter((w) => w.route === "/auth/email/verify-otp").at(-1).body
        .requestId,
      "challenge-2",
    );
    console.log(
      "PASS signup validation, email normalization, OTP error, resend challenge rotation and profile handoff",
    );

    await auth(
      "otp?email=auth%40example.invalid&requestId=expired&expiresAt=1&resendAt=1",
    );
    await until(visible("This code has expired."));
    assert.equal(
      await ev(
        "document.querySelector('[aria-label=\"Verify email & continue\"]').getAttribute('aria-disabled')",
      ),
      "true",
    );
    await shot("expired-code");
    await clickLabel("Resend code");
    await until("location.search.includes('challenge-3')");
    await clickLabel("Use a different email or account type");
    await until(input("Email address") + "?.value==='auth@example.invalid'");
    await auth("otp");
    await until(visible("This verification link is incomplete."));
    await clickLabel("Back to registration");
    await until(input("Email address") + "!==null");
    failReadiness = true;
    await auth("signup");
    await until(visible("We couldn't check registration availability."));
    assert.equal(
      await ev(
        "document.querySelector('[aria-label=\"Send verification code\"]').getAttribute('aria-disabled')",
      ),
      "true",
    );
    failReadiness = false;
    await clickLabel("Check availability again");
    await until(
      "document.querySelector('[aria-label=\"Send verification code\"]').getAttribute('aria-disabled')!=='true'",
    );
    console.log(
      "PASS expired/missing challenge, change email and registration availability retry",
    );

    fixture.state.role = "landlord";
    await auth("login?role=landlord", "dark", 320);
    await shot("login-dark-320");
    await fill("Email or phone number", "auth@example.invalid");
    await fill("Password", "Preview-Password-123");
    await clickLabel("Sign in");
    await until(visible("Your password works just fine."));
    failMe = true;
    await clickLabel("Continue to Kampus");
    await until("location.pathname.includes('dashboard')");
    assert.equal(
      writes.filter((w) => w.route === "/auth/login").at(-1).body.role,
      "LANDLORD",
    );
    failMe = false;
    await auth("signup?role=landlord", "dark", 320);
    await until(input("Email address") + "!==null");
    await shot("signup-dark-320");
    await auth("role-selection");
    await until(visible("A little about you."));
    await shot("account-choice");
    await chooseRole("Student account");
    await clickLabel("Create an account");
    await until("location.pathname.includes('signup')");
    console.log(
      "PASS landlord login, offline continuation, dark/small layout and explicit account selection",
    );

    await load("student", "light", 390, "/(auth)/onboarding");
    await until(visible("A room for your"));
    await shot("welcome-rooms");
    await clickLabel("Next");
    await shot("welcome-inspection");
    await clickLabel("Next");
    await shot("welcome-roommates");
    await clickLabel("Find my place");
    await until(visible("A little about you."));
    assert.deepEqual(errors, []);
    console.log(
      JSON.stringify({
        result: "PASS",
        simulatedAuthRequests: writes.length,
        screenshots: out,
      }),
    );
  } catch (e) {
    console.error(e);
    console.error(
      "UI:",
      await ev("document.body?.innerText?.slice(-2000)").catch(() => "?"),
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
