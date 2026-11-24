import type { AndroidRelease } from "./release";

// Keep notification decisions testable without a device, network or native modules.
export async function checkUpdateNotification(deps: {
  canNotify: () => Promise<boolean>;
  findUpdate: () => Promise<AndroidRelease | null>;
  lastNotified: () => Promise<number>;
  notify: (release: AndroidRelease) => Promise<unknown>;
  remember: (build: number) => Promise<unknown>;
  dismiss: () => Promise<unknown>;
}) {
  if (!(await deps.canNotify())) return;
  const release = await deps.findUpdate();
  if (!release) {
    await deps.dismiss();
    return;
  }
  if ((await deps.lastNotified()) >= release.versionCode) return;
  await deps.notify(release);
  // Failed delivery requests must be retried on a later background check.
  await deps.remember(release.versionCode);
}
