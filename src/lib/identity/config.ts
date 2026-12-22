/** Which identity provider answers sign-in. Better Auth stays the default until the cutover is approved and rehearsed. */
export type AuthProviderName = "better-auth" | "identity-platform";

export function authProvider(env: Record<string, string | undefined> = process.env): AuthProviderName {
  const value = (env.AUTH_PROVIDER ?? "better-auth").trim().toLowerCase();
  if (value === "better-auth" || value === "identity-platform") return value;
  throw new Error(`AUTH_PROVIDER must be "better-auth" or "identity-platform", not "${value}".`);
}

/** The project that holds Vardren's identities. Never defaulted: a wrong project would mix environments. */
export function identityProjectId(env: Record<string, string | undefined> = process.env) {
  const id = env.GCP_PROJECT_ID?.trim();
  if (!id) throw new Error("GCP_PROJECT_ID is required when AUTH_PROVIDER=identity-platform.");
  if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(id)) throw new Error("GCP_PROJECT_ID is not a valid Google Cloud project id.");
  return id;
}

/** Server-side session lifetime, kept at the existing eight-hour policy. */
export const sessionSeconds = 8 * 60 * 60;
