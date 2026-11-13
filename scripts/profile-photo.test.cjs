const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
function moduleWithMocks(file, mocks, globals = {}) {
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, require: (name) => { if (!mocks[name]) throw Error("Unexpected native import " + name); return mocks[name]; }, ...globals });
  return exports;
}
function pickerFixture({ granted = false, canceled = false } = {}) {
  const calls = [];
  const result = { canceled, assets: canceled ? null : [{ uri: "file://photo.heic", width: 4000, height: 3000 }] };
  const api = moduleWithMocks("src/services/profile-photo.ts", {
    "expo-image-picker": {
      requestCameraPermissionsAsync: async () => { calls.push("camera permission"); return { granted }; },
      requestMediaLibraryPermissionsAsync: () => { throw Error("Broad permission must not block gallery"); },
      launchImageLibraryAsync: async () => { calls.push("gallery"); return result; },
      launchCameraAsync: async () => { calls.push("camera"); return result; },
    },
    "expo-image-manipulator": {
      SaveFormat: { JPEG: "jpeg" },
      ImageManipulator: { manipulate: () => ({
        resize: ({width}) => calls.push("resize " + width), release: () => calls.push("release context"),
        renderAsync: async () => ({
          saveAsync: async ({ format }) => { calls.push(format); return { uri: "file://compressed.jpg" }; },
          release: () => calls.push("release image"),
        }),
      }) },
    },
    "react-native": { Alert: { alert: () => calls.push("permission explanation") }, Linking: { openSettings: async () => {} } },
  });
  return { ...api, calls };
}
test("gallery works without broad library or camera permission and prepares a small JPEG", async () => {
  const f = pickerFixture();
  assert.equal(await f.pickProfilePhoto("gallery"), "file://compressed.jpg");
  assert.deepEqual(f.calls, ["gallery", "resize 800", "jpeg", "release image", "release context"]);
});
test("camera permission denial offers recovery without launching the camera", async () => {
  const f = pickerFixture(); assert.equal(await f.pickProfilePhoto("camera"), null);
  assert.deepEqual(f.calls, ["camera permission", "permission explanation"]);
});
test("cancelling the picker returns no replacement photo", async () => {
  const f = pickerFixture({ canceled: true }); assert.equal(await f.pickProfilePhoto("gallery"), null);
  assert.deepEqual(f.calls, ["gallery"]);
});
test("camera approval opens the camera", async () => {
  const f = pickerFixture({ granted: true }); await f.pickProfilePhoto("camera");
  assert.deepEqual(f.calls.slice(0, 2), ["camera permission", "camera"]);
});
function uploadFixture(status, body, event) {
  let sent;
  const { CloudinaryService } = moduleWithMocks("src/services/cloudinary.service.ts", {}, {
    FormData: class { entries = []; append(...e) { this.entries.push(e); } },
    XMLHttpRequest: class {
      upload = {}; status = status; responseText = body; statusText = "Failed";
      open() {} send(data) { sent = data; queueMicrotask(() => event ? this[event]() : this.onload()); }
    },
  });
  return { api: CloudinaryService, data: () => sent };
}
test("upload stores the JPEG with the intended folder and accepts only a saved HTTPS URL", async () => {
  const f = uploadFixture(200, JSON.stringify({secure_url: "https://res.cloudinary.com/test/profile.jpg"}));
  assert.equal(await f.api.uploadFromUri("file://compressed.jpg", "kampus/student-profiles"), "https://res.cloudinary.com/test/profile.jpg");
  assert.equal(f.data().entries.find(e=>e[0]==="file")[1].uri, "file://compressed.jpg");
  assert.equal(f.data().entries.find(e=>e[0]==="folder")[1], "kampus/student-profiles");
});
test("failed or malformed uploads never claim success", async () => {
  for (const [status, body, event] of [[400,'{"error":{"message":"Invalid image"}}'], [200,"{}"], [200,'{"secure_url":"http://insecure.test/a.jpg"}'], [0,"","ontimeout"], [0,"","onerror"]]) {
    await assert.rejects(() => uploadFixture(status, body, event).api.uploadFromUri("file://photo.jpg"));
  }
});

