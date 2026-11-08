import assert from "node:assert/strict";
import test from "node:test";
import { findAndroidUpdate } from "../src/updates/release.ts";

const api = "https://api.example.test/api";
const canonical = {
  version: "1.0.1",
  versionCode: 2,
  packageName: "com.faithadebayo.kampusmobile",
  downloadUrl: "/kampus-v1.0.1.apk",
};

function serve(release, origin = "https://kampus.muyiwa.dev") {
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
    "https://kampus.muyiwa.dev/kampus-v1.0.1.apk",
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
    "http://kampus.muyiwa.dev/a.apk",
    "//elsewhere.test/a.apk",
    "intent://a.apk",
    "/some-page",
    "https://name:pass@kampus.muyiwa.dev/a.apk",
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
