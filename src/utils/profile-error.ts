/** Surface field validation separately from upload/network failures. */
export function profileErrorMessage(error: unknown): string {
  const e = error as {
    status?: number | string; message?: string;
    data?: { message?: string | string[]; errors?: { message?: string; constraints?: Record<string, string> }[] };
  };
  const details = e?.data?.errors?.flatMap((item) =>
    item.message ? [item.message] : Object.values(item.constraints || {}),
  );
  if (details?.length) return details.join("\n");
  if (Array.isArray(e?.data?.message)) return e.data.message.join("\n");
  if (e?.data?.message) return e.data.message;
  if (e?.status === 401 || e?.status === 403) return "Your session has expired. Please sign in again.";
  if (e?.status === "FETCH_ERROR") return "Check your internet connection and try saving again.";
  return e?.message || "Couldn’t save your profile. Please try again.";
}

