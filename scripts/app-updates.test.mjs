import assert from "node:assert/strict";
import test from "node:test";
import { findAndroidUpdate } from "../src/updates/release.ts";
import { checkUpdateNotification } from "../src/updates/notificationCheck.ts";

const api = "https://api.example.test/api";
const canonical = {
  version: "1.0.1",
  versionCode: 2,
  packageName: "com.faithadebayo.kampusmobile",
  downloadUrl: "/kampus-v1.0.1.apk",
};

function serve(release, origin = "https://www.kampus.homes") {
  return async (url) => {
    if (url === api + "/app/update-source")
      return Response.json({
        data: { manifestUrl: origin + "/api/app/latest" },
      });
    assert.equal(url, origin + "/api/app/latest");
    return Response.json(release);
  };
}
test("a newer installed build wins even if the published version label looks newer", async () => {
  assert.equal(
    await findAndroidUpdate(api, 3, serve({ ...canonical, version: "4.0.0" })),
    null,
  );
  assert.equal(await findAndroidUpdate(api, 2, serve(canonical)), null);
  const update = await findAndroidUpdate(api, 1, serve(canonical));
  assert.equal(
    update.downloadUrl,
    "https://www.kampus.homes/kampus-v1.0.1.apk",
  );
});
test("a rebuilt APK with the same version label and a changed publisher both work", async () => {
  const update = await findAndroidUpdate(
    api,
    2,
    serve({ ...canonical, versionCode: 3 }, "https://new.example.test"),
  );
  assert.equal(update.versionCode, 3);
  assert.equal(
    update.downloadUrl,
    "https://new.example.test/kampus-v1.0.1.apk",
  );
});
test("rejects a downgrade transport, external APK, malformed release or wrong application", async () => {
  for (const downloadUrl of [
    "http://www.kampus.homes/a.apk",
    "//elsewhere.test/a.apk",
    "intent://a.apk",
    "/some-page",
    "https://name:pass@www.kampus.homes/a.apk",
  ]) {
    await assert.rejects(
      findAndroidUpdate(api, 1, serve({ ...canonical, downloadUrl })),
    );
  }
  for (const changes of [
    { packageName: "different.app" },
    { versionCode: undefined },
    { versionCode: 2.5 },
    { versionCode: 0 },
    { version: "" },
  ]) {
    await assert.rejects(
      findAndroidUpdate(api, 1, serve({ ...canonical, ...changes })),
    );
  }
  await assert.rejects(
    findAndroidUpdate(api, 1, serve(canonical, "http://unsafe.test")),
  );
});
test("a missing feed is a failed check and never a download prompt", async () => {
  await assert.rejects(
    findAndroidUpdate(api, 1, async () => new Response("", { status: 404 })),
  );
});

test("rejects a feed redirected to a different publisher", async () => {
  await assert.rejects(
    findAndroidUpdate(api, 1, async (url) => {
      if (url.endsWith("/app/update-source"))
        return Response.json({
          data: { manifestUrl: "https://www.kampus.homes/api/app/latest" },
        });
      const response = Response.json(canonical);
      Object.defineProperty(response, "url", {
        value: "https://other.example/api/app/latest",
      });
      return response;
    }),
  );
});

function notificationFixture() {
  const calls = [];
  let remembered = 0;
  return {
    calls,
    deps: {
      canNotify: async () => true,
      findUpdate: async () => canonical,
      lastNotified: async () => remembered,
      notify: async (release) => calls.push(["notify", release.versionCode]),
      remember: async (build) => {
        remembered = build;
        calls.push(["remember", build]);
      },
      dismiss: async () => calls.push(["dismiss"]),
    },
  };
}

test("background check sends one notification per build, then notifies for a later release", async () => {
  const { deps, calls } = notificationFixture();
  await checkUpdateNotification(deps);
  await checkUpdateNotification(deps);
  deps.findUpdate = async () => ({ ...canonical, versionCode: 3 });
  await checkUpdateNotification(deps);
  assert.deepEqual(calls, [
    ["notify", 2],
    ["remember", 2],
    ["notify", 3],
    ["remember", 3],
  ]);
});

test("denied notifications skip the background network check", async () => {
  const { deps, calls } = notificationFixture();
  deps.canNotify = async () => false;
  deps.findUpdate = async () =>
    assert.fail("must not fetch without permission");
  await checkUpdateNotification(deps);
  assert.deepEqual(calls, []);
});

test("an installed or newer build clears the obsolete notification", async () => {
  const { deps, calls } = notificationFixture();
  deps.findUpdate = async () => null;
  await checkUpdateNotification(deps);
  assert.deepEqual(calls, [["dismiss"]]);
});

test("an offline background check does not record an announcement", async () => {
  const { deps, calls } = notificationFixture();
  deps.findUpdate = async () => {
    throw new Error("offline");
  };
  await assert.rejects(checkUpdateNotification(deps));
  assert.deepEqual(calls, []);
});

test("notification scheduling failure remains retryable", async () => {
  const { deps, calls } = notificationFixture();
  const notify = deps.notify;
  deps.notify = async () => {
    throw new Error("delivery error");
  };
  await assert.rejects(checkUpdateNotification(deps));
  assert.deepEqual(calls, []);
  deps.notify = notify;
  await checkUpdateNotification(deps);
  assert.deepEqual(calls, [
    ["notify", 2],
    ["remember", 2],
  ]);
});
