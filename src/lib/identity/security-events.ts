export type SecurityEventInput = {
  type: string;
  outcome: "success" | "failure" | "denied";
  actorUserId?: string | null;
  subjectUserId?: string | null;
  organizationId?: string | null;
  requestId?: string | null;
  detail?: Record<string, unknown>;
};

/** Keys that could carry a credential. A detail containing one is refused rather than stored. */
const forbidden = /pass(word|phrase)?|secret|token|(^|[_-])(code|otp|totp)([_-]|$)|cookie|authorization|credential|private|api[_-]?key|session[_-]?id/i;

export function sanitiseDetail(detail: Record<string, unknown> | undefined): Record<string, string | number | boolean | null> {
  const clean: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(detail ?? {})) {
    if (forbidden.test(key)) throw new Error(`Security event detail key "${key}" could hold a credential and is not allowed.`);
    if (value === null || typeof value === "number" || typeof value === "boolean") clean[key] = value as never;
    else if (typeof value === "string") clean[key] = value.slice(0, 300);
    else throw new Error(`Security event detail "${key}" must be a string, number, boolean or null.`);
  }
  return clean;
}
