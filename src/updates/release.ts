export interface AndroidRelease {
  version: string;
  versionCode: number;
  downloadUrl: string;
}

const packageName = "com.faithadebayo.kampusmobile";

function secureUrl(value: string) {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password) {
    throw new Error("Expected a secure release address");
  }
  return url;
}

async function getJson(url: URL, request: typeof fetch) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await request(url.href, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (
      !response.ok ||
      (response.url && new URL(response.url).origin !== url.origin)
    ) {
      throw new Error("Release information is unavailable");
    }
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

// The backend selects the publisher. Only an APK on that publisher's HTTPS origin can be opened.
export async function findAndroidUpdate(
  apiBase: string,
  installedBuild: number,
  request = fetch,
): Promise<AndroidRelease | null> {
  if (!Number.isSafeInteger(installedBuild) || installedBuild < 1)
    throw new Error("Unknown installed build");
  const source = await getJson(
    secureUrl(apiBase.replace(/\/+$/, "") + "/app/update-source"),
    request,
  );
  const publisher = secureUrl(source.data.manifestUrl);
  const release = await getJson(publisher, request);
  if (
    release.packageName !== packageName ||
    !Number.isSafeInteger(release.versionCode) ||
    release.versionCode < 1 ||
    typeof release.version !== "string" ||
    !/^\d+\.\d+\.\d+$/.test(release.version) ||
    typeof release.downloadUrl !== "string"
  ) {
    throw new Error("Invalid Android release");
  }
  // Website releases use a single filename under public/. Construct it from the
  // approved origin so relative URL handling is identical on all Android runtimes.
  if (!/^\/[A-Za-z0-9][A-Za-z0-9_.-]*\.apk$/i.test(release.downloadUrl))
    throw new Error("Invalid APK address");
  const apk = secureUrl(publisher.origin + release.downloadUrl);
  return release.versionCode > installedBuild
    ? {
        version: release.version,
        versionCode: release.versionCode,
        downloadUrl: apk.href,
      }
    : null;
}
