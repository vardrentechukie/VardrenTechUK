/** The slices of the Admin SDK that provisioning uses, so the logic is tested without Google. */
export type TenantManagerLike = {
  createTenant(properties: Record<string, unknown>): Promise<{ tenantId: string }>;
};

export type UserAdminLike = {
  getUserByEmail(email: string): Promise<{ uid: string } | null>;
  createUser(properties: { email: string; password: string; displayName: string; emailVerified: boolean; disabled: boolean }): Promise<{ uid: string }>;
  deleteUser(uid: string): Promise<void>;
};

/** Tenant display names are 4 to 20 characters: letters, digits and hyphens, starting with a letter. Derived from the company id, never from its name. */
export const tenantDisplayName = (organizationId: string) => "v-" + organizationId.replace(/-/g, "").slice(0, 12);

/**
 * One Identity Platform tenant per company: password sign-in, authenticator-app (TOTP) second factor on. The tenant API has no
 * per-tenant sign-up switch, so Vardren's own rule applies instead: a Google account without a linked row gets no access.
 */
export async function createCompanyTenant(manager: TenantManagerLike, organizationId: string) {
  const created = await manager.createTenant({
    displayName: tenantDisplayName(organizationId),
    emailSignInConfig: { enable: true, passwordRequired: true },
    multiFactorConfig: { state: "ENABLED", providerConfigs: [{ state: "ENABLED", totpProviderConfig: { adjacentIntervals: 1 } }] },
  });
  return created.tenantId;
}

export class ProvisioningRefused extends Error {
  code: string;
  constructor(code: string, message: string) { super(message); this.code = code; }
}

export type ActivationDeps = {
  users: UserAdminLike;
  /** True when Vardren already linked this provider account to a person. */
  isLinked(uid: string): Promise<boolean>;
  /** Records the mapping from the permanent Vardren user to the provider account. */
  link(uid: string): Promise<void>;
  /** Rejects passwords that appear in public breaches, when that check is enabled. */
  isBreached?(password: string): Promise<boolean>;
};

export const minPasswordLength = 12;

/**
 * Creates the sign-in for a person whose invitation has just been checked. The emailed single-use link is the proof that they
 * control the address, so the address is marked verified. Anything half-made is removed, so a failure never leaves an account
 * that could be claimed: the provider account exists only if the mapping was written.
 */
export async function activateInvitedUser(deps: ActivationDeps, input: { email: string; name: string; password: string }) {
  const email = input.email.trim().toLowerCase();
  if (input.password.length < minPasswordLength || input.password.length > 128) throw new ProvisioningRefused("WEAK_PASSWORD", `Choose a password of at least ${minPasswordLength} characters.`);
  if (deps.isBreached && await deps.isBreached(input.password)) throw new ProvisioningRefused("BREACHED_PASSWORD", "That password has appeared in a public data breach. Choose a different one that you do not use anywhere else.");
  const existing = await deps.users.getUserByEmail(email);
  if (existing) {
    if (await deps.isLinked(existing.uid)) throw new ProvisioningRefused("ACCOUNT_EXISTS", "This email address already has a Vardren account. Sign in to accept the invitation.");
    // Left behind by an earlier activation that failed half way, and never linked to anyone: safe to replace.
    await deps.users.deleteUser(existing.uid);
  }
  const created = await deps.users.createUser({ email, password: input.password, displayName: input.name, emailVerified: true, disabled: false });
  try { await deps.link(created.uid); } catch (error) {
    await deps.users.deleteUser(created.uid).catch(() => undefined);
    throw error;
  }
  return created.uid;
}
