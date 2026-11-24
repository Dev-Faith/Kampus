// Browser regression using fixture accounts and mocked APIs only.
const { Buffer } = require("node:buffer");
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  { spawn } = require("node:child_process");
const origin = process.env.KAMPUS_UI_BASE_URL || "http://localhost:8082";
const out = path.join(os.tmpdir(), "kampus-native-roommate-check");
fs.mkdirSync(out, { recursive: true });
const browser = spawn(
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--remote-debugging-port=9353",
    "--user-data-dir=" + path.join(out, "profile-" + Date.now()),
    "about:blank",
  ],
  { windowsHide: true, stdio: "ignore" },
);
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
let socket,
  id = 0;
const pending = new Map(),
  errors = [],
  writes = [];
const sample = {
  id: "other-post",
  studentId: "other-student",
  name: "QA Student",
  university: "FUTMINNA",
  campus: "FUTMINNA",
  area: "gidankwano",
  housingIntent: "SEARCH_TOGETHER",
  annualShare: 120000,
  budgetMax: 10000,
  bio: "Looking near Gidankwano.",
  department: "Engineering",
  level: "200",
  sleepSchedule: "",
  cleanliness: "",
  cookingHabits: "",
};
let failSave = false;
let mine = {
  ...sample,
  id: "my-post",
  studentId: "mine",
  name: "Me",
  isActive: false,
  annualShare: null,
  budgetMax: 15000,
};
const requests = [
  {
    id: "incoming",
    listingId: "my-post",
    direction: "RECEIVED",
    status: "PENDING",
    otherName: "Interested student",
    message: "Could we discuss sharing?",
    listingActive: true,
  },
];
const messages = [];
function call(method, params = {}) {
  const n = ++id;
  return new Promise((resolve, reject) => {
    pending.set(n, { resolve, reject });
    socket.send(JSON.stringify({ id: n, method, params }));
    setTimeout(() => {
      if (pending.delete(n)) reject(Error("Timeout " + method));
    }, 30000).unref();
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
async function until(expr) {
  for (let i = 0; i < 400; i++) {
    if (await ev(expr)) return;
    await delay(150);
  }
  throw Error(
    "Not ready " +
      expr +
      "; page=" +
      (await ev("document.body?.innerText?.slice(0,1600)")),
  );
}
async function click(text, scope = "") {
  if (!scope && (await ev("!!document.querySelector('[role=dialog]')")))
    scope = "[role=dialog]";
  await until(
    "[...document.querySelectorAll(" +
      JSON.stringify(scope + " [role=button]") +
      ")].some(e=>e.textContent.trim()===" +
      JSON.stringify(text) +
      "&&!e.disabled)",
  );
  await ev(
    `(()=>{const el=[...document.querySelectorAll(${JSON.stringify(scope + " [role=button]")})].find(e=>e.textContent.trim()===${JSON.stringify(text)});if(!el||el.disabled)throw Error('Unavailable '+${JSON.stringify(text)});el.click()})()`,
  );
  await delay(150);
}
async function field(label, value) {
  await ev(
    `(()=>{const e=[...document.querySelectorAll('input,textarea')].find(e=>e.getAttribute('aria-label')===${JSON.stringify(label)});if(!e)throw Error('Missing input '+${JSON.stringify(label)});Object.getOwnPropertyDescriptor(e.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));})()`,
  );
}
async function shot(name) {
  await delay(300);
  assert(
    await ev("document.documentElement.scrollWidth<=innerWidth"),
    "Horizontal overflow: " + name,
  );
  const r = await call("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(
    path.join(out, name + ".png"),
    Buffer.from(r.data, "base64"),
  );
}
async function mock(p) {
  const u = new URL(p.request.url),
    route = u.pathname.replace("/api", ""),
    body = JSON.parse(p.request.postData || "{}");
  let data = {},
    status = 200;
  if (p.request.method === "OPTIONS") {
  } else if (route === "/auth/me")
    data = {
      id: "me",
      role: "STUDENT",
      fullName: "Me",
      phone: "+2348010000000",
      email: "ui@example.invalid",
      profileStatus: "COMPLETED",
      hasPassword: true,
      student: { department: "Engineering" },
    };
  else if (route === "/roommates" && p.request.method === "GET")
    data = {
      items: [
        sample,
        {
          ...sample,
          id: "legacy",
          name: "Monthly student",
          annualShare: null,
          budgetMax: 15000,
        },
      ],
      pagination: { total: 2, totalPages: 1 },
    };
  else if (route === "/roommates/me") {
    if (p.request.method === "PUT") {
      if (failSave) status = 503;
      else {
        writes.push(body);
        mine = { ...mine, ...body, isActive: true };
      }
    }
    if (p.request.method === "DELETE") mine.isActive = false;
    data = mine;
  } else if (route === "/roommates/connections") data = requests;
  else if (route.endsWith("/connect")) {
    requests.push({
      id: "sent",
      listingId: "other-post",
      direction: "SENT",
      otherName: sample.name,
      status: "PENDING",
      message: body.message,
      listingActive: true,
    });
    data = { id: "sent", status: "PENDING" };
  } else if (
    route === "/roommates/connections/incoming" &&
    p.request.method === "PUT"
  ) {
    requests[0].status = body.status;
    data = requests[0];
  } else if (route === "/roommates/connections/incoming/messages") {
    if (p.request.method === "POST")
      messages.push({
        id: "m" + messages.length,
        body: body.body,
        mine: true,
        createdAt: new Date().toISOString(),
      });
    data = p.request.method === "POST" ? messages.at(-1) : messages;
  } else if (route === "/auth/registration-status")
    data = { emailVerificationAvailable: false, verificationMethod: "email" };
  else data = { items: [], pagination: { total: 0, totalPages: 1 } };
  await call("Fetch.fulfillRequest", {
    requestId: p.requestId,
    responseCode: status,
    responseHeaders: [
      { name: "Content-Type", value: "application/json" },
      { name: "Access-Control-Allow-Origin", value: origin },
      { name: "Access-Control-Allow-Headers", value: "*" },
      {
        name: "Access-Control-Allow-Methods",
        value: "GET,PUT,POST,DELETE,OPTIONS",
      },
    ],
    body: Buffer.from(
      JSON.stringify({
        success: status < 400,
        statusCode: status,
        data,
        message:
          status === 503
            ? "Your post could not be saved. Please retry."
            : undefined,
      }),
    ).toString("base64"),
  });
}
(async () => {
  try {
    let tab;
    for (let i = 0; i < 80; i++) {
      try {
        tab = await (
          await fetch("http://127.0.0.1:9353/json/new?about:blank", {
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
    await new Promise((r, j) => {
      socket.onopen = r;
      socket.onerror = j;
    });
    socket.onmessage = (e) => {
      const m = JSON.parse(e.data),
        p = pending.get(m.id);
      if (p) {
        pending.delete(m.id);
        m.error ? p.reject(Error(m.error.message)) : p.resolve(m.result);
      } else if (m.method === "Fetch.requestPaused")
        void mock(m.params).catch((e) => errors.push(e.message));
      else if (m.method === "Runtime.exceptionThrown")
        errors.push(
          m.params.exceptionDetails.exception?.description ||
            m.params.exceptionDetails.text,
        );
    };
    await call("Page.enable");
    await call("Runtime.enable");
    await call("Fetch.enable", {
      patterns: [{ urlPattern: "https://kampus-backend.vercel.app/*" }],
    });
    await call("Page.addScriptToEvaluateOnNewDocument", {
      source: `localStorage.setItem('@kampus_access_token','test-fixture');localStorage.setItem('@kampus_refresh_token','test-fixture');localStorage.setItem('@kampus_user',JSON.stringify({id:'me',role:'STUDENT',fullName:'Me',profileStatus:'COMPLETED',matricNumber:'2020/1/123',department:'Engineering',student:{department:'Engineering'}}));localStorage.setItem('@kampus_user_role','student');localStorage.setItem('@kampus_onboarding_completed','true');localStorage.setItem('@kampus_profile_completed','true');localStorage.setItem('@kampus_biometric_enabled','false');if(!localStorage.getItem('@kampus_theme_preference'))localStorage.setItem('@kampus_theme_preference','light');`,
    });
    await call("Emulation.setDeviceMetricsOverride", {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    await call("Page.navigate", { url: origin + "/roommates" });
    await until("!!document.body");
    await until("document.body.textContent.includes('Edit my post')");
    await click("Edit my post");
    await until("!!document.querySelector('[role=radio]')");
    await shot("plan-mobile");
    await ev(
      "[...document.querySelectorAll('[role=radio]')].find(e=>e.getAttribute('aria-label')==='I have a room to share').click()",
    );
    await click("Continue");
    await until("document.body.textContent.includes('GIDANKWANO CAMPUS')");
    for (const name of [
      "Gidankwano",
      "Gidanpainti",
      "Gidanmangoro",
      "Dama",
      "Front of school",
      "Back of school",
    ])
      assert(
        await ev(
          "document.body.textContent.includes(" + JSON.stringify(name) + ")",
        ),
        "Missing area " + name,
      );
    await click("Continue");
    await until(
      "document.body.textContent.includes('Choose an area and enter a valid yearly rent share.')",
    );
    assert.equal(writes.length, 0);
    await click("Gidanpainti");
    await field("Roommate’s yearly rent share (₦)", "180000");
    await shot("budget-mobile");
    await click("Back");
    await until("!!document.querySelector('[role=radio]')");
    await click("Continue");
    await until("!!document.querySelector('input')");
    assert.equal(
      await ev(
        "document.querySelector('input[aria-label=\"Roommate’s yearly rent share (₦)\"]').value",
      ),
      "180000",
    );
    await click("Continue");
    await field("What should a roommate know?", "I like a tidy shared space.");
    await shot("about-mobile");
    await ev(
      "[...document.querySelectorAll('[role=dialog] [role=button]')].find(e=>e.textContent.startsWith('Study & daily life')).click()",
    );
    await field("Cleaning routine", "Weekly");
    failSave = true;
    await click("Publish again");
    await until(
      "document.body.textContent.includes('Your post could not be saved')",
    );
    assert.equal(
      await ev("document.querySelector('textarea').value"),
      "I like a tidy shared space.",
    );
    failSave = false;
    await click("Publish again");
    await until("!document.querySelector('[aria-label=\"Close form\"]')");
    assert.equal(writes[0].annualShare, 180000);
    assert.equal(writes[0].area, "gidanpainti");
    assert.equal(writes[0].cleanliness, "Weekly");
    await click("Introduce myself");
    await field("Your private introduction", "Hi, could we compare our plans?");
    await shot("introduction-mobile");
    await click("Send introduction");
    await until(
      "document.body.textContent.includes('Hi, could we compare our plans?')",
    );
    await ev("localStorage.setItem('@kampus_theme_preference','dark')");
    await call("Page.reload");
    await until("document.body.textContent.includes('Edit my post')");
    await click("Edit my post");
    await until("!!document.querySelector('[role=radio]')");
    await shot("plan-mobile-dark");
    await click("Continue");
    await shot("budget-mobile-dark");
    await click("Continue");
    await shot("about-mobile-dark");
    assert.deepEqual(errors, []);
    console.log(
      "React Native web preview: 3-step forms, all six areas, back-navigation, validation, failed-save retry, saved payload, introduction and light/dark layouts: PASS",
    );
    console.log(out);
  } catch (e) {
    if (socket) {
      console.error(await ev("document.body.innerText"));
      await shot("failure").catch(() => {});
    }
    throw e;
  } finally {
    if (socket) {
      await call("Browser.close").catch(() => {});
      socket.close();
    } else browser.kill();
  }
})().catch((e) => {
  console.error(e.message);
  console.error(errors);
  process.exitCode = 1;
});
